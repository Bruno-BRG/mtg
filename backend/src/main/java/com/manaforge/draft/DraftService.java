package com.manaforge.draft;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manaforge.auth.AuthPrincipal;
import com.manaforge.cards.CardPrintingIndex;
import com.manaforge.cards.CardRecord;
import com.manaforge.cards.CardRepository;
import com.manaforge.decks.BotDecks;
import com.manaforge.decks.DeckService;
import com.manaforge.decks.DeckService.DeckEntry;
import com.manaforge.draft.DraftRepository.DraftRow;
import com.manaforge.draft.DraftRepository.SeatRow;
import com.manaforge.draft.DraftViews.Build;
import com.manaforge.draft.DraftViews.BuiltDeck;
import com.manaforge.draft.DraftViews.Card;
import com.manaforge.draft.DraftViews.DraftSummary;
import com.manaforge.draft.DraftViews.DraftView;
import com.manaforge.draft.DraftViews.Player;
import com.manaforge.draft.DraftViews.PodTable;
import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineTypes.BoosterSet;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckLines;
import com.manaforge.engine.api.EngineTypes.PackCard;
import com.manaforge.engine.draft.DraftPod;
import com.manaforge.engine.draft.DraftPod.State;
import com.manaforge.tables.TableService;
import com.manaforge.tables.TableService.DraftedSeat;
import com.manaforge.web.ApiException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Booster draft and sealed deck. A pod's packs move by the engine's DraftPod; this keeps the pod, says who may do what,
 * and turns each pool into a deck and a table. Every change holds the pod's row, so two picks never cross.
 */
@Service
public class DraftService {

    /** The deck and table format name of drafted and sealed decks. */
    public static final String FORMAT = "limited";

    private static final int LIFE = 20;
    private static final int DECK_SIZE = 40;
    private static final int MAX_LANDS = 60;
    /** How long a person may look at a pack while other people wait for it. */
    static final Duration PICK_LIMIT = Duration.ofSeconds(75);
    /** Without 0, 1, i, l and o, which are misread. A code is the invite, so it is long enough not to be guessed. */
    private static final String CODE_LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
    private static final int CODE_LENGTH = 12;
    private static final List<String> BASIC_LANDS = List.of("Plains", "Island", "Swamp", "Mountain", "Forest");

    private final EngineCatalog engine;
    private final DraftRepository drafts;
    private final CardRepository cards;
    private final CardPrintingIndex printings;
    private final DeckService decks;
    private final BotDecks botDecks;
    private final TableService tables;
    private final ObjectMapper json;
    private final SecureRandom random = new SecureRandom();

    DraftService(EngineCatalog engine, DraftRepository drafts, CardRepository cards, CardPrintingIndex printings,
            DeckService decks, BotDecks botDecks, TableService tables, ObjectMapper json) {
        this.engine = engine;
        this.drafts = drafts;
        this.cards = cards;
        this.printings = printings;
        this.decks = decks;
        this.botDecks = botDecks;
        this.tables = tables;
        this.json = json;
    }

    List<BoosterSet> sets() {
        return engine.boosterSets();
    }

    List<DraftSummary> mine(AuthPrincipal principal) {
        return drafts.ofUser(principal.id()).stream()
                .map(draft -> {
                    List<SeatRow> seats = drafts.seats(draft.id());
                    int people = (int) seats.stream().filter(seat -> seat.userId() != null).count();
                    return new DraftSummary(
                            draft.code(), draft.kind(), draft.setName(), draft.status(), people, seats.size());
                })
                .toList();
    }

    @Transactional
    DraftView create(AuthPrincipal principal, String kind, String setCode, Integer seats) {
        if (!DraftPod.DRAFT.equals(kind) && !DraftPod.SEALED.equals(kind)) {
            throw ApiException.invalid("kind", "Choose a draft or a sealed event.");
        }
        BoosterSet set = engine.boosterSets().stream()
                .filter(known -> known.code().equals(setCode))
                .findFirst()
                .orElseThrow(() -> ApiException.invalid("set", "Choose a set with booster packs."));
        int count = seats == null ? DraftPod.MAX_SEATS : seats;
        if (count < DraftPod.MIN_SEATS || count > DraftPod.MAX_SEATS) {
            throw ApiException.invalid("seats", "A pod has two to eight seats.");
        }
        String code = random.ints(CODE_LENGTH, 0, CODE_LETTERS.length())
                .mapToObj(i -> String.valueOf(CODE_LETTERS.charAt(i)))
                .collect(Collectors.joining());
        drafts.insert(code, principal.id(), kind, set.code(), set.name(), count);
        return view(principal, code);
    }

