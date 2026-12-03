//! Single-effect spells with land, artifact-or-enchantment, and mass pump effects.

use super::super::{Ability, CardDef, Effect, Keyword, Kind, TargetKind};

pub static CARDS: &[CardDef] = &[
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
        "dea15b53-2940-40e7-8d48-8ec11341da83",
        "Careful Study",
        "{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 2, discard: 2 }],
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
        "21df7db7-c23b-4dca-b9c8-c785d7007285",
        "Enhanced Awareness",
        "{4}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 3, discard: 1 }],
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
        "4f9fb948-86fb-497b-98bf-1f69eac9901e",
        "Sift",
        "{3}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 3, discard: 1 }],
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
        "da367981-9d6f-419f-9f58-f969b6183336",
        "Rain of Revelation",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 3, discard: 1 }],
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
        "1b069516-1465-4acf-b4b9-ca7f1238b4fe",
        "Catalog",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 2, discard: 1 }],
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
        "625690d3-7131-45de-adea-9c927241e661",
        "Ancestral Reminiscence",
        "{3}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::DrawThenDiscard { draw: 3, discard: 1 }],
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
];
