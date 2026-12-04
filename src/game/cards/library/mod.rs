//! Card data, organized by card type. Each file holds one kind of card and is
//! indexed by stable rules id. Add new cards to the matching type file.

pub mod artifacts;
pub mod auras;
pub mod creatures;
pub mod enchantments;
pub mod equipment;
pub mod lands;
pub mod spells;

use std::collections::HashMap;
use std::sync::LazyLock;

use super::CardDef;

pub fn all() -> impl Iterator<Item = &'static CardDef> {
    [
        creatures::CARDS,
        spells::CARDS,
        artifacts::CARDS,
        equipment::CARDS,
        auras::CARDS,
        enchantments::CARDS,
        lands::CARDS,
    ]
    .into_iter()
    .flatten()
}

static INDEX: LazyLock<HashMap<&'static str, &'static CardDef>> =
    LazyLock::new(|| all().map(|card| (card.rules_id, card)).collect());

pub fn find(rules_id: &str) -> Option<&'static CardDef> {
    INDEX.get(rules_id).copied()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cards_are_found_by_their_stable_id() {
        let card = find("b69315cc-c230-4704-9d66-411f624f3e49").unwrap();
        assert_eq!(card.name, "Hill Giant Herdgorger");
        assert!(find("not-a-card").is_none());
    }

    #[test]
    fn every_library_card_is_executable() {
        for card in all() {
            assert!(
                card.runtime().is_some(),
                "{} is in the library but the engine cannot execute it",
                card.name
            );
        }
    }
}
