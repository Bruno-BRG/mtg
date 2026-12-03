//! Spells that make a player discard.

use super::super::{Ability, CardDef, DiscardScope, Effect, Kind};

pub static CARDS: &[CardDef] = &[
    CardDef::spell(
        "64b0d9e7-4a0f-4f07-99ae-31c3c9f0037a",
        "Delirium Skeins",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Discard {
                count: 3,
                scope: DiscardScope::EachPlayer,
            }],
        }],
    ),
    CardDef::spell(
        "915c3d41-8de6-4289-b1dd-b8fac248df08",
        "Unnerve",
        "{3}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Discard {
                count: 2,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::spell(
        "833a8604-92d5-443b-9bc0-bd91c973ef07",
        "Mind Rot",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Discard {
                count: 2,
                scope: DiscardScope::TargetPlayer,
            }],
        }],
    ),
    CardDef::spell(
        "bdb63768-2d8a-4a74-a312-b981dd462cdc",
        "Deception",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Discard {
                count: 2,
                scope: DiscardScope::TargetOpponent,
            }],
        }],
    ),
    CardDef::spell(
        "42acaa44-15d5-4760-9aa8-b44eda9ed98a",
        "Three Tragedies",
        "{3}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Discard {
                count: 3,
                scope: DiscardScope::TargetPlayer,
            }],
        }],
    ),
    CardDef::spell(
        "3cc87c53-0612-42a7-9c32-f7d1adf246af",
        "Waking Nightmare",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Discard {
                count: 2,
                scope: DiscardScope::TargetPlayer,
            }],
        }],
    ),
];
