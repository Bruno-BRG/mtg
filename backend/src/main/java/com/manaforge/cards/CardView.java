package com.manaforge.cards;

/** The Card shape the React app reads. Image fields are API-relative URLs, or null when Scryfall has no image. */
public record CardView(
        long id,
        String scryfallId,
        String name,
        String manaCost,
        double cmc,
        String typeLine,
        String oracleText,
        String flavorText,
        String colors,
        String colorIdentity,
        String power,
        String toughness,
        String loyalty,
        String rarity,
        String setCode,
        String setName,
        String collectorNumber,
        String artist,
        String keywords,
        String imageArtCrop,
        String imageNormal) {

    public static CardView of(CardRecord card) {
        return new CardView(
                card.id(),
                card.scryfallId(),
                card.name(),
                card.manaCost(),
                card.cmc(),
                card.typeLine(),
                card.oracleText(),
                card.flavorText(),
                card.colors(),
                card.colorIdentity(),
                card.power(),
                card.toughness(),
                card.loyalty(),
                card.rarity(),
                card.setCode(),
                card.setName(),
                card.collectorNumber(),
                card.artist(),
                card.keywords(),
                card.imageArtCrop().isBlank() ? null : imageUrl(card.scryfallId(), "art_crop"),
                card.imageNormal().isBlank() ? null : imageUrl(card.scryfallId(), "normal"));
    }

    static String imageUrl(String scryfallId, String size) {
        return "/api/cards/" + scryfallId + "/image?size=" + size;
    }
}