    /** The pod as the caller sees it. Someone who took too long over a pack that others wait for gets a card here. */
    @Transactional
    DraftView show(AuthPrincipal principal, String code) {
        DraftRow draft = drafts.find(code).orElseThrow(DraftService::unknown);
        if ("drafting".equals(draft.status()) && overdue(draft, state(draft))) {
            DraftRow held = lock(code);
            State state = state(held);
            if (overdue(held, state)) {
                save(held, DraftPod.hurry(engine, state, PICK_LIMIT.toMillis(), System.currentTimeMillis()));
            }
        }
        return view(principal, code);
    }

    /** Whoever has the pod's code may take an open seat until it starts. */
    @Transactional
    DraftView join(AuthPrincipal principal, String code) {
        DraftRow draft = lock(code);
        List<SeatRow> seats = drafts.seats(draft.id());
        if (seatOf(seats, principal).isEmpty()) {
            requireStatus(draft, "waiting", "This pod has already started.");
            SeatRow open = seats.stream()
                    .filter(seat -> seat.userId() == null)
                    .findFirst()
                    .orElseThrow(() -> ApiException.conflict("This pod is full."));
            drafts.sit(draft.id(), open.seat(), principal.id(), null);
        }
        return view(principal, code);
    }

    /**
     * The caller gets up. A bot drafts on in their place; a pod that has not started loses its host's pod with the host,
     * and one without people is deleted. Decks already built stay with their owners.
     */
    @Transactional
    void leave(AuthPrincipal principal, String code) {
        DraftRow draft = lock(code);
        List<SeatRow> seats = drafts.seats(draft.id());
        SeatRow mine = requireSeat(seats, principal);
        boolean waiting = "waiting".equals(draft.status());
        long people = seats.stream().filter(seat -> seat.userId() != null).count();
        if (people == 1 || waiting && draft.hostUserId() == principal.id()) {
            drafts.delete(draft.id());
        } else if (waiting) {
            drafts.sit(draft.id(), mine.seat(), null, null);
        } else {
            drafts.sit(draft.id(), mine.seat(), null, TableService.botName(names(seats)));
            save(draft, DraftPod.leave(engine, state(draft), mine.seat(), System.currentTimeMillis()));
        }
    }

    /** The host opens the packs. Bots take the seats still open. */
    @Transactional
    DraftView start(AuthPrincipal principal, String code) {
        DraftRow draft = lock(code);
        if (draft.hostUserId() != principal.id()) {
            throw ApiException.forbidden("Only the host can start this pod.");
        }
        requireStatus(draft, "waiting", "This pod has already started.");
        List<SeatRow> seats = drafts.seats(draft.id());
        Set<String> taken = names(seats);
        for (SeatRow seat : seats) {
            if (seat.userId() == null) {
                String name = TableService.botName(taken);
                taken.add(name);
                drafts.sit(draft.id(), seat.seat(), null, name);
            }
        }
        List<Boolean> bots = seats.stream().map(seat -> seat.userId() == null).toList();
        save(draft, DraftPod.open(engine, draft.kind(), draft.setCode(), bots, System.currentTimeMillis()));
        return view(principal, code);
    }

    /** taken is how many cards the caller had when they chose, so a request sent twice does not take two cards. */
    @Transactional
    DraftView pick(AuthPrincipal principal, String code, Integer card, Integer taken) {
        DraftRow draft = lock(code);
        SeatRow mine = requireSeat(drafts.seats(draft.id()), principal);
        requireStatus(draft, "drafting", "There is no pack to pick from.");
        State state = state(draft);
        if (taken == null || taken != state.seats().get(mine.seat()).pool().size()) {
            throw ApiException.conflict("That pick was already made.");
        }
        try {
            save(draft, DraftPod.pick(engine, state, mine.seat(), card == null ? -1 : card, System.currentTimeMillis()));
        } catch (IllegalArgumentException refused) {
            throw ApiException.invalid("card", refused.getMessage());
        }
        return view(principal, code);
    }

