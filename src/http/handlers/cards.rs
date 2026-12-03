use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::models::Card;
use crate::services::scryfall;

#[laravel::query]
pub struct CardSearchQuery {
    #[serde(default)]
    pub q: String,
    #[serde(default)]
    pub limit: Option<usize>,
}

pub async fn index(Query(query): Query<CardSearchQuery>) -> laravel::Result<Page> {
    let q = query.q.trim().to_string();
    let initial_q = if q.is_empty() {
        "is:commander order:edhrec".to_string()
    } else {
        q.clone()
    };

    let cards = scryfall::search_cards(&initial_q, 24).await?;

    Ok(inertia::render(
        "Cards/Index",
        props! {
            cards,
            query => q,
        },
    ))
}

pub async fn search(Query(query): Query<CardSearchQuery>) -> laravel::Result<Json<Vec<Card>>> {
    let limit = query.limit.unwrap_or(24).clamp(1, 60);
    let cards = scryfall::search_cards(&query.q, limit).await?;

    Ok(Json(cards))
}
