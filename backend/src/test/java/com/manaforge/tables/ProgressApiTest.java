package com.manaforge.tables;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.persistence.JdbcMatchJournal;
import com.manaforge.support.ApiTest;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.web.MockHttpSession;

/** Experience per match and the level it makes. */
class ProgressApiTest extends ApiTest {

    @Autowired
    private JdbcMatchJournal journal;

    @Test
    void everyFinishedMatchGivesExperienceOnce() throws Exception {
        MockHttpSession player = register("Player");
        assertProgress(player, 1, 0, 0);

        String lost = newMatch(player);
        call(get("/api/matches/{id}/progress", lost), player, 409);
        journal.finish(lost, 1);
        journal.finish(lost, 1);

        JsonNode gained = call(get("/api/matches/{id}/progress", lost), player, 200);
        assertThat(gained.get("gained").asInt()).as("playing counts, not only winning").isEqualTo(50);
        assertThat(gained.get("leveled_up").asBoolean()).isFalse();
        assertThat(gained.at("/progress/xp_in_level").asInt()).isEqualTo(50);
        assertThat(gained.at("/progress/xp_for_next").asInt()).isEqualTo(500);
        assertThat(gained.at("/progress/scope").asText()).isEqualTo("account");

        journal.finish(newMatch(player), 0);
        journal.finish(newMatch(player), null);
        journal.setStatus(newMatch(player), "error");
        JsonNode now = assertProgress(player, 1, 240, 240);
        assertThat(now.get("won").asInt()).isEqualTo(1);
        assertThat(now.get("lost").asInt()).isEqualTo(1);
        assertThat(now.get("drawn").asInt()).isEqualTo(1);
    }

    @Test
    void theLevelCountsMoreMatchesThanTheHistoryListsAndSaysWhenItRises() throws Exception {
        MockHttpSession player = register("Player");
        String first = newMatch(player);
        journal.finish(first, 1);
        long userId = jdbc.sql("SELECT user_id FROM match_seats WHERE match_id = :id AND seat = 0")
                .param("id", first).query(Long.class).single();
        for (int match = 0; match < 59; match++) {
            copyMatch(first, userId);
        }
        // 60 defeats: 3000 points, although the history lists the newest 50 matches.
        assertThat(call(get("/api/matches"), player, 200).get("matches")).hasSize(50);
        assertProgress(player, 7, 3000, 0);

        String win = newMatch(player);
        journal.finish(win, 0);
        assertThat(call(get("/api/matches/{id}/progress", win), player, 200).get("leveled_up").asBoolean()).isFalse();
        for (int match = 0; match < 3; match++) {
            journal.finish(newMatch(player), 0);
        }
        String rising = newMatch(player);
        journal.finish(rising, 0);
        JsonNode up = call(get("/api/matches/{id}/progress", rising), player, 200);
        assertThat(up.get("leveled_up").asBoolean()).isTrue();
        assertThat(up.at("/progress/level").asInt()).isEqualTo(8);
    }

    @Test
    void deletingADeckTakesNothingAwayAndTheMigrationKeepsWhatDecksGave() throws Exception {
        MockHttpSession player = register("Collector");
        String card = unique("Bolt");
        insertCard(card);
        long deck = importDeck(player, "One", card);
        String old = newMatch(player);
        journal.finish(old, 0);
        jdbc.sql("UPDATE match_seats SET xp = NULL").update();

        String[] statements = new ClassPathResource("db/migration/V22__match_xp.sql")
                .getContentAsString(StandardCharsets.UTF_8).split(";");
        for (String statement : statements) {
            if (statement.contains("UPDATE ")) {
                jdbc.sql(statement).update();
            }
        }

        long decks = call(get("/api/decks"), player, 200).get("decks").size();
        int xp = 120 + 25 * (int) decks;
        assertProgress(player, 1, xp, xp);
        call(delete("/api/decks/{id}", deck).with(
                org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf()),
                player, 204);
        assertProgress(player, 1, xp, xp);
    }

    @Test
    void onlyThePersonWhoPlayedReadsAMatchsProgress() throws Exception {
        MockHttpSession player = register("Player");
        String match = newMatch(player);
        journal.finish(match, 0);
        call(get("/api/matches/{id}/progress", match), register("Other"), 404);
        call(get("/api/matches/{id}/progress", match), null, 401);
        call(get("/api/progress"), null, 401);
    }

    private JsonNode assertProgress(MockHttpSession player, int level, int xp, int inLevel) throws Exception {
        JsonNode progress = call(get("/api/progress"), player, 200);
        assertThat(progress.get("level").asInt()).isEqualTo(level);
        assertThat(progress.get("xp").asInt()).isEqualTo(xp);
        assertThat(progress.get("xp_in_level").asInt()).isEqualTo(inLevel);
        return progress;
    }

    /** The tutorial is the shortest way to a running match with one person in seat 0. */
    private String newMatch(MockHttpSession player) throws Exception {
        String code = call(csrfPost("/api/tutorial"), player, 201).at("/table/code").asText();
        return call(get("/api/tables/{code}/match", code), player, 200).at("/match/match_id").asText();
    }

    private void copyMatch(String from, long userId) {
        String id = "m_" + UUID.randomUUID();
        jdbc.sql("INSERT INTO matches (match_id, table_code, seed, seats_json, status, created_at, forge_revision, "
                        + "winner_seat) SELECT :id, table_code, seed, seats_json, 'finished', created_at, "
                        + "forge_revision, winner_seat FROM matches WHERE match_id = :from")
                .param("id", id).param("from", from).update();
        jdbc.sql("INSERT INTO match_seats (match_id, seat, user_id, xp) VALUES (:id, 0, :userId, 50)")
                .param("id", id).param("userId", userId).update();
    }
}
