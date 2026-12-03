use app::game::Game;
use app::models::{AuthoritativeGame, GameTable, User};
use laravel::model::create;
use laravel::testing::prelude::*;

async fn table_for(user: &User, code: &str) -> laravel::Result<GameTable> {
    create!(GameTable {
        code: code.to_string(),
        host_user_id: Some(user.id),
        name: "Experimental Arena".to_string(),
    })
    .await
}

async fn game_for(table: &GameTable, owner: &User, seats: serde_json::Value) -> laravel::Result<AuthoritativeGame> {
    let state = Game::experimental_starter(table.id as u64);
    create!(AuthoritativeGame {
        owner_id: owner.id,
        table_code: Some(table.code.clone()),
        revision: 0_i64,
        state_json: serde_json::to_string(&state).unwrap(),
        seats_json: seats.to_string(),
    })
    .await
}

fn command(expected_revision: i64, command: serde_json::Value) -> serde_json::Value {
    serde_json::json!({ "expected_revision": expected_revision, "command": command })
}

#[laravel::test]
async fn host_starts_authoritative_mode_and_legacy_state_writes_are_locked(app: Application) -> laravel::Result<()> {
    let host = User::factory().create().await?;
    let stranger = User::factory().create().await?;
    let table = table_for(&host, "AUTH-1001").await?;
    let start = format!("/tables/{}/authoritative", table.code);

    app.post(&start).acting_as(&stranger).await.assert_forbidden();
    app.post(&start)
        .header("accept", "application/json")
        .await
        .assert_unauthorized();

    app.post(&start)
        .acting_as(&host)
        .await
        .assert_ok()
        .assert_json_path("seat", 1)
        .assert_json_path("revision", 0)
        .assert_json_count_at("view.hand", 5)
        .assert_json_path("view.players.1.hand_count", 5)
        .assert_json_missing_path("view.players.1.hand")
        .assert_json_missing_path("seed")
        .assert_json_fragment(json!({ "type": "pass_priority" }));

    app.post(&start).acting_as(&host).await.assert_status(409);
    app.get(&start).acting_as(&host).await.assert_ok();
    app.get(&start).acting_as(&stranger).await.assert_forbidden();
    app.get("/tables/UNKNOWN/authoritative")
        .acting_as(&host)
        .await
        .assert_not_found();

    app.patch(format!("/tables/{}", table.code))
        .json(json!({ "state_json": "{\"forged\":true}" }))
        .await
        .assert_status(409);

    let legacy = table_for(&host, "LEGACY-1").await?;
    app.patch(format!("/tables/{}", legacy.code))
        .json(json!({ "state_json": "{}" }))
        .await
        .assert_ok();

    Ok(())
}

#[laravel::test]
async fn commands_check_seat_priority_revision_and_hide_opponents_hands(app: Application) -> laravel::Result<()> {
    let one = User::factory().create().await?;
    let two = User::factory().create().await?;
    let stranger = User::factory().create().await?;
    let table = table_for(&one, "AUTH-2002").await?;
    game_for(&table, &one, json!({ "1": one.id, "2": two.id })).await?;

    let state_url = format!("/tables/{}/authoritative", table.code);
    let command_url = format!("/tables/{}/authoritative/commands", table.code);

    app.get(&state_url)
        .acting_as(&two)
        .await
        .assert_ok()
        .assert_json_path("seat", 2)
        .assert_json_count_at("view.hand", 5)
        .assert_json_path("view.players.0.hand_count", 5)
        .assert_json_missing_path("view.players.0.hand");

    app.get(&state_url).acting_as(&stranger).await.assert_forbidden();

    app.post(&command_url)
        .acting_as(&two)
        .json(command(0, json!({ "type": "pass_priority" })))
        .await
        .assert_unprocessable();

    app.post(&command_url)
        .acting_as(&stranger)
        .json(command(0, json!({ "type": "pass_priority" })))
        .await
        .assert_forbidden();

    app.post(&command_url)
        .acting_as(&one)
        .json(command(5, json!({ "type": "pass_priority" })))
        .await
        .assert_status(409);

    app.post(&command_url)
        .acting_as(&one)
        .json(command(0, json!({ "type": "play_land", "card": 999 })))
        .await
        .assert_unprocessable();

    app.post(&command_url)
        .acting_as(&one)
        .json(command(0, json!({ "type": "play_land", "card": 1 })))
        .await
        .assert_ok()
        .assert_json_path("revision", 1)
        .assert_json_count_at("view.hand", 4)
        .assert_json_count_at("view.players.0.battlefield", 1);

    app.post(&command_url)
        .acting_as(&one)
        .json(command(0, json!({ "type": "play_land", "card": 2 })))
        .await
        .assert_status(409);

    Ok(())
}

#[laravel::test]
async fn bot_seats_advance_through_the_engine_and_only_the_owner_drives_them(app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let stranger = User::factory().create().await?;
    let table = table_for(&owner, "AUTH-3003").await?;
    game_for(&table, &owner, json!({ "1": owner.id })).await?;

    let command_url = format!("/tables/{}/authoritative/commands", table.code);
    let bot_url = format!("/tables/{}/authoritative/bot", table.code);

    app.post(&bot_url).acting_as(&owner).await.assert_status(409);
    app.post(&bot_url).acting_as(&stranger).await.assert_forbidden();

    app.post(&command_url)
        .acting_as(&owner)
        .json(command(0, json!({ "type": "play_land", "card": 1 })))
        .await
        .assert_ok()
        .assert_json_path("revision", 1);

    app.post(&command_url)
        .acting_as(&owner)
        .json(command(1, json!({ "type": "tap_land", "permanent": 41 })))
        .await
        .assert_ok()
        .assert_json_path("revision", 2);

    app.post(&command_url)
        .acting_as(&owner)
        .json(command(2, json!({ "type": "cast_spell", "card": 4 })))
        .await
        .assert_ok()
        .assert_json_path("revision", 3);

    app.post(&command_url)
        .acting_as(&owner)
        .json(command(3, json!({ "type": "pass_priority" })))
        .await
        .assert_ok()
        .assert_json_path("revision", 4);

    app.post(&bot_url)
        .acting_as(&owner)
        .await
        .assert_ok()
        .assert_json_path("revision", 5)
        .assert_json_count_at("view.players.0.battlefield", 2)
        .assert_json_count_at("view.hand", 3)
        .assert_json_fragment(json!({ "CreatureEntered": { "player": 1, "object": 43 } }));

    Ok(())
}
