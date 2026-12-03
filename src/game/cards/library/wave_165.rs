//! Generated wave 165: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, MillScope, Trigger};

pub static CARDS: &[CardDef] = &[
    // When this creature enters, mill four cards.
    CardDef::creature(
        "ce4d00f2-30e6-41d5-b997-c66350fe783c",
        "Armored Skaab",
        "{2}{U}",
        1,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 4,
                scope: MillScope::Controller,
            }],
        }],
    ),
    // When this creature enters, target player mills a card.
    CardDef::creature(
        "d5b4e77f-012f-47f4-8b44-930148250b1d",
        "Merrow Witsniper",
        "{U}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 1,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    // When this creature dies, mill four cards.
    CardDef::creature(
        "a7c8c73c-ee2e-4aa9-aa6c-42cf9d58d9cc",
        "Burrowing Razormaw",
        "{2}{G}",
        4,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Mill {
                count: 4,
                scope: MillScope::Controller,
            }],
        }],
    ),
    // Landfall — Whenever a land you control enters, each opponent mills three cards.
    CardDef::creature(
        "738ce273-c938-42d2-83b2-c4f5f4000b0b",
        "Ruin Crab",
        "{U}",
        0,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::Mill {
                count: 3,
                scope: MillScope::EachOpponent,
            }],
        }],
    ),
    // Haste / Discard a card, Sacrifice this creature: Draw a card.
    CardDef::creature(
        "2e918a9c-4d06-489e-9a7c-a56f7ded7c0e",
        "Masked Meower",
        "{R}",
        1,
        1,
        &[Keyword::Haste],
        &[Ability::DiscardSacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Draw(1)],
        }],
    ),
    // Menace / Discard a card, Sacrifice this creature: Draw a card.
    CardDef::creature(
        "94fbaaaf-9687-43b3-b127-a94c60f38f68",
        "Insolent Neonate",
        "{R}",
        1,
        1,
        &[Keyword::Menace],
        &[Ability::DiscardSacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Draw(1)],
        }],
    ),
    // When this creature enters, target player mills four cards.
    CardDef::creature(
        "93be7aa6-1897-4657-b3a6-991b05f7ea5e",
        "Homarid Explorer",
        "{3}{U}",
        3,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 4,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
];
