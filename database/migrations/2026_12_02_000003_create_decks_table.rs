use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("decks", |table| {
            table.id();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("name");
            table.string("format").default("commander");
            table.text("description").default("");
            table.string("commander_name").nullable();
            table.string("color_identity").default("");
            table.string("sleeve_style").default("mana-halo");
            table.string("playmat_style").default("obsidian-aether");
            table.boolean("is_public").default(true);
            table.timestamps();

            table.index(["user_id", "updated_at"]);
        })
        .await
}
