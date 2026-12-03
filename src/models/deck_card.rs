use laravel::model::{BelongsTo, model};
use laravel::time::Timestamp;

use crate::models::{Card, Deck};

#[model]
pub struct DeckCard {
    pub id: i64,
    pub deck_id: i64,
    pub card_id: i64,
    #[default]
    pub quantity: i32,
    #[default]
    pub zone: String,
    #[default]
    pub finish: String,
    pub custom_art_seed: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub deck: BelongsTo<Deck>,
    #[belongs_to]
    pub card: BelongsTo<Card>,
}
