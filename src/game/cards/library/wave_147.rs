//! Green creatures that may fetch a basic land or destroy an artifact or enchantment.

use super::super::{Ability, CardDef, Effect, LandDestination, LandFilter, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "e488ed05-d63a-4852-b5e9-d7357c60c3e6",
        "Viridian Emissary",
        "{1}{G}",
        2,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::May(SpellEffect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            })],
        }],
    ),
    CardDef::creature(
        "082a5372-b25a-4559-96b8-2d8d54199a38",
        "Conclave Naturalists",
        "{4}{G}",
        4,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            })],
        }],
    ),
    CardDef::creature(
        "e928f694-c53b-46c5-8390-fa24b53f559c",
        "Primal Druid",
        "{1}{G}",
        0,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::May(SpellEffect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            })],
        }],
    ),
    CardDef::creature(
        "14024eba-58aa-4c28-afbe-cde407f7ddd7",
        "Ondu Giant",
        "{3}{G}",
        2,
        4,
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
        "0d20e020-30e1-4deb-8dfc-4c5fe056193d",
        "Wild Wanderer",
        "{3}{G}",
        3,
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
];
