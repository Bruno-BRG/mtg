-- The winning seat of a finished match, kept so the table can show its last result after a reload.
-- Matches finished before this migration have no recorded winner.

ALTER TABLE matches ADD COLUMN winner_seat INT NULL;
