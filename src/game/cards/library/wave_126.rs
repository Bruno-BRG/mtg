//! Lands that tap for three or more colors (choose one).

use super::super::{Ability, CardDef, Kind, ManaColor};

pub static CARDS: &[CardDef] = &[
    CardDef {
        rules_id: "3a2bb545-87c2-4c09-b56d-8f2a2bf9f9e5",
        name: "Seaside Citadel",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::White, ManaColor::Blue],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "0b1a84b6-4202-4413-80ed-4142c51e619a",
        name: "Jungle Shrine",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::Green, ManaColor::White],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "69cb108d-0ab0-46a4-b4f2-a86988b820d3",
        name: "Nomad Outpost",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::White, ManaColor::Black],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "e7482def-e87e-4a7f-9c18-7859483b2a66",
        name: "Sandsteppe Citadel",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White, ManaColor::Black, ManaColor::Green],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "d28542af-936f-44e5-a4e3-119f23c9f0d6",
        name: "Crumbling Necropolis",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Black, ManaColor::Red],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "23d77f67-11a3-49b1-9594-68461cd08b04",
        name: "Arcane Sanctum",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White, ManaColor::Blue, ManaColor::Black],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "df73f8dd-5b01-4602-83f2-d336f75871d4",
        name: "Mystic Monastery",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Red, ManaColor::White],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "428df1ff-e13e-48a3-bcc9-301bdc9470fb",
        name: "Savage Lands",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Red, ManaColor::Green],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "48810b27-0646-4ff9-9d4d-c6d09b2e0267",
        name: "Frontier Bivouac",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::Blue, ManaColor::Red],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "f0001153-dbcb-44e5-99be-2c186c9b10b0",
        name: "Opulent Palace",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Green, ManaColor::Blue],
            enters_tapped: true,
        }],
    },
];
