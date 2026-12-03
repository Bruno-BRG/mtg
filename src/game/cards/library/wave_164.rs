//! Generated wave 164: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, MillScope, SpellEffect, Trigger};

pub static CARDS: &[CardDef] = &[
    // {U}, {T}: Target player mills two cards.
    CardDef::creature(
        "220dede5-472c-4a09-bdf0-73e722d9d4d2",
        "Merfolk Mesmerist",
        "{1}{U}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{U}",
            effect: &[Effect::Mill {
                count: 2,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    // Trample / When this creature enters, mill three cards.
    CardDef::creature(
        "3a1712dc-8f4c-407f-83ea-3a1c59c437d1",
        "Excavation Mole",
        "{2}{G}",
        3,
        3,
        &[Keyword::Trample],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 3,
                scope: MillScope::Controller,
            }],
        }],
    ),
    // Deathtouch / When this creature enters, you may mill two cards.
    CardDef::creature(
        "ccc9d22c-dfce-4136-aed8-a5fe9bb852f2",
        "Deathcap Marionette",
        "{1}{B}",
        1,
        1,
        &[Keyword::Deathtouch],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Mill {
                count: 2,
                scope: MillScope::Controller,
            })],
        }],
    ),
    // When this creature enters, mill two cards.
    CardDef::creature(
        "9ae13f9f-1018-4c6a-bd65-f0ab9f83674c",
        "Wailing Ghoul",
        "{1}{B}",
        1,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 2,
                scope: MillScope::Controller,
            }],
        }],
    ),
    // Flying / When this creature dies, target player mills five cards.
    CardDef::creature(
        "947f44b0-91be-4115-b499-57893f0f69a9",
        "Mindeye Drake",
        "{4}{U}",
        2,
        5,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Mill {
                count: 5,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    // Landfall — Whenever a land you control enters, target player mills three cards.
    CardDef::creature(
        "d109b70e-862f-4d8a-8b40-ef6dc904868f",
        "Hedron Crab",
        "{U}",
        0,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::Mill {
                count: 3,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    // When this creature enters, mill two cards.
    CardDef::creature(
        "f83c3936-1d30-4b1b-85ae-64c2be7d37c0",
        "Sultai Skullkeeper",
        "{1}{U}",
        2,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 2,
                scope: MillScope::Controller,
            }],
        }],
    ),
];
