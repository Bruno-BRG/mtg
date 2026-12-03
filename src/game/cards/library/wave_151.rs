//! Generated wave 151: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    // Deathtouch / Whenever another creature you control enters, you gain 1 life. / Whenever another creature you control dies, each opponent loses 1 life.
    CardDef::creature(
        "1c3f0ffe-cf51-4c30-8cd5-9e3c7e92c019",
        "Elas il-Kor, Sadistic Pilgrim",
        "{W}{B}",
        2,
        2,
        &[Keyword::Deathtouch],
        &[
            Ability::Triggered {
                when: Trigger::AnotherCreatureEnters,
                effect: &[Effect::GainLife(1)],
            },
            Ability::Triggered {
                when: Trigger::AnotherCreatureDies,
                effect: &[Effect::EachOpponentLoses(1)],
            },
        ],
    ),
    // {1}, {T}, Sacrifice this creature: Return target instant or sorcery card from your graveyard to your hand.
    CardDef::creature(
        "34ffaefe-1b9e-418d-9760-b7d546f03542",
        "Scribe of the Mindful",
        "{2}{U}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{1}",
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardInstantOrSorceryCard,
            }],
        }],
    ),
    // Reach / When this creature enters, you may destroy target creature with flying.
    CardDef::creature(
        "18f45424-2c26-43fa-9afe-eeb22ce772e1",
        "Stingerfling Spider",
        "{4}{G}",
        2,
        5,
        &[Keyword::Reach],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Destroy {
                target: TargetKind::FlyingCreature,
            })],
        }],
    ),
    // {T}: Draw a card, then discard a card.
    CardDef::creature(
        "1c9d2542-501d-4dfe-8642-962d0299ca45",
        "Thought Courier",
        "{1}{U}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
        }],
    ),
    // Other creatures you control get +1/+1. / Landfall — Whenever a land you control enters, create a 1/1 white Human Warrior creature token.
    CardDef::creature(
        "cc3707f1-ed9d-412e-a7be-b6d8b554bd6c",
        "Maja, Bretagard Protector",
        "{2}{G}{W}{W}",
        2,
        3,
        &[],
        &[
            Ability::Static {
                anthem: Some((1, 1)),
                keywords: &[],
                include_self: false,
            },
            Ability::Triggered {
                when: Trigger::Landfall,
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                }],
            },
        ],
    ),
    // Flying / When this creature enters, tap target permanent.
    CardDef::creature(
        "7f80cfb2-693c-4a84-ad41-9eeb2080d963",
        "Network Disruptor",
        "{U}",
        1,
        1,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::Tap {
                target: TargetKind::Permanent,
            }],
        }],
    ),
    // When this creature dies, it deals 1 damage to any target. / {1}{R}: This creature gets +2/+0 until end of turn.
    CardDef::creature(
        "2947ad7e-d365-45ff-b107-35819b308f8c",
        "Tibalt's Rager",
        "{1}{R}",
        1,
        2,
        &[],
        &[
            Ability::Triggered {
                when: Trigger::Dies,
                effect: &[Effect::Damage {
                    amount: 1,
                    target: TargetKind::Any,
                }],
            },
            Ability::Activated {
                tap: false,
                mana: "{1}{R}",
                effect: &[Effect::PumpSelf { power: 2, toughness: 0 }],
            },
        ],
    ),
    // {2}, Sacrifice this creature: Target player draws a card.
    CardDef::creature(
        "b522518c-1846-4e95-b77d-2aadac78684d",
        "Limestone Golem",
        "{6}",
        3,
        4,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{2}",
            effect: &[Effect::DrawToTarget(1)],
        }],
    ),
    // {U}, {T}, Discard a card: Target creature gains flying until end of turn.
    CardDef::creature(
        "c34963e6-850e-4ce4-b04f-5e623ce5b73f",
        "Balloon Peddler",
        "{2}{U}",
        2,
        2,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{U}",
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::Flying,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // Discard a card: This creature gains first strike until end of turn.
    CardDef::creature(
        "e216a539-152b-4a83-98ef-1996182a5714",
        "Patrol Hound",
        "{1}{W}",
        2,
        2,
        &[],
        &[Ability::DiscardActivated {
            tap: false,
            mana: "",
            effect: &[Effect::GrantKeywordSelf(Keyword::FirstStrike)],
        }],
    ),
    // {3}{U}, {T}: Tap target creature. / {3}{B}, {T}: Destroy target tapped creature.
    CardDef::creature(
        "ff8cc71f-3070-497f-908f-35aa13a8a857",
        "Stalking Assassin",
        "{1}{U}{B}",
        1,
        1,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "{3}{U}",
                effect: &[Effect::Tap {
                    target: TargetKind::Creature,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "{3}{B}",
                effect: &[Effect::Destroy {
                    target: TargetKind::TappedCreature,
                }],
            },
        ],
    ),
    // {R}, {T}, Discard a card: Target creature can't block this turn.
    CardDef::creature(
        "dc6e1de6-e7e0-4037-896a-f80c54b8ef5c",
        "Bola Warrior",
        "{1}{R}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{R}",
            effect: &[Effect::CantBlock {
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {B}: This creature gets +1/-1 until end of turn.
    CardDef::creature(
        "0cd9da69-5e57-4719-a712-630c9464fada",
        "Breathstealer",
        "{2}{B}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{B}",
            effect: &[Effect::PumpSelf {
                power: 1,
                toughness: -1,
            }],
        }],
    ),
    // {1}, {T}: Draw a card, then discard a card.
    CardDef::creature(
        "68cd9cc8-047b-4e0c-b84c-d015d89eb713",
        "Captain of Umbar",
        "{2}{U}",
        2,
        3,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
        }],
    ),
    // Flying / Whenever another creature you control enters, target creature gets +2/+0 until end of turn.
    CardDef::creature(
        "aab8841f-5c6f-47fc-91c9-acf3c84b7313",
        "Boltwing Marauder",
        "{3}{B}{R}",
        5,
        4,
        &[Keyword::Flying],
        &[Ability::Triggered {
            when: Trigger::AnotherCreatureEnters,
            effect: &[Effect::Pump {
                power: 2,
                toughness: 0,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // Sacrifice this creature: Put a +1/+1 counter on target creature.
    CardDef::creature(
        "5b9072a5-bd7f-4007-a34a-ebe251c95356",
        "Myr Scrapling",
        "{1}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::AddCounter {
                count: 1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {T}, Discard a card: Draw a card.
    CardDef::creature(
        "254391a3-c12a-4944-9da5-ae166094480f",
        "Rummaging Goblin",
        "{2}{R}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "",
            effect: &[Effect::Draw(1)],
        }],
    ),
    // {1}: This creature gets +1/-1 until end of turn. / When this creature dies, it deals 3 damage to any target.
    CardDef::creature(
        "a6d22f24-f752-4bc8-ba97-061b2c060ec8",
        "Storm God's Oracle",
        "{1}{U}{R}",
        1,
        3,
        &[],
        &[
            Ability::Activated {
                tap: false,
                mana: "{1}",
                effect: &[Effect::PumpSelf {
                    power: 1,
                    toughness: -1,
                }],
            },
            Ability::Triggered {
                when: Trigger::Dies,
                effect: &[Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                }],
            },
        ],
    ),
    // Sacrifice this creature: Draw a card, then discard a card.
    CardDef::creature(
        "22ed0ee7-6749-4f38-8e53-c11b46b17e5d",
        "Hapless Researcher",
        "{U}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
        }],
    ),
    // Flying / {2}{W}, Discard a card: This creature gets +1/+2 until end of turn.
    CardDef::creature(
        "79c8f774-6d4f-4fd0-85c0-26ef713e6b89",
        "Aven Trooper",
        "{3}{W}",
        1,
        1,
        &[Keyword::Flying],
        &[Ability::DiscardActivated {
            tap: false,
            mana: "{2}{W}",
            effect: &[Effect::PumpSelf { power: 1, toughness: 2 }],
        }],
    ),
    // {1}{U}, {T}: Draw a card, then discard a card.
    CardDef::creature(
        "eb93c9d2-88eb-403d-bb67-8e8b0462ac27",
        "Soothsayer Adept",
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
    // Reach / {1}, {T}: This creature deals 1 damage to target opponent.
    CardDef::creature(
        "e9a50b7a-8741-4520-8d45-8e6b128c2628",
        "Deadeye Duelist",
        "{1}{R}",
        1,
        3,
        &[Keyword::Reach],
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Opponent,
            }],
        }],
    ),
    // {2}: This creature gets +1/-1 until end of turn.
    CardDef::creature(
        "f333a7b1-936e-42f3-ba22-2c76dd2f1c9a",
        "Retrieval Agent",
        "{3}{U}",
        2,
        5,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{2}",
            effect: &[Effect::PumpSelf {
                power: 1,
                toughness: -1,
            }],
        }],
    ),
    // {2}{U}, {T}: Draw a card, then discard a card.
    CardDef::creature(
        "4836fb70-a8f3-44ed-bae4-890ef7d07f88",
        "Bloodfire Mentor",
        "{2}{R}",
        0,
        5,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{2}{U}",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
        }],
    ),
    // Trample / Landfall — Whenever a land you control enters, put two +1/+1 counters on target creature you control.
    CardDef::creature(
        "18bb2edd-8dee-4714-a707-6542b6ebbd53",
        "Syndicate Liquidators",
        "{4}{G}",
        4,
        4,
        &[Keyword::Trample],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::AddCounter {
                count: 2,
                target: TargetKind::CreatureYouControl,
            }],
        }],
    ),
];
