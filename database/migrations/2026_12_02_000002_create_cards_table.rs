use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("cards", |table| {
            table.id();
            table.string("scryfall_id").unique();
            table.string("name").index();
            table.string("mana_cost").default("");
            table.double("cmc").default(0.0);
            table.string("type_line").default("");
            table.text("oracle_text").default("");
            table.text("flavor_text").nullable();
            table.string("colors").default("");
            table.string("color_identity").default("");
            table.string("power").nullable();
            table.string("toughness").nullable();
            table.string("loyalty").nullable();
            table.string("rarity").default("common");
            table.string("set_code").default("");
            table.string("set_name").default("");
            table.string("collector_number").default("");
            table.string("artist").default("");
            table.string("keywords").default("");
            table.timestamps();
        })
        .await
}
