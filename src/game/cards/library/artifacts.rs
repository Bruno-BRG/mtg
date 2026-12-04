//! Artifact cards other than equipment.

use super::super::{
    Ability, CardDef, Effect, Keyword, Kind, LandDestination, LandFilter, LibraryFilter, ManaColor, MillScope,
    TargetKind, Trigger,
};

pub static CARDS: &[CardDef] = &[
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
    CardDef::artifact(
        "00ff4cb8-a0e0-4527-a77d-03394065ffe0",
        "Arcane Encyclopedia",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::Draw(1)],
        }],
    ),
    CardDef::artifact(
        "c2e783b7-9bd1-4f82-bf20-5d201413f5e8",
        "Braidwood Cup",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::GainLife(1)],
        }],
    ),
    CardDef::artifact(
        "e7ca1534-0049-4672-9677-99f1ba00fb78",
        "Celestial Prism",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::AddMana { amount: 1, color: None }],
        }],
    ),
    CardDef::artifact(
        "f279fcf1-e4f5-4873-9d73-8d62e0343b81",
        "Darksteel Ingot",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana { amount: 1, color: None }],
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
    CardDef::artifact(
        "4398ae9c-4177-4fee-95ba-e98b7f514f57",
        "Dragon Blood",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::AddCounter {
                count: 1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::artifact(
        "decb78dd-03d7-43a0-8ff5-1b97c6f515c9",
        "Emmessi Tome",
        "{4}",
        &[Ability::Activated {
            tap: true,
            mana: "{5}",
            effect: &[Effect::DrawThenDiscard { draw: 2, discard: 1 }],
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
        "7a1c11ca-c81b-451e-a767-68865827e06d",
        "Fireforger's Puzzleknot",
        "{2}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                }],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "{2}{R}",
                effect: &[Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                }],
            },
        ],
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
    CardDef::artifact(
        "8515a993-0f9d-4ac8-8452-889f23d9d9a9",
        "Fountain of Youth",
        "{0}",
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::GainLife(1)],
        }],
    ),
    CardDef::artifact(
        "65dd0a41-cc51-4728-b597-fdb2510accd8",
        "Fyndhorn Bow",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::FirstStrike,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::artifact(
        "863e7c2a-698c-4dce-a10b-ca58e4affa57",
        "Ghoulcaller's Bell",
        "{1}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Mill {
                count: 1,
                scope: MillScope::EachPlayer,
            }],
        }],
    ),
    CardDef::artifact(
        "ed1adca8-9386-42b0-ac6b-699394ac7969",
        "Gruul Signet",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[
                Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Red),
                },
                Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Green),
                },
            ],
        }],
    ),
    CardDef::artifact(
        "41f7d212-faf2-4a6f-a338-d9e5014b56d5",
        "Iron Lance",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::FirstStrike,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::artifact(
        "3d2db45f-4cdb-4b7f-a270-44b2b1482f69",
        "Jalum Tome",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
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
    CardDef::artifact(
        "518af905-f518-4269-89b4-781085be8dd2",
        "Jayemdae Tome",
        "{4}",
        &[Ability::Activated {
            tap: true,
            mana: "{4}",
            effect: &[Effect::Draw(1)],
        }],
    ),
    CardDef::artifact(
        "5440121d-d3b5-4d26-a2d9-674af73d449a",
        "Journeyer's Kite",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: false,
                filter: LandFilter::Basic,
                destination: LandDestination::Hand,
            }],
        }],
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
    CardDef::artifact(
        "68e25c75-5e20-4990-9b7e-9d04c94fee9f",
        "Mana Cylix",
        "{1}",
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[Effect::AddMana { amount: 1, color: None }],
        }],
    ),
    CardDef::artifact(
        "f0d7d904-f29b-4524-9223-27910d748bdb",
        "Manalith",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana { amount: 1, color: None }],
        }],
    ),
    CardDef::artifact(
        "b76e9580-9154-476b-923f-b23bf55db026",
        "Marble Chalice",
        "{2}{W}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::GainLife(1)],
        }],
    ),
    CardDef::artifact(
        "33eb2032-50af-4fd6-bdc7-7cae2211956c",
        "Meteorite",
        "{5}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Damage {
                    amount: 2,
                    target: TargetKind::Any,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana { amount: 1, color: None }],
            },
        ],
    ),
    CardDef::artifact(
        "c2051fd0-99cf-4e11-a625-8294e6767e5b",
        "Millstone",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::Mill {
                count: 2,
                scope: MillScope::TargetPlayer,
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
    CardDef::artifact(
        "ba455e40-274a-4de7-bf9d-9b55b1896eda",
        "Nuisance Engine",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::CreateToken {
                power: 0,
                toughness: 1,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
    CardDef::artifact(
        "3686eb57-e9c8-480f-8ab4-2894e1b5fe20",
        "Onyx Goblet",
        "{2}{B}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::LifeToTarget { amount: 1, gain: false }],
        }],
    ),
    CardDef::artifact(
        "4910ee8b-ec00-4a5e-859e-b865b23117da",
        "Predator, Flagship",
        "{5}",
        &[
            Ability::Activated {
                tap: false,
                mana: "{2}",
                effect: &[Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "{5}",
                effect: &[Effect::Destroy {
                    target: TargetKind::FlyingCreature,
                }],
            },
        ],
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
    CardDef {
        rules_id: "06d47a3b-dc66-48d8-981b-dde0ccc34ad5",
        name: "Runaway Boulder",
        cost: "{6}",
        kind: Kind::Artifact,
        keywords: &[Keyword::Flash, Keyword::Cycling],
        abilities: &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Damage {
                    amount: 6,
                    target: TargetKind::CreatureOpponentControls,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef::artifact(
        "b05fde97-ab24-40c9-a1db-8844c3e62fc3",
        "Sacred Armory",
        "{2}",
        &[Ability::Activated {
            tap: false,
            mana: "{2}",
            effect: &[Effect::Pump {
                power: 1,
                toughness: 0,
                target: TargetKind::Creature,
            }],
        }],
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
    CardDef::artifact(
        "8ac51021-e66c-4cd1-b54f-031b69d9699f",
        "Scepter of Insight",
        "{1}{U}{U}",
        &[Ability::Activated {
            tap: true,
            mana: "{3}{U}",
            effect: &[Effect::Draw(1)],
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
    CardDef::artifact(
        "ccc3a7b4-ff44-4909-ab8d-35ba5d187815",
        "Skull of Orm",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{5}",
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardEnchantmentCard,
            }],
        }],
    ),
    CardDef::artifact(
        "1d8567c5-d068-42bb-a593-3849e65e29c0",
        "Skullmead Cauldron",
        "{4}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::GainLife(1)],
            },
            Ability::DiscardActivated {
                tap: true,
                mana: "",
                effect: &[Effect::GainLife(3)],
            },
        ],
    ),
    CardDef::artifact(
        "fc817e07-c1f3-469f-9cf7-0945dea7400f",
        "Sol Ring",
        "{1}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana {
                amount: 2,
                color: Some(ManaColor::Colorless),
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
        "4eca883f-4e6e-4ccc-ad69-a706e24ee151",
        "Staff of Nin",
        "{6}",
        &[
            Ability::Triggered {
                when: Trigger::Upkeep,
                effect: &[Effect::Draw(1)],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                }],
            },
        ],
    ),
    CardDef::artifact(
        "d23ffdb7-9f8e-4376-9431-cf1c1814f2c4",
        "Sunbeam Spellbomb",
        "{1}",
        &[
            Ability::SacrificeActivated {
                tap: true,
                mana: "",
                effect: &[Effect::GainLife(5)],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "{1}",
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
    CardDef::artifact(
        "5135919f-7b10-4a2e-a98a-83ed1347ad36",
        "Talisman of Impulse",
        "{2}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Colorless),
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[
                    Effect::AddMana {
                        amount: 1,
                        color: Some(ManaColor::Red),
                    },
                    Effect::LoseLife(1),
                ],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[
                    Effect::AddMana {
                        amount: 1,
                        color: Some(ManaColor::Green),
                    },
                    Effect::LoseLife(1),
                ],
            },
        ],
    ),
    CardDef::artifact(
        "5fd601c4-44a9-45d0-a2a4-03a2eca700c7",
        "Talisman of Progress",
        "{2}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Colorless),
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[
                    Effect::AddMana {
                        amount: 1,
                        color: Some(ManaColor::White),
                    },
                    Effect::LoseLife(1),
                ],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[
                    Effect::AddMana {
                        amount: 1,
                        color: Some(ManaColor::Blue),
                    },
                    Effect::LoseLife(1),
                ],
            },
        ],
    ),
    CardDef::artifact(
        "eb8ff237-dac6-4c79-9d8c-b047d60083e8",
        "Tanglebloom",
        "{1}",
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[Effect::GainLife(1)],
        }],
    ),
    CardDef::artifact(
        "ad0dba36-d056-4bc1-987a-391da26ad267",
        "Thrór's Map",
        "{2}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::SearchLand {
                    count: 1,
                    tapped: false,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Hand,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "{2}",
                effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
            },
        ],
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
    CardDef::artifact(
        "f5280aef-dfd2-4d52-bc87-4a6d1f2bd173",
        "Tower of Champions",
        "{4}",
        &[Ability::Activated {
            tap: true,
            mana: "{8}",
            effect: &[Effect::Pump {
                power: 6,
                toughness: 6,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::artifact(
        "0eb67150-53e4-4164-bea5-dd3659469b8e",
        "Tower of Eons",
        "{4}",
        &[Ability::Activated {
            tap: true,
            mana: "{8}",
            effect: &[Effect::GainLife(10)],
        }],
    ),
    CardDef::artifact(
        "7622d6fe-73f2-417c-806c-8ca13192d271",
        "Tower of Fortunes",
        "{4}",
        &[Ability::Activated {
            tap: true,
            mana: "{8}",
            effect: &[Effect::Draw(4)],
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
    CardDef::artifact(
        "d0ea0c6c-aa76-4b16-bc99-2ff46dc56d4e",
        "War Chariot",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::Trample,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::artifact(
        "627805a0-535f-4cba-8176-a4de290b9c15",
        "Whetstone",
        "{3}",
        &[Ability::Activated {
            tap: false,
            mana: "{3}",
            effect: &[Effect::Mill {
                count: 2,
                scope: MillScope::EachPlayer,
            }],
        }],
    ),
    CardDef::artifact(
        "f4acd88d-fc44-4ff8-81d7-5a8350fd6731",
        "Whirlermaker",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{4}",
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 1,
                keywords: &[Keyword::Flying],
            }],
        }],
    ),
    CardDef::artifact(
        "26894980-8961-4479-85dd-5f01c899718b",
        "Fountain of Renewal",
        "{1}",
        &[
            Ability::Triggered {
                when: Trigger::Upkeep,
                effect: &[Effect::GainLife(1)],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "{3}",
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
    CardDef::artifact(
        "2f375674-7ae2-4430-b1f3-c26fa5b201d1",
        "Courier's Briefcase",
        "{1}{G}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                }],
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana { amount: 1, color: None }],
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "{W}{U}{B}{R}{G}",
                effect: &[Effect::Draw(3)],
            },
        ],
    ),
    CardDef::artifact(
        "adcae196-dbcc-44d5-b700-c57b0b646483",
        "Mephitic Draught",
        "{1}{B}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::DrawAndLoseLife { draw: 1, life: 1 }],
            },
            Ability::Triggered {
                when: Trigger::Dies,
                effect: &[Effect::DrawAndLoseLife { draw: 1, life: 1 }],
            },
        ],
    ),
    CardDef::artifact(
        "00d594df-c51b-4936-9af1-536dab1792ae",
        "Cogworker's Puzzleknot",
        "{2}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                }],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "{1}{W}",
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                }],
            },
        ],
    ),
    CardDef::artifact(
        "8321857e-7977-46dd-8357-d732312e5261",
        "Tinker's Tote",
        "{2}{W}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 2,
                    keywords: &[],
                }],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "{W}",
                effect: &[Effect::GainLife(3)],
            },
        ],
    ),
    CardDef::artifact(
        "6ee3b883-e9f5-426f-a2ea-96fe9ff3aba9",
        "Hot Dog Cart",
        "{3}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::CreateFood(1)],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana { amount: 1, color: None }],
            },
        ],
    ),
    CardDef::artifact(
        "f3b09956-cc34-4472-8b9f-ae355522bd5a",
        "Ark of Blight",
        "{2}",
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::Destroy {
                target: TargetKind::Land,
            }],
        }],
    ),
    CardDef::artifact(
        "ebecd3d1-15ed-4501-89af-4718a212332d",
        "Dispeller's Capsule",
        "{W}",
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{2}{W}",
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    CardDef::artifact(
        "ce254758-c928-4b43-a952-13fac1845668",
        "Giant's Boulder",
        "{1}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Scry(2)],
            },
            Ability::Activated {
                tap: true,
                mana: "{1}",
                effect: &[Effect::AddMana { amount: 1, color: None }],
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "{7}",
                effect: &[Effect::Destroy {
                    target: TargetKind::Permanent,
                }],
            },
        ],
    ),
    CardDef {
        rules_id: "55ab3f99-9541-4100-818c-5d9e916791e4",
        name: "Goblin Firebomb",
        cost: "{1}",
        kind: Kind::Artifact,
        keywords: &[Keyword::Flash],
        abilities: &[Ability::SacrificeActivated {
            tap: true,
            mana: "{7}",
            effect: &[Effect::Destroy {
                target: TargetKind::Permanent,
            }],
        }],
    },
    CardDef::artifact(
        "94eba26e-7c9e-46f3-ad13-aa684f3365cb",
        "Unstable Obelisk",
        "{3}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Colorless),
                }],
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "{7}",
                effect: &[Effect::Destroy {
                    target: TargetKind::Permanent,
                }],
            },
        ],
    ),
    CardDef::artifact(
        "76be1ca8-b68e-436d-86b6-2a2a07da1be9",
        "Tower of Murmurs",
        "{4}",
        &[Ability::Activated {
            tap: true,
            mana: "{8}",
            effect: &[Effect::Mill {
                count: 8,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    CardDef::artifact(
        "a0046226-7563-4345-aa4b-a2c732c2780a",
        "Heart of Ramos",
        "{3}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Red),
                }],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Red),
                }],
            },
        ],
    ),
    CardDef::artifact(
        "78d22400-39f6-444d-b508-783a7df7e945",
        "Eye of Ramos",
        "{3}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Blue),
                }],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Blue),
                }],
            },
        ],
    ),
    CardDef::artifact(
        "f071957c-9bea-4d00-9ffd-30f98d57b8d2",
        "Skull of Ramos",
        "{3}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Black),
                }],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Black),
                }],
            },
        ],
    ),
    CardDef::artifact(
        "9a3b999d-8e63-4647-a921-15e169022096",
        "Tooth of Ramos",
        "{3}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::White),
                }],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::White),
                }],
            },
        ],
    ),
    CardDef::artifact(
        "6b17f541-8e9d-43b0-b688-e3f2e7fa55c8",
        "Horn of Ramos",
        "{3}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Green),
                }],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Green),
                }],
            },
        ],
    ),
    CardDef::artifact(
        "091600ae-6578-4353-8e0f-d170f555bcd0",
        "Mind Stone",
        "{2}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Colorless),
                }],
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "{1}",
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
    CardDef::artifact(
        "7ad452a4-be42-4d2f-a161-2b327f423b9c",
        "Pendulum of Patterns",
        "{2}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(3)],
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "{5}",
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
    CardDef::artifact(
        "d5edb608-c7d7-4fa9-b969-262c9789fc17",
        "Potion of Healing",
        "{1}{W}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Draw(1)],
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "{W}",
                effect: &[Effect::GainLife(3)],
            },
        ],
    ),
    CardDef {
        rules_id: "ef7011f4-fc08-4b15-973d-d15357cbe744",
        name: "Instant Ramen",
        cost: "{2}",
        kind: Kind::Artifact,
        keywords: &[Keyword::Flash],
        abilities: &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Draw(1)],
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "{2}",
                effect: &[Effect::GainLife(3)],
            },
        ],
    },
    CardDef::artifact(
        "7ccf086d-6ea2-4222-a7c1-325c22587ed6",
        "Wayfarer's Bauble",
        "{1}",
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::artifact(
        "8743b2ce-0e18-42c9-aee4-f13197a9c481",
        "Planar Portal",
        "{6}",
        &[Ability::Activated {
            tap: true,
            mana: "{6}",
            effect: &[Effect::SearchLibrary {
                count: 1,
                filter: LibraryFilter::Any,
            }],
        }],
    ),
    CardDef::artifact(
        "6b6307f3-bc63-463c-8ffc-a8b8b829e5d7",
        "Pristine Talisman",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[
                Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Colorless),
                },
                Effect::GainLife(1),
            ],
        }],
    ),
    CardDef::artifact(
        "f8c54d41-683e-42fd-8aa4-371dddf3bcb3",
        "Mana Geode",
        "{3}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Scry(1)],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana { amount: 1, color: None }],
            },
        ],
    ),
    CardDef::artifact(
        "261d621b-4dc3-49a0-a08b-40618270bec6",
        "Prophetic Prism",
        "{2}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Draw(1)],
            },
            Ability::Activated {
                tap: true,
                mana: "{1}",
                effect: &[Effect::AddMana { amount: 1, color: None }],
            },
        ],
    ),
    CardDef::artifact(
        "af690536-b0bc-4d85-8bb8-f6856b9f927b",
        "Azorius Signet",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[
                Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::White),
                },
                Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Blue),
                },
            ],
        }],
    ),
    CardDef::artifact(
        "0862060d-3198-4eeb-af8c-efeb27f42a99",
        "Dimir Signet",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[
                Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Blue),
                },
                Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Black),
                },
            ],
        }],
    ),
    CardDef::artifact(
        "7ce5f12e-fc02-42f8-a5ca-b523050d4650",
        "Thran Dynamo",
        "{4}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana {
                amount: 3,
                color: Some(ManaColor::Colorless),
            }],
        }],
    ),
    CardDef::artifact(
        "3c0f7157-a375-499c-92c7-d47d2e95dbad",
        "Ashnod's Altar",
        "{3}",
        &[Ability::SacrificeOtherActivated {
            tap: false,
            mana: "",
            effect: &[Effect::AddMana {
                amount: 2,
                color: Some(ManaColor::Colorless),
            }],
        }],
    ),
    CardDef::artifact(
        "95d9f93c-50a8-41a9-be98-d1900bf1c12f",
        "Phyrexian Altar",
        "{3}",
        &[Ability::SacrificeOtherActivated {
            tap: false,
            mana: "",
            effect: &[Effect::AddMana { amount: 1, color: None }],
        }],
    ),
    CardDef::artifact(
        "95e307d4-7e5f-4f00-869e-da0e7abbf27f",
        "Tome of the Guildpact",
        "{5}",
        &[
            Ability::Triggered {
                when: Trigger::MulticoloredSpellCast,
                effect: &[Effect::Draw(1)],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana { amount: 1, color: None }],
            },
        ],
    ),
    CardDef::artifact(
        "46155477-758e-47a0-9fb9-dec7869978d9",
        "Daily Bugle Newspaper",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[
                Effect::DrawThenDiscard { draw: 1, discard: 1 },
                Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                },
            ],
        }],
    ),
    CardDef {
        rules_id: "3741de51-ea92-493a-8058-e0f2000e7701",
        name: "Springjaw Trap",
        cost: "{1}",
        kind: Kind::Artifact,
        keywords: &[Keyword::Flash],
        abilities: &[Ability::SacrificeActivated {
            tap: true,
            mana: "{4}",
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::Any,
            }],
        }],
    },
    CardDef {
        rules_id: "2df6f515-9d21-4769-b1c4-c219611bccbb",
        name: "White Auracite",
        cost: "{2}{W}{W}",
        kind: Kind::Artifact,
        keywords: &[],
        abilities: &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::ExileUntilLeaves {
                    target: TargetKind::NonlandPermanentOpponentControls,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::White),
                }],
            },
        ],
    },
    CardDef {
        rules_id: "d77c8e29-de24-4664-baf8-959608dd99ca",
        name: "Air Response Unit",
        cost: "{2}{W}",
        kind: Kind::Vehicle { power: 3, toughness: 3 },
        keywords: &[Keyword::Flying, Keyword::Vigilance],
        abilities: &[Ability::Crew { n: 1 }],
    },
    CardDef {
        rules_id: "5fc0d1f7-c81c-4329-92b7-c4df227cc56c",
        name: "Aradara Express",
        cost: "{5}",
        kind: Kind::Vehicle { power: 8, toughness: 6 },
        keywords: &[Keyword::Menace],
        abilities: &[Ability::Crew { n: 4 }],
    },
    CardDef {
        rules_id: "363cb43a-e358-4380-a42f-9b095ca522c6",
        name: "Brute Suit",
        cost: "{3}",
        kind: Kind::Vehicle { power: 4, toughness: 3 },
        keywords: &[Keyword::Vigilance],
        abilities: &[Ability::Crew { n: 1 }],
    },
    CardDef::vehicle(
        "249aa94c-85ab-4606-aa2c-c902bd83ac21",
        "Cultivator's Caravan",
        "{3}",
        5,
        5,
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana { amount: 1, color: None }],
            },
            Ability::Crew { n: 3 },
        ],
    ),
    CardDef {
        rules_id: "c035c625-4de5-4c3b-9d07-aa1df8fc7b78",
        name: "Dependable Quinjet",
        cost: "{3}",
        kind: Kind::Vehicle { power: 3, toughness: 3 },
        keywords: &[Keyword::Flying],
        abilities: &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana { amount: 1, color: None }],
            },
            Ability::Crew { n: 4 },
        ],
    },
    CardDef {
        rules_id: "4900862f-90f4-450b-a775-219da4ce67ef",
        name: "Dragonfly Suit",
        cost: "{2}{W}",
        kind: Kind::Vehicle { power: 3, toughness: 2 },
        keywords: &[Keyword::Flying],
        abilities: &[Ability::Crew { n: 1 }],
    },
    CardDef {
        rules_id: "45c48042-178f-432e-9eee-10bfa1e0795f",
        name: "Funeral Longboat",
        cost: "{2}",
        kind: Kind::Vehicle { power: 3, toughness: 3 },
        keywords: &[Keyword::Vigilance],
        abilities: &[Ability::Crew { n: 1 }],
    },
    CardDef {
        rules_id: "20411aa0-f87b-49dd-b943-ca82d59db185",
        name: "Ovalchase Dragster",
        cost: "{4}",
        kind: Kind::Vehicle { power: 6, toughness: 1 },
        keywords: &[Keyword::Trample, Keyword::Haste],
        abilities: &[Ability::Crew { n: 1 }],
    },
    CardDef {
        rules_id: "cf4a4939-130b-40d7-8a0f-e31eb931d2d5",
        name: "Sky Skiff",
        cost: "{2}",
        kind: Kind::Vehicle { power: 2, toughness: 3 },
        keywords: &[Keyword::Flying],
        abilities: &[Ability::Crew { n: 1 }],
    },
    CardDef {
        rules_id: "b7d49f9c-2dd3-4aed-9b78-e1bcad354a35",
        name: "Thundersteel Colossus",
        cost: "{7}",
        kind: Kind::Vehicle { power: 7, toughness: 7 },
        keywords: &[Keyword::Trample, Keyword::Haste],
        abilities: &[Ability::Crew { n: 2 }],
    },
    CardDef {
        rules_id: "402666f8-c9cc-4e8f-abaa-6c38be90cdd2",
        name: "Hulldrifter",
        cost: "{3}{U}{U}",
        kind: Kind::Vehicle { power: 3, toughness: 2 },
        keywords: &[Keyword::Flying],
        abilities: &[
            Ability::Crew { n: 3 },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Draw(2)],
            },
        ],
    },
    CardDef {
        rules_id: "dba729d8-fd5e-4183-806a-0997f443a58f",
        name: "Untethered Express",
        cost: "{4}",
        kind: Kind::Vehicle { power: 4, toughness: 4 },
        keywords: &[Keyword::Trample],
        abilities: &[
            Ability::Crew { n: 1 },
            Ability::Triggered {
                when: Trigger::Attacks,
                effect: &[Effect::AddCounterSelf(1)],
            },
        ],
    },
    CardDef {
        rules_id: "364dc091-3161-4cd7-838c-742b9325fc32",
        name: "S.H.I.E.L.D. Helicarrier",
        cost: "{4}",
        kind: Kind::Vehicle { power: 4, toughness: 5 },
        keywords: &[Keyword::Flying],
        abilities: &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 2,
                    keywords: &[],
                }],
            },
            Ability::Crew { n: 6 },
        ],
    },
    CardDef {
        rules_id: "405e7900-f6df-4033-b70b-b1d2a8b6d7c8",
        name: "Debris Beetle",
        cost: "{2}{B}{G}",
        kind: Kind::Vehicle { power: 6, toughness: 6 },
        keywords: &[Keyword::Trample],
        abilities: &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::EachOpponentLoses(3), Effect::GainLife(3)],
            },
            Ability::Crew { n: 2 },
        ],
    },
    CardDef {
        rules_id: "59c4a1a2-623c-43b2-8005-ecb5c6436c10",
        name: "Magitek Armor",
        cost: "{3}{W}",
        kind: Kind::Vehicle { power: 4, toughness: 4 },
        keywords: &[],
        abilities: &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                }],
            },
            Ability::Crew { n: 1 },
        ],
    },
    CardDef {
        rules_id: "f0489108-75b7-441c-888d-12987c0c1080",
        name: "Spotcycle Scouter",
        cost: "{1}{W}",
        kind: Kind::Vehicle { power: 3, toughness: 2 },
        keywords: &[],
        abilities: &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Scry(2)],
            },
            Ability::Crew { n: 1 },
        ],
    },
    CardDef {
        rules_id: "767e2bfb-bcf5-442c-b092-bdb1f4f13561",
        name: "Sleek Schooner",
        cost: "{3}",
        kind: Kind::Vehicle { power: 4, toughness: 3 },
        keywords: &[],
        abilities: &[Ability::Crew { n: 1 }],
    },
    CardDef {
        rules_id: "0057c2ae-ea4f-404a-ab95-f3979efd1b3b",
        name: "Enchanted Carriage",
        cost: "{5}",
        kind: Kind::Vehicle { power: 4, toughness: 4 },
        keywords: &[],
        abilities: &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 2,
                    keywords: &[],
                }],
            },
            Ability::Crew { n: 2 },
        ],
    },
    CardDef {
        rules_id: "cd2fa92d-5521-421c-b3f8-7c14bbef3080",
        name: "Thundering Chariot",
        cost: "{4}",
        kind: Kind::Vehicle { power: 3, toughness: 3 },
        keywords: &[Keyword::FirstStrike, Keyword::Trample, Keyword::Haste],
        abilities: &[Ability::Crew { n: 1 }],
    },
    CardDef {
        rules_id: "aec26144-9acf-43b7-8614-1a2952df613d",
        name: "Dusk Legion Dreadnought",
        cost: "{5}",
        kind: Kind::Vehicle { power: 4, toughness: 6 },
        keywords: &[Keyword::Vigilance],
        abilities: &[Ability::Crew { n: 2 }],
    },
    CardDef {
        rules_id: "8672f626-3e46-447b-841f-6a04cd380653",
        name: "Futurist Sentinel",
        cost: "{3}{U}",
        kind: Kind::Vehicle { power: 6, toughness: 6 },
        keywords: &[],
        abilities: &[Ability::Crew { n: 3 }],
    },
    CardDef {
        rules_id: "41ecc1de-353e-4131-b735-d2ce18c9c2d5",
        name: "Fire Nation Warship",
        cost: "{3}",
        kind: Kind::Vehicle { power: 4, toughness: 4 },
        keywords: &[Keyword::Reach],
        abilities: &[
            Ability::Triggered {
                when: Trigger::Dies,
                effect: &[Effect::CreateClue(1)],
            },
            Ability::Crew { n: 2 },
        ],
    },
    CardDef {
        rules_id: "6e118fc5-b0ae-4592-8292-d611856ae203",
        name: "Turtle Blimp",
        cost: "{5}",
        kind: Kind::Vehicle { power: 3, toughness: 4 },
        keywords: &[Keyword::Flying],
        abilities: &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::CreateToken {
                    power: 2,
                    toughness: 2,
                    count: 1,
                    keywords: &[],
                }],
            },
            Ability::Crew { n: 2 },
        ],
    },
    CardDef {
        rules_id: "11eff338-1940-4684-94c7-ef90e56dea99",
        name: "Consulate Dreadnought",
        cost: "{1}",
        kind: Kind::Vehicle {
            power: 7,
            toughness: 11,
        },
        keywords: &[],
        abilities: &[Ability::Crew { n: 6 }],
    },
    CardDef {
        rules_id: "0f32be75-979d-43a9-9132-2cf013ddaf3b",
        name: "Bomat Bazaar Barge",
        cost: "{4}",
        kind: Kind::Vehicle { power: 5, toughness: 5 },
        keywords: &[],
        abilities: &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Draw(1)],
            },
            Ability::Crew { n: 3 },
        ],
    },
    CardDef {
        rules_id: "81873223-29c7-466b-b922-6717ec84afff",
        name: "Irontread Crusher",
        cost: "{4}",
        kind: Kind::Vehicle { power: 6, toughness: 6 },
        keywords: &[],
        abilities: &[Ability::Crew { n: 3 }],
    },
    CardDef {
        rules_id: "85edde1a-f05c-4ce8-bedd-88359647aa0d",
        name: "Veloheart Bike",
        cost: "{2}{G}",
        kind: Kind::Vehicle { power: 4, toughness: 2 },
        keywords: &[],
        abilities: &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(2)],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana { amount: 1, color: None }],
            },
            Ability::Crew { n: 2 },
        ],
    },
    CardDef {
        rules_id: "20c0e608-0208-408a-b473-1e54caa96cea",
        name: "Sisay's Ring",
        cost: "{4}",
        kind: Kind::Artifact,
        keywords: &[],
        abilities: &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana {
                amount: 2,
                color: Some(ManaColor::Colorless),
            }],
        }],
    },
    CardDef {
        rules_id: "7a2ea921-8ef9-4a31-b484-73375e828d34",
        name: "Ur-Golem's Eye",
        cost: "{4}",
        kind: Kind::Artifact,
        keywords: &[],
        abilities: &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana {
                amount: 2,
                color: Some(ManaColor::Colorless),
            }],
        }],
    },
    CardDef {
        rules_id: "46ca0b66-a000-4483-b916-f5b89e710244",
        name: "Sol Ring",
        cost: "{1}",
        kind: Kind::Artifact,
        keywords: &[],
        abilities: &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana {
                amount: 2,
                color: Some(ManaColor::Colorless),
            }],
        }],
    },
    CardDef {
        rules_id: "5a96d8ae-200a-40be-95a8-72b53638a090",
        name: "Careening Mine Cart",
        cost: "{3}",
        kind: Kind::Vehicle { power: 3, toughness: 3 },
        keywords: &[],
        abilities: &[
            Ability::Triggered {
                when: Trigger::Attacks,
                effect: &[Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                }],
            },
            Ability::Crew { n: 1 },
        ],
    },
    CardDef {
        rules_id: "89ce2385-e33d-47b3-96c8-5a4672d9df7c",
        name: "Broadcast Rambler",
        cost: "{4}{W}",
        kind: Kind::Vehicle { power: 5, toughness: 4 },
        keywords: &[],
        abilities: &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[Keyword::Flying],
                }],
            },
            Ability::Crew { n: 1 },
        ],
    },
];
