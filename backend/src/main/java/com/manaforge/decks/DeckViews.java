package com.manaforge.decks;

import com.manaforge.cards.CardView;
import java.util.List;

/** JSON shapes for the deck endpoints. */
public final class DeckViews {

    private DeckViews() {}

    /** One row of the deck list: DeckSummary in mtg.ts. */
    public record Summary(DeckRecord deck, String ownerName, long totalCards, DeckPower power, DeckCover cover) {}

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
            boolean canEdit) {}

    public record ImportResult(DeckRecord deck, int imported, List<String> unresolved) {}

    public record DeckEnvelope(DeckRecord deck) {}

    public record CardEnvelope(DeckCardView card) {}

    public record DecksEnvelope(List<Summary> decks) {}
}
