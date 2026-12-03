//! Wave 22 cards added by a delegated batch.

use super::super::{Ability, CardDef, Effect, Keyword};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "36a1cdca-d48c-4936-ad6a-4610aeb991ce",
        "Stone Kavu",
        "{4}{G}",
        3,
        3,
        &[],
        &[
            Ability::Activated {
                tap: false,
                mana: "{R}",
                effect: &[Effect::PumpSelf { power: 1, toughness: 0 }],
            },
            Ability::Activated {
                tap: false,
                mana: "{W}",
                effect: &[Effect::PumpSelf { power: 0, toughness: 1 }],
            },
        ],
    ),
    CardDef::creature(
        "a232d196-490d-4712-b2a2-466751b28d11",
        "Unyielding Krumar",
        "{3}{B}",
        3,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{1}{W}",
            effect: &[Effect::GrantKeywordSelf(Keyword::FirstStrike)],
        }],
    ),
];
