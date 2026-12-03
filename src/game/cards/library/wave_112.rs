//! Spells with a single supported targeted effect from the full catalog.

use super::super::{Ability, CardDef, Effect, Kind, TargetKind};

pub static CARDS: &[CardDef] = &[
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
        "2237063a-2c2a-44fc-9103-c6e5db171ae5",
        "Opportunity",
        "{4}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DrawToTarget(4)],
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
        "95233b5e-9401-4d6d-8ec4-959ca22270ff",
        "Inspiration",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DrawToTarget(2)],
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
        "99b56515-f688-495c-b721-2b9abc6628c2",
        "Heroes' Reunion",
        "{G}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::LifeToTarget { amount: 7, gain: true }],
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
];
