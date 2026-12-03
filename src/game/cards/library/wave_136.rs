//! Creatures with one discard trigger.

use super::super::{Ability, CardDef, DiscardScope, Effect, Keyword, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "549089f4-1359-49c3-9560-6fe49d1598d0",
        "Liliana's Specter",
        "{1}{B}{B}",
        2,
        1,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "c7e4fa7f-a5d7-46cd-bc46-d3d231235460",
        "Cackling Fiend",
        "{2}{B}{B}",
        2,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "de1c8758-ce3d-49cf-8173-c0eb46f5e7bc",
        "Burglar Rat",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "f87e5072-525e-4b0b-a5c3-ee5e89a81e1d",
        "Ravenous Rats",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::TargetOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "b5ec75ba-bae2-4ccc-b18b-ad4639cfb548",
        "Noxious Toad",
        "{2}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "3835752e-11a6-406c-8bff-b7d4f2f31d85",
        "Sibsig Icebreakers",
        "{2}{B}",
        2,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachPlayer,
            }],
        }],
    ),
    CardDef::creature(
        "7b1264d2-c7c8-477f-84f6-c17b422aa45e",
        "Elvish Doomsayer",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "4ff6da82-d7dd-4b59-b7e6-30670cea7169",
        "Rank Rat",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "ccb42943-f599-4068-a364-a023e70c4ed2",
        "Abyssal Horror",
        "{4}{B}{B}",
        2,
        2,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 2,
                scope: DiscardScope::TargetPlayer,
            }],
        }],
    ),
    CardDef::creature(
        "8680d052-c07b-4d9b-bda9-b5f69f44f424",
        "Hecteyes",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "f157d08a-7cd7-4120-a8bb-1b50fa0ba99b",
        "Serum Raker",
        "{2}{U}{U}",
        3,
        2,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachPlayer,
            }],
        }],
    ),
    CardDef::creature(
        "ab285e6a-b937-4b34-ba20-662d36b9f3dc",
        "Screeching Buzzard",
        "{3}{B}",
        2,
        2,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "419ade82-9767-405a-a4a0-15f413f9efb0",
        "Elderfang Disciple",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "f110fa8e-3fbf-4a81-a743-e709f58e4414",
        "Deadbridge Shaman",
        "{2}{B}",
        3,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::TargetOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "e36fbff8-471e-4cf8-8946-e1e5cdf598af",
        "Nezumi Informant",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "405c096c-a94b-4817-8c7f-f0551f6513e3",
        "Miasmic Mummy",
        "{1}{B}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachPlayer,
            }],
        }],
    ),
    CardDef::creature(
        "6fcc3699-b475-4612-884d-81bd4f21e9c1",
        "Stony-Voiced Goblins",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "972891e6-6a23-40df-af22-adf8cd7ea582",
        "Cunning Lethemancer",
        "{2}{B}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Upkeep,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachPlayer,
            }],
        }],
    ),
    CardDef::creature(
        "17596a17-b062-41e9-a8c6-76fb67e36e48",
        "Dirty Rat",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::TargetOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "e96c986c-684c-4546-a9c9-b6b903bda101",
        "Virus Beetle",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "bd04c738-b4e3-481e-9a68-d257524bf40e",
        "Fugitive Listener",
        "{2}{B}",
        3,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "4692610e-d64c-438e-b5ad-0cf67fd57f1f",
        "Corrupt Court Official",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::TargetOpponent,
            }],
        }],
    ),
    CardDef::creature(
        "933f0504-c611-4557-b1e6-f5be72154805",
        "Rottenheart Ghoul",
        "{3}{B}",
        2,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::TargetPlayer,
            }],
        }],
    ),
];
