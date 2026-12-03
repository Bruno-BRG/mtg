//! Token-making instants and sorceries.

use super::super::{Ability, CardDef, Effect, Keyword, Kind};

pub static CARDS: &[CardDef] = &[
    CardDef::spell(
        "be522ae8-9cf4-4c63-9a1c-0010d482c00a",
        "Flurry of Horns",
        "{4}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 2,
                toughness: 3,
                count: 2,
                keywords: &[Keyword::Haste],
            }],
        }],
    ),
    CardDef::spell(
        "640a08b7-dd30-446e-a8a7-2e084bbb9586",
        "Mass Production",
        "{5}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 4,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "fd7d7c93-5622-45ca-9359-110685d9162c",
        "Allied Reinforcements",
        "{3}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 2,
                toughness: 2,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "cf31f32f-bbca-4e70-93ca-f74c20202939",
        "Call to the Feast",
        "{2}{W}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 3,
                keywords: &[Keyword::Lifelink],
            }],
        }],
    ),
    CardDef::spell(
        "6967363f-1e05-4484-8790-47f7be68455c",
        "Sprout",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "88f43c2c-fee4-4df2-b326-a1d9840f64b0",
        "Talrand's Invocation",
        "{2}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 2,
                toughness: 2,
                count: 2,
                keywords: &[Keyword::Flying],
            }],
        }],
    ),
    CardDef::spell(
        "0c7ed7e0-0e80-44d3-a7af-b4c321239df8",
        "Captain's Call",
        "{3}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 3,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "cd492072-9a8c-4d55-ac71-3c8efaa3fc87",
        "Knight Watch",
        "{4}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 2,
                toughness: 2,
                count: 2,
                keywords: &[Keyword::Vigilance],
            }],
        }],
    ),
    CardDef::spell(
        "81d3e5c5-6531-48e7-9dd6-2db519dd61b1",
        "Raise the Alarm",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "e1d2c774-aab9-4747-af91-da792ed7cfe1",
        "Revel of the Fallen God",
        "{3}{R}{R}{G}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 2,
                toughness: 2,
                count: 4,
                keywords: &[Keyword::Haste],
            }],
        }],
    ),
    CardDef::spell(
        "f06c0007-299e-4d71-99c3-f905d942759d",
        "Queen's Commission",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[Keyword::Lifelink],
            }],
        }],
    ),
    CardDef::spell(
        "e707c745-0bb1-4a85-83c1-be97131bf488",
        "Take Up Arms",
        "{4}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 3,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "9aba0c60-78e2-4e1c-a6ad-6f1c001ad7ee",
        "Servo Exhibition",
        "{1}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "5ffd9de5-c0b9-4d41-ab11-c77ce6f67c60",
        "Call the Cavalry",
        "{3}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 2,
                toughness: 2,
                count: 2,
                keywords: &[Keyword::Vigilance],
            }],
        }],
    ),
    CardDef::spell(
        "f5a9ab6c-d4e6-461b-b760-037b7c2b7f42",
        "Spore Swarm",
        "{3}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 3,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "34d6a2d0-d855-4b87-9f4c-58dda0b81c82",
        "Goblin Rally",
        "{3}{R}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 4,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "699295ea-edf4-46f4-972e-82359c80bb2e",
        "Krenko's Command",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "2047592c-739c-41dd-b3e8-31ae1c7688ab",
        "Mascot Exhibition",
        "{7}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 2,
                toughness: 1,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "e4138531-ef42-4c56-864e-d3525a4f2082",
        "Hordeling Outburst",
        "{1}{R}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 3,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "4399dcc7-7684-4345-9f74-318c3ec9af82",
        "Midnight Haunting",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[Keyword::Flying],
            }],
        }],
    ),
    CardDef::spell(
        "e27e2eb4-d48b-43c3-bd19-e1748f310c54",
        "Join the Ranks",
        "{3}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "7e1df99a-c139-44c9-8881-077dbfd7332f",
        "Release the Dogs",
        "{3}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 4,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "e4399e19-d05d-4bb3-9aff-c4133ddd2850",
        "Hive Stirrings",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "d7f925e4-1306-41f6-8717-ecc1cccbdaa3",
        "Imaginary Friends",
        "{1}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 0,
                toughness: 0,
                count: 3,
                keywords: &[Keyword::Flying],
            }],
        }],
    ),
    CardDef::spell(
        "f9abe517-f601-4784-8d62-2350bd755146",
        "Dragon Fodder",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "2ccfa5c1-69f9-4351-aba3-883fe92c9b98",
        "Sworn Companions",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[Keyword::Lifelink],
            }],
        }],
    ),
    CardDef::spell(
        "e634baa3-2cdd-412a-9407-c347fe46f9b8",
        "Forbidden Friendship",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "04f54188-2cfc-4964-add7-b452f32d57ef",
        "Master's Call",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "88cacc67-5b0e-4cd5-a552-f64934578930",
        "Call of the Conclave",
        "{G}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 3,
                toughness: 3,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "74d0bb76-075c-49d7-9afb-e5bcf5b654f7",
        "Ral's Reinforcements",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "ee7207f8-5daa-42af-aeea-7a489047110b",
        "Hop to It",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 3,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "ba3b5e35-5448-4115-a9c5-6ac14013c904",
        "Advent of the Wurm",
        "{1}{G}{G}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 5,
                toughness: 5,
                count: 1,
                keywords: &[Keyword::Trample],
            }],
        }],
    ),
    CardDef::spell(
        "14003109-ec2c-40ad-b005-67218ec75cbd",
        "Bestial Menace",
        "{3}{G}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
];