    Build suggest(AuthPrincipal principal, String code) {
        DraftRow draft = drafts.find(code).orElseThrow(DraftService::unknown);
        SeatRow mine = requireSeat(drafts.seats(draft.id()), principal);
        requireStatus(draft, "building", "Finish the draft before you build a deck.");
        return botBuild(state(draft).seats().get(mine.seat()).pool());
    }

    /** Saves the caller's deck. A second one replaces the first, so the pod has one deck for each person. */
    @Transactional
    DraftView saveDeck(AuthPrincipal principal, String code, String name, Build build) {
        DraftRow draft = lock(code);
        SeatRow mine = requireSeat(drafts.seats(draft.id()), principal);
        requireStatus(draft, "building", "Finish the draft before you build a deck.");
        List<PackCard> pool = state(draft).seats().get(mine.seat()).pool();
        Build checked = checked(build, pool.size());
        String title = name == null || name.isBlank() ? deckName(draft, null) : name.strip();
        if (title.length() > 100) {
            throw ApiException.invalid("name", "A deck name has at most 100 characters.");
        }
        long deck = decks.saveLimited(principal.id(), mine.deckId(), title, entries(pool, checked));
        drafts.setDeck(draft.id(), mine.seat(), deck, write(checked));
        return view(principal, code);
    }

    /** A new table for the caller and the chosen seats of the pod, each with the deck it drafted. */
    @Transactional
    String openTable(AuthPrincipal principal, String code, List<Integer> opponents, String level) {
        DraftRow draft = lock(code);
        List<SeatRow> seats = drafts.seats(draft.id());
        SeatRow mine = requireSeat(seats, principal);
        requireStatus(draft, "building", "Finish the draft before you play.");
        if (mine.deckId() == null) {
            throw ApiException.conflict("Build your deck before you play.");
        }
        Set<Integer> chosen = opponents == null ? Set.of() : new HashSet<>(opponents);
        if (chosen.isEmpty() || chosen.size() > 3 || chosen.contains(mine.seat())
                || chosen.stream().anyMatch(seat -> seat == null || seat < 0 || seat >= seats.size())) {
            throw ApiException.invalid("seats", "Choose one to three opponents from the pod.");
        }
        var players = new ArrayList<DraftedSeat>();
        players.add(new DraftedSeat(principal.id(), null, mine.deckId()));
        for (SeatRow seat : seats) {
            if (!chosen.contains(seat.seat())) {
                continue;
            }
            if (!seat.bot() && seat.deckId() == null) {
                throw ApiException.conflict(seat.name() + " has not built a deck yet.");
            }
            long deck = seat.deckId() != null ? seat.deckId() : botDeck(draft, seat);
            players.add(new DraftedSeat(seat.userId(), seat.bot() ? seat.name() : null, deck));
        }
        var table = tables.createDrafted(principal, draft.setName(), FORMAT, LIFE, players, level);
        drafts.addTable(draft.id(), table.id());
        return table.code();
    }

    /** A bot builds its deck when someone first plays against it. */
    private long botDeck(DraftRow draft, SeatRow seat) {
        List<PackCard> pool = state(draft).seats().get(seat.seat()).pool();
        Build build = botBuild(pool);
        long deck = decks.saveLimited(
                botDecks.owner().id(), null, deckName(draft, seat.name()), entries(pool, build));
        drafts.setDeck(draft.id(), seat.seat(), deck, write(build));
        return deck;
    }

    private static String deckName(DraftRow draft, String player) {
        String name = draft.setName() + (DraftPod.SEALED.equals(draft.kind()) ? " sealed" : " draft")
                + (player == null ? "" : " · " + player);
        return name.length() > 100 ? name.substring(0, 100) : name;
    }

    /** The engine's deck, told as places in the pool. */
    private Build botBuild(List<PackCard> pool) {
        DeckLines lines = engine.limitedDeck(pool);
        var main = new ArrayList<Integer>();
        var lands = new LinkedHashMap<String, Integer>();
        for (CardRef line : lines.mainboard()) {
            if (BASIC_LANDS.contains(line.name())) {
                lands.merge(line.name(), line.quantity(), Integer::sum);
                continue;
            }
            int left = line.quantity();
            for (int i = 0; i < pool.size() && left > 0; i++) {
                if (!main.contains(i) && pool.get(i).name().equals(line.name())) {
                    main.add(i);
                    left--;
                }
            }
        }
        return new Build(main.stream().sorted().toList(), lands);
    }

