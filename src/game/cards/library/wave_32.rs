//! Wave 32 cards added by a delegated batch.

use super::super::{Ability, CardDef, Effect, Trigger};

pub static CARDS: &[CardDef] = &[CardDef::creature(
    "5e1b65a7-d385-428b-986c-a0d9283a5f75",
    "Steadfast Cathar",
    "{1}{W}",
    2,
    1,
    &[],
    &[Ability::Triggered {
        when: Trigger::Attacks,
        effect: &[Effect::PumpSelf { power: 0, toughness: 2 }],
    }],
)];
