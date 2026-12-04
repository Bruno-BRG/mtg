//! Instant and sorcery cards.

use super::super::{
    Ability, Additional, Amount, CardDef, Condition, DigFilter, DiscardScope, Effect, Filter, Keyword, Kind,
    LandDestination, LandFilter, LibraryFilter, MillScope, ProtectionFrom, TargetKind,
};

pub static CARDS: &[CardDef] = &[
    CardDef::spell(
        "847b4081-25c9-4a9a-a2f3-d5fdadbfe81b",
        "Abrade",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Damage {
                    amount: 3,
                    target: TargetKind::Creature,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "21892cbc-1af2-4ea1-8907-cec514b53004",
        "Absorb",
        "{W}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Counter {
                    target: TargetKind::Spell,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    CardDef::spell(
        "6a28dd88-db90-4f02-8aa9-39051d2c4763",
        "Accelerate",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Haste,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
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
        "a94f356d-4714-4500-8fb0-1ac68ec5c1cf",
        "Aegis of the Heavens",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 1,
                toughness: 7,
                target: TargetKind::Creature,
            }],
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
        "3b405858-83eb-4939-b86d-4ba190fca048",
        "Aerial Predation",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::FlyingCreature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "20f18447-2853-469b-b3b3-20d6bcafa6e7",
        "Afflict",
        "{2}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -1,
                    toughness: -1,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "ff69e6a8-f34f-4aea-9a54-c4b64ed3116c",
        "Aggressive Urge",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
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
        "625690d3-7131-45de-adea-9c927241e661",
        "Ancestral Reminiscence",
        "{3}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 3, discard: 1 }],
        }],
    ),
    CardDef::spell(
        "43e6d650-4e96-43a3-8b94-7f044d3b2f82",
        "Angel's Mercy",
        "{2}{W}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(7)],
        }],
    ),
    CardDef::spell(
        "8bac1d2a-99dd-40b3-8823-ce9225efcdcf",
        "Antagonize",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "b8aa8840-31f8-4263-b992-40584e31595a",
        "Appetite for the Unnatural",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "3f14b3a6-5490-4a50-9449-542e23f1d6b1",
        "Argivian Restoration",
        "{2}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyardToBattlefield {
                target: TargetKind::GraveyardArtifactCard,
            }],
        }],
    ),
    CardDef::spell(
        "ac0a1dc6-215f-4738-8ae4-7b6aa1c7d80b",
        "Assassinate",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::TappedCreature,
            }],
        }],
    ),
    CardDef::spell(
        "9b505c78-5dbd-483d-92bb-5144060e962f",
        "Assault Strobe",
        "{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::DoubleStrike,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "f0d7413b-2ad3-4e8f-8728-5649f938d06e",
        "Auger Spree",
        "{1}{B}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: -4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "090f5ad6-e10e-49b3-8643-51a4e792517c",
        "Aura Blast",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Enchantment,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "672f94ad-65d6-4c7d-925d-165ef264626f",
        "Auroral Procession",
        "{G}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCard,
            }],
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
        "a7792df3-e2ab-4e60-abee-f24b72807107",
        "Banners Raised",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 1,
                toughness: 0,
                controller_only: true,
            }],
        }],
    ),
    CardDef::spell(
        "b593f544-2d82-4237-b9a9-88503b5036cc",
        "Bar the Door",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 0,
                toughness: 4,
                controller_only: true,
            }],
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
        "2b34e76b-86b3-464e-93e7-c3f2074028fb",
        "Battlegrowth",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::AddCounter {
                count: 1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "94c1f80e-65b7-4534-bfd4-1ae88274945b",
        "Befuddle",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -4,
                    toughness: -0,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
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
        "e9aa1ab5-0085-4043-8272-64e10f3dcf2a",
        "Bewilder",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -3,
                    toughness: -0,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "17892c93-b9b2-4720-933b-998ed0200492",
        "Bilbo's Deadly Slice",
        "{1}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "ae6f6255-865a-45fa-811d-ce477df730f2",
        "Bladebrand",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Deathtouch,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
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
        "0e790851-f0f7-4f1a-80e6-94be649499b6",
        "Boon of the Wish-Giver",
        "{4}{U}{U}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Draw(4)],
            },
            Ability::Cycling { cost: "{1}" },
        ],
    ),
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
        "115a5d53-8638-44a9-a889-f2d73a02e672",
        "Brilliant Plan",
        "{4}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(3)],
        }],
    ),
    CardDef::spell(
        "89db7256-3bd0-4c1d-9c6f-de81f7d3c1a2",
        "Brute Force",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 3,
                toughness: 3,
                target: TargetKind::Creature,
            }],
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
        "9ed55a4d-d99c-44ae-a5b9-fd9d1b8477f9",
        "Bull Rush",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 2,
                toughness: 0,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "d10a0f92-c42d-4257-8f64-89fe26687fba",
        "Burn Bright",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 2,
                toughness: 0,
                controller_only: true,
            }],
        }],
    ),
    CardDef::spell(
        "43d590d2-cfa3-43d1-9e65-bc68b5a2a3ee",
        "Burst of Energy",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Untap {
                target: TargetKind::Permanent,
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
        "9218f8f4-89fd-46a1-928b-2e0e8e2b4458",
        "Call to Mind",
        "{2}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardInstantOrSorceryCard,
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
        "475bff39-220a-4490-9c2e-d311e306a6db",
        "Cancel",
        "{1}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Counter {
                target: TargetKind::Spell,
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
        "dea15b53-2940-40e7-8d48-8ec11341da83",
        "Careful Study",
        "{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 2, discard: 2 }],
        }],
    ),
    CardDef::spell(
        "1b069516-1465-4acf-b4b9-ca7f1238b4fe",
        "Catalog",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 2, discard: 1 }],
        }],
    ),
    CardDef::spell(
        "f70ea481-1751-4097-af41-2d13fe79e788",
        "Chaplain's Blessing",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(5)],
        }],
    ),
    CardDef::spell(
        "000eded9-854c-408a-aadf-c26209e27432",
        "Charge",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 1,
                toughness: 1,
                controller_only: true,
            }],
        }],
    ),
    CardDef::spell(
        "ed16926f-feb0-481a-8c5e-88ea119752cd",
        "Charge Through",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "ee70f692-35c4-4ea8-baad-c950725cfc30",
        "Chorus of Woe",
        "{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 1,
                toughness: 0,
                controller_only: true,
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
        "9746790c-a426-4135-8c9d-afb82a0c26b8",
        "Cloak of Feathers",
        "{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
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
        "9f1f789b-5c08-4a4d-b3a3-4d51ad9f1a4d",
        "Command Decision",
        "{1}{W}",
        Kind::Sorcery,
        &[Ability::Modal {
            modes: &[
                &[Effect::Destroy {
                    target: TargetKind::CreaturePowerAtLeast(4),
                }],
                &[Effect::Draw(1)],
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
        "c2ce12b6-2a6e-4179-9056-3eae7e5e7aab",
        "Concentrate",
        "{2}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(3)],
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
        "9de48690-e5ae-495a-addf-305f1db7ec21",
        "Confusticate and Bebother",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::CounterUnlessPays {
                    amount: 4,
                    target: TargetKind::Spell,
                }],
                &[Effect::DrawThenDiscard { draw: 2, discard: 1 }],
            ],
        }],
    ),
    CardDef::spell(
        "6f51484b-3bad-4332-87f8-61924e153799",
        "Consult the Necrosages",
        "{1}{U}{B}",
        Kind::Sorcery,
        &[Ability::Modal {
            modes: &[
                &[Effect::DrawToTarget(2)],
                &[Effect::Discard {
                    count: 2,
                    scope: DiscardScope::TargetPlayer,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "a0b3d4ff-09d1-4d9f-8c83-cdfbd7bb1079",
        "Contradict",
        "{3}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Counter {
                    target: TargetKind::Spell,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "3fd8e607-8179-4ae8-ba7f-f5f22649dc18",
        "Convolute",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 4,
                target: TargetKind::Spell,
            }],
        }],
    ),
    CardDef::spell(
        "1224718a-e1a7-473d-ac9d-497e624376cd",
        "Counsel of the Soratami",
        "{2}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(2)],
        }],
    ),
    CardDef::spell(
        "4f616706-ec97-4923-bb1e-11a69fbaa1f8",
        "Counterspell",
        "{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Counter {
                target: TargetKind::Spell,
            }],
        }],
    ),
    CardDef::spell(
        "8493131c-0a7b-4be6-a8a2-0b425f4f67fb",
        "Counterspell",
        "{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Counter {
                target: TargetKind::Spell,
            }],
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
        "e5459409-5103-4a97-a6fb-3e3ab896eb66",
        "Craterize",
        "{3}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Land,
            }],
        }],
    ),
    CardDef::spell(
        "eae67d98-5167-442b-8586-0b2bcb0c56eb",
        "Crushing Canopy",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Destroy {
                    target: TargetKind::FlyingCreature,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Enchantment,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "b7adf3cb-2834-49fc-bdd0-9b939a20915c",
        "Crushing Vines",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Destroy {
                    target: TargetKind::FlyingCreature,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "a78f5d3f-74d6-4ec1-89c4-e24639d3f4ba",
        "Cultivate",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 2,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Split,
            }],
        }],
    ),
    CardDef::spell(
        "0ff7c993-ba29-43b0-9639-7c4bc0292fa2",
        "Cunning Maneuver",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "c71a0883-316c-4870-a029-25f16952fbc0",
        "Cursebreak",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Enchantment,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "928af23d-1558-4d20-8841-554a327db861",
        "Darigaaz's Charm",
        "{B}{R}{G}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::ReturnFromGraveyard {
                    target: TargetKind::GraveyardCreatureCard,
                }],
                &[Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                }],
                &[Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                }],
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
        "49e36cac-3999-40b3-91b3-85af4fded679",
        "Dark Deed",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -4,
                toughness: -4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "053c4cf0-992b-4f76-b8d1-cd67f894172c",
        "Dark Nourishment",
        "{4}{B}",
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
        "5c926d38-a741-47a9-8961-f5bcf2909939",
        "Dark Remedy",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 1,
                toughness: 3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "26a0ae4f-a48c-4333-a53f-70702b5b4c9e",
        "Deathsprout",
        "{1}{B}{B}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::SearchLand {
                    count: 1,
                    tapped: true,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                },
            ],
        }],
    ),
    CardDef::spell(
        "bdb63768-2d8a-4a74-a312-b981dd462cdc",
        "Deception",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Discard {
                count: 2,
                scope: DiscardScope::TargetOpponent,
            }],
        }],
    ),
    CardDef::spell(
        "57ca4e90-80e3-40df-80db-9b9c469ecb7a",
        "Defend the Campus",
        "{3}{W}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::PumpAll {
                    power: 1,
                    toughness: 1,
                    controller_only: true,
                }],
                &[Effect::Destroy {
                    target: TargetKind::CreaturePowerAtLeast(4),
                }],
            ],
        }],
    ),
    CardDef::spell(
        "9473c9bc-458e-4879-8abb-9b43be85e4be",
        "Defiant Strike",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "64b0d9e7-4a0f-4f07-99ae-31c3c9f0037a",
        "Delirium Skeins",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Discard {
                count: 3,
                scope: DiscardScope::EachPlayer,
            }],
        }],
    ),
    CardDef::spell(
        "8ee78a0d-8a76-4d21-b65c-03f27f1a96c5",
        "Demon's Grasp",
        "{4}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -5,
                toughness: -5,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "e3979b88-ac58-420a-8c03-37ea5d93d0f1",
        "Demystify",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Enchantment,
            }],
        }],
    ),
    CardDef::spell(
        "588ad2bf-405d-4c36-b485-e415c22f2703",
        "Desert Sandstorm",
        "{2}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DamageAllCreatures(1)],
        }],
    ),
    CardDef::spell(
        "38b6ac26-651f-4557-a993-7a65c5ddf35f",
        "Desert Twister",
        "{4}{G}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Permanent,
            }],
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
        "7ac43e16-8b14-46f2-877a-600ea918766b",
        "Disenchant",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    CardDef::spell(
        "7debd8f7-2f34-4fdd-8eb6-fa8f9d2a60e8",
        "Disentomb",
        "{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
    CardDef::spell(
        "fea6aa2b-d466-4844-b174-796adab9cce3",
        "Disfigure",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -2,
                toughness: -2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "95b57eec-ecb3-408c-b938-7d3a34602cc5",
        "Dismiss",
        "{2}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Counter {
                    target: TargetKind::Spell,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "17965a3c-92b4-4f01-b076-e40c567eed33",
        "Disorient",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -7,
                toughness: 0,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "c000a02f-6b7e-4925-a938-59e645e980d7",
        "Disrupt",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::CounterUnlessPays {
                    amount: 1,
                    target: TargetKind::InstantOrSorcerySpell,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "cb3b35b8-f321-46d8-a441-6b9a6efa9021",
        "Divination",
        "{2}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(2)],
        }],
    ),
    CardDef::spell(
        "b525f824-fcce-48cc-887d-98d4058b1d31",
        "Dosan's Oldest Chant",
        "{4}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::GainLife(6), Effect::Draw(1)],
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
        "6533b4c3-4489-4bf5-8aaa-d032312d311d",
        "Drag Under",
        "{2}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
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
        "041afd23-1ecc-4cca-9244-fe42203ad689",
        "Dramatic Rescue",
        "{W}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "69f752d3-3f42-4275-be09-d257c89da70d",
        "Dromar's Charm",
        "{W}{U}{B}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::GainLife(5)],
                &[Effect::Counter {
                    target: TargetKind::Spell,
                }],
                &[Effect::Pump {
                    power: -2,
                    toughness: -2,
                    target: TargetKind::Creature,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "31420a65-5f13-4ae9-8d45-2531ee2771e8",
        "Drown in Shapelessness",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Bounce {
                target: TargetKind::Creature,
            }],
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
        "10d3d239-1e16-4a23-9098-ee67d32e0208",
        "Elven Cache",
        "{2}{G}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCard,
            }],
        }],
    ),
    CardDef::spell(
        "6a9eb72b-9ae2-4b64-bbb9-187446b5fd2f",
        "Ember Shot",
        "{6}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "3ba16fbf-2d44-4337-87cb-6ff6b84a258a",
        "Emerge from the Cocoon",
        "{4}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::ReturnFromGraveyardToBattlefield {
                    target: TargetKind::GraveyardCreatureCard,
                },
                Effect::GainLife(3),
            ],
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
        "21df7db7-c23b-4dca-b9c8-c785d7007285",
        "Enhanced Awareness",
        "{4}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 3, discard: 1 }],
        }],
    ),
    CardDef::spell(
        "cf5479c7-9e46-4a57-abe7-8cc670de89e4",
        "Enter the Enigma",
        "{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::CantBeBlocked {
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "46b394fc-a99c-44e7-9226-da0699167541",
        "Environmental Sciences",
        "{2}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::SearchLand {
                    count: 1,
                    tapped: false,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Hand,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "184c18b6-40e2-4f7f-a3bb-49bc695b68ec",
        "Eriette's Lullaby",
        "{1}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::TappedCreature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "62add4fe-c19e-40bd-82f6-cb1307a331b1",
        "Esper Charm",
        "{W}{U}{B}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Destroy {
                    target: TargetKind::Enchantment,
                }],
                &[Effect::Draw(2)],
                &[Effect::Discard {
                    count: 2,
                    scope: DiscardScope::TargetPlayer,
                }],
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
        "f47dd220-6193-4e31-a1df-591b6424ad27",
        "Ethereal Guidance",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 2,
                toughness: 1,
                controller_only: true,
            }],
        }],
    ),
    CardDef::spell(
        "62ba90b8-3a30-4058-b8d3-72900b1f4fe0",
        "Eviscerate",
        "{3}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "723d21cb-f506-4ad4-89d8-ecfdaed5952f",
        "Evolution Charm",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::SearchLand {
                    count: 1,
                    tapped: false,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Hand,
                }],
                &[Effect::ReturnFromGraveyard {
                    target: TargetKind::GraveyardCreatureCard,
                }],
                &[Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "b86c0628-0b61-44f2-91cc-1c3c309631ce",
        "Expedite",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Haste,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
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
        "b307af89-1890-4fac-a12e-f8a678f1101f",
        "Eye of Nowhere",
        "{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Bounce {
                target: TargetKind::Permanent,
            }],
        }],
    ),
    CardDef::spell(
        "3f9e5402-690f-497d-ada3-aa41fa900fdd",
        "Eyes of the Beholder",
        "{4}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -11,
                toughness: -11,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "44e49332-b1e1-4b88-b508-516b55c67a1d",
        "Fabricate",
        "{2}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLibrary {
                count: 1,
                filter: LibraryFilter::Artifact,
            }],
        }],
    ),
    CardDef::spell(
        "f8900f91-cb17-4f99-a5ce-15819369beb8",
        "Failed Inspection",
        "{2}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Counter {
                    target: TargetKind::Spell,
                },
                Effect::DrawThenDiscard { draw: 1, discard: 1 },
            ],
        }],
    ),
    CardDef::spell(
        "64f42848-963b-4b16-aeec-66d0f349758b",
        "Fall of the Gavel",
        "{3}{W}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Counter {
                    target: TargetKind::Spell,
                },
                Effect::GainLife(5),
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
        "dde15e36-ad2d-4438-9b51-78a04bc80779",
        "Farseek",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::PlainsIslandSwampMountain,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "967aa636-a11d-4c5c-ba85-648734b295c2",
        "Fatal Fumes",
        "{3}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -4,
                toughness: -2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "c96ac326-de44-470b-a592-a4c2a052c091",
        "Fell",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "c957bbb7-0322-46d1-89e1-1a59515b3b1b",
        "Feral Ferocity",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 4,
                target: TargetKind::Creature,
            }],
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
        "67f36a25-3692-4f2e-a25e-84b90656e6a4",
        "Fiery Intervention",
        "{4}{R}",
        Kind::Sorcery,
        &[Ability::Modal {
            modes: &[
                &[Effect::Damage {
                    amount: 5,
                    target: TargetKind::Creature,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "99f3744a-71c4-4a54-9e1c-92420526b792",
        "Final Revels",
        "{4}{B}",
        Kind::Sorcery,
        &[Ability::Modal {
            modes: &[
                &[Effect::PumpAll {
                    power: 2,
                    toughness: 0,
                    controller_only: false,
                }],
                &[Effect::PumpAll {
                    power: 0,
                    toughness: -2,
                    controller_only: false,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "5fab4a7e-ef8a-4f38-b659-5598a2ead833",
        "Fists of the Anvil",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 0,
                target: TargetKind::Creature,
            }],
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
        "a2acae67-5238-40bb-a173-6fc858264a6c",
        "Flatten",
        "{3}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -4,
                toughness: -4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "c0b86a7b-4912-43a7-ab89-c3432385baa1",
        "Fleeting Distraction",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -1,
                    toughness: -0,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "b57c3674-9a31-4418-b306-e6b0a2514d8f",
        "Flowstone Infusion",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 2,
                toughness: -2,
                target: TargetKind::Creature,
            }],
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
        "97a6c6c9-dd26-4ce7-850f-0b3fc49245bd",
        "Force Spike",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 1,
                target: TargetKind::Spell,
            }],
        }],
    ),
    CardDef::spell(
        "b47af529-6ba1-4900-a6f6-7647c9632e11",
        "Fortify",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::PumpAll {
                    power: 2,
                    toughness: 0,
                    controller_only: true,
                }],
                &[Effect::PumpAll {
                    power: 0,
                    toughness: 2,
                    controller_only: true,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "03bce9a7-6215-43ff-b4d0-55f96f683aba",
        "Frenzied Tilling",
        "{3}{R}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Land,
                },
                Effect::SearchLand {
                    count: 1,
                    tapped: true,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                },
            ],
        }],
    ),
    CardDef::spell(
        "a3f6baa5-666d-40b0-82e8-b0df10ff3cdd",
        "Fungal Infection",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -1,
                    toughness: -1,
                    target: TargetKind::Creature,
                },
                Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                },
            ],
        }],
    ),
    CardDef::spell(
        "c23cdb0e-2684-4ad1-b7dd-e355e3e9a221",
        "Galestrike",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::TappedCreature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "fd1f95bf-48ea-455a-8a6c-0249b11c8900",
        "Giant Growth",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 3,
                toughness: 3,
                target: TargetKind::Creature,
            }],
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
        "fe1ab8db-3994-4b6d-9eaf-75243a78b715",
        "Glimmerburst",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Draw(2),
                Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                },
            ],
        }],
    ),
    CardDef::spell(
        "f8672cfd-e34b-4587-9e24-015e03c7574d",
        "Glorious Charge",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 1,
                toughness: 1,
                controller_only: true,
            }],
        }],
    ),
    CardDef::spell(
        "e4ed67f0-85cc-4b1d-b745-e13e5bea3397",
        "Go Forth",
        "{G}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::SearchLand {
                    count: 1,
                    tapped: false,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Hand,
                }],
                &[Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                }],
            ],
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
        "7737b578-8ae3-4846-b508-93ef40f25244",
        "Grasp of Darkness",
        "{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -4,
                toughness: -4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "20332354-a294-4448-a66f-533e6b546df6",
        "Grixis Charm",
        "{U}{B}{R}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Bounce {
                    target: TargetKind::Permanent,
                }],
                &[Effect::Pump {
                    power: -4,
                    toughness: -4,
                    target: TargetKind::Creature,
                }],
                &[Effect::PumpAll {
                    power: 2,
                    toughness: 0,
                    controller_only: true,
                }],
            ],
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
        "4e9c9e24-7f41-402c-b346-e553cee90c58",
        "Harmonize",
        "{2}{G}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(3)],
        }],
    ),
    CardDef::spell(
        "9a26559c-0ac5-42a7-b6ac-b39938c31026",
        "Healing Hands",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::LifeToTarget { amount: 4, gain: true }, Effect::Draw(1)],
        }],
    ),
    CardDef::spell(
        "64164d1b-75f4-456e-a717-90ce554dc16c",
        "Hell Swarm",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: -1,
                toughness: 0,
                controller_only: false,
            }],
        }],
    ),
    CardDef::spell(
        "99b56515-f688-495c-b721-2b9abc6628c2",
        "Heroes' Reunion",
        "{G}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::LifeToTarget { amount: 7, gain: true }],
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
        "d0b4e925-1d59-41a1-bc06-9982695d778f",
        "Honor",
        "{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::AddCounter {
                    count: 1,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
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
        "b7107b11-308e-4eb1-b16f-1fe92ecfe903",
        "Howling Fury",
        "{2}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 0,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "1fd4dacb-912e-4e54-ab60-16a5262d0fbb",
        "Hydrosurge",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -5,
                toughness: 0,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "f06edd53-f3ac-44b0-a087-5670ba8f0fa5",
        "Idyllic Tutor",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLibrary {
                count: 1,
                filter: LibraryFilter::Enchantment,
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
        "dfa0c4f7-3497-467d-9453-104fb4b5a0f3",
        "Impale",
        "{2}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "a76ee318-8126-4ebf-884d-8369ae8726ac",
        "Implode",
        "{4}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Land,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "332cd61d-b9b9-4214-bb2d-3073e12911fc",
        "Infest",
        "{1}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: -2,
                toughness: -2,
                controller_only: false,
            }],
        }],
    ),
    CardDef::spell(
        "c549b817-8ad6-44d0-9761-5e4ff9e62c71",
        "Infiltrate",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CantBeBlocked {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "fcf1c8b3-5504-477a-8cf0-5a30dbf54075",
        "Infuriate",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 3,
                toughness: 2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "95233b5e-9401-4d6d-8ec4-959ca22270ff",
        "Inspiration",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DrawToTarget(2)],
        }],
    ),
    CardDef::spell(
        "9f17e624-219a-4e76-bfe0-f49c9ddd4a6d",
        "Inspired Charge",
        "{2}{W}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 2,
                toughness: 1,
                controller_only: true,
            }],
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
        "7213d9e1-e9c6-45d8-bb7f-336c41e7b6f7",
        "Invoke the Divine",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::GainLife(4),
            ],
        }],
    ),
    CardDef::spell(
        "47c25e41-f43c-4447-81b5-b9631448bd29",
        "It'll Quench Ya!",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 2,
                target: TargetKind::Spell,
            }],
        }],
    ),
    CardDef::spell(
        "15af0592-a1cb-4b1e-b051-dde978939706",
        "Izzet Charm",
        "{U}{R}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::CounterUnlessPays {
                    amount: 2,
                    target: TargetKind::NoncreatureSpell,
                }],
                &[Effect::Damage {
                    amount: 2,
                    target: TargetKind::Creature,
                }],
                &[Effect::DrawThenDiscard { draw: 2, discard: 2 }],
            ],
        }],
    ),
    CardDef::spell(
        "ad4932ba-e272-4f22-89f5-a6153ca570b5",
        "Jace's Ingenuity",
        "{3}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Draw(3)],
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
        "2edd7be9-9334-4684-b642-1aaf2000e054",
        "Jump",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::Flying,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "4ab1601c-634c-4f21-8926-ba3cb92008c1",
        "Keep Out",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Damage {
                    amount: 4,
                    target: TargetKind::TappedCreature,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Enchantment,
                }],
            ],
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
        "90c423cc-1264-4067-9c50-e7c88c68ef2d",
        "Kodama's Reach",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 2,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Split,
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
        "753434b3-8a58-4b4b-94f8-1b33c0ce92bf",
        "Lace with Moonglove",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Deathtouch,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "e8701682-5b74-4855-adcf-7a1cf0c8cb41",
        "Languish",
        "{2}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: -4,
                toughness: -4,
                controller_only: false,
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
        "af3da2c6-29ed-4563-8bae-d1cc05df8897",
        "Lash of Malice",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 2,
                toughness: -2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "ba32cf1f-375c-4cc5-9963-c4f9510e3b39",
        "Lash of the Whip",
        "{4}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -4,
                toughness: -4,
                target: TargetKind::Creature,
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
        "6d9c8d6b-b49f-4777-baa3-6381a624e3c6",
        "Last Gasp",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -3,
                toughness: -3,
                target: TargetKind::Creature,
            }],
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
        "42018b2d-b8db-4d37-b42f-15ee0d1a22ee",
        "Lay of the Land",
        "{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: false,
                filter: LandFilter::Basic,
                destination: LandDestination::Hand,
            }],
        }],
    ),
    CardDef::spell(
        "22061b5e-81d3-4c7f-ab39-7ee719c13cef",
        "Lay Waste",
        "{3}{R}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Destroy {
                    target: TargetKind::Land,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "0841423d-7a27-4bc5-9ac2-0ba47648c6f1",
        "Leap",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "032f6c5a-8d88-4a55-a54b-28df42d801e1",
        "Legion's Judgment",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::CreaturePowerAtLeast(4),
            }],
        }],
    ),
    CardDef::spell(
        "32bd3acd-aa62-4708-9336-e3430fd0e541",
        "Lich's Caress",
        "{3}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    CardDef::spell(
        "5607e6b2-ae16-4783-9054-71adcde71e2e",
        "Light of Hope",
        "{W}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::GainLife(4)],
                &[Effect::Destroy {
                    target: TargetKind::Enchantment,
                }],
                &[Effect::AddCounter {
                    count: 1,
                    target: TargetKind::Creature,
                }],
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
        "cd81e438-e38f-42a1-b677-202dbcb3837c",
        "Live or Die",
        "{3}{B}{B}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::ReturnFromGraveyardToBattlefield {
                    target: TargetKind::GraveyardCreatureCard,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Creature,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "7b9bb2c6-f1a6-42c3-a7cb-3a1a46854c9b",
        "Magnify",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 1,
                toughness: 1,
                controller_only: false,
            }],
        }],
    ),
    CardDef::spell(
        "179236d9-6fe2-4db6-bdfb-f851e8d531a2",
        "Mana Leak",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 3,
                target: TargetKind::Spell,
            }],
        }],
    ),
    CardDef::spell(
        "9ae707d5-d81d-4320-b947-6016dc188898",
        "Mana Tithe",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 1,
                target: TargetKind::Spell,
            }],
        }],
    ),
    CardDef::spell(
        "c8c65bf9-cbab-45ee-9c6e-f8ee832dbe61",
        "Marsh Gas",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: -2,
                toughness: 0,
                controller_only: false,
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
        "90b34a03-3270-412c-90ca-03c1b3e61222",
        "Maw of the Mire",
        "{4}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Land,
                },
                Effect::GainLife(4),
            ],
        }],
    ),
    CardDef::spell(
        "1f343724-6ecd-494f-8bfc-93676af4e173",
        "Mental Note",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Mill {
                    count: 2,
                    scope: MillScope::Controller,
                },
                Effect::Draw(1),
            ],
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
        "438a324b-cf3e-4a0f-95c4-cd548586f7e5",
        "Might of Oaks",
        "{3}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 7,
                toughness: 7,
                target: TargetKind::Creature,
            }],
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
        "833a8604-92d5-443b-9bc0-bd91c973ef07",
        "Mind Rot",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Discard {
                count: 2,
                scope: DiscardScope::TargetPlayer,
            }],
        }],
    ),
    CardDef::spell(
        "55d3fad5-a12a-4b41-9c7b-c1af5e0b5ca8",
        "Mindstatic",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 6,
                target: TargetKind::Spell,
            }],
        }],
    ),
    CardDef::spell(
        "033afbd5-9937-4957-98ba-48e469a490bb",
        "Miscast",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 3,
                target: TargetKind::InstantOrSorcerySpell,
            }],
        }],
    ),
    CardDef::spell(
        "5b68df55-c451-4d47-8502-762703308242",
        "Moment of Craving",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -2,
                    toughness: -2,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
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
        "ac6094b6-d700-47e4-aed6-4d406018ec60",
        "Moment of Triumph",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "7e5a2687-af7a-42ad-8938-f3534c7da222",
        "Monstrous Growth",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 4,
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
        "1f29d9e4-3100-43cb-9723-7d5c23f89b12",
        "Murder",
        "{1}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "b8614b00-bf12-464e-8d13-61310e265ccb",
        "Natural Connection",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "84dcd314-f4d2-461e-a66e-7b1d8f141879",
        "Natural End",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    CardDef::spell(
        "983874b1-3179-4ac6-a4f3-efa133331c6f",
        "Natural Spring",
        "{3}{G}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::LifeToTarget { amount: 8, gain: true }],
        }],
    ),
    CardDef::spell(
        "390c40ba-2464-44ae-8d67-93c72ab3c425",
        "Naturalize",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    CardDef::spell(
        "6a55cafa-cb5c-482c-b3c9-1b1f4f0c698d",
        "Nature's Lore",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: false,
                filter: LandFilter::Forest,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "6666b95e-80de-4bf7-bae6-8a7e991b38ad",
        "Nature's Spiral",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardPermanentCard,
            }],
        }],
    ),
    CardDef::spell(
        "2569173f-df5e-4518-9fb3-f972210595df",
        "Nausea",
        "{1}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: -1,
                toughness: -1,
                controller_only: false,
            }],
        }],
    ),
    CardDef::spell(
        "0597dd97-fe6f-4e74-88e5-35528ada0140",
        "Nourish",
        "{G}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(6)],
        }],
    ),
    CardDef::spell(
        "260fe443-ca03-42b1-bcee-86e5173c1aaf",
        "Offering to Asha",
        "{2}{W}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::CounterUnlessPays {
                    amount: 4,
                    target: TargetKind::Spell,
                },
                Effect::GainLife(4),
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
        "2237063a-2c2a-44fc-9103-c6e5db171ae5",
        "Opportunity",
        "{4}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DrawToTarget(4)],
        }],
    ),
    CardDef::spell(
        "ae075e71-d33d-4d6c-b4a5-0b47dd6fd196",
        "Overkill",
        "{2}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 0,
                toughness: -9999,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "046fd4b1-d3a4-4859-a0d4-0e8341e6c6c7",
        "Path of Anger's Flame",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 2,
                toughness: 0,
                controller_only: true,
            }],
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
        "7507afc4-f504-4eb2-a86d-f99bc2860838",
        "Phytoburst",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 5,
                toughness: 5,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "c4628454-65f0-4cf7-82b5-3c33e0b3a705",
        "Pilfered Plans",
        "{1}{U}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Mill {
                    count: 2,
                    scope: MillScope::TargetPlayer,
                },
                Effect::Draw(2),
            ],
        }],
    ),
    CardDef::spell(
        "07956edf-34c1-4218-9784-ddbca13e380c",
        "Playful Shove",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "1d1d6d76-f399-475a-b5cd-544bd7c6d967",
        "Plea for Guidance",
        "{5}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLibrary {
                count: 2,
                filter: LibraryFilter::Enchantment,
            }],
        }],
    ),
    CardDef::spell(
        "5469e696-bbf1-43e3-9c25-fe089b36caed",
        "Plummet",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::FlyingCreature,
            }],
        }],
    ),
    CardDef::spell(
        "3de4bf10-a502-4748-9118-5459684542a7",
        "Poison the Blade",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Deathtouch,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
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
        "2fe82bbf-9b92-4684-a42d-fbc50c4c5903",
        "Pressure Point",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Tap {
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "862fded6-e474-4b20-86d8-fd9af5f25b1a",
        "Professor's Warning",
        "{B}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::AddCounter {
                    count: 1,
                    target: TargetKind::Creature,
                }],
                &[Effect::GrantKeyword {
                    keyword: Keyword::Indestructible,
                    target: TargetKind::Creature,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "016afdaa-29bf-4690-bdfe-9074087a191c",
        "Pull Under",
        "{5}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -5,
                toughness: -5,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "4391b0af-2f26-4a45-9e2a-5bd8e9838107",
        "Pyroclasm",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DamageAllCreatures(2)],
        }],
    ),
    CardDef::spell(
        "028ad74f-8366-4c14-b532-63fa892f5784",
        "Qilin's Blessing",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 2,
                toughness: 2,
                target: TargetKind::Creature,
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
        "1779a6c5-147d-4632-b1d9-95e89a64dc2c",
        "Quench",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 2,
                target: TargetKind::Spell,
            }],
        }],
    ),
    CardDef::spell(
        "2d4f0bc7-da7c-4749-a24c-b01f3eb5860c",
        "Quick Study",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Draw(2)],
        }],
    ),
    CardDef::spell(
        "ecd4d7cd-12a9-49f2-912d-2a6024112d13",
        "Quiet Purity",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Enchantment,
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
        "da367981-9d6f-419f-9f58-f969b6183336",
        "Rain of Revelation",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 3, discard: 1 }],
        }],
    ),
    CardDef::spell(
        "5811f4ee-f352-4b41-8f56-da0cb7f3f11b",
        "Rain of Tears",
        "{1}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Land,
            }],
        }],
    ),
    CardDef::spell(
        "4950c3c2-80c1-4447-ac38-cf40f76b9545",
        "Raise Dead",
        "{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCreatureCard,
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
        "099c081d-06ae-4ca5-ab3b-f70d01509258",
        "Rampant Growth",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "b55c31d1-6b05-4ea1-a444-51ad57ebcfa0",
        "Ray of Dissolution",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Enchantment,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    CardDef::spell(
        "0b6d5d29-4f38-4229-ac50-c4fa97fcc536",
        "Reach Through Mists",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Draw(1)],
        }],
    ),
    CardDef::spell(
        "c9bafe19-3bd6-4da0-b3e5-e0b89262504c",
        "Rebellious Strike",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "f127214f-3e91-4988-b593-1568d0ae1718",
        "Recollect",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCard,
            }],
        }],
    ),
    CardDef::spell(
        "f2f4e0a8-7af7-4422-a964-c19503692ba6",
        "Recover",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::ReturnFromGraveyard {
                    target: TargetKind::GraveyardCreatureCard,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "35c78973-f2ae-4c76-802f-793d1022fcbd",
        "Refocus",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Untap {
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "f60e2ac4-f21f-4232-abc8-db078472408b",
        "Refurbish",
        "{3}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyardToBattlefield {
                target: TargetKind::GraveyardArtifactCard,
            }],
        }],
    ),
    CardDef::spell(
        "b3ef9271-f16e-4912-9e92-75c3777b4102",
        "Refute",
        "{1}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Counter {
                    target: TargetKind::Spell,
                },
                Effect::DrawThenDiscard { draw: 1, discard: 1 },
            ],
        }],
    ),
    CardDef::spell(
        "b7aba8e0-34e7-43ec-bce5-b6b472daa841",
        "Regress",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Bounce {
                target: TargetKind::Permanent,
            }],
        }],
    ),
    CardDef::spell(
        "d771fc5d-b9a1-4637-8241-3f54616b64af",
        "Regrowth",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCard,
            }],
        }],
    ),
    CardDef::spell(
        "c5f0f0cb-5f77-4887-a5be-463d5e5c47c6",
        "Relearn",
        "{1}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardInstantOrSorceryCard,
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
        "6062f91d-7ef0-4417-b5af-f4ee2105e559",
        "Renegade Tactics",
        "{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::CantBlock {
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "4dc7777b-6e9e-4889-91da-fb5283340fa1",
        "Repulse",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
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
        "3546b93b-a7d1-451d-a369-22cc8ddcd00d",
        "Restore with Empathy",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::ReturnFromGraveyard {
                    target: TargetKind::GraveyardPermanentCard,
                },
                Effect::GainLife(4),
            ],
        }],
    ),
    CardDef::spell(
        "ecf47c52-4065-4b81-acdc-878e74767bba",
        "Resupply",
        "{5}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(6), Effect::Draw(1)],
        }],
    ),
    CardDef::spell(
        "a176b295-9406-4d6b-b15c-e81a72e66874",
        "Resurrection",
        "{2}{W}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyardToBattlefield {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
    CardDef::spell(
        "1841e615-fdcd-4187-bd69-d07abde0e1ae",
        "Return to Battle",
        "{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCreatureCard,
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
        "a5ae9732-9332-4f53-8608-52ecea32c5d2",
        "Revitalize",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(3), Effect::Draw(1)],
        }],
    ),
    CardDef::spell(
        "9a2b2de2-7427-42df-b6ad-b159a0f6a13a",
        "Reviving Dose",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(3), Effect::Draw(1)],
        }],
    ),
    CardDef::spell(
        "6ea63dad-6afe-464e-ab19-fabd9709c6f9",
        "Revolutionary Rebuff",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 2,
                target: TargetKind::NonartifactSpell,
            }],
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
        "f52cb325-4f16-4cf3-9999-feafe0fde8c2",
        "Righteous Charge",
        "{1}{W}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 2,
                toughness: 2,
                controller_only: true,
            }],
        }],
    ),
    CardDef::spell(
        "660ec88f-2063-404a-853e-c985e21d17b0",
        "Rise Again",
        "{4}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyardToBattlefield {
                target: TargetKind::GraveyardCreatureCard,
            }],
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
        "691c0acb-1882-482f-9513-e7d010cc1d15",
        "Ritual of Rejuvenation",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(4), Effect::Draw(1)],
        }],
    ),
    CardDef::spell(
        "73142844-de7c-4427-8183-c2281bde6449",
        "Ritual of Restoration",
        "{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardArtifactCard,
            }],
        }],
    ),
    CardDef::spell(
        "3f1a80c4-8119-437d-bf5b-549c5679c90a",
        "Rollick of Abandon",
        "{3}{R}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 2,
                toughness: -2,
                controller_only: false,
            }],
        }],
    ),
    CardDef::spell(
        "37b2fb23-f8b5-4f83-9b29-b18507acaa1a",
        "Runeboggle",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::CounterUnlessPays {
                    amount: 1,
                    target: TargetKind::Spell,
                },
                Effect::Draw(1),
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
        "bcdd5e1c-47db-4960-860c-2af14b734b59",
        "Sacred Nectar",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(4)],
        }],
    ),
    CardDef::spell(
        "880e071a-6d6c-41c4-b2eb-c9e6626d0c7f",
        "Sanctify",
        "{1}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::GainLife(3),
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
        "cae56fef-b661-4bc5-b9a1-3871ae06e491",
        "Sarkhan's Resolve",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                }],
                &[Effect::Destroy {
                    target: TargetKind::FlyingCreature,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "6a9d4e11-ce2e-445a-9536-756a6687d6d7",
        "Scare Tactics",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 1,
                toughness: 0,
                controller_only: true,
            }],
        }],
    ),
    CardDef::spell(
        "1c2852c9-d566-4824-836a-2f4c7a5148a1",
        "Scatter Ray",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 4,
                target: TargetKind::ArtifactOrCreatureSpell,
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
        "0fb03437-32cf-4c97-bf91-ea8b2ad3f964",
        "Scorpion's Sting",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -3,
                toughness: -3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "3f070430-59d6-462f-9f04-306ffc2ae01b",
        "Scrap",
        "{2}{R}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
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
        "cf7df82f-937a-443f-813f-2bcc6944c5c0",
        "Sephiroth's Intervention",
        "{3}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "0e27503e-059e-4c44-a817-678e67254111",
        "Serpent's Gift",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::Deathtouch,
                target: TargetKind::Creature,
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
        "e7847ba5-e85e-417f-96c0-aef2e6f83994",
        "Shared Roots",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "929a41f7-f52d-4190-a80c-5ceb3e368a31",
        "Shatter",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Artifact,
            }],
        }],
    ),
    CardDef::spell(
        "d4b70c30-dbc9-4d30-81d8-b0bde9b626df",
        "Shield Wall",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 0,
                toughness: 2,
                controller_only: true,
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
        "ab95fe13-c09b-4eed-aeae-fb1c5b6eb476",
        "Shocking Grasp",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -2,
                    toughness: -0,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "1ab07387-a9f2-4325-804e-6383408644fd",
        "Show of Valor",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 2,
                toughness: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "db5460a0-1aae-45bf-a2aa-5b95fd29d06f",
        "Shrivel",
        "{1}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: -1,
                toughness: -1,
                controller_only: false,
            }],
        }],
    ),
    CardDef::spell(
        "4f9fb948-86fb-497b-98bf-1f69eac9901e",
        "Sift",
        "{3}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 3, discard: 1 }],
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
        "a084d0fb-8db2-4873-a2f9-e6e5fecdd38c",
        "Sinkhole",
        "{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Land,
            }],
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
        "860c0808-3ec1-4182-bf83-783720a02780",
        "Skyshroud Claim",
        "{3}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 2,
                tapped: false,
                filter: LandFilter::Forest,
                destination: LandDestination::Battlefield,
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
        "244831cc-6383-4daf-aeee-ea4893fdb4c2",
        "Slice in Twain",
        "{2}{G}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "40c39852-efd3-4a25-b33b-3c13dad96e7d",
        "Smash",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Artifact,
                },
                Effect::Draw(1),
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
        "9a13293d-89a7-400c-8309-9f62eeb4769c",
        "Smelt",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Artifact,
            }],
        }],
    ),
    CardDef::spell(
        "9c103163-31b7-4d25-aa2c-02ca082ee1bf",
        "Smite the Monstrous",
        "{3}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::CreaturePowerAtLeast(4),
            }],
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
        "3489930a-208d-4bb2-b200-58a0dd4f6e81",
        "Sokka's Sword Training",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "e30d14b8-b431-4764-9b30-f511bd40fd08",
        "Solemn Offering",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::GainLife(4),
            ],
        }],
    ),
    CardDef::spell(
        "7810eec1-9bb4-480f-9074-712ad9eb8fba",
        "Solidarity",
        "{3}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 0,
                toughness: 5,
                controller_only: true,
            }],
        }],
    ),
    CardDef::spell(
        "66c04ee2-c1e0-45fb-aaf5-1b4459df80fc",
        "Solve the Equation",
        "{2}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLibrary {
                count: 1,
                filter: LibraryFilter::InstantOrSorcery,
            }],
        }],
    ),
    CardDef::spell(
        "96b8f4be-9f4d-4373-8141-a03518ecd38a",
        "Soothing Balm",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::LifeToTarget { amount: 5, gain: true }],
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
    CardDef::spell(
        "3372d31f-7b7b-48a7-9b6c-49ba17f3be07",
        "Soul Read",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::CounterUnlessPays {
                    amount: 4,
                    target: TargetKind::Spell,
                }],
                &[Effect::Draw(2)],
            ],
        }],
    ),
    CardDef::spell(
        "860cb8af-a5f6-47e7-a34b-7b9f11ddc8c6",
        "Spectral Interference",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 4,
                target: TargetKind::ArtifactOrCreatureSpell,
            }],
        }],
    ),
    CardDef::spell(
        "8dd4374f-0301-4b2e-bc99-2cd19568cb3b",
        "Spell Pierce",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 2,
                target: TargetKind::NoncreatureSpell,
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
        "f6862d7a-04ee-48ac-a5b3-46a4e8694d5b",
        "Spring of Eternal Peace",
        "{3}{G}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(8)],
        }],
    ),
    CardDef::spell(
        "2e0b23a4-5868-4dd8-ae68-846934e1bd52",
        "Springsage Ritual",
        "{3}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::GainLife(4),
            ],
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
        "6859a5ba-1c1c-4631-bba8-f9900b827178",
        "Stab",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -2,
                toughness: -2,
                target: TargetKind::Creature,
            }],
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
        "b756ca13-b904-4510-9bbb-5bc2864abfbd",
        "Stand Up for Yourself",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::CreaturePowerAtLeast(3),
            }],
        }],
    ),
    CardDef::spell(
        "55c99486-ae64-4293-81fb-a4b02e8fcae6",
        "Start from Scratch",
        "{2}{R}",
        Kind::Sorcery,
        &[Ability::Modal {
            modes: &[
                &[Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "c1fafcb8-f1ee-4e76-bcfb-6aea4d49efc5",
        "Steadfastness",
        "{1}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 0,
                toughness: 3,
                controller_only: true,
            }],
        }],
    ),
    CardDef::spell(
        "d2334c10-fa96-4f8e-8187-c7ecc00cbac8",
        "Stone Rain",
        "{2}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Land,
            }],
        }],
    ),
    CardDef::spell(
        "300468ab-fbae-42ae-97bc-b08f795efa5c",
        "Strangling Spores",
        "{3}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -3,
                toughness: -3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "a638c9ba-45d6-4b50-a8ab-ef580a0a5d8e",
        "Sugar Rush",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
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
        "a6e750f9-ad86-4d60-98a3-78d11cd52cd1",
        "Survey the Wreckage",
        "{4}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Land,
                },
                Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                },
            ],
        }],
    ),
    CardDef::spell(
        "f11cd406-c6ae-4018-ae45-4e5577aa82ae",
        "Sweltering Suns",
        "{1}{R}{R}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::DamageAllCreatures(3)],
            },
            Ability::Cycling { cost: "{3}" },
        ],
    ),
    CardDef::spell(
        "5f49f136-7873-4050-a6d5-31b8bb4a525b",
        "Swift Response",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::TappedCreature,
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
        "4af17ae0-1035-4cb2-8974-98b377bfaa48",
        "Syphon Fuel",
        "{4}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -6,
                    toughness: -6,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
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
        "b39ac13b-f3fb-48c6-bb45-066149db371f",
        "Take Vengeance",
        "{1}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::TappedCreature,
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
        "80fbf729-00c0-4237-8294-c857f96364d3",
        "Tangletrap",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Damage {
                    amount: 5,
                    target: TargetKind::FlyingCreature,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "06ee017c-25ae-4668-8cfe-ae3b55e851aa",
        "Tar Snare",
        "{2}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -3,
                toughness: -2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "5841e5dd-2a4a-42b9-a04f-d7c5c4840d74",
        "Tarfire",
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
        "3ac987ac-3f81-4704-b42c-651f44670641",
        "Thassa's Bounty",
        "{5}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Draw(3),
                Effect::Mill {
                    count: 3,
                    scope: MillScope::TargetPlayer,
                },
            ],
        }],
    ),
    CardDef::spell(
        "eadffd6b-d707-4fc5-a600-44eb9124b195",
        "Thornado",
        "{2}{G}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Destroy {
                    target: TargetKind::FlyingCreature,
                }],
            },
            Ability::Cycling { cost: "{1}{G}" },
        ],
    ),
    CardDef::spell(
        "4afee6b3-55a4-44e5-b08c-85e0c813cd09",
        "Thought Scour",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Mill {
                    count: 2,
                    scope: MillScope::TargetPlayer,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "42acaa44-15d5-4760-9aa8-b44eda9ed98a",
        "Three Tragedies",
        "{3}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Discard {
                count: 3,
                scope: DiscardScope::TargetPlayer,
            }],
        }],
    ),
    CardDef::spell(
        "99bf792f-963e-4509-8d3c-7db129c6a77f",
        "Three Visits",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: false,
                filter: LandFilter::Forest,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "953f9001-17b2-4087-8d87-5dbaa6c48b16",
        "Throttle",
        "{4}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -4,
                toughness: -4,
                target: TargetKind::Creature,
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
        "909b765a-1a2b-403b-8842-657e0d482357",
        "Ticked Off",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::DoubleStrike,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "6a123f44-0a72-46d0-a73d-b4ab01b6c2df",
        "Tidings",
        "{3}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(4)],
        }],
    ),
    CardDef::spell(
        "46917de3-5e98-4dd6-8950-fc10338515df",
        "Titanic Growth",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "aed4cfec-5cea-4987-890e-825b2802e9f9",
        "Tome Scour",
        "{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Mill {
                count: 5,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    CardDef::spell(
        "bddd159a-6a42-465c-afcc-69ad6695f35a",
        "Touch of Brilliance",
        "{3}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(2)],
        }],
    ),
    CardDef::spell(
        "a5a0c915-92a9-4eb0-a02a-c1571b00761b",
        "Touch of Invisibility",
        "{3}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::CantBeBlocked {
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "9194c69d-c849-4c4a-976c-d1382bd5cf32",
        "Trailblazer",
        "{2}{G}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CantBeBlocked {
                target: TargetKind::Creature,
            }],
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
        "75d6eb18-a49d-4fa5-a333-78aafbc4abcb",
        "Triumphant Surge",
        "{3}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::CreaturePowerAtLeast(4),
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    CardDef::spell(
        "afbbb742-0317-4266-bcf5-cfea8d21f108",
        "Umezawa's Charm",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                }],
                &[Effect::Pump {
                    power: -1,
                    toughness: -1,
                    target: TargetKind::Creature,
                }],
                &[Effect::GainLife(2)],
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
        "b89deafd-cb7c-4da7-ab9b-8f795554a705",
        "Unhinge",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Discard {
                    count: 1,
                    scope: DiscardScope::TargetPlayer,
                },
                Effect::Draw(1),
            ],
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
        "a542b1f4-82f8-471a-b0a6-7ead9167da27",
        "Unnatural Speed",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::Haste,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "915c3d41-8de6-4289-b1dd-b8fac248df08",
        "Unnerve",
        "{3}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Discard {
                count: 2,
                scope: DiscardScope::EachOpponent,
            }],
        }],
    ),
    CardDef::spell(
        "ddad9f16-52d5-49de-82b0-b1a5294a9c44",
        "Unsummon",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Bounce {
                target: TargetKind::Creature,
            }],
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
        "974bf8cc-4259-48cc-8e7f-1580bb010d3f",
        "Vampire's Kiss",
        "{1}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::LifeToTarget { amount: 2, gain: false },
                Effect::GainLife(2),
                Effect::CreateBlood(2),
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
        "314e7a88-d721-490f-8b62-23ce58092be8",
        "Vengeance",
        "{3}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::TappedCreature,
            }],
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
        "ae2e7646-5a11-4aef-bd5c-6dc011c3d0b2",
        "Vindicate",
        "{1}{W}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Permanent,
            }],
        }],
    ),
    CardDef::spell(
        "72ad4c79-a85d-4fc6-95ab-5a6d6d667579",
        "Virtuous Charge",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 1,
                toughness: 1,
                controller_only: true,
            }],
        }],
    ),
    CardDef::spell(
        "0fbd7c20-d527-4d97-9630-896d5e7bf1de",
        "Vitalizing Wind",
        "{8}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 7,
                toughness: 7,
                controller_only: true,
            }],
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
        "8d90bd68-0521-4db3-b590-a4e007da9f2e",
        "Volcanic Upheaval",
        "{3}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Land,
            }],
        }],
    ),
    CardDef::spell(
        "3cc87c53-0612-42a7-9c32-f7d1adf246af",
        "Waking Nightmare",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Discard {
                count: 2,
                scope: DiscardScope::TargetPlayer,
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
        "8668e4af-ae89-4fab-8015-8dc643c6cd36",
        "Warrior's Charge",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 1,
                toughness: 1,
                controller_only: true,
            }],
        }],
    ),
    CardDef::spell(
        "09117d06-79e6-4f86-ba92-d1f8fe165147",
        "Warrior's Honor",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAll {
                power: 1,
                toughness: 1,
                controller_only: true,
            }],
        }],
    ),
    CardDef::spell(
        "04e57fc1-1633-447f-ae32-ad7da25a4177",
        "Weave Fate",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Draw(2)],
        }],
    ),
    CardDef::spell(
        "2f2359aa-9230-4519-b12e-ec395a8dd2a0",
        "Weight of Memory",
        "{3}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Draw(3),
                Effect::Mill {
                    count: 3,
                    scope: MillScope::TargetPlayer,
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
        "a74d1bf3-4630-4be0-af5f-590789d27a0c",
        "Whitesun's Passage",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(5)],
        }],
    ),
    CardDef::spell(
        "2b138167-8129-4109-a58b-af26c95577e4",
        "Wielding the Green Dragon",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "713a93a1-4442-4d5b-ad7a-136b87b5f7ab",
        "Wildwood Rebirth",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
    CardDef::spell(
        "a58e1c71-b0e1-4c03-97cc-330e3ef94e52",
        "Wing Snare",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::FlyingCreature,
            }],
        }],
    ),
    CardDef::spell(
        "7af28a5d-45dc-4e31-9009-5c0bd25a9032",
        "Winter's Grasp",
        "{1}{G}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Land,
            }],
        }],
    ),
    CardDef::spell(
        "b33d38fa-bbcf-4bcc-93a8-adbfd9c93faa",
        "Winter's Intervention",
        "{1}{B}",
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
        "b059cca0-2373-428b-a3a6-c8be5523c96f",
        "Withstand Death",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::Indestructible,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "d6b77692-08aa-40b6-b21b-c29a2dc87709",
        "Wring Flesh",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -3,
                toughness: -1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "7502ce01-b762-40fe-a064-c7b20b08a722",
        "Zap",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                },
                Effect::Draw(1),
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
        "dc798e6f-13c4-457c-b052-b7b65bc83cfe",
        "Zombify",
        "{3}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyardToBattlefield {
                target: TargetKind::GraveyardCreatureCard,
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
        "8d1ec351-5e70-4eb2-b590-6bff94ef8178",
        "Boltwave",
        "{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DamageEachOpponent(3)],
        }],
    ),
    CardDef::spell(
        "7a12e4d0-8471-46ac-85e4-a2ea5be8bf8f",
        "Breath of Malfegor",
        "{3}{B}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DamageEachOpponent(5)],
        }],
    ),
    CardDef::spell(
        "4f28e706-c488-4525-ad8a-977a5fa77f80",
        "Consider",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Surveil(1), Effect::Draw(1)],
        }],
    ),
    CardDef::spell(
        "dfdfe2a9-1323-4f15-b2ce-d8dd404b914d",
        "Sizzle",
        "{2}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DamageEachOpponent(3)],
        }],
    ),
    CardDef::spell(
        "c5b0255d-0dde-4a0c-b5fd-70ac4b72133e",
        "Super-Duper Death Ray",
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
        "462fe190-5264-42d8-bd27-23c5aa0c641f",
        "Deadly Visit",
        "{3}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::Surveil(2),
            ],
        }],
    ),
    CardDef::spell(
        "2975ce11-589a-4da8-a016-854bbaeb869c",
        "Magma Jet",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 2,
                    target: TargetKind::Any,
                },
                Effect::Scry(2),
            ],
        }],
    ),
    CardDef::spell(
        "aadc1809-d6bb-455c-b6ce-dd11521808b6",
        "Memory Drain",
        "{2}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Counter {
                    target: TargetKind::Spell,
                },
                Effect::Scry(2),
            ],
        }],
    ),
    CardDef::spell(
        "77a43413-3ab0-4ef6-83de-192a11d48f00",
        "Blur",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Flicker {
                    target: TargetKind::CreatureYouControl,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "0863a19d-4511-4a78-98dd-d194afd1c39b",
        "Oracle's Restoration",
        "{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::Draw(1),
                Effect::GainLife(1),
            ],
        }],
    ),
    CardDef::spell(
        "eb58d7ba-ba86-433e-8f1e-3f492c380796",
        "Prying Eyes",
        "{4}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 4, discard: 2 }],
        }],
    ),
    CardDef::spell(
        "501599d6-1072-4124-b05d-01f96de153f3",
        "Hard Evidence",
        "{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::CreateToken {
                    power: 0,
                    toughness: 3,
                    count: 1,
                    keywords: &[],
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "821c4ab5-eb75-445a-bbec-e50af54dba7a",
        "Get the Point",
        "{3}{B}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "2c309b0d-94b4-405e-be6c-18b407323e51",
        "He's Dead, Jim",
        "{3}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::Surveil(1),
            ],
        }],
    ),
    CardDef::spell(
        "99fefa37-c876-4039-8cc4-4b2138181a1d",
        "Tel-Jilad Justice",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Artifact,
                },
                Effect::Scry(2),
            ],
        }],
    ),
    CardDef::spell(
        "7c35f4d5-2337-4ea0-a571-5a73e2d0d54a",
        "Compelling Argument",
        "{1}{U}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Mill {
                    count: 5,
                    scope: MillScope::TargetPlayer,
                }],
            },
            Ability::Cycling { cost: "{U}" },
        ],
    ),
    CardDef::spell(
        "c54a2256-673d-4d93-9e1d-7790bf254881",
        "Glimpse the Unthinkable",
        "{U}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Mill {
                count: 10,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    CardDef::spell(
        "037d6277-1fc3-41a4-ade6-7cca10535b0f",
        "Mind Sculpt",
        "{1}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Mill {
                count: 7,
                scope: MillScope::TargetOpponent,
            }],
        }],
    ),
    CardDef::spell(
        "edb8dc2a-ddce-48fa-b57e-0e57c87c6671",
        "Space-Time Anomaly",
        "{2}{W}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::MillAmount {
                count: Amount::YourLife,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    CardDef::spell(
        "74f92174-f38f-4623-a5f7-f5be7f7dcc9d",
        "Acrobatic Maneuver",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Flicker {
                    target: TargetKind::CreatureYouControl,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "71fde21d-ce4e-41b7-97d5-c982f90b84a0",
        "Caustic Rain",
        "{2}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::Land,
            }],
        }],
    ),
    CardDef::spell(
        "d1dd0e10-2ad7-467f-8d4b-c70b95bf2e9c",
        "Erase",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::Enchantment,
            }],
        }],
    ),
    CardDef::spell(
        "8e5b8580-9198-4735-83c1-289400c1d814",
        "Final Death",
        "{4}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "8f202f6b-710f-4376-a49c-e5f135b26eaf",
        "Final Reward",
        "{4}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "7bd4fc26-8351-4371-948b-f43346c3e771",
        "Revoke Existence",
        "{1}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    CardDef::spell(
        "6e47edb2-e43d-479f-a911-e72b67a06c3b",
        "Scour from Existence",
        "{7}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::Permanent,
            }],
        }],
    ),
    CardDef::spell(
        "1ae9d2f3-7a9f-433a-aa1f-14337ae6f9d4",
        "Banishing Betrayal",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::NonlandPermanent,
                },
                Effect::Surveil(1),
            ],
        }],
    ),
    CardDef::spell(
        "63420437-76a9-40cf-aedc-0ca1e73fcc0b",
        "Depths of Desire",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::Creature,
                },
                Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                },
            ],
        }],
    ),
    CardDef::spell(
        "2ff7c89c-41dc-4ac3-bbce-38ab86f435ea",
        "Disperse",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Bounce {
                target: TargetKind::NonlandPermanent,
            }],
        }],
    ),
    CardDef::spell(
        "049955c6-63f5-4f80-8c60-34c890f3c71a",
        "Leave in the Dust",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::NonlandPermanent,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "120f0fb0-4831-4759-b58c-05c4be90a4af",
        "Select for Inspection",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::TappedCreature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "9c99b239-50d2-4393-80ec-94dbfaa6ae70",
        "Unexplained Disappearance",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::Creature,
                },
                Effect::Surveil(1),
            ],
        }],
    ),
    CardDef::spell(
        "8a458474-d721-46d7-b487-6a47dc063cfd",
        "Unauthorized Exit",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::NonlandPermanent,
                },
                Effect::Surveil(1),
            ],
        }],
    ),
    CardDef::spell(
        "94efe426-0fb2-4a24-9b50-914e48105b57",
        "Void Snare",
        "{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Bounce {
                target: TargetKind::NonlandPermanent,
            }],
        }],
    ),
    CardDef::spell(
        "c55c60dc-40ed-4a36-9daa-702f79ffe818",
        "Voyage's End",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "a24b4cb6-cebb-428b-8654-74347a6a8d63",
        "Demonic Tutor",
        "{1}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLibrary {
                count: 1,
                filter: LibraryFilter::Any,
            }],
        }],
    ),
    CardDef::spell(
        "8de3fdf8-d55e-4ffc-8f8b-6314d4d467ce",
        "Explosive Vegetation",
        "{3}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 2,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "26858a53-1054-407a-b2a2-34a7c4ae0f10",
        "Ranger's Path",
        "{3}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 2,
                tapped: true,
                filter: LandFilter::Forest,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "ba496182-b249-40fa-8fdf-9823d521fcd9",
        "Untamed Wilds",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: false,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "8d7a4494-2ced-4405-9204-d2617961a1d6",
        "Bountiful Harvest",
        "{4}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::GainLifeAmount(Amount::CountControlled(Filter::Land))],
        }],
    ),
    CardDef::spell(
        "3b64755f-1381-4537-a12d-48da274993e6",
        "Collective Unconscious",
        "{4}{G}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DrawAmount(Amount::CountControlled(Filter::Creature))],
        }],
    ),
    CardDef::spell(
        "34e61e0f-d0f3-492a-92f1-36f72a91583a",
        "Get a Leg Up",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::PumpAmount {
                    power: Amount::CountControlled(Filter::Creature),
                    toughness: Amount::CountControlled(Filter::Creature),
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
        "bba50e47-2417-447f-b334-50ef0faecfae",
        "Hunger of the Nim",
        "{1}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAmount {
                power: Amount::CountControlled(Filter::Artifact),
                toughness: Amount::Fixed(0),
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "1e33847f-fa55-4b2e-9d88-9a9e118b5cc8",
        "Joyous Respite",
        "{3}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::GainLifeAmount(Amount::CountControlled(Filter::Land))],
        }],
    ),
    CardDef::spell(
        "eac1d5cd-6e62-4fa3-84ee-177d0312691b",
        "Might of the Masses",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAmount {
                power: Amount::CountControlled(Filter::Creature),
                toughness: Amount::CountControlled(Filter::Creature),
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "dfcf6849-4fac-41b9-8e70-dc77c4562a42",
        "Tidy Conclusion",
        "{3}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::GainLifeAmount(Amount::CountControlled(Filter::Artifact)),
            ],
        }],
    ),
    CardDef::spell(
        "8278069a-bd92-40ee-b7d5-e740dddb00fa",
        "Arachnoid Adaptation",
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
                    keyword: Keyword::Reach,
                    target: TargetKind::Creature,
                },
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "ec0c49ab-da04-4461-8440-d6c9086443c6",
        "Ornamental Courage",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Untap {
                    target: TargetKind::Creature,
                },
                Effect::Pump {
                    power: 1,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "5916d5e7-0825-4d72-82e4-1e4c86d1fafe",
        "Savage Surge",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "1dc24c93-2670-47c0-bb15-d1fff0fd19eb",
        "Spidery Grasp",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Untap {
                    target: TargetKind::Creature,
                },
                Effect::Pump {
                    power: 2,
                    toughness: 4,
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
        "4e934192-2ea3-48fe-a2a9-42c2ee9b22f7",
        "Vault Skyward",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                },
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "240e1466-bd02-423d-b829-234dcd2bfab2",
        "Battle Menu",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::CreateToken {
                    power: 2,
                    toughness: 2,
                    count: 1,
                    keywords: &[],
                }],
                &[Effect::Pump {
                    power: 0,
                    toughness: 4,
                    target: TargetKind::Creature,
                }],
                &[Effect::Destroy {
                    target: TargetKind::CreaturePowerAtLeast(4),
                }],
                &[Effect::GainLife(4)],
            ],
        }],
    ),
    CardDef::spell(
        "527dd5d4-5f72-40bb-8a9d-1f5ac3f81e2e",
        "Goblin Surprise",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::PumpAll {
                    power: 2,
                    toughness: 0,
                    controller_only: true,
                }],
                &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 2,
                    keywords: &[],
                }],
            ],
        }],
    ),
    CardDef::spell(
        "eda82e38-c1d4-4019-8f79-f91602d941b0",
        "Mishra's Onslaught",
        "{3}{R}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 2,
                    keywords: &[],
                }],
                &[Effect::PumpAll {
                    power: 2,
                    toughness: 0,
                    controller_only: true,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "3df10e9a-efb6-4945-9b1b-29200688702a",
        "Perils of the Past",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Pump {
                    power: 3,
                    toughness: 2,
                    target: TargetKind::Creature,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "68391b41-4a17-4450-a8ac-0ce8406fe8c1",
        "Reckless Air Strike",
        "{R}",
        Kind::Sorcery,
        &[Ability::Modal {
            modes: &[
                &[Effect::Damage {
                    amount: 3,
                    target: TargetKind::FlyingCreature,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "c6704458-6e9e-4795-a56d-25b68fbf9672",
        "You Find the Villains' Lair",
        "{1}{U}{U}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Counter {
                    target: TargetKind::Spell,
                }],
                &[Effect::DrawThenDiscard { draw: 2, discard: 2 }],
            ],
        }],
    ),
    CardDef::spell(
        "30c5fd8e-753a-45e1-bcdd-fb6e072ffbb0",
        "You See a Guard Approach",
        "{U}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Tap {
                    target: TargetKind::Creature,
                }],
                &[Effect::GrantKeyword {
                    keyword: Keyword::Hexproof,
                    target: TargetKind::CreatureYouControl,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "b69e7200-96ea-4455-83cc-0a497d56efe5",
        "You See a Pair of Goblins",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::PumpAll {
                    power: 2,
                    toughness: 0,
                    controller_only: true,
                }],
                &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 2,
                    keywords: &[],
                }],
            ],
        }],
    ),
    CardDef::spell(
        "df91979c-fb60-433b-8780-366ce1effd9c",
        "Jund Charm",
        "{B}{R}{G}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::ExileGraveyard {
                    scope: MillScope::TargetPlayer,
                }],
                &[Effect::DamageAllCreatures(2)],
                &[Effect::AddCounter {
                    count: 2,
                    target: TargetKind::Creature,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "bc10173d-25ff-4734-b8f2-84f94fe52b17",
        "Alley Evasion",
        "{W}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Pump {
                    power: 1,
                    toughness: 2,
                    target: TargetKind::CreatureYouControl,
                }],
                &[Effect::Bounce {
                    target: TargetKind::CreatureYouControl,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "d72ab698-de67-4ca8-8e42-b05346bf52fa",
        "Diabolic Intent",
        "{1}{B}",
        Kind::Sorcery,
        &[Ability::SpellWithCosts {
            effect: &[Effect::SearchLibrary {
                count: 1,
                filter: LibraryFilter::Any,
            }],
            kicker: None,
            bonus: &[],
            additional: Some(Additional::SacrificeCreature),
        }],
    ),
    CardDef::spell(
        "d650dd8c-edd8-44e4-ae95-aaaf84557a72",
        "Diabolic Tutor",
        "{2}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLibrary {
                count: 1,
                filter: LibraryFilter::Any,
            }],
        }],
    ),
    CardDef::spell(
        "ea751fe2-b64a-4265-8885-a9016b29b5b3",
        "Eladamri's Call",
        "{G}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::SearchLibrary {
                count: 1,
                filter: LibraryFilter::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "66b55e37-fcad-4d50-89d4-5d88269fee66",
        "Gaea's Bounty",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 2,
                tapped: false,
                filter: LandFilter::Forest,
                destination: LandDestination::Hand,
            }],
        }],
    ),
    CardDef::spell(
        "9474a32d-d846-41c9-9ef4-b4caf981cf12",
        "Nissa's Renewal",
        "{5}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::SearchLand {
                    count: 3,
                    tapped: true,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                },
                Effect::GainLife(7),
            ],
        }],
    ),
    CardDef::spell(
        "6244cbd8-8cc4-44a7-b11d-2ab159e92c02",
        "Seek the Horizon",
        "{3}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 3,
                tapped: false,
                filter: LandFilter::Basic,
                destination: LandDestination::Hand,
            }],
        }],
    ),
    CardDef::spell(
        "55174ab7-9f2e-42e5-a61b-57458cfd33f3",
        "Fade into Antiquity",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    CardDef::spell(
        "916d8aa5-158f-46f4-babe-981a391fd88b",
        "Ironwright's Cleansing",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    CardDef::spell(
        "9b2161d9-ad52-45a6-9be9-e7ff09ec8f5a",
        "Fate Forgotten",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    CardDef::spell(
        "3d409512-50b9-4a38-91b0-19ba25227992",
        "Wander Off",
        "{3}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "6d0dea1b-43dc-4e76-aabd-f12e121a78af",
        "Unmake",
        "{W/B}{W/B}{W/B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "1819a0af-0775-431d-9637-13f8f10830f5",
        "Utter End",
        "{2}{W}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::NonlandPermanent,
            }],
        }],
    ),
    CardDef::spell(
        "b4f38f7e-2369-48c9-9121-4b13c29ea869",
        "Artisan's Sorrow",
        "{3}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::Scry(2),
            ],
        }],
    ),
    CardDef::spell(
        "2ab0e660-86a3-4b92-82fa-77dcb5db947d",
        "Bake into a Pie",
        "{2}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::CreateFood(1),
            ],
        }],
    ),
    CardDef::spell(
        "80f334d2-d450-4a36-9b2e-ce81297b22e3",
        "Break Asunder",
        "{2}{G}{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "b4e0debd-0157-4a7f-ac84-b322a821d88e",
        "Contract Killing",
        "{3}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::CreateTreasure {
                    count: 2,
                    tapped: false,
                },
            ],
        }],
    ),
    CardDef::spell(
        "829af103-68b4-4a4b-94b4-d272b38e45cd",
        "Crack Open",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                },
            ],
        }],
    ),
    CardDef::spell(
        "094c2ac3-040f-41fe-9a37-c037d90baec0",
        "Expose to Daylight",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "9e0034dd-396e-46af-b931-0daa25da4406",
        "Hour of Defeat",
        "{3}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::Surveil(1),
            ],
        }],
    ),
    CardDef::spell(
        "9a17cbf6-3f38-4bc6-8448-881e19cffe06",
        "Nature's Chant",
        "{1}{G/W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    CardDef::spell(
        "8ace095a-3ea9-4121-8ffb-5b3612b96985",
        "Rubble Reading",
        "{3}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Land,
                },
                Effect::Scry(2),
            ],
        }],
    ),
    CardDef::spell(
        "55987bab-c24f-4261-b97e-f0ad4474b0a0",
        "Wilt",
        "{1}{G}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "2e0861a2-1858-47af-8154-20a977c2b298",
        "Mutagenic Growth",
        "{G/P}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 2,
                toughness: 2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "3fd2f8b3-62f3-4e52-ae17-dd0a61bc0e26",
        "Spatial Contortion",
        "{1}{C}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 3,
                toughness: -3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "3d286cf6-3e16-4941-9326-1818b1e06d69",
        "Dismember",
        "{1}{B/P}{B/P}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: -5,
                toughness: -5,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "ea51991c-1589-4c62-965b-5ae8d233520b",
        "Elemental Summoning",
        "{3}{U/R}{U/R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 4,
                toughness: 4,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "9964629e-d79e-46e4-b3fd-e7d1759cbc60",
        "Spectral Procession",
        "{2/W}{2/W}{2/W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 3,
                keywords: &[Keyword::Flying],
            }],
        }],
    ),
    CardDef::spell(
        "e7e7d174-eb7c-41ad-a241-cfbfdc71e3a7",
        "Mind Spring",
        "{X}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DrawX],
        }],
    ),
    CardDef::spell(
        "d90514aa-e356-4502-9e0e-76ab7644a07a",
        "Thoughtflare",
        "{3}{U}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 4, discard: 2 }],
        }],
    ),
    CardDef::spell(
        "00a0c686-f19d-41da-b46e-5cc99aac1ce8",
        "Overflowing Insight",
        "{4}{U}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DrawToTarget(7)],
        }],
    ),
    CardDef::spell(
        "fe3709a3-7a1b-4644-b1d5-e1ffef549f94",
        "Rejuvenate",
        "{3}{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::GainLife(6)],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "30d81da3-dc88-4cf7-ab9a-c8ade2cfa0e1",
        "Unburden",
        "{1}{B}{B}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Discard {
                    count: 2,
                    scope: DiscardScope::TargetPlayer,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "e319956e-982b-4bba-829a-67bf4ef79d74",
        "Absorb Vis",
        "{6}{B}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::LifeToTarget { amount: 4, gain: false }, Effect::GainLife(4)],
            },
            Ability::LandCycling { cost: "{1}{B}" },
        ],
    ),
    CardDef::spell(
        "8b16fbd8-fb62-4f75-92b3-a6295d95b327",
        "Massive Raid",
        "{1}{R}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DamageAmount {
                amount: Amount::CountControlled(Filter::Creature),
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "4f06b53f-ec82-4d7f-bee3-6ca04583f023",
        "Rumbling Rockslide",
        "{3}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DamageAmount {
                amount: Amount::CountControlled(Filter::Land),
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "e8c61bd1-4bf5-4c38-835d-2249f8e8d5d4",
        "Ground Assault",
        "{R}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DamageAmount {
                amount: Amount::CountControlled(Filter::Land),
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "9c111bf0-dedb-48eb-982c-f877120f12c3",
        "Stonefury",
        "{3}{R}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DamageAmount {
                amount: Amount::CountControlled(Filter::Land),
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "73503423-30d8-42bc-a697-6d986e4945c8",
        "Spiraling Embers",
        "{3}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DamageAmount {
                amount: Amount::CardsInYourHand,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "a1214fc4-26ac-4a57-b894-6fd634d4d4fd",
        "Outnumber",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DamageAmount {
                amount: Amount::CountControlled(Filter::Creature),
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "704743a8-27d6-4db9-8fe1-f65f5f3a955f",
        "Master the Way",
        "{3}{U}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Draw(1),
                Effect::DamageAmount {
                    amount: Amount::CardsInYourHand,
                    target: TargetKind::Any,
                },
            ],
        }],
    ),
    CardDef::spell(
        "df491512-ba8a-4ba5-ad42-338190201170",
        "Pierce the Sky",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 7,
                target: TargetKind::FlyingCreature,
            }],
        }],
    ),
    CardDef::spell(
        "3cce80d0-b937-4325-a603-1278c110f244",
        "Blossoming Defense",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Hexproof,
                    target: TargetKind::CreatureYouControl,
                },
            ],
        }],
    ),
    CardDef::spell(
        "82505754-a22f-4ae9-8efd-75eff17cbed6",
        "Double Cleave",
        "{1}{R/W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::DoubleStrike,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "079e979f-b618-4625-989c-e0ea5b61ed8a",
        "Overprotect",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Hexproof,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Indestructible,
                    target: TargetKind::CreatureYouControl,
                },
            ],
        }],
    ),
    CardDef::spell(
        "04a8a5b8-9743-4d1a-89e9-61bdf180b2e0",
        "Inkling Summoning",
        "{1}{W/B}{W/B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 2,
                toughness: 1,
                count: 1,
                keywords: &[Keyword::Flying],
            }],
        }],
    ),
    CardDef::spell(
        "74be6236-4095-419c-9927-fbd874df21f8",
        "Spirit Summoning",
        "{1}{R/W}{R/W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CreateToken {
                power: 3,
                toughness: 2,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
    CardDef::spell(
        "7618aa2d-d5b3-41e6-978f-2c8292f7f896",
        "Spectral Reserves",
        "{3}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 2,
                    keywords: &[Keyword::Flying],
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "48d97373-9b55-4eb7-99b6-8912f09bd0bb",
        "Pirate's Prize",
        "{3}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Draw(2),
                Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                },
            ],
        }],
    ),
    CardDef::spell(
        "c59e0004-1d6a-42a1-8ce4-31da2af2e1bf",
        "Muse's Encouragement",
        "{4}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::CreateToken {
                    power: 3,
                    toughness: 3,
                    count: 1,
                    keywords: &[Keyword::Flying],
                },
                Effect::Surveil(2),
            ],
        }],
    ),
    CardDef::spell(
        "c3b5b278-b883-4703-9bfa-bab5a6da4660",
        "Rise of Eagles",
        "{4}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::CreateToken {
                    power: 2,
                    toughness: 2,
                    count: 2,
                    keywords: &[Keyword::Flying],
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "3d6750dd-2303-493b-885d-1bfb5787b16c",
        "Imperial Oath",
        "{5}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::CreateToken {
                    power: 2,
                    toughness: 2,
                    count: 3,
                    keywords: &[Keyword::Vigilance],
                },
                Effect::Scry(3),
            ],
        }],
    ),
    CardDef::spell(
        "7cbb17af-e17e-438a-ad72-0c942e6706b6",
        "Deduce",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Draw(1), Effect::CreateClue(1)],
        }],
    ),
    CardDef::spell(
        "106b5c96-d1bd-433d-955e-ace0b60d3bc3",
        "Bone Splinters",
        "{B}",
        Kind::Sorcery,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Destroy {
                target: TargetKind::Creature,
            }],
            kicker: None,
            bonus: &[],
            additional: Some(Additional::SacrificeCreature),
        }],
    ),
    CardDef::spell(
        "55d50177-736a-44d6-a2a3-f6892d7037b3",
        "Spontaneous Combustion",
        "{1}{B}{R}",
        Kind::Instant,
        &[Ability::SpellWithCosts {
            effect: &[Effect::DamageAllCreatures(3)],
            kicker: None,
            bonus: &[],
            additional: Some(Additional::SacrificeCreature),
        }],
    ),
    CardDef::spell(
        "48a90779-008e-401f-9877-be0a935d2ccd",
        "Skulltap",
        "{1}{B}",
        Kind::Sorcery,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Draw(2)],
            kicker: None,
            bonus: &[],
            additional: Some(Additional::SacrificeCreature),
        }],
    ),
    CardDef::spell(
        "42ed35e9-51cd-468a-86a9-9412553cf50d",
        "Village Rites",
        "{B}",
        Kind::Instant,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Draw(2)],
            kicker: None,
            bonus: &[],
            additional: Some(Additional::SacrificeCreature),
        }],
    ),
    CardDef::spell(
        "91be6a06-9c36-45a3-a591-183cb5c0f800",
        "Vivisection",
        "{3}{U}",
        Kind::Sorcery,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Draw(3)],
            kicker: None,
            bonus: &[],
            additional: Some(Additional::SacrificeCreature),
        }],
    ),
    CardDef::spell(
        "1db55625-25a5-46eb-9d9c-9b3ed219359f",
        "Altar's Reap",
        "{1}{B}",
        Kind::Instant,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Draw(2)],
            kicker: None,
            bonus: &[],
            additional: Some(Additional::SacrificeCreature),
        }],
    ),
    CardDef::spell(
        "ee32f8ba-3547-4913-a555-d43ee2978ba9",
        "Wicked Reward",
        "{1}{B}",
        Kind::Instant,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 2,
                target: TargetKind::Creature,
            }],
            kicker: None,
            bonus: &[],
            additional: Some(Additional::SacrificeCreature),
        }],
    ),
    CardDef::spell(
        "97cb8431-f741-4b1b-bfa7-87d828fe99fb",
        "Fiery Conclusion",
        "{1}{R}",
        Kind::Instant,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Damage {
                amount: 5,
                target: TargetKind::Creature,
            }],
            kicker: None,
            bonus: &[],
            additional: Some(Additional::SacrificeCreature),
        }],
    ),
    CardDef::spell(
        "6633cab9-23f9-474e-96f1-ca7c0c67691c",
        "Late to Dinner",
        "{3}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::ReturnFromGraveyardToBattlefield {
                    target: TargetKind::GraveyardCreatureCard,
                },
                Effect::CreateFood(1),
            ],
        }],
    ),
    CardDef::spell(
        "46b7f493-1b57-4b07-8510-30703282f879",
        "Revive the Shire",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::ReturnFromGraveyard {
                    target: TargetKind::GraveyardPermanentCard,
                },
                Effect::CreateFood(1),
            ],
        }],
    ),
    CardDef::spell(
        "dd037f62-7cef-4737-b575-942c5959f1ea",
        "Altar's Light",
        "{2}{W}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    CardDef::spell(
        "cca4e95e-f14e-4cfa-918a-cfb15f912293",
        "Forsake the Worldly",
        "{2}{W}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Exile {
                    target: TargetKind::ArtifactOrEnchantment,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "23a4bac2-f6cb-4712-8510-a63657c43a5c",
        "True Love's Kiss",
        "{2}{W}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Exile {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "cf7c14c9-cb5a-49f0-be2c-eb3166f02510",
        "Wipe Clean",
        "{1}{W}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Exile {
                    target: TargetKind::Enchantment,
                }],
            },
            Ability::Cycling { cost: "{3}" },
        ],
    ),
    CardDef::spell(
        "47a4e7d0-ff09-4e19-8456-f4845f56dc8b",
        "Morbid Hunger",
        "{4}{B}{B}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[
                    Effect::Damage {
                        amount: 3,
                        target: TargetKind::Any,
                    },
                    Effect::GainLife(3),
                ],
            },
            Ability::Flashback { cost: "{7}{B}{B}" },
        ],
    ),
    CardDef::spell(
        "937465ca-4cf7-4412-86eb-264efb0fdddd",
        "Morgue Theft",
        "{1}{B}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::ReturnFromGraveyard {
                    target: TargetKind::GraveyardCreatureCard,
                }],
            },
            Ability::Flashback { cost: "{4}{B}" },
        ],
    ),
    CardDef::spell(
        "e5b16141-d185-4be2-97c1-5b0ef5483728",
        "Lingering Souls",
        "{2}{W}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 2,
                    keywords: &[Keyword::Flying],
                }],
            },
            Ability::Flashback { cost: "{1}{B}" },
        ],
    ),
    CardDef::spell(
        "5fa3e132-125a-492f-aab7-c560ea36b779",
        "Smiting Helix",
        "{3}{B}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[
                    Effect::Damage {
                        amount: 3,
                        target: TargetKind::Any,
                    },
                    Effect::GainLife(3),
                ],
            },
            Ability::Flashback { cost: "{R}{W}" },
        ],
    ),
    CardDef::spell(
        "ba1af997-bf99-4330-b24d-368615107ebc",
        "Ray of Distortion",
        "{3}{W}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                }],
            },
            Ability::Flashback { cost: "{4}{W}{W}" },
        ],
    ),
    CardDef::spell(
        "6d94aaa4-c2fd-4714-9198-8415158b9c4d",
        "Fires of Undeath",
        "{2}{R}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Damage {
                    amount: 2,
                    target: TargetKind::Any,
                }],
            },
            Ability::Flashback { cost: "{5}{B}" },
        ],
    ),
    CardDef::spell(
        "c671b096-17a4-4cdb-b954-7b04981e7aef",
        "Geistflame",
        "{R}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                }],
            },
            Ability::Flashback { cost: "{3}{R}" },
        ],
    ),
    CardDef::spell(
        "5f28d4a2-6c75-44c2-93ac-e7159c1c623f",
        "Ancient Grudge",
        "{1}{R}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            },
            Ability::Flashback { cost: "{G}" },
        ],
    ),
    CardDef::spell(
        "93e3c013-319f-4a77-a55e-11323468b8ea",
        "Skull Fracture",
        "{B}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Discard {
                    count: 1,
                    scope: DiscardScope::TargetPlayer,
                }],
            },
            Ability::Flashback { cost: "{3}{B}" },
        ],
    ),
    CardDef::spell(
        "b4abdf1c-a0a9-4e1d-b448-58742830f767",
        "Elephant Ambush",
        "{2}{G}{G}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::CreateToken {
                    power: 3,
                    toughness: 3,
                    count: 1,
                    keywords: &[],
                }],
            },
            Ability::Flashback { cost: "{6}{G}{G}" },
        ],
    ),
    CardDef::spell(
        "751bd716-5352-41d7-89fb-d5f100f6646b",
        "Folk Medicine",
        "{2}{G}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::GainLifeAmount(Amount::CountControlled(Filter::Creature))],
            },
            Ability::Flashback { cost: "{1}{W}" },
        ],
    ),
    CardDef::spell(
        "73a9c49f-fcd3-4572-bac7-6eb06fdc0815",
        "Homestead Courage",
        "{W}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[
                    Effect::AddCounter {
                        count: 1,
                        target: TargetKind::CreatureYouControl,
                    },
                    Effect::GrantKeyword {
                        keyword: Keyword::Vigilance,
                        target: TargetKind::CreatureYouControl,
                    },
                ],
            },
            Ability::Flashback { cost: "{W}" },
        ],
    ),
    CardDef::spell(
        "dc396f54-8f54-4456-b473-a9bb38e88f62",
        "Purify the Grave",
        "{W}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Exile {
                    target: TargetKind::GraveyardCard,
                }],
            },
            Ability::Flashback { cost: "{W}" },
        ],
    ),
    CardDef::spell(
        "84ec79d8-c8de-46be-9d82-5e6bd5de9cad",
        "Angelfire Ignition",
        "{1}{R}{W}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[
                    Effect::AddCounter {
                        count: 2,
                        target: TargetKind::Creature,
                    },
                    Effect::GrantKeyword {
                        keyword: Keyword::Vigilance,
                        target: TargetKind::Creature,
                    },
                    Effect::GrantKeyword {
                        keyword: Keyword::Trample,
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
                    Effect::GrantKeyword {
                        keyword: Keyword::Haste,
                        target: TargetKind::Creature,
                    },
                ],
            },
            Ability::Flashback { cost: "{2}{R}{W}" },
        ],
    ),
    CardDef::spell(
        "011f805f-3ebb-4748-a5de-8a10b5f47dcd",
        "Beast Attack",
        "{2}{G}{G}{G}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::CreateToken {
                    power: 4,
                    toughness: 4,
                    count: 1,
                    keywords: &[],
                }],
            },
            Ability::Flashback { cost: "{2}{G}{G}{G}" },
        ],
    ),
    CardDef::spell(
        "7c6466cb-d1d0-4461-b48d-7497bdc9c474",
        "Scour All Possibilities",
        "{1}{U}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Scry(2), Effect::Draw(1)],
            },
            Ability::Flashback { cost: "{4}{U}" },
        ],
    ),
    CardDef::spell(
        "32a924b3-3bd6-43ad-acbd-1303dd670db4",
        "Crush of Wurms",
        "{6}{G}{G}{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::CreateToken {
                    power: 6,
                    toughness: 6,
                    count: 3,
                    keywords: &[],
                }],
            },
            Ability::Flashback { cost: "{9}{G}{G}{G}" },
        ],
    ),
    CardDef::spell(
        "e0de5f66-f0df-4866-9f73-104ce50411b4",
        "Bestial Incursion",
        "{3}{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::CreateToken {
                    power: 4,
                    toughness: 4,
                    count: 1,
                    keywords: &[Keyword::Trample],
                }],
            },
            Ability::Flashback { cost: "{5}{G}" },
        ],
    ),
    CardDef::spell(
        "5f7e1991-9ffa-4a57-b8eb-ebe542a47f09",
        "Chatter of the Squirrel",
        "{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                }],
            },
            Ability::Flashback { cost: "{1}{G}" },
        ],
    ),
    CardDef::spell(
        "4092077b-15d1-4b8d-9742-fbefe1ba206f",
        "Faithful Mending",
        "{W}{U}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[
                    Effect::GainLife(2),
                    Effect::Draw(2),
                    Effect::Discard {
                        count: 2,
                        scope: DiscardScope::Controller,
                    },
                ],
            },
            Ability::Flashback { cost: "{1}{W}{U}" },
        ],
    ),
    CardDef::spell(
        "b636fe95-664f-4fb1-aab9-28856edeccd6",
        "Inspiration from Beyond",
        "{2}{U}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[
                    Effect::Mill {
                        count: 3,
                        scope: MillScope::Controller,
                    },
                    Effect::ReturnFromGraveyard {
                        target: TargetKind::GraveyardInstantOrSorceryCard,
                    },
                ],
            },
            Ability::Flashback { cost: "{5}{U}{U}" },
        ],
    ),
    CardDef::spell(
        "51a0c80e-4ace-4a2a-8b96-4472d1be6872",
        "Roar of the Wurm",
        "{6}{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::CreateToken {
                    power: 6,
                    toughness: 6,
                    count: 1,
                    keywords: &[],
                }],
            },
            Ability::Flashback { cost: "{3}{G}" },
        ],
    ),
    CardDef::spell(
        "72a3b17d-1e00-48e9-8402-c81bacd595a7",
        "Tome Blast",
        "{1}{R}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Damage {
                    amount: 2,
                    target: TargetKind::Any,
                }],
            },
            Ability::Flashback { cost: "{4}{R}" },
        ],
    ),
    CardDef::spell(
        "85835de4-66ea-4ba1-87ca-6bcec2a8660a",
        "Think Twice",
        "{1}{U}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Draw(1)],
            },
            Ability::Flashback { cost: "{2}{U}" },
        ],
    ),
    CardDef::spell(
        "8f3a1675-0cc7-4dfd-a12e-4740a2cf81e8",
        "Duel Tactics",
        "{R}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[
                    Effect::Damage {
                        amount: 1,
                        target: TargetKind::Creature,
                    },
                    Effect::CantBlock {
                        target: TargetKind::Creature,
                    },
                ],
            },
            Ability::Flashback { cost: "{1}{R}" },
        ],
    ),
    CardDef::spell(
        "3143fadd-0162-4e0c-89fc-89dc3501d13c",
        "Rise of the Ants",
        "{4}{G}{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[
                    Effect::CreateToken {
                        power: 3,
                        toughness: 3,
                        count: 2,
                        keywords: &[],
                    },
                    Effect::GainLife(2),
                ],
            },
            Ability::Flashback { cost: "{6}{G}{G}" },
        ],
    ),
    CardDef::spell(
        "4defdead-19fa-4535-9f71-8808388b0332",
        "Reap the Seagraf",
        "{2}{B}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::CreateToken {
                    power: 2,
                    toughness: 2,
                    count: 1,
                    keywords: &[],
                }],
            },
            Ability::Flashback { cost: "{4}{U}" },
        ],
    ),
    CardDef::spell(
        "e52464ee-df8b-41ec-af93-4b0eb004383e",
        "Dig Site Inventory",
        "{W}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[
                    Effect::AddCounter {
                        count: 1,
                        target: TargetKind::CreatureYouControl,
                    },
                    Effect::GrantKeyword {
                        keyword: Keyword::Vigilance,
                        target: TargetKind::CreatureYouControl,
                    },
                ],
            },
            Ability::Flashback { cost: "{W}" },
        ],
    ),
    CardDef::spell(
        "619c620d-1920-40d1-98d4-df5607f84d26",
        "Momentary Blink",
        "{1}{W}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Flicker {
                    target: TargetKind::CreatureYouControl,
                }],
            },
            Ability::Flashback { cost: "{3}{U}" },
        ],
    ),
    CardDef::spell(
        "de6ce6aa-e19f-4299-9807-e68920e63c73",
        "Artful Dodge",
        "{U}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::CantBeBlocked {
                    target: TargetKind::Creature,
                }],
            },
            Ability::Flashback { cost: "{U}" },
        ],
    ),
    CardDef::spell(
        "694b24de-d7f8-49c6-8ab3-d5fab13b6a8f",
        "Bash to Bits",
        "{3}{R}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            },
            Ability::Flashback { cost: "{4}{R}{R}" },
        ],
    ),
    CardDef::spell(
        "148ce683-3911-4b77-9e07-3985766a3777",
        "Deep Reconnaissance",
        "{2}{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::SearchLand {
                    count: 1,
                    tapped: true,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                }],
            },
            Ability::Flashback { cost: "{4}{G}" },
        ],
    ),
    CardDef::spell(
        "5c0aa3eb-0aa8-42da-b437-a3f336df585d",
        "Dryad's Revival",
        "{2}{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::ReturnFromGraveyard {
                    target: TargetKind::GraveyardCard,
                }],
            },
            Ability::Flashback { cost: "{4}{G}" },
        ],
    ),
    CardDef::spell(
        "e2e10742-77c9-4f91-81b2-37b2ac910f09",
        "Earth Rift",
        "{3}{R}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Destroy {
                    target: TargetKind::Land,
                }],
            },
            Ability::Flashback { cost: "{5}{R}{R}" },
        ],
    ),
    CardDef::spell(
        "806e5536-103b-4d6c-83b4-8659a55b25b5",
        "Mystic Retrieval",
        "{3}{U}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::ReturnFromGraveyard {
                    target: TargetKind::GraveyardInstantOrSorceryCard,
                }],
            },
            Ability::Flashback { cost: "{2}{R}" },
        ],
    ),
    CardDef::spell(
        "40bafd2b-acd4-46f0-abb2-139e2918ae99",
        "Otherworldly Gaze",
        "{U}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Surveil(3)],
            },
            Ability::Flashback { cost: "{1}{U}" },
        ],
    ),
    CardDef::spell(
        "4d1552e7-20b2-42b0-af47-6618ab163115",
        "Silent Departure",
        "{U}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Bounce {
                    target: TargetKind::Creature,
                }],
            },
            Ability::Flashback { cost: "{4}{U}" },
        ],
    ),
    CardDef::spell(
        "1c7c2814-a617-4123-acdf-1b01b2768210",
        "Strike It Rich",
        "{R}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                }],
            },
            Ability::Flashback { cost: "{2}{R}" },
        ],
    ),
    CardDef::spell(
        "5d42861d-4dff-41c6-83bb-d599230f7ed1",
        "Wild Hunger",
        "{2}{G}",
        Kind::Instant,
        &[
            Ability::Spell {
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
            },
            Ability::Flashback { cost: "{3}{R}" },
        ],
    ),
    CardDef::spell(
        "0b983366-385f-41a3-aa46-20151e68d140",
        "Phyrexian Espionage",
        "{2}{U}",
        Kind::Sorcery,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Draw(2)],
            kicker: Some("{1}{B}"),
            bonus: &[Effect::Discard {
                count: 1,
                scope: DiscardScope::EachOpponent,
            }],
            additional: None,
        }],
    ),
    CardDef::spell(
        "5ccd67d4-1a22-4378-804d-6e2c93dc4938",
        "Scout the Wilderness",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::SpellWithCosts {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
            kicker: Some("{1}{W}"),
            bonus: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
            additional: None,
        }],
    ),
    CardDef::spell(
        "3daede39-8eef-4272-a483-312dbd2dd30f",
        "Shell Shield",
        "{U}",
        Kind::Instant,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Pump {
                power: 0,
                toughness: 3,
                target: TargetKind::CreatureYouControl,
            }],
            kicker: Some("{1}"),
            bonus: &[Effect::GrantKeyword {
                keyword: Keyword::Hexproof,
                target: TargetKind::CreatureYouControl,
            }],
            additional: None,
        }],
    ),
    CardDef::spell(
        "57003079-3d0f-48fe-8fc1-94d38a94d1a8",
        "Vampire's Bite",
        "{B}",
        Kind::Instant,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Pump {
                power: 3,
                toughness: 0,
                target: TargetKind::Creature,
            }],
            kicker: Some("{2}{B}"),
            bonus: &[Effect::GrantKeyword {
                keyword: Keyword::Lifelink,
                target: TargetKind::Creature,
            }],
            additional: None,
        }],
    ),
    CardDef::spell(
        "2e4f2148-d398-4f3d-9c59-81c87b6a4588",
        "Death in the Family",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::CreatureManaValueAtMost(3),
            }],
        }],
    ),
    CardDef::spell(
        "312fb6e4-1eb1-4fbb-b7a4-125829a6e96a",
        "Easy Prey",
        "{1}{B}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Destroy {
                    target: TargetKind::CreatureManaValueAtMost(2),
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "2f468338-bb66-4db0-a883-69095566092b",
        "Immolating Glare",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::AttackingCreature,
            }],
        }],
    ),
    CardDef::spell(
        "700294fc-7c16-4f7d-bce0-7452d8e9c401",
        "Not on My Watch",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::AttackingCreature,
            }],
        }],
    ),
    CardDef::spell(
        "ad2c01d9-8f54-46c0-9dc9-d4d4764ce1c9",
        "Hero's Downfall",
        "{1}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::CreatureOrPlaneswalker,
            }],
        }],
    ),
    CardDef::spell(
        "4b91d727-c0ee-4bf0-8c7d-8475ecb88083",
        "Strangle",
        "{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 3,
                target: TargetKind::CreatureOrPlaneswalker,
            }],
        }],
    ),
    CardDef::spell(
        "aeb4612c-758b-4492-ba03-eb6741b4176e",
        "Sear",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::CreatureOrPlaneswalker,
            }],
        }],
    ),
    CardDef::spell(
        "61b0b9a3-8f50-4fba-9978-409f3369afa6",
        "Kill Shot",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::AttackingCreature,
            }],
        }],
    ),
    CardDef::spell(
        "9671c116-98cb-43b4-ace2-1e4f51a4a4c6",
        "Rebuke",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::AttackingCreature,
            }],
        }],
    ),
    CardDef::spell(
        "b18e1c55-29bc-434f-85b7-765d7ba71ff3",
        "Run Amok",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::AttackingCreature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::AttackingCreature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "1d607221-943f-469b-914b-24b1753a6d2e",
        "Smashing Spree",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::AttackingCreature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::AttackingCreature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "d17d9a95-5586-4d16-9700-215b9af63f6f",
        "Hand of Death",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::NonblackCreature,
            }],
        }],
    ),
    CardDef::spell(
        "5dcd0c4e-4047-47a2-8969-c62616d457c2",
        "Doom Blade",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::NonblackCreature,
            }],
        }],
    ),
    CardDef::spell(
        "62842fb4-8bd3-4d80-b4f9-5bc3c5cebd3a",
        "Grapple with Death",
        "{1}{B}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrCreature,
                },
                Effect::GainLife(1),
            ],
        }],
    ),
    CardDef::spell(
        "ad7b423a-bfd1-47aa-bd2c-64a169b96924",
        "Invoke the Winds",
        "{1}{U}{U}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::GainControl {
                    target: TargetKind::ArtifactOrCreature,
                },
                Effect::Untap {
                    target: TargetKind::ArtifactOrCreature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "3765610d-a0c1-4de9-a81b-ffa3eb06454b",
        "Loran's Escape",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Hexproof,
                    target: TargetKind::ArtifactOrCreature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Indestructible,
                    target: TargetKind::ArtifactOrCreature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "0f27b92a-cde9-41bc-9b23-d83b74b167d4",
        "Silverstrike",
        "{3}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::AttackingCreature,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    CardDef::spell(
        "b9e27283-7035-4af0-ab29-63ca6ea96f01",
        "Desperate Lunge",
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
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "5d30356b-ab7b-4366-9f90-15703d5c3d10",
        "Inspirit",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Untap {
                    target: TargetKind::Creature,
                },
                Effect::Pump {
                    power: 2,
                    toughness: 4,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "29267b6b-e0d9-4514-8932-16bf8e6db3bb",
        "Many Partings",
        "{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::SearchLand {
                    count: 1,
                    tapped: false,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Hand,
                },
                Effect::CreateFood(1),
            ],
        }],
    ),
    CardDef::spell(
        "4f6eb966-67af-4b18-8899-4a99a5179aa3",
        "Coming In Hot",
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
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "c3471c9c-6354-483f-960d-494f0e0a424f",
        "Sinister Sabotage",
        "{1}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Counter {
                    target: TargetKind::Spell,
                },
                Effect::Surveil(1),
            ],
        }],
    ),
    CardDef::spell(
        "461987da-8860-4a04-8f93-d182523ca311",
        "Gut Shot",
        "{R/P}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "06f9f257-c7ef-44b7-8b2b-f038fba900af",
        "Chase Inspiration",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 0,
                    toughness: 3,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Hexproof,
                    target: TargetKind::CreatureYouControl,
                },
            ],
        }],
    ),
    CardDef::spell(
        "2b7cb1a3-761e-470e-a164-6e29dd9448cd",
        "Unsubtle Mockery",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 4,
                    target: TargetKind::Creature,
                },
                Effect::Surveil(1),
            ],
        }],
    ),
    CardDef::spell(
        "33f36143-85b6-412c-8c79-053728b45c25",
        "Shredding Winds",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 7,
                target: TargetKind::FlyingCreature,
            }],
        }],
    ),
    CardDef::spell(
        "b16d0422-61ea-4039-b1c1-e590ace9156e",
        "Blaze",
        "{X}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DamageX {
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "88a79f3e-ca74-467c-b0a8-22802ac5b465",
        "Riverguard's Reflexes",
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
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "2f10e9f0-32c6-40cc-b16d-5590662cdb33",
        "Enrage",
        "{X}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAmount {
                power: Amount::X,
                toughness: Amount::Fixed(0),
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "2a39cf31-3cc2-4fe5-bb49-960c8d8b54fc",
        "Dark Offering",
        "{4}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::NonblackCreature,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    CardDef::spell(
        "5c22e911-cf40-4ed8-b075-186f2b1393db",
        "Cruel Finality",
        "{2}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -2,
                    toughness: -2,
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "a8b4bc34-cc8d-41d0-88ee-f40ec95cc0b8",
        "Acrobatic Leap",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                },
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "ec66f169-5cf9-4d7c-a5ab-c64fc4801358",
        "Jaya's Greeting",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 3,
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "0f3044c9-865b-4869-a2c0-ed11a5841bf5",
        "Bright Reprisal",
        "{4}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::AttackingCreature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "320fbc63-30c9-4905-a702-8342217b6460",
        "Jaya's Firenado",
        "{4}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 5,
                    target: TargetKind::CreatureOrPlaneswalker,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "0e99fb27-a1e9-491f-ab2a-3ccb493168cb",
        "Moment of Defiance",
        "{2}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Lifelink,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "a9d4639a-b634-469e-a848-35e3a3dfd47e",
        "Dazzling Lights",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -3,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::Surveil(2),
            ],
        }],
    ),
    CardDef::spell(
        "c41c0dd0-fef2-4f3c-8f3c-9c9c521b5442",
        "Deliberate",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Scry(2), Effect::Draw(1)],
        }],
    ),
    CardDef::spell(
        "b4fb87ab-8595-459a-a5f2-087296d9b120",
        "Dissolve",
        "{1}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Counter {
                    target: TargetKind::Spell,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "65d5cff9-a3ec-432d-9ce5-68949e524279",
        "Dive Down",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 0,
                    toughness: 3,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Hexproof,
                    target: TargetKind::CreatureYouControl,
                },
            ],
        }],
    ),
    CardDef::spell(
        "fc019ffa-4461-4f3d-ab8d-e4d20e77ca0c",
        "Faithless Looting",
        "{R}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::DrawThenDiscard { draw: 2, discard: 2 }],
            },
            Ability::Flashback { cost: "{2}{R}" },
        ],
    ),
    CardDef::spell(
        "2b85a552-2119-4d9c-b7c1-c09c2d9f2f38",
        "Finishing Blow",
        "{4}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::CreatureOrPlaneswalker,
            }],
        }],
    ),
    CardDef::spell(
        "35fa105f-c76b-4fd0-9b83-34b46648e0d6",
        "Glint",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 0,
                    toughness: 3,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Hexproof,
                    target: TargetKind::CreatureYouControl,
                },
            ],
        }],
    ),
    CardDef::spell(
        "9387f821-10ec-4698-9697-ad37084b4861",
        "Rally the Peasants",
        "{2}{W}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::PumpAll {
                    power: 2,
                    toughness: 0,
                    controller_only: true,
                }],
            },
            Ability::Flashback { cost: "{2}{R}" },
        ],
    ),
    CardDef::spell(
        "b5d73ddb-bd3c-4625-9f75-ba2079553915",
        "Tendrils of Despair",
        "{B}",
        Kind::Sorcery,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Discard {
                count: 2,
                scope: DiscardScope::TargetOpponent,
            }],
            kicker: None,
            bonus: &[],
            additional: Some(Additional::SacrificeCreature),
        }],
    ),
    CardDef::spell(
        "8fdcec06-e33c-4737-b81e-b156d6e3fd77",
        "Vanquish the Foul",
        "{5}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::CreaturePowerAtLeast(4),
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "6b7b5f34-c250-484e-9bae-94789b2a87fb",
        "Poison Arrow",
        "{4}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::NonblackCreature,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    CardDef::spell(
        "0d021207-76be-4bc9-bb71-df991a04d8d8",
        "Witch's Web",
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
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "bbc99a51-1501-4525-a3cc-f48249b64bed",
        "Opt",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Scry(1), Effect::Draw(1)],
        }],
    ),
    CardDef::spell(
        "78cd258b-431e-42f7-a938-76ebc80d528d",
        "Curate",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Surveil(2), Effect::Draw(1)],
        }],
    ),
    CardDef::spell(
        "cc329134-4b71-4c33-8cfb-c3867a733115",
        "Woodcutter's Grit",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Hexproof,
                    target: TargetKind::CreatureYouControl,
                },
            ],
        }],
    ),
    CardDef::spell(
        "1d54d596-f7aa-4b05-ab13-19b246698c04",
        "The Chase Is On",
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
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "882b8f98-ee51-4c94-a3eb-c79eb2b50d78",
        "Firebolt",
        "{R}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Damage {
                    amount: 2,
                    target: TargetKind::Any,
                }],
            },
            Ability::Flashback { cost: "{4}{R}" },
        ],
    ),
    CardDef::spell(
        "6bed96ea-f509-40eb-80b7-71a02d9ac69f",
        "Thrill of the Hunt",
        "{G}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Pump {
                    power: 1,
                    toughness: 2,
                    target: TargetKind::Creature,
                }],
            },
            Ability::Flashback { cost: "{W}" },
        ],
    ),
    CardDef::spell(
        "c31e6c69-e5c4-47b0-b226-4e1d84fabfa7",
        "Defy Gravity",
        "{U}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                }],
            },
            Ability::Flashback { cost: "{U}" },
        ],
    ),
    CardDef::spell(
        "47ff534c-a8eb-4303-95bb-00b3df0c5da6",
        "Flame Javelin",
        "{2/R}{2/R}{2/R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "63d05659-bfff-4b73-80f7-a9f31a7ef957",
        "Furious Bellow",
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
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "53cdf2ab-3acd-49bd-8273-84c1cfc92883",
        "Grisly Ritual",
        "{5}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::CreatureOrPlaneswalker,
                },
                Effect::CreateBlood(2),
            ],
        }],
    ),
    CardDef::spell(
        "d0f62bdc-50a0-41a0-ac37-9b0eeb21b6aa",
        "Inordinate Rage",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "438d7bf6-00f4-4c7e-b1a4-f7fd690d4788",
        "Lose Hope",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -1,
                    toughness: -1,
                    target: TargetKind::Creature,
                },
                Effect::Scry(2),
            ],
        }],
    ),
    CardDef::spell(
        "20770a2a-0138-430b-a45d-96bd2e3e5b6b",
        "Mephitic Vapors",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::PumpAll {
                    power: -1,
                    toughness: -1,
                    controller_only: false,
                },
                Effect::Surveil(2),
            ],
        }],
    ),
    CardDef::spell(
        "5b75eb6b-d76c-4b92-b042-13493f9ef164",
        "Serum Visions",
        "{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(1), Effect::Scry(2)],
        }],
    ),
    CardDef::spell(
        "b0c945c7-6c31-4c4f-9203-3dc2aef50820",
        "Sheltering Light",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Indestructible,
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "02109319-105b-4c00-abf9-1f012ae98e33",
        "Vines of the Recluse",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Reach,
                    target: TargetKind::Creature,
                },
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "3bbdba38-2b99-4226-98e3-6d2580345d6d",
        "Reroute Systems",
        "{W}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::GrantKeyword {
                    keyword: Keyword::Indestructible,
                    target: TargetKind::ArtifactOrCreature,
                }],
                &[Effect::Damage {
                    amount: 2,
                    target: TargetKind::TappedCreature,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "f6913dce-05f5-4e1b-9dd9-67eb347b5be8",
        "Shamble Back",
        "{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Exile {
                    target: TargetKind::GraveyardCreatureCard,
                },
                Effect::CreateToken {
                    power: 2,
                    toughness: 2,
                    count: 1,
                    keywords: &[],
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "7e22411c-11c1-4770-8491-7952dd406e01",
        "Beaming Defiance",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Hexproof,
                    target: TargetKind::CreatureYouControl,
                },
            ],
        }],
    ),
    CardDef::spell(
        "f4ff3330-dcca-4435-87e7-871be91a68b0",
        "Escape from Orthanc",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                },
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "4327fd85-eb89-4707-80f8-bdf41179eda5",
        "Reckless Abandon",
        "{R}",
        Kind::Sorcery,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::Any,
            }],
            kicker: None,
            bonus: &[],
            additional: Some(Additional::SacrificeCreature),
        }],
    ),
    CardDef::spell(
        "24a5b025-4cdb-416d-aad6-0fc7e8da3df2",
        "Reckless Ransacking",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                },
            ],
        }],
    ),
    CardDef::spell(
        "3e2c5013-523f-42b2-b947-abe304a6cb84",
        "Skywhaler's Shot",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::CreaturePowerAtLeast(3),
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "9692fd8c-9eb0-459b-bd65-cd1018927d14",
        "Soldier On",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::AddCounter {
                    count: 2,
                    target: TargetKind::Creature,
                },
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "6ee479c2-a115-450b-bc2e-b03d23b82f2d",
        "Spark Jolt",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "8de24cba-545a-438b-9516-1c19a50ca78c",
        "Storm Strike",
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
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "b011707a-471b-41c2-bc73-376a55d26bee",
        "Sudden Breakthrough",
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
                Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                },
            ],
        }],
    ),
    CardDef::spell(
        "783f220b-f860-4ebb-a424-22598bdd6fae",
        "Veteran's Reflexes",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "87f4b533-7113-4b36-9c7a-e4cf798c88a9",
        "Taigam's Scheming",
        "{1}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Surveil(5)],
        }],
    ),
    CardDef::spell(
        "c68038be-cf6b-4fca-8cca-430d41dc83be",
        "Stony Strength",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::AddCounter {
                    count: 1,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::Untap {
                    target: TargetKind::CreatureYouControl,
                },
            ],
        }],
    ),
    CardDef::spell(
        "21e3dfad-69b6-416c-966b-0d9c876d22fe",
        "Migration Path",
        "{3}{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::SearchLand {
                    count: 2,
                    tapped: true,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "d086e4e5-98fa-437e-85aa-d8849c94ce94",
        "Broadside Barrage",
        "{1}{U}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 5,
                    target: TargetKind::CreatureOrPlaneswalker,
                },
                Effect::DrawThenDiscard { draw: 1, discard: 1 },
            ],
        }],
    ),
    CardDef::spell(
        "bee0ee84-6c22-4649-b621-e3fdb08bbe45",
        "Iron Will",
        "{W}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Pump {
                    power: 0,
                    toughness: 4,
                    target: TargetKind::Creature,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "cdb56601-35dd-4b79-80d1-1dff785e32cd",
        "Gerrard's Command",
        "{G}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Untap {
                    target: TargetKind::Creature,
                },
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "1397f689-dca1-4d35-864b-92c5606afb9a",
        "Savor",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -2,
                    toughness: -2,
                    target: TargetKind::Creature,
                },
                Effect::CreateFood(1),
            ],
        }],
    ),
    CardDef::spell(
        "4df70b14-5d67-4a92-aaba-72480c621d10",
        "Bolt of Keranos",
        "{1}{R}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "735b540b-b472-46fa-a232-d444cabf6c4c",
        "Hamato Guardian Stance",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "a8fd3631-af9c-4cf7-9336-95c84c7a925c",
        "Wildsize",
        "{2}{G}",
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
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "16998689-345d-41e3-a368-e97b696ed689",
        "Ready to Rumble",
        "{4}{R}",
        Kind::Sorcery,
        &[Ability::Modal {
            modes: &[
                &[Effect::Damage {
                    amount: 5,
                    target: TargetKind::CreatureOrPlaneswalker,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "0bef3905-24f8-419b-aeca-396adfc6d0dc",
        "Unforgiving Aim",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Destroy {
                    target: TargetKind::FlyingCreature,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Enchantment,
                }],
                &[Effect::CreateToken {
                    power: 2,
                    toughness: 2,
                    count: 1,
                    keywords: &[],
                }],
            ],
        }],
    ),
    CardDef::spell(
        "2ce8a205-99d6-4a9c-83a7-18b7220177d3",
        "Frontline Rush",
        "{R}{W}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 2,
                    keywords: &[],
                }],
                &[Effect::PumpAmount {
                    power: Amount::CountControlled(Filter::Creature),
                    toughness: Amount::CountControlled(Filter::Creature),
                    target: TargetKind::Creature,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "b4964c78-b9ca-43c2-bcaa-bf75d92b9065",
        "Rip Apart",
        "{R}{W}",
        Kind::Sorcery,
        &[Ability::Modal {
            modes: &[
                &[Effect::Damage {
                    amount: 3,
                    target: TargetKind::CreatureOrPlaneswalker,
                }],
                &[Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "b1939952-608e-4786-beeb-a6ff0fa36624",
        "Vicious Rumors",
        "{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::DamageEachOpponent(1),
                Effect::Discard {
                    count: 1,
                    scope: DiscardScope::EachOpponent,
                },
                Effect::Mill {
                    count: 1,
                    scope: MillScope::EachOpponent,
                },
                Effect::GainLife(1),
            ],
        }],
    ),
    CardDef::spell(
        "9feaa623-3422-4997-af7b-f75074af5fa1",
        "Blindblast",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 1,
                    target: TargetKind::Creature,
                },
                Effect::CantBlock {
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "673a67b2-fbb0-4be4-9edd-93946a583f23",
        "Flick a Coin",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                },
                Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "e0dd378c-5050-48c9-9a16-6d91afa62d21",
        "Raze the Effigy",
        "{R}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
                &[Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::AttackingCreature,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "a370375c-14bf-4381-9359-f2e600867e7c",
        "Feedback Bolt",
        "{4}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DamageAmount {
                amount: Amount::CountControlled(Filter::Artifact),
                target: TargetKind::PlayerOrPlaneswalker,
            }],
        }],
    ),
    CardDef::spell(
        "c3dab325-8f4f-4288-9f3f-960e52b4335b",
        "Lava Axe",
        "{4}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 5,
                target: TargetKind::PlayerOrPlaneswalker,
            }],
        }],
    ),
    CardDef::spell(
        "2f4b6f26-c66b-4048-9503-af0a886ef14f",
        "Sarkhan's Catharsis",
        "{4}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 5,
                target: TargetKind::PlayerOrPlaneswalker,
            }],
        }],
    ),
    CardDef::spell(
        "2cb62846-c5da-4c7c-b0d7-9b677dce68d1",
        "Sorin's Vengeance",
        "{4}{B}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 10,
                    target: TargetKind::PlayerOrPlaneswalker,
                },
                Effect::GainLife(10),
            ],
        }],
    ),
    CardDef::spell(
        "29268cef-da18-4c1d-9066-e0d513a61bf9",
        "Taste of Blood",
        "{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 1,
                    target: TargetKind::PlayerOrPlaneswalker,
                },
                Effect::GainLife(1),
            ],
        }],
    ),
    CardDef::spell(
        "a511f9df-b53b-4fea-87cd-9f18f6833f92",
        "Flame Jet",
        "{1}{R}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Damage {
                    amount: 3,
                    target: TargetKind::PlayerOrPlaneswalker,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "0672960b-4cb5-4ed6-ba3c-6b97290e0330",
        "Scorching Missile",
        "{3}{R}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Damage {
                    amount: 4,
                    target: TargetKind::PlayerOrPlaneswalker,
                }],
            },
            Ability::Flashback { cost: "{9}{R}" },
        ],
    ),
    CardDef::spell(
        "5845a5bc-6b7d-4bbb-80b3-a0f877b95553",
        "Thunderbolt",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Damage {
                    amount: 3,
                    target: TargetKind::PlayerOrPlaneswalker,
                }],
                &[Effect::Damage {
                    amount: 4,
                    target: TargetKind::FlyingCreature,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "396bdd5f-2aad-48ba-a4b1-f2b2365a1a53",
        "Beckon Apparition",
        "{W/B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Exile {
                    target: TargetKind::GraveyardCard,
                },
                Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[Keyword::Flying],
                },
            ],
        }],
    ),
    CardDef::spell(
        "dd36987a-48c3-477b-b859-0268e84b7e7b",
        "Razaketh's Rite",
        "{3}{B}{B}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::SearchLibrary {
                    count: 1,
                    filter: LibraryFilter::Any,
                }],
            },
            Ability::Cycling { cost: "{B}" },
        ],
    ),
    CardDef::spell(
        "4dfbe9c3-db44-4f3e-8e8d-82c81c67bc77",
        "Dispatch",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Tap {
                    target: TargetKind::Creature,
                },
                Effect::Conditional {
                    condition: Condition::YouControl(Filter::Artifact, 3),
                    then: &Effect::Exile {
                        target: TargetKind::Creature,
                    },
                },
            ],
        }],
    ),
    CardDef::spell(
        "3a86a2ae-aaf3-4d4d-ae06-ec3d4a539550",
        "Disempower",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PutOnLibraryTop {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    CardDef::spell(
        "77480b11-2470-401a-be19-710ea32b719d",
        "Griptide",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PutOnLibraryTop {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "8aec6e3f-bc90-4e21-a087-330f7e072fc6",
        "Excommunicate",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PutOnLibraryTop {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "9ed573c6-2b95-4052-8b43-106cbaacb721",
        "Run Aground",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PutOnLibraryTop {
                target: TargetKind::ArtifactOrCreature,
            }],
        }],
    ),
    CardDef::spell(
        "9edb76bd-db4b-4279-8eaa-dfdf5952eafc",
        "Contingency Plan",
        "{1}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Surveil(5)],
        }],
    ),
    CardDef::spell(
        "86f4b833-0352-4dba-a3e7-6570cbeaad4f",
        "Grasp of Phantoms",
        "{3}{U}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::PutOnLibraryTop {
                    target: TargetKind::Creature,
                }],
            },
            Ability::Flashback { cost: "{7}{U}" },
        ],
    ),
    CardDef::spell(
        "15058f91-d266-4804-96af-fc050b6c8436",
        "Anchor to the Aether",
        "{2}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::PutOnLibraryTop {
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "e88ae6bf-9c58-4543-ba66-19ea41d01e9b",
        "Gone Missing",
        "{4}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::PutOnLibraryTop {
                    target: TargetKind::Permanent,
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "55d16883-5e98-4dd2-92dd-0ba92f1099cb",
        "Aura Extraction",
        "{1}{W}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::PutOnLibraryTop {
                    target: TargetKind::Enchantment,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "c36f01a5-82bf-4fc6-9396-4410067c351b",
        "Totally Lost",
        "{4}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PutOnLibraryTop {
                target: TargetKind::NonlandPermanent,
            }],
        }],
    ),
    CardDef::spell(
        "44b02b12-415c-49f4-9f60-fa53beb4216f",
        "Fallow Earth",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PutOnLibraryTop {
                target: TargetKind::Land,
            }],
        }],
    ),
    CardDef::spell(
        "b584dfd1-a56c-406e-8504-47ea136dc102",
        "Temporal Spring",
        "{1}{G}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PutOnLibraryTop {
                target: TargetKind::Permanent,
            }],
        }],
    ),
    CardDef::spell(
        "61bdfefb-f2e2-409c-b5e1-66d24ab3ee5d",
        "False Mourning",
        "{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PutOnLibraryTop {
                target: TargetKind::GraveyardCard,
            }],
        }],
    ),
    CardDef::spell(
        "88f3c600-66f1-4a5e-ba4f-61e9f7f7a1d9",
        "Reclaim",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PutOnLibraryTop {
                target: TargetKind::GraveyardCard,
            }],
        }],
    ),
    CardDef::spell(
        "f3012e10-566b-447c-bb0a-dfc38c8e0fdf",
        "Salvage",
        "{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PutOnLibraryTop {
                target: TargetKind::GraveyardCard,
            }],
        }],
    ),
    CardDef::spell(
        "dc671707-4708-44d8-8ec8-d5332599adf9",
        "Thundering Rebuke",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Damage {
                amount: 4,
                target: TargetKind::CreatureOrPlaneswalker,
            }],
        }],
    ),
    CardDef::spell(
        "7c105686-8b45-494a-b9ef-8aa267bb1b5a",
        "Humble the Brute",
        "{4}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::CreaturePowerAtLeast(4),
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "228a08f0-6664-407a-a74c-2c32badc0d37",
        "Root Out",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "8b5b719d-9527-4df1-b51f-f1827952cab4",
        "Stand Firm",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::Scry(2),
            ],
        }],
    ),
    CardDef::spell(
        "b28dbf2c-9bfe-42be-be55-1e7fb523df36",
        "Aim High",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Untap {
                    target: TargetKind::Creature,
                },
                Effect::Pump {
                    power: 2,
                    toughness: 2,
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
        "51278b56-5056-4a37-a1e8-daca45d8e360",
        "Blood Divination",
        "{3}{B}",
        Kind::Sorcery,
        &[Ability::SpellWithCosts {
            effect: &[Effect::Draw(3)],
            kicker: None,
            bonus: &[],
            additional: Some(Additional::SacrificeCreature),
        }],
    ),
    CardDef::spell(
        "22a6d05e-e566-4a85-bcf8-9d0fbea3dd14",
        "Kindled Heroism",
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
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "25e69fa8-7339-4bfa-8e35-9cbfe0001d8b",
        "Shelob's Ambush",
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
                Effect::CreateFood(1),
            ],
        }],
    ),
    CardDef::spell(
        "33d3cc84-7cb6-4de2-9018-4695a3b1e099",
        "Fell the Pheasant",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 5,
                    target: TargetKind::FlyingCreature,
                },
                Effect::CreateFood(1),
            ],
        }],
    ),
    CardDef::spell(
        "c1ccaeed-9670-4432-8a45-d5c06119fa9f",
        "Lightning Javelin",
        "{3}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "3749181f-7b4e-4b9d-aaf3-94f707c306aa",
        "Ferocious Charge",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 4,
                    toughness: 4,
                    target: TargetKind::Creature,
                },
                Effect::Scry(2),
            ],
        }],
    ),
    CardDef::spell(
        "e90d5b7d-e27d-42d6-ba7a-d4a6b0dd8549",
        "Ancestors' Aid",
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
                Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                },
            ],
        }],
    ),
    CardDef::spell(
        "09c8cf4b-8e65-4a1c-b458-28b5ab56b390",
        "High Stride",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Reach,
                    target: TargetKind::Creature,
                },
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "dd29a0e5-c1de-4e8a-8866-715e9f9cde1f",
        "Preordain",
        "{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Scry(2), Effect::Draw(1)],
        }],
    ),
    CardDef::spell(
        "44921b2e-5938-4f63-92b9-0b719a2f8c68",
        "Magic Damper",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Hexproof,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::Untap {
                    target: TargetKind::CreatureYouControl,
                },
            ],
        }],
    ),
    CardDef::spell(
        "88cdcf69-e04d-46ab-9cce-76f1fac5bc40",
        "Blight Grenade",
        "{4}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::PumpAll {
                    power: -3,
                    toughness: -3,
                    controller_only: false,
                },
            ],
        }],
    ),
    CardDef::spell(
        "d6b26c95-f90d-43fb-8c99-2a3aa13ac2c6",
        "Wings of the Cosmos",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                },
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "7dd51475-2fdb-4be8-a661-892592eaf190",
        "Titan's Strength",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "5702b757-5be5-4a48-bc73-a87ec4f3193b",
        "Stymied Hopes",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::CounterUnlessPays {
                    amount: 1,
                    target: TargetKind::Spell,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "c0b1dcd7-6dd9-4134-bc6c-9dc7754006a2",
        "Sacred Fire",
        "{R}{W}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[
                    Effect::Damage {
                        amount: 2,
                        target: TargetKind::Any,
                    },
                    Effect::GainLife(2),
                ],
            },
            Ability::Flashback { cost: "{4}{R}{W}" },
        ],
    ),
    CardDef::spell(
        "5d0a8d6d-8cd0-4dfe-9894-77eb60620884",
        "Soul Feast",
        "{3}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::LifeToTarget { amount: 4, gain: false }, Effect::GainLife(4)],
        }],
    ),
    CardDef::spell(
        "7e22c791-6ef9-4f13-a14d-4f795f48bb1c",
        "Volcanic Geyser",
        "{X}{R}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DamageX {
                target: TargetKind::Any,
            }],
        }],
    ),
    CardDef::spell(
        "28ebd1f5-55ee-48c9-a8df-85c8c4bf3473",
        "Drain the Well",
        "{2}{B/G}{B/G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Land,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "3d0eea0d-c790-4d91-962f-f05b22d0c8fa",
        "Jace's Scrutiny",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -4,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "9696feed-e8e3-434d-b155-1f5734966b49",
        "Guided Strike",
        "{1}{W}",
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
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "fa0e1a22-8f27-4c5b-a65c-c35abd2ff05b",
        "Chain to Memory",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -4,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::Scry(2),
            ],
        }],
    ),
    CardDef::spell(
        "f177e9cc-0c41-417d-9215-5ff23a1a0657",
        "Pillar Launch",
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
                    keyword: Keyword::Reach,
                    target: TargetKind::Creature,
                },
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "56455067-92c0-45b5-ac2e-525c35b41215",
        "Fateful End",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "092cab70-c771-4c96-a5ce-22f2e32e3ea8",
        "Bull's Strength",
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
                Effect::Untap {
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "f4a31d4a-34bc-46b4-b20f-a5460191b35d",
        "They Went This Way",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::SearchLand {
                    count: 1,
                    tapped: true,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "17979f0e-bd39-449f-b4ed-9156c229223b",
        "Untamed Might",
        "{X}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAmount {
                power: Amount::X,
                toughness: Amount::X,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "1ec1a02f-128c-44aa-b708-6fcda34b40c0",
        "Deadly Derision",
        "{2}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::CreatureOrPlaneswalker,
                },
                Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                },
            ],
        }],
    ),
    CardDef::spell(
        "bb1beef2-788b-469b-883b-cf1cca04eeff",
        "Molten Blast",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::Damage {
                    amount: 2,
                    target: TargetKind::CreatureOrPlaneswalker,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "4512357b-0d08-4996-9301-5853eae1ea64",
        "Drown in Sorrow",
        "{1}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::PumpAll {
                    power: -2,
                    toughness: -2,
                    controller_only: false,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "16c69bbf-7cae-481f-9984-8c8cac68c3e3",
        "Marvelous Melee",
        "{4}{R}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Damage {
                    amount: 6,
                    target: TargetKind::Creature,
                }],
            },
            Ability::LandCycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "0bd05638-d621-4967-b7e3-63121c88f18b",
        "Hieroglyphic Illumination",
        "{3}{U}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Draw(2)],
            },
            Ability::Cycling { cost: "{U}" },
        ],
    ),
    CardDef::spell(
        "129c404b-2c1e-4f0b-bb4e-7e8e627a69a8",
        "Coordinated Charge",
        "{4}{W}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::PumpAll {
                    power: 2,
                    toughness: 1,
                    controller_only: true,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "02392840-f0c4-462e-84ce-9a7cdd9f5efb",
        "Ranger's Guile",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Hexproof,
                    target: TargetKind::CreatureYouControl,
                },
            ],
        }],
    ),
    CardDef::spell(
        "5326d251-bb91-4653-b1fa-44f14c4e0b88",
        "Sovereign's Bite",
        "{1}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::LifeToTarget { amount: 3, gain: false }, Effect::GainLife(3)],
        }],
    ),
    CardDef::spell(
        "e666ad2c-eced-4d62-8533-bb6a1e76d122",
        "Fill with Fright",
        "{3}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Discard {
                    count: 2,
                    scope: DiscardScope::TargetPlayer,
                },
                Effect::Scry(2),
            ],
        }],
    ),
    CardDef::spell(
        "74868f21-b8a2-4aa0-9431-3f2171bde9c3",
        "Hithlain Knots",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Tap {
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "2d8b53ca-272f-44ba-a3aa-13ec0844ada9",
        "Second Thoughts",
        "{4}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Exile {
                    target: TargetKind::AttackingCreature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "dcb0ec62-6d6f-4d10-bc2d-37f25495f884",
        "Bloodcurdling Scream",
        "{X}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::PumpAmount {
                power: Amount::X,
                toughness: Amount::Fixed(0),
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "90ef6b1c-2a86-415f-a5e3-c4b4f73a4de0",
        "Howl from Beyond",
        "{X}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PumpAmount {
                power: Amount::X,
                toughness: Amount::Fixed(0),
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "e92c0cf0-df4a-4e50-8396-53713f925b53",
        "Beneath the Sands",
        "{2}{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::SearchLand {
                    count: 1,
                    tapped: true,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "d7e2c5a4-cf92-46bd-9033-8036436488cb",
        "Ray of Revelation",
        "{1}{W}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Destroy {
                    target: TargetKind::Enchantment,
                }],
            },
            Ability::Flashback { cost: "{G}" },
        ],
    ),
    CardDef::spell(
        "b82cbb2f-f0b4-4181-a67b-22ff06726313",
        "Battlefield Promotion",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::AddCounter {
                    count: 1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "6d73a4a8-5d52-4c12-a96a-45cd202bcc62",
        "Biosynthic Burst",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::AddCounter {
                    count: 1,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Reach,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Indestructible,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::Untap {
                    target: TargetKind::CreatureYouControl,
                },
            ],
        }],
    ),
    CardDef::spell(
        "c6569487-53c5-4b91-877d-e4e31bfa90c0",
        "Coordinated Maneuver",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::DamageAmount {
                    amount: Amount::CountControlled(Filter::Creature),
                    target: TargetKind::CreatureOrPlaneswalker,
                }],
                &[Effect::Destroy {
                    target: TargetKind::Enchantment,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "1af1844a-601a-48c1-bf96-921d2d2e2aa1",
        "Conqueror's Pledge",
        "{2}{W}{W}{W}",
        Kind::Sorcery,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 6,
                    keywords: &[],
                }],
                kicker: Some("{6}"),
                bonus: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 12,
                    keywords: &[],
                }],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "08628e78-a8c5-48bb-a865-bfd33be6f008",
        "Roil Eruption",
        "{1}{R}",
        Kind::Sorcery,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                }],
                kicker: Some("{5}"),
                bonus: &[Effect::Damage {
                    amount: 5,
                    target: TargetKind::Any,
                }],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "21b9d339-99ed-4923-8f56-be37f29a0bfa",
        "Shivan Fire",
        "{R}",
        Kind::Instant,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::Damage {
                    amount: 2,
                    target: TargetKind::Creature,
                }],
                kicker: Some("{4}"),
                bonus: &[Effect::Damage {
                    amount: 4,
                    target: TargetKind::Creature,
                }],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "42914fd9-e56e-4c3e-a445-fdfa45a45178",
        "Might of Murasa",
        "{1}{G}",
        Kind::Instant,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                }],
                kicker: Some("{2}{G}"),
                bonus: &[Effect::Pump {
                    power: 5,
                    toughness: 5,
                    target: TargetKind::Creature,
                }],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "eabc1e77-404c-436b-bde1-be1b21d00584",
        "Explosive Growth",
        "{G}",
        Kind::Instant,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                }],
                kicker: Some("{5}"),
                bonus: &[Effect::Pump {
                    power: 5,
                    toughness: 5,
                    target: TargetKind::Creature,
                }],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "aec5d380-d354-4750-931a-6c91853e2edc",
        "Burst Lightning",
        "{R}",
        Kind::Instant,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::Damage {
                    amount: 2,
                    target: TargetKind::Any,
                }],
                kicker: Some("{4}"),
                bonus: &[Effect::Damage {
                    amount: 4,
                    target: TargetKind::Any,
                }],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "a48c3a2f-678b-4e70-a53f-258457d88d29",
        "Field Research",
        "{2}{U}",
        Kind::Sorcery,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::Draw(2)],
                kicker: Some("{2}{U}"),
                bonus: &[Effect::Draw(3)],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "52589a1d-bb98-4af2-8813-8598fb20b4f2",
        "Saproling Migration",
        "{1}{G}",
        Kind::Sorcery,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 2,
                    keywords: &[],
                }],
                kicker: Some("{4}"),
                bonus: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 4,
                    keywords: &[],
                }],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "805faf2e-97dc-4b77-bc02-a4cae980f041",
        "Reclaim the Wastes",
        "{G}",
        Kind::Sorcery,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::SearchLand {
                    count: 1,
                    tapped: false,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Hand,
                }],
                kicker: Some("{3}"),
                bonus: &[Effect::SearchLand {
                    count: 2,
                    tapped: false,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Hand,
                }],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "2af81d36-6479-4ba1-9dab-43574070cfdb",
        "Dauntless Unity",
        "{1}{W}",
        Kind::Instant,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::PumpAll {
                    power: 1,
                    toughness: 1,
                    controller_only: true,
                }],
                kicker: Some("{1}{W}"),
                bonus: &[Effect::PumpAll {
                    power: 2,
                    toughness: 1,
                    controller_only: true,
                }],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "62e55607-4c1f-46ab-aae7-391b65a125c4",
        "Hypnotic Cloud",
        "{1}{B}",
        Kind::Sorcery,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::Discard {
                    count: 1,
                    scope: DiscardScope::TargetPlayer,
                }],
                kicker: Some("{4}"),
                bonus: &[Effect::Discard {
                    count: 3,
                    scope: DiscardScope::TargetPlayer,
                }],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "5516cf97-805f-4a21-a4c6-2d6e55865336",
        "Cinderclasm",
        "{1}{R}",
        Kind::Instant,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::DamageAllCreatures(1)],
                kicker: Some("{R}"),
                bonus: &[Effect::DamageAllCreatures(2)],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "42525f8a-aee7-4811-8f05-471b559c2c4a",
        "Grow from the Ashes",
        "{2}{G}",
        Kind::Sorcery,
        &[
            Ability::SpellWithCosts {
                effect: &[Effect::SearchLand {
                    count: 1,
                    tapped: false,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                }],
                kicker: Some("{2}"),
                bonus: &[Effect::SearchLand {
                    count: 2,
                    tapped: false,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                }],
                additional: None,
            },
            Ability::KickedInstead,
        ],
    ),
    CardDef::spell(
        "6797195a-508f-45b1-964d-da842dc46ca8",
        "Mystic Repeal",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::PutOnLibraryBottom {
                target: TargetKind::Enchantment,
            }],
        }],
    ),
    CardDef::spell(
        "94b79c31-597f-484b-a684-f1520cae314a",
        "Prophetic Bolt",
        "{3}{U}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 4,
                    target: TargetKind::Any,
                },
                Effect::Dig {
                    count: 4,
                    filter: DigFilter::Any,
                },
            ],
        }],
    ),
    CardDef::spell(
        "1762732b-5423-40d4-a17e-4f814e27849b",
        "Supreme Will",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::CounterUnlessPays {
                    amount: 3,
                    target: TargetKind::Spell,
                }],
                &[Effect::Dig {
                    count: 4,
                    filter: DigFilter::Any,
                }],
            ],
        }],
    ),
    CardDef::spell(
        "87e82be6-d2b4-4c95-8466-477e8c6832e9",
        "Skycrash",
        "{1}{R}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Destroy {
                    target: TargetKind::Artifact,
                }],
            },
            Ability::Cycling { cost: "{R}" },
        ],
    ),
    CardDef::spell(
        "0eda1aff-c1f4-4171-a800-605396cc8168",
        "Toxin Analysis",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Deathtouch,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Lifelink,
                    target: TargetKind::Creature,
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "0cfd18a5-e06a-4cb5-b78e-de18ec641321",
        "Feed the Cauldron",
        "{2}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::CreatureManaValueAtMost(3),
                },
                Effect::Conditional {
                    condition: Condition::ItIsYourTurn,
                    then: &Effect::CreateFood(1),
                },
            ],
        }],
    ),
    CardDef::spell(
        "5503186a-46fe-4956-8ae3-5ab3343f8a93",
        "Gaea's Gift",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::AddCounter {
                    count: 1,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Reach,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Hexproof,
                    target: TargetKind::CreatureYouControl,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Indestructible,
                    target: TargetKind::CreatureYouControl,
                },
            ],
        }],
    ),
    CardDef::spell(
        "edbb5778-fa9a-4a1f-be4f-627630c3e3ca",
        "Mirran Mettle",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::Conditional {
                    condition: Condition::YouControl(Filter::Artifact, 3),
                    then: &Effect::Pump {
                        power: 2,
                        toughness: 2,
                        target: TargetKind::Creature,
                    },
                },
            ],
        }],
    ),
    CardDef::spell(
        "bd7550dd-dfc5-43cd-a117-1244ee3086a8",
        "Vraska's Contempt",
        "{2}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Exile {
                    target: TargetKind::CreatureOrPlaneswalker,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    CardDef::spell(
        "5180c85c-6add-4066-83c4-27fb1fd4de16",
        "Auspicious Arrival",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "48b92629-4196-4943-91fd-8c8d5f3fcaef",
        "On the Job",
        "{2}{W}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::PumpAll {
                    power: 2,
                    toughness: 1,
                    controller_only: true,
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "5cb4a0bc-196a-466b-a704-377f5c7eb5b7",
        "Survive the Night",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Indestructible,
                    target: TargetKind::Creature,
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    CardDef::spell(
        "eb485579-49c4-4834-9fba-a8ae2dde86e9",
        "Grim Bounty",
        "{2}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::CreatureOrPlaneswalker,
                },
                Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                },
            ],
        }],
    ),
    CardDef::spell(
        "29d5fd00-c616-4079-a91e-4da0bcaf9120",
        "Improvised Weaponry",
        "{2}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 2,
                    target: TargetKind::Any,
                },
                Effect::CreateTreasure {
                    count: 1,
                    tapped: false,
                },
            ],
        }],
    ),
    CardDef::spell(
        "1754a8db-060e-470f-94c0-37f12d82978a",
        "Reckless Charge",
        "{R}",
        Kind::Sorcery,
        &[
            Ability::Spell {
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
            },
            Ability::Flashback { cost: "{2}{R}" },
        ],
    ),
    CardDef::spell(
        "a4e1ecf4-bf72-4ae9-9993-9b9a6ca80da7",
        "Sylvan Might",
        "{1}{G}",
        Kind::Instant,
        &[
            Ability::Spell {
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
            },
            Ability::Flashback { cost: "{2}{G}{G}" },
        ],
    ),
    CardDef::spell(
        "04217c17-7c29-4b02-b9b6-bfa1df50d4bc",
        "Dematerialize",
        "{3}{U}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::Bounce {
                    target: TargetKind::Permanent,
                }],
            },
            Ability::Flashback { cost: "{5}{U}{U}" },
        ],
    ),
    CardDef::spell(
        "7023aa24-ef49-4973-8978-7d0d3af719d3",
        "Unburial Rites",
        "{4}{B}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::ReturnFromGraveyardToBattlefield {
                    target: TargetKind::GraveyardCreatureCard,
                }],
            },
            Ability::Flashback { cost: "{3}{W}" },
        ],
    ),
    CardDef::spell(
        "a9fa20df-b8d5-4de7-a2fa-6ced4bfcf979",
        "Dream Twist",
        "{U}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Mill {
                    count: 3,
                    scope: MillScope::TargetPlayer,
                }],
            },
            Ability::Flashback { cost: "{1}{U}" },
        ],
    ),
    CardDef::spell(
        "892cd7b7-58d0-4bc4-a904-4b64fadd7f3c",
        "Call of the Herd",
        "{2}{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::CreateToken {
                    power: 3,
                    toughness: 3,
                    count: 1,
                    keywords: &[],
                }],
            },
            Ability::Flashback { cost: "{3}{G}" },
        ],
    ),
    CardDef::spell(
        "1b12e978-4deb-4ccc-8ae6-462bc4598c90",
        "Shadowbeast Sighting",
        "{3}{G}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::CreateToken {
                    power: 4,
                    toughness: 4,
                    count: 1,
                    keywords: &[],
                }],
            },
            Ability::Flashback { cost: "{6}{G}" },
        ],
    ),
    CardDef::spell(
        "1a110be3-93ec-40ef-94a6-e4c43f1ce211",
        "Constricting Tendrils",
        "{U}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Pump {
                    power: -3,
                    toughness: 0,
                    target: TargetKind::Creature,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "6eb0d9a2-f9bb-4d8e-a1ca-896c42f8ad56",
        "Raking Claws",
        "{1}{R}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::GrantKeyword {
                    keyword: Keyword::DoubleStrike,
                    target: TargetKind::Creature,
                }],
            },
            Ability::Cycling { cost: "{2}" },
        ],
    ),
    CardDef::spell(
        "22844a75-7064-4108-921f-6a590aa2e71c",
        "Spark Spray",
        "{R}",
        Kind::Instant,
        &[
            Ability::Spell {
                effect: &[Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                }],
            },
            Ability::Cycling { cost: "{R}" },
        ],
    ),
    CardDef::spell(
        "5890a23e-1da0-432b-8dc8-85b92dee9ba1",
        "Agony Warp",
        "{U}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -3,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::Pump {
                    power: 0,
                    toughness: -3,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "e9a950d8-e6e2-42d6-83d7-a60c15d2035d",
        "Bounty of Might",
        "{4}{G}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
                Effect::Pump {
                    power: 3,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "ef01d3f6-c172-43fb-bc65-ff12567111da",
        "Tel-Jilad Defiance",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Protection(ProtectionFrom::Artifacts),
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    CardDef::spell(
        "94bda699-2b5d-4f5b-bee5-792b99d2b64a",
        "Samut's Sprint",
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
                    keyword: Keyword::Haste,
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "7d967a4c-2323-4361-a907-5ca9140d8793",
        "Battlewise Valor",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "3d09dbcd-188b-4b52-943e-947cbf2c0002",
        "Daring Escape",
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
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "d95f7af9-cabf-47e0-9ca4-e276ff6605b9",
        "Moan of the Unhallowed",
        "{2}{B}{B}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::CreateToken {
                    power: 2,
                    toughness: 2,
                    count: 2,
                    keywords: &[],
                }],
            },
            Ability::Flashback { cost: "{5}{B}{B}" },
        ],
    ),
    CardDef::spell(
        "a5134828-5876-4d17-b0bb-f7e80e54c100",
        "Dreadbore",
        "{B}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::CreatureOrPlaneswalker,
            }],
        }],
    ),
    CardDef::spell(
        "4a2d360c-1fad-4425-a1ab-5f713c45c7b3",
        "Join the Dance",
        "{G}{W}",
        Kind::Sorcery,
        &[
            Ability::Spell {
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 2,
                    keywords: &[],
                }],
            },
            Ability::Flashback { cost: "{3}{G}{W}" },
        ],
    ),
    CardDef::spell(
        "bfa1ac13-adbd-439a-90b2-9c506aec0836",
        "Seeds of Strength",
        "{G}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "09aa7744-680f-4c2a-8fa0-9cb0c176ae8f",
        "Lost in a Labyrinth",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -3,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::Scry(1),
            ],
        }],
    ),
    CardDef::spell(
        "9bf662e7-e63f-40c2-b163-1ebce47d8696",
        "Martial Glory",
        "{R}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::Pump {
                    power: 0,
                    toughness: 3,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    CardDef::spell(
        "127367b6-9cfe-4516-9bfd-5b951468a25c",
        "Thorin's Last Stand",
        "{2}{W}{W}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::PumpAll {
                    power: 2,
                    toughness: 1,
                    controller_only: true,
                }],
                &[
                    Effect::Destroy {
                        target: TargetKind::ArtifactOrEnchantment,
                    },
                    Effect::GainLife(2),
                ],
            ],
        }],
    ),
    CardDef::spell(
        "058490f4-0ada-45e6-b4f0-e433537f52d6",
        "Mouser Attack!",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Modal {
            modes: &[
                &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                }],
                &[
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
            ],
        }],
    ),
    CardDef::spell(
        "99a1a75b-20cf-4db9-a244-cc54411446c4",
        "Feed the Serpent",
        "{2}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::CreatureOrPlaneswalker,
            }],
        }],
    ),
    CardDef::spell(
        "a0fae55a-6edd-42ea-b909-ccc39a64a0ed",
        "Eat to Extinction",
        "{3}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Exile {
                    target: TargetKind::CreatureOrPlaneswalker,
                },
                Effect::Surveil(1),
            ],
        }],
    ),
    CardDef::spell(
        "a77058d9-d2b5-424a-bfe2-070b754051cb",
        "Shattering Blow",
        "{1}{R/W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Exile {
                target: TargetKind::Artifact,
            }],
        }],
    ),
];
