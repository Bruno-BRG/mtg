use app::models::User;
use laravel::testing::prelude::*;

fn profile_form(card_art_mode: &str) -> [(&'static str, String); 7] {
    [
        ("name", "Jace".to_string()),
        ("title", "Mind Sculptor".to_string()),
        ("avatar_icon", "dragon".to_string()),
        ("avatar_color", "#7c3aed".to_string()),
        ("default_sleeve", "mana-halo".to_string()),
        ("default_playmat", "obsidian-aether".to_string()),
        ("card_art_mode", card_art_mode.to_string()),
    ]
}

#[laravel::test]
async fn new_users_default_to_full_art_cards(_app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    let user = User::find_or_fail(user.id).await?;
    assert_eq!(user.card_art_mode, "full");

    Ok(())
}

#[laravel::test]
async fn guests_cannot_update_the_profile(app: Application) {
    app.patch("/profile")
        .form(profile_form("framed"))
        .await
        .assert_redirect();
}

#[laravel::test]
async fn users_can_choose_their_card_art_mode(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.patch("/profile")
        .acting_as(&user)
        .form(profile_form("framed"))
        .await
        .assert_redirect();

    app.assert_database_has("users", json!({ "id": user.id, "card_art_mode": "framed" }))
        .await;

    Ok(())
}

#[laravel::test]
async fn card_art_mode_must_be_a_known_option(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.patch("/profile")
        .acting_as(&user)
        .form(profile_form("sideways"))
        .await
        .assert_invalid(&["card_art_mode"]);

    app.assert_database_has("users", json!({ "id": user.id, "card_art_mode": "full" }))
        .await;

    Ok(())
}
