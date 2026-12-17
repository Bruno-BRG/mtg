package com.manaforge.decks;

import com.manaforge.cards.CardRepository;
import com.manaforge.persistence.Times;
import java.sql.ResultSet;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class DeckRepository {

    /** How many public decks a list shows, newest first; the app only ever browses the top of the list. */
    static final int PUBLIC_DECK_LIMIT = 200;

    private static final String DECK_COLUMNS = "id, user_id, name, format, description, commander_name, "
            + "color_identity, sleeve_style, playmat_style, is_public, created_at, updated_at";

    private static final String CARD_ROW_SELECT = "SELECT dc.id AS dc_id, dc.deck_id AS dc_deck_id, "
            + "dc.card_id AS dc_card_id, dc.quantity AS dc_quantity, dc.zone AS dc_zone, "
            + "dc.finish AS dc_finish, dc.custom_art_seed AS dc_custom_art_seed, "
            + CardRepository.prefixedColumns("c", "c_")
            + " FROM deck_cards dc JOIN cards c ON c.id = dc.card_id";

    private static final RowMapper<DeckRecord> DECK = (rs, row) -> new DeckRecord(
            rs.getLong("id"),
            rs.getLong("user_id"),
            rs.getString("name"),
            rs.getString("format"),
            rs.getString("description"),
            rs.getString("commander_name"),
            rs.getString("color_identity"),
            rs.getString("sleeve_style"),
            rs.getString("playmat_style"),
            rs.getBoolean("is_public"),
            Times.instant(rs, "created_at"),
            Times.instant(rs, "updated_at"));

    private static final RowMapper<DeckCardRow> CARD_ROW = (rs, row) -> readCardRow(rs);

    private final JdbcClient jdbc;

    public DeckRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<DeckRecord> find(long id) {
        return jdbc.sql("SELECT " + DECK_COLUMNS + " FROM decks WHERE id = :id")
                .param("id", id)
                .query(DECK)
                .optional();
    }

    public List<DeckRecord> forUser(long userId) {
        return jdbc.sql("SELECT " + DECK_COLUMNS + " FROM decks WHERE user_id = :userId "
                        + "ORDER BY updated_at DESC, id DESC")
                .param("userId", userId)
                .query(DECK)
                .list();
    }

    public List<DeckRecord> publicDecks() {
        return jdbc.sql("SELECT " + DECK_COLUMNS + " FROM decks WHERE is_public = TRUE "
                        + "ORDER BY updated_at DESC, id DESC LIMIT " + PUBLIC_DECK_LIMIT)
                .query(DECK)
                .list();
    }

    public long insert(long userId, String name, String format, String description, String sleeveStyle,
            String playmatStyle, boolean isPublic) {
        var now = Times.utcNow();
        KeyHolder keys = new GeneratedKeyHolder();
        jdbc.sql("INSERT INTO decks (user_id, name, format, description, sleeve_style, playmat_style, is_public, "
                        + "created_at, updated_at) VALUES (:userId, :name, :format, :description, :sleeveStyle, "
                        + ":playmatStyle, :isPublic, :now, :now)")
                .param("userId", userId)
                .param("name", name)
                .param("format", format)
                .param("description", description)
                .param("sleeveStyle", sleeveStyle)
                .param("playmatStyle", playmatStyle)
                .param("isPublic", isPublic)
                .param("now", now)
                .update(keys, "id");
        return keys.getKey().longValue();
    }

    public void updateFields(DeckRecord deck) {
        jdbc.sql("UPDATE decks SET name = :name, format = :format, description = :description, "
                        + "sleeve_style = :sleeveStyle, playmat_style = :playmatStyle, is_public = :isPublic, "
                        + "updated_at = :now WHERE id = :id")
                .param("id", deck.id())
                .param("name", deck.name())
                .param("format", deck.format())
                .param("description", deck.description())
                .param("sleeveStyle", deck.sleeveStyle())
                .param("playmatStyle", deck.playmatStyle())
                .param("isPublic", deck.isPublic())
                .param("now", Times.utcNow())
                .update();
    }

    public void updateIdentity(long deckId, String colorIdentity, String commanderName) {
        jdbc.sql("UPDATE decks SET color_identity = :colorIdentity, commander_name = :commanderName, "
                        + "updated_at = :now WHERE id = :id")
                .param("id", deckId)
                .param("colorIdentity", colorIdentity)
                .param("commanderName", commanderName)
                .param("now", Times.utcNow())
                .update();
    }

    public void delete(long id) {
        jdbc.sql("DELETE FROM decks WHERE id = :id").param("id", id).update();
    }

    public Cosmetics defaultCosmetics(long userId) {
        return jdbc.sql("SELECT default_sleeve, default_playmat FROM users WHERE id = :id")
                .param("id", userId)
                .query((rs, row) -> new Cosmetics(rs.getString("default_sleeve"), rs.getString("default_playmat")))
                .optional()
                .orElse(new Cosmetics("mana-halo", "obsidian-aether"));
    }

    /** Display names for deck owners. A missing user shows as "Planeswalker", as before. */
    public Map<Long, String> ownerNames(Collection<Long> userIds) {
        Map<Long, String> names = new HashMap<>();
        if (!userIds.isEmpty()) {
            jdbc.sql("SELECT id, name FROM users WHERE id IN (:ids)")
                    .param("ids", userIds)
                    .query((rs, row) -> Map.entry(rs.getLong("id"), rs.getString("name")))
                    .list()
                    .forEach(entry -> names.put(entry.getKey(), entry.getValue()));
        }
        return names;
    }

    public List<DeckCardRow> cardRows(long deckId) {
        return jdbc.sql(CARD_ROW_SELECT + " WHERE dc.deck_id = :deckId ORDER BY dc.id")
                .param("deckId", deckId)
                .query(CARD_ROW)
                .list();
    }

    public Map<Long, List<DeckCardRow>> cardRowsFor(Collection<Long> deckIds) {
        Map<Long, List<DeckCardRow>> byDeck = new HashMap<>();
        if (deckIds.isEmpty()) {
            return byDeck;
        }
        jdbc.sql(CARD_ROW_SELECT + " WHERE dc.deck_id IN (:deckIds) ORDER BY dc.id")
                .param("deckIds", deckIds)
                .query(CARD_ROW)
                .list()
                .forEach(row -> byDeck.computeIfAbsent(row.deckId(), k -> new java.util.ArrayList<>()).add(row));
        return byDeck;
    }

    public Optional<DeckCardRow> findCard(long deckCardId) {
        return jdbc.sql(CARD_ROW_SELECT + " WHERE dc.id = :id")
                .param("id", deckCardId)
                .query(CARD_ROW)
                .optional();
    }

    public long insertCard(long deckId, long cardId, int quantity, String zone, String finish) {
        var now = Times.utcNow();
        KeyHolder keys = new GeneratedKeyHolder();
        jdbc.sql("INSERT INTO deck_cards (deck_id, card_id, quantity, zone, finish, created_at, updated_at) "
                        + "VALUES (:deckId, :cardId, :quantity, :zone, :finish, :now, :now)")
                .param("deckId", deckId)
                .param("cardId", cardId)
                .param("quantity", quantity)
                .param("zone", zone)
                .param("finish", finish)
                .param("now", now)
                .update(keys, "id");
        return keys.getKey().longValue();
    }

    /** Copies every line of one deck to another, keeping quantity, zone, finish and custom art. */
    public void copyCards(long sourceDeckId, long targetDeckId) {
        var now = Times.utcNow();
        jdbc.sql("INSERT INTO deck_cards (deck_id, card_id, quantity, zone, finish, custom_art_seed, created_at, "
                        + "updated_at) SELECT :targetDeckId, card_id, quantity, zone, finish, custom_art_seed, :now, "
                        + ":now FROM deck_cards WHERE deck_id = :sourceDeckId ORDER BY id")
                .param("sourceDeckId", sourceDeckId)
                .param("targetDeckId", targetDeckId)
                .param("now", now)
                .update();
    }

    public void updateCard(long deckCardId, long cardId, int quantity, String zone, String finish, String customArtSeed) {
        jdbc.sql("UPDATE deck_cards SET card_id = :cardId, quantity = :quantity, zone = :zone, finish = :finish, "
                        + "custom_art_seed = :customArtSeed, updated_at = :now WHERE id = :id")
                .param("id", deckCardId)
                .param("cardId", cardId)
                .param("quantity", quantity)
                .param("zone", zone)
                .param("finish", finish)
                .param("customArtSeed", customArtSeed)
                .param("now", Times.utcNow())
                .update();
    }

    public void deleteCard(long deckCardId) {
        jdbc.sql("DELETE FROM deck_cards WHERE id = :id").param("id", deckCardId).update();
    }

    /** The existing line for a card in one zone, so adding the same card merges into it. */
    public Optional<DeckCardRow> findCardInZone(long deckId, long cardId, String zone) {
        return jdbc.sql(CARD_ROW_SELECT + " WHERE dc.deck_id = :deckId AND dc.card_id = :cardId AND dc.zone = :zone "
                        + "ORDER BY dc.id LIMIT 1")
                .param("deckId", deckId)
                .param("cardId", cardId)
                .param("zone", zone)
                .query(CARD_ROW)
                .optional();
    }

    public void setCardQuantity(long deckCardId, int quantity, String finish) {
        jdbc.sql("UPDATE deck_cards SET quantity = :quantity, finish = :finish, updated_at = :now WHERE id = :id")
                .param("id", deckCardId)
                .param("quantity", quantity)
                .param("finish", finish)
                .param("now", Times.utcNow())
                .update();
    }

    private static DeckCardRow readCardRow(ResultSet rs) throws java.sql.SQLException {
        return new DeckCardRow(
                rs.getLong("dc_id"),
                rs.getLong("dc_deck_id"),
                rs.getLong("dc_card_id"),
                rs.getInt("dc_quantity"),
                rs.getString("dc_zone"),
                rs.getString("dc_finish"),
                rs.getString("dc_custom_art_seed"),
                CardRepository.read(rs, "c_"));
    }

    public record Cosmetics(String sleeve, String playmat) {}
}
