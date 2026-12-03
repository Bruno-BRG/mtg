//! Generated wave 158: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, Kind, LandDestination, LandFilter, TargetKind};

pub static CARDS: &[CardDef] = &[
    // Playful Shove deals 1 damage to any target. / Draw a card.
    CardDef::spell(
        "07956edf-34c1-4218-9784-ddbca13e380c",
        "Playful Shove",
        "{1}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Draw two cards.
    CardDef::spell(
        "cb3b35b8-f321-46d8-a441-6b9a6efa9021",
        "Divination",
        "{2}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(2)],
        }],
    ),
    // Target creature gets -2/-0 until end of turn. / Draw a card.
    CardDef::spell(
        "ab95fe13-c09b-4eed-aeae-fb1c5b6eb476",
        "Shocking Grasp",
        "{1}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -2,
                    toughness: -0,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Search your library for a basic land card, reveal it, put it into your hand, then shuffle. You gain 2 life.
    CardDef::spell(
        "46b394fc-a99c-44e7-9226-da0699167541",
        "Environmental Sciences",
        "{2}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::SearchLand {
                    count: 1,
                    tapped: false,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Hand,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    // Return target tapped creature to its owner's hand. / Draw a card.
    CardDef::spell(
        "c23cdb0e-2684-4ad1-b7dd-e355e3e9a221",
        "Galestrike",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Bounce {
                    target: TargetKind::TappedCreature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Target creature gains haste until end of turn. / Draw a card.
    CardDef::spell(
        "b86c0628-0b61-44f2-91cc-1c3c309631ce",
        "Expedite",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Haste,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Destroy target land. Create a 1/1 red Goblin creature token.
    CardDef::spell(
        "a6e750f9-ad86-4d60-98a3-78d11cd52cd1",
        "Survey the Wreckage",
        "{4}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Land,
                },
                Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                },
            ],
        }],
    ),
    // Destroy target land. You gain 4 life.
    CardDef::spell(
        "90b34a03-3270-412c-90ca-03c1b3e61222",
        "Maw of the Mire",
        "{4}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Land,
                },
                Effect::GainLife(4),
            ],
        }],
    ),
    // Target creature gets -1/-1 until end of turn. / Draw a card.
    CardDef::spell(
        "20f18447-2853-469b-b3b3-20d6bcafa6e7",
        "Afflict",
        "{2}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -1,
                    toughness: -1,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Put a +1/+1 counter on target creature. / Draw a card.
    CardDef::spell(
        "d0b4e925-1d59-41a1-bc06-9982695d778f",
        "Honor",
        "{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::AddCounter {
                    count: 1,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Destroy target enchantment. You gain 3 life.
    CardDef::spell(
        "b55c31d1-6b05-4ea1-a444-51ad57ebcfa0",
        "Ray of Dissolution",
        "{2}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Enchantment,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    // Zap deals 1 damage to any target. / Draw a card.
    CardDef::spell(
        "7502ce01-b762-40fe-a064-c7b20b08a722",
        "Zap",
        "{2}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Target creature gets +2/+2 until end of turn. You gain 2 life.
    CardDef::spell(
        "ac6094b6-d700-47e4-aed6-4d406018ec60",
        "Moment of Triumph",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    // Draw two cards.
    CardDef::spell(
        "1224718a-e1a7-473d-ac9d-497e624376cd",
        "Counsel of the Soratami",
        "{2}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(2)],
        }],
    ),
    // Draw two cards.
    CardDef::spell(
        "bddd159a-6a42-465c-afcc-69ad6695f35a",
        "Touch of Brilliance",
        "{3}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(2)],
        }],
    ),
    // Put a +1/+1 counter on target creature.
    CardDef::spell(
        "2b34e76b-86b3-464e-93e7-c3f2074028fb",
        "Battlegrowth",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::AddCounter {
                count: 1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // Target creature gets -4/-0 until end of turn. / Draw a card.
    CardDef::spell(
        "94c1f80e-65b7-4534-bfd4-1ae88274945b",
        "Befuddle",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -4,
                    toughness: -0,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Target creature can't be blocked this turn. / Draw a card.
    CardDef::spell(
        "cf5479c7-9e46-4a57-abe7-8cc670de89e4",
        "Enter the Enigma",
        "{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::CantBeBlocked {
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Destroy target creature with flying. You gain 2 life.
    CardDef::spell(
        "3b405858-83eb-4939-b86d-4ba190fca048",
        "Aerial Predation",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::FlyingCreature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    // Draw four cards.
    CardDef::spell(
        "6a123f44-0a72-46d0-a73d-b4ab01b6c2df",
        "Tidings",
        "{3}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::Draw(4)],
        }],
    ),
    // Target creature gains haste until end of turn. / Draw a card.
    CardDef::spell(
        "6a28dd88-db90-4f02-8aa9-39051d2c4763",
        "Accelerate",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::GrantKeyword {
                    keyword: Keyword::Haste,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Target creature can't be blocked this turn. / Draw a card.
    CardDef::spell(
        "a5a0c915-92a9-4eb0-a02a-c1571b00761b",
        "Touch of Invisibility",
        "{3}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::CantBeBlocked {
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
    // Destroy target creature. Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.
    CardDef::spell(
        "26a0ae4f-a48c-4333-a53f-70702b5b4c9e",
        "Deathsprout",
        "{1}{B}{B}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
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
    // Draw two cards.
    CardDef::spell(
        "2d4f0bc7-da7c-4749-a24c-b01f3eb5860c",
        "Quick Study",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Draw(2)],
        }],
    ),
    // Target creature gets -3/-0 until end of turn. / Draw a card.
    CardDef::spell(
        "e9aa1ab5-0085-4043-8272-64e10f3dcf2a",
        "Bewilder",
        "{2}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -3,
                    toughness: -0,
                    target: TargetKind::Creature,
                },
                Effect::Draw(1),
            ],
        }],
    ),
];
