package com.manaforge.tables;

import com.manaforge.brawl.BrawlService;
import com.manaforge.decks.BotDecks;
import com.manaforge.decks.DeckCardRow;
import com.manaforge.decks.DeckLimits;
import com.manaforge.decks.DeckRecord;
import com.manaforge.decks.DeckRepository;
import com.manaforge.decks.DeckService;
import com.manaforge.decks.DeckTuner;
import com.manaforge.decks.DeckTuner.Fit;
import com.manaforge.decks.DeckTuner.TunePlan;
import com.manaforge.web.ApiException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import org.springframework.stereotype.Service;

/**
 * The decks a table's limits accept. A person whose deck does not fit is shown the swaps that would make it fit and may
 * save them as a new deck. A bot gets a starter deck that fits, or a starter with the swaps forced on it.
 */
@Service
public class TableDecks {

    private static final Random RANDOM = new SecureRandom();

    private final DeckRepository decks;
    private final DeckService deckService;
    private final DeckTuner tuner;
    private final BotDecks botDecks;
    private final BrawlService brawl;

    public TableDecks(
            DeckRepository decks, DeckService deckService, DeckTuner tuner, BotDecks botDecks, BrawlService brawl) {
        this.decks = decks;
        this.deckService = deckService;
        this.tuner = tuner;
        this.botDecks = botDecks;
        this.brawl = brawl;
    }

    /** The bots' own account, which owns the decks tuned for them. */
    public long botOwnerId() {
        return botDecks.owner().id();
    }

    static DeckLimits limits(GameTable table) {
        DeckRules rules = DeckRules.of(table);
        return new DeckLimits(rules.lowest(), rules.highest(), rules.maxDeckPrice());
    }

    /** How a deck stands against the table's limits. */
    public Fit fit(GameTable table, long deckId) {
        return tuner.fit(decks.cardRows(deckId), limits(table));
    }

    /** Refuses a deck the table's limits do not accept, naming why. */
    public void requireEligible(GameTable table, DeckRecord deck) {
        if (!DeckRules.of(table).any()) {
            return;
        }
        requireEligible(table, deck, decks.cardRows(deck.id()));
    }

    /** As requireEligible, when the caller already read the deck's card rows. */
    public void requireEligible(GameTable table, DeckRecord deck, List<DeckCardRow> rows) {
        if (!DeckRules.of(table).any()) {
            return;
        }
        Fit fit = tuner.fit(rows, limits(table));
        if (!fit.eligible()) {
            throw ApiException.unprocessable(
                    deck.name() + " does not fit this table. Tune it, or choose another deck.",
                    Map.of("deck_id", fit.problems()));
        }
    }

    /** The swaps that bring a deck within the table's limits. */
    public TunePlan plan(GameTable table, DeckRecord deck) {
        return tuner.plan(decks.cardRows(deck.id()), deck.colorIdentity(), deck.format(), limits(table));
    }

    /**
     * Makes the planned swaps on a copy of the deck, owned by ownerId. The copy is refused when the swaps still leave it
     * outside the limits.
     */
    public DeckRecord tunedCopy(GameTable table, DeckRecord deck, long ownerId, String name, boolean isPublic) {
        TunePlan plan = plan(table, deck);
        if (!plan.reached()) {
            throw ApiException.unprocessable(
                    "No swaps from the card pool make " + deck.name() + " fit this table.",
                    Map.of("deck_id", plan.after().problems()));
        }
        if (plan.swaps().isEmpty()) {
            return deck;
        }
        return deckService.copyWithSwaps(ownerId, deck.id(), name, plan.swaps(), isPublic);
    }

    /**
     * The deck a bot sits down with: a random starter of the table's format that fits its limits. When none fits, the
     * starter that comes closest is tuned by force and kept for the bots, so the next table with the same limits reuses
     * it. Empty while the starter decks do not exist.
     */
    public Optional<Long> botDeck(GameTable table) {
        return botDeck(table, Set.of());
    }

    /** As botDeck, but a starter no other seat holds is chosen first, so the bots of one table play different decks. */
    public Optional<Long> botDeck(GameTable table, Set<Long> seated) {
        if (BrawlService.FORMAT.equals(table.format())) {
            return Optional.of(brawl.botDeck());
        }
        List<DeckRecord> starters = new ArrayList<>(botDecks.decksFor(table.format()));
        if (starters.isEmpty()) {
            return Optional.empty();
        }
        Collections.shuffle(starters, RANDOM);
        starters.sort(Comparator.comparing((DeckRecord starter) -> seated.contains(starter.id())));
        if (!DeckRules.of(table).any()) {
            return Optional.of(starters.getFirst().id());
        }
        for (DeckRecord starter : starters) {
            if (fit(table, starter.id()).eligible()) {
                return Optional.of(starter.id());
            }
        }
        return Optional.of(forceTune(table, starters));
    }

    /** Whether a bot has a deck of its own to play at a table of this format. */
    boolean botPlays(String format) {
        return BrawlService.FORMAT.equals(format) || !botDecks.decksFor(format).isEmpty();
    }

    /** A bot's deck that no longer fits is swapped for one that does, before the match starts. */
    public long botDeckFitting(GameTable table, long deckId) {
        if (!DeckRules.of(table).any() || fit(table, deckId).eligible()) {
            return deckId;
        }
        return botDeck(table).orElse(deckId);
    }

    /** How many starters a forced tune plans. */
    private static final int CLOSEST = 4;

    /** How far a deck is from the limits: brackets away, and dollars over the cap in hundreds. */
    private static double distance(Fit fit, DeckRules rules) {
        double brackets = Math.max(0, fit.bracket() - rules.highest()) + Math.max(0, rules.lowest() - fit.bracket());
        double over = rules.maxDeckPrice() == null ? 0 : Math.max(0, fit.value().usd() - rules.maxDeckPrice()) / 100.0;
        return brackets * 2 + over;
    }

    private long forceTune(GameTable table, List<DeckRecord> starters) {
        DeckRules rules = DeckRules.of(table);
        String suffix = " · B" + rules.lowest() + (rules.lowest() == rules.highest() ? "" : "–" + rules.highest())
                + (rules.maxDeckPrice() == null ? "" : " ≤$" + rules.maxDeckPrice());
        record Candidate(DeckRecord deck, TunePlan plan) {}
        // A copy tuned for these limits before is reused; planning every starter again is the slow part.
        for (DeckRecord starter : starters) {
            Optional<DeckRecord> made = botDecks.ownedNamed(starter.name() + suffix);
            if (made.isPresent() && fit(table, made.get().id()).eligible()) {
                return made.get().id();
            }
        }
        // Planning reads the catalog for each deck, so only the starters closest to the limits are planned.
        List<DeckRecord> closest = starters.stream()
                .sorted(Comparator.comparingDouble((DeckRecord starter) -> distance(fit(table, starter.id()), rules))
                        .thenComparing(DeckRecord::name))
                .limit(CLOSEST)
                .toList();
        List<Candidate> candidates = new ArrayList<>();
        for (DeckRecord starter : closest) {
            candidates.add(new Candidate(starter, plan(table, starter)));
        }
        Candidate best = candidates.stream()
                .min(Comparator.comparing((Candidate c) -> !c.plan().reached())
                        .thenComparingInt(c -> c.plan().swaps().size()))
                .orElseThrow();
        if (best.plan().swaps().isEmpty()) {
            return best.deck().id();
        }
        String name = best.deck().name() + suffix;
        return deckService
                .copyWithSwaps(botDecks.owner().id(), best.deck().id(), name, best.plan().swaps(), true)
                .id();
    }
}
