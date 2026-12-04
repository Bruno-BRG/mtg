use laravel::db::{self, col, values};

use crate::game::Game;
use crate::game::cards::library;
use crate::models::{AuthoritativeGame, DeckCard};

/// The authoritative game attached to a table code, when the table runs in the new mode.
pub async fn find_for_table(table_code: &str) -> laravel::Result<Option<AuthoritativeGame>> {
    db::table("authoritative_games")
        .filter(col("table_code").eq(table_code))
        .first()
        .await
}

/// A deck expanded into the stable rules ids the engine starts from, plus the printed
/// names of any cards the library cannot execute so the caller can reject the whole deck.
pub struct LibraryDeck {
    pub rules_ids: Vec<String>,
    pub unsupported: Vec<String>,
}

/// Expands a deck's mainboard and commander entries into library ids. Sideboards and
/// maybeboards are not part of the starting library.
pub async fn library_deck(deck_id: i64) -> laravel::Result<LibraryDeck> {
    let items = DeckCard::query()
        .filter(DeckCard::deck_id.eq(deck_id))
        .filter(DeckCard::zone.eq("mainboard") | DeckCard::zone.eq("commander"))
        .with(DeckCard::card)
        .get()
        .await?;

    let mut rules_ids = Vec::new();
    let mut unsupported = Vec::new();
    for item in items {
        let card = &*item.card;
        if library::find(&card.scryfall_id).and_then(|def| def.runtime()).is_some() {
            for _ in 0..item.quantity.max(0) {
                rules_ids.push(card.scryfall_id.clone());
            }
        } else {
            unsupported.push(card.name.clone());
        }
    }

    Ok(LibraryDeck { rules_ids, unsupported })
}

/// Assigns a seat only while the stored seat map is still the one the caller read.
/// A false result means another request claimed a seat first; no state is written.
pub async fn claim_seat_if_unchanged(
    game_id: i64,
    expected_seats_json: &str,
    next_seats_json: &str,
) -> laravel::Result<bool> {
    let changed = db::table("authoritative_games")
        .filter(col("id").eq(game_id))
        .filter(col("seats_json").eq(expected_seats_json))
        .update(values! { seats_json: next_seats_json })
        .await?;
    Ok(changed == 1)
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
