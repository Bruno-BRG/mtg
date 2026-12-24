package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.web.ApiException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/** Levels from the experience stored with each match (JdbcMatchJournal.finish). Every level takes the same amount. */
@Service
public class ProgressService {

    static final int XP_PER_LEVEL = 500;

    /**
     * scope is "account" here; the phone answers "device" for the matches kept on it. won, lost and drawn count every
     * finished match, not only the ones a history lists.
     */
    public record Progress(
            String scope, int level, long xp, long xpInLevel, int xpForNext, long won, long lost, long drawn) {

        static Progress of(long xp, long won, long lost, long drawn) {
            return new Progress("account", levelAt(xp), xp, xp % XP_PER_LEVEL, XP_PER_LEVEL, won, lost, drawn);
        }
    }

    /** What a finished match gave, and where the person stands now. */
    public record MatchProgress(int gained, boolean leveledUp, Progress progress) {}

    private final JdbcClient jdbc;

    ProgressService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Progress of(AuthPrincipal principal) {
        long starting = jdbc.sql("SELECT starting_xp FROM users WHERE id = :userId")
                .param("userId", principal.id())
                .query(Long.class)
                .single();
        return jdbc.sql("SELECT COALESCE(SUM(ms.xp), 0) AS xp, "
                        + "COUNT(CASE WHEN m.winner_seat = ms.seat THEN 1 END) AS won, "
                        + "COUNT(CASE WHEN m.winner_seat <> ms.seat THEN 1 END) AS lost, "
                        + "COUNT(CASE WHEN m.winner_seat IS NULL THEN 1 END) AS drawn "
                        + "FROM match_seats ms JOIN matches m ON m.match_id = ms.match_id "
                        + "WHERE ms.user_id = :userId AND m.status = 'finished'")
                .param("userId", principal.id())
                .query((rs, row) -> Progress.of(starting + rs.getLong("xp"),
                        rs.getLong("won"), rs.getLong("lost"), rs.getLong("drawn")))
                .single();
    }

    MatchProgress of(AuthPrincipal principal, String matchId) {
        int gained = jdbc.sql("SELECT ms.xp FROM match_seats ms WHERE ms.match_id = :matchId AND ms.user_id = :userId")
                .param("matchId", matchId)
                .param("userId", principal.id())
                .query((rs, row) -> rs.getObject("xp", Integer.class) == null ? -1 : rs.getInt("xp"))
                .optional()
                .orElseThrow(() -> ApiException.notFound("No match of yours has that id."));
        if (gained < 0) {
            throw ApiException.conflict("A match gives experience once it is over.");
        }
        Progress now = of(principal);
        return new MatchProgress(gained, levelAt(now.xp() - gained) < now.level(), now);
    }

    private static int levelAt(long xp) {
        return (int) (xp / XP_PER_LEVEL) + 1;
    }
}
