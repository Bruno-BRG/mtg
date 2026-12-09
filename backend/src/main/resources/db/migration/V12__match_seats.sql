-- Who sat in each seat of a match, so a person's match history does not depend on who sits at the table later.
-- The match journal keeps seat names and decks but not people. Matches played before this migration have no rows:
-- their seating was never recorded, so they stay out of the history.

CREATE TABLE match_seats (
    match_id VARCHAR(64) NOT NULL REFERENCES matches (match_id) ON DELETE CASCADE,
    seat INT NOT NULL,
    user_id BIGINT NULL REFERENCES users (id) ON DELETE SET NULL,
    PRIMARY KEY (match_id, seat)
);

CREATE INDEX match_seats_user_id_index ON match_seats (user_id);
