package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.CombatLine;
import com.manaforge.engine.api.EngineTypes.LogLine;
import com.manaforge.engine.api.EngineTypes.Opening;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import com.manaforge.engine.api.EngineTypes.PromptView;
import com.manaforge.engine.api.EngineTypes.StackItem;
import com.manaforge.engine.api.PrintingIndex;
import forge.card.MagicColor;
import forge.game.Game;
import forge.game.GameEntity;
import forge.game.GameOutcome;
import forge.game.card.Card;
import forge.game.combat.Combat;
import forge.game.player.Player;
import forge.game.player.RegisteredPlayer;
import forge.game.spellability.SpellAbility;
import forge.game.zone.ZoneType;
import forge.item.IPaperCard;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * Turns Forge objects into the plain records the web layer reads. The opponent's hand is reduced to a count, libraries
 * to counts, and face-down cards to a placeholder. Only the viewing seat's own hand is listed. Call only under EngineLock.
 */
final class ViewProjector {

    static final String FACE_DOWN_NAME = "Face-down card";

    private final String matchId;
    private final String forgeRevision;
    private final PrintingIndex printing;

    /** Each seat's player, kept from game start: Forge drops a player who loses from game.getPlayers(). */
    private List<Player> seats = List.of();

    ViewProjector(String matchId, String forgeRevision, PrintingIndex printing) {
        this.matchId = matchId;
        this.forgeRevision = forgeRevision;
        this.printing = printing;
    }

    /** Records the seats of a newly created game. Must run before the first projection. */
    private volatile Opening opening;

    /** Records how the first player was decided, so every view of the match carries it. */
    void opening(Opening decided) {
        opening = decided;
    }

    void bind(Game game) {
        var players = new ArrayList<Player>();
        game.getPlayers().forEach(players::add);
        seats = List.copyOf(players);
    }

    /** The Forge player of a seat. Kept from game start, so it stays reachable after that player loses. */
    Player player(int seat) {
        return seats.get(seat);
    }

    /** The view for one seat. The prompt is attached only when it belongs to that seat. */
    MatchView project(Game game, int seat, long revision, String status, PromptView prompt) {
        var phase = game.getPhaseHandler().getPhase();
        boolean over = game.isGameOver();
        var players = new ArrayList<PlayerView>();
        for (int index = 0; index < seats.size(); index++) {
            players.add(playerView(index, seat));
        }
        return new MatchView(
                matchId,
                seat,
                revision,
                game.getPhaseHandler().getTurn(),
                phase == null ? "SETUP" : phase.name(),
                seatOf(game.getPhaseHandler().getPlayerTurn()),
                over,
                over ? winnerSeat(game) : null,
                status,
                List.copyOf(players),
                stack(game),
                prompt != null && prompt.seat() == seat ? prompt : null,
                forgeRevision,
                prompt == null ? null : prompt.seat(),
                combat(game),
                log(game, seat),
                opening);
    }

    /** How many lines of the game log a view carries. */
    private static final int LOG_LINES = 80;

    /**
     * What happened, as Forge's own public game log records it: spells cast and resolved, land plays, combat, damage, life,
     * cards dying. Phase changes and mana are left out as noise. The viewer's own notes (cards revealed to it) are mixed in
     * where they happened.
     */
    private List<LogLine> log(Game game, int seat) {
        var notes = seats.get(seat).getController() instanceof HumanController human
                ? human.notes() : List.<HumanController.Note>of();
        var lines = new ArrayList<LogLine>();
        int index = 0;
        for (var entry : game.getGameLog().getAllEntries()) {
            for (var note : notes) {
                if (note.at() == index) {
                    lines.add(new LogLine("information", note.text()));
                }
            }
            index++;
            var type = entry.type();
            if (type == forge.game.GameLogEntryType.PHASE || type == forge.game.GameLogEntryType.MANA
                    || entry.message() == null || entry.message().isBlank()) {
                continue;
            }
            lines.add(new LogLine(type.name().toLowerCase(java.util.Locale.ROOT),
                    logText(type, entry.message(), entry.sourceCard())));
        }
        for (var note : notes) {
            if (note.at() >= index) {
                lines.add(new LogLine("information", note.text()));
            }
        }
        int from = Math.max(0, lines.size() - LOG_LINES);
        return List.copyOf(lines.subList(from, lines.size()));
    }