    private static Build checked(Build build, int poolSize) {
        List<Integer> main = build.main() == null ? List.of() : build.main();
        Map<String, Integer> lands = build.lands() == null ? Map.of() : build.lands();
        if (main.stream().anyMatch(place -> place == null || place < 0 || place >= poolSize)
                || new HashSet<>(main).size() != main.size()) {
            throw ApiException.invalid("main", "Choose cards from your pool, each of them once.");
        }
        if (lands.entrySet().stream().anyMatch(land -> !BASIC_LANDS.contains(land.getKey())
                || land.getValue() == null || land.getValue() < 0 || land.getValue() > MAX_LANDS)) {
            throw ApiException.invalid("lands", "Add up to 60 of each basic land.");
        }
        if (main.size() + lands.values().stream().mapToInt(Integer::intValue).sum() < DECK_SIZE) {
            throw ApiException.invalid("main", "A drafted deck has at least 40 cards.");
        }
        return new Build(main.stream().sorted().toList(), new LinkedHashMap<>(lands));
    }

    /** The deck's cards in the printings the packs held; the rest of the pool is its sideboard. */
    private List<DeckEntry> entries(List<PackCard> pool, Build build) {
        Set<Integer> main = new HashSet<>(build.main());
        List<CardRecord> known = records(pool);
        var entries = new LinkedHashMap<DeckEntry, Integer>();
        var missing = new ArrayList<String>();
        for (int i = 0; i < pool.size(); i++) {
            CardRecord card = known.get(i);
            if (card != null) {
                entries.merge(new DeckEntry(card, 1, main.contains(i) ? "mainboard" : "sideboard"), 1, Integer::sum);
            } else if (main.contains(i)) {
                missing.add(pool.get(i).name());
            }
        }
        Map<String, CardRecord> basics = cards.findPlayablePrintings(BASIC_LANDS);
        build.lands().forEach((name, count) -> {
            CardRecord land = basics.get(name);
            if (land == null) {
                missing.add(name);
            } else if (count > 0) {
                entries.merge(new DeckEntry(land, 1, "mainboard"), count, Integer::sum);
            }
        });
        if (!missing.isEmpty()) {
            throw ApiException.unprocessable("The card catalog does not hold every card of this deck.",
                    Map.of("main", missing));
        }
        return entries.entrySet().stream()
                .map(entry -> new DeckEntry(entry.getKey().card(), entry.getValue(), entry.getKey().zone()))
                .toList();
    }

    /** The catalog's card for each pool card: the same printing, or another of that name. Null where it has neither. */
    private List<CardRecord> records(List<PackCard> pool) {
        List<String> ids = pool.stream()
                .map(card -> printings.scryfallId(card.setCode(), card.collectorNumber())
                        .or(() -> printings.scryfallIdByName(card.name())).orElse(null))
                .toList();
        Map<String, CardRecord> known = cards.findByScryfallIds(ids.stream().filter(Objects::nonNull).distinct().toList());
        return ids.stream().map(id -> id == null ? null : known.get(id)).toList();
    }

    private List<Card> views(List<PackCard> pool) {
        List<CardRecord> known = records(pool);
        var views = new ArrayList<Card>();
        for (int i = 0; i < pool.size(); i++) {
            PackCard card = pool.get(i);
            CardRecord record = known.get(i);
            views.add(record == null
                    ? new Card(card.name(), card.setCode(), card.collectorNumber(), null, "", 0, "", "", "")
                    : new Card(record.name(), card.setCode(), card.collectorNumber(), record.scryfallId(),
                            record.manaCost(), record.cmc(), record.typeLine(), record.colors(), record.rarity()));
        }
        return views;
    }

