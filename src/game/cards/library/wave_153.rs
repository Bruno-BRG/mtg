//! Generated wave 153: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, LandDestination, LandFilter, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    // When this creature enters, you may return target land to its owner's hand.
    CardDef::creature(
        "708593e6-787b-4f76-a86c-1d52857493ea",
        "Glowing Anemone",
        "{3}{U}",
        1,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Bounce {
                target: TargetKind::Land,
            })],
        }],
    ),
    // {1}{W}, {T}, Sacrifice this creature: Destroy target artifact or enchantment.
    CardDef::creature(
        "ec3e5741-88d7-4837-9b43-ba8304d9ee74",
        "Capashen Unicorn",
        "{1}{W}",
        1,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{1}{W}",
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    // {B}, {T}, Discard a card: Target creature gets -1/-1 until end of turn.
    CardDef::creature(
        "7a1e3438-dbee-473a-8556-d4e28b939266",
        "Plague Witch",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{B}",
            effect: &[Effect::Pump {
                power: -1,
                toughness: -1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {T}: Untap target land.
    CardDef::creature(
        "66a3645f-2b71-4816-a1f2-6cd4e987882f",
        "Blossom Dryad",
        "{2}{G}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Untap {
                target: TargetKind::Land,
            }],
        }],
    ),
    // When this creature enters, you may untap target permanent.
    CardDef::creature(
        "b07ec8f9-ffa9-43e9-bd75-babf3f8ed322",
        "Eager Beaver",
        "{2}{G}",
        3,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Untap {
                target: TargetKind::Permanent,
            })],
        }],
    ),
    // Flying / {T}, Sacrifice this creature: Target creature gets -2/-2 until end of turn.
    CardDef::creature(
        "f3e2c6ac-455e-4d99-983b-1b154fd8bb24",
        "Phyrexian Debaser",
        "{3}{B}",
        2,
        2,
        &[Keyword::Flying],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "",
            effect: &[Effect::Pump {
                power: -2,
                toughness: -2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // Lifelink / {1}, Sacrifice this creature: Destroy target artifact or enchantment.
    CardDef::creature(
        "dc0517ca-b271-49a1-a286-c20f4e5b9309",
        "Shattered Acolyte",
        "{1}{W}",
        2,
        2,
        &[Keyword::Lifelink],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{1}",
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    // {1}, Sacrifice this creature: Destroy target artifact or enchantment.
    CardDef::creature(
        "119d4579-26e6-4985-b232-40d11d60fd96",
        "Inspired Insurgent",
        "{1}{W}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{1}",
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    // {1}, Sacrifice another creature: This creature deals 1 damage to any target.
    CardDef::creature(
        "a8b85603-0ac6-4587-9724-e35ac06ffab9",
        "Blazing Hellhound",
        "{2}{B}{R}",
        4,
        3,
        &[],
        &[Ability::SacrificeOtherActivated {
            tap: false,
            mana: "{1}",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    // When this creature enters, create a Blood token.
    CardDef::creature(
        "87845cc2-bf5d-491d-bfa2-b33b034557a4",
        "Blood Servitor",
        "{3}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateBlood(1)],
        }],
    ),
    // Defender / Sacrifice another creature: This creature gains deathtouch until end of turn.
    CardDef::creature(
        "84234e51-e5d6-43d9-89d0-f0398fc6b7fd",
        "Corpse Blockade",
        "{2}{B}",
        1,
        4,
        &[Keyword::Defender],
        &[Ability::SacrificeOtherActivated {
            tap: false,
            mana: "",
            effect: &[Effect::GrantKeywordSelf(Keyword::Deathtouch)],
        }],
    ),
    // Discard a card: This creature gets +0/+4 until end of turn.
    CardDef::creature(
        "1d23e47a-21d5-4d7e-8aa0-3b3064da5967",
        "Tireless Tribe",
        "{W}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: false,
            mana: "",
            effect: &[Effect::PumpSelf { power: 0, toughness: 4 }],
        }],
    ),
    // Flying / {1}{B}, Discard a card: This creature gets +2/+2 until end of turn.
    CardDef::creature(
        "16705695-1ba8-4169-974f-d8c683ab2652",
        "Stalking Bloodsucker",
        "{4}{B}{B}",
        4,
        4,
        &[Keyword::Flying],
        &[Ability::DiscardActivated {
            tap: false,
            mana: "{1}{B}",
            effect: &[Effect::PumpSelf { power: 2, toughness: 2 }],
        }],
    ),
    // {3}{G}, {T}: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.
    CardDef::creature(
        "2f70f45f-aad0-47d5-9ed1-d5b1d591f775",
        "Frontier Guide",
        "{1}{G}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{3}{G}",
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    // Defender / {R}: This creature gets +1/-1 until end of turn.
    CardDef::creature(
        "89844c2f-f0a4-41c6-ad8c-d559fcaec85c",
        "Flowstone Wall",
        "{2}{R}",
        0,
        6,
        &[Keyword::Defender],
        &[Ability::Activated {
            tap: false,
            mana: "{R}",
            effect: &[Effect::PumpSelf {
                power: 1,
                toughness: -1,
            }],
        }],
    ),
    // Landfall — Whenever a land you control enters, put a +1/+1 counter on this creature.
    CardDef::creature(
        "803608aa-ae69-45d2-ae48-f1688d2a6a0d",
        "Xindi Surveyors",
        "{2}{G}",
        3,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    // {7}: Draw two cards.
    CardDef::creature(
        "793a51ab-59fb-424f-a315-3f63e8990322",
        "Third Path Savant",
        "{2}{U}",
        2,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{7}",
            effect: &[Effect::Draw(2)],
        }],
    ),
    // {1}, Sacrifice this creature: Destroy target artifact or enchantment.
    CardDef::creature(
        "592364bf-68b5-4ea0-97d6-c7cadce940fd",
        "Thrashing Brontodon",
        "{1}{G}{G}",
        3,
        4,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{1}",
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    // Landfall — Whenever a land you control enters, put a +1/+1 counter on this creature.
    CardDef::creature(
        "bcae0517-f7d1-4b67-9ca3-608f2d8a70f9",
        "Vinelasher Kudzu",
        "{1}{G}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    // {1}{B}, {T}: Target player loses 1 life.
    CardDef::creature(
        "4b0b14d4-41de-42ac-9894-77bbcebaabfc",
        "Acolyte of Xathrid",
        "{B}",
        0,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{1}{B}",
            effect: &[Effect::LifeToTarget { amount: 1, gain: false }],
        }],
    ),
    // {R}: This creature gets +1/-1 until end of turn.
    CardDef::creature(
        "5fa18f23-c995-4fcc-8e95-bbf76426e703",
        "Viashino Slasher",
        "{1}{R}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{R}",
            effect: &[Effect::PumpSelf {
                power: 1,
                toughness: -1,
            }],
        }],
    ),
    // {T}: Destroy target creature with power 4 or greater.
    CardDef::creature(
        "43ec71e9-0024-4f8f-b499-541fb7607fcd",
        "Intrepid Hero",
        "{2}{W}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Destroy {
                target: TargetKind::CreaturePowerAtLeast(4),
            }],
        }],
    ),
    // {6}{U}, Sacrifice this creature: Draw three cards.
    CardDef::creature(
        "d2897635-b387-485d-932f-5655244a381f",
        "Eidolon of Philosophy",
        "{U}",
        1,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{6}{U}",
            effect: &[Effect::Draw(3)],
        }],
    ),
    // {U}: This creature gets +1/-1 until end of turn.
    CardDef::creature(
        "4826219d-c9f0-4589-8b5e-32128259c374",
        "Watercourser",
        "{2}{U}",
        2,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{U}",
            effect: &[Effect::PumpSelf {
                power: 1,
                toughness: -1,
            }],
        }],
    ),
    // {1}{W}, {T}, Discard a card: Create two 1/1 white Citizen creature tokens.
    CardDef::creature(
        "c5ba6543-ede7-45a5-8e8d-e17d3f545d3f",
        "Icatian Crier",
        "{2}{W}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{1}{W}",
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 2,
                keywords: &[],
            }],
        }],
    ),
];
