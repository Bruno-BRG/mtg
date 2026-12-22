package com.manaforge.engine.draft;

import static java.util.stream.Collectors.toList;

import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineTypes.PackCard;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * The cards of a draft or a sealed event: whose pack is where and what each seat took. A state is a value that its
 * keeper stores between requests; the server and the phone app both play a pod through these steps.
 *
 * <p>A seat looks at the first pack of its queue. A card taken, the pack goes to the next seat, so a slow seat gathers
 * packs and nobody else waits. Bots take their card as soon as a pack reaches them.
 */
public final class DraftPod {

    public static final String DRAFT = "draft";
    public static final String SEALED = "sealed";
    public static final int MIN_SEATS = 2;
    public static final int MAX_SEATS = 8;
    public static final int ROUNDS = 3;
    public static final int SEALED_PACKS = 6;
    /** Every deck has all the basic lands it wants, so a pack does not offer them. */
    private static final Set<String> BASIC_LANDS = Set.of("Plains", "Island", "Swamp", "Mountain", "Forest");

    /** The cards a seat has, the packs waiting before it, and since when (epoch milliseconds) it looks at the first. */
    public record Seat(boolean bot, List<PackCard> pool, List<List<PackCard>> packs, long since) {}

    /** round counts from 1. */
    public record State(String kind, String set, int round, List<Seat> seats) {

        /** Whether every pack was taken, so that only the decks are left to build. */
        public boolean over() {
            return seats.stream().allMatch(seat -> seat.packs().isEmpty());
        }
    }

    private final EngineCatalog catalog;
    private final String kind;
    private final String set;
    private final long now;
    private final List<Place> places = new ArrayList<>();
    private int round;

    /** A seat while a step is played. */
    private static final class Place {
        boolean bot;
        final List<PackCard> pool = new ArrayList<>();
        final List<List<PackCard>> packs = new ArrayList<>();
        long since;
    }

    private DraftPod(EngineCatalog catalog, String kind, String set, long now) {
        this.catalog = catalog;
        this.kind = kind;
        this.set = set;
        this.now = now;
    }

    /** Opens the first packs. bots says of each seat whether a bot sits there. */
    public static State open(EngineCatalog catalog, String kind, String set, List<Boolean> bots, long now) {
        var pod = new DraftPod(catalog, kind, set, now);
        for (boolean bot : bots) {
            var place = new Place();
            place.bot = bot;
            pod.places.add(place);
        }
        if (SEALED.equals(kind)) {
            for (Place place : pod.places) {
                for (int i = 0; i < SEALED_PACKS; i++) {
                    place.pool.addAll(pod.pack());
                }
            }
            return pod.state();
        }
        pod.nextRound();
        return pod.settled();
    }

    /** The seat takes the card at that place of its pack. Throws IllegalArgumentException when no such card waits. */
    public static State pick(EngineCatalog catalog, State state, int seat, int card, long now) {
        DraftPod pod = of(catalog, state, now);
        List<List<PackCard>> packs = pod.places.get(seat).packs;
        if (packs.isEmpty() || card < 0 || card >= packs.get(0).size()) {
            throw new IllegalArgumentException("That card is not in your pack.");
        }
        pod.take(seat, card);
        return pod.settled();
    }

    /** Takes a card, as a bot would, for each person who has looked at one pack for longer than the limit. */
    public static State hurry(EngineCatalog catalog, State state, long limitMillis, long now) {
        DraftPod pod = of(catalog, state, now);
        for (int seat = 0; seat < pod.places.size(); seat++) {
            Place place = pod.places.get(seat);
            if (!place.bot && !place.packs.isEmpty() && now - place.since > limitMillis) {
                pod.takeAsBot(seat);
            }
        }
        return pod.settled();
    }

    /** A bot plays on for the person of this seat. */
    public static State leave(EngineCatalog catalog, State state, int seat, long now) {
        DraftPod pod = of(catalog, state, now);
        pod.places.get(seat).bot = true;
        return pod.settled();
    }

    private static DraftPod of(EngineCatalog catalog, State state, long now) {
        var pod = new DraftPod(catalog, state.kind(), state.set(), now);
        pod.round = state.round();
        for (Seat seat : state.seats()) {
            var place = new Place();
            place.bot = seat.bot();
            place.since = seat.since();
            place.pool.addAll(seat.pool());
            seat.packs().forEach(pack -> place.packs.add(new ArrayList<>(pack)));
            pod.places.add(place);
        }
        return pod;
    }

    private List<PackCard> pack() {
        var pack = new ArrayList<>(catalog.openPack(set));
        pack.removeIf(card -> BASIC_LANDS.contains(card.name()));
        return pack;
    }

    private void nextRound() {
        round++;
        for (Place place : places) {
            place.packs.add(pack());
            place.since = now;
        }
    }

    private void take(int seat, int card) {
        Place place = places.get(seat);
        List<PackCard> pack = place.packs.remove(0);
        place.pool.add(pack.remove(card));
        place.since = now;
        if (!pack.isEmpty()) {
            // The first and third packs go to the left, the second to the right.
            int step = round % 2 == 1 ? 1 : places.size() - 1;
            Place next = places.get((seat + step) % places.size());
            if (next.packs.isEmpty()) {
                next.since = now;
            }
            next.packs.add(pack);
        }
    }

    private void takeAsBot(int seat) {
        Place place = places.get(seat);
        take(seat, catalog.draftPick(place.packs.get(0), place.pool));
    }

    /** Lets the bots play until every pack waits for a person, opening the next packs in between. */
    private State settled() {
        for (boolean moved = true; moved;) {
            moved = false;
            for (int seat = 0; seat < places.size(); seat++) {
                while (places.get(seat).bot && !places.get(seat).packs.isEmpty()) {
                    takeAsBot(seat);
                    moved = true;
                }
            }
            if (round < ROUNDS && places.stream().allMatch(place -> place.packs.isEmpty())) {
                nextRound();
                moved = true;
            }
        }
        return state();
    }

    private State state() {
        return new State(kind, set, round, places.stream()
                .map(place -> new Seat(place.bot, List.copyOf(place.pool),
                        place.packs.stream().map(List::copyOf).collect(toList()), place.since))
                .collect(toList()));
    }
}
