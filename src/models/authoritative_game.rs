use laravel::model::model;
use laravel::time::Timestamp;

#[model]
pub struct AuthoritativeGame {
    pub id: i64,
    pub owner_id: i64,
    pub table_code: Option<String>,
    pub revision: i64,
    pub state_json: String,
    #[default]
    pub seats_json: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
