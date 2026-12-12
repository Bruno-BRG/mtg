-- A reversible printing (art on both sides of one card) came in named "Name // Name", or "Front // Back // Front" for a
-- card with an omen, so it stood apart from its card and Forge could not find it. It keeps its picture and becomes a
-- printing of the card itself: the name loses its last " // " part when that part repeats the first.
UPDATE cards
SET name = SUBSTRING(name FROM 1 FOR CHAR_LENGTH(name) - CHAR_LENGTH(SUBSTRING(name FROM 1 FOR POSITION(' // ' IN name) - 1)) - 4)
WHERE POSITION(' // ' IN name) > 0
  AND RIGHT(name, CHAR_LENGTH(SUBSTRING(name FROM 1 FOR POSITION(' // ' IN name) - 1)) + 4)
      = ' // ' || SUBSTRING(name FROM 1 FOR POSITION(' // ' IN name) - 1);
