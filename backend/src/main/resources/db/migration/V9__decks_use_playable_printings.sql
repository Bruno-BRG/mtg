-- A deck line that points at a theme card, art card, sticker sheet, emblem or hero sharing a real card's name is moved to
-- the oldest printing of that name that is played. Lines with no such printing stay as they are.
UPDATE deck_cards
SET card_id = (
    SELECT MIN(real.id)
    FROM cards real
    JOIN cards wrong ON wrong.id = deck_cards.card_id
    WHERE real.name = wrong.name
      AND LOWER(real.type_line) NOT IN ('card', 'stickers', 'emblem', 'hero')
)
WHERE card_id IN (SELECT id FROM cards WHERE LOWER(type_line) IN ('card', 'stickers', 'emblem', 'hero'))
  AND EXISTS (
    SELECT 1
    FROM cards real
    JOIN cards wrong ON wrong.id = deck_cards.card_id
    WHERE real.name = wrong.name
      AND LOWER(real.type_line) NOT IN ('card', 'stickers', 'emblem', 'hero')
);
