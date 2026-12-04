use app::models::{Card, Deck, DeckCard, GameTable, User};
use laravel::model::create;
use laravel::testing::prelude::*;

const LAND_ID: &str = "23d77f67-11a3-49b1-9594-68461cd08b04";
const LAND_NAME: &str = "Arcane Sanctum";
const CREATURE_ID: &str = "52b09b2a-8876-4b7d-97bd-2f46fd96849a";
const CREATURE_NAME: &str = "A.I.M. Bot";

async fn card(scryfall_id: &str, name: &str) -> laravel::Result<Card> {
    create!(Card {
        scryfall_id: scryfall_id.to_string(),
        name: name.to_string(),
    })
    .await
}

async fn table_for(user: &User, code: &str) -> laravel::Result<GameTable> {
    create!(GameTable {
        code: code.to_string(),
        host_user_id: Some(user.id),
        name: "Deck Arena".to_string(),
    })
    .await
}

async fn deck_with(user: &User, name: &str, cards: &[(&Card, i32)]) -> laravel::Result<Deck> {
    let deck = create!(Deck {
        user_id: user.id,
        name: name.to_string(),
    })
    .await?;
    for &(card, quantity) in cards {
        create!(DeckCard {
            deck_id: deck.id,
            card_id: card.id,
            quantity,
        })
        .await?;
    }
    Ok(deck)
}

fn command(expected_revision: i64, command: serde_json::Value) -> serde_json::Value {
    serde_json::json!({ "expected_revision": expected_revision, "command": command })
}

#[laravel::test]
async fn two_supported_decks_start_a_game_for_the_creator_seat(app: Application) -> laravel::Result<()> {
    let host = User::factory().create().await?;
    let stranger = User::factory().create().await?;
    let table = table_for(&host, "DECK-1001").await?;
    let land = card(LAND_ID, LAND_NAME).await?;
    let first = deck_with(&host, "Sanctum One", &[(&land, 40)]).await?;
    let second = deck_with(&host, "Sanctum Two", &[(&land, 40)]).await?;
    let start = format!("/tables/{}/authoritative/start", table.code);
    let body = json!({ "decks": [first.id, second.id] });

    app.post(&start).json(body.clone()).await.assert_unauthorized();
    app.post(&start)
        .acting_as(&stranger)
        .json(body.clone())
        .await
        .assert_forbidden();

    app.post(&start)
        .acting_as(&host)
        .json(body.clone())
        .await
        .assert_ok()
        .assert_json_path("seat", 1)
        .assert_json_path("revision", 0)
        .assert_json_count_at("view.hand", 7)
        .assert_json_path("view.players.0.hand_count", 7)
        .assert_json_path("view.players.1.hand_count", 7)
        .assert_json_path("view.players.1.library_count", 33)
        .assert_json_missing_path("view.players.0.hand")
        .assert_json_missing_path("view.players.1.hand")
        .assert_json_missing_path("seed")
        .assert_json_fragment(json!({ "type": "pass_priority" }));

    app.post(&start).acting_as(&host).json(body).await.assert_status(409);

    app.assert_database_has(
        "authoritative_games",
        json!({
            "table_code": table.code.as_str(),
            "owner_id": host.id,
            "revision": 0_i64,
            "seats_json": format!("{{\"1\":{}}}", host.id),
        }),
    )
    .await;

    Ok(())
}

#[laravel::test]
async fn start_fails_closed_and_names_every_unsupported_card(app: Application) -> laravel::Result<()> {
    let host = User::factory().create().await?;
    let table = table_for(&host, "DECK-2002").await?;
    let land = card(LAND_ID, LAND_NAME).await?;
    let mystery = card("not-in-the-rules-library", "Mystery Gambit").await?;
    let first = deck_with(&host, "Supported", &[(&land, 20)]).await?;
    let second = deck_with(&host, "Unsupported", &[(&land, 10), (&mystery, 2)]).await?;
    let start = format!("/tables/{}/authoritative/start", table.code);

    app.post(&start)
        .acting_as(&host)
        .json(json!({ "decks": [first.id, second.id] }))
        .await
        .assert_unprocessable()
        .assert_see("Mystery Gambit");

    app.assert_database_empty("authoritative_games").await;

    Ok(())
}

#[laravel::test]
async fn a_second_user_claims_the_open_seat(app: Application) -> laravel::Result<()> {
    let host = User::factory().create().await?;
    let second = User::factory().create().await?;
    let third = User::factory().create().await?;
    let table = table_for(&host, "DECK-3003").await?;
    let land = card(LAND_ID, LAND_NAME).await?;
    let first = deck_with(&host, "Sanctum One", &[(&land, 40)]).await?;
    let second_deck = deck_with(&host, "Sanctum Two", &[(&land, 40)]).await?;
    let start = format!("/tables/{}/authoritative/start", table.code);
    let state = format!("/tables/{}/authoritative", table.code);
    let seats = format!("/tables/{}/authoritative/seats", table.code);

    app.post(&start)
        .acting_as(&host)
        .json(json!({ "decks": [first.id, second_deck.id] }))
        .await
        .assert_ok();

    app.get(&state).acting_as(&second).await.assert_forbidden();

    app.post(&seats)
        .acting_as(&second)
        .json(json!({ "seat": 2 }))
        .await
        .assert_ok()
        .assert_json_path("seat", 2)
        .assert_json_count_at("view.hand", 7)
        .assert_json_missing_path("view.players.0.hand");

    app.post(&seats)
        .acting_as(&third)
        .json(json!({ "seat": 2 }))
        .await
        .assert_status(409);
    app.post(&seats)
        .acting_as(&second)
        .json(json!({ "seat": 1 }))
        .await
        .assert_status(409);
    app.post(&seats)
        .acting_as(&third)
        .json(json!({ "seat": 9 }))
        .await
        .assert_unprocessable();

    app.get(&state)
        .acting_as(&second)
        .await
        .assert_ok()
        .assert_json_path("seat", 2);

    app.assert_database_has(
        "authoritative_games",
        json!({
            "table_code": table.code.as_str(),
            "seats_json": format!("{{\"1\":{},\"2\":{}}}", host.id, second.id),
        }),
    )
    .await;

    Ok(())
}

