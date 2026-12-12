-- Card search reads one row a card by its first printing: MIN(id) for each name in a correlated subselect. An index on
-- (name, id) answers that subselect from the index alone, instead of visiting the table once per name.
CREATE INDEX cards_name_id_index ON cards (name, id);

-- A B-tree on LOWER(name) would be useless here: the search matches LOWER(name) LIKE '%q%', and a leading wildcard
-- cannot use an index. H2 also has no expression indexes, so this migration stays portable and adds only the index
-- above.
