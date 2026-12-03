//! Modal choose-one spells whose every mode is a supported effect.

use super::super::{Ability, CardDef, Effect, Kind, TargetKind};

pub static CARDS: &[CardDef] = &[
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
];
