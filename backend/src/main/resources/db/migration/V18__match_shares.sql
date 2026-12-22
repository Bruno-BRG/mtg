-- The link of a match shared by one of its players: whoever has the token may watch the match again, as a spectator.

CREATE TABLE match_shares (
    match_id VARCHAR(64) NOT NULL PRIMARY KEY REFERENCES matches (match_id) ON DELETE CASCADE,
    token VARCHAR(64) NOT NULL UNIQUE,
    created_at TIMESTAMP NOT NULL
);
