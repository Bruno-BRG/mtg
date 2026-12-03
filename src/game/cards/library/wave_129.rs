//! Creatures with one Treasure-making trigger.

use super::super::{Ability, CardDef, Effect, Keyword, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "1098504a-977a-4733-a1ee-086461113a84",
        "Rapacious Dragon",
        "{4}{R}",
        3,
        3,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateTreasure {
                count: 2,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "45657345-b564-4e5f-a57a-01dc54df7e7c",
        "Brazen Freebooter",
        "{3}{R}",
        3,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "b723d9cd-05f5-4894-9f2b-52a434a3019c",
        "Hoard Robber",
        "{1}{B}",
        1,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::CombatDamage,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "1b49b009-e6f2-494a-9235-f5c25c2d70a9",
        "Gleaming Barrier",
        "{2}",
        0,
        4,
        &[Keyword::Defender],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "5bb2552f-8370-4931-83e1-93706d51413a",
        "Plundering Pirate",
        "{2}{R}",
        3,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "d2f60ad0-c887-4585-85f8-afcf72fb80d0",
        "Dori, Bearer of Friends",
        "{2}{R}",
        3,
        2,
        &[Keyword::Trample],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "9cd2e253-db7c-4c34-8cd5-8aca28752a60",
        "Dire Fleet Hoarder",
        "{1}{B}",
        2,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "5d778bde-f927-419e-8052-6230562bdedd",
        "Prosperous Pirates",
        "{4}{U}",
        3,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateTreasure {
                count: 2,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "55d35442-5ca0-4fd7-8ff1-b7347b3e6690",
        "Piggy Bank",
        "{1}{R}",
        3,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "8f8db60d-3adf-45e1-b4d0-3b5e24f5e01d",
        "Jewel-Eyed Cobra",
        "{2}{G}",
        3,
        1,
        &[Keyword::Deathtouch],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "b1628ece-a028-49d4-9065-ee997838c20a",
        "Flamekin Gildweaver",
        "{3}{R}",
        4,
        3,
        &[Keyword::Trample],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "212e9011-a9b7-4a60-bb47-ce5c3c147280",
        "Sailor of Means",
        "{2}{U}",
        1,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "a175b24c-c256-45a8-b24a-6b83e42d5efa",
        "Wily Goblin",
        "{R}{R}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "cda6bdeb-a0d6-46ca-ba8c-317ee0096416",
        "Redcap Thief",
        "{2}{R}",
        2,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
    CardDef::creature(
        "79f4fd9c-8ec1-4ccd-95aa-12f169032e1b",
        "Common Crook",
        "{1}{B}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::CreateTreasure {
                count: 1,
                tapped: false,
            }],
        }],
    ),
];
