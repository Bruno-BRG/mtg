//! Generated wave 161: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Kind, TargetKind};

pub static CARDS: &[CardDef] = &[
    // Counter target spell unless its controller pays {6}.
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
    // Counter target spell unless its controller pays {1}.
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
    // Counter target spell unless its controller pays {1}.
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
    // Counter target artifact or creature spell unless its controller pays {4}.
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
    // Counter target spell unless its controller pays {3}.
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
    // Counter target spell unless its controller pays {2}.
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
    // Counter target artifact or creature spell unless its controller pays {4}.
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
    // Counter target spell unless its controller pays {4}.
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
    // Counter target noncreature spell unless its controller pays {2}.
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
    // Counter target instant or sorcery spell unless its controller pays {3}.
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
    // Counter target spell unless its controller pays {2}.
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
    // Target player loses 2 life and you gain 2 life. Create two Blood tokens.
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
];
