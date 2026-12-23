-- The printing that carries the name, so a search or an import by "Pain Box" shows that card and not the first printing
-- of Darksteel Forge. Null until the next daily read of the names.
ALTER TABLE card_name_aliases ADD COLUMN scryfall_id VARCHAR(36);
