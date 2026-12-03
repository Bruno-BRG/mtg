use laravel::auth::policy;
use laravel::model::{BelongsTo, HasMany, model};
use laravel::time::Timestamp;

use crate::models::{DeckCard, User};

#[model]
pub struct Deck {
    pub id: i64,
    pub user_id: i64,
    pub name: String,
    #[default]
    pub format: String,
    #[default]
    pub description: String,
    pub commander_name: Option<String>,
    #[default]
    pub color_identity: String,
    #[default]
    pub sleeve_style: String,
    #[default]
    pub playmat_style: String,
    #[default]
    pub is_public: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
    #[has_many]
    pub deck_cards: HasMany<DeckCard>,
}

pub struct DeckPolicy;

#[policy]
impl DeckPolicy {
    pub fn update(user: &User, deck: &Deck) -> bool {
        user.id == deck.user_id
    }

    pub fn delete(user: &User, deck: &Deck) -> bool {
        user.id == deck.user_id
    }
}
