//! Generated wave 155: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, LandDestination, LandFilter, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    // When this creature enters, you may search your library for a basic land card, put that card onto the battlefield tapped, then shuffle. / When this creature dies, draw a card.
    CardDef::creature(
        "7c725702-8696-4e5a-8318-62f5e2616d52",
        "Simulacrum Shaper",
        "{1}{G}{G}",
        2,
        2,
        &[],
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::May(SpellEffect::SearchLand {
                    count: 1,
                    tapped: true,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                })],
            },
            Ability::Triggered {
                when: Trigger::Dies,
                effect: &[Effect::Draw(1)],
            },
        ],
    ),
    // {T}: Destroy target tapped creature.
    CardDef::creature(
        "67ef9842-7142-4c63-8aea-fa73f02722a5",
        "Royal Assassin",
        "{1}{B}{B}",
        1,
        1,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Destroy {
                target: TargetKind::TappedCreature,
            }],
        }],
    ),
    // Landfall — Whenever a land you control enters, this creature gains indestructible until end of turn.
    CardDef::creature(
        "339736a8-a00f-4e21-8d92-38486f73dba9",
        "Dreadwurm",
        "{4}{B}",
        5,
        4,
        &[],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::GrantKeywordSelf(Keyword::Indestructible)],
        }],
    ),
    // {1}{B}, {T}, Discard a card: Target creature gets +1/+0 and gains first strike until end of turn.
    CardDef::creature(
        "a51ea7d3-a9d7-4b1d-bf3b-3fcfb6a49624",
        "Ridged Kusite",
        "{B}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{1}{B}",
            effect: &[
                Effect::Pump {
                    power: 1,
                    toughness: 0,
                    target: TargetKind::Creature,
                },
                Effect::GrantKeyword {
                    keyword: Keyword::FirstStrike,
                    target: TargetKind::Creature,
                },
            ],
        }],
    ),
    // Whenever this creature attacks, it gets +3/-3 until end of turn.
    CardDef::creature(
        "c57abdab-d99c-418c-818d-b06a8722d733",
        "Flowstone Charger",
        "{2}{R}{W}",
        2,
        5,
        &[],
        &[Ability::Triggered {
            when: Trigger::Attacks,
            effect: &[Effect::PumpSelf {
                power: 3,
                toughness: -3,
            }],
        }],
    ),
    // {2}{R}, {T}, Discard a card: Destroy target land.
    CardDef::creature(
        "9524432a-3186-4c7b-a780-28bdbe36053f",
        "Seismic Mage",
        "{3}{R}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{2}{R}",
            effect: &[Effect::Destroy {
                target: TargetKind::Land,
            }],
        }],
    ),
    // {T}: Untap target land.
    CardDef::creature(
        "4dac78d2-dd1b-412a-b1b4-4fef1a4fd583",
        "Ley Druid",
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
    // Discard a card: This creature gains flying until end of turn.
    CardDef::creature(
        "571a9e92-6f34-4bf4-b7f4-15d12560efb6",
        "Olivia's Dragoon",
        "{1}{B}",
        2,
        2,
        &[],
        &[Ability::DiscardActivated {
            tap: false,
            mana: "",
            effect: &[Effect::GrantKeywordSelf(Keyword::Flying)],
        }],
    ),
    // {7}{B}: Target creature gets -3/-3 until end of turn.
    CardDef::creature(
        "fea393a4-58c8-4a42-bd95-a3312504f2e2",
        "Smokespew Invoker",
        "{2}{B}",
        3,
        1,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{7}{B}",
            effect: &[Effect::Pump {
                power: -3,
                toughness: -3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {B}, {T}, Discard a card: Return target creature card from your graveyard to your hand.
    CardDef::creature(
        "e99bb258-7b05-4c70-8a67-d7a5709a60ff",
        "Undertaker",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{B}",
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
    // {1}{G}, {T}, Discard a card: Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.
    CardDef::creature(
        "9bc99b33-ce06-4a44-8b23-300b41b2b2fe",
        "Silverglade Pathfinder",
        "{1}{G}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{1}{G}",
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    // Flying / {T}: Target player loses 1 life.
    CardDef::creature(
        "351e65ac-25d4-4916-aa33-5bfd9df19b25",
        "Cackling Imp",
        "{2}{B}{B}",
        2,
        2,
        &[Keyword::Flying],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::LifeToTarget { amount: 1, gain: false }],
        }],
    ),
    // Haste / {T}, Discard a card: Draw a card.
    CardDef::creature(
        "9940d992-1ba1-40ec-9b93-17d773452c4b",
        "Charging Strifeknight",
        "{2}{R}",
        3,
        3,
        &[Keyword::Haste],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "",
            effect: &[Effect::Draw(1)],
        }],
    ),
    // {G}, {T}, Discard a card: Target creature gets +2/+2 until end of turn.
    CardDef::creature(
        "acbed0f5-2ac0-48d8-b5ab-b4cd7176fde2",
        "Deepwood Drummer",
        "{1}{G}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{G}",
            effect: &[Effect::Pump {
                power: 2,
                toughness: 2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {T}, Sacrifice this creature: Target creature gets -1/-1 until end of turn.
    CardDef::creature(
        "1444786c-fb9f-4398-b442-c7cfd6f1df40",
        "Phyrexian Denouncer",
        "{1}{B}",
        1,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "",
            effect: &[Effect::Pump {
                power: -1,
                toughness: -1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {3}{U}{U}: Draw two cards.
    CardDef::creature(
        "c069ff32-6759-48a2-8674-4f729c91dcd0",
        "Mystic Archaeologist",
        "{1}{U}",
        2,
        1,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{3}{U}{U}",
            effect: &[Effect::Draw(2)],
        }],
    ),
    // Landfall — Whenever a land you control enters, this creature gains vigilance until end of turn.
    CardDef::creature(
        "8860c3d5-8b93-4c52-b374-8814fb8546bd",
        "Snapping Creeper",
        "{2}{G}",
        2,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::GrantKeywordSelf(Keyword::Vigilance)],
        }],
    ),
    // Discard a card: This creature gets +2/-2 until end of turn.
    CardDef::creature(
        "cc4d04bc-6263-43b0-9b01-894a532cd3ed",
        "Ravenous Bloodseeker",
        "{1}{R}",
        1,
        3,
        &[],
        &[Ability::DiscardActivated {
            tap: false,
            mana: "",
            effect: &[Effect::PumpSelf {
                power: 2,
                toughness: -2,
            }],
        }],
    ),
    // {T}: Untap target land.
    CardDef::creature(
        "180773da-dadc-414a-92c6-f4e13c753718",
        "Voyaging Satyr",
        "{1}{G}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Untap {
                target: TargetKind::Land,
            }],
        }],
    ),
    // Vigilance / {1}, Sacrifice this creature: Destroy target artifact or enchantment.
    CardDef::creature(
        "99b74fa3-c1d7-4780-977d-f2d6663a529a",
        "Voracious Varmint",
        "{1}{G}",
        2,
        2,
        &[Keyword::Vigilance],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{1}",
            effect: &[Effect::Destroy {
                target: TargetKind::ArtifactOrEnchantment,
            }],
        }],
    ),
    // Reach / {G}, Discard a card: This creature gets +0/+2 until end of turn.
    CardDef::creature(
        "e188562f-8219-4fb0-ac2c-5618cfb00bca",
        "Krosan Archer",
        "{3}{G}",
        2,
        3,
        &[Keyword::Reach],
        &[Ability::DiscardActivated {
            tap: false,
            mana: "{G}",
            effect: &[Effect::PumpSelf { power: 0, toughness: 2 }],
        }],
    ),
    // {2}{G}, {T}, Sacrifice this creature: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.
    CardDef::creature(
        "3d10be36-8e57-4b08-bc3b-e69769e0908a",
        "Oashra Cultivator",
        "{G}",
        0,
        3,
        &[],
        &[Ability::SacrificeActivated {
            tap: true,
            mana: "{2}{G}",
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    // {1}{R}: This creature gets +3/-3 until end of turn.
    CardDef::creature(
        "8e4bd21c-f7f1-4a18-894a-80d7b498b57c",
        "Greater Forgeling",
        "{3}{R}{R}",
        3,
        4,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{1}{R}",
            effect: &[Effect::PumpSelf {
                power: 3,
                toughness: -3,
            }],
        }],
    ),
];
