//! Creatures with one mass life-loss or each-player draw trigger.

use super::super::{Ability, CardDef, Effect, Keyword, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "82b142be-4586-487a-8dd8-a55eff776458",
        "Friendly Teddy",
        "{2}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::EachPlayerDraws(1)],
        }],
    ),
    CardDef::creature(
        "2a54115f-150a-4ae2-a5c7-20e2ba884dd1",
        "Caustic Hound",
        "{5}{B}",
        4,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::EachPlayerLoses(4)],
        }],
    ),
    CardDef::creature(
        "4c006ad5-db2b-42c6-8018-660e08f18f50",
        "Tattered Mummy",
        "{1}{B}",
        1,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::EachOpponentLoses(2)],
        }],
    ),
    CardDef::creature(
        "d17aaa92-10ca-4f70-b45e-5a51e9192efb",
        "Infectious Horror",
        "{3}{B}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Attacks,
            effect: &[Effect::EachOpponentLoses(2)],
        }],
    ),
    CardDef::creature(
        "62bd3c73-fff4-40e8-b9db-80a010a4dd37",
        "Deathcurse Ogre",
        "{5}{B}",
        3,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::EachPlayerLoses(3)],
        }],
    ),
    CardDef::creature(
        "29ea5874-becd-4c6b-9638-5c075b52079e",
        "Vicious Conquistador",
        "{B}",
        1,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Attacks,
            effect: &[Effect::EachOpponentLoses(1)],
        }],
    ),
    CardDef::creature(
        "efedf97b-8901-4558-8bd0-3f488097f686",
        "Runed Servitor",
        "{2}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::EachPlayerDraws(1)],
        }],
    ),
    CardDef::creature(
        "2e6c52da-efc8-4279-b6b5-01e490bcb035",
        "Soaring Show-Off",
        "{2}{U}",
        2,
        2,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::EachPlayerDraws(1)],
        }],
    ),
    CardDef::creature(
        "98bc4a4e-8fca-45a3-a542-38936f841532",
        "Howling Banshee",
        "{2}{B}{B}",
        3,
        3,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::EachPlayerLoses(3)],
        }],
    ),
    CardDef::creature(
        "c081f3e2-e4e6-4ef5-9969-64aca9c11413",
        "Blood-Toll Harpy",
        "{2}{B}",
        2,
        1,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::EachPlayerLoses(1)],
        }],
    ),
    CardDef::creature(
        "cd2ee72e-68d3-46b9-abc6-08532ce412b2",
        "Maggot Carrier",
        "{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::EachPlayerLoses(1)],
        }],
    ),
    CardDef::creature(
        "7335da62-3b59-4c73-a19e-b1733393ed88",
        "Rabid Bloodsucker",
        "{4}{B}",
        3,
        2,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::EachPlayerLoses(2)],
        }],
    ),
    CardDef::creature(
        "dce1b1d3-9602-42bf-b341-d96976ff1e60",
        "Soulcage Fiend",
        "{1}{B}{B}",
        3,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::EachPlayerLoses(3)],
        }],
    ),
    CardDef::creature(
        "7bc1441e-7d75-4a74-8733-19077dfa69b2",
        "Pulse Tracker",
        "{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::Attacks,
            effect: &[Effect::EachOpponentLoses(1)],
        }],
    ),
];
