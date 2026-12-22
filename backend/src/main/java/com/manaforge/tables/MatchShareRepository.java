package com.manaforge.tables;

import com.manaforge.persistence.Times;
import java.time.Instant;
import java.util.Optional;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The links of shared matches: at most one token per match. */
@Repository
class MatchShareRepository {

    private final JdbcClient jdbc;

    MatchShareRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Optional<String> tokenOf(String matchId) {
        return jdbc.sql("SELECT token FROM match_shares WHERE match_id = :matchId")
                .param("matchId", matchId)
                .query(String.class)
                .optional();
    }

    Optional<String> matchOf(String token) {
        return jdbc.sql("SELECT match_id FROM match_shares WHERE token = :token")
                .param("token", token)
                .query(String.class)
                .optional();
    }

    /** Keeps the match's token when it already has one, and answers the one that counts. */
    String share(String matchId, String token) {
        Optional<String> shared = tokenOf(matchId);
        if (shared.isPresent()) {
            return shared.get();
        }
        try {
            jdbc.sql("INSERT INTO match_shares (match_id, token, created_at) VALUES (:matchId, :token, :createdAt)")
                    .param("matchId", matchId)
                    .param("token", token)
                    .param("createdAt", Times.toUtc(Instant.now()))
                    .update();
            return token;
        } catch (DuplicateKeyException otherPlayer) {
            // Another player of the match shared it at the same moment.
            return tokenOf(matchId).orElse(token);
        }
    }

    void unshare(String matchId) {
        jdbc.sql("DELETE FROM match_shares WHERE match_id = :matchId").param("matchId", matchId).update();
    }
}
