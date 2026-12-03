//! Counter spells that target a spell.

use super::super::{Ability, CardDef, Effect, Kind, TargetKind};

pub static CARDS: &[CardDef] = &[
    CardDef::spell(
        "475bff39-220a-4490-9c2e-d311e306a6db",
        "Cancel",
        "{1}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Counter {
                target: TargetKind::Spell,
            }],
        }],
    ),
    CardDef::spell(
        "4f616706-ec97-4923-bb1e-11a69fbaa1f8",
        "Counterspell",
        "{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Counter {
                target: TargetKind::Spell,
            }],
        }],
    ),
    CardDef::spell(
        "8493131c-0a7b-4be6-a8a2-0b425f4f67fb",
        "Counterspell",
        "{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Counter {
                target: TargetKind::Spell,
            }],
        }],
    ),
];
