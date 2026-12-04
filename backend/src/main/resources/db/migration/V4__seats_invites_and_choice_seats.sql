-- Tables with two to four seats. A seat belongs to a person (user_id), to a Forge bot (bot), or to nobody yet.
ALTER TABLE table_seats ADD COLUMN user_id BIGINT NULL REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE table_seats ADD COLUMN bot BOOLEAN NOT NULL DEFAULT FALSE;

-- Existing tables are two-seat tables: the host holds seat 0 and the Forge bot holds seat 1.
UPDATE table_seats
SET user_id = (SELECT t.host_user_id FROM game_tables t WHERE t.id = table_seats.table_id)
WHERE seat = 0;
UPDATE table_seats SET bot = TRUE WHERE seat = 1;

-- Friends join with this token, in the invite link. The host can rotate it.
ALTER TABLE game_tables ADD COLUMN invite_token VARCHAR(64) NULL;

-- Each accepted choice records the seat that made it. Every choice made so far came from seat 0.
ALTER TABLE match_choices ADD COLUMN seat INT NOT NULL DEFAULT 0;

-- The match row now holds every seat (name, person or bot, and deck). Older rows hold two decks and are read as seats.
ALTER TABLE matches RENAME COLUMN decks_json TO seats_json;
