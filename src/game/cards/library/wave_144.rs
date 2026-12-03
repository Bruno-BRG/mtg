//! Optional enters- and combat-damage triggers: graveyard recursion, artifact and
//! enchantment removal, basic land search, and a bounce.

use super::super::{Ability, CardDef, Effect, Keyword, LandDestination, LandFilter, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "39704000-65d3-4d39-849e-a3b617376bbc",
        "Eternal Witness",
        "{1}{G}{G}",
        2,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::ReturnGraveyardToHand {
                target: TargetKind::GraveyardCard,
            })],
        }],
    ),
    CardDef::creature(
        "1918ea65-ab7f-4d40-97fd-a656c892a2a1",
        "Reclamation Sage",
        "{2}{G}",
        2,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            })],
        }],
    ),
    CardDef::creature(
        "5deaa491-d95b-481f-aa47-8e7219174cc5",
        "Pharika's Mender",
        "{3}{B}{G}",
        4,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::ReturnGraveyardToHand {
                target: TargetKind::GraveyardCreatureOrEnchantmentCard,
            })],
        }],
    ),
    CardDef::creature(
        "3f10dfd9-9889-4d9e-872a-07623dee6b6b",
        "Centaur Rootcaster",
        "{3}{G}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::CombatDamage,
            effect: &[Effect::May(SpellEffect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            })],
        }],
    ),
    CardDef::creature(
        "883989d7-0efd-4f17-8eaa-cdcf51c09d04",
        "Gravedigger",
        "{3}{B}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::ReturnGraveyardToHand {
                target: TargetKind::GraveyardCreatureCard,
            })],
        }],
    ),
    CardDef::creature(
        "4930b9d5-939f-4463-9f9a-235aa3a4f8c4",
        "Bumbling Pangolin",
        "{3}{R}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Destroy {
                target: TargetKind::Artifact,
            })],
        }],
    ),
    CardDef::creature(
        "7980e24c-bcb4-479c-8012-f19f4e87f0bf",
        "Riddlemaster Sphinx",
        "{4}{U}{U}",
        5,
        5,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Bounce {
                target: TargetKind::CreatureOpponentControls,
            })],
        }],
    ),
];
