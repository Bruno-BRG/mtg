//! Creatures with one supported trigger: extra token counts and life loss.

use super::super::{Ability, CardDef, Effect, Keyword, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "2fe63448-1198-4a7c-948b-514fe4934add",
        "Foul Imp",
        "{B}{B}",
        2,
        2,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::LoseLife(2)],
        }],
    ),
    CardDef::creature(
        "3f01c66d-042a-497c-bc86-cad414fa4d60",
        "Moroii",
        "{2}{U}{B}",
        4,
        4,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::Upkeep,
            effect: &[Effect::LoseLife(1)],
        }],
    ),
    CardDef::creature(
        "f435329e-6de7-4b05-ba70-cb63d121116e",
        "Toxic Abomination",
        "{1}{B}",
        3,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::LoseLife(2)],
        }],
    ),
    CardDef::creature(
        "98be3783-23e8-4143-8685-6d887f164294",
        "Goblin Gang Leader",
        "{2}{R}{R}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
    CardDef::creature(
        "c2045ddd-fa05-4769-aa7a-17b9ab8d6fc0",
        "Necrogen Scudder",
        "{2}{B}",
        3,
        3,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::LoseLife(3)],
        }],
    ),
    CardDef::creature(
        "870e5f5c-502e-42d8-92cb-827ea09a83f4",
        "M'Ress, Crew Coordinator",
        "{4}{W}",
        4,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
    CardDef::creature(
        "e02aa086-13b2-42cf-acf4-086ba406e886",
        "Wriggling Grub",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
    CardDef::creature(
        "6e5235e5-deb7-49eb-82a8-858d3ee7c91b",
        "Vampiric Spirit",
        "{2}{B}{B}",
        4,
        3,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::LoseLife(4)],
        }],
    ),
    CardDef::creature(
        "2d19a474-b008-4088-8a31-333c0b2d9d65",
        "Beetleback Chief",
        "{2}{R}{R}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
];
