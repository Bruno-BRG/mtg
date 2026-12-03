//! Activated Treasure-making abilities.

use super::super::{Ability, CardDef, Effect};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "1a3d70d2-0604-41b3-8dd1-bfeb05832271",
        "Glittermonger",
        "{3}{G}",
        1,
        4,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "709ffd07-706c-471f-b74d-4637afa11686",
        "Stark Industries Executive",
        "{R}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
];
