//! Generated wave 166: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, MillScope, SpellEffect, Trigger};

pub static CARDS: &[CardDef] = &[
    // When this creature enters, mill two cards.
    CardDef::creature(
        "0efc87bc-2ae9-423d-8f95-6dbd18b57745",
        "Screeching Skaab",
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
    // Flying / Whenever this creature attacks, mill a card.
    CardDef::creature(
        "bc2f3efb-1526-48c0-842a-374af63ea467",
        "Screaming Phantom",
        "{2}{B}",
        2,
        2,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::Attacks,
            effect: &[Effect::Mill {
                count: 1,
                scope: MillScope::Controller,
            }],
        }],
    ),
    // {U}, {T}, Discard a card: Target player mills three cards.
    CardDef::creature(
        "7e897f14-8775-4bc3-a3b2-b149f79ec702",
        "Seer of the Last Tomorrow",
        "{2}{U}",
        1,
        4,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{U}",
            effect: &[Effect::Mill {
                count: 3,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    // When this creature enters, mill four cards.
    CardDef::creature(
        "325f228e-46ff-43e2-bc1d-c2d2df443c51",
        "Laboratory Brute",
        "{3}{U}",
        3,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 4,
                scope: MillScope::Controller,
            }],
        }],
    ),
    // Lifelink / When this creature enters, target player mills two cards.
    CardDef::creature(
        "a59da027-b5dd-4920-b3a1-9da05fcb1977",
        "Desperate Bloodseeker",
        "{1}{B}",
        2,
        2,
        &[Keyword::Lifelink],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 2,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    // Deathtouch / When this creature enters, mill three cards.
    CardDef::creature(
        "9aefa5cb-8922-422e-b3c7-4cc3a418c373",
        "Venomous Hierophant",
        "{3}{B}",
        3,
        3,
        &[Keyword::Deathtouch],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 3,
                scope: MillScope::Controller,
            }],
        }],
    ),
    // Reach / When this creature enters, you may mill two cards.
    CardDef::creature(
        "b75a3639-a917-4700-a093-14a4cda78d9f",
        "Mineshaft Spider",
        "{3}{G}",
        3,
        4,
        &[Keyword::Reach],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Mill {
                count: 2,
                scope: MillScope::Controller,
            })],
        }],
    ),
];
