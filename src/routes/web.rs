use laravel::prelude::*;

use crate::http::handlers::{
    auth, authoritative_game_starts, authoritative_games, authoritative_seats, card_images, cards, deck_cards,
    deck_imports, decks, profile, tables,
};

pub fn routes(route: &mut Router) {
    // Lobby / Home
    route.get("/", tables::index);

    // Authentication
    route.get("/login", auth::show_login);
    route.post("/login", auth::login);
    route.get("/register", auth::show_register);
    route.post("/register", auth::register);
    route.post("/logout", auth::logout);

    // Account & Cosmetics
    route.get("/profile", profile::edit);
    route.patch("/profile", profile::update);

    // Card Catalog (Proxy Renderer + Scryfall Search)
    route.get("/cards", cards::index);
    route.get("/cards/search", cards::search);
    route.get("/cards/{scryfall_id}/image", card_images::show);

    // Decks & Imports
    route.get("/decks", decks::index);
    route.post("/decks", decks::store);
    route.post("/decks/import", deck_imports::store);
    route.get("/decks/{deck}", decks::show);
    route.patch("/decks/{deck}", decks::update);
    route.delete("/decks/{deck}", decks::destroy);
    route.post("/decks/{deck}/cards", deck_cards::store);
    route.patch("/decks/{deck}/cards/{deck_card}", deck_cards::update);
    route.delete("/decks/{deck}/cards/{deck_card}", deck_cards::destroy);

    // Tables & Playtest Arena
    route.post("/tables", tables::store);
    route.get("/tables/{code}", tables::show);
    route.get("/tables/{code}/state", tables::state);
    route.patch("/tables/{code}", tables::update);

    // Experimental authoritative mode (server-owned rules for a table)
    route.post("/tables/{code}/authoritative", authoritative_games::store);
    route.get("/tables/{code}/authoritative", authoritative_games::show);
    route.post("/tables/{code}/authoritative/start", authoritative_game_starts::store);
    route.post("/tables/{code}/authoritative/seats", authoritative_seats::store);
    route.post("/tables/{code}/authoritative/commands", authoritative_games::command);
    route.post("/tables/{code}/authoritative/bot", authoritative_games::bot);

    route.fallback(async || laravel::abort(404));
}
