-- A table's chess clock: each person's initial time bank in seconds for matches started at the table.
-- NULL (the default) leaves the clock off, as it was for every table before this migration.
ALTER TABLE game_tables ADD COLUMN clock_seconds INT NULL;

-- The bank frozen into each match, and each choice's bank after it, so a restart restores clocks exactly
-- instead of recomputing wall-clock durations, which never replay.
ALTER TABLE matches ADD COLUMN clock_seconds INT NULL;
ALTER TABLE match_choices ADD COLUMN bank_after_ms BIGINT NULL;
