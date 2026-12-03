//! Generated wave 168: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Kind, LibraryFilter, MillScope, TargetKind};

pub static CARDS: &[CardDef] = &[
    // Search your library for an artifact card, reveal it, put it into your hand, then shuffle.
    CardDef::spell(
        "44e49332-b1e1-4b88-b508-516b55c67a1d",
        "Fabricate",
        "{2}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLibrary {
                count: 1,
                filter: LibraryFilter::Artifact,
            }],
        }],
    ),
    // Target player mills five cards.
    CardDef::spell(
        "aed4cfec-5cea-4987-890e-825b2802e9f9",
        "Tome Scour",
        "{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Mill {
                count: 5,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    // Return target creature card from your graveyard to the battlefield.
    CardDef::spell(
        "660ec88f-2063-404a-853e-c985e21d17b0",
        "Rise Again",
        "{4}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyardToBattlefield {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
    // Search your library for an enchantment card, reveal it, put it into your hand, then shuffle.
    CardDef::spell(
        "f06edd53-f3ac-44b0-a087-5670ba8f0fa5",
        "Idyllic Tutor",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLibrary {
                count: 1,
                filter: LibraryFilter::Enchantment,
            }],
        }],
    ),
    // Draw three cards. Target player mills three cards.
    CardDef::spell(
        "2f2359aa-9230-4519-b12e-ec395a8dd2a0",
        "Weight of Memory",
        "{3}{U}{U}",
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
    // Target player mills two cards. / Draw a card.
    CardDef::spell(
        "4afee6b3-55a4-44e5-b08c-85e0c813cd09",
        "Thought Scour",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Mill {
                    count: 2,
                    scope: MillScope::TargetPlayer,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Return target creature card from your graveyard to the battlefield.
    CardDef::spell(
        "a176b295-9406-4d6b-b15c-e81a72e66874",
        "Resurrection",
        "{2}{W}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyardToBattlefield {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
];
