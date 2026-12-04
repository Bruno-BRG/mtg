//! Non-aura enchantment cards.

use super::super::{Ability, CardDef, Condition, Effect, Keyword, Kind, MillScope, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef {
        rules_id: "de4da30d-5c72-4323-b305-7277038b4a05",
        name: "Ajani's Mantra",
        cost: "{1}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::Upkeep,
            effect: &[Effect::MayGainLife(1)],
        }],
    },
    CardDef {
        rules_id: "c9045fcb-b633-4c35-8058-6234311551ae",
        name: "Ajani's Welcome",
        cost: "{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::AnotherCreatureEnters,
            effect: &[Effect::GainLife(1)],
        }],
    },
    CardDef {
        rules_id: "42fe3a40-9cbe-4235-86f9-32576aaebba8",
        name: "Anthem of Champions",
        cost: "{G}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: Some((1, 1)),
            keywords: &[],
            include_self: true,
        }],
    },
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
    CardDef {
        rules_id: "5296e353-2efc-4d72-a877-7957eff630b9",
        name: "Cathars' Crusade",
        cost: "{3}{W}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::AnotherCreatureEnters,
            effect: &[Effect::AddCounterEachOther(1)],
        }],
    },
    CardDef {
        rules_id: "53c84c4d-e6d6-4eac-9d14-5b6cba914c3d",
        name: "Collective Blessing",
        cost: "{3}{G}{G}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: Some((3, 3)),
            keywords: &[],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "848672be-b1cd-40ef-a7ed-ce1620aebd2e",
        name: "Contemplation",
        cost: "{1}{W}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::SpellCast,
            effect: &[Effect::GainLife(1)],
        }],
    },
    CardDef {
        rules_id: "a88515c2-4b4f-4d16-9f50-149ef012e961",
        name: "Fervor",
        cost: "{2}{R}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: None,
            keywords: &[Keyword::Haste],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "b6fcdc4c-547a-4df4-93c8-911fd400c837",
        name: "Fire Nation's Conquest",
        cost: "{2}{R}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: Some((1, 0)),
            keywords: &[],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "bc450922-0bbf-46c4-9955-79f4d41ee488",
        name: "Flowstone Surge",
        cost: "{1}{R}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: Some((1, -1)),
            keywords: &[],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "43febc63-597d-4392-b8ea-a00841148c45",
        name: "Gaea's Anthem",
        cost: "{1}{G}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: Some((1, 1)),
            keywords: &[],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "17d154d3-7ae5-43ff-9978-d974285e2c89",
        name: "Glorious Anthem",
        cost: "{1}{W}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: Some((1, 1)),
            keywords: &[],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "6d18b250-cbfb-4248-96c6-c1b36f8299b8",
        name: "Goblin War Drums",
        cost: "{2}{R}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: None,
            keywords: &[Keyword::Menace],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "1da88c0a-255d-4484-b464-bd742d66e3fe",
        name: "Knighthood",
        cost: "{2}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: None,
            keywords: &[Keyword::FirstStrike],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "63e5124a-67c0-44ed-8085-28bf37816423",
        name: "Levitation",
        cost: "{2}{U}{U}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: None,
            keywords: &[Keyword::Flying],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "b562c7d0-60f6-4db3-a427-f553aefdd86d",
        name: "Power Boost",
        cost: "{2}{R}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: Some((1, 0)),
            keywords: &[],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "ebe3b738-703d-465c-bc76-2b66f1e0aff2",
        name: "Primal Rage",
        cost: "{1}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: None,
            keywords: &[Keyword::Trample],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "b767e176-1df5-4adc-bf6b-418d71b4dbbe",
        name: "Rage Reflection",
        cost: "{4}{R}{R}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: None,
            keywords: &[Keyword::DoubleStrike],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "617547a7-087e-49b0-8c28-5aae457bec99",
        name: "Serra's Blessing",
        cost: "{1}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: None,
            keywords: &[Keyword::Vigilance],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "9e5dc58b-f486-4b9f-9138-33efa31a05e4",
        name: "True Conviction",
        cost: "{3}{W}{W}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Static {
            anthem: None,
            keywords: &[Keyword::DoubleStrike, Keyword::Lifelink],
            include_self: true,
        }],
    },
    CardDef {
        rules_id: "285d22fa-1623-463a-83c0-a9aa7c969ce2",
        name: "Psychic Corrosion",
        cost: "{2}{U}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::YouDraw,
            effect: &[Effect::Mill {
                count: 2,
                scope: MillScope::EachOpponent,
            }],
        }],
    },
    CardDef {
        rules_id: "a1142fa1-b861-4876-aa48-402af35aaa63",
        name: "Fateful Discovery",
        cost: "{3}{U}{U}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::ArtifactEnters,
            effect: &[Effect::Draw(1)],
        }],
    },
    CardDef {
        rules_id: "1eba9595-6789-4d7a-9e46-8d1f75993b21",
        name: "Moonlit Wake",
        cost: "{2}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::CreatureDiesAny,
            effect: &[Effect::GainLife(1)],
        }],
    },
    CardDef {
        rules_id: "e1de5fb8-7206-44a6-b827-5c6a21c25296",
        name: "Whirlwind of Thought",
        cost: "{1}{U}{R}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::NoncreatureSpellCast,
            effect: &[Effect::Draw(1)],
        }],
    },
    CardDef {
        rules_id: "3f50538b-f866-4e75-8856-2ad8af635011",
        name: "Enchantress's Presence",
        cost: "{2}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::EnchantmentSpellCast,
            effect: &[Effect::Draw(1)],
        }],
    },
    CardDef {
        rules_id: "d0b7cecf-b51b-4d30-b7e9-cd7976271e07",
        name: "Impact Tremors",
        cost: "{1}{R}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::AnotherCreatureEnters,
            effect: &[Effect::DamageEachOpponent(1)],
        }],
    },
    CardDef {
        rules_id: "6875be24-1515-488f-a899-929c8e480dfd",
        name: "Sigil of the Empty Throne",
        cost: "{3}{W}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::EnchantmentSpellCast,
            effect: &[Effect::CreateToken {
                power: 4,
                toughness: 4,
                count: 1,
                keywords: &[Keyword::Flying],
            }],
        }],
    },
    CardDef {
        rules_id: "af4d2f70-816c-4410-b3a3-9b9a4b69df52",
        name: "Efficient Construction",
        cost: "{3}{U}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::ArtifactSpellCast,
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 1,
                keywords: &[Keyword::Flying],
            }],
        }],
    },
    CardDef {
        rules_id: "0afaf142-dbca-45bf-aea2-01c53bda635a",
        name: "Onslaught",
        cost: "{R}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::CreatureSpellCast,
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    },
    CardDef {
        rules_id: "8c1c9d34-ea4c-4e89-a7ed-06c4469c1aca",
        name: "Think Tank",
        cost: "{2}{U}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::Upkeep,
            effect: &[Effect::Surveil(1)],
        }],
    },
    CardDef {
        rules_id: "3314d77a-039f-43e4-a457-6ceba20c0ffe",
        name: "Sultai Ascendancy",
        cost: "{B}{G}{U}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::Upkeep,
            effect: &[Effect::Surveil(2)],
        }],
    },
    CardDef {
        rules_id: "60f6a159-b969-4767-802e-409f8bf286fe",
        name: "Dogged Pursuit",
        cost: "{3}{B}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::AtEndStep,
            effect: &[Effect::EachOpponentLoses(1), Effect::GainLife(1)],
        }],
    },
    CardDef {
        rules_id: "f3e93085-ffcb-4f48-8649-3fcbc5e97699",
        name: "Moldervine Reclamation",
        cost: "{3}{B}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::AnotherCreatureDies,
            effect: &[Effect::GainLifeAndDraw { life: 1, cards: 1 }],
        }],
    },
    CardDef {
        rules_id: "197743cd-249c-42ba-ac8d-027c088f8418",
        name: "Hieromancer's Cage",
        cost: "{3}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::ExileUntilLeaves {
                target: TargetKind::NonlandPermanentOpponentControls,
            }],
        }],
    },
    CardDef {
        rules_id: "d53c7e49-745d-48ba-bc50-240472a4f039",
        name: "Banishing Light",
        cost: "{2}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::ExileUntilLeaves {
                target: TargetKind::NonlandPermanentOpponentControls,
            }],
        }],
    },
    CardDef {
        rules_id: "ce41e348-44c2-47f8-8e7d-da2e4d16d648",
        name: "Stasis Snare",
        cost: "{1}{W}{W}",
        kind: Kind::Enchantment,
        keywords: &[Keyword::Flash],
        abilities: &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::ExileUntilLeaves {
                target: TargetKind::CreatureOpponentControls,
            }],
        }],
    },
    CardDef {
        rules_id: "0fd49a61-42ba-400a-8ca9-9f6058bf85ca",
        name: "Convalescence",
        cost: "{1}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::TriggeredIf {
            when: Trigger::AtUpkeep,
            condition: Condition::YourLifeAtMost(10),
            effect: &[Effect::GainLife(1)],
        }],
    },
    CardDef {
        rules_id: "0784b6f0-9ebf-43d2-ba0f-a6bc93ba0c48",
        name: "Phyrexian Arena",
        cost: "{1}{B}{B}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::Upkeep,
            effect: &[Effect::DrawAndLoseLife { draw: 1, life: 1 }],
        }],
    },
    CardDef {
        rules_id: "3eeef24b-b937-408e-a32e-1a546d3e7b0f",
        name: "Borrowed Time",
        cost: "{2}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::ExileUntilLeaves {
                target: TargetKind::NonlandPermanentOpponentControls,
            }],
        }],
    },
    CardDef {
        rules_id: "39f3aab5-7b54-4b55-8114-c6f9f79c255d",
        name: "Stormplain Detainment",
        cost: "{2}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::ExileUntilLeaves {
                target: TargetKind::NonlandPermanentOpponentControls,
            }],
        }],
    },
    CardDef {
        rules_id: "2f5345ae-4489-4d05-b2d5-c71285254f05",
        name: "Memory Trap",
        cost: "{2}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::ExileUntilLeaves {
                target: TargetKind::NonlandPermanentOpponentControls,
            }],
        }],
    },
    CardDef {
        rules_id: "9a1b057b-229c-4f65-ba4e-12dd342238de",
        name: "Web Up",
        cost: "{2}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::ExileUntilLeaves {
                target: TargetKind::NonlandPermanentOpponentControls,
            }],
        }],
    },
    CardDef {
        rules_id: "673e4561-8dfd-46db-b492-878009666ac7",
        name: "Rite of the Dragoncaller",
        cost: "{4}{R}{R}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::InstantOrSorcerySpellCast,
            effect: &[Effect::CreateToken {
                power: 5,
                toughness: 5,
                count: 1,
                keywords: &[Keyword::Flying],
            }],
        }],
    },
    CardDef {
        rules_id: "98ce113c-53da-4fab-b7c9-fc3df248b65e",
        name: "Fortifying Provisions",
        cost: "{2}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[
            Ability::Static {
                anthem: Some((0, 1)),
                keywords: &[],
                include_self: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::CreateFood(1)],
            },
        ],
    },
    CardDef {
        rules_id: "6cff95b7-79eb-4796-9a01-31ff355681ab",
        name: "Pyroconvergence",
        cost: "{4}{R}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Triggered {
            when: Trigger::MulticoloredSpellCast,
            effect: &[Effect::Damage {
                amount: 2,
                target: TargetKind::Any,
            }],
        }],
    },
    CardDef {
        rules_id: "332c9742-dc3b-48e5-8736-7724fae1b4c4",
        name: "Primeval Bounty",
        cost: "{5}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[
            Ability::Triggered {
                when: Trigger::CreatureSpellCast,
                effect: &[Effect::CreateToken {
                    power: 3,
                    toughness: 3,
                    count: 1,
                    keywords: &[],
                }],
            },
            Ability::Triggered {
                when: Trigger::NoncreatureSpellCast,
                effect: &[Effect::AddCounter {
                    count: 3,
                    target: TargetKind::CreatureYouControl,
                }],
            },
            Ability::Triggered {
                when: Trigger::Landfall,
                effect: &[Effect::GainLife(3)],
            },
        ],
    },
];
