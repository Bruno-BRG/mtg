//! Wave 21 cards added by a delegated batch.

use super::super::{Ability, CardDef, Effect, Keyword};

pub static CARDS: &[CardDef] = &[CardDef::creature(
    "69959c54-1350-4c64-8e5a-fc8447bb979c",
    "Bladed Sentinel",
    "{4}",
    2,
    4,
    &[],
    &[Ability::Activated {
        tap: false,
        mana: "{W}",
        effect: &[Effect::GrantKeywordSelf(Keyword::Vigilance)],
    }],
)];
