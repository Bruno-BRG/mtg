//! Spells with named-damage, drain, and pump-plus-keyword effects.

use super::super::{Ability, CardDef, Effect, Keyword, Kind, TargetKind};

pub static CARDS: &[CardDef] = &[
    CardDef::spell(
        "41f2874a-2417-41cb-9cec-551eea78473c",
        "Breath of Fire",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "a47c9cb7-1b7d-4e89-8d4a-79dc515ac858",
        "Repulsor Rays",
        "{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "83684009-f91d-4503-bdbb-181c53f394de",
        "Grotesque Mutation",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Lifelink,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "3edd0515-dcc4-4cb5-8b54-9c00173d8a6d",
        "Rig for War",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Reach,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "c0efc963-5848-44eb-a654-c08b5bd4501d",
        "Pharika's Cure",
        "{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 2,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "87f04d27-f38a-4be2-8eb6-7dd0d3a1ac6d",
        "Tread Upon",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "37ec6c4b-2de0-4759-a25d-007706cb18cc",
        "Daring Leap",
        "{1}{W}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "83053171-6ee4-43ca-98a7-0421398a980e",
        "Agonizing Syphon",
        "{3}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    CardDef::spell(
        "2798fdff-0b39-41b6-b0ec-c4f449ca3314",
        "Unnatural Predation",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "d7693c10-5ebb-4896-bb60-63d03577dd60",
        "Essence Extraction",
        "{1}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 3,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    CardDef::spell(
        "19500ffb-bfad-46d6-8a6e-d134405959c0",
        "Vampiric Feast",
        "{5}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 4,
                    target: TargetKind::Any,
                },
                Effect::GainLife(4),
            ],
        }],
    ),
    CardDef::spell(
        "6f5d699f-5c15-4a38-8e83-c84f762d9fe9",
        "Colossal Might",
        "{R}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 4,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "c4144e98-957e-43ac-b107-8ccf450748df",
        "Command the Storm",
        "{4}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 5,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "e34fa15b-4559-4a8f-aa29-5c43eb4eeef9",
        "Douse in Gloom",
        "{2}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 2,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "af6b3bf7-bd09-4f0d-a670-2efc1c6d416f",
        "Hornet Sting",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "f198c7e3-8a85-48f3-a7c2-93320fd4fb81",
        "Engulfing Eruption",
        "{2}{R}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 5,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "a5d7bb33-fdf7-479a-93df-b2d0acddf033",
        "Gin'tak Charge",
        "{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "00ac1759-d4cc-41d5-a9b7-a89b80d2190c",
        "Give In to Violence",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Lifelink,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "d1bacc47-6e3f-4985-8711-72ed0a1ba7cf",
        "Concentrated Fire",
        "{3}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 5,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "98945e26-61e5-457d-ba8c-def924a7b1d1",
        "Confidence from Strength",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 4,
                    toughness: 4,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "e4f76e51-a726-4a5f-ae2b-2e826e89f5f7",
        "Fervent Strike",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Haste,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "a232093a-f136-428d-9a6d-c03b1a20126a",
        "Vicious Hunger",
        "{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 2,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "7673784e-db4b-43a1-8d55-1bb9fc1e284f",
        "Lightning Bolt",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "79928b26-fcac-4c3f-9edd-292769c2e56e",
        "Cleansing Screech",
        "{4}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "1fd2c9ab-b3dd-4f68-b91f-0f075a045757",
        "Adamant Will",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Indestructible,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "0534cff6-299c-4155-b318-eb7581989e8a",
        "Interjection",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "58df0c6d-3fd2-4d87-81e2-6640e6e75985",
        "Essence Drain",
        "{4}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    CardDef::spell(
        "3a5cd50b-4825-4d85-b0f9-e2a51d2a7df1",
        "Massive Might",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "803a6ac7-9327-4c2f-b023-93f5f65f83b8",
        "Awaken the Bear",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "e34c4946-6c21-4ae1-9595-35933d38da52",
        "Staggering Size",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "9498a97a-0e32-4eb8-9cb4-0698ff3a7ded",
        "Silk Net",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Reach,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "b6a5adee-3482-4c5b-9260-58efa8fec5ba",
        "Bestow Greatness",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 4,
                    toughness: 4,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "b4c55b3a-0cca-4b4f-9915-61847b8f1455",
        "Mighty Leap",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "a16f203a-785e-4c78-9410-fb9f8a0ffa01",
        "Smaug's Fury",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Reach,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "3a3e2b45-b086-4ffd-aa1a-1d03046e0d61",
        "Explosive Impact",
        "{5}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 5,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "a59b4e5b-e9e0-4507-b9e7-8fba7e3a54f9",
        "Precision Bolt",
        "{2}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "ea45e972-6e4a-4854-9be3-6ffb24e7d7a5",
        "Lash of Thorns",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Deathtouch,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "b79c17d2-dcf1-4464-ae58-5ea5117ae531",
        "Fit of Rage",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "b17950ae-43aa-4d03-a41e-726ca96eb1ba",
        "Whirling Strike",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "1e53cd8b-18f8-4950-84d4-7aafa26c7ae4",
        "Rush of Vitality",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Lifelink,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Indestructible,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "a02fbfbf-3113-498a-bd98-127f44750cc3",
        "Bathe in Dragonfire",
        "{2}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "bac3409e-7c24-43b0-9956-5f0cdeae6468",
        "Unlikely Aid",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Indestructible,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "de8f4d5b-ea3c-4d01-b163-2fcfb1bcca8e",
        "Uncaged Fury",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::DoubleStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "28f75827-a144-4fe2-a713-4439ae7567eb",
        "Snare the Skies",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Reach,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "c656ad1b-e85b-4b0c-b538-506afe4a9da5",
        "Rise to the Challenge",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "4101e3fe-b0e7-4f0f-b9ac-9b61a4d628b3",
        "Lightning Helix",
        "{R}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    CardDef::spell(
        "ef7ac731-b31e-4404-a3d5-fb865822958a",
        "Void Helix",
        "{4}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 5,
                    target: TargetKind::Any,
                },
                Effect::GainLife(5),
            ],
        }],
    ),
    CardDef::spell(
        "1d7b747e-446a-4c25-9834-0be8476dc22d",
        "Uncanny Speed",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Haste,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "20b52d17-7efb-4c6e-9e6a-4763d1ef1daa",
        "Crash the Ramparts",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "92dc3c46-be1f-48c6-8f30-c0d7ac07ba20",
        "Open Fire",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "15affc1b-2ebb-4934-87a2-10e89eafe894",
        "Flame Slash",
        "{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "efc6eea1-9872-47e5-a3bc-3c8c1b9705be",
        "Zuko's Offense",
        "{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "cb13420d-d295-4000-9c38-fa5d10e06ece",
        "Ragefire",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "65ec8b61-e602-41f2-ac1a-64e150b2ce18",
        "Slaughter Cry",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "3f8933af-afab-4c81-94a6-eee8da146231",
        "Scorching Spear",
        "{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "3d0da994-d3e7-41b9-ae8f-6f1a3b779f23",
        "Larger Than Life",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 4,
                    toughness: 4,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "9db3f454-4aeb-4e48-b961-bea760ea8ddf",
        "Volcanic Hammer",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "0bc29ce4-1741-477b-8c25-040e30e5dd24",
        "Moment of Heroism",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Lifelink,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "71bdd944-e86c-4e5e-b75c-9bbf4fb27ccd",
        "Unyaro Bee Sting",
        "{3}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "abdc38f3-194a-4f43-8ada-9cfc17094d20",
        "Thunder Strike",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "4ba682a6-1045-4ed6-ae95-bd5af8bd7224",
        "Explosive Shot",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "b23900fb-efe9-43ab-9f67-4545dd01fb9c",
        "Shock",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "44c5f884-d071-40c2-bb2c-925dc2197ea3",
        "Searing Spear",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "3e38127d-63af-4d26-9ff5-358c8a61f39c",
        "Fiery Finish",
        "{4}{R}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 7,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "61afd3c5-7103-4247-8bb9-747532ae4265",
        "Searing Wind",
        "{8}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 10,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "989f8049-c4d2-4729-b35f-7bd7d8cbcb06",
        "Warleader's Helix",
        "{2}{R}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 4,
                    target: TargetKind::Any,
                },
                Effect::GainLife(4),
            ],
        }],
    ),
    CardDef::spell(
        "a02c466f-1a85-49a1-9151-aae2b58f699e",
        "Brute Strength",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "4941fa74-c7b9-4468-8080-de8057d3d27b",
        "Fanatical Strength",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "5ac5e741-3eee-4580-a931-7cad50c77934",
        "Last Kiss",
        "{2}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 2,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "2a28abc1-3e75-4db4-baa1-b47abdb7453b",
        "Skillful Lunge",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "3cd2e7ab-b63e-48e8-a32a-6ff8673241d9",
        "Precise Strike",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "29492df8-3077-4ded-a6e2-51d3bd4669b4",
        "Bombard",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "75743f66-fd2d-47e7-b56f-1c95311d09c2",
        "Mortal's Ardor",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Lifelink,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "c6440439-7178-4a97-9e18-7fdef4b02678",
        "Flame Lash",
        "{3}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "650a5856-b8a4-445a-93d2-f3869a03031f",
        "Cinder Storm",
        "{6}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 7,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "ec8ab637-3d7d-4712-9f83-8920f808f715",
        "Blitzball Shot",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "6a1ea0b4-d8a5-4420-8534-9a626cf0a171",
        "Coat with Venom",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Deathtouch,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "c63e9c49-3fa4-41ad-9eed-19801df103c6",
        "Aerial Maneuver",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "a1203053-0829-4f46-a361-62cb9cd17280",
        "Flowstone Strike",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: -1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Haste,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "16b4527e-e449-45d0-a551-634e2ceb21c4",
        "Sangrite Surge",
        "{4}{R}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::DoubleStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "f0b97681-4483-462b-ae9e-47ccb7900f3c",
        "Zealous Strike",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "0243dde4-29c9-4e47-9129-8e01296851cc",
        "Shape the Sands",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 0,
                    toughness: 5,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Reach,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "60bee89d-d916-4095-830f-6270f8c4f0d8",
        "Electrify",
        "{3}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "f93d8357-83bd-4157-a389-68e4aa4985c8",
        "Scorching Shot",
        "{R}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 5,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "7e8488b6-3785-4346-a81b-c28d355f9d25",
        "Screaming Fury",
        "{2}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 5,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Haste,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "7a61b274-0499-4cb6-a2e4-f5e18ad7fd2d",
        "Unfriendly Fire",
        "{4}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "af158462-91e3-4ad7-b435-95d4eb32fe0a",
        "Kindled Fury",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "d0def54b-9f0a-4ab1-9df9-25506a06350c",
        "Rush of Adrenaline",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "131a96b4-393d-4e8e-9b6a-f15f3804febb",
        "Mortal's Resolve",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Indestructible,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "2abba7f1-5d07-4137-88a2-5967396a3e42",
        "Fanatical Fever",
        "{2}{G}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "88b13bc0-da54-4c3b-917c-7c8345a329f5",
        "Lightning Strike",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "17bd629a-e69e-4739-99c7-7d8bfd797b24",
        "Predator's Strike",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "6d745f35-944a-4157-a351-baa06f67b725",
        "Seize the Initiative",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "97388288-9254-4fa8-bcae-c2e2a55ef92b",
        "Direct Hit",
        "{2}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 5,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "5de6a1e4-5c66-43e6-9f2a-2635bdab03f6",
        "Sure Strike",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "bc69887e-0b7b-4ffe-8f56-0b8486f23f99",
        "Gift of Strength",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Reach,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "c0dacbb2-21e1-4220-bf43-75a0729cdc60",
        "Sorin's Thirst",
        "{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 2,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
];
