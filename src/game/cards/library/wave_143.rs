//! Non-aura enchantments granting a single static anthem or keyword effect.

use super::super::{Ability, CardDef, Keyword, Kind};

pub static CARDS: &[CardDef] = &[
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
];
