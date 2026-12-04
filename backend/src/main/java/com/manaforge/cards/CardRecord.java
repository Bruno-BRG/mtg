package com.manaforge.cards;

/** One Scryfall printing as stored in the cards table. Image fields hold Scryfall's URLs, never shown to clients. */
public record CardRecord(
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
        String imageNormal) {}
