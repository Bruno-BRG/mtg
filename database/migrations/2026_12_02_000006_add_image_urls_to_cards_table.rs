use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("cards", |table| {
            table.string("image_art_crop").default("");
            table.string("image_normal").default("");
        })
        .await
}
