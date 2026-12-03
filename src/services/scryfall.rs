use laravel::db::{self, values};
use laravel::http::client;
use laravel::model::{create, update};
use serde::Deserialize;
use serde_json::json;

use crate::models::Card;

pub const SCRYFALL_BASE: &str = "https://api.scryfall.com";
pub const USER_AGENT: &str = "ManaForge/1.0 (LaravelRustMTG)";

#[derive(Debug, Clone)]
pub struct ParsedDeckEntry {
    pub quantity: i32,
    pub name: String,
    pub zone: String,
    pub finish: String,
}

#[derive(Debug, Deserialize)]
struct ScryfallListResponse {
    #[serde(default)]
    data: Vec<ScryfallCard>,
}

#[derive(Debug, Deserialize)]
struct ScryfallImageUris {
    #[serde(default)]
    normal: Option<String>,
    #[serde(default)]
    art_crop: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ScryfallCardFace {
    #[serde(default)]
    mana_cost: Option<String>,
    #[serde(default)]
    type_line: Option<String>,
    #[serde(default)]
    oracle_text: Option<String>,
    #[serde(default)]
    flavor_text: Option<String>,
    #[serde(default)]
    power: Option<String>,
    #[serde(default)]
    toughness: Option<String>,
    #[serde(default)]
    loyalty: Option<String>,
    #[serde(default)]
    colors: Option<Vec<String>>,
    #[serde(default)]
    image_uris: Option<ScryfallImageUris>,
}

#[derive(Debug, Deserialize)]
pub struct ScryfallCard {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub layout: Option<String>,
    #[serde(default)]
    pub digital: bool,
    #[serde(default)]
    mana_cost: Option<String>,
    #[serde(default)]
    cmc: f64,
    #[serde(default)]
    type_line: Option<String>,
    #[serde(default)]
    oracle_text: Option<String>,
    #[serde(default)]
    flavor_text: Option<String>,
    #[serde(default)]
    colors: Option<Vec<String>>,
    #[serde(default)]
    color_identity: Vec<String>,
    #[serde(default)]
    power: Option<String>,
    #[serde(default)]
    toughness: Option<String>,
    #[serde(default)]
    loyalty: Option<String>,
    #[serde(default)]
    rarity: Option<String>,
    #[serde(default)]
    set: Option<String>,
    #[serde(default)]
    set_name: Option<String>,
    #[serde(default)]
    collector_number: Option<String>,
    #[serde(default)]
    artist: Option<String>,
    #[serde(default)]
    keywords: Vec<String>,
    #[serde(default)]
    image_uris: Option<ScryfallImageUris>,
    #[serde(default)]
    card_faces: Option<Vec<ScryfallCardFace>>,
}

pub struct NormalizedCardFields {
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
    pub set_name: String,
    pub collector_number: String,
    pub artist: String,
    pub keywords: String,
    pub image_art_crop: String,
    pub image_normal: String,
}

impl From<ScryfallCard> for NormalizedCardFields {
    fn from(sc: ScryfallCard) -> Self {
        let front_face = sc.card_faces.as_ref().and_then(|faces| faces.first());
        let image_uris = sc
            .image_uris
            .as_ref()
            .or_else(|| front_face.and_then(|f| f.image_uris.as_ref()));

        Self {
            scryfall_id: sc.id,
            name: sc.name,
            mana_cost: sc
                .mana_cost
                .or_else(|| front_face.and_then(|f| f.mana_cost.clone()))
                .unwrap_or_default(),
            cmc: sc.cmc,
            type_line: sc
                .type_line
                .or_else(|| front_face.and_then(|f| f.type_line.clone()))
                .unwrap_or_default(),
            oracle_text: sc
                .oracle_text
                .or_else(|| {
                    sc.card_faces.as_ref().map(|faces| {
                        faces
                            .iter()
                            .filter_map(|f| f.oracle_text.as_deref())
                            .collect::<Vec<_>>()
                            .join("\n—\n")
                    })
                })
                .unwrap_or_default(),
            flavor_text: sc
                .flavor_text
                .or_else(|| front_face.and_then(|f| f.flavor_text.clone())),
            colors: sc
                .colors
                .or_else(|| front_face.and_then(|f| f.colors.clone()))
                .unwrap_or_default()
                .join(","),
            color_identity: sc.color_identity.join(","),
            power: sc.power.or_else(|| front_face.and_then(|f| f.power.clone())),
            toughness: sc.toughness.or_else(|| front_face.and_then(|f| f.toughness.clone())),
            loyalty: sc.loyalty.or_else(|| front_face.and_then(|f| f.loyalty.clone())),
            rarity: sc.rarity.unwrap_or_else(|| "common".to_string()),
            set_code: sc.set.unwrap_or_default().to_uppercase(),
            set_name: sc.set_name.unwrap_or_default(),
            collector_number: sc.collector_number.unwrap_or_default(),
            artist: sc.artist.unwrap_or_default(),
            keywords: sc.keywords.join(","),
            image_art_crop: image_uris.and_then(|u| u.art_crop.clone()).unwrap_or_default(),
            image_normal: image_uris.and_then(|u| u.normal.clone()).unwrap_or_default(),
        }
    }
}

pub fn parse_decklist(raw: &str) -> Vec<ParsedDeckEntry> {
    let mut entries = Vec::new();
    let mut current_zone = "mainboard".to_string();

    for raw_line in raw.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with("//") || line.starts_with('#') {
            continue;
        }

        let lower = line.to_lowercase();
        let header = lower.trim_end_matches(':');
        if matches!(header, "commander" | "commanders" | "command zone" | "companion") {
            current_zone = "commander".to_string();
            continue;
        }
        if matches!(header, "sideboard" | "side") {
            current_zone = "sideboard".to_string();
            continue;
        }
        if matches!(header, "maybeboard" | "maybe") {
            current_zone = "maybeboard".to_string();
            continue;
        }
        if matches!(
            header,
            "deck"
                | "mainboard"
                | "main"
                | "maindeck"
                | "creatures"
                | "lands"
                | "instants"
                | "sorceries"
                | "artifacts"
                | "enchantments"
                | "planeswalkers"
        ) {
            current_zone = "mainboard".to_string();
            continue;
        }

        let is_foil = line.contains("*F*") || line.contains("*f*");
        let is_commander_tag = lower.contains("#!commander") || lower.contains("[commander]");

        let cleaned = strip_metadata_suffixes(line);
        let Some((qty, card_name)) = split_quantity_and_name(&cleaned) else {
            continue;
        };

        if card_name.is_empty() {
            continue;
        }

        let zone = if is_commander_tag {
            "commander".to_string()
        } else {
            current_zone.clone()
        };

        entries.push(ParsedDeckEntry {
            quantity: qty.clamp(1, 99),
            name: card_name,
            zone,
            finish: if is_foil {
                "foil".to_string()
            } else {
                "standard".to_string()
            },
        });
    }

