-- Decks saved under a format name ManaForge no longer offers (such as 'constructed') become casual. Casual has no
-- rules to break, so those decks can still be played; the format-rule checks apply once they choose a real format.
UPDATE decks
SET format = 'casual'
WHERE format NOT IN ('commander', 'standard', 'pioneer', 'modern', 'pauper', 'casual');
