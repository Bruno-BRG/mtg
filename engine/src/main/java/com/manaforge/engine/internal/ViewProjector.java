package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.ClockView;
import com.manaforge.engine.api.EngineTypes.DeckEntryView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.CombatLine;
import com.manaforge.engine.api.EngineTypes.DungeonRoom;
import com.manaforge.engine.api.EngineTypes.LogLine;
import com.manaforge.engine.api.EngineTypes.Opening;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import com.manaforge.engine.api.EngineTypes.PromptView;
import com.manaforge.engine.api.EngineTypes.StackItem;
import com.manaforge.engine.api.EngineTypes.TableState;
import com.manaforge.engine.api.PrintingIndex;
import forge.ai.ComputerUtilCombat;
import forge.card.CardStateName;
import forge.card.ColorSet;
import forge.card.GamePieceType;
import forge.card.MagicColor;
import forge.card.mana.ManaAtom;
import forge.card.mana.ManaCost;
import forge.game.Game;
import forge.game.GameEntity;
import forge.game.GameOutcome;
import forge.game.card.Card;
import forge.game.card.CardState;
import forge.game.combat.Combat;
import forge.game.keyword.Keyword;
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
 * to counts, and a face-down card to a placeholder unless the viewing seat may look at its front face. Only the viewing
 * seat's own hand is listed. Call only under EngineLock.
 */
final class ViewProjector {

    static final String FACE_DOWN_NAME = "Face-down card";

    private final String matchId;
    private final String forgeRevision;
    private final PrintingIndex printing;
    /** The deck each seat began the match with, for the viewer's own decklist. Null in fixture games. */
    private final List<DeckSpec> decks;

    /** Each seat's player, kept from game start: Forge drops a player who loses from game.getPlayers(). */
    private List<Player> seats = List.of();

    ViewProjector(String matchId, String forgeRevision, PrintingIndex printing, List<DeckSpec> decks) {
        this.matchId = matchId;
        this.forgeRevision = forgeRevision;
        this.printing = printing;
        this.decks = decks;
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
        return project(game, seat, revision, status, prompt, ClockView.disabled());
    }