    entries
}

fn strip_metadata_suffixes(line: &str) -> String {
    let mut s = line.trim().to_string();

    // Remove Moxfield/Archidekt foil/etch markers and tags
    for token in ["*F*", "*f*", "*E*", "*CMDR*"] {
        s = s.replace(token, "");
    }

    // Cut off Archidekt categories `[...]` or `#...` tags
    if let Some(idx) = s.find(" [") {
        s.truncate(idx);
    }
    if let Some(idx) = s.find(" #") {
        s.truncate(idx);
    }

    // Cut off set code + collector number like ` (CMM) 123`
    if let Some(idx) = s.find(" (") {
        let after = &s[idx + 2..];
        if after.contains(')') {
            s.truncate(idx);
        }
    }

    s.trim().to_string()
}

fn split_quantity_and_name(line: &str) -> Option<(i32, String)> {
    let mut parts = line.splitn(2, char::is_whitespace);
    let first = parts.next()?.trim();
    let rest = parts.next().map(str::trim);

    let qty_str = first.trim_end_matches(['x', 'X']);
    if let Ok(qty) = qty_str.parse::<i32>() {
        let name = rest.unwrap_or("").trim().to_string();
        if !name.is_empty() {
            return Some((qty, name));
        }
    }

    Some((1, line.trim().to_string()))
}

pub async fn search_cards(query: &str, limit: usize) -> laravel::Result<Vec<Card>> {
    let trimmed = query.trim();
    let search_q = if trimmed.is_empty() {
        "order:edhrec".to_string()
    } else {
        trimmed.to_string()
    };

    let response = client::get(format!("{SCRYFALL_BASE}/cards/search"))
        .header("User-Agent", USER_AGENT)
        .header("Accept", "application/json")
        .query([("q", search_q.as_str()), ("unique", "cards"), ("order", "edhrec")])
        .await;

    if let Ok(resp) = response
        && resp.successful()
        && let Ok(parsed) = resp.json::<ScryfallListResponse>()
    {
        let mut results = Vec::new();
        for sc in parsed.data.into_iter().take(limit) {
            if let Ok(card) = upsert_scryfall_card(sc).await {
                results.push(card);
            }
        }
        return Ok(results);
    }

    // Fallback to local cached cards
    if trimmed.is_empty() {
        Card::query().order_by(Card::id.desc()).limit(limit as u64).get().await
    } else {
        let pattern = format!("%{trimmed}%");
        Card::query()
            .filter(Card::name.like(pattern))
            .order_by(Card::name.asc())
            .limit(limit as u64)
            .get()
            .await
    }
}

