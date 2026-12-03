use app::models::{Card, Deck, DeckCard, User};
use laravel::model::create;
use laravel::testing::prelude::*;

async fn add_card(deck: &Deck, name: &str, type_line: &str, cmc: f64, zone: &str) -> laravel::Result<()> {
    let card = create!(Card {
        scryfall_id: format!("test-{}", name.to_lowercase().replace(' ', "-")),
        name: name.to_string(),
        type_line: type_line.to_string(),
        cmc,
    })
    .await?;
    create!(DeckCard {
        deck_id: deck.id,
        card_id: card.id,
        quantity: 1,
        zone: zone.to_string(),
    })
    .await?;
    Ok(())
}

#[laravel::test]
async fn deck_list_reports_bracket_and_game_changers(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let deck = create!(Deck {
        user_id: user.id,
        name: "Oracle Pact".to_string(),
        format: "commander".to_string(),
    })
    .await?;

    add_card(&deck, "Thassa's Oracle", "Creature — Merfolk Wizard", 2.0, "main").await?;
    add_card(&deck, "Demonic Consultation", "Instant", 1.0, "main").await?;
    add_card(&deck, "Rhystic Study", "Enchantment", 3.0, "main").await?;
    add_card(&deck, "Sol Ring", "Artifact", 1.0, "main").await?;
    add_card(&deck, "Cyclonic Rift", "Instant", 2.0, "sideboard").await?;

    app.get("/decks")
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("Decks/Index")
        .equals("myDecks.0.power.game_changers", 3)
        .equals("myDecks.0.power.combos", 1)
        .equals("myDecks.0.power.bracket", 4)
        .equals("myDecks.0.power.label", "Optimized");

    Ok(())
}