    private DraftView view(AuthPrincipal principal, String code) {
        DraftRow draft = drafts.find(code).orElseThrow(DraftService::unknown);
        List<SeatRow> seats = drafts.seats(draft.id());
        Optional<SeatRow> mine = seatOf(seats, principal);
        if (mine.isEmpty() && !"waiting".equals(draft.status())) {
            throw ApiException.forbidden("This pod has already started.");
        }
        State state = state(draft);
        List<Player> players = seats.stream()
                .map(seat -> {
                    DraftPod.Seat place = state == null ? null : state.seats().get(seat.seat());
                    return new Player(seat.seat(), seat.name(), seat.bot(), place == null ? 0 : place.pool().size(),
                            place == null ? 0 : place.packs().size(),
                            "building".equals(draft.status()) && (seat.bot() || seat.deckId() != null));
                })
                .toList();
        DraftPod.Seat place = state == null || mine.isEmpty() ? null : state.seats().get(mine.get().seat());
        List<PackCard> pack = place == null || place.packs().isEmpty() ? List.of() : place.packs().get(0);
        Long secondsLeft = pack.isEmpty() || !timed(seats) ? null
                : Math.max(0, (place.since() + PICK_LIMIT.toMillis() - System.currentTimeMillis()) / 1000);
        return new DraftView(draft.code(), draft.kind(), draft.setCode(), draft.setName(), draft.status(),
                draft.hostUserId() == principal.id(), mine.map(SeatRow::seat).orElse(null),
                state == null ? 0 : state.round(), DraftPod.SEALED.equals(draft.kind()) ? 0 : DraftPod.ROUNDS,
                players, views(pack), place == null ? List.of() : views(place.pool()), secondsLeft, built(mine.orElse(null)),
                mine.isEmpty() ? List.of() : drafts.tables(draft.id(), principal.id()).stream()
                        .map(table -> new PodTable(table.code(), table.status(), table.players())).toList());
    }

    private BuiltDeck built(SeatRow mine) {
        if (mine == null || mine.deckId() == null || mine.build() == null) {
            return null;
        }
        Build build = read(mine.build(), Build.class);
        return new BuiltDeck(mine.deckId(), decks.name(mine.deckId()), build.main(), build.lands());
    }

    private boolean overdue(DraftRow draft, State state) {
        return timed(drafts.seats(draft.id())) && state.seats().stream()
                .anyMatch(seat -> !seat.bot() && !seat.packs().isEmpty()
                        && System.currentTimeMillis() - seat.since() > PICK_LIMIT.toMillis());
    }

    /** Nobody waits for a person who drafts with bots alone, so they may take all the time they want. */
    private static boolean timed(List<SeatRow> seats) {
        return seats.stream().filter(seat -> seat.userId() != null).count() > 1;
    }

    private void save(DraftRow draft, State state) {
        drafts.save(draft.id(), state.over() ? "building" : "drafting", write(state));
    }

    private State state(DraftRow draft) {
        return draft.state() == null ? null : read(draft.state(), State.class);
    }

    private <T> T read(String text, Class<T> type) {
        try {
            return json.readValue(text, type);
        } catch (JsonProcessingException broken) {
            throw new IllegalStateException("A stored draft cannot be read.", broken);
        }
    }

    private String write(Object value) {
        try {
            return json.writeValueAsString(value);
        } catch (JsonProcessingException broken) {
            throw new IllegalStateException("A draft cannot be stored.", broken);
        }
    }

    private DraftRow lock(String code) {
        return drafts.lock(code).orElseThrow(DraftService::unknown);
    }

    private static Set<String> names(List<SeatRow> seats) {
        return seats.stream().map(SeatRow::name).filter(Objects::nonNull).collect(Collectors.toCollection(HashSet::new));
    }

    private static Optional<SeatRow> seatOf(List<SeatRow> seats, AuthPrincipal principal) {
        return seats.stream().filter(seat -> Objects.equals(seat.userId(), principal.id())).findFirst();
    }

    private static SeatRow requireSeat(List<SeatRow> seats, AuthPrincipal principal) {
        return seatOf(seats, principal).orElseThrow(() -> ApiException.forbidden("You have no seat in this pod."));
    }

    private static void requireStatus(DraftRow draft, String status, String message) {
        if (!status.equals(draft.status())) {
            throw ApiException.conflict(message);
        }
    }

    private static ApiException unknown() {
        return ApiException.notFound("Draft not found.");
    }
}
