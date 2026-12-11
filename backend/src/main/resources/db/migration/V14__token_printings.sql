-- Printed token cards from Scryfall's token sets ("tdom" 1 is the Knight token of Dominaria). They are not cards a deck
-- can hold, so they stay out of `cards`; the table shows a token as its printed card when Forge names the printing.
CREATE TABLE token_printings (
    scryfall_id VARCHAR(64) NOT NULL PRIMARY KEY,
    set_code VARCHAR(16) NOT NULL,
    collector_number VARCHAR(32) NOT NULL,
    name VARCHAR(255) NOT NULL,
    image_art_crop VARCHAR(512) NULL,
    image_normal VARCHAR(512) NULL,
    updated_at TIMESTAMP NOT NULL
);
