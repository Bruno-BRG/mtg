//! Generated wave 160: cards matched from the full catalog and reviewed in bulk.

use super::super::{
    Ability, CardDef, Effect, Keyword, Kind, LandDestination, LandFilter, SpellEffect, TargetKind, Trigger,
};

pub static CARDS: &[CardDef] = &[
    // Draw three cards.
    CardDef::spell(
        "ad4932ba-e272-4f22-89f5-a6153ca570b5",
        "Jace's Ingenuity",
        "{3}{U}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Draw(3)],
        }],
    ),
    // Search your library for a basic land card, reveal it, put it into your hand, then shuffle.
    CardDef::spell(
        "42018b2d-b8db-4d37-b42f-15ee0d1a22ee",
        "Lay of the Land",
        "{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: false,
                filter: LandFilter::Basic,
                destination: LandDestination::Hand,
            }],
        }],
    ),
    // Draw three cards.
    CardDef::spell(
        "115a5d53-8638-44a9-a889-f2d73a02e672",
        "Brilliant Plan",
        "{4}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(3)],
        }],
    ),
    // Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.
    CardDef::spell(
        "b8614b00-bf12-464e-8d13-61310e265ccb",
        "Natural Connection",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    // Target creature gains flying until end of turn. / Draw a card.
    CardDef::spell(
        "0841423d-7a27-4bc5-9ac2-0ba47648c6f1",
        "Leap",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Destroy target artifact or enchantment. You gain 2 life.
    CardDef::spell(
        "b8aa8840-31f8-4263-b992-40584e31595a",
        "Appetite for the Unnatural",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    // Return target creature card from your graveyard to your hand. / Draw a card.
    CardDef::spell(
        "f2f4e0a8-7af7-4422-a964-c19503692ba6",
        "Recover",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::ReturnFromGraveyard {
                    target: TargetKind::GraveyardCreatureCard,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Destroy target creature with power 4 or greater. You gain 3 life.
    CardDef::spell(
        "75d6eb18-a49d-4fa5-a333-78aafbc4abcb",
        "Triumphant Surge",
        "{3}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::CreaturePowerAtLeast(4),
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    // Draw two cards.
    CardDef::spell(
        "04e57fc1-1633-447f-ae32-ad7da25a4177",
        "Weave Fate",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Draw(2)],
        }],
    ),
    // {3}, {T}: Search your library for a basic land card, reveal it, put it into your hand, then shuffle.
    CardDef::artifact(
        "5440121d-d3b5-4d26-a2d9-674af73d449a",
        "Journeyer's Kite",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: false,
                filter: LandFilter::Basic,
                destination: LandDestination::Hand,
            }],
        }],
    ),
    // {2}, {T}: Draw a card, then discard a card.
    CardDef::artifact(
        "3d2db45f-4cdb-4b7f-a270-44b2b1482f69",
        "Jalum Tome",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
        }],
    ),
    // {T}: Target player loses 1 life.
    CardDef::artifact(
        "3686eb57-e9c8-480f-8ab4-2894e1b5fe20",
        "Onyx Goblet",
        "{2}{B}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::LifeToTarget { amount: 1, gain: false }],
        }],
    ),
    // At the beginning of your upkeep, draw a card. / {T}: This artifact deals 1 damage to any target.
    CardDef::artifact(
        "4eca883f-4e6e-4ccc-ad69-a706e24ee151",
        "Staff of Nin",
        "{6}",
        &[
            Ability::Triggered {
                when: Trigger::Upkeep,
                effect: &[Effect::Draw(1)],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                }],
            },
        ],
    ),
    // {2}: Target creature gains flying until end of turn. / {5}, {T}: Destroy target creature with flying.
    CardDef::artifact(
        "4910ee8b-ec00-4a5e-859e-b865b23117da",
        "Predator, Flagship",
        "{5}",
        &[
            Ability::Activated {
                tap: false,
                mana: "{2}",
                effect: &[Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "{5}",
                effect: &[Effect::Destroy {
                    target: TargetKind::FlyingCreature,
                }],
            },
        ],
    ),
    // {5}, {T}: Return target enchantment card from your graveyard to your hand.
    CardDef::artifact(
        "ccc3a7b4-ff44-4909-ab8d-35ba5d187815",
        "Skull of Orm",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{5}",
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardEnchantmentCard,
            }],
        }],
    ),
    // When Thrór's Map enters, search your library for a basic land card, reveal it, put it into your hand, then shuffle. / {2}, {T}: Draw a card, then discard a card.
    CardDef::artifact(
        "ad0dba36-d056-4bc1-987a-391da26ad267",
        "Thrór's Map",
        "{2}",
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::SearchLand {
                    count: 1,
                    tapped: false,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Hand,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "{2}",
                effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
            },
        ],
    ),
    // {5}, {T}: Draw two cards, then discard a card.
    CardDef::artifact(
        "decb78dd-03d7-43a0-8ff5-1b97c6f515c9",
        "Emmessi Tome",
        "{4}",
        &[Ability::Activated {
            tap: true,
            mana: "{5}",
            effect: &[Effect::DrawThenDiscard { draw: 2, discard: 1 }],
        }],
    ),
    // {T}: You gain 1 life. / {T}, Discard a card: You gain 3 life.
    CardDef::artifact(
        "1d8567c5-d068-42bb-a593-3849e65e29c0",
        "Skullmead Cauldron",
        "{4}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::GainLife(1)],
            },
            Ability::DiscardActivated {
                tap: true,
                mana: "",
                effect: &[Effect::GainLife(3)],
            },
        ],
    ),
    // {3}, {T}: Put a +1/+1 counter on target creature.
    CardDef::artifact(
        "4398ae9c-4177-4fee-95ba-e98b7f514f57",
        "Dragon Blood",
        "{3}",
        &[Ability::Activated {
            tap: true,
            mana: "{3}",
            effect: &[Effect::AddCounter {
                count: 1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {8}, {T}: Draw four cards.
    CardDef::artifact(
        "7622d6fe-73f2-417c-806c-8ca13192d271",
        "Tower of Fortunes",
        "{4}",
        &[Ability::Activated {
            tap: true,
            mana: "{8}",
            effect: &[Effect::Draw(4)],
        }],
    ),
    // Whenever a creature you control enters, you may destroy target artifact or enchantment.
    CardDef {
        rules_id: "a6222cc6-996e-4b73-af87-e837bf1eb921",
        name: "Aura Shards",
        cost: "{1}{G}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::AnotherCreatureEnters,
            effect: &[Effect::May(SpellEffect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            })],
        }],
    },
    // {T}, Sacrifice another creature: Each opponent loses 2 life and you gain 2 life.
    CardDef::creature(
        "d3166b10-5bc3-4db6-bb5b-81045d98e446",
        "Vermin Gorger",
        "{1}{B}",
        2,
        2,
        &[],
        &[Ability::SacrificeOtherActivated {
            tap: true,
            mana: "",
            effect: &[Effect::EachOpponentLoses(2), Effect::GainLife(2)],
        }],
    ),
    // Counter target spell unless its controller pays {1}. / Draw a card.
    CardDef::spell(
        "37b2fb23-f8b5-4f83-9b29-b18507acaa1a",
        "Runeboggle",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::CounterUnlessPays {
                    amount: 1,
                    target: TargetKind::Spell,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Counter target instant or sorcery spell unless its controller pays {1}. / Draw a card.
    CardDef::spell(
        "c000a02f-6b7e-4925-a938-59e645e980d7",
        "Disrupt",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::CounterUnlessPays {
                    amount: 1,
                    target: TargetKind::InstantOrSorcerySpell,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Counter target nonartifact spell unless its controller pays {2}.
    CardDef::spell(
        "6ea63dad-6afe-464e-ab19-fabd9709c6f9",
        "Revolutionary Rebuff",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::CounterUnlessPays {
                amount: 2,
                target: TargetKind::NonartifactSpell,
            }],
        }],
    ),
];
