use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::update;
use laravel::prelude::*;

use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateProfileInput {
    #[validate(required, max_length(80))]
    pub name: String,
    #[validate(required, max_length(60))]
    pub title: String,
    #[validate(required, max_length(40))]
    pub avatar_icon: String,
    #[validate(required, max_length(24))]
    pub avatar_color: String,
    #[validate(required, max_length(40))]
    pub default_sleeve: String,
    #[validate(required, max_length(40))]
    pub default_playmat: String,
    #[validate(required, one_of("full", "framed"))]
    pub card_art_mode: String,
}

pub async fn edit(Authenticated(user): Authenticated<User>) -> Page {
    inertia::render("Profile/Edit", props! { user })
}

pub async fn update(
    Authenticated(mut user): Authenticated<User>,
    Valid(input): Valid<UpdateProfileInput>,
) -> laravel::Result<Redirect> {
    update!(user {
        name: input.name,
        title: input.title,
        avatar_icon: input.avatar_icon,
        avatar_color: input.avatar_color,
        default_sleeve: input.default_sleeve,
        default_playmat: input.default_playmat,
        card_art_mode: input.card_art_mode,
    })
    .await?;

    inertia::flash("toast", "Perfil e cosméticos atualizados com sucesso!")?;

    Ok(redirect!(edit))
}
