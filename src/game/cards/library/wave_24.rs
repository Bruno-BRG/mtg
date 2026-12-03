//! Wave 24 cards added by a delegated batch.

use super::super::{Ability, CardDef, Effect};

pub static CARDS: &[CardDef] = &[CardDef::creature(
    "2b85dadb-351f-4975-a2c3-febf5e80bc85",
    "Ebony Treefolk",
    "{1}{B}{G}",
    3,
    3,
    &[],
    &[Ability::Activated {
        tap: false,
        mana: "{B}{G}",
        effect: &[Effect::PumpSelf { power: 1, toughness: 1 }],
    }],
)];
