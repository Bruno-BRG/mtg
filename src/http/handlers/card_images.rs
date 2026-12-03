use std::path::Path;

use laravel::http::client;
use laravel::prelude::*;

use crate::models::Card;
use crate::services::scryfall;

const CACHE_DIR: &str = "storage/app/card_images";

#[laravel::query]
pub struct CardImageQuery {
    #[serde(default)]
    pub kind: Option<String>,
}

pub async fn show(
    Params(scryfall_id): Params<String>,
    Query(query): Query<CardImageQuery>,
) -> laravel::Result<Response> {
    if !is_valid_scryfall_id(&scryfall_id) {
        return Err(laravel::abort(400));
    }

    let kind = match query.kind.as_deref() {
        None | Some("") | Some("art") => "art",
        Some("normal") => "normal",
        Some("large") => "large",
        Some(_) => return Err(laravel::abort(400)),
    };

    let cache_dir = Path::new(CACHE_DIR);
    let cache_path = cache_dir.join(format!("{scryfall_id}_{kind}.jpg"));

    if let Ok(bytes) = tokio::fs::read(&cache_path).await {
        return Ok(jpeg_response(bytes));
    }

    let existing = Card::query()
        .filter(Card::scryfall_id.eq(scryfall_id.as_str()))
        .first()
        .await?;

    let cached_url = existing
        .as_ref()
        .map(|card| select_image_url(card, kind))
        .filter(|url| !url.is_empty());

    let image_url = match cached_url {
        Some(url) => url,
        None => {
            let Some(card) = scryfall::fetch_card_by_scryfall_id(&scryfall_id).await? else {
                return Err(laravel::abort(404));
            };
            let url = select_image_url(&card, kind);
            if url.is_empty() {
                return Err(laravel::abort(404));
            }
            url
        }
    };

    let response = client::get(&image_url)
        .header("User-Agent", scryfall::USER_AGENT)
        .await?;

    if !response.successful() {
        return Err(laravel::abort(404));
    }

    let bytes = response.bytes().to_vec();

    tokio::fs::create_dir_all(cache_dir).await?;
    tokio::fs::write(&cache_path, &bytes).await?;

    Ok(jpeg_response(bytes))
}

fn is_valid_scryfall_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.bytes().all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
}

fn select_image_url(card: &Card, kind: &str) -> String {
    match kind {
        "normal" => card.image_normal.clone(),
        // Scryfall serves every size from the same path, so large is derived from normal.
        "large" => card.image_normal.replacen("/normal/", "/large/", 1),
        _ => card.image_art_crop.clone(),
    }
}

fn jpeg_response(bytes: Vec<u8>) -> Response {
    Response::new(bytes).with_headers([
        ("content-type", "image/jpeg"),
        ("cache-control", "public, max-age=31536000, immutable"),
    ])
}
