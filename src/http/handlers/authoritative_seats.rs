use laravel::auth::Authenticated;
use laravel::prelude::*;

use crate::game::PlayerId;
use crate::http::handlers::authoritative_games::{AuthoritativeView, parse_state, respond, seats};
use crate::models::User;
use crate::services::authoritative_games::{claim_seat_if_unchanged, find_for_table};

#[laravel::input]
#[validate(authenticated)]
pub struct ClaimSeatInput {
    pub seat: PlayerId,
}

/// Claims an unclaimed seat for the authenticated user. A seat already held by
/// anyone else, or a caller who already holds a seat, is refused.
pub async fn store(
    Authenticated(user): Authenticated<User>,
    Params(code): Params<String>,
    Valid(input): Valid<ClaimSeatInput>,
) -> laravel::Result<Json<AuthoritativeView>> {
    let Some(mut row) = find_for_table(&code).await? else {
        return Err(laravel::abort(404));
    };
    let game = parse_state(&row)?;

    if !game.players.iter().any(|player| player.id == input.seat) {
        return Err(laravel::abort_with(422, "That seat does not exist in this game."));
    }

    let mut claimed = seats(&row).ok_or_else(|| laravel::abort(500))?;
    if claimed.contains_key(&input.seat.to_string()) || claimed.values().any(|id| *id == user.id) {
        return Err(laravel::abort(409));
    }

    claimed.insert(input.seat.to_string(), user.id);
    let next_seats_json = serde_json::to_string(&claimed).map_err(|_| laravel::abort(500))?;
    if !claim_seat_if_unchanged(row.id, &row.seats_json, &next_seats_json).await? {
        return Err(laravel::abort(409));
    }
    row.seats_json = next_seats_json;

    respond(&row, &game, input.seat, vec![])
}
