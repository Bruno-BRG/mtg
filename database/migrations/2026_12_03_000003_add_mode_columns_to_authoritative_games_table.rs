use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("authoritative_games", |table| {
            table.string("table_code").nullable().unique();
            table.text("seats_json").default("{}");
        })
        .await
}
