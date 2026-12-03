use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("users", |table| {
            table.string("title").default("Planeswalker");
            table.string("avatar_icon").default("dragon");
            table.string("avatar_color").default("#7c3aed");
            table.string("default_sleeve").default("mana-halo");
            table.string("default_playmat").default("obsidian-aether");
        })
        .await
}
