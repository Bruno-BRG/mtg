//! Generated wave 154: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, LandDestination, LandFilter, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    // {T}: Draw a card, then discard a card.
    CardDef::creature(
        "6d740928-bf61-4420-a403-63097538b97d",
        "Merfolk Looter",
        "{1}{U}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
        }],
    ),
    // {1}{W}, {T}, Discard a card: Create a 1/1 white Human Soldier creature token.
    CardDef::creature(
        "15b7cd60-e3b9-4dd8-ad3c-a687f642147f",
        "Thraben Standard Bearer",
        "{W}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{1}{W}",
            effect: &[Effect::CreateToken {
                power: 1,
                toughness: 1,
                count: 1,
                keywords: &[],
            }],
        }],
    ),
    // {2}{B}, Sacrifice this creature: Target creature gets -1/-1 until end of turn.
    CardDef::creature(
        "d11a56e7-30a4-44da-a58b-336f4c0c4882",
        "Nim Replica",
        "{3}",
        3,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{2}{B}",
            effect: &[Effect::Pump {
                power: -1,
                toughness: -1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {G}, {T}, Discard a card: Search your library for a basic land card, reveal it, put it into your hand, then shuffle.
    CardDef::creature(
        "423d0c1d-1791-4c80-86d1-f87f3c6a8611",
        "Greenseeker",
        "{G}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{G}",
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: false,
                filter: LandFilter::Basic,
                destination: LandDestination::Hand,
            }],
        }],
    ),
    // Vigilance / {1}{U}: This creature gets +3/-3 until end of turn.
    CardDef::creature(
        "545503f8-a8c6-4518-9ad6-76e4996397fc",
        "Hermitic Nautilus",
        "{1}{U}",
        1,
        4,
        &[Keyword::Vigilance],
        &[Ability::Activated {
            tap: false,
            mana: "{1}{U}",
            effect: &[Effect::PumpSelf {
                power: 3,
                toughness: -3,
            }],
        }],
    ),
    // Trample / Landfall — Whenever a land you control enters, put a +1/+1 counter on this creature.
    CardDef::creature(
        "262ab852-b066-4e69-8d33-32755197ba96",
        "Territorial Scythecat",
        "{2}{G}",
        2,
        1,
        &[Keyword::Trample],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    // {2}, Sacrifice another creature: Put a +1/+1 counter on this creature.
    CardDef::creature(
        "3ab5e71e-dc8d-4ed8-bcef-6497177c4a9d",
        "Unburied Earthcarver",
        "{1}{B}",
        2,
        2,
        &[],
        &[Ability::SacrificeOtherActivated {
            tap: false,
            mana: "{2}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    // {G}, Sacrifice another creature: Put a +1/+1 counter on this creature.
    CardDef::creature(
        "465d8a63-0ced-4aec-be34-2098b72c8af6",
        "Gobbling Ooze",
        "{4}{G}",
        3,
        3,
        &[],
        &[Ability::SacrificeOtherActivated {
            tap: false,
            mana: "{G}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    // {W}, {T}: You gain 2 life. / {U}, {T}: Draw a card, then discard a card.
    CardDef::creature(
        "913b3a2a-e3fd-4095-ab2a-5e356ea179df",
        "Senate Guildmage",
        "{W}{U}",
        2,
        2,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "{W}",
                effect: &[Effect::GainLife(2)],
            },
            Ability::Activated {
                tap: true,
                mana: "{U}",
                effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
            },
        ],
    ),
    // {1}, {T}: Draw a card, then discard a card.
    CardDef::creature(
        "b1199596-ae77-4192-ae70-3e2ebd009b64",
        "Facet Reader",
        "{1}{U}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{1}",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
        }],
    ),
    // Sacrifice this creature: Target player loses 1 life.
    CardDef::creature(
        "801c2b46-c7a7-44d6-ae38-5d34bf00c404",
        "Bile Urchin",
        "{B}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "",
            effect: &[Effect::LifeToTarget { amount: 1, gain: false }],
        }],
    ),
    // Landfall — Whenever a land you control enters, this creature gains flying until end of turn.
    CardDef::creature(
        "b9b8128f-52b7-4287-be0e-21fa0f9cc607",
        "Geyser Glider",
        "{3}{R}{R}",
        4,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::GrantKeywordSelf(Keyword::Flying)],
        }],
    ),
    // {U}, {T}: Draw a card, then discard a card. / {R}, {T}: Target creature can't block this turn.
    CardDef::creature(
        "4dbd260c-a625-42a4-8192-27e42e18ac0f",
        "Grixis Battlemage",
        "{2}{B}",
        2,
        2,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "{U}",
                effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
            },
            Ability::Activated {
                tap: true,
                mana: "{R}",
                effect: &[Effect::CantBlock {
                    target: TargetKind::Creature,
                }],
            },
        ],
    ),
    // {R}{R}: Target creature gets +1/-1 until end of turn.
    CardDef::creature(
        "3e644ab8-3cc3-413d-a918-44fc636087ae",
        "Flowstone Overseer",
        "{2}{R}{R}{R}",
        4,
        4,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{R}{R}",
            effect: &[Effect::Pump {
                power: 1,
                toughness: -1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {W}, {T}, Discard a card: Target player gains 3 life.
    CardDef::creature(
        "334bbd9d-3549-4352-9635-d772aab28503",
        "Tonic Peddler",
        "{1}{W}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{W}",
            effect: &[Effect::LifeToTarget { amount: 3, gain: true }],
        }],
    ),
    // Haste / {T}, Discard a card: Draw a card.
    CardDef::creature(
        "89a62145-8dad-4385-9c6d-8cf8bfdad681",
        "Mad Prophet",
        "{3}{R}",
        2,
        2,
        &[Keyword::Haste],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "",
            effect: &[Effect::Draw(1)],
        }],
    ),
    // {1}{R}, {T}, Discard a card: Target creature gets +1/-1 and gains haste until end of turn.
    CardDef::creature(
        "9f10fa1c-2c7b-49ba-87b6-3b652b65704d",
        "Flowstone Channeler",
        "{2}{R}",
        2,
        2,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{1}{R}",
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: -1,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::Haste,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    // {2}, {T}, Sacrifice this creature: Return target instant or sorcery card from your graveyard to your hand.
    CardDef::creature(
        "74e42dad-5958-443f-a196-12b3f3e44213",
        "Spellkeeper Weird",
        "{2}{U}",
        1,
        4,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardInstantOrSorceryCard,
            }],
        }],
    ),
    // Flying / {U}: This creature gets +1/-1 until end of turn.
    CardDef::creature(
        "fce74849-2e08-4d08-b387-4693f1b9f653",
        "Metropolis Sprite",
        "{1}{U}",
        1,
        2,
        &[Keyword::Flying],
        &[Ability::Activated {
            tap: false,
            mana: "{U}",
            effect: &[Effect::PumpSelf {
                power: 1,
                toughness: -1,
            }],
        }],
    ),
    // {1}{G}, Sacrifice this creature: Destroy target artifact or enchantment.
    CardDef::creature(
        "4c2052ce-0c60-4baa-8bac-4a479a7368e2",
        "Viridian Zealot",
        "{G}{G}",
        2,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{1}{G}",
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    // {T}: Untap target land.
    CardDef::creature(
        "cb211704-ff8e-498b-b7bb-f8384f198ffd",
        "Juniper Order Druid",
        "{2}{G}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Untap {
                target: TargetKind::Land,
            }],
        }],
    ),
    // {7}{U}, {T}, Sacrifice this creature: Draw three cards.
    CardDef::creature(
        "60f41f5b-3c4b-475b-9bdc-d3742cd9ea65",
        "Shore Keeper",
        "{U}",
        0,
        3,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{7}{U}",
            effect: &[Effect::Draw(3)],
        }],
    ),
    // {G}, Sacrifice this creature: Destroy target artifact or enchantment.
    CardDef::creature(
        "7caa3ce3-15a9-40ca-ad45-baff0f276483",
        "Sylvok Replica",
        "{3}",
        1,
        3,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{G}",
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    // {T}, Sacrifice this creature: Return target enchantment card from your graveyard to your hand.
    CardDef::creature(
        "f957b353-7765-4c16-9645-d41000154130",
        "Tragic Poet",
        "{W}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "",
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardEnchantmentCard,
            }],
        }],
    ),
    // {U}: This creature gets +1/-1 until end of turn.
    CardDef::creature(
        "5e370939-831b-4c42-8291-8ffb0b6c1af7",
        "Scion of Glaciers",
        "{2}{U}{U}",
        2,
        5,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{U}",
            effect: &[Effect::PumpSelf {
                power: 1,
                toughness: -1,
            }],
        }],
    ),
];
