package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.ClockView;
import com.manaforge.engine.api.EngineTypes.DeckEntryView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.CombatLine;
import com.manaforge.engine.api.EngineTypes.CommanderDamage;
import com.manaforge.engine.api.EngineTypes.DungeonRoom;
import com.manaforge.engine.api.EngineTypes.EffectView;
import com.manaforge.engine.api.EngineTypes.LogLine;
import com.manaforge.engine.api.EngineTypes.Opening;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import com.manaforge.engine.api.EngineTypes.PromptView;
import com.manaforge.engine.api.EngineTypes.StackItem;
import com.manaforge.engine.api.EngineTypes.TableState;
import com.manaforge.engine.api.PrintingIndex;
import com.manaforge.engine.api.MatchEngine;
import forge.ai.ComputerUtilCombat;
import forge.card.CardStateName;
import forge.card.ColorSet;
import forge.card.GamePieceType;
import forge.card.MagicColor;
import forge.card.mana.ManaAtom;
import forge.card.mana.ManaCost;
import forge.game.Game;
import forge.game.GameEntity;
import forge.game.GameLog;
import forge.game.GameLogEntry;
import forge.game.GameLogEntryType;
import forge.game.GameOutcome;
import forge.game.card.Card;
import forge.game.card.CardState;
import forge.game.combat.Combat;
import forge.game.keyword.Keyword;
import forge.game.player.Player;
import forge.game.player.RegisteredPlayer;
import forge.game.spellability.SpellAbility;
import forge.game.zone.Zone;
import forge.game.zone.ZoneType;
import forge.item.IPaperCard;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Turns Forge objects into the plain records the web layer reads. The opponent's hand is reduced to a count, libraries
 * to counts, and a face-down card to a placeholder unless the viewing seat may look at its front face. Only the viewing
 * seat's own hand is listed. Call only under EngineLock.
 * <p>
 * One projection round builds the parts every viewer sees the same way once (battlefield, graveyard, exile, command,
 * stack, combat, table, effects, and the views of face-up cards) and reuses them for every seat. Only the hand, the
 * library top, the decklist and face-down cards are built per viewer. The game log is converted incrementally: each seat
 * remembers how many raw Forge entries it already turned into lines and only converts the new ones.
 */
final class ViewProjector {

