//! Spells that resolve two effects, with at most one of them targeting.

use super::super::{Ability, CardDef, Effect, Kind, TargetKind};

pub static CARDS: &[CardDef] = &[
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
        "ecf47c52-4065-4b81-acdc-878e74767bba",
        "Resupply",
        "{5}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(6), Effect::Draw(1)],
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
        "9a26559c-0ac5-42a7-b6ac-b39938c31026",
        "Healing Hands",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::LifeToTarget { amount: 4, gain: true }, Effect::Draw(1)],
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
        "b525f824-fcce-48cc-887d-98d4058b1d31",
        "Dosan's Oldest Chant",
        "{4}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::GainLife(6), Effect::Draw(1)],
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
        "691c0acb-1882-482f-9513-e7d010cc1d15",
        "Ritual of Rejuvenation",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(4), Effect::Draw(1)],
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
        "a5ae9732-9332-4f53-8608-52ecea32c5d2",
        "Revitalize",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(3), Effect::Draw(1)],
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
];
