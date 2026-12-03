//! Non-aura enchantments granting a static anthem or keyword to creatures you control.

use super::super::{Ability, CardDef, Keyword, Kind};

pub static CARDS: &[CardDef] = &[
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
];
