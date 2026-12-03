//! Activated token-making abilities.

use super::super::{Ability, CardDef, Effect, Keyword};

pub static CARDS: &[CardDef] = &[
    CardDef::artifact(
        "ba455e40-274a-4de7-bf9d-9b55b1896eda",
        "Nuisance Engine",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::CreateToken {
                power: 0,
                toughness: 1,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
    CardDef::artifact(
        "f4acd88d-fc44-4ff8-81d7-5a8350fd6731",
        "Whirlermaker",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{4}",
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 1,
                keywords: &[Keyword::Flying],
            }],
        }],
    ),
];
