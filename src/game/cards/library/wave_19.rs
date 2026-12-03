//! Wave 19 cards added by a delegated batch.

use super::super::{Ability, CardDef, Effect, Keyword};

pub static CARDS: &[CardDef] = &[CardDef::creature(
    "492c2f9a-51e7-4e0f-9899-23bf43ea988b",
    "Birds of Paradise",
    "{G}",
    0,
    1,
    &[Keyword::Flying],
    &[Ability::Activated {
        tap: true,
        mana: "",
        effect: &[Effect::AddMana { amount: 1, color: None }],
    }],
)];
