package com.manaforge.decks;

import com.manaforge.cards.CardView;
import com.manaforge.engine.api.EngineTypes.FormatReport;
import java.util.List;

/** JSON shapes for the deck endpoints. */
public final class DeckViews {

    private DeckViews() {}

    /**
     * Whether a deck follows the official rules of its own format, and what breaks them. Null in a response
     * while the card database is still loading.
     */
    public record Legality(boolean legal, List<String> problems) {

        public static Legality of(FormatReport report) {
            return new Legality(report.legal(), report.problems());
        }
    }

    /** One row of the deck list: DeckSummary in mtg.ts. */
    public record Summary(
            DeckRecord deck,
            String ownerName,
            long totalCards,
            DeckPower power,
            DeckCover cover,
            Legality legality,
            DeckValue value) {}

    /** The card a deck is pictured by. */
    public record DeckCover(String scryfallId, String name, boolean isCommander) {}

    /** DeckCardWithCard in mtg.ts. */
    public record DeckCardView(
            long id,
            long deckId,
            long cardId,
            int quantity,
            String zone,
            String finish,
            String customArtSeed,
            CardView card) {

        public static DeckCardView of(DeckCardRow row) {
            return new DeckCardView(
                    row.id(),
                    row.deckId(),
                    row.cardId(),
                    row.quantity(),
                    row.zone(),
                    row.finish(),
                    row.customArtSeed(),
                    CardView.of(row.card()));
        }
    }

    public record Detail(
            DeckRecord deck,
            List<DeckCardView> cards,
            DeckPower power,
            String ownerName,
            boolean canEdit,
            Legality legality,
            DeckValue value,
            DeckCover cover) {}

    public record ImportResult(DeckRecord deck, int imported, List<String> unresolved) {}

    public record DeckEnvelope(DeckRecord deck) {}

    public record CardEnvelope(DeckCardView card) {}

    public record DecksEnvelope(List<Summary> decks) {}
}