    /** Card ids in Forge's log lines, such as "(35)": a player cannot use them. */
    private static final java.util.regex.Pattern CARD_ID = java.util.regex.Pattern.compile("\\s*\\(\\d+\\)");
    /** Zone-change notes Forge adds to a resolve line, such as "[Zone Changer: Mulldrifter (35)]". */
    private static final java.util.regex.Pattern ZONE_NOTE = java.util.regex.Pattern.compile("\\s*\\[[^\\]]*\\]");
    /** Words that open a stack description which names a card and not what the card does, such as "Creature 2 / 2". */
    private static final java.util.regex.Pattern BARE_TYPE = java.util.regex.Pattern.compile(
            "(?i)(creature|instant|sorcery|artifact|enchantment|planeswalker|land|legendary|battle)\\b.*");

    /**
     * A log line as a player reads it. Forge's resolve line for a spell often says only the card's name, such as
     * "Mulldrifter (Evoked)", so the card's own rules text is added: it is what the spell does. Lines that already say what
     * happened (a trigger's "When Mulldrifter enters, draw two cards.") are kept as they are.
     */
    static String logText(forge.game.GameLogEntryType type, String message, forge.game.card.CardView source) {
        String text = ZONE_NOTE.matcher(CARD_ID.matcher(message).replaceAll("")).replaceAll("").strip();
        if (type != forge.game.GameLogEntryType.STACK_RESOLVE || source == null || source.isFaceDown()) {
            return text;
        }
        var state = source.getCurrentState();
        String oracle = state.getOracleText();
        if (oracle == null || oracle.isBlank()) {
            return text;
        }
        String rest = text.replace(java.util.Objects.toString(state.getName(), ""), "").replaceAll("\\([^)]*\\)", "")
                .replaceAll("[-\\u2013:\\u00b7\\s]+", " ").strip();
        if (rest.isEmpty() || BARE_TYPE.matcher(rest).matches()) {
            // Paragraphs of rules text are separated by a dot, so "Flying" and "When ..." read as two abilities.
            return text + ": " + oracle.strip().replaceAll("\\s*\\R+\\s*", " · ");
        }
        return text;
    }

    /** The attackers of the combat under way, each with the seat it attacks and its blockers. Empty outside combat. */
    private List<CombatLine> combat(Game game) {
        Combat combat = game.getCombat();
        if (combat == null) {
            return List.of();
        }
        var lines = new ArrayList<CombatLine>();
        for (Card attacker : combat.getAttackers()) {
            GameEntity defender = combat.getDefenderByAttacker(attacker);
            Player defending = defender instanceof Player person ? person
                    : defender instanceof Card card ? card.getController() : null;
            var blockers = new ArrayList<Integer>();
            for (Card blocker : combat.getBlockers(attacker)) {
                blockers.add(blocker.getId());
            }
            lines.add(new CombatLine(attacker.getId(), defending == null ? -1 : seatOf(defending), List.copyOf(blockers)));
        }
        return List.copyOf(lines);
    }

    /** Same view with a different status, revision or prompt. Used for the running placeholder and for errors. */
    static MatchView restate(MatchView view, long revision, String status, PromptView prompt) {
        return new MatchView(
                view.matchId(),
                view.seat(),
                revision,
                view.turn(),
                view.phase(),
                view.activeSeat(),
                view.finished(),
                view.winnerSeat(),
                status,
                view.players(),
                view.stack(),
                prompt,
                view.forgeRevision(),
                prompt == null ? null : prompt.seat(),
                view.combat(),
                view.log(),
                view.opening());
    }

    /**
     * Whether a viewer may see the card's identity: its own hand, a hand an effect lets it look at ("Your opponents play
     * with their hands revealed"), a library top it may look at, or any face-up public zone.
     */
    static boolean visibleTo(Card card, Player viewer) {
        if (card.isInZone(ZoneType.Hand)) {
            return viewer.getCardsIn(ZoneType.Hand).contains(card) || card.mayPlayerLook(viewer);
        }
        if (card.isInZone(ZoneType.Library) && card.mayPlayerLook(viewer)) {
            return true;
        }
        return !card.isFaceDown() && (card.isInZone(ZoneType.Battlefield) || card.isInZone(ZoneType.Exile)
                || card.isInZone(ZoneType.Graveyard) || card.isInZone(ZoneType.Command) || card.isInZone(ZoneType.Stack));
    }

