use laravel::auth::Authenticated;
use laravel::model::create;
use laravel::prelude::*;
use serde_json::json;

use crate::game::Game;
use crate::http::handlers::authoritative_games::{AuthoritativeView, respond};
use crate::models::{AuthoritativeGame, Deck, GameTable, User};
use crate::services::authoritative_games::{find_for_table, library_deck};

const OPENING_HAND: usize = 7;
const CREATOR_SEAT: u8 = 1;

#[laravel::input]
#[validate(authenticated)]
pub struct StartGameInput {
    pub decks: Vec<i64>,
}

/// Starts an authoritative game from two decks owned by (or shared with) the host.
/// The host takes the first seat; the second stays unclaimed so a second user may
/// join it or the owner may drive it with the bot step.
pub async fn store(
    Authenticated(user): Authenticated<User>,
    Params(code): Params<String>,
    Valid(input): Valid<StartGameInput>,
) -> laravel::Result<Json<AuthoritativeView>> {
    if input.decks.len() != 2 {
        return Err(laravel::abort_with(422, "Starting a game needs exactly two decks."));
    }

    let Some(table) = GameTable::query()
        .filter(GameTable::code.eq(code.as_str()))
        .first()
        .await?
    else {
        return Err(laravel::abort(404));
    };
    if table.host_user_id != Some(user.id) {
        return Err(laravel::abort(403));
    }
    if find_for_table(&table.code).await?.is_some() {
        return Err(laravel::abort(409));
    }

    let mut seats = Vec::with_capacity(2);
    let mut unsupported = Vec::new();
    for deck_id in input.decks {
        let Some(deck) = Deck::find(deck_id).await? else {
            return Err(laravel::abort(404));
        };
        if deck.user_id != user.id && !deck.is_public {
            return Err(laravel::abort(404));
        }

        let library = library_deck(deck.id).await?;
        if library.rules_ids.is_empty() {
            return Err(laravel::abort_with(
                422,
                format!("Deck `{}` has no cards the rules engine can start from.", deck.name),
            ));
        }
        unsupported.extend(library.unsupported);
        seats.push(library.rules_ids);
    }

    if !unsupported.is_empty() {
        unsupported.sort();
        unsupported.dedup();
        return Err(laravel::abort_with(
            422,
            format!(
                "Deck contains cards the rules engine does not support yet: {}",
                unsupported.join(", ")
            ),
        ));
    }

    let seat_ids: Vec<Vec<&str>> = seats
        .iter()
        .map(|ids| ids.iter().map(String::as_str).collect())
        .collect();
    let seat_slices: Vec<&[&str]> = seat_ids.iter().map(Vec::as_slice).collect();
    let game = Game::from_library(table.id as u64, &seat_slices, OPENING_HAND)
        .map_err(|_| laravel::abort_with(422, "The decks cannot form a valid game."))?;

    let state_json = serde_json::to_string(&game).map_err(|_| laravel::abort(500))?;
    let row = create!(AuthoritativeGame {
        owner_id: user.id,
        table_code: Some(table.code.clone()),
        revision: 0_i64,
        state_json,
        seats_json: json!({ (CREATOR_SEAT.to_string()): user.id }).to_string(),
    })
    .await?;

    respond(&row, &game, CREATOR_SEAT, vec![])
}
