use laravel::model::model;
use laravel::time::Timestamp;

#[model]
pub struct Card {
    pub id: i64,
    pub scryfall_id: String,
    pub name: String,
    #[default]
    pub mana_cost: String,
    #[default]
    pub cmc: f64,
    #[default]
    pub type_line: String,
    #[default]
    pub oracle_text: String,
    pub flavor_text: Option<String>,
    #[default]
    pub colors: String,
    #[default]
    pub color_identity: String,
    pub power: Option<String>,
    pub toughness: Option<String>,
    pub loyalty: Option<String>,
    #[default]
    pub rarity: String,
    #[default]
    pub set_code: String,
    #[default]
    pub set_name: String,
    #[default]
    pub collector_number: String,
    #[default]
    pub artist: String,
    #[default]
    pub keywords: String,
    #[default]
    pub image_art_crop: String,
    #[default]
    pub image_normal: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
