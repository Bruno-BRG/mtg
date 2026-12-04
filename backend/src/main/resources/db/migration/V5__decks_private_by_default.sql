-- New decks are private until their owner makes them public. Decks that already exist keep their setting.

ALTER TABLE decks ALTER COLUMN is_public SET DEFAULT FALSE;
