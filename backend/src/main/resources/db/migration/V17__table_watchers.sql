-- Who may watch a table's matches without a seat. A person is added by opening the table's link; a new invite link
-- clears the list, so the host can always take it back.

CREATE TABLE table_watchers (
    table_id BIGINT NOT NULL REFERENCES game_tables (id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    PRIMARY KEY (table_id, user_id)
);
