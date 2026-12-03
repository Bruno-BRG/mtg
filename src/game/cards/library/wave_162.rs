//! Generated wave 162: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, MillScope, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    // {U}, {T}: Target player mills two cards.
    CardDef::creature(
        "559bdfd6-8baf-430d-a4c4-5acf81e58b62",
        "Vedalken Entrancer",
        "{3}{U}",
        1,
        4,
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
    // Flying / At the beginning of your upkeep, you may return target creature card from your graveyard to the battlefield.
    CardDef::creature(
        "44b45bdd-829a-4fc1-ad37-17c2bd57fac8",
        "Reya Dawnbringer",
        "{6}{W}{W}{W}",
        4,
        6,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::Upkeep,
            effect: &[Effect::May(SpellEffect::ReturnGraveyardToBattlefield {
                target: TargetKind::GraveyardCreatureCard,
            })],
        }],
    ),
    // When this creature enters, each player mills three cards.
    CardDef::creature(
        "2791f1a5-bf29-48ac-8a41-88b7f97ede41",
        "Sibsig Host",
        "{4}{B}",
        2,
        6,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 3,
                scope: MillScope::EachPlayer,
            }],
        }],
    ),
    // {B}, {T}, Sacrifice this creature: Return target creature card from your graveyard to the battlefield.
    CardDef::creature(
        "c5981913-0e3c-4d1c-ace1-4bbc7c77e50d",
        "Doomed Necromancer",
        "{2}{B}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{B}",
            effect: &[Effect::ReturnFromGraveyardToBattlefield {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
    // Defender / {1}, {T}: Mill a card.
    CardDef::creature(
        "fed54d00-b11f-4529-864c-63a114617b36",
        "Excavated Wall",
        "{1}",
        0,
        4,
        &[Keyword::Defender],
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[Effect::Mill {
                count: 1,
                scope: MillScope::Controller,
            }],
        }],
    ),
    // Lifelink / When this creature dies, each player mills three cards.
    CardDef::creature(
        "848c544e-f896-4a6d-a786-02a23474e65a",
        "Koma's Faithful",
        "{2}{B}",
        3,
        1,
        &[Keyword::Lifelink],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Mill {
                count: 3,
                scope: MillScope::EachPlayer,
            }],
        }],
    ),
    // When this creature enters, target player mills four cards.
    CardDef::creature(
        "103b369c-da58-40e7-98aa-5a5471434bca",
        "Returned Centaur",
        "{3}{B}",
        2,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 4,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
];
