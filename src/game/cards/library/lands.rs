//! Basic and nonbasic land cards.

use super::super::{Ability, CardDef, Effect, Keyword, Kind, ManaColor, MillScope, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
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
        rules_id: "8702d6b9-bb01-4841-a76d-4a576066c772",
        name: "Alpine Meadow",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::White],
            enters_tapped: true,
        }],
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
        rules_id: "b20e3117-f1e4-4449-ae9d-0b66abfc717d",
        name: "Arctic Treeline",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::White],
            enters_tapped: true,
        }],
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
        rules_id: "f98a7264-0a83-42c8-a94d-05ad4c234242",
        name: "Azorius Guildgate",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White, ManaColor::Blue],
            enters_tapped: true,
        }],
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
        rules_id: "6e4bf840-802d-47d5-bffd-8ba495e19cf6",
        name: "Baron, Airship Kingdom",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Red],
            enters_tapped: true,
        }],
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
        rules_id: "3e3c74ea-40e9-4ad9-a491-c208403b68ad",
        name: "Boros Guildgate",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::White],
            enters_tapped: true,
        }],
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
        rules_id: "08136a39-bf9f-493c-92d6-178567647fb2",
        name: "Cinder Barrens",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Red],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "e8ef0a11-baa9-4e3b-bdc2-8aff249828cd",
        name: "Coastal Peak",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue, ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{2}" },
        ],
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
        rules_id: "f9b8a159-5e58-4432-8ecd-62f39afa96da",
        name: "Dimir Guildgate",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Black],
            enters_tapped: true,
        }],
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
        rules_id: "1ddd0084-349d-4d5f-86af-a3a65dcce73a",
        name: "Elfhame Palace",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::White],
            enters_tapped: true,
        }],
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
    CardDef::land("2e781bfd-f8cb-4d20-b977-4359f3a21311", "Forest"),
    CardDef {
        rules_id: "f3e0b983-62e7-43fb-b5d5-402ea60a64d7",
        name: "Forsaken Sanctuary",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White, ManaColor::Black],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "1e1bad7b-e102-4dff-b79a-fd755c2b6d49",
        name: "Foul Orchard",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Green],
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
        rules_id: "9de5fadd-4559-479f-b45d-abe792f0f6e5",
        name: "Glacial Floodplain",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White, ManaColor::Blue],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "99582781-613e-4a33-aec7-7569b4a961aa",
        name: "Gohn, Town of Ruin",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Green],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "92d4646c-a375-4835-aa58-8bb77d1a5abf",
        name: "Golgari Guildgate",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Green],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "7beccfa6-3e4b-4460-954e-870cb39e462d",
        name: "Gongaga, Reactor Town",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::Green],
            enters_tapped: true,
        }],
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
        rules_id: "3ab6c240-c97d-4a5c-bc39-860c2d9901c2",
        name: "Gruul Guildgate",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::Green],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "dfcbc131-fd50-4908-b539-c8e52bb70c58",
        name: "Guadosalam, Farplane Gateway",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::Blue],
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
        rules_id: "59f64a32-c364-4750-94ed-d4d71c1a3511",
        name: "Highland Forest",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::Green],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "46bb20af-a326-4a42-94d3-cb1990300e0f",
        name: "Highland Lake",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Red],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "8cff3ef0-4dfb-472e-aa1e-77613dd0f6d8",
        name: "Ice Tunnel",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Black],
            enters_tapped: true,
        }],
    },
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
        rules_id: "07fca511-a65c-4779-82c0-9215b0dcd068",
        name: "Insomnia, Crown City",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White, ManaColor::Black],
            enters_tapped: true,
        }],
    },
    CardDef::land("1335d293-3dd2-4f13-bd2c-22181f4528ee", "Island"),
    CardDef::land("17e2b637-72b1-4457-aaba-66d51107be4c", "Island"),
    CardDef {
        rules_id: "db9e6fc9-813d-4a71-8a68-8e0f83fa945d",
        name: "Izzet Guildgate",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Red],
            enters_tapped: true,
        }],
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
        rules_id: "e283db9e-6a51-4b28-9f6c-0c040a9d6d8c",
        name: "Meandering River",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White, ManaColor::Blue],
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
    CardDef::land("279df7e2-2a3b-464a-a7df-e91da28e3a8c", "Mountain"),
    CardDef::land("85177bd7-6c50-48da-b692-ae5fe7bd357c", "Mountain"),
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
        rules_id: "a917be03-0c17-4454-b044-c4375e5c8085",
        name: "Orzhov Guildgate",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White, ManaColor::Black],
            enters_tapped: true,
        }],
    },
    CardDef::land("09ac862f-0a51-44dd-b86f-9412b8218b13", "Plains"),
    CardDef::land("4ef17ed4-a9b5-4b8e-b4cb-2ecb7e5898c3", "Plains"),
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
        rules_id: "c44c9bbe-f4c6-41cf-b3c3-b943f4011bc1",
        name: "Rabanastre, Royal City",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::White],
            enters_tapped: true,
        }],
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
        rules_id: "e1f01964-c610-4d0f-a2b4-f52e46dc50d2",
        name: "Rakdos Guildgate",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Red],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "da1db084-f235-4e26-8867-5f0835a0d283",
        name: "Rimewood Falls",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::Blue],
            enters_tapped: true,
        }],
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
    CardDef {
        rules_id: "3ac23896-d4c9-4543-9edc-1d1bb5c74611",
        name: "Salt Marsh",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Black],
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
        rules_id: "748e6a61-9c1f-4225-9f04-e54002f63ac3",
        name: "Savai Triome",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red, ManaColor::White, ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{3}" },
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
        rules_id: "6718d4e7-768e-473f-8064-a68422e977f6",
        name: "Selesnya Guildgate",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::White],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "7a745b5e-cdb8-4d05-ac5c-87be69536da6",
        name: "Sharlayan, Nation of Scholars",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White, ManaColor::Blue],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "6d11de19-fb40-4dc6-ad61-3b7e95163c0b",
        name: "Shivan Oasis",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::Green],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "96590855-1ee5-4d69-9070-776e23f71976",
        name: "Simic Guildgate",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::Blue],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "3c6e17f2-b1e4-4189-a02f-92fa4b13a1ed",
        name: "Snowfield Sinkhole",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White, ManaColor::Black],
            enters_tapped: true,
        }],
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
        rules_id: "aa3575e1-7d2c-4777-b469-16f7483bb8e7",
        name: "Stone Quarry",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::White],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "8b949b06-210d-4658-97a6-43f54eb18b87",
        name: "Submerged Boneyard",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Black],
            enters_tapped: true,
        }],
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
        rules_id: "35ebe245-ebb5-493c-b9c1-56fbfda9bd66",
        name: "Sulfurous Mire",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Red],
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
    CardDef::land("319bc1f0-ee42-44e5-b08b-735613ded2ba", "Swamp"),
    CardDef::land("b233b117-9369-45c1-80c5-cc857386b6be", "Swamp"),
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
        rules_id: "07076412-18fe-4e15-bdb5-17111b4a66db",
        name: "Timber Gorge",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red, ManaColor::Green],
            enters_tapped: true,
        }],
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
        rules_id: "123cd67f-7226-4e69-8637-382380fb213e",
        name: "Tranquil Expanse",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::White],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "f6285535-bc44-4274-a886-b14d7c7aaba8",
        name: "Treno, Dark City",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Black],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "c69f6612-c974-4723-925e-afd4211c76db",
        name: "Urborg Volcano",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Red],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "10e5648e-4884-41e3-95f8-c76f6bca01e2",
        name: "Vector, Imperial Capital",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Red],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "f2392fbb-d9c4-4688-b99c-4e7614c60c12",
        name: "Volatile Fjord",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue, ManaColor::Red],
            enters_tapped: true,
        }],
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
    CardDef::land("baf8f4f2-9f25-4cd2-8d78-1041e134aeac", "Wastes"),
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
        rules_id: "c74024bd-b383-468d-9cf5-d112a29f6457",
        name: "Windurst, Federation Center",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::White],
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
        rules_id: "b2dd0b71-5a60-418c-82fc-f13d1b5075d0",
        name: "Woodland Chasm",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black, ManaColor::Green],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "77619840-963f-4ff7-9a42-b36e3d53646d",
        name: "Woodland Stream",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green, ManaColor::Blue],
            enters_tapped: true,
        }],
    },
    CardDef {
        rules_id: "bf220c06-3cce-4bdd-aa58-83940c223e9c",
        name: "Commercial District",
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
                effect: &[Effect::Surveil(1)],
            },
        ],
    },
    CardDef {
        rules_id: "b598c93e-dae1-4d71-a9e4-917abf76d2d0",
        name: "Raucous Theater",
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
                effect: &[Effect::Surveil(1)],
            },
        ],
    },
    CardDef {
        rules_id: "d481d871-d1e3-439b-bfd5-5b2212f9b0c8",
        name: "Zhalfirin Void",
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
                effect: &[Effect::Scry(1)],
            },
        ],
    },
    CardDef {
        rules_id: "5879b2da-c783-4f87-b4ec-d13eefda30a7",
        name: "Canyon Slough",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black, ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef {
        rules_id: "3a9ef172-58c3-4854-a3d5-cd467d38b1ba",
        name: "Fetid Pools",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue, ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef {
        rules_id: "55b5b094-9d2d-4d96-b90c-78fecdae725a",
        name: "Bojuka Bog",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::ExileGraveyard {
                    scope: MillScope::TargetPlayer,
                }],
            },
        ],
    },
    CardDef {
        rules_id: "2c5c070e-91d3-4613-8a46-0323ee425027",
        name: "Memorial to Folly",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black],
                enters_tapped: true,
            },
            Ability::SacrificeActivated {
                tap: true,
                mana: "{2}{B}",
                effect: &[Effect::ReturnFromGraveyard {
                    target: TargetKind::GraveyardCreatureCard,
                }],
            },
        ],
    },
    CardDef {
        rules_id: "a340af37-c0a7-4f26-974b-95397b5c32f7",
        name: "Remote Isle",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef {
        rules_id: "380eb7fd-bc79-4cad-9c2b-9b2b10761a72",
        name: "Barren Moor",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{B}" },
        ],
    },
    CardDef {
        rules_id: "def316dd-0fed-4595-9c8d-23a0123d8d20",
        name: "Forgotten Cave",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{R}" },
        ],
    },
    CardDef {
        rules_id: "c41073e8-01cc-4d19-acb5-caaf2861bc6a",
        name: "Slippery Karst",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef {
        rules_id: "51fda0ad-4495-4d1c-8de6-ade0b62f4d8a",
        name: "Scattered Groves",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green, ManaColor::White],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef {
        rules_id: "f94855f6-9aa8-4635-a1c1-8713f9d7aa13",
        name: "Irrigated Farmland",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White, ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef {
        rules_id: "2b5801fb-2026-4f25-98bc-ebb2f99684b9",
        name: "Undercity Sewers",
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
                effect: &[Effect::Surveil(1)],
            },
        ],
    },
    CardDef {
        rules_id: "69c1b656-1d67-499c-bf0f-417682a86c7d",
        name: "Shadowy Backstreet",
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
                effect: &[Effect::Surveil(1)],
            },
        ],
    },
    CardDef {
        rules_id: "f6ca59cd-8779-4a84-a54b-e863b79c61f0",
        name: "Underground Mortuary",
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
                effect: &[Effect::Surveil(1)],
            },
        ],
    },
    CardDef {
        rules_id: "72c6d541-e2cb-4d6e-acac-90a8f53b7006",
        name: "Elegant Parlor",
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
                effect: &[Effect::Surveil(1)],
            },
        ],
    },
    CardDef {
        rules_id: "23190d7e-5165-49bd-b307-bf81877d228d",
        name: "Sinister Hideout",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue, ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Activated {
                tap: true,
                mana: "{4}",
                effect: &[Effect::Surveil(1)],
            },
        ],
    },
    CardDef {
        rules_id: "2752f21c-f535-4772-a8b3-e97e1339e9c9",
        name: "University Campus",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White, ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Activated {
                tap: true,
                mana: "{4}",
                effect: &[Effect::Surveil(1)],
            },
        ],
    },
    CardDef {
        rules_id: "3dc7a4c3-c356-4fba-bea0-e8788da3eb57",
        name: "Fields of Strife",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red, ManaColor::White],
                enters_tapped: true,
            },
            Ability::Activated {
                tap: true,
                mana: "{2}{R}{W}",
                effect: &[Effect::Surveil(1)],
            },
        ],
    },
    CardDef {
        rules_id: "aed490b7-471c-48ae-bfe0-d07721e26ef8",
        name: "Umbral Expanse",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White, ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef {
        rules_id: "a249b1f4-2b22-4b67-a207-e0c4ae95d2e1",
        name: "Ketria Triome",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green, ManaColor::Blue, ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{3}" },
        ],
    },
    CardDef {
        rules_id: "bb724bec-3509-4f5f-84c0-b1b54063d06f",
        name: "Polluted Mire",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef {
        rules_id: "55776293-fde5-481e-a069-31721866a7d7",
        name: "Blasted Landscape",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Colorless],
                enters_tapped: false,
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef {
        rules_id: "f71c87db-54ea-4611-8692-096d9714d854",
        name: "Festering Thicket",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black, ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef {
        rules_id: "cbf82db0-26b9-4b32-832b-18710d1010b3",
        name: "Smoldering Crater",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef {
        rules_id: "d9a7b0f6-97f9-4937-865c-e25c142c3ed7",
        name: "Ancient Den",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::White],
            enters_tapped: false,
        }],
    },
    CardDef {
        rules_id: "c781e932-4605-47aa-add1-4ee62f4e7ead",
        name: "Sandstone Bridge",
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
                effect: &[
                    Effect::Pump {
                        power: 1,
                        toughness: 1,
                        target: TargetKind::Creature,
                    },
                    Effect::GrantKeyword {
                        keyword: Keyword::Vigilance,
                        target: TargetKind::Creature,
                    },
                ],
            },
        ],
    },
    CardDef {
        rules_id: "62d35729-de2c-44d8-b274-3eb2394563f3",
        name: "Vault of Whispers",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Black],
            enters_tapped: false,
        }],
    },
    CardDef {
        rules_id: "04a19aea-209d-4354-8c59-d08244185eb8",
        name: "Desert of the Glorified",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Black],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{1}{B}" },
        ],
    },
    CardDef {
        rules_id: "8d8c5284-7f56-46e5-8226-1e5cedf2aeb9",
        name: "Desert of the True",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{1}{W}" },
        ],
    },
    CardDef {
        rules_id: "af1a1c41-2cdf-4ba9-83ad-989eb8717641",
        name: "Desert of the Fervent",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{1}{R}" },
        ],
    },
    CardDef {
        rules_id: "e18748ce-e52e-4cd1-89d4-cd2578a0d574",
        name: "Temple of Deceit",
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
                effect: &[Effect::Scry(1)],
            },
        ],
    },
    CardDef {
        rules_id: "57a194b3-2899-4dee-977a-c77df0b94dfe",
        name: "Seat of the Synod",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Blue],
            enters_tapped: false,
        }],
    },
    CardDef {
        rules_id: "d2ce0759-6b24-41a6-8a24-16cf44dfc162",
        name: "Temple of Abandon",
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
                effect: &[Effect::Scry(1)],
            },
        ],
    },
    CardDef {
        rules_id: "e56aca36-bb51-45e3-9ef9-9f9f2aa1e088",
        name: "Teetering Peaks",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Pump {
                    power: 2,
                    toughness: 0,
                    target: TargetKind::Creature,
                }],
            },
        ],
    },
    CardDef {
        rules_id: "517f71a7-ec5b-46a6-b5ff-8c06abf0a630",
        name: "Desert of the Mindful",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{1}{U}" },
        ],
    },
    CardDef {
        rules_id: "d0c5c07b-df81-4941-ae7e-2d38e317059d",
        name: "Turntimber Grove",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                }],
            },
        ],
    },
    CardDef {
        rules_id: "a11a0f9c-2253-468f-a9c0-42e1e38aad96",
        name: "New Benalia",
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
                effect: &[Effect::Scry(1)],
            },
        ],
    },
    CardDef {
        rules_id: "d0e763f7-25b8-444f-8722-614297d0663f",
        name: "Temple of Triumph",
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
                effect: &[Effect::Scry(1)],
            },
        ],
    },
    CardDef {
        rules_id: "42f8591e-df30-49ec-962c-a75d32e6d9f5",
        name: "Lonely Sandbar",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{U}" },
        ],
    },
    CardDef {
        rules_id: "cc63cd97-de9e-4d31-babb-aaad1277169e",
        name: "Temple of Epiphany",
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
                effect: &[Effect::Scry(1)],
            },
        ],
    },
    CardDef {
        rules_id: "33d15edb-8d85-4fb4-a9e8-957105ca4511",
        name: "Temple of Malice",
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
                effect: &[Effect::Scry(1)],
            },
        ],
    },
    CardDef {
        rules_id: "b88177a2-de41-417d-a8f1-07edf005b453",
        name: "Looming Spires",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Red],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[
                    Effect::Pump {
                        power: 1,
                        toughness: 1,
                        target: TargetKind::Creature,
                    },
                    Effect::GrantKeyword {
                        keyword: Keyword::FirstStrike,
                        target: TargetKind::Creature,
                    },
                ],
            },
        ],
    },
    CardDef {
        rules_id: "d6389dee-0095-4e35-98fb-ba36aec8b8c4",
        name: "Temple of Mystery",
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
                effect: &[Effect::Scry(1)],
            },
        ],
    },
    CardDef {
        rules_id: "5728f3ec-62bc-4c56-9242-bc2a5fa175ee",
        name: "Desert of the Indomitable",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{1}{G}" },
        ],
    },
    CardDef {
        rules_id: "f8509382-b2f1-4b1d-98e5-4f622bebd9a4",
        name: "Temple of Enlightenment",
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
                effect: &[Effect::Scry(1)],
            },
        ],
    },
    CardDef {
        rules_id: "3b3134b3-1bad-4b41-9e56-700125ff31fa",
        name: "Tree of Tales",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Green],
            enters_tapped: false,
        }],
    },
    CardDef {
        rules_id: "aaa5bee9-3f6a-45b0-a282-6b23222e948f",
        name: "Secluded Steppe",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{W}" },
        ],
    },
    CardDef {
        rules_id: "7aed7d9d-d796-493e-98fd-c5b1a26621ed",
        name: "Tranquil Thicket",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{G}" },
        ],
    },
    CardDef {
        rules_id: "651a1a4f-bdaa-44d6-ac45-050894788063",
        name: "Soaring Seacliff",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Blue],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GrantKeyword {
                    keyword: Keyword::Flying,
                    target: TargetKind::Creature,
                }],
            },
        ],
    },
    CardDef {
        rules_id: "3e0f6ae6-b303-405a-8efa-91de9692768e",
        name: "Khalni Garden",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::Green],
                enters_tapped: true,
            },
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::CreateToken {
                    power: 0,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                }],
            },
        ],
    },
    CardDef {
        rules_id: "8cb024fa-2df1-4414-b0d7-6f700d152c51",
        name: "Drifting Meadow",
        cost: "",
        kind: Kind::Land,
        keywords: &[Keyword::Cycling],
        abilities: &[
            Ability::LandMana {
                colors: &[ManaColor::White],
                enters_tapped: true,
            },
            Ability::Cycling { cost: "{2}" },
        ],
    },
    CardDef {
        rules_id: "1ca36218-db87-4e44-8606-2a516504ed20",
        name: "Temple of Malady",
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
                effect: &[Effect::Scry(1)],
            },
        ],
    },
    CardDef {
        rules_id: "ee59cd8e-490f-4382-a4e9-c6e2341897f1",
        name: "Temple of Plenty",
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
                effect: &[Effect::Scry(1)],
            },
        ],
    },
    CardDef {
        rules_id: "f7d3770f-cde6-4e29-8cbf-fe841634a5d7",
        name: "Temple of Silence",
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
                effect: &[Effect::Scry(1)],
            },
        ],
    },
    CardDef {
        rules_id: "74c5bb44-d72c-4c1a-a38f-86b4a8f49ae1",
        name: "Great Furnace",
        cost: "",
        kind: Kind::Land,
        keywords: &[],
        abilities: &[Ability::LandMana {
            colors: &[ManaColor::Red],
            enters_tapped: false,
        }],
    },
];