pub async fn resolve_cards_by_names(names: &[String]) -> laravel::Result<Vec<Card>> {
    let mut resolved = Vec::new();
    let mut missing = Vec::new();

    for name in names {
        let existing = Card::query().filter(Card::name.eq(name.as_str())).first().await?;

        if let Some(card) = existing {
            resolved.push(card);
        } else if !missing.iter().any(|m: &String| m.eq_ignore_ascii_case(name)) {
            missing.push(name.clone());
        }
    }

    for chunk in missing.chunks(75) {
        let identifiers: Vec<_> = chunk.iter().map(|name| json!({ "name": name })).collect();
        let response = client::post(format!("{SCRYFALL_BASE}/cards/collection"))
            .header("User-Agent", USER_AGENT)
            .header("Accept", "application/json")
            .json(json!({ "identifiers": identifiers }))
            .await;

        if let Ok(resp) = response
            && resp.successful()
            && let Ok(parsed) = resp.json::<ScryfallListResponse>()
        {
            for sc in parsed.data {
                if let Ok(card) = upsert_scryfall_card(sc).await {
                    resolved.push(card);
                }
            }
        }
    }

    Ok(resolved)
}

pub async fn fetch_card_by_scryfall_id(scryfall_id: &str) -> laravel::Result<Option<Card>> {
    let response = client::get(format!("{SCRYFALL_BASE}/cards/{scryfall_id}"))
        .header("User-Agent", USER_AGENT)
        .header("Accept", "application/json")
        .await?;

    if !response.successful() {
        return Ok(None);
    }

    let sc: ScryfallCard = response.json()?;
    let card = upsert_scryfall_card(sc).await?;
    Ok(Some(card))
}

pub async fn upsert_scryfall_batch(cards: &[NormalizedCardFields]) -> laravel::Result<u64> {
    if cards.is_empty() {
        return Ok(0);
    }

    let now = laravel::now().timestamp();
    let mut total_affected = 0_u64;

    db::transaction(async |_| {
        for chunk in cards.chunks(500) {
            let rows: Vec<_> = chunk
                .iter()
                .map(|card| {
                    values! {
                        scryfall_id: &card.scryfall_id,
                        name: &card.name,
                        mana_cost: &card.mana_cost,
                        cmc: card.cmc,
                        type_line: &card.type_line,
                        oracle_text: &card.oracle_text,
                        flavor_text: card.flavor_text.as_deref(),
                        colors: &card.colors,
                        color_identity: &card.color_identity,
                        power: card.power.as_deref(),
                        toughness: card.toughness.as_deref(),
                        loyalty: card.loyalty.as_deref(),
                        rarity: &card.rarity,
                        set_code: &card.set_code,
                        set_name: &card.set_name,
                        collector_number: &card.collector_number,
                        artist: &card.artist,
                        keywords: &card.keywords,
                        image_art_crop: &card.image_art_crop,
                        image_normal: &card.image_normal,
                        created_at: now,
                        updated_at: now,
                    }
                })
                .collect();

            total_affected += db::table("cards")
                .upsert(
                    rows,
                    ["scryfall_id"],
                    [
                        "name",
                        "mana_cost",
                        "cmc",
                        "type_line",
                        "oracle_text",
                        "flavor_text",
                        "colors",
                        "color_identity",
                        "power",
                        "toughness",
                        "loyalty",
                        "rarity",
                        "set_code",
                        "set_name",
                        "collector_number",
                        "artist",
                        "keywords",
                        "image_art_crop",
                        "image_normal",
                        "updated_at",
                    ],
                )
                .await?;
        }

        Ok(total_affected)
    })
    .await
}

async fn upsert_scryfall_card(sc: ScryfallCard) -> laravel::Result<Card> {
    let fields = NormalizedCardFields::from(sc);

    if let Some(mut existing) = Card::query()
        .filter(Card::scryfall_id.eq(fields.scryfall_id.as_str()))
        .first()
        .await?
    {
        update!(existing {
            name: fields.name,
            mana_cost: fields.mana_cost,
            cmc: fields.cmc,
            type_line: fields.type_line,
            oracle_text: fields.oracle_text,
            flavor_text: fields.flavor_text,
            colors: fields.colors,
            color_identity: fields.color_identity,
            power: fields.power,
            toughness: fields.toughness,
            loyalty: fields.loyalty,
            rarity: fields.rarity,
            set_code: fields.set_code,
            set_name: fields.set_name,
            collector_number: fields.collector_number,
            artist: fields.artist,
            keywords: fields.keywords,
            image_art_crop: fields.image_art_crop,
            image_normal: fields.image_normal,
        })
        .await?;
        return Ok(existing);
    }

    create!(Card {
        scryfall_id: fields.scryfall_id,
        name: fields.name,
        mana_cost: fields.mana_cost,
        cmc: fields.cmc,
        type_line: fields.type_line,
        oracle_text: fields.oracle_text,
        flavor_text: fields.flavor_text,
        colors: fields.colors,
        color_identity: fields.color_identity,
        power: fields.power,
        toughness: fields.toughness,
        loyalty: fields.loyalty,
        rarity: fields.rarity,
        set_code: fields.set_code,
        set_name: fields.set_name,
        collector_number: fields.collector_number,
        artist: fields.artist,
        keywords: fields.keywords,
        image_art_crop: fields.image_art_crop,
        image_normal: fields.image_normal,
    })
    .await
}
