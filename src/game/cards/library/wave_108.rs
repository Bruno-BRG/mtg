//! Auras with a supported static line.

use super::super::{Ability, CardDef, Kind};

pub static CARDS: &[CardDef] = &[
    CardDef {
        rules_id: "f42c9574-2f09-4cb0-80cb-10fb8c592e6f",
        name: "Unholy Strength",
        cost: "{B}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Aura {
            pump_power: 2,
            pump_toughness: 1,
            keywords: &[],
        }],
    },
    CardDef {
        rules_id: "71a0f233-895e-4072-8339-c9448110d3e8",
        name: "Hero's Resolve",
        cost: "{1}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Aura {
            pump_power: 1,
            pump_toughness: 5,
            keywords: &[],
        }],
    },
    CardDef {
        rules_id: "693a5a97-d81e-4f4d-ab8f-5a9cabd4c685",
        name: "Feast of the Unicorn",
        cost: "{3}{B}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Aura {
            pump_power: 4,
            pump_toughness: 0,
            keywords: &[],
        }],
    },
    CardDef {
        rules_id: "ac0987b8-755e-42f1-bd6d-1401fecd4171",
        name: "Holy Strength",
        cost: "{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Aura {
            pump_power: 1,
            pump_toughness: 2,
            keywords: &[],
        }],
    },
    CardDef {
        rules_id: "708e7438-b449-490e-820f-9ecd3199541b",
        name: "Hardened-Scale Armor",
        cost: "{2}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Aura {
            pump_power: 3,
            pump_toughness: 3,
            keywords: &[],
        }],
    },
    CardDef {
        rules_id: "fbd17ef9-9f1b-4937-a60a-d7175f04eef2",
        name: "Siegecraft",
        cost: "{3}{W}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Aura {
            pump_power: 2,
            pump_toughness: 4,
            keywords: &[],
        }],
    },
    CardDef {
        rules_id: "d1ca08a0-c58d-4c13-bf63-0401d89839b4",
        name: "Oakenform",
        cost: "{2}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::Aura {
            pump_power: 3,
            pump_toughness: 3,
            keywords: &[],
        }],
    },
];
