//! Generated wave 152: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, LandDestination, LandFilter, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    // {3}{U}, {T}: Draw a card, then discard a card.
    CardDef::creature(
        "4ac8a7c0-d935-4a60-ac32-dde73f5c75da",
        "Research Assistant",
        "{1}{U}",
        1,
        3,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{3}{U}",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
        }],
    ),
    // Landfall — Whenever a land you control enters, this creature gains flying until end of turn.
    CardDef::creature(
        "1739550d-3bd8-421b-b2a9-95dd3bff2ce2",
        "Fledgling Griffin",
        "{1}{W}",
        2,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::GrantKeywordSelf(Keyword::Flying)],
        }],
    ),
    // Flying / Whenever you cast a spell, return target permanent to its owner's hand.
    CardDef::creature(
        "db68f47b-f49a-4978-acdd-453ecfb948da",
        "Tidespout Tyrant",
        "{5}{U}{U}{U}",
        5,
        5,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::SpellCast,
            effect: &[Effect::Bounce {
                target: TargetKind::Permanent,
            }],
        }],
    ),
    // {1}{U}, {T}: Draw a card, then discard a card.
    CardDef::creature(
        "3e8a25fd-985f-49e5-b5b9-388571dfaec3",
        "Erratic Visionary",
        "{1}{U}",
        1,
        3,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{1}{U}",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
        }],
    ),
    // Sacrifice another creature: This creature gets +2/+2 until end of turn.
    CardDef::creature(
        "433821dd-9a38-4ace-b9d2-cd081784e957",
        "Blood Bairn",
        "{2}{B}",
        2,
        2,
        &[],
        &[Ability::SacrificeOtherActivated {
            tap: false,
            mana: "",
            effect: &[Effect::PumpSelf { power: 2, toughness: 2 }],
        }],
    ),
    // {B}, {T}: Target player loses 1 life. / {G}, {T}: Target creature gets +1/+1 until end of turn.
    CardDef::creature(
        "75a0b075-5414-48d3-a2b1-47dc20213e96",
        "Thunderscape Apprentice",
        "{R}",
        1,
        1,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "{B}",
                effect: &[Effect::LifeToTarget { amount: 1, gain: false }],
            },
            Ability::Activated {
                tap: true,
                mana: "{G}",
                effect: &[Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                }],
            },
        ],
    ),
    // {2}{U}, {T}: Target creature gets -2/-0 until end of turn.
    CardDef::creature(
        "af643949-7a9b-4195-8ab8-d43b1928b85a",
        "Aquus Steed",
        "{3}{U}",
        1,
        3,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{2}{U}",
            effect: &[Effect::Pump {
                power: -2,
                toughness: -0,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {1}{G}, {T}: Target creature gets -2/-0 until end of turn.
    CardDef::creature(
        "a4c9b18c-4993-4ce1-b2bd-ab14c9f3aad7",
        "Pradesh Gypsies",
        "{2}{G}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{1}{G}",
            effect: &[Effect::Pump {
                power: -2,
                toughness: -0,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {T}: Target creature gets -1/-1 until end of turn. / {4}{B}{B}, {T}, Sacrifice this creature: Target creature gets -6/-6 until end of turn.
    CardDef::creature(
        "8f99ec07-8af7-4e80-9f0e-fa304a94d4b4",
        "Disciple of Tevesh Szat",
        "{2}{B}{B}",
        3,
        1,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::Pump {
                    power: -1,
                    toughness: -1,
                    target: TargetKind::Creature,
                }],
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "{4}{B}{B}",
                effect: &[Effect::Pump {
                    power: -6,
                    toughness: -6,
                    target: TargetKind::Creature,
                }],
            },
        ],
    ),
    // Menace / When this creature enters, create two Blood tokens.
    CardDef::creature(
        "8fa79e35-1a83-431e-bf70-71860c288210",
        "Falkenrath Celebrants",
        "{4}{R}",
        4,
        4,
        &[Keyword::Menace],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::CreateBlood(2)],
        }],
    ),
    // Flying / When this creature enters, return target land to its owner's hand.
    CardDef::creature(
        "c0ee9e09-c4b1-4133-90a3-350677f0b72a",
        "Aven Fogbringer",
        "{3}{U}",
        2,
        1,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Bounce {
                target: TargetKind::Land,
            }],
        }],
    ),
    // {T}, Sacrifice this creature: Return target artifact card from your graveyard to your hand.
    CardDef::creature(
        "a6315323-cf82-46c0-b164-e6ea1bf809f4",
        "Rootwater Diver",
        "{U}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "",
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardArtifactCard,
            }],
        }],
    ),
    // Trample / Whenever this creature deals combat damage to a player, create a Blood token.
    CardDef::creature(
        "801741b8-b3a6-4f4a-9955-f3c29408b919",
        "Belligerent Guest",
        "{2}{R}",
        3,
        2,
        &[Keyword::Trample],
        &[Ability::Triggered {
            when: Trigger::CombatDamage,
            effect: &[Effect::CreateBlood(1)],
        }],
    ),
    // {1}{G}, Sacrifice this creature: Destroy target artifact or enchantment.
    CardDef::creature(
        "f03d4e0d-bddd-4835-91b8-11c2f15e54c3",
        "Caustic Caterpillar",
        "{G}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{1}{G}",
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    // When this creature enters, you may return target artifact to its owner's hand.
    CardDef::creature(
        "5d93a915-ffea-4f50-88ac-2b3253f7dfdf",
        "Dispersal Technician",
        "{4}{U}",
        3,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Bounce {
                target: TargetKind::Artifact,
            })],
        }],
    ),
    // Menace / {R}: This creature gets +1/-1 until end of turn.
    CardDef::creature(
        "73e40916-3502-448a-a509-f6a6ff3cd73d",
        "Flowstone Kavu",
        "{2}{R}",
        2,
        3,
        &[Keyword::Menace],
        &[Ability::Activated {
            tap: false,
            mana: "{R}",
            effect: &[Effect::PumpSelf {
                power: 1,
                toughness: -1,
            }],
        }],
    ),
    // Flying / {2}{U}: Tap target creature with flying.
    CardDef::creature(
        "01007d7f-e29b-49d5-bc60-44b2fb77ed3d",
        "Air Servant",
        "{4}{U}",
        4,
        3,
        &[Keyword::Flying],
        &[Ability::Activated {
            tap: false,
            mana: "{2}{U}",
            effect: &[Effect::Tap {
                target: TargetKind::FlyingCreature,
            }],
        }],
    ),
    // Flying / {B}{R}{G}, {T}: Target player draws a card.
    CardDef::creature(
        "ce050d13-7897-4889-a514-a7617a1ed686",
        "Xira Arien",
        "{B}{R}{G}",
        1,
        2,
        &[Keyword::Flying],
        &[Ability::Activated {
            tap: true,
            mana: "{B}{R}{G}",
            effect: &[Effect::DrawToTarget(1)],
        }],
    ),
    // {1}, Sacrifice another creature: Put a +1/+1 counter on this creature.
    CardDef::creature(
        "790f9433-7565-4f7f-88e8-8af762ea0296",
        "Hungry Ghoul",
        "{1}{B}",
        2,
        2,
        &[],
        &[Ability::SacrificeOtherActivated {
            tap: false,
            mana: "{1}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    // When this creature dies, target creature gets +1/+1 until end of turn. / {2}, Sacrifice this creature: Draw a card.
    CardDef::creature(
        "5cbd3c78-197a-40b9-94d1-bbb1ec1e64b1",
        "Marker Beetles",
        "{1}{G}{G}",
        2,
        3,
        &[],
        &[
            Ability::Triggered {
                when: Trigger::Dies,
                effect: &[Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                }],
            },
            Ability::SacrificeActivated {
                tap: false,
                mana: "{2}",
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
    // Flying / {G}, Sacrifice this creature: Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.
    CardDef::creature(
        "04f165aa-2986-47d1-912d-d50490a15c0b",
        "Silkwing Scout",
        "{2}{U}",
        2,
        1,
        &[Keyword::Flying],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{G}",
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    // {6}{U}: Draw two cards.
    CardDef::creature(
        "a800ffb4-0c48-41eb-b221-cf1d855131d9",
        "Oscorp Research Team",
        "{3}{U}",
        1,
        5,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{6}{U}",
            effect: &[Effect::Draw(2)],
        }],
    ),
    // {W}, Sacrifice this creature: Return target artifact card from your graveyard to your hand.
    CardDef::creature(
        "5909e77e-a930-4713-bca4-c6b265238c17",
        "Salvage Scout",
        "{W}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{W}",
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardArtifactCard,
            }],
        }],
    ),
    // Vigilance / {1}, Sacrifice this creature: Destroy target artifact or enchantment.
    CardDef::creature(
        "67ab8f9a-b17c-452f-b4ef-a3f91909e3de",
        "Undergrowth Leopard",
        "{1}{G}",
        2,
        2,
        &[Keyword::Vigilance],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{1}",
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    // When this creature enters, return target artifact or enchantment to its owner's hand.
    CardDef::creature(
        "7042fdc8-e2dd-4f9a-97b9-00d95c9eae74",
        "Stern Proctor",
        "{U}{U}",
        1,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Bounce {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
];
