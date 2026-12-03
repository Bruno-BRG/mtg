//! Cards re-enabled once sacrifice costs and triggered land search existed.

use super::super::{Ability, CardDef, Effect, LandDestination, LandFilter, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "7a8b1c49-8594-426d-b585-41140235bb0e",
        "Sakura-Tribe Elder",
        "{1}{G}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::artifact(
        "d23ffdb7-9f8e-4376-9431-cf1c1814f2c4",
        "Sunbeam Spellbomb",
        "{1}",
        &[
            Ability::SacrificeActivated {
                tap: true,
                mana: "",
                effect: &[Effect::GainLife(5)],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "{1}",
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
    CardDef::creature(
        "2476e42b-b209-4207-8ed9-cb668f89b218",
        "Wood Elves",
        "{2}{G}",
        1,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: false,
                filter: LandFilter::Forest,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
];
