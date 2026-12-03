//! Generated wave 157: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, Kind, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    // Vigilance / Landfall — Whenever a land you control enters, put a +1/+1 counter on this creature.
    CardDef::creature(
        "b9d1c11a-a32c-449c-95c6-450dce6c26d2",
        "Prowling Felidar",
        "{3}{W}",
        2,
        3,
        &[Keyword::Vigilance],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    // Flying / Whenever this creature deals combat damage to a player, you may untap target creature. / {W}: This creature gets +0/+1 until end of turn.
    CardDef::creature(
        "be04ea4a-087e-4a6d-9973-0778a1ed2b7e",
        "Beacon Hawk",
        "{1}{W}",
        1,
        1,
        &[Keyword::Flying],
        &[
            Ability::Triggered {
                when: Trigger::CombatDamage,
                effect: &[Effect::May(SpellEffect::Untap {
                    target: TargetKind::Creature,
                })],
            },
            Ability::Activated {
                tap: false,
                mana: "{W}",
                effect: &[Effect::PumpSelf { power: 0, toughness: 1 }],
            },
        ],
    ),
    // Whenever you gain life, this creature gains deathtouch until end of turn.
    CardDef::creature(
        "2ca43ea1-ba7b-4dc7-b6f6-a0c92321ebe1",
        "Nirkana Assassin",
        "{2}{B}",
        2,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::GrantKeywordSelf(Keyword::Deathtouch)],
        }],
    ),
    // {R}, {T}, Discard a card: Draw a card.
    CardDef::creature(
        "6d8f1f06-dde5-41f2-923c-67d1d4d13fab",
        "Goblin Picker",
        "{1}{R}",
        2,
        2,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{R}",
            effect: &[Effect::Draw(1)],
        }],
    ),
    // {R}, {T}, Discard a card: Draw a card. / {2}{R}, {T}, Sacrifice this creature: It deals 4 damage to target creature.
    CardDef::creature(
        "a0d0a9fa-75c9-4492-accd-bc9f79407453",
        "Dismissive Pyromancer",
        "{1}{R}",
        2,
        2,
        &[],
        &[
            Ability::DiscardActivated {
                tap: true,
                mana: "{R}",
                effect: &[Effect::Draw(1)],
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "{2}{R}",
                effect: &[Effect::Damage {
                    amount: 4,
                    target: TargetKind::Creature,
                }],
            },
        ],
    ),
    // {W}, {T}: Target player gains 1 life.
    CardDef::creature(
        "9ba12fb1-de8c-46c6-b33f-e0580ed2a3ee",
        "Mournful Zombie",
        "{2}{B}",
        2,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::LifeToTarget { amount: 1, gain: true }],
        }],
    ),
    // Defender / When this creature enters, you may return target instant or sorcery card from your graveyard to your hand.
    CardDef::creature(
        "a3e6784b-78e8-4f0b-8d27-d49c7cea9252",
        "Mnemonic Wall",
        "{4}{U}",
        0,
        4,
        &[Keyword::Defender],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::ReturnGraveyardToHand {
                target: TargetKind::GraveyardInstantOrSorceryCard,
            })],
        }],
    ),
    // Trample / {1}, Sacrifice another creature: Put a +1/+1 counter on this creature.
    CardDef::creature(
        "4bfffc18-b36a-4dd5-909e-60ea9f8eb60b",
        "Hobblefiend",
        "{1}{R}",
        2,
        1,
        &[Keyword::Trample],
        &[Ability::SacrificeOtherActivated {
            tap: false,
            mana: "{1}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    // {U}, {T}: Target creature gains flying until end of turn. / {B}, {T}: Target creature gets -2/-0 until end of turn.
    CardDef::creature(
        "7efe00f9-bf42-4d6f-9a22-b357b1c1e092",
        "Ana Disciple",
        "{G}",
        1,
        1,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "{U}",
                effect: &[Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "{B}",
                effect: &[Effect::Pump {
                    power: -2,
                    toughness: -0,
                    target: TargetKind::Creature,
                }],
            },
        ],
    ),
    // Whenever you gain life, this creature gains flying until end of turn.
    CardDef::creature(
        "98527faa-9d06-4f46-b2f7-c78aedacc3a4",
        "Kalastria Nightwatch",
        "{4}{B}",
        4,
        5,
        &[],
        &[Ability::Triggered {
            when: Trigger::YouGainLife,
            effect: &[Effect::GrantKeywordSelf(Keyword::Flying)],
        }],
    ),
    // {1}, {T}: Draw a card, then discard a card.
    CardDef::creature(
        "570e8aaa-5273-42f4-b151-51976ab7730c",
        "Dragonborn Looter",
        "{1}{U}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
        }],
    ),
    // {R}: This creature gets +2/-2 until end of turn.
    CardDef::creature(
        "46e8240a-d882-4f60-8960-1856284e04a0",
        "Flowstone Giant",
        "{2}{R}{R}",
        3,
        3,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{R}",
            effect: &[Effect::PumpSelf {
                power: 2,
                toughness: -2,
            }],
        }],
    ),
    // {1}, Sacrifice another creature: This creature deals 1 damage to any target.
    CardDef::creature(
        "b16f2cf2-5908-4f49-9c5c-6c9e22a65a4d",
        "Hurler Cyclops",
        "{3}{R}{R}",
        5,
        4,
        &[],
        &[Ability::SacrificeOtherActivated {
            tap: false,
            mana: "{1}",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    // Reach / Discard a card: This creature gets +1/+1 until end of turn.
    CardDef::creature(
        "b432cccb-4291-46f3-a171-919adf8b95eb",
        "Noose Constrictor",
        "{1}{G}",
        2,
        2,
        &[Keyword::Reach],
        &[Ability::DiscardActivated {
            tap: false,
            mana: "",
            effect: &[Effect::PumpSelf { power: 1, toughness: 1 }],
        }],
    ),
    // Reach / Whenever another creature you control enters, this creature deals 1 damage to target opponent.
    CardDef::creature(
        "4a10342d-ca04-4d1e-bca9-79f531951a16",
        "Shocking Sharpshooter",
        "{1}{R}",
        1,
        3,
        &[Keyword::Reach],
        &[Ability::Triggered {
            when: Trigger::AnotherCreatureEnters,
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Opponent,
            }],
        }],
    ),
    // Sacrifice this creature: Target creature gets -2/-0 until end of turn.
    CardDef::creature(
        "d345d702-b205-4391-985a-6201e707f0ba",
        "Cabal Trainee",
        "{B}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::Pump {
                power: -2,
                toughness: -0,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // Destroy target artifact or enchantment. You gain 4 life.
    CardDef::spell(
        "e30d14b8-b431-4764-9b30-f511bd40fd08",
        "Solemn Offering",
        "{2}{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::GainLife(4),
            ],
        }],
    ),
    // Destroy target creature. You gain 3 life.
    CardDef::spell(
        "32bd3acd-aa62-4708-9336-e3430fd0e541",
        "Lich's Caress",
        "{3}{B}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::Creature,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    // Target creature gets -1/-1 until end of turn. Create a 1/1 green Saproling creature token.
    CardDef::spell(
        "a3f6baa5-666d-40b0-82e8-b0df10ff3cdd",
        "Fungal Infection",
        "{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -1,
                    toughness: -1,
                    target: TargetKind::Creature,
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
    // Destroy target artifact or enchantment. You gain 3 life.
    CardDef::spell(
        "84dcd314-f4d2-461e-a66e-7b1d8f141879",
        "Natural End",
        "{2}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Destroy {
                    target: TargetKind::ArtifactOrEnchantment,
                },
                Effect::GainLife(3),
            ],
        }],
    ),
    // Target creature gains deathtouch until end of turn. / Draw a card.
    CardDef::spell(
        "753434b3-8a58-4b4b-94f8-1b33c0ce92bf",
        "Lace with Moonglove",
        "{2}{G}",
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
    // Target creature gets -2/-2 until end of turn. You gain 2 life.
    CardDef::spell(
        "5b68df55-c451-4d47-8502-762703308242",
        "Moment of Craving",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: -2,
                    toughness: -2,
                    target: TargetKind::Creature,
                },
                Effect::GainLife(2),
            ],
        }],
    ),
    // Destroy target artifact or enchantment. You gain 4 life.
    CardDef::spell(
        "2e0b23a4-5868-4dd8-ae68-846934e1bd52",
        "Springsage Ritual",
        "{3}{G}",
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
    // Target creature gets +2/+2 until end of turn. / Create a Clue token.
    CardDef::spell(
        "3489930a-208d-4bb2-b200-58a0dd4f6e81",
        "Sokka's Sword Training",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Pump {
                    power: 2,
                    toughness: 2,
                    target: TargetKind::Creature,
                },
                Effect::CreateClue(1),
            ],
        }],
    ),
    // Ember Shot deals 3 damage to any target. / Draw a card.
    CardDef::spell(
        "6a9eb72b-9ae2-4b64-bbb9-187446b5fd2f",
        "Ember Shot",
        "{6}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[
                Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                },
                Effect::Draw(1),
            ],
        }],
    ),
];
