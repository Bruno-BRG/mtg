//! Lands with a mana ability and one supported enter-the-battlefield trigger.

use super::super::{Ability, CardDef, Effect, Kind, ManaColor, Trigger};

pub static CARDS: &[CardDef] = &[
    CardDef {
        rules_id: "71597acf-1ce6-46a8-b6c0-88755c8a377c",
        name: "Illegitimate Business",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black, ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "6ca097f1-eef0-4e18-ab5d-49bb4aeb74e2",
        name: "Kazandu Refuge",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red, ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "45e68113-3f05-4547-947d-4cb9ebfa73c7",
        name: "Foot Headquarters",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White, ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "c5d03ebb-1ce9-4a6b-b13e-a72f0b075ae8",
        name: "Avengers Hangar",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White, ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "6137c34e-cc4c-4342-a8e4-cfa9c767c67b",
        name: "Hell's Kitchen",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black, ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "1bce111b-b07c-4589-9b6d-f0b5f320808c",
        name: "Romulus",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue, ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "f0da2ee1-986e-4cbf-92eb-d96fdb572ca5",
        name: "Adventurer's Inn",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Colorless],
                enters_tapped: false,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(2)],
            },
        ],
    },
    CardDef {
        rules_id: "17fab75f-7ff9-4c50-a6f7-03a85cd275bf",
        name: "Ferenginar",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black, ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "ca53fb19-b8ca-485b-af1a-5117ae54bfe3",
        name: "Swiftwater Cliffs",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue, ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "51aecc57-f0cc-4e35-af38-ead25cf8a1b8",
        name: "Akoum Refuge",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black, ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "c89e7680-9868-4fea-9aaf-6af03bfa0692",
        name: "Risa",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green, ManaColor::White],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "8817a1d6-ef39-4e7c-8277-74aea012803b",
        name: "TCRI Building",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue, ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "0a9df994-e0f4-4919-af99-4f643eb9199c",
        name: "Blossoming Sands",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green, ManaColor::White],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "dec37ff4-d6e9-4b87-865b-125b17162465",
        name: "Orion",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red, ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "2123fcb5-8181-47ab-9a2d-7ede5b5118e8",
        name: "Los Diablos Missile Base",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red, ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "fe3609d8-71a2-49d9-a3fa-25e0906a1a0e",
        name: "Stark Industries",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue, ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "7690e624-93c1-46f4-8f33-e28d881787d3",
        name: "Fisk Tower",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White, ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "1de583ce-e805-45f1-907f-198bc82fd3b5",
        name: "Pym Technologies",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green, ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "1c4efa6c-4f29-41cd-a728-bf0e479ace05",
        name: "Tranquil Cove",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White, ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "0849b6dd-0330-4b7e-b7da-98e767adb4a0",
        name: "Graypelt Refuge",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green, ManaColor::White],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "1dde3c68-6f29-4c00-b668-c25ac9e3e13b",
        name: "Bloodfell Caves",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black, ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "31261eca-28ad-407c-84ef-0c124d0d7451",
        name: "Rugged Highlands",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red, ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "7ee5e77f-ca43-480d-ac37-48336d3bf044",
        name: "Radiant Fountain",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Colorless],
                enters_tapped: false,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(2)],
            },
        ],
    },
    CardDef {
        rules_id: "ea13440b-3f7b-4182-9541-27c1fa3121e5",
        name: "Jungle Hollow",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black, ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "b474bfdd-e0b2-4b96-b8eb-84ced9ac5a06",
        name: "Sejiri Refuge",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White, ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "0e9e72ef-3e34-4d19-aec0-b5e1ba84d244",
        name: "Andoria",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue, ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "ca24cd9f-fd9f-4ea0-8b9c-ecf98db219a6",
        name: "A.I.M. Labs",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue, ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "082b52c9-c46e-44d3-b723-546ba528e07b",
        name: "Dismal Backwater",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue, ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "1c244fc2-70f0-4149-b0d2-d49fc6bac2b0",
        name: "Dimension X",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red, ManaColor::White],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "6d103181-25a1-4928-ac37-adf11038d5b5",
        name: "Jwar Isle Refuge",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue, ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "ff5254a6-4961-4604-b65b-2eb0ce9b1c82",
        name: "Bajor",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red, ManaColor::White],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "d634424f-9148-46a5-95e3-4965a9226bb4",
        name: "Cardassia Prime",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White, ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "4912e4d0-b16a-4aa6-a583-3430d26bd591",
        name: "Wind-Scarred Crag",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red, ManaColor::White],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "7a78246d-4cbd-4b6c-bc3a-277f96db900b",
        name: "Kabira Crossroads",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(2)],
            },
        ],
    },
    CardDef {
        rules_id: "41463827-46de-40c4-ac2b-1fdf6aa36f65",
        name: "Birnin Zana Plaza",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green, ManaColor::White],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "5278d354-97c4-4c21-a902-2f9252b151eb",
        name: "Earth, Sector 001",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green, ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "fc3fe0da-8d93-4f1c-9aad-c2fdc9fe34fc",
        name: "Vulcan",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White, ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "f1558d93-8a8a-45e0-bcdc-e6cd42f716dc",
        name: "Qo'noS",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black, ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "b4b47b80-69ed-44b0-afa0-ca90206dc16d",
        name: "Scoured Barrens",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White, ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "038bf500-e23a-4d38-9312-db1909e20353",
        name: "Subterranean Cavern",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black, ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "d5f88c3d-b17b-46aa-a573-449350f95d46",
        name: "Asgardian Citadel",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red, ManaColor::White],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "ebb502c2-5fd0-46a9-b77d-010f4a942056",
        name: "Thornwood Falls",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green, ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
    CardDef {
        rules_id: "c6eac43d-08b6-45a4-803b-10a321a241d7",
        name: "Mutant Town",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green, ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(1)],
            },
        ],
    },
];
