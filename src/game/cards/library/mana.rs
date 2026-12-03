//! Artifacts and creatures whose rules are a mana ability: tap for mana.

use super::super::{Ability, CardDef, Effect, ManaColor};

pub static CARDS: &[CardDef] = &[
    CardDef::artifact(
        "fc817e07-c1f3-469f-9cf7-0945dea7400f",
        "Sol Ring",
        "{1}",
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana {
                amount: 2,
                color: Some(ManaColor::Colorless),
            }],
        }],
    ),
    CardDef::artifact(
        "ed1adca8-9386-42b0-ac6b-699394ac7969",
        "Gruul Signet",
        "{2}",
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[
                Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Red),
                },
                Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Green),
                },
            ],
        }],
    ),
    CardDef::artifact(
        "5135919f-7b10-4a2e-a98a-83ed1347ad36",
        "Talisman of Impulse",
        "{2}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Colorless),
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[
                    Effect::AddMana {
                        amount: 1,
                        color: Some(ManaColor::Red),
                    },
                    Effect::LoseLife(1),
                ],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[
                    Effect::AddMana {
                        amount: 1,
                        color: Some(ManaColor::Green),
                    },
                    Effect::LoseLife(1),
                ],
            },
        ],
    ),
    CardDef::creature(
        "6a0b230b-d391-4998-a3f7-7b158a0ec2cd",
        "Llanowar Elves",
        "{G}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana {
                amount: 1,
                color: Some(ManaColor::Green),
            }],
        }],
    ),
    CardDef::creature(
        "08b9a296-3b76-4f8f-9d71-7c9af92bb3b4",
        "Elvish Mystic",
        "{G}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana {
                amount: 1,
                color: Some(ManaColor::Green),
            }],
        }],
    ),
    CardDef::creature(
        "450744cf-7eba-491b-97b0-ca80c6368bbb",
        "Fyndhorn Elves",
        "{G}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana {
                amount: 1,
                color: Some(ManaColor::Green),
            }],
        }],
    ),
    CardDef::creature(
        "5c0a4e6e-cc4e-43d5-aece-f009e117366a",
        "Nantuko Elder",
        "{2}{G}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[
                Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Colorless),
                },
                Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Green),
                },
            ],
        }],
    ),
    CardDef::artifact(
        "5fd601c4-44a9-45d0-a2a4-03a2eca700c7",
        "Talisman of Progress",
        "{2}",
        &[
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[Effect::AddMana {
                    amount: 1,
                    color: Some(ManaColor::Colorless),
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[
                    Effect::AddMana {
                        amount: 1,
                        color: Some(ManaColor::White),
                    },
                    Effect::LoseLife(1),
                ],
            },
            Ability::Activated {
                tap: true,
                mana: "",
                effect: &[
                    Effect::AddMana {
                        amount: 1,
                        color: Some(ManaColor::Blue),
                    },
                    Effect::LoseLife(1),
                ],
            },
        ],
    ),
    CardDef::creature(
        "a390a7df-b8da-41aa-93e5-2c0db938a27e",
        "Avacyn's Pilgrim",
        "{G}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::AddMana {
                amount: 1,
                color: Some(ManaColor::White),
            }],
        }],
    ),
];
