//! Wave 03 cards added by a delegated batch.

use super::super::{Ability, CardDef, Effect, Kind, LandDestination, LandFilter};

pub static CARDS: &[CardDef] = &[
    CardDef::spell(
        "a78f5d3f-74d6-4ec1-89c4-e24639d3f4ba",
        "Cultivate",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 2,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Split,
            }],
        }],
    ),
    CardDef::spell(
        "dde15e36-ad2d-4438-9b51-78a04bc80779",
        "Farseek",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::PlainsIslandSwampMountain,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "90c423cc-1264-4067-9c50-e7c88c68ef2d",
        "Kodama's Reach",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 2,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Split,
            }],
        }],
    ),
    CardDef::spell(
        "6a55cafa-cb5c-482c-b3c9-1b1f4f0c698d",
        "Nature's Lore",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: false,
                filter: LandFilter::Forest,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "099c081d-06ae-4ca5-ab3b-f70d01509258",
        "Rampant Growth",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "860c0808-3ec1-4182-bf83-783720a02780",
        "Skyshroud Claim",
        "{3}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 2,
                tapped: false,
                filter: LandFilter::Forest,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    CardDef::spell(
        "99bf792f-963e-4509-8d3c-7db129c6a77f",
        "Three Visits",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: false,
                filter: LandFilter::Forest,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
];
