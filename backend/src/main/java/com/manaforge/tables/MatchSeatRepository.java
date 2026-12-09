package com.manaforge.tables;

import java.sql.Types;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Who sat in each seat of a match: a person's seats, and the matches they belong to. */
@Repository
class MatchSeatRepository {

    /** A seat a person sat in, and the match it belonged to. */
    record PersonalSeat(String matchId, int seat) {}

    private final JdbcClient jdbc;

    MatchSeatRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** userIds in seat order, with null for a bot seat. */
    void recordSeats(String matchId, List<Long> userIds) {
        for (int seat = 0; seat < userIds.size(); seat++) {
            jdbc.sql("INSERT INTO match_seats (match_id, seat, user_id) VALUES (:matchId, :seat, :userId)")
                    .param("matchId", matchId)
                    .param("seat", seat)
                    .param("userId", userIds.get(seat), Types.BIGINT)
                    .update();
        }
    }

    Optional<Integer> seatOf(String matchId, long userId) {
        return jdbc.sql("SELECT seat FROM match_seats WHERE match_id = :matchId AND user_id = :userId")
                .param("matchId", matchId)
                .param("userId", userId)
                .query(Integer.class)
                .optional();
    }

    /** The seats a person sat in, newest match first. */
    List<PersonalSeat> seatsOf(long userId, int limit) {
        return jdbc.sql("SELECT ms.match_id, ms.seat FROM match_seats ms "
                        + "JOIN matches m ON m.match_id = ms.match_id "
                        + "WHERE ms.user_id = :userId ORDER BY m.created_at DESC LIMIT :limit")
                .param("userId", userId)
                .param("limit", limit)
                .query((rs, row) -> new PersonalSeat(rs.getString("match_id"), rs.getInt("seat")))
                .list();
    }
}
