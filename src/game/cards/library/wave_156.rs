//! Generated wave 156: cards matched from the full catalog and reviewed in bulk.

use super::super::{Ability, CardDef, Effect, Keyword, LandDestination, LandFilter, SpellEffect, TargetKind, Trigger};

pub static CARDS: &[CardDef] = &[
    // Landfall — Whenever a land you control enters, put a +1/+1 counter on this creature.
    CardDef::creature(
        "dda6b4d0-1b60-46b0-b321-b9ffe15afff4",
        "Sazh's Chocobo",
        "{G}",
        0,
        1,
        &[],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    // {2}{B}, Sacrifice this creature: Return target creature card from your graveyard to your hand.
    CardDef::creature(
        "11f7bdf8-505e-4ed2-8a3b-aba263afd196",
        "Corpse Hauler",
        "{1}{B}",
        2,
        1,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{2}{B}",
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
    // {B}, {T}: Target creature gets -2/-0 until end of turn. / {R}, {T}: Target creature gets +2/+0 until end of turn.
    CardDef::creature(
        "fb9cd7d9-8aad-4607-890c-9c8efe016a92",
        "Dega Disciple",
        "{W}",
        1,
        1,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "{B}",
                effect: &[Effect::Pump {
                    power: -2,
                    toughness: -0,
                    target: TargetKind::Creature,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "{R}",
                effect: &[Effect::Pump {
                    power: 2,
                    toughness: 0,
                    target: TargetKind::Creature,
                }],
            },
        ],
    ),
    // {T}: Target creature gets -2/-0 until end of turn.
    CardDef::creature(
        "ecb21c04-d3f7-4960-9b9b-2354e98becb7",
        "Saltfield Recluse",
        "{2}{W}",
        1,
        2,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "",
            effect: &[Effect::Pump {
                power: -2,
                toughness: -0,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {2}{G}, {T}: Return target enchantment card from your graveyard to your hand.
    CardDef::creature(
        "31a2a6d8-52de-4796-b299-69b586fa0b92",
        "Dowsing Shaman",
        "{4}{G}",
        3,
        4,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{2}{G}",
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardEnchantmentCard,
            }],
        }],
    ),
    // {R}: This creature gets +1/-1 until end of turn.
    CardDef::creature(
        "fd861b1c-8d91-4595-9fcd-b324234f2264",
        "Flowstone Crusher",
        "{3}{R}{R}",
        4,
        4,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{R}",
            effect: &[Effect::PumpSelf {
                power: 1,
                toughness: -1,
            }],
        }],
    ),
    // Landfall — Whenever a land you control enters, this creature gains first strike until end of turn.
    CardDef::creature(
        "a5b5b7d2-acb8-4aca-b9e7-67e59aeb384b",
        "Belligerent Whiptail",
        "{3}{R}",
        4,
        2,
        &[],
        &[Ability::Triggered {
            when: Trigger::Landfall,
            effect: &[Effect::GrantKeywordSelf(Keyword::FirstStrike)],
        }],
    ),
    // {W}, {T}: Tap target creature. / {B}, {T}: Target player loses 1 life.
    CardDef::creature(
        "1eb42f39-9187-44e4-aa34-14ab31977199",
        "Stormscape Apprentice",
        "{U}",
        1,
        1,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "{W}",
                effect: &[Effect::Tap {
                    target: TargetKind::Creature,
                }],
            },
            Ability::Activated {
                tap: true,
                mana: "{B}",
                effect: &[Effect::LifeToTarget { amount: 1, gain: false }],
            },
        ],
    ),
    // {B}, {T}: Target player loses 1 life. / {G}, {T}: Create a 1/1 green Saproling creature token.
    CardDef::creature(
        "ee8c962f-11b0-48f7-bbba-a2212e41990f",
        "Jund Battlemage",
        "{2}{R}",
        2,
        2,
        &[],
        &[
            Ability::Activated {
                tap: true,
                mana: "{B}",
                effect: &[Effect::LifeToTarget { amount: 1, gain: false }],
            },
            Ability::Activated {
                tap: true,
                mana: "{G}",
                effect: &[Effect::CreateToken {
                    power: 1,
                    toughness: 1,
                    count: 1,
                    keywords: &[],
                }],
            },
        ],
    ),
    // {4}{B}: Target creature gets -1/-1 until end of turn.
    CardDef::creature(
        "a706b2e3-bd0e-4111-8b68-976869c7d707",
        "Hagra Sharpshooter",
        "{2}{B}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{4}{B}",
            effect: &[Effect::Pump {
                power: -1,
                toughness: -1,
                target: TargetKind::Creature,
            }],
        }],
    ),
    // When this creature enters, you may return target tapped creature to its owner's hand.
    CardDef::creature(
        "bd577743-43af-4215-8585-52f714694c6e",
        "Surrakar Banisher",
        "{4}{U}",
        3,
        3,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::May(SpellEffect::Bounce {
                target: TargetKind::TappedCreature,
            })],
        }],
    ),
    // {R}, {T}, Discard a card: This creature deals 1 damage to any target.
    CardDef::creature(
        "4389fbcd-182a-4cac-b14f-aa971948cf8e",
        "Kris Mage",
        "{R}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "{R}",
            effect: &[Effect::Damage {
                amount: 1,
                target: TargetKind::Any,
            }],
        }],
    ),
    // {G}, Sacrifice this creature: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.
    CardDef::creature(
        "524fab2b-ff28-4e02-9f25-e038c754b2cf",
        "Dawntreader Elk",
        "{1}{G}",
        2,
        2,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{G}",
            effect: &[Effect::SearchLand {
                count: 1,
                tapped: true,
                filter: LandFilter::Basic,
                destination: LandDestination::Battlefield,
            }],
        }],
    ),
    // {1}{G}, {T}, Sacrifice this creature: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.
    CardDef::creature(
        "88e07226-f180-4972-b7f8-90c743d45fb8",
        "Embodiment of Spring",
        "{U}",
        0,
        3,
        &[],
        &[Ability::SacrificeActivated {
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
    // Flying / {B}: This creature gets +2/-1 until end of turn.
    CardDef::creature(
        "1e7162e5-8c56-457e-91eb-b8ae4d1b6adb",
        "Darklit Gargoyle",
        "{1}{W}",
        1,
        2,
        &[Keyword::Flying],
        &[Ability::Activated {
            tap: false,
            mana: "{B}",
            effect: &[Effect::PumpSelf {
                power: 2,
                toughness: -1,
            }],
        }],
    ),
    // Vigilance / {2}, {T}: Draw a card, then discard a card.
    CardDef::creature(
        "98c55aff-baed-4fb5-a490-abd59b8df5e7",
        "Furtive Analyst",
        "{2}{U}",
        1,
        4,
        &[Keyword::Vigilance],
        &[Ability::Activated {
            tap: true,
            mana: "{2}",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
        }],
    ),
    // {R}: This creature gets +1/-1 until end of turn.
    CardDef::creature(
        "65669460-54e6-4358-83de-d7a576f9eea3",
        "Flowstone Shambler",
        "{2}{R}",
        2,
        2,
        &[],
        &[Ability::Activated {
            tap: false,
            mana: "{R}",
            effect: &[Effect::PumpSelf {
                power: 1,
                toughness: -1,
            }],
        }],
    ),
    // Flying / When this creature enters, it deals 4 damage to any target. / {R}: This creature gets +1/+0 until end of turn.
    CardDef::creature(
        "72a271b1-b757-4373-8e6d-e9698ae96bed",
        "Tyrant of Kher Ridges",
        "{4}{R}{R}",
        4,
        5,
        &[Keyword::Flying],
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Damage {
                    amount: 4,
                    target: TargetKind::Any,
                }],
            },
            Ability::Activated {
                tap: false,
                mana: "{R}",
                effect: &[Effect::PumpSelf { power: 1, toughness: 0 }],
            },
        ],
    ),
    // {B}, Discard a card: This creature gains flying until end of turn.
    CardDef::creature(
        "d11770ee-dcf0-4dd4-ab43-b98f1133cec7",
        "Fledgling Imp",
        "{2}{B}",
        2,
        2,
        &[],
        &[Ability::DiscardActivated {
            tap: false,
            mana: "{B}",
            effect: &[Effect::GrantKeywordSelf(Keyword::Flying)],
        }],
    ),
    // {1}{U}, {T}: Draw a card, then discard a card.
    CardDef::creature(
        "5449d71c-5c1b-44c6-9407-0212aa3c3e3a",
        "Teferi's Protege",
        "{2}{U}",
        2,
        3,
        &[],
        &[Ability::Activated {
            tap: true,
            mana: "{1}{U}",
            effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
        }],
    ),
    // {R}, Sacrifice this creature: Destroy target land.
    CardDef::creature(
        "152f4cfa-4f03-404d-a6f7-24c27505906f",
        "Barbarian Riftcutter",
        "{4}{R}",
        3,
        3,
        &[],
        &[Ability::SacrificeActivated {
            tap: false,
            mana: "{R}",
            effect: &[Effect::Destroy {
                target: TargetKind::Land,
            }],
        }],
    ),
    // Flying / {1}, Sacrifice another creature: Put a +1/+1 counter on this creature.
    CardDef::creature(
        "676ec702-75c4-4733-b500-eb15406778bb",
        "Ravenous Harpy",
        "{2}{B}",
        1,
        2,
        &[Keyword::Flying],
        &[Ability::SacrificeOtherActivated {
            tap: false,
            mana: "{1}",
            effect: &[Effect::AddCounterSelf(1)],
        }],
    ),
    // Flying / When this creature enters, tap target permanent. / {2}{U}: Draw a card, then discard a card.
    CardDef::creature(
        "70ca61a9-8938-41bf-bd14-5759f4de6521",
        "Harrier Strix",
        "{U}",
        1,
        1,
        &[Keyword::Flying],
        &[
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::Tap {
                    target: TargetKind::Permanent,
                }],
            },
            Ability::Activated {
                tap: false,
                mana: "{2}{U}",
                effect: &[Effect::DrawThenDiscard { draw: 1, discard: 1 }],
            },
        ],
    ),
    // {T}, Discard a card: Tap target creature.
    CardDef::creature(
        "4f0f87d4-5fed-415c-918a-c3546697a3da",
        "Stern Constable",
        "{W}",
        1,
        1,
        &[],
        &[Ability::DiscardActivated {
            tap: true,
            mana: "",
            effect: &[Effect::Tap {
                target: TargetKind::Creature,
            }],
        }],
    ),
    // {2}{R}, Discard a card: Draw a card.
    CardDef::creature(
        "0f9bb73a-5b4e-4c9b-b0a6-8e531dc27394",
        "Oread of Mountain's Blaze",
        "{1}{R}",
        1,
        3,
        &[],
        &[Ability::DiscardActivated {
            tap: false,
            mana: "{2}{R}",
            effect: &[Effect::Draw(1)],
        }],
    ),
];
