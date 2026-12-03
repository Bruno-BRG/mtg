use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("deck_cards", |table| {
            table.id();
            table.foreign_id("deck_id").constrained().cascade_on_delete();
            table.foreign_id("card_id").constrained().cascade_on_delete();
            table.integer("quantity").default(1);
            table.string("zone").default("mainboard");
            table.string("finish").default("standard");
            table.string("custom_art_seed").nullable();
            table.timestamps();

            table.index(["deck_id", "zone"]);
        })
        .await
}
