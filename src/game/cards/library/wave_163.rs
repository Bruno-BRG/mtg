//! Generated wave 163: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, MillScope, SpellEffect, Trigger};

pub static CARDS: &[CardDef] = &[
    // {3}: Target player mills three cards.
    CardDef::creature(
        "b261067f-b5de-41cc-ba9e-6ef4c061e170",
        "Ambassador Laquatus",
        "{1}{U}{U}",
        1,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{3}",
            effect: &[Effect::Mill {
                count: 3,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    // When this creature enters, mill three cards.
    CardDef::creature(
        "8b6a8b3e-2709-4036-838b-56cc82b0d917",
        "Necromancer's Assistant",
        "{2}{B}",
        3,
        1,
        &[],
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
        "cea2bb34-e328-44fb-918a-72208c9457e4",
        "Daggerfang Duo",
        "{2}{B}",
        3,
        2,
        &[Keyword::Deathtouch],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Mill {
                count: 2,
                scope: MillScope::Controller,
            })],
        }],
    ),
    // {T}: Target player mills a card.
    CardDef::creature(
        "8e63626d-f55c-4155-9712-511f591c0614",
        "Cathartic Adept",
        "{U}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Mill {
                count: 1,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    // Defender / When this creature enters, target player mills four cards.
    CardDef::creature(
        "cf0937c0-fe01-49e7-8f69-a0942bdeca22",
        "Wall of Lost Thoughts",
        "{1}{U}",
        0,
        4,
        &[Keyword::Defender],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 4,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    // When this creature dies, mill four cards.
    CardDef::creature(
        "05445d18-3590-4216-9392-9438d9f9395d",
        "Forsaken Drifters",
        "{3}{B}",
        4,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Mill {
                count: 4,
                scope: MillScope::Controller,
            }],
        }],
    ),
    // Flying / Whenever this creature deals combat damage to a player, each player mills a card.
    CardDef::creature(
        "374b02bb-8dc7-45ec-8c6b-4b9dfb52795f",
        "Eye Collector",
        "{B}",
        1,
        1,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::CombatDamage,
            effect: &[Effect::Mill {
                count: 1,
                scope: MillScope::EachPlayer,
            }],
        }],
    ),
];