    /** The hand this seat may read: its own cards, plus any it may look at (Telepathy, a look effect that lasts). */
    private List<CardView> handView(Player owner, int index, int viewer) {
        var hand = new ArrayList<CardView>();
        for (Card card : owner.getCardsIn(ZoneType.Hand)) {
            if (index == viewer || visibleTo(card, seats.get(viewer))) {
                hand.add(cardView(card));
            }
        }
        return List.copyOf(hand);
    }

    static String publicName(Card card) {
        return card.isFaceDown() ? FACE_DOWN_NAME : card.getName();
    }

    private PlayerView playerView(int index, int viewer) {
        Player player = seats.get(index);
        List<CardView> hand = handView(player, index, viewer);
        return new PlayerView(
                index,
                player.getName(),
                player.getLife(),
                player.getCardsIn(ZoneType.Hand).size(),
                player.getCardsIn(ZoneType.Library).size(),
                hand,
                cards(player.getCardsIn(ZoneType.Battlefield)),
                cards(player.getCardsIn(ZoneType.Graveyard)),
                cards(player.getCardsIn(ZoneType.Exile)),
                cards(player.getCardsIn(ZoneType.Command)),
                manaPool(player),
                libraryTop(player, seats.get(viewer)));
    }

    /**
     * The top card of a library, when an effect lets the viewer look at it ("You may look at the top card of your
     * library any time", "Play with the top card of your library revealed"). Hidden otherwise, like the rest of the
     * library.
     */
    private CardView libraryTop(Player owner, Player viewer) {
        var library = owner.getCardsIn(ZoneType.Library);
        if (library.isEmpty()) {
            return null;
        }
        Card top = library.getFirst();
        return top.mayPlayerLook(viewer) ? cardView(top) : null;
    }

    private List<CardView> cards(Iterable<Card> cards) {
        var views = new ArrayList<CardView>();
        for (Card card : cards) {
            views.add(cardView(card));
        }
        return List.copyOf(views);
    }

    /** The card as a seat sees it. Call only for a card that seat may see. */
    CardView cardView(Card card) {
        int controller = seatOf(card.getController());
        if (card.isFaceDown()) {
            return new CardView(card.getId(), FACE_DOWN_NAME, null, null, null, null,
                    card.isTapped(), true, null, List.of(), controller, null, null, null);
        }
        IPaperCard printed = card.getPaperCard();
        String setCode = printed == null ? null : printed.getEdition();
        String number = printed == null ? null : printed.getCollectorNumber();
        String stats = card.isCreature() ? card.getNetPower() + "/" + card.getNetToughness() : null;
        return new CardView(card.getId(), card.getName(), setCode, number,
                scryfallId(card.getName(), setCode, number), card.getType().toString(),
                card.isTapped(), false, stats, counters(card), controller,
                oracleText(card), manaCost(card), colors(card));
    }

    /** The printed rules text with real line breaks, or null when the card has none. */
    private static String oracleText(Card card) {
        String text = card.getOracleText();
        if (text == null) {
            return null;
        }
        // Forge keeps each line break as the two characters backslash and n. The catalog and the table use real newlines.
        String readable = text.replace("\\n", "\n").strip();
        return readable.isEmpty() ? null : readable;
    }

    /** The cost in the catalog's form, such as {1}{G}. Null for a card with no cost, such as a land. */
    private static String manaCost(Card card) {
        var cost = card.getManaCost();
        if (cost == null || cost.isNoCost()) {
            return null;
        }
        String text = cost.getSimpleString();
        return text.isEmpty() ? null : text;
    }

    /** The colour letters in W, U, B, R, G order, joined by commas as the catalog stores them. Null when colourless. */
    private static String colors(Card card) {
        int mask = card.getColor().getColor();
        var letters = new ArrayList<String>();
        for (byte color : new byte[] {MagicColor.WHITE, MagicColor.BLUE, MagicColor.BLACK, MagicColor.RED, MagicColor.GREEN}) {
            if ((mask & color) != 0) {
                letters.add(MagicColor.toShortString(color));
            }
        }
        return letters.isEmpty() ? null : String.join(",", letters);
    }

