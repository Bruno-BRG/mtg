-- Experience is kept per match, for the person in the seat, so a level counts every match ever played. It is written
-- once, when the match ends (JdbcMatchJournal.finish); null means the match gave none: it runs, or an error stopped it.
ALTER TABLE match_seats ADD COLUMN xp INT NULL;

-- The profile used to count 25 for each deck. Those points stay with the account, so nobody's level falls today, and a
-- deck deleted later takes nothing away.
ALTER TABLE users ADD COLUMN starting_xp INT NOT NULL DEFAULT 0;

UPDATE match_seats SET xp = (
    SELECT CASE WHEN m.winner_seat IS NULL THEN 70 WHEN m.winner_seat = match_seats.seat THEN 120 ELSE 50 END
    FROM matches m WHERE m.match_id = match_seats.match_id
)
WHERE user_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM matches m WHERE m.match_id = match_seats.match_id AND m.status = 'finished');

UPDATE users SET starting_xp = 25 * (SELECT COUNT(*) FROM decks WHERE decks.user_id = users.id);
