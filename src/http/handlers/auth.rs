use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;

use crate::http::handlers::tables;
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct LoginInput {
    #[transform(lowercase)]
    #[validate(required, email)]
    pub email: String,
    #[validate(required)]
    pub password: Password,
    #[serde(default)]
    pub remember: bool,
}

#[laravel::input]
#[validate(anyone)]
pub struct RegisterInput {
    #[validate(required, max_length(80))]
    pub name: String,
    #[transform(lowercase)]
    #[validate(required, email, unique(User::email))]
    pub email: String,
    #[validate(required, password, confirmed)]
    pub password: Password,
    #[serde(default)]
    pub avatar_icon: Option<String>,
    #[serde(default)]
    pub avatar_color: Option<String>,
}

#[laravel::auth::page(login)]
pub async fn show_login() -> Page {
    inertia::render("Auth/Login", props! {})
}

pub async fn login(auth: Auth<User>, Valid(form): Valid<LoginInput>) -> laravel::Result<Redirect> {
    auth.attempt(&form.email, &form.password)
        .remember(form.remember)
        .await?;

    Ok(Redirect::intended(tables::index, ()))
}

pub async fn show_register() -> Page {
    inertia::render("Auth/Register", props! {})
}

pub async fn register(auth: Auth<User>, Valid(form): Valid<RegisterInput>) -> laravel::Result<Redirect> {
    let avatar_icon = form
        .avatar_icon
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "dragon".to_string());
    let avatar_color = form
        .avatar_color
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "#7c3aed".to_string());

    let user = create!(User {
        name: &form.name,
        email: &form.email,
        password: &form.password,
        avatar_icon,
        avatar_color,
    })
    .await?;

    auth.login(&user).remember(true).await?;

    Ok(redirect!(tables::index))
}

pub async fn logout(auth: Auth<User>) -> laravel::Result<Redirect> {
    auth.logout().await?;

    Ok(redirect!(tables::index))
}
