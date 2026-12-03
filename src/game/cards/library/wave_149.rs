//! White lifegain and counter enchantments plus Solemn Simulacrum.

use super::super::{Ability, CardDef, Effect, Kind, LandDestination, LandFilter, SpellEffect, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef {
        rules_id: "de4da30d-5c72-4323-b305-7277038b4a05",
        name: "Ajani's Mantra",
        cost: "{1}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::Upkeep,
            effect: &[Effect::MayGainLife(1)],
        }],
    },
    CardDef {
        rules_id: "c9045fcb-b633-4c35-8058-6234311551ae",
        name: "Ajani's Welcome",
        cost: "{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::AnotherCreatureEnters,
            effect: &[Effect::GainLife(1)],
        }],
    },
    CardDef {
        rules_id: "5296e353-2efc-4d72-a877-7957eff630b9",
        name: "Cathars' Crusade",
        cost: "{3}{W}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::AnotherCreatureEnters,
            effect: &[Effect::AddCounterEachOther(1)],
        }],
    },
    CardDef {
        rules_id: "848672be-b1cd-40ef-a7ed-ce1620aebd2e",
        name: "Contemplation",
        cost: "{1}{W}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::SpellCast,
            effect: &[Effect::GainLife(1)],
        }],
    },
    CardDef::creature(
        "daafd816-f7c1-4630-9e5c-a1e5db570a35",
        "Solemn Simulacrum",
        "{4}",
        2,
        2,
        &[],
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::May(SpellEffect::SearchLand {
                    count: 1,
                    tapped: true,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                })],
            },
            Ability::Triggered {
                when: Trigger::Dies,
                effect: &[Effect::MayDraw(1)],
            },
        ],
    ),
];
