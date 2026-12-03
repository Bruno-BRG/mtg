use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("authoritative_games", |table| {
            table.id();
            table.big_integer("owner_id").index();
            table.big_integer("revision");
            table.long_text("state_json");
            table.timestamps();
        })
        .await
}
