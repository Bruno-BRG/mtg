//! Optional enters-the-battlefield triggers: graveyard recursion, removal, and land search.

use super::super::{Ability, CardDef, Effect, Keyword, LandDestination, LandFilter, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "0282b59e-78ef-412d-bb76-fb337f32a213",
        "Treasure Hunter",
        "{2}{W}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::ReturnGraveyardToHand {
                target: TargetKind::GraveyardArtifactCard,
            })],
        }],
    ),
    CardDef::creature(
        "f06ab823-9591-460d-a896-3073d9843df0",
        "Cadaver Imp",
        "{1}{B}{B}",
        1,
        1,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::ReturnGraveyardToHand {
                target: TargetKind::GraveyardCreatureCard,
            })],
        }],
    ),
    CardDef::creature(
        "76549fc3-5798-4c70-bb70-802b6f597eb7",
        "Enlightened Ascetic",
        "{1}{W}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Destroy {
                target: TargetKind::Enchantment,
            })],
        }],
    ),
    CardDef::creature(
        "c2b258c1-5fb4-4072-bb32-ad364df1874a",
        "Quirion Trailblazer",
        "{3}{G}",
        1,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            })],
        }],
    ),
    CardDef::creature(
        "a7b40f74-893f-4bfc-87b2-7f8df4c912d8",
        "Batterhorn",
        "{4}{R}",
        4,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Destroy {
                target: TargetKind::Artifact,
            })],
        }],
    ),
    CardDef::creature(
        "d0957032-6d98-4cac-889b-890e9bfe1f86",
        "Auramancer",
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
];
