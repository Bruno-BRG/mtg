//! Wave 64 cards added by a delegated batch.

use super::super::{Ability, CardDef, Effect, Kind, TargetKind};

pub static CARDS: &[CardDef] = &[CardDef::spell(
    "9ed55a4d-d99c-44ae-a5b9-fd9d1b8477f9",
    "Bull Rush",
    "{R}",
    Kind::Instant,
    &[Ability::Spell {
        effect: &[Effect::Pump {
            power: 2,
            toughness: 0,
            target: TargetKind::Creature,
        }],
    }],
)];
