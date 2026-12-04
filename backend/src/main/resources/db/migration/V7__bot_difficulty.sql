-- How hard the Forge bot in a seat plays: beginner, casual, standard, advanced or expert. Existing bot seats get
-- standard. A person's seat has no level. Matches already started keep the level they were journaled with.
ALTER TABLE table_seats ADD COLUMN ai_level VARCHAR(16) NULL;
UPDATE table_seats SET ai_level = 'standard' WHERE bot = TRUE;
