//! Land auras that grant the enchanted land a tap ability.

use super::super::{Ability, CardDef, Effect, Keyword, Kind, TargetKind};

pub static CARDS: &[CardDef] = &[
    CardDef {
        rules_id: "9002443d-a296-4f68-8a94-991165e6ea38",
        name: "Caustic Tar",
        cost: "{4}{B}{B}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::LandAura {
            effect: &[Effect::LifeToTarget { amount: 3, gain: false }],
            enters: &[],
        }],
    },
    CardDef {
        rules_id: "6f2aa025-e041-4ed5-a046-9debc474fda0",
        name: "Squirrel Nest",
        cost: "{1}{G}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::LandAura {
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 1,
                keywords: &[],
            }],
            enters: &[],
        }],
    },
    CardDef {
        rules_id: "48273e83-139a-43a4-9bb8-171d3620da60",
        name: "Gift of Paradise",
        cost: "{2}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::LandAura {
            effect: &[Effect::AddMana { amount: 2, color: None }],
            enters: &[Effect::GainLife(3)],
        }],
    },
    CardDef {
        rules_id: "1c76db48-6f05-49c3-a49c-587c0a8a3613",
        name: "Barbed Field",
        cost: "{2}{R}{R}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::LandAura {
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
            enters: &[],
        }],
    },
    CardDef {
        rules_id: "d123da53-9fd3-492b-beb7-76d1c0f5e4f6",
        name: "Verdant Field",
        cost: "{2}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::LandAura {
            effect: &[Effect::Pump {
                power: 1,
                toughness: 1,
                target: TargetKind::Creature,
            }],
            enters: &[],
        }],
    },
    CardDef {
        rules_id: "fafb0372-6860-4b0b-b92e-873735489006",
        name: "Debtor's Pulpit",
        cost: "{4}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::LandAura {
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
            enters: &[],
        }],
    },
    CardDef {
        rules_id: "45d7ab0e-db37-4051-86dd-3ab09c047a2b",
        name: "Urban Utopia",
        cost: "{1}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::LandAura {
            effect: &[Effect::AddMana { amount: 1, color: None }],
            enters: &[Effect::Draw(1)],
        }],
    },
    CardDef {
        rules_id: "88b8b051-3f05-4cc1-9506-732faa25553a",
        name: "Abundant Growth",
        cost: "{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::LandAura {
            effect: &[Effect::AddMana { amount: 1, color: None }],
            enters: &[Effect::Draw(1)],
        }],
    },
    CardDef {
        rules_id: "15d13d35-b5f7-4d3d-a1fa-84178b28acae",
        name: "Racecourse Fury",
        cost: "{R}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::LandAura {
            effect: &[Effect::GrantKeyword {
                keyword: Keyword::Haste,
                target: TargetKind::Creature,
            }],
            enters: &[],
        }],
    },
    CardDef {
        rules_id: "afecf5a8-3c9e-48e0-8818-e2e3183e958c",
        name: "Sheltered Aerie",
        cost: "{2}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::LandAura {
            effect: &[Effect::AddMana { amount: 2, color: None }],
            enters: &[],
        }],
    },
];
