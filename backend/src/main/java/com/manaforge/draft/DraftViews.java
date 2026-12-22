package com.manaforge.draft;

import com.manaforge.engine.api.EngineTypes.BoosterSet;
import java.util.List;
import java.util.Map;

/** What the draft endpoints answer. A person sees their own pack and pool; of the other seats, only counts. */
final class DraftViews {

    private DraftViews() {}

    record SetsEnvelope(List<BoosterSet> sets) {}

    record DraftsEnvelope(List<DraftSummary> drafts) {}

    record DraftSummary(String code, String kind, String setName, String status, int people, int seats) {}

    record DraftEnvelope(DraftView draft) {}

    /**
     * seat is null for someone who has the link and no seat yet. round counts from 1. seconds_left is null when nobody
     * else waits. deck is null until one is built.
     */
    record DraftView(String code, String kind, String setCode, String setName, String status, boolean host, Integer seat,
            int round, int rounds, List<Player> players, List<Card> pack, List<Card> pool,
            Long secondsLeft, BuiltDeck deck, List<PodTable> tables) {}

    record Player(int seat, String name, boolean bot, int cards, int packs, boolean deckReady) {}

    /** scryfall_id is null for a card the catalog does not hold; it then has no more than its name. */
    record Card(String name, String setCode, String collectorNumber, String scryfallId, String manaCost, double cmc,
            String typeLine, String colors, String rarity) {}

    /** A choice of the pool's cards, by their places in it, and how many of each basic land. */
    record Build(List<Integer> main, Map<String, Integer> lands) {}

    record BuildEnvelope(Build build) {}

    record BuiltDeck(long id, String name, List<Integer> main, Map<String, Integer> lands) {}

    record PodTable(String code, String status, List<String> players) {}

    record TableCreated(String code) {}
}
