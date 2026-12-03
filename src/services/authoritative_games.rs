use laravel::db::{self, col, values};

use crate::game::Game;
use crate::models::AuthoritativeGame;

/// The authoritative game attached to a table code, when the table runs in the new mode.
pub async fn find_for_table(table_code: &str) -> laravel::Result<Option<AuthoritativeGame>> {
    db::table("authoritative_games")
        .filter(col("table_code").eq(table_code))
        .first()
        .await
}

/// Compare-and-update a previously validated state. The caller authenticates
/// owner_id and must load and apply the command before calling this function.
/// A false result means the game is missing, belongs to another owner, or its
/// revision changed. No state is written in those cases.
pub async fn save_if_revision(
    game_id: i64,
    owner_id: i64,
    expected_revision: i64,
    next: &Game,
) -> laravel::Result<bool> {
    if expected_revision < 0 || i64::try_from(next.revision).ok() != expected_revision.checked_add(1) {
        return Ok(false);
    }
    let Ok(state_json) = serde_json::to_string(next) else {
        return Ok(false);
    };
    let changed = db::table("authoritative_games")
        .filter(col("id").eq(game_id))
        .filter(col("owner_id").eq(owner_id))
        .filter(col("revision").eq(expected_revision))
        .update(values! { revision: expected_revision + 1, state_json: state_json })
        .await?;
    Ok(changed == 1)
}