    static final String FACE_DOWN_NAME = "Face-down card";
    /** CR 903.10a. Forge checks the same number in Player.checkLoseCondition, without a name for it. */
    private static final int LETHAL_COMMANDER_DAMAGE = 21;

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
        logs.clear();
        deckLists.clear();
    }

    /** The Forge player of a seat. Kept from game start, so it stays reachable after that player loses. */
    Player player(int seat) {
        return seats.get(seat);
    }

    /** The player a seat's view is for, or null for the spectator's: visibleTo and mayLook read null as "everyone". */
    private Player viewer(int seat) {
        return seat == MatchEngine.SPECTATOR ? null : seats.get(seat);
    }

    /** The view for one seat. The prompt is attached only when it belongs to that seat. */
    MatchView project(Game game, int seat, long revision, String status, PromptView prompt) {
        return project(game, seat, revision, status, prompt, ClockView.disabled());
    }

    /** The view for one seat with the clock state MatchRuntime owns, identical for every viewer. */
    MatchView project(Game game, int seat, long revision, String status, PromptView prompt, ClockView clock) {
        return new Round(game, revision, status, prompt, clock).view(seat);
    }

    /**
     * One view per seat and then the spectator's, built in a single round so everything that does not depend on the
     * viewer is computed once. The prompt is attached only to the seat that owes it.
     */
    MatchView[] projectAll(Game game, long revision, String status, PromptView prompt, ClockView clock) {
        var round = new Round(game, revision, status, prompt, clock);
        var views = new MatchView[seats.size() + 1];
        for (int seat = 0; seat < seats.size(); seat++) {
            views[seat] = round.view(seat);
        }
        views[seats.size()] = round.view(MatchEngine.SPECTATOR);
        return views;
    }

    // ---- The public parts of one projection round ----

    /** A player's zones and public state, read once for the whole round. */
    private static final class PlayerData {
        final String name;
        final int life;
        final int handSize;
        final int librarySize;
        final List<Card> hand;
        final List<Card> library;
        final ZoneCards battlefield;
        final ZoneCards graveyard;
        final ZoneCards exile;
        final ZoneCards command;
        final Map<String, Integer> manaPool;
        final String dungeonName;
        final String dungeonRoom;
        final List<DungeonRoom> dungeonRooms;
        final int ringTempted;
        final Integer combatLife;
        final List<CommanderDamage> commanderDamage;

        PlayerData(Player player, ZoneCards battlefield, ZoneCards graveyard, ZoneCards exile, ZoneCards command,
                   List<Card> hand, List<Card> library, Map<String, Integer> manaPool, Card dungeon, int ringTempted,
                   Integer combatLife, List<CommanderDamage> commanderDamage) {
            this.name = player.getName();
            this.life = player.getLife();
            this.hand = hand;
            this.library = library;
            this.handSize = hand.size();
            this.librarySize = library.size();
            this.battlefield = battlefield;
            this.graveyard = graveyard;
            this.exile = exile;
            this.command = command;
            this.manaPool = manaPool;
            this.dungeonName = dungeon == null ? null : dungeon.getName();
            this.dungeonRoom = dungeon == null ? null : dungeon.getCurrentRoom();
            this.dungeonRooms = dungeon == null ? List.of() : dungeonRooms(dungeon);
            this.ringTempted = ringTempted;
            this.combatLife = combatLife;
            this.commanderDamage = commanderDamage;
        }
    }

    /** Cards of a zone, with the shared view of every face-up card and a null slot for each face-down one. */
    private static final class ZoneCards {
        final List<Card> cards;
        final List<CardView> shared;
        final boolean hidden;

        ZoneCards(List<Card> cards, List<CardView> shared, boolean hidden) {
            this.cards = cards;
            this.shared = shared;
            this.hidden = hidden;
        }
    }

    /** A stack object whose viewer-independent text is already worked out; a face-down host is finished per viewer. */
    private record StackTemplate(SpellAbility spell, Card host, String name, String description, String scryfallId,
                                 int caster, String kind, List<String> targets, boolean faceDown) {}

    private final class Round {
        final Game game;
        final long revision;
        final String status;
        final PromptView prompt;
        final ClockView clock;
        final int turn;
        final String phase;
        final int activeSeat;
        final boolean over;
        final Integer winner;
        final TableState table;
        final List<CombatLine> combat;
        final List<StackTemplate> stack;
        final List<ActiveEffects.Candidate> effects;
        final Map<Integer, Card> publicCards;
        final List<PlayerData> players;

        Round(Game game, long revision, String status, PromptView prompt, ClockView clock) {
            this.game = game;
            this.revision = revision;
            this.status = status;
            this.prompt = prompt;
            this.clock = clock;
            var phaseHandler = game.getPhaseHandler();
            var currentPhase = phaseHandler.getPhase();
            this.turn = phaseHandler.getTurn();
            this.phase = currentPhase == null ? "SETUP" : currentPhase.name();
            this.activeSeat = seatOf(phaseHandler.getPlayerTurn());
            this.over = game.isGameOver();
            this.winner = over ? winnerSeat(game) : null;
            this.table = table(game);
            this.combat = combat(game);
            this.stack = stackTemplates(game);
            this.effects = ActiveEffects.list(game, ViewProjector.this::seatOf);
            this.publicCards = publicCardMap(game);
            var built = new ArrayList<PlayerData>(seats.size());
            for (Player player : seats) {
                built.add(playerData(player));
            }
            this.players = List.copyOf(built);
        }

        private PlayerData playerData(Player player) {
            var command = new ArrayList<Card>();
            for (Card card : player.getCardsIn(ZoneType.Command)) {
                Card source = card.getEffectSource();
                boolean companionEffect = card.isImmutable() && source != null
                        && !source.getKeywords(Keyword.COMPANION).isEmpty();
                if (!companionEffect) {
                    command.add(card);
                }
            }
            return new PlayerData(player,
                    zoneCards(cardList(player.getCardsIn(ZoneType.Battlefield))),
                    zoneCards(cardList(player.getCardsIn(ZoneType.Graveyard))),
                    zoneCards(cardList(player.getCardsIn(ZoneType.Exile))),
                    zoneCards(command),
                    cardList(player.getCardsIn(ZoneType.Hand)),
                    cardList(player.getCardsIn(ZoneType.Library)),
                    manaPool(player),
                    dungeon(player),
                    player.getNumRingTemptedYou(),
                    combatLife(player),
                    commanderDamage(player));
        }

        /** Cards with a shared view for each face-up card; a face-down card gets a null slot to fill per viewer. */
        private ZoneCards zoneCards(List<Card> cards) {
            var shared = new ArrayList<CardView>(cards.size());
            boolean hidden = false;
            for (Card card : cards) {
                if (card.isFaceDown()) {
                    shared.add(null);
                    hidden = true;
                } else {
                    shared.add(cardView(card, null));
                }
            }
            return new ZoneCards(List.copyOf(cards), shared, hidden);
        }

        /** The zone as one viewer reads it: shared views for face-up cards, the face-down rules per viewer. */
        private List<CardView> views(ZoneCards zone, Player viewer) {
            if (!zone.hidden) {
                return List.copyOf(zone.shared);
            }
            var view = new ArrayList<CardView>(zone.cards.size());
            for (int index = 0; index < zone.cards.size(); index++) {
                CardView shared = zone.shared.get(index);
                view.add(shared != null ? shared : cardView(zone.cards.get(index), viewer));
            }
            return List.copyOf(view);
        }

        MatchView view(int seat) {
            Player viewer = viewer(seat);
            var playerViews = new ArrayList<PlayerView>(players.size());
            for (int index = 0; index < players.size(); index++) {
                playerViews.add(playerView(index, seat, viewer));
            }
            return new MatchView(
                    matchId,
                    seat,
                    revision,
                    turn,
                    phase,
                    activeSeat,
                    over,
                    winner,
                    status,
                    List.copyOf(playerViews),
                    stackFor(viewer),
                    prompt != null && prompt.seat() == seat ? prompt : null,
                    forgeRevision,
                    prompt == null ? null : prompt.seat(),
                    combat,
                    logFor(seat),
                    opening,
                    table,
                    effectsFor(viewer),
                    decklist(game, seat),
                    clock,
                    0);
        }

        private PlayerView playerView(int index, int viewerSeat, Player viewer) {
            PlayerData data = players.get(index);
            return new PlayerView(
                    index,
                    data.name,
                    data.life,
                    data.handSize,
                    data.librarySize,
                    handView(data, index, viewerSeat, viewer),
                    views(data.battlefield, viewer),
                    views(data.graveyard, viewer),
                    views(data.exile, viewer),
                    views(data.command, viewer),
                    data.manaPool,
                    libraryTop(data.library, viewer),
                    data.dungeonName,
                    data.dungeonRoom,
                    data.dungeonRooms,
                    data.ringTempted,
                    data.combatLife,
                    data.commanderDamage);
        }

        /** The hand this seat may read: its own cards, plus any it may look at (Telepathy, a look effect that lasts). */
        private List<CardView> handView(PlayerData data, int index, int viewerSeat, Player viewer) {
            var hand = new ArrayList<CardView>();
            for (Card card : data.hand) {
                if (index == viewerSeat || visibleTo(card, viewer)) {
                    hand.add(cardView(card, viewer));
                }
            }
            return List.copyOf(hand);
        }

        private CardView libraryTop(List<Card> library, Player viewer) {
            if (library.isEmpty()) {
                return null;
            }
            Card top = library.get(0);
            return mayLook(top, viewer) ? cardView(top, viewer) : null;
        }

        private List<StackItem> stackFor(Player viewer) {
            var items = new ArrayList<StackItem>(stack.size());
            for (StackTemplate entry : stack) {
                if (!entry.faceDown()) {
                    items.add(new StackItem(entry.name(), entry.scryfallId(), entry.description(), entry.caster(),
                            entry.kind(), entry.targets()));
                    continue;
                }
                boolean shown = visibleTo(entry.host(), viewer);
                String name = shown ? nameFor(entry.host(), viewer) : FACE_DOWN_NAME;
                String description = shown ? Objects.toString(entry.spell().getStackDescription(), name)
                        : "Face-down spell";
                String scryfallId = shown ? scryfallIdOf(entry.host()) : null;
                items.add(new StackItem(name, scryfallId, description, entry.caster(), entry.kind(), entry.targets()));
            }
            // Forge lists the top first; the API lists the bottom first, so the last item is the one that resolves next.
            Collections.reverse(items);
            return List.copyOf(items);
        }

        private List<EffectView> effectsFor(Player viewer) {
            var visible = new ArrayList<EffectView>(effects.size());
            for (ActiveEffects.Candidate candidate : effects) {
                if (visibleTo(candidate.card(), viewer)) {
                    visible.add(candidate.view());
                }
            }
            return List.copyOf(visible);
        }

        private List<LogLine> logFor(int seat) {
            updateLog(game, seat);
            List<LogLine> groups = grouped(rendered(game, seat, publicCards));
            int from = Math.max(0, groups.size() - LOG_LINES);
            return List.copyOf(groups.subList(from, groups.size()));
        }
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

    /**
     * The stack as Forge holds it, with the viewer-independent parts already worked out. A face-down host is left for
     * the viewer, since whether its front face is readable depends on the seat.
     */
    private List<StackTemplate> stackTemplates(Game game) {
        var items = new ArrayList<StackTemplate>();
        for (var entry : game.getStack()) {
            SpellAbility spell = entry.getSpellAbility();
            Card host = spell.getHostCard();
            boolean down = host != null && host.isFaceDown();
            int caster = seatOf(spell.getActivatingPlayer());
            String kind = kindOf(entry, spell);
            List<String> targets = targetNames(spell);
            if (down) {
                items.add(new StackTemplate(spell, host, null, null, null, caster, kind, targets, true));
            } else {
                String name = host == null ? "Ability" : publicName(host);
                String description = Objects.toString(spell.getStackDescription(), name);
                String scryfallId = host == null ? null : scryfallIdOf(host);
                items.add(new StackTemplate(spell, host, name, description, scryfallId, caster, kind, targets, false));
            }
        }
        return List.copyOf(items);
    }

    /** Every live public card by id, read once per round so a log line is a map lookup, not a zone scan. */
    private static Map<Integer, Card> publicCardMap(Game game) {
        var byId = new HashMap<Integer, Card>();
        for (ZoneType zone : List.of(ZoneType.Battlefield, ZoneType.Graveyard, ZoneType.Exile, ZoneType.Command,
                ZoneType.Stack)) {
            for (Card card : game.getCardsIn(zone)) {
                byId.putIfAbsent(card.getId(), card);
            }
        }
        return byId;
    }

    // ---- The game log ----

    /** How many lines of the game log a view carries. */
    private static final int LOG_LINES = 80;

    /** One converted raw entry or viewer note, before its card id and grouping are worked out for the current state. */
    private record RawLine(String type, String text, GameLogEntryType kind, String message,
                           forge.game.card.CardView source) {}

    /** What one seat has already converted: the raw entries and notes, oldest first. */
    private static final class SeatLog {
        int nextRaw;
        int noteCursor;
        final ArrayList<RawLine> lines = new ArrayList<>();

        void reset() {
            nextRaw = 0;
            noteCursor = 0;
            lines.clear();
        }
    }

    private final Map<Integer, SeatLog> logs = new ConcurrentHashMap<>();

    private SeatLog logState(int seat) {
        return logs.computeIfAbsent(seat, key -> new SeatLog());
    }

    /**
     * What happened, as Forge's own public game log records it: spells cast and resolved, land plays, combat, damage, life,
     * cards dying. Phase changes and mana are left out as noise. The viewer's own notes (cards revealed to it) are mixed in
     * where they happened. A finished match keeps this whole list for its replay and export.
     */
    List<LogLine> fullLog(Game game, int seat) {
        updateLog(game, seat);
        return grouped(rendered(game, seat, publicCardMap(game)));
    }

    /**
     * Converts the raw Forge entries this seat has not seen yet, interleaving its notes at their positions. Only the
     * conversion is incremental: a line's card id and its grouping depend on the zones as they are now, so the view
     * derives both from the converted lines on every projection. A truncated log (Forge's undo) resets the seat.
     */
    private void updateLog(Game game, int seat) {
        SeatLog state = logState(seat);
        Player viewer = viewer(seat);
        var notes = viewer != null && viewer.getController() instanceof HumanController human
                ? human.notes() : List.<HumanController.Note>of();
        GameLog gameLog = game.getGameLog();
        int size = gameLog.size();
        if (size < state.nextRaw) {
            state.reset();
        }
        if (size > state.nextRaw) {
            List<GameLogEntry> entries = gameLog.getAllEntries();
            int end = Math.min(size, entries.size());
            for (int index = state.nextRaw; index < end; index++) {
                while (state.noteCursor < notes.size() && notes.get(state.noteCursor).at() <= index) {
                    addNote(state, notes.get(state.noteCursor).text());
                    state.noteCursor++;
                }
                GameLogEntry entry = entries.get(index);
                GameLogEntryType type = entry.type();
                if (type == GameLogEntryType.PHASE || type == GameLogEntryType.MANA
                        || entry.message() == null || entry.message().isBlank()) {
                    continue;
                }
                addEntry(state, type, entry.message(), entry.sourceCard());
            }
            state.nextRaw = end;
        }
        // A note can be written for the position after the last entry (its reveal happened next); it trails the log.
        while (state.noteCursor < notes.size() && notes.get(state.noteCursor).at() <= state.nextRaw) {
            addNote(state, notes.get(state.noteCursor).text());
            state.noteCursor++;
        }
    }

    private static void addNote(SeatLog state, String text) {
        state.lines.add(new RawLine("information", text, null, null, null));
    }

    /**
     * Adds one entry. A resolve line's text reads the card's current state (its oracle text, whether it is face down), so
     * that text is kept as the message and worked out per projection; every other line's text is fixed once.
     */
    private static void addEntry(SeatLog state, GameLogEntryType type, String message,
                                 forge.game.card.CardView source) {
        String name = type.name().toLowerCase(Locale.ROOT);
        boolean liveText = type == GameLogEntryType.STACK_RESOLVE && source != null;
        state.lines.add(new RawLine(name, liveText ? null : logText(type, message, source), type,
                liveText ? message : null, source));
    }

    /** The converted lines with their card ids worked out for the current zones, ungrouped. */
    private List<LogLine> rendered(Game game, int seat, Map<Integer, Card> publicCards) {
        SeatLog state = logState(seat);
        Player viewer = viewer(seat);
        var lines = new ArrayList<LogLine>(state.lines.size());
        for (RawLine raw : state.lines) {
            String text = raw.message() != null ? logText(raw.kind(), raw.message(), raw.source()) : raw.text();
            lines.add(new LogLine(raw.type(), text, logCard(publicCards, viewer, raw.source()), 1));
        }
        return lines;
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
     * The card a log line is about, as it stands now, when this viewer can see it: its engine id, which the table shows
     * on a hover. Null when Forge named no card, when the card is face down to this viewer, or when it has left public
     * zones for good (a token that died), so its text is never handed to a seat that cannot see the card.
     */
    private static Integer logCard(Map<Integer, Card> publicCards, Player viewer, forge.game.card.CardView source) {
        if (source == null || source.isFaceDown() || source.getId() <= 0) {
            return null;
        }
        Card card = publicCards.get(source.getId());
        return card != null && visibleTo(card, viewer) ? card.getId() : null;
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
    static String logText(GameLogEntryType type, String message, forge.game.card.CardView source) {
        String text = ZONE_NOTE.matcher(CARD_ID.matcher(message).replaceAll("")).replaceAll("").strip();
        if (type != GameLogEntryType.STACK_RESOLVE || source == null || source.isFaceDown()) {
            return text;
        }
        var state = source.getCurrentState();
        String oracle = state.getOracleText();
        if (oracle == null || oracle.isBlank()) {
            return text;
        }
        String rest = text.replace(Objects.toString(state.getName(), ""), "").replaceAll("\\([^)]*\\)", "")
                .replaceAll("[-\\u2013:\\u00b7\\s]+", " ").strip();
        if (rest.isEmpty() || BARE_TYPE.matcher(rest).matches()) {
            // Paragraphs of rules text are separated by a dot, so "Flying" and "When ..." read as two abilities.
            return text + ": " + oracle.strip().replaceAll("\\s*\\R+\\s*", " · ");
        }
        return text;
    }

    // ---- The decklist ----

    /** One kind of the viewer's own deck, with its printing resolved once per match. */
    private record DeckBase(String name, String scryfallId, int copies) {}

    private final Map<Integer, List<DeckBase>> deckLists = new ConcurrentHashMap<>();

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
        List<DeckBase> bases = deckLists.computeIfAbsent(seat, key -> deckBases(deck));
        var inLibrary = new HashMap<String, Integer>();
        for (Card card : seats.get(seat).getCardsIn(ZoneType.Library)) {
            inLibrary.merge(card.getName(), 1, Integer::sum);
        }
        var entries = new ArrayList<DeckEntryView>(bases.size());
        for (DeckBase base : bases) {
            entries.add(new DeckEntryView(base.name(), base.scryfallId(), base.copies(),
                    inLibrary.getOrDefault(base.name(), 0)));
        }
        return List.copyOf(entries);
    }

    private List<DeckBase> deckBases(DeckSpec deck) {
        var entries = new ArrayList<DeckBase>();
        addDeckBases(entries, deck.mainboard());
        addDeckBases(entries, deck.commanders());
        if (deck.companion() != null) {
            addDeckBases(entries, List.of(deck.companion()));
        }
        return List.copyOf(entries);
    }

    /** Appends one base per distinct card name in refs, with its starting copies and its catalog id. */
    private void addDeckBases(List<DeckBase> entries, List<CardRef> refs) {
        var byName = new LinkedHashMap<String, int[]>();
        var printingOf = new LinkedHashMap<String, CardRef>();
        for (CardRef ref : refs) {
            byName.computeIfAbsent(ref.name(), name -> new int[1])[0] += ref.quantity();
            printingOf.putIfAbsent(ref.name(), ref);
        }
        for (var entry : byName.entrySet()) {
            String name = entry.getKey();
            CardRef ref = printingOf.get(name);
            String scryfallId = null;
            if (ref.setCode() != null && ref.collectorNumber() != null) {
                scryfallId = printingId(ref.setCode(), ref.collectorNumber()).orElse(null);
            }
            if (scryfallId == null) {
                scryfallId = scryfallIdByName(name).orElse(null);
            }
            entries.add(new DeckBase(name, scryfallId, entry.getValue()[0]));
        }
    }

    // ---- The card views ----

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

    /**
     * Whether a viewer may see the card's identity: a card in its own hand, a hand an effect lets it look at ("Your
     * opponents play with their hands revealed"), a card an effect lets it look at wherever it lies (a library top, a card
     * exiled face down by Praetor's Grasp), a face-up public zone, or a face-down card the rules let it look at. The last
     * case covers a controller's own face-down permanent (CR 708.2) and the cards an effect lets a player look at while
     * they are face down, such as a foretold card or one cast from an opponent's library (CR 406.3). Forge records those
     * permissions, so an opponent still gets only the placeholder. A null viewer is a spectator, who sees a card only
     * when every player of the game does.
     */
    static boolean visibleTo(Card card, Player viewer) {
        if (viewer == null) {
            for (Player player : card.getGame().getRegisteredPlayers()) {
                if (!visibleTo(card, player)) {
                    return false;
                }
            }
            return true;
        }
        Zone zone = card.getLastKnownZone();
        if (zone != null && zone.is(ZoneType.Hand)) {
            // The hand is a player's open zone to that player: no need to copy the whole hand to test membership.
            return zone.getPlayer() == viewer || card.mayPlayerLook(viewer);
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

    /** Whether an effect lets the viewer look at the card. For a spectator (null), whether it lets every player. */
    private static boolean mayLook(Card card, Player viewer) {
        if (viewer != null) {
            return card.mayPlayerLook(viewer);
        }
        for (Player player : card.getGame().getRegisteredPlayers()) {
            if (!card.mayPlayerLook(player)) {
                return false;
            }
        }
        return true;
    }

    // ---- Combat, the table and the dungeon ----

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
     * What each commander has dealt this player in combat, by the seat that owns it. Which card is a commander is public
     * wherever it lies (CR 903.3), so the printed name stands even for one that is face down or copying something.
     */
    private List<CommanderDamage> commanderDamage(Player player) {
        var dealt = new ArrayList<CommanderDamage>();
        for (var entry : player.getCommanderDamage()) {
            Card commander = entry.getKey();
            if (entry.getValue() <= 0) {
                continue;
            }
            IPaperCard printed = commander.getPaperCard();
            String name = frontName(commander);
            dealt.add(new CommanderDamage(commander.getId(), name,
                    printingId(commander, name, printed == null ? null : printed.getEdition(),
                            printed == null ? null : printed.getCollectorNumber()),
                    seatOf(commander.getOwner()), entry.getValue(), LETHAL_COMMANDER_DAMAGE));
        }
        // Forge keeps them in a hash map: a fixed order keeps the views of one state equal.
        dealt.sort(Comparator.comparingInt(CommanderDamage::ownerSeat).thenComparingInt(CommanderDamage::cardId));
        return List.copyOf(dealt);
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

    // ---- The stack ----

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

    // ---- Card metadata ----

    /** The combat keywords the table shows as badges, in this order. */
    private static final List<Keyword> BADGE_KEYWORDS = List.of(Keyword.FLYING, Keyword.REACH, Keyword.TRAMPLE,
            Keyword.FIRST_STRIKE, Keyword.DOUBLE_STRIKE, Keyword.DEATHTOUCH, Keyword.LIFELINK, Keyword.VIGILANCE,
            Keyword.HASTE, Keyword.MENACE, Keyword.HEXPROOF, Keyword.SHROUD, Keyword.INDESTRUCTIBLE);

    /** The badge keywords the card has now, printed or granted (an Equipment's trample, an anthem's flying). */
    private static List<String> keywords(Card card) {
        var held = new ArrayList<String>();
        for (Keyword keyword : BADGE_KEYWORDS) {
            if (card.hasKeyword(keyword)) {
                held.add(keyword.name().toLowerCase(Locale.ROOT));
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

    static String manaCost(ManaCost cost) {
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

    static String colors(ColorSet color) {
        int mask = color.getColor();
        var letters = new ArrayList<String>();
        for (byte part : new byte[] {MagicColor.WHITE, MagicColor.BLUE, MagicColor.BLACK, MagicColor.RED, MagicColor.GREEN}) {
            if ((mask & part) != 0) {
                letters.add(MagicColor.toShortString(part));
            }
        }
        return letters.isEmpty() ? null : String.join(",", letters);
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

    // ---- Printing ids ----

    /** Per-set lookup cache: the printing index lowercases and joins its key on every call, so ask it once per pair. */
    private final Map<String, Map<String, Optional<String>>> printingIds = new ConcurrentHashMap<>();

    /** Per-name lookup cache: resolving a card name is a hot path and the catalog does not change during a match. */
    private final Map<String, Optional<String>> printingIdsByName = new ConcurrentHashMap<>();

    private Optional<String> printingId(String setCode, String collectorNumber) {
        if (setCode == null || collectorNumber == null) {
            return Optional.empty();
        }
        return printingIds.computeIfAbsent(setCode, key -> new ConcurrentHashMap<>())
                .computeIfAbsent(collectorNumber, number -> printing.scryfallId(setCode, number));
    }

    private Optional<String> scryfallIdByName(String name) {
        if (name == null) {
            return Optional.empty();
        }
        return printingIdsByName.computeIfAbsent(name, printing::scryfallIdByName);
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
                    .flatMap(token -> printingId(token.setCode(), token.collectorNumber()))
                    .or(() -> scryfallIdByName(name))
                    .orElse(null);
        }
        return scryfallId(name, setCode, number);
    }

    private String scryfallId(String name, String setCode, String number) {
        if (setCode != null && number != null) {
            Optional<String> exact = printingId(setCode, number);
            if (exact.isPresent()) {
                return exact.get();
            }
        }
        return scryfallIdByName(name).orElse(null);
    }

    private String scryfallIdOf(Card card) {
        IPaperCard printed = card.getPaperCard();
        return printingId(card, card.getName(), printed == null ? null : printed.getEdition(),
                printed == null ? null : printed.getCollectorNumber());
    }

    // ---- Seats ----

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

    /**
     * Test seam: the same view built the straightforward way, one viewer at a time, recomputing every zone, the stack,
     * the effects and the whole game log from scratch instead of sharing them or reading the incremental log. The
     * equivalence test compares it with {@link #projectAll} so a sharing bug cannot hide.
     */
    MatchView reference(Game game, int seat, long revision, String status, PromptView prompt, ClockView clock) {
        var phaseHandler = game.getPhaseHandler();
        var phase = phaseHandler.getPhase();
        boolean over = game.isGameOver();
        var players = new ArrayList<PlayerView>();
        for (int index = 0; index < seats.size(); index++) {
            players.add(referencePlayerView(index, seat));
        }
        return new MatchView(
                matchId,
                seat,
                revision,
                phaseHandler.getTurn(),
                phase == null ? "SETUP" : phase.name(),
                seatOf(phaseHandler.getPlayerTurn()),
                over,
                over ? winnerSeat(game) : null,
                status,
                List.copyOf(players),
                referenceStack(game, seat),
                prompt != null && prompt.seat() == seat ? prompt : null,
                forgeRevision,
                prompt == null ? null : prompt.seat(),
                combat(game),
                referenceLog(game, seat),
                opening,
                table(game),
                ActiveEffects.of(game, seats.get(seat), this::seatOf),
                referenceDecklist(seat),
                clock,
                0);
    }

    private PlayerView referencePlayerView(int index, int viewerSeat) {
        Player player = seats.get(index);
        Player viewer = seats.get(viewerSeat);
        var hand = new ArrayList<CardView>();
        for (Card card : player.getCardsIn(ZoneType.Hand)) {
            if (index == viewerSeat || visibleTo(card, viewer)) {
                hand.add(cardView(card, viewer));
            }
        }
        var command = new ArrayList<Card>();
        for (Card card : player.getCardsIn(ZoneType.Command)) {
            Card source = card.getEffectSource();
            boolean companionEffect = card.isImmutable() && source != null
                    && !source.getKeywords(Keyword.COMPANION).isEmpty();
            if (!companionEffect) {
                command.add(card);
            }
        }
        Card dungeon = dungeon(player);
        var library = player.getCardsIn(ZoneType.Library);
        CardView top = null;
        if (!library.isEmpty() && library.get(0).mayPlayerLook(viewer)) {
            top = cardView(library.get(0), viewer);
        }
        return new PlayerView(
                index,
                player.getName(),
                player.getLife(),
                player.getCardsIn(ZoneType.Hand).size(),
                library.size(),
                List.copyOf(hand),
                referenceCards(player.getCardsIn(ZoneType.Battlefield), viewer),
                referenceCards(player.getCardsIn(ZoneType.Graveyard), viewer),
                referenceCards(player.getCardsIn(ZoneType.Exile), viewer),
                referenceCards(command, viewer),
                manaPool(player),
                top,
                dungeon == null ? null : dungeon.getName(),
                dungeon == null ? null : dungeon.getCurrentRoom(),
                dungeon == null ? List.of() : dungeonRooms(dungeon),
                player.getNumRingTemptedYou(),
                combatLife(player),
                commanderDamage(player));
    }

    private List<CardView> referenceCards(Iterable<Card> cards, Player viewer) {
        var views = new ArrayList<CardView>();
        for (Card card : cards) {
            views.add(cardView(card, viewer));
        }
        return List.copyOf(views);
    }

    private List<StackItem> referenceStack(Game game, int viewerSeat) {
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
        Collections.reverse(items);
        return List.copyOf(items);
    }

    /** The old full conversion of the game log, straight through, for the equivalence test. */
    List<LogLine> referenceFullLog(Game game, int seat) {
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
            GameLogEntryType type = entry.type();
            if (type == GameLogEntryType.PHASE || type == GameLogEntryType.MANA
                    || entry.message() == null || entry.message().isBlank()) {
                continue;
            }
            lines.add(new LogLine(type.name().toLowerCase(Locale.ROOT),
                    logText(type, entry.message(), entry.sourceCard()),
                    referenceLogCard(game, seats.get(seat), entry.sourceCard()), 1));
        }
        for (var note : notes) {
            if (note.at() >= index) {
                lines.add(new LogLine("information", note.text()));
            }
        }
        return grouped(lines);
    }

    private List<LogLine> referenceLog(Game game, int seat) {
        List<LogLine> lines = referenceFullLog(game, seat);
        return List.copyOf(lines.subList(Math.max(0, lines.size() - LOG_LINES), lines.size()));
    }

    private static Integer referenceLogCard(Game game, Player viewer, forge.game.card.CardView source) {
        if (source == null || source.isFaceDown() || source.getId() <= 0) {
            return null;
        }
        for (ZoneType zone : List.of(ZoneType.Battlefield, ZoneType.Graveyard, ZoneType.Exile, ZoneType.Command,
                ZoneType.Stack)) {
            for (Card card : game.getCardsIn(zone)) {
                if (card.getId() == source.getId()) {
                    return visibleTo(card, viewer) ? card.getId() : null;
                }
            }
        }
        return null;
    }

    private List<DeckEntryView> referenceDecklist(int seat) {
        if (decks == null || seat < 0 || seat >= decks.size() || decks.get(seat) == null) {
            return List.of();
        }
        var inLibrary = new HashMap<String, Integer>();
        for (Card card : seats.get(seat).getCardsIn(ZoneType.Library)) {
            inLibrary.merge(card.getName(), 1, Integer::sum);
        }
        var entries = new ArrayList<DeckEntryView>();
        for (DeckBase base : deckBases(decks.get(seat))) {
            entries.add(new DeckEntryView(base.name(), base.scryfallId(), base.copies(),
                    inLibrary.getOrDefault(base.name(), 0)));
        }
        return List.copyOf(entries);
    }

    // ---- Helpers ----

    private static List<Card> cardList(Iterable<Card> cards) {
        var list = new ArrayList<Card>();
        for (Card card : cards) {
            list.add(card);
        }
        return List.copyOf(list);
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
}
