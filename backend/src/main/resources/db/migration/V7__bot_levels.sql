-- How strongly a bot seat plays: easy, medium, hard or expert. NULL for seats that hold no bot.
ALTER TABLE table_seats ADD COLUMN bot_level VARCHAR(16) NULL;

-- Bot seats made before levels existed play at the default level from their next match.
UPDATE table_seats SET bot_level = 'medium' WHERE bot = TRUE;
