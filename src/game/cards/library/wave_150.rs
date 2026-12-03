//! Dual-type lands that enter tapped.

use super::super::{Ability, CardDef, Kind, ManaColor};

pub static CARDS: &[CardDef] = &[
    CardDef {
        rules_id: "c50ec22c-decb-419f-ae52-78ea1706eb11",
        name: "Idyllic Beachfront",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White, ManaColor::Blue],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "466fd4e6-f1dd-40c9-92df-1da48ab729d6",
        name: "Radiant Grove",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::White],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "bb1920f1-aab3-4066-8be9-029102886d03",
        name: "Tangled Islet",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::Blue],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "9c6d0f64-b8e1-41bc-ab86-bd6783daf72a",
        name: "Molten Tributary",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Red],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "fa447616-db24-4729-bf66-7f72aba0272d",
        name: "Sunlit Marsh",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White, ManaColor::Black],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "3e041aef-5771-4a3f-af07-e85a66c48979",
        name: "Haunted Mire",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Green],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "9fad6994-1280-4a8e-a2f5-34b4ed6ef6f5",
        name: "Contaminated Aquifer",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Black],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "e8e31184-dca4-48b1-be9d-581247c41d99",
        name: "Wooded Ridgeline",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::Green],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "6da04570-5d3c-4e9f-a9c1-20589a4bcc24",
        name: "Geothermal Bog",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Red],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "ee2d6798-b19d-4628-bb57-05663ab4af68",
        name: "Sacred Peaks",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::White],
            enters_tapped: true,
        }],
    },
];
