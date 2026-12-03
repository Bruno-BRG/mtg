use laravel::auth::{Auth, Authenticated};
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{Card, Deck, DeckCard, DeckPolicy, DeckPower, User};

#[derive(Serialize)]
pub struct DeckSummary {
    pub deck: Deck,
    pub owner_name: String,
    pub total_cards: i64,
    pub power: DeckPower,
    pub cover: Option<DeckCover>,
}

/// The card a deck is pictured by: its commander, or else its most striking spell.
#[derive(Serialize)]
pub struct DeckCover {
    pub scryfall_id: String,
    pub name: String,
    pub is_commander: bool,
}

#[derive(Serialize)]
pub struct DeckCardWithCard {
    pub id: i64,
    pub deck_id: i64,
    pub card_id: i64,
    pub quantity: i32,
    pub zone: String,
    pub finish: String,
    pub custom_art_seed: Option<String>,
    pub card: Card,
}

#[laravel::input]
#[validate(authenticated)]
pub struct CreateDeckInput {
    #[validate(required, max_length(100))]
    pub name: String,
    #[validate(required, max_length(32))]
    pub format: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub sleeve_style: Option<String>,
    #[serde(default)]
    pub playmat_style: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateDeckInput {
    #[validate(required, max_length(100))]
    pub name: String,
    #[validate(required, max_length(32))]
    pub format: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub commander_name: Option<String>,
    #[validate(required, max_length(40))]
    pub sleeve_style: String,
    #[validate(required, max_length(40))]
    pub playmat_style: String,
    #[serde(default)]
    pub is_public: bool,
}

pub async fn index(auth: Auth<User>) -> laravel::Result<Page> {
    let current_user = auth.user().await?;

    let my_decks = if let Some(ref user) = current_user {
        let rows = Deck::query()
            .filter(Deck::user_id.eq(user.id))
            .order_by(Deck::updated_at.desc())
            .get()
            .await?;
        build_summaries(rows).await?
    } else {
        Vec::new()
    };

    let public_rows = Deck::query()
        .filter(Deck::is_public.eq(true))
        .order_by(Deck::updated_at.desc())
        .limit(24)
        .get()
        .await?;
    let public_decks = build_summaries(public_rows).await?;

    Ok(inertia::render(
        "Decks/Index",
        props! {
            myDecks => my_decks,
            publicDecks => public_decks,
        },
    ))
}

pub async fn show(auth: Auth<User>, deck: Deck) -> laravel::Result<Page> {
    let current_user = auth.user().await?;
    let can_edit = current_user.as_ref().is_some_and(|u| u.id == deck.user_id);

    if !deck.is_public && !can_edit {
        return Err(laravel::abort(404));
    }

    let deck_cards = DeckCard::query()
        .filter(DeckCard::deck_id.eq(deck.id))
        .with(DeckCard::card)
        .order_by(DeckCard::id.asc())
        .get()
        .await?;

    let mut items = Vec::with_capacity(deck_cards.len());
    for dc in deck_cards {
        let card: Card = (*dc.card).clone();
        items.push(DeckCardWithCard {
            id: dc.id,
            deck_id: dc.deck_id,
            card_id: dc.card_id,
            quantity: dc.quantity,
            zone: dc.zone,
            finish: dc.finish,
            custom_art_seed: dc.custom_art_seed,
            card,
        });
    }

    let owner = User::find(deck.user_id).await?;
    let owner_name = owner.map_or_else(|| "Planeswalker".to_string(), |u| u.name);

    Ok(inertia::render(
        "Decks/Show",
        props! {
            deck,
            cards => items,
            ownerName => owner_name,
            canEdit => can_edit,
        },
    ))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<CreateDeckInput>,
) -> laravel::Result<Redirect> {
    let sleeve = input
        .sleeve_style
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| user.default_sleeve.clone());
    let playmat = input
        .playmat_style
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| user.default_playmat.clone());

    let deck = create!(Deck {
        user_id: user.id,
        name: input.name,
        format: input.format,
        description: input.description,
        sleeve_style: sleeve,
        playmat_style: playmat,
        is_public: true,
    })
    .await?;

    inertia::flash("toast", "Deck criado! Adicione cartas ou importe uma lista.")?;

    Ok(redirect!(show, &deck))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut deck: Deck,
    Valid(input): Valid<UpdateDeckInput>,
) -> laravel::Result<Redirect> {
    user.authorize(DeckPolicy::update, &deck).await?;

    update!(deck {
        name: input.name,
        format: input.format,
        description: input.description,
        commander_name: input.commander_name,
        sleeve_style: input.sleeve_style,
        playmat_style: input.playmat_style,
        is_public: input.is_public,
    })
    .await?;

    inertia::flash("toast", "Deck atualizado!")?;

    Ok(redirect!(show, &deck))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, deck: Deck) -> laravel::Result<Redirect> {
    user.authorize(DeckPolicy::delete, &deck).await?;

    deck.delete().await?;

    inertia::flash("toast", "Deck excluído.")?;

    Ok(redirect!(index))
}

async fn build_summaries(decks: Vec<Deck>) -> laravel::Result<Vec<DeckSummary>> {
    let mut summaries = Vec::with_capacity(decks.len());
    for deck in decks {
        let owner_name = User::find(deck.user_id)
            .await?
            .map_or_else(|| "Planeswalker".to_string(), |u| u.name);
        let cards = DeckCard::query()
            .filter(DeckCard::deck_id.eq(deck.id))
            .with(DeckCard::card)
            .get()
            .await?;
        let total_cards: i64 = cards.iter().map(|c| i64::from(c.quantity)).sum();
        let power = DeckPower::estimate(cards.iter().map(|c| (&*c.card, c.quantity, c.zone.as_str())));
        let cover = deck_cover(&cards);
        summaries.push(DeckSummary {
            deck,
            owner_name,
            total_cards,
            power,
            cover,
        });
    }
    Ok(summaries)
}

fn deck_cover(cards: &[DeckCard]) -> Option<DeckCover> {
    let rank = |c: &Card| {
        let rarity = match c.rarity.as_str() {
            "mythic" => 4,
            "rare" => 3,
            "uncommon" => 2,
            _ => 1,
        };
        let spell = i32::from(!c.type_line.to_lowercase().contains("land"));
        rarity * 100 + spell * 10 + (c.cmc as i32).min(9)
    };
    let commander = cards.iter().find(|c| c.zone == "commander");
    let item = commander.or_else(|| cards.iter().max_by_key(|c| rank(&c.card)))?;
    Some(DeckCover {
        scryfall_id: item.card.scryfall_id.clone(),
        name: item.card.name.clone(),
        is_commander: commander.is_some(),
    })
}