#[laravel::test]
async fn commands_require_the_claimed_seat_and_never_mutate_other_seats(app: Application) -> laravel::Result<()> {
    let host = User::factory().create().await?;
    let second = User::factory().create().await?;
    let stranger = User::factory().create().await?;
    let table = table_for(&host, "DECK-4004").await?;
    let land = card(LAND_ID, LAND_NAME).await?;
    let first = deck_with(&host, "Sanctum One", &[(&land, 40)]).await?;
    let second_deck = deck_with(&host, "Sanctum Two", &[(&land, 40)]).await?;
    let start = format!("/tables/{}/authoritative/start", table.code);
    let state = format!("/tables/{}/authoritative", table.code);
    let seats = format!("/tables/{}/authoritative/seats", table.code);
    let commands = format!("/tables/{}/authoritative/commands", table.code);

    app.post(&start)
        .acting_as(&host)
        .json(json!({ "decks": [first.id, second_deck.id] }))
        .await
        .assert_ok();

    app.post(&commands)
        .acting_as(&stranger)
        .json(command(0, json!({ "type": "pass_priority" })))
        .await
        .assert_forbidden();
    app.post(&commands)
        .acting_as(&second)
        .json(command(0, json!({ "type": "pass_priority" })))
        .await
        .assert_forbidden();

    app.get(&state)
        .acting_as(&host)
        .await
        .assert_ok()
        .assert_json_path("revision", 0);
    app.assert_database_has(
        "authoritative_games",
        json!({ "table_code": table.code.as_str(), "revision": 0_i64 }),
    )
    .await;

    app.post(&commands)
        .acting_as(&host)
        .json(command(0, json!({ "type": "play_land", "card": 1 })))
        .await
        .assert_ok()
        .assert_json_path("revision", 1)
        .assert_json_count_at("view.hand", 6);

    app.post(&commands)
        .acting_as(&host)
        .json(command(1, json!({ "type": "pass_priority" })))
        .await
        .assert_ok()
        .assert_json_path("revision", 2)
        .assert_json_path("view.priority", 2);

    app.post(&seats)
        .acting_as(&second)
        .json(json!({ "seat": 2 }))
        .await
        .assert_ok();

    app.post(&commands)
        .acting_as(&second)
        .json(command(2, json!({ "type": "pass_priority" })))
        .await
        .assert_ok()
        .assert_json_path("seat", 2)
        .assert_json_path("revision", 3);

    Ok(())
}

#[laravel::test]
async fn the_opponents_hidden_zones_are_never_serialized(app: Application) -> laravel::Result<()> {
    let host = User::factory().create().await?;
    let table = table_for(&host, "DECK-5005").await?;
    let land = card(LAND_ID, LAND_NAME).await?;
    let creature = card(CREATURE_ID, CREATURE_NAME).await?;
    let first = deck_with(&host, "Sanctum", &[(&land, 40)]).await?;
    let second = deck_with(&host, "Bots", &[(&creature, 40)]).await?;
    let start = format!("/tables/{}/authoritative/start", table.code);
    let state = format!("/tables/{}/authoritative", table.code);

    app.post(&start)
        .acting_as(&host)
        .json(json!({ "decks": [first.id, second.id] }))
        .await
        .assert_ok();

    app.get(&state)
        .acting_as(&host)
        .await
        .assert_ok()
        .assert_json_count_at("view.hand", 7)
        .assert_json_path("view.players.1.hand_count", 7)
        .assert_json_path("view.players.1.library_count", 33)
        .assert_json_missing_path("view.players.0.hand")
        .assert_json_missing_path("view.players.1.hand")
        .assert_json_missing_path("view.players.1.library")
        .assert_dont_see(CREATURE_NAME);

    Ok(())
}

#[laravel::test]
async fn unclaimed_seats_can_only_be_advanced_by_the_owner_bot_step(app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let stranger = User::factory().create().await?;
    let table = table_for(&owner, "DECK-6006").await?;
    let land = card(LAND_ID, LAND_NAME).await?;
    let first = deck_with(&owner, "Sanctum One", &[(&land, 40)]).await?;
    let second = deck_with(&owner, "Sanctum Two", &[(&land, 40)]).await?;
    let start = format!("/tables/{}/authoritative/start", table.code);
    let commands = format!("/tables/{}/authoritative/commands", table.code);
    let bot = format!("/tables/{}/authoritative/bot", table.code);

    app.post(&start)
        .acting_as(&owner)
        .json(json!({ "decks": [first.id, second.id] }))
        .await
        .assert_ok();

    app.post(&bot).acting_as(&owner).await.assert_status(409);
    app.post(&bot).acting_as(&stranger).await.assert_forbidden();

    app.post(&commands)
        .acting_as(&owner)
        .json(command(0, json!({ "type": "pass_priority" })))
        .await
        .assert_ok()
        .assert_json_path("view.priority", 2);

    app.post(&bot)
        .acting_as(&owner)
        .await
        .assert_ok()
        .assert_json_path("revision", 2)
        .assert_json_path("view.priority", 1)
        .assert_json_fragment(json!({ "PriorityPassed": { "player": 2 } }));

    Ok(())
}