    /** The view for one seat with the clock state MatchRuntime owns, identical for every viewer. */
    MatchView project(Game game, int seat, long revision, String status, PromptView prompt, ClockView clock) {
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
                stack(game, seat),
                prompt != null && prompt.seat() == seat ? prompt : null,
                forgeRevision,
                prompt == null ? null : prompt.seat(),
                combat(game),
                log(game, seat),
                opening,
                table(game),
                ActiveEffects.of(game, seats.get(seat), this::seatOf),
                decklist(game, seat),
                clock,
                0);
    }

    /**
     * The viewing seat's own deck as the match began, each kind with how many copies started in it and how many of
     * those are still in its library. Only the viewer's own list: a decklist is the seat's private information until
     * cards are revealed, so every other seat sees an empty list. Null decks (fixture games) also yield empty.
     */
    private List<DeckEntryView> decklist(Game game, int seat) {
        if (decks == null || seat < 0 || seat >= decks.size()) {
            return List.of();
        }
        DeckSpec deck = decks.get(seat);
        if (deck == null) {
            return List.of();
        }
        var inLibrary = new java.util.HashMap<String, Integer>();
        Player owner = seats.get(seat);
        for (Card card : owner.getCardsIn(ZoneType.Library)) {
            inLibrary.merge(card.getName(), 1, Integer::sum);
        }
        var entries = new java.util.ArrayList<DeckEntryView>();
        addDeckEntries(entries, deck.mainboard(), inLibrary);
        addDeckEntries(entries, deck.commanders(), inLibrary);
        if (deck.companion() != null) {
            addDeckEntries(entries, List.of(deck.companion()), inLibrary);
        }
        return List.copyOf(entries);
    }

    /** Appends one entry per distinct card name in refs, with its starting copies and how many remain in the library. */
    private void addDeckEntries(List<DeckEntryView> entries, List<CardRef> refs, java.util.Map<String, Integer> inLibrary) {
        var byName = new java.util.LinkedHashMap<String, int[]>();
        var printingOf = new java.util.LinkedHashMap<String, CardRef>();
        for (CardRef ref : refs) {
            byName.computeIfAbsent(ref.name(), name -> new int[1])[0] += ref.quantity();
            printingOf.putIfAbsent(ref.name(), ref);
        }
        for (var entry : byName.entrySet()) {
            String name = entry.getKey();
            CardRef ref = printingOf.get(name);
            String scryfallId = null;
            if (ref.setCode() != null && ref.collectorNumber() != null) {
                scryfallId = printing.scryfallId(ref.setCode(), ref.collectorNumber()).orElse(null);
            }
            if (scryfallId == null) {
                scryfallId = printing.scryfallIdByName(name).orElse(null);
            }
            entries.add(new DeckEntryView(name, scryfallId, entry.getValue()[0],
                    inLibrary.getOrDefault(name, 0)));
        }
    }

    /** How many lines of the game log a view carries. */
    private static final int LOG_LINES = 80;

    /** The last LOG_LINES groups of the game log, which is what a view carries. */
    private List<LogLine> log(Game game, int seat) {
        List<LogLine> lines = fullLog(game, seat);
        return List.copyOf(lines.subList(Math.max(0, lines.size() - LOG_LINES), lines.size()));
    }

    /**
     * Folds runs of lines that say the same thing into one, so a turn that draws three cards or makes five tokens reads
     * once ("Grizzly Bears was put into graveyard from battlefield (×3)") instead of three times. Only consecutive lines
     * fold, never across a different line, and a turn header never folds: each turn keeps its own place in the log.
     */
    static List<LogLine> grouped(List<LogLine> lines) {
        var groups = new ArrayList<LogLine>();
        for (LogLine line : lines) {
            int lastIndex = groups.size() - 1;
            if (lastIndex >= 0 && !"turn".equals(line.type())) {
                LogLine last = groups.get(lastIndex);
                if (last.type().equals(line.type()) && last.text().equals(line.text())
                        && Objects.equals(last.cardId(), line.cardId())) {
                    groups.set(lastIndex, new LogLine(last.type(), last.text(), last.cardId(), last.count() + 1));
                    continue;
                }
            }
            groups.add(line);
        }
        return List.copyOf(groups);
    }

    /**
     * What happened, as Forge's own public game log records it: spells cast and resolved, land plays, combat, damage, life,
     * cards dying. Phase changes and mana are left out as noise. The viewer's own notes (cards revealed to it) are mixed in
     * where they happened. A finished match keeps this whole list for its replay and export.
     */
    List<LogLine> fullLog(Game game, int seat) {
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
                    logText(type, entry.message(), entry.sourceCard()), logCard(game, seats.get(seat), entry.sourceCard()), 1));
        }
        for (var note : notes) {
            if (note.at() >= index) {
                lines.add(new LogLine("information", note.text()));
            }
        }
        return grouped(lines);
    }

    /**
     * The card a log line is about, as it stands now, when this viewer can see it: its engine id, which the table shows
     * on a hover. Null when Forge named no card, when the card is face down to this viewer, or when it has left public
     * zones for good (a token that died), so its text is never handed to a seat that cannot see the card.
     */
    private Integer logCard(Game game, Player viewer, forge.game.card.CardView source) {
        if (source == null || source.isFaceDown() || source.getId() <= 0) {
            return null;
        }
        for (var zone : List.of(ZoneType.Battlefield, ZoneType.Graveyard, ZoneType.Exile, ZoneType.Command, ZoneType.Stack)) {
            for (Card card : game.getCardsIn(zone)) {
                if (card.getId() == source.getId()) {
                    return visibleTo(card, viewer) ? card.getId() : null;
                }
            }
        }
        return null;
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
            Integer defenderCard = defender instanceof Card card ? card.getId() : null;
            int damage = defender == null ? 0 : ComputerUtilCombat.damageIfUnblocked(attacker, defender, combat, true);
            // A copy: Forge's helper drops a blocker from the list it is given for Godsend.
            int blockerDamage = ComputerUtilCombat.totalDamageOfBlockers(attacker, new ArrayList<>(combat.getBlockers(attacker)));
            lines.add(new CombatLine(attacker.getId(), defending == null ? -1 : seatOf(defending), defenderCard,
                    List.copyOf(blockers), damage, blockerDamage));
        }
        return List.copyOf(lines);
    }

    /** Same view stamped with the frame it was published in, so a watcher can tell two views of one revision apart. */
    static MatchView withFrame(MatchView view, long frame) {
        return new MatchView(view.matchId(), view.seat(), view.revision(), view.turn(), view.phase(), view.activeSeat(),
                view.finished(), view.winnerSeat(), view.status(), view.players(), view.stack(), view.prompt(),
                view.forgeRevision(), view.waitingSeat(), view.combat(), view.log(), view.opening(), view.table(),
                view.effects(), view.decklist(), view.clock(), frame);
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
                view.opening(),
                view.table(),
                view.effects(),
                view.decklist(),
                view.clock(),
                view.frame());
    }

    /**
     * Whether a viewer may see the card's identity: its own hand, a hand an effect lets it look at ("Your opponents play
     * with their hands revealed"), a card an effect lets it look at wherever it lies (a library top, a card exiled face down by Praetor's Grasp), a
     * face-up public zone, or a face-down card the rules
     * let it look at. The last case covers a controller's own face-down permanent (CR 708.2) and the cards an effect
     * lets a player look at while they are face down, such as a foretold card or one cast from an opponent's library
     * (CR 406.3). Forge records those permissions, so an opponent still gets only the placeholder.
     */
    static boolean visibleTo(Card card, Player viewer) {
        if (card.isInZone(ZoneType.Hand)) {
            return viewer.getCardsIn(ZoneType.Hand).contains(card) || card.mayPlayerLook(viewer);
        }
        if (card.mayPlayerLook(viewer)) {
            return true;
        }
        if (card.isFaceDown()) {
            return card.getView().canFaceDownBeShownTo(viewer.getView());
        }
        return card.isInZone(ZoneType.Battlefield) || card.isInZone(ZoneType.Exile)
                || card.isInZone(ZoneType.Graveyard) || card.isInZone(ZoneType.Command) || card.isInZone(ZoneType.Stack);
    }

    /** The hand this seat may read: its own cards, plus any it may look at (Telepathy, a look effect that lasts). */
    private List<CardView> handView(Player owner, int index, int viewer) {
        var hand = new ArrayList<CardView>();
        for (Card card : owner.getCardsIn(ZoneType.Hand)) {
            if (index == viewer || visibleTo(card, seats.get(viewer))) {
                hand.add(cardView(card, seats.get(viewer)));
            }
        }
        return List.copyOf(hand);
    }

    static String publicName(Card card) {
        return card.isFaceDown() ? FACE_DOWN_NAME : card.getName();
    }

    /** The name this viewer may read: the front face of a face-down card it may look at, else the public name. */
    static String nameFor(Card card, Player viewer) {
        return card.isFaceDown() && visibleTo(card, viewer) ? frontName(card) : publicName(card);
    }

    /** The front face of a face-down card. Its current state has no name, so the paper or original state supplies it. */
    private static String frontName(Card card) {
        IPaperCard printed = card.getPaperCard();
        if (printed != null && printed.getName() != null && !printed.getName().isBlank()) {
            return printed.getName();
        }
        CardState front = card.getOriginalState(CardStateName.Original);
        String name = front == null ? null : front.getName();
        return name == null || name.isBlank() ? FACE_DOWN_NAME : name;
    }

    private PlayerView playerView(int index, int viewer) {
        Player player = seats.get(index);
        Player viewerPlayer = seats.get(viewer);
        List<CardView> hand = handView(player, index, viewer);
        Card dungeon = dungeon(player);
        return new PlayerView(
                index,
                player.getName(),
                player.getLife(),
                player.getCardsIn(ZoneType.Hand).size(),
                player.getCardsIn(ZoneType.Library).size(),
                hand,
                cards(player.getCardsIn(ZoneType.Battlefield), viewerPlayer),
                cards(player.getCardsIn(ZoneType.Graveyard), viewerPlayer),
                cards(player.getCardsIn(ZoneType.Exile), viewerPlayer),
                commandCards(player, viewerPlayer),
                manaPool(player),
                libraryTop(player, viewerPlayer),
                dungeon == null ? null : dungeon.getName(),
                dungeon == null ? null : dungeon.getCurrentRoom(),
                dungeon == null ? List.of() : dungeonRooms(dungeon),
                player.getNumRingTemptedYou(),
                combatLife(player));
    }

    /**
     * The life the player would have after the combat under way, with the blocks declared so far: the damage of each
     * unblocked attacker on them, and what a trampler has left over its blockers. Null while nothing attacks them.
     */
    private static Integer combatLife(Player player) {
        Combat combat = player.getGame().getCombat();
        if (combat == null) {
            return null;
        }
        boolean attacked = false;
        int damage = 0;
        for (Card attacker : combat.getAttackers()) {
            if (combat.getDefenderByAttacker(attacker) != player) {
                continue;
            }
            attacked = true;
            var blockers = new ArrayList<>(combat.getBlockers(attacker));
            if (blockers.isEmpty() && !combat.isBlocked(attacker)) {
                damage += ComputerUtilCombat.damageIfUnblocked(attacker, player, combat, true);
            } else if (attacker.hasKeyword(Keyword.TRAMPLE) && !attacker.hasKeyword(Keyword.INFECT)) {
                damage += Math.max(0, ComputerUtilCombat.getAttack(attacker)
                        - ComputerUtilCombat.totalShieldDamage(attacker, blockers));
            }
        }
        return attacked ? player.getLife() - damage : null;
    }

    /**
     * The command zone as a seat sees it. The companion's granted {3} ability is held on an effect card that is
     * engine machinery, not a game object, so it is left out; the companion itself is public and stays.
     */
    private List<CardView> commandCards(Player owner, Player viewer) {
        var visible = new ArrayList<Card>();
        for (Card card : owner.getCardsIn(ZoneType.Command)) {
            Card source = card.getEffectSource();
            boolean companionEffect = card.isImmutable() && source != null
                    && !source.getKeywords(Keyword.COMPANION).isEmpty();
            if (!companionEffect) {
                visible.add(card);
            }
        }
        return cards(visible, viewer);
    }

    /** The dungeon a player is exploring, kept in the command zone. Its rooms are public. */
    private static Card dungeon(Player player) {
        for (Card card : player.getCardsIn(ZoneType.Command)) {
            if (card.getType().isDungeon()) {
                return card;
            }
        }
        return null;
    }

    /**
     * The dungeon's map as Forge holds it: each room is a trigger whose ability names the room, says what it does and
     * names the rooms it leads to, the entrance first. The order and the links are those venturing follows.
     */
    static List<DungeonRoom> dungeonRooms(Card dungeon) {
        var rooms = new ArrayList<DungeonRoom>();
        for (var trigger : dungeon.getTriggers()) {
            SpellAbility room = trigger.getOverridingAbility();
            if (room == null || !room.hasParam("RoomName")) {
                continue;
            }
            String next = room.getParamOrDefault("NextRoomName", "");
            List<String> leads = next.isBlank() ? List.of()
                    : java.util.Arrays.stream(next.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
            rooms.add(new DungeonRoom(room.getParam("RoomName"), room.getParamOrDefault("SpellDescription", ""), leads));
        }
        return rooms;
    }

    /** Who holds the monarch and the initiative, and whether it is day or night. All public. */
    private TableState table(Game game) {
        return new TableState(seatOrNull(game.getMonarch()), seatOrNull(game.getHasInitiative()), dayTime(game));
    }

    private Integer seatOrNull(Player player) {
        if (player == null) {
            return null;
        }
        int seat = seatOf(player);
        return seat < 0 ? null : seat;
    }

    /** Forge stores day as Boolean.FALSE and night as Boolean.TRUE. */
    private static String dayTime(Game game) {
        Boolean day = game.getDayTime();
        return day == null ? null : day ? "night" : "day";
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
        return top.mayPlayerLook(viewer) ? cardView(top, viewer) : null;
    }

    private List<CardView> cards(Iterable<Card> cards, Player viewer) {
        var views = new ArrayList<CardView>();
        for (Card card : cards) {
            views.add(cardView(card, viewer));
        }
        return List.copyOf(views);
    }

    /**
     * The card as a seat sees it. A face-down card the seat may look at carries its front face and the faceDown flag, so
     * the table can still show it as face down; every other face-down card is the placeholder.
     */
    CardView cardView(Card card, Player viewer) {
        int controller = seatOf(card.getController());
        boolean faceDown = card.isFaceDown();
        if (faceDown && !visibleTo(card, viewer)) {
            return new CardView(card.getId(), FACE_DOWN_NAME, null, null, null, null,
                    card.isTapped(), summoningSick(card), true, null, List.of(), controller, null, null, null, false, false,
                    attachedTo(card), List.of(), false);
        }
        CardState front = faceDown ? card.getOriginalState(CardStateName.Original) : null;
        IPaperCard printed = card.getPaperCard();
        String setCode = printed == null ? null : printed.getEdition();
        String number = printed == null ? null : printed.getCollectorNumber();
        String name = faceDown ? frontName(card) : card.getName();
        String typeLine = front != null ? front.getType().toString() : card.getType().toString();
        String stats = front != null
                ? (front.getType().isCreature() ? front.getBasePower() + "/" + front.getBaseToughness() : null)
                : card.isCreature() ? card.getNetPower() + "/" + card.getNetToughness() : null;
        return new CardView(card.getId(), name, setCode, number,
                printingId(card, name, setCode, number), typeLine,
                card.isTapped(), summoningSick(card), faceDown, stats, counters(card), controller,
                front != null ? oracleText(front) : oracleText(card),
                front != null ? manaCost(front) : manaCost(card),
                front != null ? colors(front) : colors(card),
                card.isGoaded(), card.isRingBearer(), attachedTo(card), keywords(card), card.isCommander());
    }

    /** The combat keywords the table shows as badges, in this order. */
    private static final List<Keyword> BADGE_KEYWORDS = List.of(Keyword.FLYING, Keyword.REACH, Keyword.TRAMPLE,
            Keyword.FIRST_STRIKE, Keyword.DOUBLE_STRIKE, Keyword.DEATHTOUCH, Keyword.LIFELINK, Keyword.VIGILANCE,
            Keyword.HASTE, Keyword.MENACE, Keyword.HEXPROOF, Keyword.SHROUD, Keyword.INDESTRUCTIBLE);

    /** The badge keywords the card has now, printed or granted (an Equipment's trample, an anthem's flying). */
    private static List<String> keywords(Card card) {
        var held = new ArrayList<String>();
        for (Keyword keyword : BADGE_KEYWORDS) {
            if (card.hasKeyword(keyword)) {
                held.add(keyword.name().toLowerCase(java.util.Locale.ROOT));
            }
        }
        return List.copyOf(held);
    }

    /** The permanent an attachment is on: public, as the cards sit together on the battlefield. Not a player. */
    private static Integer attachedTo(Card card) {
        if (!card.isInZone(ZoneType.Battlefield)) {
            return null;
        }
        Card host = card.getAttachedTo();
        return host != null && host.isInZone(ZoneType.Battlefield) ? host.getId() : null;
    }

    /**
     * Summoning sickness is public, and Forge already tracks it: a creature on the battlefield it has not controlled
     * continuously since its controller's most recent turn began, and that lacks haste. Cards in any other zone have no
     * such state, even though Forge keeps the underlying flag true for them.
     */
    private static boolean summoningSick(Card card) {
        return card.isInZone(ZoneType.Battlefield) && card.isSick();
    }

    /** The printed rules text with real line breaks, or null when the card has none. */
    private static String oracleText(Card card) {
        String printed = readableOracle(card.getOracleText());
        return printed == null && card.getGamePieceType() == GamePieceType.EFFECT ? effectText(card) : printed;
    }

    /**
     * An effect has no printed text: Forge builds The Ring and similar effects from static and triggered abilities
     * alone, so their descriptions are its rules text.
     */
    private static String effectText(Card card) {
        var lines = new ArrayList<String>();
        for (var ability : card.getStaticAbilities()) {
            lines.add(ability.toString());
        }
        for (var trigger : card.getTriggers()) {
            lines.add(trigger.toString());
        }
        lines.removeIf(line -> line == null || line.isBlank());
        return lines.isEmpty() ? null : String.join("\n", lines);
    }

    private static String oracleText(CardState state) {
        return state == null ? null : readableOracle(state.getOracleText());
    }

    private static String readableOracle(String text) {
        if (text == null) {
            return null;
        }
        // Forge keeps each line break as the two characters backslash and n. The catalog and the table use real newlines.
        String readable = text.replace("\\n", "\n").strip();
        return readable.isEmpty() ? null : readable;
    }

    /** The cost in the catalog's form, such as {1}{G}. Null for a card with no cost, such as a land. */
    private static String manaCost(Card card) {
        return manaCost(card.getManaCost());
    }

    private static String manaCost(CardState state) {
        return state == null ? null : manaCost(state.getManaCost());
    }

    private static String manaCost(ManaCost cost) {
        if (cost == null || cost.isNoCost()) {
            return null;
        }
        String text = cost.getSimpleString();
        return text.isEmpty() ? null : text;
    }

    /** The colour letters in W, U, B, R, G order, joined by commas as the catalog stores them. Null when colourless. */
    private static String colors(Card card) {
        return colors(card.getColor());
    }

    private static String colors(CardState state) {
        return state == null ? null : colors(state.getColor());
    }

    private static String colors(ColorSet color) {
        int mask = color.getColor();
        var letters = new ArrayList<String>();
        for (byte part : new byte[] {MagicColor.WHITE, MagicColor.BLUE, MagicColor.BLACK, MagicColor.RED, MagicColor.GREEN}) {
            if ((mask & part) != 0) {
                letters.add(MagicColor.toShortString(part));
            }
        }
        return letters.isEmpty() ? null : String.join(",", letters);
    }

    private List<StackItem> stack(Game game, int viewerSeat) {
        Player viewer = seats.get(viewerSeat);
        var items = new ArrayList<StackItem>();
        for (var entry : game.getStack()) {
            SpellAbility spell = entry.getSpellAbility();
            Card host = spell.getHostCard();
            boolean down = host != null && host.isFaceDown();
            boolean shown = down && visibleTo(host, viewer);
            String name = host == null ? "Ability" : down && !shown ? FACE_DOWN_NAME : nameFor(host, viewer);
            String description = down && !shown ? "Face-down spell" : Objects.toString(spell.getStackDescription(), name);
            String scryfallId = host == null || (down && !shown) ? null : scryfallIdOf(host);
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
        return printingId(card, card.getName(), printed == null ? null : printed.getEdition(),
                printed == null ? null : printed.getCollectorNumber());
    }

    /**
     * The catalog id of the picture for a card. A token carries the edition of the card that made it and a collector
     * number in that edition's token set, so its own set and number would land on a real card of the same set (an
     * Ultron token shown as the card Ultron). A token is looked up as its printed token card (TokenPrintings), then by
     * name: a copy of a real card finds that card, and a token found neither way is drawn from its name and stats.
     */
    private String printingId(Card card, String name, String setCode, String number) {
        if (card.isToken()) {
            return TokenPrintings.of(card.getPaperCard())
                    .flatMap(token -> printing.scryfallId(token.setCode(), token.collectorNumber()))
                    .or(() -> printing.scryfallIdByName(name))
                    .orElse(null);
        }
        return scryfallId(name, setCode, number);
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
        putIfPositive(amounts, "C", pool.getAmountOfColor((byte) ManaAtom.COLORLESS));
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
