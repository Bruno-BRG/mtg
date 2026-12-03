use laravel::auth::Auth;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::json;

use crate::models::{Deck, DeckCard, GameTable, User};
use crate::services::authoritative_games::find_for_table;

#[derive(Serialize)]
pub struct TableDeckCardPayload {
    pub id: i64,
    pub scryfall_id: String,
    pub name: String,
    pub mana_cost: String,
    pub cmc: f64,
    pub type_line: String,
    pub oracle_text: String,
    pub flavor_text: Option<String>,
    pub colors: String,
    pub color_identity: String,
    pub power: Option<String>,
    pub toughness: Option<String>,
    pub loyalty: Option<String>,
    pub rarity: String,
    pub set_code: String,
    pub artist: String,
    pub image_art_crop: String,
    pub image_normal: String,
    pub quantity: i32,
    pub zone: String,
    pub finish: String,
}

#[laravel::input]
#[validate(anyone)]
pub struct CreateTableInput {
    #[validate(required, max_length(80))]
    pub name: String,
    #[validate(required, max_length(32))]
    pub format: String,
    #[serde(default = "default_max_players")]
    pub max_players: i32,
    #[serde(default)]
    pub deck_id: Option<i64>,
    #[serde(default)]
    pub playmat_style: Option<String>,
    #[serde(default)]
    pub sleeve_style: Option<String>,
}

#[laravel::input]
#[validate(anyone)]
pub struct UpdateTableStateInput {
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub turn_number: Option<i32>,
    #[serde(default)]
    pub active_seat: Option<i32>,
    #[serde(default)]
    pub current_phase: Option<String>,
    #[validate(required)]
    pub state_json: String,
}

fn default_max_players() -> i32 {
    4
}

pub async fn index(auth: Auth<User>) -> laravel::Result<Page> {
    let current_user = auth.user().await?;

    let tables = GameTable::query()
        .order_by(GameTable::updated_at.desc())
        .limit(20)
        .get()
        .await?;

    let my_decks = if let Some(ref user) = current_user {
        Deck::query()
            .filter(Deck::user_id.eq(user.id))
            .order_by(Deck::updated_at.desc())
            .get()
            .await?
    } else {
        Vec::new()
    };

    Ok(inertia::render(
        "Lobby/Index",
        props! {
            tables,
            myDecks => my_decks,
        },
    ))
}

pub async fn store(auth: Auth<User>, Valid(input): Valid<CreateTableInput>) -> laravel::Result<Redirect> {
    let current_user = auth.user().await?;
    let starting_life = if input.format.eq_ignore_ascii_case("commander") {
        40
    } else {
        20
    };
    let max_players = input.max_players.clamp(1, 4);

    let host_name = current_user
        .as_ref()
        .map_or_else(|| "Convidado".to_string(), |u| u.name.clone());
    let host_icon = current_user
        .as_ref()
        .map_or_else(|| "dragon".to_string(), |u| u.avatar_icon.clone());
    let host_color = current_user
        .as_ref()
        .map_or_else(|| "#7c3aed".to_string(), |u| u.avatar_color.clone());
    let playmat = input
        .playmat_style
        .filter(|s| !s.is_empty())
        .or_else(|| current_user.as_ref().map(|u| u.default_playmat.clone()))
        .unwrap_or_else(|| "obsidian-aether".to_string());
    let sleeve = input
        .sleeve_style
        .filter(|s| !s.is_empty())
        .or_else(|| current_user.as_ref().map(|u| u.default_sleeve.clone()))
        .unwrap_or_else(|| "mana-halo".to_string());

    let deck_cards = if let Some(deck_id) = input.deck_id {
        load_deck_payload(deck_id).await?
    } else {
        Vec::new()
    };

    let code = unique_table_code().await?;

    let initial_state = json!({
        "playmat": playmat,
        "sleeve": sleeve,
        "host": {
            "name": host_name,
            "avatar_icon": host_icon,
            "avatar_color": host_color,
        },
        "deck_id": input.deck_id,
        "deck_cards": deck_cards,
        "log": [
            format!("Mesa '{}' criada por {} ({})", input.name, host_name, input.format)
        ],
    });

    let table = create!(GameTable {
        code: &code,
        host_user_id: current_user.as_ref().map(|u| u.id),
        name: input.name,
        format: input.format,
        max_players,
        starting_life,
        status: "playing",
        turn_number: 1,
        active_seat: 0,
        current_phase: "main1",
        state_json: initial_state.to_string(),
    })
    .await?;

    Ok(redirect!(show, table.code.as_str()))
}