    private List<StackItem> stack(Game game) {
        var items = new ArrayList<StackItem>();
        for (var entry : game.getStack()) {
            SpellAbility spell = entry.getSpellAbility();
            Card host = spell.getHostCard();
            boolean down = host != null && host.isFaceDown();
            String name = down ? FACE_DOWN_NAME : host != null ? host.getName() : "Ability";
            String description = down ? "Face-down spell" : Objects.toString(spell.getStackDescription(), name);
            String scryfallId = host == null || down ? null : scryfallIdOf(host);
            items.add(new StackItem(name, scryfallId, description, seatOf(spell.getActivatingPlayer()), kindOf(entry, spell),
                    targetNames(spell)));
        }
        // Forge lists the top first; the API lists the bottom first, so the last item is the one that resolves next.
        java.util.Collections.reverse(items);
        return List.copyOf(items);
    }

    private static String kindOf(forge.game.spellability.SpellAbilityStackInstance entry, SpellAbility spell) {
        return spell.isSpell() ? "spell" : entry.isTrigger() ? "trigger" : "ability";
    }

    /** What the object on the stack is aimed at, by the names anyone may read. A countered spell is named by its card. */
    private static List<String> targetNames(SpellAbility spell) {
        var names = new ArrayList<String>();
        if (spell.usesTargeting()) {
            for (var target : spell.getTargets()) {
                if (target instanceof Card card) {
                    names.add(publicName(card));
                } else if (target instanceof SpellAbility targeted && targeted.getHostCard() != null) {
                    names.add(publicName(targeted.getHostCard()));
                } else if (target instanceof Player player) {
                    names.add(player.getName());
                } else {
                    names.add(target.toString());
                }
            }
        }
        return List.copyOf(names);
    }

    private String scryfallIdOf(Card card) {
        IPaperCard printed = card.getPaperCard();
        return scryfallId(card.getName(), printed == null ? null : printed.getEdition(),
                printed == null ? null : printed.getCollectorNumber());
    }

    private String scryfallId(String name, String setCode, String number) {
        if (setCode != null && number != null) {
            Optional<String> exact = printing.scryfallId(setCode, number);
            if (exact.isPresent()) {
                return exact.get();
            }
        }
        return printing.scryfallIdByName(name).orElse(null);
    }

    private static List<String> counters(Card card) {
        var labels = new ArrayList<String>();
        for (var entry : card.getCounters().entrySet()) {
            labels.add(entry.getElement().getName() + " x" + entry.getCount());
        }
        return List.copyOf(labels);
    }

    private static Map<String, Integer> manaPool(Player player) {
        var pool = player.getManaPool();
        var amounts = new LinkedHashMap<String, Integer>();
        putIfPositive(amounts, "W", pool.getAmountOfColor(MagicColor.WHITE));
        putIfPositive(amounts, "U", pool.getAmountOfColor(MagicColor.BLUE));
        putIfPositive(amounts, "B", pool.getAmountOfColor(MagicColor.BLACK));
        putIfPositive(amounts, "R", pool.getAmountOfColor(MagicColor.RED));
        putIfPositive(amounts, "G", pool.getAmountOfColor(MagicColor.GREEN));
        putIfPositive(amounts, "C", pool.getAmountOfColor(MagicColor.COLORLESS));
        return Map.copyOf(amounts);
    }

    private static void putIfPositive(Map<String, Integer> amounts, String symbol, int amount) {
        if (amount > 0) {
            amounts.put(symbol, amount);
        }
    }

    private Integer winnerSeat(Game game) {
        GameOutcome outcome = game.getOutcome();
        RegisteredPlayer winner = outcome == null ? null : outcome.getWinningPlayer();
        if (winner == null) {
            return null;
        }
        for (int seat = 0; seat < seats.size(); seat++) {
            if (seats.get(seat).getRegisteredPlayer() == winner) {
                return seat;
            }
        }
        return null;
    }

    int seatOf(Player player) {
        for (int seat = 0; seat < seats.size(); seat++) {
            if (seats.get(seat) == player) {
                return seat;
            }
        }
        return -1;
    }
}
