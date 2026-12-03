//! Generated wave 167: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, Kind, LibraryFilter, MillScope, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    // {T}: Draw a card, then discard a card. / {2}{U}{B}, {T}, Sacrifice this creature: Return target creature card from your graveyard to the battlefield.
    CardDef::creature(
        "d319c8a2-ae7b-4077-8b11-97937979fed2",
        "Obsessive Stitcher",
        "{1}{U}{B}",
        0,
        3,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "{2}{U}{B}",
                effect: &[Effect::ReturnFromGraveyardToBattlefield {
                    target: TargetKind::GraveyardCreatureCard,
                }],
            },
        ],
    ),
    // When this creature dies, target player mills five cards.
    CardDef::creature(
        "f13b5ba6-0de1-4f5c-867b-57e2c10bde8e",
        "Rotcrown Ghoul",
        "{4}{U}",
        3,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Mill {
                count: 5,
                scope: MillScope::TargetPlayer,
            }],
        }],
    ),
    // Deathtouch / When this creature enters, mill two cards.
    CardDef::creature(
        "149cbb84-c0d0-4636-a440-2b2898f95ec7",
        "Venomized Cat",
        "{2}{B}",
        2,
        3,
        &[Keyword::Deathtouch],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 2,
                scope: MillScope::Controller,
            }],
        }],
    ),
    // Lifelink / When this creature enters, mill two cards.
    CardDef::creature(
        "c2412fea-4591-4345-913f-edc2da9ad975",
        "Scarblade Scout",
        "{1}{B}",
        2,
        2,
        &[Keyword::Lifelink],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Mill {
                count: 2,
                scope: MillScope::Controller,
            }],
        }],
    ),
    // When this creature dies, each player mills three cards.
    CardDef::creature(
        "9ea61098-2c6a-48d2-b99f-f3065c67d8e3",
        "Returned Reveler",
        "{1}{B}",
        1,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::Dies,
            effect: &[Effect::Mill {
                count: 3,
                scope: MillScope::EachPlayer,
            }],
        }],
    ),
    // Sacrifice this creature: Mill three cards.
    CardDef::creature(
        "270a26ce-3435-4fef-bc34-abbc6f1cf3f4",
        "Morgue Thrull",
        "{2}{B}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Mill {
                count: 3,
                scope: MillScope::Controller,
            }],
        }],
    ),
    // Search your library for up to two enchantment cards, reveal them, put them into your hand, then shuffle.
    CardDef::spell(
        "1d1d6d76-f399-475a-b5cd-544bd7c6d967",
        "Plea for Guidance",
        "{5}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLibrary {
                count: 2,
                filter: LibraryFilter::Enchantment,
            }],
        }],
    ),
];
