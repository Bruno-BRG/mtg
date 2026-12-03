//! Generated wave 159: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, DiscardScope, Effect, Keyword, Kind, LandDestination, LandFilter, TargetKind};

pub static CARDS: &[CardDef] = &[
    // Target creature gains trample until end of turn. / Draw a card.
    CardDef::spell(
        "ed16926f-feb0-481a-8c5e-88ea119752cd",
        "Charge Through",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Trample,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Draw three cards.
    CardDef::spell(
        "4e9c9e24-7f41-402c-b346-e553cee90c58",
        "Harmonize",
        "{2}{G}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(3)],
        }],
    ),
    // Target creature can't block this turn. / Draw a card.
    CardDef::spell(
        "6062f91d-7ef0-4417-b5af-f4ee2105e559",
        "Renegade Tactics",
        "{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::CantBlock {
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Target creature gets -6/-6 until end of turn. You gain 2 life.
    CardDef::spell(
        "4af17ae0-1035-4cb2-8974-98b377bfaa48",
        "Syphon Fuel",
        "{4}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -6,
                    toughness: -6,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    // Destroy target artifact or enchantment. You gain 4 life.
    CardDef::spell(
        "7213d9e1-e9c6-45d8-bb7f-336c41e7b6f7",
        "Invoke the Divine",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::GainLife(4),
            ],
        }],
    ),
    // Target creature gains deathtouch until end of turn. / Draw a card.
    CardDef::spell(
        "3de4bf10-a502-4748-9118-5459684542a7",
        "Poison the Blade",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Deathtouch,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Winter's Intervention deals 2 damage to target creature. You gain 2 life.
    CardDef::spell(
        "b33d38fa-bbcf-4bcc-93a8-adbfd9c93faa",
        "Winter's Intervention",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 2,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    // Destroy target creature. You gain 2 life.
    CardDef::spell(
        "cf7df82f-937a-443f-813f-2bcc6944c5c0",
        "Sephiroth's Intervention",
        "{3}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    // Dark Nourishment deals 3 damage to any target. You gain 3 life.
    CardDef::spell(
        "053c4cf0-992b-4f76-b8d1-cd67f894172c",
        "Dark Nourishment",
        "{4}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    // Target creature gets +3/+1 until end of turn. / Create a Clue token.
    CardDef::spell(
        "0ff7c993-ba29-43b0-9639-7c4bc0292fa2",
        "Cunning Maneuver",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 3,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    // Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.
    CardDef::spell(
        "e7847ba5-e85e-417f-96c0-aef2e6f83994",
        "Shared Roots",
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
    // Draw two cards. Create a 1/1 white Glimmer enchantment creature token.
    CardDef::spell(
        "fe1ab8db-3994-4b6d-9eaf-75243a78b715",
        "Glimmerburst",
        "{3}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Draw(2),
                Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                },
            ],
        }],
    ),
    // Draw three cards.
    CardDef::spell(
        "c2ce12b6-2a6e-4179-9056-3eae7e5e7aab",
        "Concentrate",
        "{2}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(3)],
        }],
    ),
    // Return target creature to its owner's hand. You gain 2 life.
    CardDef::spell(
        "041afd23-1ecc-4cca-9244-fe42203ad689",
        "Dramatic Rescue",
        "{W}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    // Destroy target artifact or enchantment. / Draw a card.
    CardDef::spell(
        "244831cc-6383-4daf-aeee-ea4893fdb4c2",
        "Slice in Twain",
        "{2}{G}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Destroy target enchantment. You gain 2 life.
    CardDef::spell(
        "c71a0883-316c-4870-a029-25f16952fbc0",
        "Cursebreak",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Enchantment,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    // Destroy target tapped creature. You gain 2 life.
    CardDef::spell(
        "184c18b6-40e2-4f7f-a3bb-49bc695b68ec",
        "Eriette's Lullaby",
        "{1}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::TappedCreature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    // Target creature gets -1/-0 until end of turn. / Draw a card.
    CardDef::spell(
        "c0b86a7b-4912-43a7-ab89-c3432385baa1",
        "Fleeting Distraction",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -1,
                    toughness: -0,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Target creature gains deathtouch until end of turn. / Draw a card.
    CardDef::spell(
        "ae6f6255-865a-45fa-811d-ce477df730f2",
        "Bladebrand",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Deathtouch,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Destroy target land. / Draw a card.
    CardDef::spell(
        "a76ee318-8126-4ebf-884d-8369ae8726ac",
        "Implode",
        "{4}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Land,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Destroy target land. Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.
    CardDef::spell(
        "03bce9a7-6215-43ff-b4d0-55f96f683aba",
        "Frenzied Tilling",
        "{3}{R}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Land,
                },
                Effect::SearchLand {
                    count: 1,
                    tapped: true,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                },
            ],
        }],
    ),
    // Destroy target artifact or enchantment. You gain 3 life.
    CardDef::spell(
        "880e071a-6d6c-41c4-b2eb-c9e6626d0c7f",
        "Sanctify",
        "{1}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    // Target player discards a card. / Draw a card.
    CardDef::spell(
        "b89deafd-cb7c-4da7-ab9b-8f795554a705",
        "Unhinge",
        "{2}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Discard {
                    count: 1,
                    scope: DiscardScope::TargetPlayer,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Return target permanent card from your graveyard to your hand. You gain 4 life.
    CardDef::spell(
        "3546b93b-a7d1-451d-a369-22cc8ddcd00d",
        "Restore with Empathy",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::ReturnFromGraveyard {
                    target: TargetKind::GraveyardPermanentCard,
                },
                Effect::GainLife(4),
            ],
        }],
    ),
    // Target creature gains flying until end of turn. / Draw a card.
    CardDef::spell(
        "9746790c-a426-4135-8c9d-afb82a0c26b8",
        "Cloak of Feathers",
        "{U}",
        Kind::Sorcery,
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
];
