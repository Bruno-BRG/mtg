package com.manaforge.brawl;

import com.manaforge.engine.api.EngineTypes.PackCard;
import java.util.List;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** The packs a player has opened in Brawl, and the cards Forge printed in them. */
@Repository
class BrawlRepository {

    /** A card name in the pool, its printing, and how many copies the player opened. */
    record PoolRow(String name, String setCode, String collectorNumber, int copies) {}

    private final JdbcClient jdbc;
    private final NamedParameterJdbcTemplate named;

    BrawlRepository(JdbcClient jdbc, NamedParameterJdbcTemplate named) {
        this.jdbc = jdbc;
        this.named = named;
    }

    /** Stores a pack the player opened, with the cards Forge printed in it, in one transaction and one batch. */
    @Transactional
    void addPack(long userId, List<PackCard> cards) {
        KeyHolder keys = new GeneratedKeyHolder();
        jdbc.sql("INSERT INTO brawl_packs (user_id, opened_at) VALUES (:userId, CURRENT_TIMESTAMP)")
                .param("userId", userId)
                .update(keys, "id");
        long packId = keys.getKey().longValue();
        if (cards.isEmpty()) {
            return;
        }
        List<SqlParameterSource> rows = cards.stream()
                .<SqlParameterSource>map(card -> new MapSqlParameterSource()
                        .addValue("packId", packId)
                        .addValue("userId", userId)
                        .addValue("name", card.name())
                        .addValue("setCode", card.setCode())
                        .addValue("number", card.collectorNumber()))
                .toList();
        named.batchUpdate("INSERT INTO brawl_cards (pack_id, user_id, card_name, set_code, collector_number) "
                + "VALUES (:packId, :userId, :name, :setCode, :number)", rows.toArray(SqlParameterSource[]::new));
    }

    long packCount(long userId) {
        return jdbc.sql("SELECT COUNT(*) FROM brawl_packs WHERE user_id = :userId")
                .param("userId", userId)
                .query(Long.class)
                .single();
    }

    /** The pool: one row per card name, with the first printing and the number of copies. */
    List<PoolRow> pool(long userId) {
        return jdbc.sql("SELECT card_name, MIN(set_code) AS set_code, MIN(collector_number) AS collector_number, "
                        + "COUNT(*) AS copies FROM brawl_cards WHERE user_id = :userId "
                        + "GROUP BY card_name ORDER BY card_name")
                .param("userId", userId)
                .query((rs, row) -> new PoolRow(
                        rs.getString("card_name"),
                        rs.getString("set_code"),
                        rs.getString("collector_number"),
                        rs.getInt("copies")))
                .list();
    }
}
