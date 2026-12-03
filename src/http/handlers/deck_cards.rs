use std::collections::BTreeSet;

use laravel::auth::Authenticated;
use laravel::inertia;
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::http::handlers::decks;
use crate::models::{Card, Deck, DeckCard, DeckPolicy, User};

#[laravel::input]
#[validate(authenticated)]
pub struct AddDeckCardInput {
    pub card_id: i64,
    #[serde(default = "default_qty")]
    pub quantity: i32,
    #[serde(default = "default_zone")]
    pub zone: String,
    #[serde(default = "default_finish")]
    pub finish: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateDeckCardInput {
    pub quantity: i32,
    #[validate(required, max_length(32))]
    pub zone: String,
    #[validate(required, max_length(32))]
    pub finish: String,
    #[serde(default)]
    pub custom_art_seed: Option<String>,
}

fn default_qty() -> i32 {
    1
}

fn default_zone() -> String {
    "mainboard".to_string()
}

fn default_finish() -> String {
    "standard".to_string()
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    deck: Deck,
    Valid(input): Valid<AddDeckCardInput>,
) -> laravel::Result<Redirect> {
    user.authorize(DeckPolicy::update, &deck).await?;

    let Some(card) = Card::find(input.card_id).await? else {
        return Err(laravel::abort(404));
    };

    if let Some(mut existing) = DeckCard::query()
        .filter(DeckCard::deck_id.eq(deck.id) & DeckCard::card_id.eq(card.id) & DeckCard::zone.eq(input.zone.as_str()))
        .first()
        .await?
    {
        let next_qty = (existing.quantity + input.quantity).clamp(1, 99);
        update!(existing {
            quantity: next_qty,
            finish: input.finish,
        })
        .await?;
    } else {
        create!(DeckCard {
            deck_id: deck.id,
            card_id: card.id,
            quantity: input.quantity.clamp(1, 99),
            zone: input.zone,
            finish: input.finish,
        })
        .await?;
    }

    sync_deck_identity(deck.clone()).await?;

    Ok(redirect!(decks::show, &deck))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    deck: Deck,
    mut deck_card: DeckCard,
    Valid(input): Valid<UpdateDeckCardInput>,
) -> laravel::Result<Redirect> {
    user.authorize(DeckPolicy::update, &deck).await?;
    if deck_card.deck_id != deck.id {
        return Err(laravel::abort(404));
    }

    if input.quantity <= 0 {
        deck_card.delete().await?;
    } else {
        update!(deck_card {
            quantity: input.quantity.clamp(1, 99),
            zone: input.zone,
            finish: input.finish,
            custom_art_seed: input.custom_art_seed,
        })
        .await?;
    }

    sync_deck_identity(deck.clone()).await?;

    Ok(redirect!(decks::show, &deck))
}

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    deck: Deck,
    deck_card: DeckCard,
) -> laravel::Result<Redirect> {
    user.authorize(DeckPolicy::update, &deck).await?;
    if deck_card.deck_id != deck.id {
        return Err(laravel::abort(404));
    }

    deck_card.delete().await?;
    sync_deck_identity(deck.clone()).await?;

    inertia::flash("toast", "Carta removida do deck.")?;

    Ok(redirect!(decks::show, &deck))
}

async fn sync_deck_identity(mut deck: Deck) -> laravel::Result<()> {
    let items = DeckCard::query()
        .filter(DeckCard::deck_id.eq(deck.id))
        .with(DeckCard::card)
        .get()
        .await?;

    let mut colors = BTreeSet::new();
    let mut commander_name = None;

    for item in items {
        let card = &*item.card;
        for c in card.color_identity.split(',').filter(|s| !s.is_empty()) {
            colors.insert(c.to_string());
        }
        if item.zone == "commander" && commander_name.is_none() {
            commander_name = Some(card.name.clone());
        }
    }

    let ordered: Vec<&str> = ["W", "U", "B", "R", "G"]
        .into_iter()
        .filter(|c| colors.contains(*c))
        .collect();

    update!(deck {
        color_identity: ordered.join(","),
        commander_name,
    })
    .await?;

    Ok(())
}
