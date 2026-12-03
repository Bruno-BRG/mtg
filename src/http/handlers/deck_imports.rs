use std::collections::{BTreeSet, HashMap};

use laravel::auth::Authenticated;
use laravel::inertia;
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::http::handlers::decks;
use crate::models::{Deck, DeckCard, User};
use crate::services::scryfall;

#[laravel::input]
#[validate(authenticated)]
pub struct ImportDeckInput {
    #[validate(required, max_length(100))]
    pub name: String,
    #[validate(required, max_length(32))]
    pub format: String,
    #[validate(required)]
    pub raw_list: String,
    #[serde(default)]
    pub sleeve_style: Option<String>,
    #[serde(default)]
    pub playmat_style: Option<String>,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<ImportDeckInput>,
) -> laravel::Result<Redirect> {
    let parsed = scryfall::parse_decklist(&input.raw_list);

    let names: Vec<String> = parsed.iter().map(|e| e.name.clone()).collect();
    let resolved_cards = scryfall::resolve_cards_by_names(&names).await?;

    let mut by_lower_name = HashMap::new();
    for card in resolved_cards {
        by_lower_name.insert(card.name.to_lowercase(), card.clone());
        // Also index front face name for double-faced cards like `Delver of Secrets // Insectile Aberration`
        if let Some((front, _)) = card.name.split_once(" // ") {
            by_lower_name.insert(front.to_lowercase(), card);
        }
    }

    let sleeve = input
        .sleeve_style
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| user.default_sleeve.clone());
    let playmat = input
        .playmat_style
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| user.default_playmat.clone());

    let mut deck = create!(Deck {
        user_id: user.id,
        name: input.name,
        format: input.format,
        sleeve_style: sleeve,
        playmat_style: playmat,
        is_public: true,
    })
    .await?;

    let mut colors = BTreeSet::new();
    let mut commander_name: Option<String> = None;
    let mut imported_count = 0i32;

    for entry in parsed {
        let Some(card) = by_lower_name.get(&entry.name.to_lowercase()) else {
            continue;
        };

        for c in card.color_identity.split(',').filter(|s| !s.is_empty()) {
            colors.insert(c.to_string());
        }

        if entry.zone == "commander" && commander_name.is_none() {
            commander_name = Some(card.name.clone());
        }

        create!(DeckCard {
            deck_id: deck.id,
            card_id: card.id,
            quantity: entry.quantity,
            zone: entry.zone,
            finish: entry.finish,
        })
        .await?;

        imported_count += entry.quantity;
    }

    let ordered_colors: Vec<&str> = ["W", "U", "B", "R", "G"]
        .into_iter()
        .filter(|c| colors.contains(*c))
        .collect();
    let color_identity = ordered_colors.join(",");

    update!(deck {
        commander_name,
        color_identity,
    })
    .await?;

    inertia::flash("toast", format!("{imported_count} cartas importadas para o deck!"))?;

    Ok(redirect!(decks::show, &deck))
}
