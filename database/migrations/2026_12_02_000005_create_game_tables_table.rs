use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("game_tables", |table| {
            table.id();
            table.string("code").unique();
            table.big_integer("host_user_id").nullable().index();
            table.string("name");
            table.string("format").default("commander");
            table.integer("max_players").default(4);
            table.integer("starting_life").default(40);
            table.string("status").default("waiting");
            table.integer("turn_number").default(1);
            table.integer("active_seat").default(0);
            table.string("current_phase").default("main1");
            table.long_text("state_json").default("{}");
            table.timestamps();

            table.index(["status", "updated_at"]);
        })
        .await
}
