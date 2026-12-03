//! Graveyard recursion, basic land search, a bounce, and a death draw.

use super::super::{Ability, CardDef, Effect, Keyword, LandDestination, LandFilter, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "43ae8147-bf25-44f9-b75f-837b81ebe0de",
        "Youthful Scholar",
        "{3}{U}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Draw(2)],
        }],
    ),
    CardDef::creature(
        "31c729e2-4e55-4a14-a288-9c3473e58b88",
        "Monk Idealist",
        "{2}{W}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::ReturnGraveyardToHand {
                target: TargetKind::GraveyardEnchantmentCard,
            })],
        }],
    ),
    CardDef::creature(
        "44af3038-5106-42e3-b9ed-29db209de4d1",
        "Wild Crocodile",
        "{1}{G}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: false,
                filter: LandFilter::Basic,
                destination: LandDestination::Hand,
            }],
        }],
    ),
    CardDef::creature(
        "b569fadd-d9ca-4b0d-bee2-9d45574e56f0",
        "Griffin Dreamfinder",
        "{3}{W}{W}",
        1,
        4,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::ReturnGraveyardToHand {
                target: TargetKind::GraveyardEnchantmentCard,
            })],
        }],
    ),
    CardDef::creature(
        "e5634d1a-ca4b-4528-9e0e-b88f1025d434",
        "Separatist Voidmage",
        "{3}{U}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Bounce {
                target: TargetKind::Creature,
            })],
        }],
    ),
];
