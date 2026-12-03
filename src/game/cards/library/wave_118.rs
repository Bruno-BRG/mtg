//! Activated mana, counter, sacrifice, and utility abilities.

use super::super::{Ability, CardDef, Effect, Keyword, TargetKind};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "4a0e12f5-7b15-4a8c-b045-35bcbf1fbb90",
        "Checkpoint Officer",
        "{1}{W}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{1}{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "ce43a2df-4305-4ab1-ae45-96cca597650e",
        "Dazzling Ramparts",
        "{4}{W}",
        0,
        7,
        &[Keyword::Defender],
        &[Ability::Activated {
            tap: true,
            mana: "{1}{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "d33cfe2d-150d-4ab7-990a-c8b0b6ff4d37",
        "Shivan Hellkite",
        "{5}{R}{R}",
        5,
        5,
        &[Keyword::Flying],
        &[Ability::Activated {
            tap: false,
            mana: "{1}{R}",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "e30c08c7-ff2b-40cb-93d0-18e48bf0cf4d",
        "Rathi Trapper",
        "{1}{B}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{B}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::artifact(
        "6dd61957-f3a2-4976-8f15-88258f71406a",
        "Voltaic Key",
        "{1}",
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[Effect::Untap {
                target: TargetKind::Artifact,
            }],
        }],
    ),
    CardDef::creature(
        "9f5c3f22-f228-4503-9d35-ee1b36a46ef0",
        "Auriok Transfixer",
        "{W}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Artifact,
            }],
        }],
    ),
    CardDef::creature(
        "63282976-e08d-4b8c-bbfc-f6739fdaeaf9",
        "Goblin Replica",
        "{3}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{3}{R}",
            effect: &[Effect::Destroy {
                target: TargetKind::Artifact,
            }],
        }],
    ),
    CardDef::creature(
        "c5685cff-b607-4a81-aa47-6676ab1a5782",
        "Brass Secretary",
        "{3}",
        2,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{2}",
            effect: &[Effect::Draw(1)],
        }],
    ),
    CardDef::creature(
        "6c899f9b-ebce-4424-9cd9-861a50a5f7d2",
        "Barbarian Lunatic",
        "{2}{R}",
        2,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{2}{R}",
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "60c3aa66-2436-40a3-a541-185f457bd55a",
        "Torch Fiend",
        "{1}{R}",
        2,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{R}",
            effect: &[Effect::Destroy {
                target: TargetKind::Artifact,
            }],
        }],
    ),
    CardDef::artifact(
        "c924502b-a49e-4bf6-9e1a-9aa83f279228",
        "Vial of Dragonfire",
        "{2}",
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "cf7f2954-65f6-4944-ae68-8992cb0268f4",
        "Reckless Reveler",
        "{1}{R}",
        2,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{R}",
            effect: &[Effect::Destroy {
                target: TargetKind::Artifact,
            }],
        }],
    ),
    CardDef::creature(
        "b8000d86-60e7-4edd-b685-14ade08b76f2",
        "Valakut Invoker",
        "{2}{R}",
        2,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{8}",
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "e5b98537-abf4-46cb-853f-9561811ab439",
        "Ixalli's Keeper",
        "{1}{G}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{7}{G}",
            effect: &[
                Effect::Pump {
                    power: 5,
                    toughness: 5,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::creature(
        "d3e0f159-029d-4177-8f20-c96eca0a421c",
        "Sledding Otter-Penguin",
        "{2}{W}",
        2,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{3}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::creature(
        "a30b4a78-afdd-4067-810e-1fa0ddf8fb0e",
        "Brindle Boar",
        "{2}{G}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::GainLife(4)],
        }],
    ),
    CardDef::creature(
        "26407330-d7a1-4915-b7c6-e08e166cf638",
        "Ostiary Thrull",
        "{3}{B}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "1038436d-aea5-4508-8b37-c2cfa32c2771",
        "Crowd Favorites",
        "{6}{W}",
        4,
        4,
        &[],
        &[
            Ability::Activated {
                tap: false,
                mana: "{3}{W}",
                effect: &[Effect::Tap {
                    target: TargetKind::Creature,
                }],
            },
            Ability::Activated {
                tap: false,
                mana: "{3}{W}",
                effect: &[Effect::PumpSelf { power: 0, toughness: 5 }],
            },
        ],
    ),
    CardDef::creature(
        "15148b4e-19e2-4e39-8e6f-1dc94ea03463",
        "Pyroclastic Elemental",
        "{3}{R}{R}",
        5,
        4,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{1}{R}{R}",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Player,
            }],
        }],
    ),
    CardDef::creature(
        "cd6ec61b-c039-4526-a359-a7947eeba5c3",
        "Stonehorn Chanter",
        "{5}{W}",
        4,
        4,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{5}{W}",
            effect: &[
                Effect::GrantKeywordSelf(Keyword::Vigilance),
                Effect::GrantKeywordSelf(Keyword::Lifelink),
            ],
        }],
    ),
    CardDef::artifact(
        "8a77391b-5727-4408-bb50-970f7a13a83c",
        "Tower of Calamities",
        "{4}",
        &[Ability::Activated {
            tap: true,
            mana: "{8}",
            effect: &[Effect::Damage {
                amount: 12,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "cf16600a-c2a5-49e4-89e2-260cfaf58b52",
        "Prodigal Pyromancer",
        "{2}{R}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::artifact(
        "088c801d-381f-403b-aeb7-fbbfafee99bf",
        "Pyrite Spellbomb",
        "{1}",
        &[
            Ability::SacrificeActivated {
                tap: false,
                mana: "{R}",
                effect: &[Effect::Damage {
                    amount: 2,
                    target: TargetKind::Any,
                }],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "{1}",
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
    CardDef::creature(
        "b92cce55-22ee-40a7-bb94-4889093f142c",
        "Elf Replica",
        "{3}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{1}{G}",
            effect: &[Effect::Destroy {
                target: TargetKind::Enchantment,
            }],
        }],
    ),
    CardDef::creature(
        "7ff50606-491c-4946-8d03-719b01cfad77",
        "Sower of Chaos",
        "{3}{R}",
        4,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{2}{R}",
            effect: &[Effect::CantBlock {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "15fdc16c-d61c-4703-a153-b099afb2120a",
        "Jungle Delver",
        "{G}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{3}{G}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::creature(
        "bd814ce3-9555-4e9d-a212-e40717f4e546",
        "Carnivorous Moss-Beast",
        "{4}{G}{G}",
        4,
        5,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{5}{G}{G}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::creature(
        "f426dc98-daae-4785-8384-d2b2dc2bbaad",
        "Amateur Auteur",
        "{1}{W}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Destroy {
                target: TargetKind::Enchantment,
            }],
        }],
    ),
    CardDef::artifact(
        "d4f8d1ec-a55c-409f-be42-ae1c0f8c66e1",
        "Jandor's Saddlebags",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::Untap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "cdb44ffc-db94-4098-a43b-f6ae9b7188dd",
        "Ronom Unicorn",
        "{1}{W}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Destroy {
                target: TargetKind::Enchantment,
            }],
        }],
    ),
    CardDef::creature(
        "c52d48ac-1685-4061-9907-31248ae38cc9",
        "Miner's Bane",
        "{4}{R}{R}",
        6,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{2}{R}",
            effect: &[
                Effect::PumpSelf { power: 1, toughness: 0 },
                Effect::GrantKeywordSelf(Keyword::Trample),
            ],
        }],
    ),
    CardDef::artifact(
        "7769159b-5a6a-45e5-b69b-8db2a6ef5418",
        "Vial of Poison",
        "{1}",
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{1}",
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::Deathtouch,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "8110eb0a-63dc-43df-b55a-9241f45b1cc6",
        "Scaldkin",
        "{3}{U}",
        2,
        2,
        &[Keyword::Flying],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{2}{R}",
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "8a4c04a4-e68b-4d3d-89c8-29cdaaac36b2",
        "Unholy Officiant",
        "{W}",
        1,
        2,
        &[Keyword::Vigilance],
        &[Ability::Activated {
            tap: false,
            mana: "{4}{W}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::creature(
        "afb997b6-d872-438f-bf8a-db976bc27a2d",
        "Dreadwing",
        "{B}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{1}{U}{R}",
            effect: &[
                Effect::PumpSelf { power: 3, toughness: 0 },
                Effect::GrantKeywordSelf(Keyword::Flying),
            ],
        }],
    ),
    CardDef::creature(
        "c3cdee9f-7ea9-4397-a230-ce610be5d3af",
        "Uktabi Faerie",
        "{1}{G}",
        1,
        1,
        &[Keyword::Flying],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{3}{G}",
            effect: &[Effect::Destroy {
                target: TargetKind::Artifact,
            }],
        }],
    ),
    CardDef::artifact(
        "ac039d9a-d248-497f-ac84-16ccc568f283",
        "Trip Noose",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "99829552-917a-4373-9772-4255dff542d6",
        "Razorfin Hunter",
        "{U}{R}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "edb2b284-f79c-41eb-a25f-4710d4a5228f",
        "Firehoof Cavalry",
        "{W}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{3}{R}",
            effect: &[
                Effect::PumpSelf { power: 2, toughness: 0 },
                Effect::GrantKeywordSelf(Keyword::Trample),
            ],
        }],
    ),
    CardDef::artifact(
        "a54e8ce9-edd7-4ae7-9521-6fb6727cf63b",
        "Aether Spellbomb",
        "{1}",
        &[
            Ability::SacrificeActivated {
                tap: false,
                mana: "{U}",
                effect: &[Effect::Bounce {
                    target: TargetKind::Creature,
                }],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "{1}",
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
    CardDef::creature(
        "b907664c-61d9-45c3-817b-75d99ee05b1f",
        "Sunmane Pegasus",
        "{3}{W}",
        2,
        3,
        &[Keyword::Flying],
        &[Ability::Activated {
            tap: false,
            mana: "{1}{W}",
            effect: &[
                Effect::GrantKeywordSelf(Keyword::Vigilance),
                Effect::GrantKeywordSelf(Keyword::Lifelink),
            ],
        }],
    ),
    CardDef::creature(
        "499cc16c-9ead-45b9-b56c-7512cd54cf7c",
        "Ant Queen",
        "{3}{G}{G}",
        5,
        5,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{1}{G}",
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
    CardDef::creature(
        "2616dac9-bbcf-453a-9205-8e433a1c62aa",
        "Viashino Fangtail",
        "{2}{R}{R}",
        3,
        3,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "b9dec431-a20e-4c1c-9855-904779756509",
        "Frostbridge Guard",
        "{1}{W}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{2}{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "173675c1-685c-4f4c-a6dc-b42a3ae69137",
        "Blinding Mage",
        "{1}{W}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "eafd2e27-01d0-4894-886e-2b8776904ab9",
        "Amphin Pathmage",
        "{3}{U}",
        3,
        2,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{2}{U}",
            effect: &[Effect::CantBeBlocked {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "e5fc15af-532d-4124-9dd4-2584c00c89da",
        "Goldmeadow Harrier",
        "{W}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "fa29a4ce-a8fa-499d-9994-f294c38b2ce5",
        "Bottle Gnomes",
        "{3}",
        1,
        3,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::GainLife(3)],
        }],
    ),
    CardDef::artifact(
        "5cfa31c9-5a11-4366-9063-056a659f3d0d",
        "Flamecast Wheel",
        "{1}",
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{5}",
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "50aef269-55f9-4d84-8bc5-29e794297f11",
        "Prodigal Sorcerer",
        "{2}{U}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "7e21938b-46b1-4b2f-8269-0cd0e998cddc",
        "Akroan Mastiff",
        "{3}{W}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::artifact(
        "888bc7ca-f9fa-4da4-b466-b9dc273d5319",
        "Scepter of Dominance",
        "{1}{W}{W}",
        &[Ability::Activated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Permanent,
            }],
        }],
    ),
    CardDef::creature(
        "787b6916-3fce-41dd-ab52-f17546fd04ed",
        "Chronomaton",
        "{1}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::creature(
        "b3ecb728-4b54-47d0-bbef-d39e5f7d172f",
        "Squall Drifter",
        "{1}{W}",
        1,
        1,
        &[Keyword::Flying],
        &[Ability::Activated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "5601725f-d733-4052-86eb-5d11baad8c34",
        "Relentless Hunter",
        "{1}{R}{G}",
        3,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{1}{R}{G}",
            effect: &[
                Effect::PumpSelf { power: 1, toughness: 1 },
                Effect::GrantKeywordSelf(Keyword::Trample),
            ],
        }],
    ),
    CardDef::creature(
        "bc2a2d39-92dd-4123-8a3f-5c756d22b6ee",
        "Fyndhorn Brownie",
        "{2}{G}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{2}{G}",
            effect: &[Effect::Untap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "995140fa-dc1f-4b75-9cea-079ea03c485f",
        "Jade Mage",
        "{1}{G}",
        2,
        1,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{2}{G}",
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
    CardDef::creature(
        "2d0fd73f-e161-4e42-b4f9-9246a9dba785",
        "Wormhole Serpent",
        "{4}{U}",
        3,
        5,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{3}{U}",
            effect: &[Effect::CantBeBlocked {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "53bb08f9-355d-443e-8f08-a20ef7322e78",
        "Frostling",
        "{R}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "b7153854-c548-48de-b9e2-72b7d9397563",
        "Vulshok Sorcerer",
        "{1}{R}{R}",
        1,
        1,
        &[Keyword::Haste],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "d1f20175-8bfa-417a-912b-d6d472f091ab",
        "Seeker of Skybreak",
        "{1}{G}",
        2,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Untap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "013ec9f5-8bf3-4067-a942-d535d011af82",
        "Priest of Iroas",
        "{R}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{3}{W}",
            effect: &[Effect::Destroy {
                target: TargetKind::Enchantment,
            }],
        }],
    ),
    CardDef::creature(
        "914f204c-7f3d-41f2-a771-0b6227d539eb",
        "Energizer",
        "{4}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::artifact(
        "40b7370d-8ab4-4506-b7dd-d02c1ba92032",
        "Aladdin's Ring",
        "{8}",
        &[Ability::Activated {
            tap: true,
            mana: "{8}",
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "76356bc9-2285-44a7-815e-a27ad4e07afc",
        "Unyaro Bees",
        "{G}{G}{G}",
        0,
        1,
        &[Keyword::Flying],
        &[
            Ability::Activated {
                tap: false,
                mana: "{G}",
                effect: &[Effect::PumpSelf { power: 1, toughness: 1 }],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "{3}{G}",
                effect: &[Effect::Damage {
                    amount: 2,
                    target: TargetKind::Any,
                }],
            },
        ],
    ),
    CardDef::creature(
        "9c50656d-c74a-4e90-9ef7-afa237682516",
        "Elvenking's Harper",
        "{1}{U}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{4}{U}",
            effect: &[Effect::CantBeBlocked {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "159d476e-2f20-4f9b-adfd-9c541dc3e199",
        "Ember Hauler",
        "{R}{R}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{1}",
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "d479ca28-bdc2-4b87-abf7-5aeb229a3f1e",
        "Mogg Fanatic",
        "{R}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "47ebab87-fd0c-43d0-bde1-e36065d764dd",
        "Elvish Scrapper",
        "{G}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{G}",
            effect: &[Effect::Destroy {
                target: TargetKind::Artifact,
            }],
        }],
    ),
    CardDef::creature(
        "00522c4b-4e64-4403-96b1-df41afbe255f",
        "Slinking Skirge",
        "{3}{B}",
        2,
        1,
        &[Keyword::Flying],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{2}",
            effect: &[Effect::Draw(1)],
        }],
    ),
    CardDef::creature(
        "e2a732ca-cd68-465f-8e44-783e1fe34e44",
        "Lambholt Harrier",
        "{1}{R}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{3}{R}",
            effect: &[Effect::CantBlock {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "8d6bb19c-3610-4609-b23c-21d4d80e4582",
        "Crackling Triton",
        "{2}{U}",
        2,
        3,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{2}{R}",
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "e5858c71-0877-480c-9c46-a3fe006bf9db",
        "Rootwater Hunter",
        "{2}{U}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "455c92ca-bb23-495d-be9e-2e0101b115ac",
        "Hungry Megasloth",
        "{2}{G}",
        3,
        3,
        &[Keyword::Reach],
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::artifact(
        "12d760d8-030e-47d0-a555-d88ee43d3d80",
        "Relic Barrier",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Tap {
                target: TargetKind::Artifact,
            }],
        }],
    ),
    CardDef::artifact(
        "f59521a1-07c4-47a6-8b2f-8a2d8338a58c",
        "Silent Dart",
        "{1}",
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{4}",
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "02fdc551-0b22-49f4-8765-143ad82f16a3",
        "Hall Monitor",
        "{R}",
        1,
        1,
        &[Keyword::Haste],
        &[Ability::Activated {
            tap: true,
            mana: "{1}{R}",
            effect: &[Effect::CantBlock {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "d2f6a604-1a00-41c4-afe1-e80371c7596a",
        "Thornwind Faeries",
        "{1}{U}{U}",
        1,
        1,
        &[Keyword::Flying],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "0389a652-4ca8-45ab-ab3f-624c8f2626f7",
        "Coralhelm Guide",
        "{1}{U}",
        2,
        1,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{4}{U}",
            effect: &[Effect::CantBeBlocked {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "b49261bb-66b5-4226-9001-02d045fbcbce",
        "Shield Mate",
        "{W}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Pump {
                power: 0,
                toughness: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "422308b7-a163-447f-aabd-42944b4d4376",
        "Passwall Adept",
        "{1}{U}",
        1,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{2}{U}",
            effect: &[Effect::CantBeBlocked {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "0f288ee5-4bf9-476a-a89f-b6b8fa7e87dc",
        "Parcel Myr",
        "{1}{U}",
        2,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{2}",
            effect: &[Effect::Draw(1)],
        }],
    ),
    CardDef::creature(
        "99489029-f1e0-4b6c-a300-95e940e01112",
        "Chainwhip Cyclops",
        "{4}{R}",
        4,
        4,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{3}{R}",
            effect: &[Effect::CantBlock {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "699842c1-6507-48ee-b98b-3774d1f07c76",
        "Cunning Sparkmage",
        "{2}{R}",
        0,
        1,
        &[Keyword::Haste],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::artifact(
        "608f431b-a05c-4610-94f7-928d87b2c056",
        "Explosive Apparatus",
        "{1}",
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::artifact(
        "2d016c5f-265b-4426-8dd8-87872f075f33",
        "Moonglove Extract",
        "{3}",
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "04c68dbd-e61b-49a7-aa17-da6b26c9fd29",
        "Nebelgast Beguiler",
        "{4}{W}",
        2,
        5,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "e9923532-bc4f-44de-b963-d6914321c49a",
        "Druid Lyrist",
        "{G}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{G}",
            effect: &[Effect::Destroy {
                target: TargetKind::Enchantment,
            }],
        }],
    ),
    CardDef::creature(
        "bfc681f5-9fff-48b6-98d9-e85c85e582a3",
        "Jamuraan Lion",
        "{2}{W}",
        3,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::CantBlock {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "099c65d5-9dd3-41d3-9102-3f6cb30c7b8e",
        "Sarpadian Simulacrum",
        "{R}",
        1,
        1,
        &[Keyword::Haste],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{3}{R}",
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "ca7f7cd5-4e91-474a-9f60-a66f3f462b1c",
        "Stinging Barrier",
        "{2}{U}{U}",
        0,
        4,
        &[Keyword::Defender],
        &[Ability::Activated {
            tap: true,
            mana: "{U}",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "c059e4b4-1542-4b5c-810a-9f0abac5792b",
        "Goldhound",
        "{R}",
        1,
        1,
        &[Keyword::FirstStrike, Keyword::Menace],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana { amount: 1, color: None }],
        }],
    ),
    CardDef::creature(
        "9a7878e5-fcb0-4de5-8dda-fcdb4b138ec1",
        "Flamekin Spitfire",
        "{1}{R}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{3}{R}",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "88067bc3-6ec9-4a96-8077-817c57e032d0",
        "Ruinous Gremlin",
        "{R}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{2}{R}",
            effect: &[Effect::Destroy {
                target: TargetKind::Artifact,
            }],
        }],
    ),
    CardDef::creature(
        "af8f86ba-4795-4d0f-aa99-f1ca109f0f5c",
        "Keening Apparition",
        "{1}{W}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Destroy {
                target: TargetKind::Enchantment,
            }],
        }],
    ),
    CardDef::creature(
        "757d58fc-cf26-4095-9616-a47e9501cc0d",
        "Gideon's Lawkeeper",
        "{W}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::artifact(
        "2b3ba275-0671-4328-a337-9de498ec2d99",
        "Disruptor Pistol",
        "{2}",
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{4}",
            effect: &[Effect::Damage {
                amount: 5,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "7cae202e-63f1-4d8b-bf85-2bf1a03c054c",
        "Anaba Shaman",
        "{3}{R}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{R}",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::artifact(
        "9a0e90b8-bc38-4e1c-92ca-ac562cc57e31",
        "Rod of Ruin",
        "{4}",
        &[Ability::Activated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "f657f2dc-adc8-4a66-b081-a71b3a127389",
        "Mothrider Patrol",
        "{W}",
        1,
        1,
        &[Keyword::Flying],
        &[Ability::Activated {
            tap: true,
            mana: "{3}{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "572a2dc4-3f8f-4412-8a40-9e61df33db76",
        "Oran-Rief Invoker",
        "{1}{G}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{8}",
            effect: &[
                Effect::PumpSelf { power: 5, toughness: 5 },
                Effect::GrantKeywordSelf(Keyword::Trample),
            ],
        }],
    ),
    CardDef::creature(
        "f1b26379-0007-450e-9b94-2932eef6ac2c",
        "Glintwing Invoker",
        "{4}{U}",
        3,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{7}{U}",
            effect: &[
                Effect::PumpSelf { power: 3, toughness: 3 },
                Effect::GrantKeywordSelf(Keyword::Flying),
            ],
        }],
    ),
    CardDef::creature(
        "d1f95b64-858b-4344-84a2-3afa5c7b9ee9",
        "Dedicated Martyr",
        "{W}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{W}",
            effect: &[Effect::GainLife(3)],
        }],
    ),
    CardDef::creature(
        "09af9bc0-1c73-4d16-8116-b76ad23c6b8f",
        "Suspicious Bookcase",
        "{2}",
        0,
        4,
        &[Keyword::Defender],
        &[Ability::Activated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::CantBeBlocked {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "0d61d50b-7ab6-45a9-b207-31d87aa2e555",
        "Felidar Cub",
        "{1}{W}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Destroy {
                target: TargetKind::Enchantment,
            }],
        }],
    ),
    CardDef::creature(
        "b1b959af-bb23-42e7-8848-7405ed597c8d",
        "Lightning-Core Excavator",
        "{1}",
        0,
        3,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{5}",
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "4f587d8d-1bef-4e4b-9b94-94c0ae11bc8f",
        "Fan Bearer",
        "{W}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "d1296316-7781-4e98-95e6-7020648be6a5",
        "Fanatical Firebrand",
        "{R}",
        1,
        1,
        &[Keyword::Haste],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "52c66c5a-0b1b-4936-9e07-2d169f16c1a6",
        "Verdant Automaton",
        "{2}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{3}{G}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    CardDef::creature(
        "5a1309ea-4411-4116-841f-5aef8611400c",
        "Gavony Trapper",
        "{W}",
        0,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "08790aaf-0142-4b20-89cf-cdaffeea4582",
        "Filigree Sages",
        "{3}{U}",
        2,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{2}{U}",
            effect: &[Effect::Untap {
                target: TargetKind::Artifact,
            }],
        }],
    ),
    CardDef::creature(
        "752d7e8e-0dd0-4ace-9c89-a8f9ce73775e",
        "Flame-Chain Mauler",
        "{1}{R}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{1}{R}",
            effect: &[
                Effect::PumpSelf { power: 1, toughness: 0 },
                Effect::GrantKeywordSelf(Keyword::Menace),
            ],
        }],
    ),
    CardDef::creature(
        "02551bee-335c-4bf7-b38e-67dd71d1d567",
        "Locthwain Gargoyle",
        "{1}",
        0,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{4}",
            effect: &[
                Effect::PumpSelf { power: 2, toughness: 0 },
                Effect::GrantKeywordSelf(Keyword::Flying),
            ],
        }],
    ),
    CardDef::artifact(
        "2c697b0b-edba-491a-b40e-f88572a6e955",
        "Tyrant's Machine",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{4}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "4fe73f62-2e80-4d5f-b7b5-c54c895a3e4d",
        "Naya Battlemage",
        "{2}{G}",
        2,
        2,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "{R}",
                effect: &[Effect::Pump {
                    power: 2,
                    toughness: 0,
                    target: TargetKind::Creature,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "{W}",
                effect: &[Effect::Tap {
                    target: TargetKind::Creature,
                }],
            },
        ],
    ),
    CardDef::artifact(
        "710d2782-2b23-441f-9890-6fa9c923b701",
        "Scalding Cauldron",
        "{1}",
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "31abba67-1241-4fb3-88b5-4c4668ec5f25",
        "Alchemist's Apprentice",
        "{1}{U}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Draw(1)],
        }],
    ),
    CardDef::creature(
        "76114dda-811c-41b2-995b-9e80115cc8c8",
        "Neurok Replica",
        "{3}",
        1,
        4,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{1}{U}",
            effect: &[Effect::Bounce {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::artifact(
        "070ff479-9d87-4ab6-aaaa-e96b9df0bac4",
        "Spinning Wheel",
        "{3}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana { amount: 1, color: None }],
            },
            Ability::Activated {
                tap: true,
                mana: "{5}",
                effect: &[Effect::Tap {
                    target: TargetKind::Creature,
                }],
            },
        ],
    ),
    CardDef::artifact(
        "ae094ace-1760-4bdd-a513-04616fb0deeb",
        "Letter of Acceptance",
        "{3}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana { amount: 1, color: None }],
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "{2}",
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
    CardDef::creature(
        "4a1da8da-12b2-47aa-9565-92d305061798",
        "Elvish Lyrist",
        "{G}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{G}",
            effect: &[Effect::Destroy {
                target: TargetKind::Enchantment,
            }],
        }],
    ),
    CardDef::creature(
        "8d96bc2b-2e31-4654-b192-c3f023d9fde6",
        "Akroan Jailer",
        "{W}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{2}{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "037cb79c-163d-4b36-bd93-954eca8fe26e",
        "Clockwork Drawbridge",
        "{W}",
        0,
        3,
        &[Keyword::Defender],
        &[Ability::Activated {
            tap: true,
            mana: "{2}{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "d86174b8-dd9e-4ece-bc23-4f9ac50bccd3",
        "Nightscape Master",
        "{2}{B}{B}",
        2,
        2,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "{U}{U}",
                effect: &[Effect::Bounce {
                    target: TargetKind::Creature,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "{R}{R}",
                effect: &[Effect::Damage {
                    amount: 2,
                    target: TargetKind::Creature,
                }],
            },
        ],
    ),
    CardDef::creature(
        "8636ba4f-07ef-4327-8e4a-6c2d8f90b264",
        "Sarcomite Myr",
        "{2}{U}",
        2,
        1,
        &[],
        &[
            Ability::Activated {
                tap: false,
                mana: "{2}",
                effect: &[Effect::GrantKeywordSelf(Keyword::Flying)],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "{2}",
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
    CardDef::creature(
        "4edbce98-bfc1-4c66-bd04-16100d9e22d3",
        "Kami of Ancient Law",
        "{1}{W}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Destroy {
                target: TargetKind::Enchantment,
            }],
        }],
    ),
    CardDef::creature(
        "ef276e2e-7e4d-48a0-af51-70cd843c6561",
        "Thornscape Apprentice",
        "{G}",
        1,
        1,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "{R}",
                effect: &[Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "{W}",
                effect: &[Effect::Tap {
                    target: TargetKind::Creature,
                }],
            },
        ],
    ),
    CardDef::creature(
        "96de0741-9270-4118-bb8e-f3480c75a582",
        "Envoy of Okinec Ahau",
        "{2}{W}",
        3,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{4}{W}",
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
    CardDef::creature(
        "070f0a21-8e06-46ec-9d84-c65067b23893",
        "Elite Arrester",
        "{W}",
        0,
        3,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{1}{U}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::artifact(
        "4ce92132-9eda-4600-b66c-80d4f74b510d",
        "Universal Solvent",
        "{1}",
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{7}",
            effect: &[Effect::Destroy {
                target: TargetKind::Permanent,
            }],
        }],
    ),
    CardDef::creature(
        "83bf030b-4e20-49b0-837f-935f96b5d1fe",
        "Loxodon Mystic",
        "{3}{W}{W}",
        3,
        3,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "b32c342f-ee1a-461c-9082-d2f6d9412f54",
        "Child of Thorns",
        "{G}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Pump {
                power: 1,
                toughness: 1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "ede2b911-8eec-4993-ab1c-59b55dfb11b4",
        "Siegebreaker Giant",
        "{3}{R}{R}",
        6,
        3,
        &[Keyword::Trample],
        &[Ability::Activated {
            tap: false,
            mana: "{3}{R}",
            effect: &[Effect::CantBlock {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::creature(
        "0ff2dfe6-dbc0-46c3-9d5c-9f0ba6f511ec",
        "Temporal Adept",
        "{1}{U}{U}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{U}{U}{U}",
            effect: &[Effect::Bounce {
                target: TargetKind::Permanent,
            }],
        }],
    ),
    CardDef::creature(
        "49fe44af-5d8f-44ee-b767-2267917cf4bf",
        "Shock Troops",
        "{3}{R}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::creature(
        "60f42969-bb5c-4183-8bd3-ba87f008391d",
        "Wildheart Invoker",
        "{2}{G}{G}",
        4,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{8}",
            effect: &[
                Effect::Pump {
                    power: 5,
                    toughness: 5,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::artifact(
        "f85ab5f9-508e-45de-8fa1-ce1f16552ffc",
        "Lotus Petal",
        "{0}",
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana { amount: 1, color: None }],
        }],
    ),
];
