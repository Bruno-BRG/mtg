//! Creatures with two supported triggered abilities.

use super::super::{Ability, CardDef, Effect, Keyword, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "875df3ef-fab4-455f-bfdb-8f6361b27bf6",
        "Filigree Familiar",
        "{3}",
        2,
        2,
        &[],
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(2)],
            },
            Ability::Triggered {
                when: Trigger::Dies,
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
    CardDef::creature(
        "40a37274-af28-4019-86fc-197e764e9e3e",
        "Operations Officer",
        "{3}{W}",
        2,
        2,
        &[Keyword::Lifelink],
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Draw(1)],
            },
            Ability::Triggered {
                when: Trigger::Attacks,
                effect: &[Effect::AddCounterSelf(1)],
            },
        ],
    ),
    CardDef::creature(
        "304c635c-de4d-46ee-8ab0-e5c4d55b61b3",
        "Pelakka Wurm",
        "{4}{G}{G}{G}",
        7,
        7,
        &[Keyword::Trample],
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(7)],
            },
            Ability::Triggered {
                when: Trigger::Dies,
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
];
