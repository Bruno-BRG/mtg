use laravel::model::model;
use laravel::time::Timestamp;

#[model]
pub struct GameTable {
    pub id: i64,
    pub code: String,
    pub host_user_id: Option<i64>,
    pub name: String,
    #[default]
    pub format: String,
    #[default]
    pub max_players: i32,
    #[default]
    pub starting_life: i32,
    #[default]
    pub status: String,
    #[default]
    pub turn_number: i32,
    #[default]
    pub active_seat: i32,
    #[default]
    pub current_phase: String,
    #[default]
    pub state_json: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
