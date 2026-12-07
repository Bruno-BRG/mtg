-- Names some printings carry instead of the card's own, such as Secret Lair flavor names ("La abundancia de Yucahú" is
-- Sylvan Library). A deck list may use them; the import and the card search read them as the card's name.
CREATE TABLE card_name_aliases (
    lower_alias VARCHAR(255) NOT NULL PRIMARY KEY,
    alias VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    updated_at TIMESTAMP NOT NULL
);
