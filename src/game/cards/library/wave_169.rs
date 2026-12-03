//! Generated wave 169: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Kind, LibraryFilter, MillScope, TargetKind};

pub static CARDS: &[CardDef] = &[
    // Target player mills two cards. Draw two cards.
    CardDef::spell(
        "c4628454-65f0-4cf7-82b5-3c33e0b3a705",
        "Pilfered Plans",
        "{1}{U}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Mill {
                    count: 2,
                    scope: MillScope::TargetPlayer,
                },
                Effect::Draw(2),
            ],
        }],
    ),
    // Return target creature card from your graveyard to the battlefield.
    CardDef::spell(
        "dc798e6f-13c4-457c-b052-b7b65bc83cfe",
        "Zombify",
        "{3}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyardToBattlefield {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
    // Draw three cards. Target player mills three cards.
    CardDef::spell(
        "3ac987ac-3f81-4704-b42c-651f44670641",
        "Thassa's Bounty",
        "{5}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Draw(3),
                Effect::Mill {
                    count: 3,
                    scope: MillScope::TargetPlayer,
                },
            ],
        }],
    ),
    // Return target artifact card from your graveyard to the battlefield.
    CardDef::spell(
        "3f14b3a6-5490-4a50-9449-542e23f1d6b1",
        "Argivian Restoration",
        "{2}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyardToBattlefield {
                target: TargetKind::GraveyardArtifactCard,
            }],
        }],
    ),
    // Return target artifact card from your graveyard to the battlefield.
    CardDef::spell(
        "f60e2ac4-f21f-4232-abc8-db078472408b",
        "Refurbish",
        "{3}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyardToBattlefield {
                target: TargetKind::GraveyardArtifactCard,
            }],
        }],
    ),
    // Mill two cards. / Draw a card.
    CardDef::spell(
        "1f343724-6ecd-494f-8bfc-93676af4e173",
        "Mental Note",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Mill {
                    count: 2,
                    scope: MillScope::Controller,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Search your library for an instant or sorcery card, reveal it, put it into your hand, then shuffle.
    CardDef::spell(
        "66c04ee2-c1e0-45fb-aaf5-1b4459df80fc",
        "Solve the Equation",
        "{2}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLibrary {
                count: 1,
                filter: LibraryFilter::InstantOrSorcery,
            }],
        }],
    ),
];
