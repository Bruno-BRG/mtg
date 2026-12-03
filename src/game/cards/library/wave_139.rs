//! Creatures that trigger whenever you gain life.

use super::super::{Ability, CardDef, Effect, Keyword, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "5544247d-1f8f-443f-a4c4-d8461db28a79",
        "Cliffhaven Vampire",
        "{2}{W}{B}",
        2,
        4,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::EachOpponentLoses(1)],
        }],
    ),
    CardDef::creature(
        "c0a4450c-8dfd-4d05-adb9-e84ec6066c7d",
        "Drogskol Reaver",
        "{5}{W}{U}",
        3,
        5,
        &[Keyword::Flying, Keyword::Lifelink, Keyword::DoubleStrike],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::Draw(1)],
        }],
    ),
    CardDef::creature(
        "5f70dafc-c638-4ec0-ab5b-62998f752720",
        "Marauding Blight-Priest",
        "{2}{B}",
        3,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::EachOpponentLoses(1)],
        }],
    ),
    CardDef::creature(
        "222c1a68-e34c-4103-b1be-17d4ceaef6ce",
        "Ajani's Pridemate",
        "{1}{W}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::creature(
        "b1c6df1d-7709-41e4-a79f-0dc722600191",
        "Bloodbond Vampire",
        "{2}{B}{B}",
        3,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::creature(
        "3e35e9ba-a10e-4926-a7a6-3a65efc2a730",
        "Blood Researcher",
        "{1}{B}{G}",
        2,
        2,
        &[Keyword::Menace],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::creature(
        "156fce8f-1a7e-49eb-a9dd-6402373ab63e",
        "Bloodthirsty Aerialist",
        "{1}{B}{B}",
        2,
        3,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::creature(
        "d882beb9-6766-4818-afbb-f6fd7a2d5b70",
        "Pest Mascot",
        "{1}{B}{G}",
        2,
        3,
        &[Keyword::Trample],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::creature(
        "b22b4703-7fb4-40f5-b554-edb7977ba3e2",
        "Epicure of Blood",
        "{4}{B}",
        4,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::EachOpponentLoses(1)],
        }],
    ),
    CardDef::creature(
        "92663b89-488b-4b8e-82b7-a998ec99256d",
        "Celestial Unicorn",
        "{2}{W}",
        3,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::creature(
        "7595b015-a73c-4170-a89a-052aa560e5a0",
        "Scion of the Swarm",
        "{3}{B}{B}",
        3,
        3,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
];
