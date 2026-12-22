-- Cards as they were printed in another language, read from Scryfall: the newest printed name, type line and rules text
-- of each card and of each face of a two-faced card, and the printings a language has, whose images the table can show.
CREATE TABLE card_translations (
    lang VARCHAR(8) NOT NULL,
    lower_name VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    printed_name VARCHAR(255) NOT NULL,
    search_name VARCHAR(255) NOT NULL,
    type_line VARCHAR(255),
    oracle_text TEXT,
    PRIMARY KEY (lang, lower_name)
);
CREATE INDEX card_translations_search_name ON card_translations (search_name);

CREATE TABLE card_translated_printings (
    lang VARCHAR(8) NOT NULL,
    set_code VARCHAR(16) NOT NULL,
    collector_number VARCHAR(32) NOT NULL,
    scryfall_id VARCHAR(64) NOT NULL,
    lower_name VARCHAR(255) NOT NULL,
    artist VARCHAR(255) NOT NULL DEFAULT '',
    PRIMARY KEY (lang, set_code, collector_number)
);
CREATE INDEX card_translated_printings_art ON card_translated_printings (lang, lower_name, artist);
CREATE INDEX card_translated_printings_scryfall_id ON card_translated_printings (scryfall_id);

-- How many printings Scryfall listed when a language was last read: the same count means nothing new to read.
CREATE TABLE card_translation_sources (
    lang VARCHAR(8) NOT NULL PRIMARY KEY,
    listed BIGINT NOT NULL,
    updated_at TIMESTAMP NOT NULL
);
