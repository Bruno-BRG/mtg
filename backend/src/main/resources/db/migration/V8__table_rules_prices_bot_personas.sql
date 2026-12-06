-- A table may limit the decks it accepts: a bracket range and a deck value cap in US dollars. NULL means no limit.
ALTER TABLE game_tables ADD COLUMN bracket_min INT NULL;
ALTER TABLE game_tables ADD COLUMN bracket_max INT NULL;
ALTER TABLE game_tables ADD COLUMN max_deck_price INT NULL;

-- A bot seat has a name and a sleeve of its own, picked when the bot sits down. NULL for seats that hold no bot.
ALTER TABLE table_seats ADD COLUMN bot_name VARCHAR(40) NULL;
ALTER TABLE table_seats ADD COLUMN bot_sleeve VARCHAR(40) NULL;

-- Card prices by card name, from Scryfall, cached. usd is NULL when Scryfall has no price for the card.
CREATE TABLE card_prices (
    name VARCHAR(255) NOT NULL PRIMARY KEY,
    usd DOUBLE PRECISION NULL,
    fetched_at TIMESTAMP NOT NULL
);
