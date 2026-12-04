use std::collections::BTreeMap;

use laravel::auth::Authenticated;
use laravel::model::create;
use laravel::prelude::*;
use serde::Serialize;
use serde_json::json;

use crate::game::{Command, Event, Game, GameError, GameView, PlayerId, choose_bot_action};
use crate::models::{AuthoritativeGame, GameTable, User};
use crate::services::authoritative_games::{find_for_table, save_if_revision};

/// The projection a seat receives: its own hand, public zones, and its legal actions.
#[derive(Serialize)]
pub struct AuthoritativeView {
    pub table_code: String,
    pub game_id: i64,
    pub seat: PlayerId,
    pub revision: i64,
    pub view: GameView,
    pub legal_actions: Vec<Command>,
    pub events: Vec<Event>,
}

/// Deserialized straight from JSON so the engine's command type stays the single
/// definition of what a client may send.
#[derive(serde::Deserialize)]
pub struct SubmitCommandInput {
    pub expected_revision: i64,
    pub command: Command,
}

pub(crate) fn parse_state(row: &AuthoritativeGame) -> laravel::Result<Game> {
    serde_json::from_str(&row.state_json).map_err(|_| laravel::abort(500))
}

pub(crate) fn seats(row: &AuthoritativeGame) -> Option<BTreeMap<String, i64>> {
    serde_json::from_str(&row.seats_json).ok()
}

fn seat_for_user(row: &AuthoritativeGame, user_id: i64) -> Option<PlayerId> {
    seats(row)?
        .iter()
        .find_map(|(seat, id)| (*id == user_id).then(|| seat.parse().ok()).flatten())
}

fn seat_is_human(row: &AuthoritativeGame, seat: PlayerId) -> bool {
    seats(row).is_none_or(|seats| seats.contains_key(&seat.to_string()))
}

fn reject(error: GameError) -> laravel::Error {
    match error {
        GameError::StaleRevision => laravel::abort(409),
        GameError::NoPriority | GameError::IllegalAction | GameError::UnsupportedCard => laravel::abort(422),
        GameError::InvalidState => laravel::abort(500),
    }
}

pub(crate) fn respond(
    row: &AuthoritativeGame,
    game: &Game,
    seat: PlayerId,
    events: Vec<Event>,
) -> laravel::Result<Json<AuthoritativeView>> {
    let view = game.view_for(seat).map_err(|_| laravel::abort(500))?;
    Ok(Json(AuthoritativeView {
        table_code: row.table_code.clone().unwrap_or_default(),
        game_id: row.id,
        seat,
        revision: i64::try_from(game.revision).unwrap_or(i64::MAX),
        view,
        legal_actions: game.legal_actions(seat).unwrap_or_default(),
        events,
    }))
}

/// Starts the experimental authoritative mode for a table. Only its host may start it.
pub async fn store(
    user: Authenticated<User>,
    Params(code): Params<String>,
) -> laravel::Result<Json<AuthoritativeView>> {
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

    let game = Game::experimental_starter(table.id as u64);
    let state_json = serde_json::to_string(&game).map_err(|_| laravel::abort(500))?;
    let row = create!(AuthoritativeGame {
        owner_id: user.id,
        table_code: Some(table.code.clone()),
        revision: 0_i64,
        state_json,
        seats_json: json!({ "1": user.id }).to_string(),
    })
    .await?;

    respond(&row, &game, 1, vec![])
}

/// Returns the caller's own view; a user who does not hold a seat is refused.
pub async fn show(user: Authenticated<User>, Params(code): Params<String>) -> laravel::Result<Json<AuthoritativeView>> {
    let Some(row) = find_for_table(&code).await? else {
        return Err(laravel::abort(404));
    };
    let Some(seat) = seat_for_user(&row, user.id) else {
        return Err(laravel::abort(403));
    };

    let game = parse_state(&row)?;
    respond(&row, &game, seat, vec![])
}

/// Applies one command for the caller's seat after checking the expected revision.
pub async fn command(
    user: Authenticated<User>,
    Params(code): Params<String>,
    request: Request,
) -> laravel::Result<Json<AuthoritativeView>> {
    let body = request.content().or_abort(400)?;
    let input: SubmitCommandInput = serde_json::from_slice(body).map_err(|_| laravel::abort(422))?;

    let Some(row) = find_for_table(&code).await? else {
        return Err(laravel::abort(404));
    };
    let Some(seat) = seat_for_user(&row, user.id) else {
        return Err(laravel::abort(403));
    };

    let game = parse_state(&row)?;
    let expected = u64::try_from(input.expected_revision).map_err(|_| reject(GameError::StaleRevision))?;
    let (next, events) = game.apply_at_revision(seat, expected, input.command).map_err(reject)?;

    if !save_if_revision(row.id, row.owner_id, row.revision, &next).await? {
        return Err(laravel::abort(409));
    }
    respond(&row, &next, seat, events)
}

/// Lets the game owner advance one bot-controlled seat by one engine action.
pub async fn bot(user: Authenticated<User>, Params(code): Params<String>) -> laravel::Result<Json<AuthoritativeView>> {
    let Some(row) = find_for_table(&code).await? else {
        return Err(laravel::abort(404));
    };
    if row.owner_id != user.id {
        return Err(laravel::abort(403));
    }
    let Some(owner_seat) = seat_for_user(&row, user.id) else {
        return Err(laravel::abort(403));
    };

    let game = parse_state(&row)?;
    let seat = game.priority;
    if seat_is_human(&row, seat) {
        return Err(laravel::abort(409));
    }

    let view = game.view_for(seat).map_err(|_| laravel::abort(500))?;
    let legal = game.legal_actions(seat).map_err(reject)?;
    let Some(action) = choose_bot_action(&view, &legal) else {
        return Err(laravel::abort(409));
    };

    let (next, events) = game.apply(seat, action).map_err(reject)?;
    if !save_if_revision(row.id, row.owner_id, row.revision, &next).await? {
        return Err(laravel::abort(409));
    }
    respond(&row, &next, owner_seat, events)
}
