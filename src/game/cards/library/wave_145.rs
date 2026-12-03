//! Optional enters-battlefield triggers: enchantment and artifact removal, basic land
//! search, bouncing a creature, and artifact recursion from the graveyard.

use super::super::{Ability, CardDef, Effect, Keyword, LandDestination, LandFilter, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "b222a639-dd46-40f9-835d-3c68b74c295e",
        "War Priest of Thune",
        "{1}{W}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Destroy {
                target: TargetKind::Enchantment,
            })],
        }],
    ),
    CardDef::creature(
        "320d0a4c-c556-4468-b934-bfdf17961a53",
        "Farhaven Elf",
        "{2}{G}",
        1,
        1,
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
        "d14c753e-c5bf-4c34-b408-ac367b6ca6ab",
        "Angler Drake",
        "{4}{U}{U}",
        4,
        4,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Bounce {
                target: TargetKind::Creature,
            })],
        }],
    ),
    CardDef::creature(
        "23723bc7-a68e-4810-bc87-60df916cbb8a",
        "Voidwielder",
        "{4}{U}",
        1,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Bounce {
                target: TargetKind::Creature,
            })],
        }],
    ),
    CardDef::creature(
        "6b9e72f4-0087-4a79-b9af-296c8b930a25",
        "Wild Celebrants",
        "{3}{R}{R}",
        5,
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
        "7678e008-f054-485d-ae21-6b97f83dd824",
        "Sanctum Gargoyle",
        "{3}{W}",
        2,
        3,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::ReturnGraveyardToHand {
                target: TargetKind::GraveyardArtifactCard,
            })],
        }],
    ),
];