pub async fn show(auth: Auth<User>, Params(code): Params<String>) -> laravel::Result<Page> {
    let Some(table) = GameTable::query()
        .filter(GameTable::code.eq(code.as_str()))
        .first()
        .await?
    else {
        return Err(laravel::abort(404));
    };

    let current_user = auth.user().await?;
    let my_decks = if let Some(ref user) = current_user {
        Deck::query()
            .filter(Deck::user_id.eq(user.id))
            .order_by(Deck::updated_at.desc())
            .get()
            .await?
    } else {
        Vec::new()
    };

    Ok(inertia::render(
        "Tables/Show",
        props! {
            table,
            myDecks => my_decks,
        },
    ))
}

pub async fn state(Params(code): Params<String>) -> laravel::Result<Json<GameTable>> {
    let Some(table) = GameTable::query()
        .filter(GameTable::code.eq(code.as_str()))
        .first()
        .await?
    else {
        return Err(laravel::abort(404));
    };

    Ok(Json(table))
}

pub async fn update(
    Params(code): Params<String>,
    Valid(input): Valid<UpdateTableStateInput>,
) -> laravel::Result<Json<GameTable>> {
    let Some(mut table) = GameTable::query()
        .filter(GameTable::code.eq(code.as_str()))
        .first()
        .await?
    else {
        return Err(laravel::abort(404));
    };

    // Authoritative tables are advanced only through engine commands; free-form state
    // writes, including status or mode changes, would bypass the validated state.
    if find_for_table(&table.code).await?.is_some() {
        return Err(laravel::abort(409));
    }

    let status = input.status.unwrap_or_else(|| table.status.clone());
    let turn_number = input.turn_number.unwrap_or(table.turn_number);
    let active_seat = input.active_seat.unwrap_or(table.active_seat);
    let current_phase = input.current_phase.unwrap_or_else(|| table.current_phase.clone());

    update!(table {
        status,
        turn_number,
        active_seat,
        current_phase,
        state_json: input.state_json,
    })
    .await?;

    Ok(Json(table))
}

async fn load_deck_payload(deck_id: i64) -> laravel::Result<Vec<TableDeckCardPayload>> {
    let items = DeckCard::query()
        .filter(DeckCard::deck_id.eq(deck_id))
        .with(DeckCard::card)
        .get()
        .await?;

    let mut out = Vec::with_capacity(items.len());
    for item in items {
        let card = &*item.card;
        out.push(TableDeckCardPayload {
            id: card.id,
            scryfall_id: card.scryfall_id.clone(),
            name: card.name.clone(),
            mana_cost: card.mana_cost.clone(),
            cmc: card.cmc,
            type_line: card.type_line.clone(),
            oracle_text: card.oracle_text.clone(),
            flavor_text: card.flavor_text.clone(),
            colors: card.colors.clone(),
            color_identity: card.color_identity.clone(),
            power: card.power.clone(),
            toughness: card.toughness.clone(),
            loyalty: card.loyalty.clone(),
            rarity: card.rarity.clone(),
            set_code: card.set_code.clone(),
            artist: card.artist.clone(),
            image_art_crop: card.image_art_crop.clone(),
            image_normal: card.image_normal.clone(),
            quantity: item.quantity,
            zone: item.zone,
            finish: item.finish,
        });
    }
    Ok(out)
}

async fn unique_table_code() -> laravel::Result<String> {
    let mut attempt = 0;
    loop {
        let code = generate_table_code(attempt);
        let taken = GameTable::query()
            .filter(GameTable::code.eq(code.as_str()))
            .first()
            .await?
            .is_some();
        if !taken {
            return Ok(code);
        }
        attempt += 1;
    }
}

fn generate_table_code(attempt: usize) -> String {
    let nanos = (laravel::now().nanosecond() as usize) ^ attempt.wrapping_mul(2_654_435_761);
    let num = (nanos % 9000) + 1000;
    let letters = ["MANA", "AETH", "SOLR", "BOLT", "LOTU", "URZA", "JACE", "NISS"];
    let prefix = letters[(nanos / 1000) % letters.len()];
    format!("{prefix}-{num}")
}
