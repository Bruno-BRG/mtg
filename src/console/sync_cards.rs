use std::io::{BufRead, BufReader, Cursor};

use flate2::read::GzDecoder;
use laravel::console::{Console, command};
use laravel::http::client;
use laravel::prelude::*;
use serde::Deserialize;

use crate::services::scryfall::{self, NormalizedCardFields, ScryfallCard};

const BULK_DATA_URL: &str = "https://api.scryfall.com/bulk-data/oracle-cards";

#[derive(Deserialize)]
struct ScryfallBulkData {
    #[serde(default)]
    jsonl_download_uri: Option<String>,
    #[serde(default)]
    download_uri: Option<String>,
}

/// Import all Magic cards from Scryfall Bulk Data (`oracle-cards`).
#[command("cards:sync")]
pub async fn sync_cards(
    /// Maximum number of cards to import (syncs all cards by default).
    #[arg(long)]
    limit: Option<usize>,
    console: &mut Console,
) -> laravel::Result<()> {
    console.info("Fetching Scryfall oracle-cards bulk data metadata...");

    let bulk: ScryfallBulkData = client::get(BULK_DATA_URL)
        .header("User-Agent", scryfall::USER_AGENT)
        .header("Accept", "application/json")
        .ensure_successful()
        .await?
        .json()?;

    let (url, is_jsonl_gz) = if let Some(u) = bulk.jsonl_download_uri {
        (u, true)
    } else if let Some(u) = bulk.download_uri {
        (u, false)
    } else {
        return Err(std::io::Error::other("Scryfall bulk-data response missing download URI").into());
    };

    console.info(format!("Downloading bulk data from {url}..."));

    let response = client::get(&url)
        .header("User-Agent", scryfall::USER_AGENT)
        .timeout(300.seconds())
        .ensure_successful()
        .await?;

    console.info("Parsing Scryfall card stream...");

    let raw_bytes = response.bytes().to_vec();
    let max_cards = limit.unwrap_or(usize::MAX);
    let mut filtered = Vec::new();

    if is_jsonl_gz {
        let decoder = GzDecoder::new(Cursor::new(raw_bytes));
        let reader = BufReader::new(decoder);
        for line_res in reader.lines() {
            let line = line_res?;
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            if let Ok(card) = serde_json::from_str::<ScryfallCard>(trimmed)
                && should_include(&card)
            {
                filtered.push(NormalizedCardFields::from(card));
                if filtered.len() >= max_cards {
                    break;
                }
            }
        }
    } else {
        let raw_cards: Vec<ScryfallCard> = serde_json::from_slice(&raw_bytes)?;
        for card in raw_cards {
            if should_include(&card) {
                filtered.push(NormalizedCardFields::from(card));
                if filtered.len() >= max_cards {
                    break;
                }
            }
        }
    }

    let total = filtered.len();
    console.info(format!("Upserting {total} Magic cards into local database..."));

    let mut synced = 0_usize;
    for batch in filtered.chunks(1000) {
        scryfall::upsert_scryfall_batch(batch).await?;
        synced += batch.len();
        if synced.is_multiple_of(2000) || synced == total {
            console.info(format!("Synced {synced}/{total} cards..."));
        }
    }

    console.success(format!("Successfully synced {synced} Magic cards!"));
    Ok(())
}

fn should_include(card: &ScryfallCard) -> bool {
    !card.digital
        && !matches!(
            card.layout.as_deref(),
            Some("art_series" | "token" | "double_faced_token")
        )
}
