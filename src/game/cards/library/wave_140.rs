//! Clue and Food token makers: investigate triggers and spells.

use super::super::{Ability, CardDef, Effect, Keyword, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "f082111b-9b1c-4a25-8c5d-d6ef77533a9b",
        "Cold Case Cracker",
        "{3}{U}",
        3,
        3,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::CreateClue(1)],
        }],
    ),
    CardDef::creature(
        "023e7ad4-6af0-4f29-a716-27a313974227",
        "Forecasting Fortune Teller",
        "{1}{U}",
        1,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateClue(1)],
        }],
    ),
    CardDef::creature(
        "207788a7-c6aa-4aad-b2d1-f1b20355ae7b",
        "Fierce Witchstalker",
        "{2}{G}{G}",
        4,
        4,
        &[Keyword::Trample],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateFood(1)],
        }],
    ),
    CardDef::creature(
        "3714713f-deb4-4b1c-8764-35287293ca18",
        "Drownyard Explorers",
        "{3}{U}",
        2,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateClue(1)],
        }],
    ),
    CardDef::creature(
        "0ad38866-fc5f-4f62-89c1-afc0f50765aa",
        "Novice Inspector",
        "{W}",
        1,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateClue(1)],
        }],
    ),
    CardDef::creature(
        "d902f154-6fe8-4b97-aa67-4d4696abf887",
        "Mintstrosity",
        "{1}{B}",
        3,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::CreateFood(1)],
        }],
    ),
    CardDef::creature(
        "08a5007f-06a0-40fa-a252-c38baa6b5c6f",
        "Thraben Inspector",
        "{W}",
        1,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateClue(1)],
        }],
    ),
    CardDef::creature(
        "5d705a2b-9370-4f73-829c-823918f55c19",
        "Byway Courier",
        "{2}{G}",
        3,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::CreateClue(1)],
        }],
    ),
];
