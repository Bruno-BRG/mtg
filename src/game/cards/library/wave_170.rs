//! Generated wave 170: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Kind, MillScope, TargetKind};

pub static CARDS: &[CardDef] = &[
    // Return target creature card from your graveyard to the battlefield. You gain 3 life.
    CardDef::spell(
        "3ba16fbf-2d44-4337-87cb-6ff6b84a258a",
        "Emerge from the Cocoon",
        "{4}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::ReturnFromGraveyardToBattlefield {
                    target: TargetKind::GraveyardCreatureCard,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    // {2}, {T}: Target player mills two cards.
    CardDef::artifact(
        "c2051fd0-99cf-4e11-a625-8294e6767e5b",
        "Millstone",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::Mill {
                count: 2,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    // {T}: Each player mills a card.
    CardDef::artifact(
        "863e7c2a-698c-4dce-a10b-ca58e4affa57",
        "Ghoulcaller's Bell",
        "{1}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Mill {
                count: 1,
                scope: MillScope::EachPlayer,
            }],
        }],
    ),
    // {3}: Each player mills two cards.
    CardDef::artifact(
        "627805a0-535f-4cba-8176-a4de290b9c15",
        "Whetstone",
        "{3}",
        &[Ability::Activated {
            tap: false,
            mana: "{3}",
            effect: &[Effect::Mill {
                count: 2,
                scope: MillScope::EachPlayer,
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
