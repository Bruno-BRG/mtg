//! Simple instants and sorceries.

use super::super::{Ability, CardDef, Effect, Kind, TargetKind};

pub static CARDS: &[CardDef] = &[
    CardDef::spell(
        "f70ea481-1751-4097-af41-2d13fe79e788",
        "Chaplain's Blessing",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(5)],
        }],
    ),
    CardDef::spell(
        "2b138167-8129-4109-a58b-af26c95577e4",
        "Wielding the Green Dragon",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "bcdd5e1c-47db-4960-860c-2af14b734b59",
        "Sacred Nectar",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(4)],
        }],
    ),
    CardDef::spell(
        "028ad74f-8366-4c14-b532-63fa892f5784",
        "Qilin's Blessing",
        "{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 2,
                toughness: 2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "7e5a2687-af7a-42ad-8938-f3534c7da222",
        "Monstrous Growth",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "17892c93-b9b2-4720-933b-998ed0200492",
        "Bilbo's Deadly Slice",
        "{1}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "fd1f95bf-48ea-455a-8a6c-0249b11c8900",
        "Giant Growth",
        "{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 3,
                toughness: 3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "c957bbb7-0322-46d1-89e1-1a59515b3b1b",
        "Feral Ferocity",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "46917de3-5e98-4dd6-8950-fc10338515df",
        "Titanic Growth",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "43e6d650-4e96-43a3-8b94-7f044d3b2f82",
        "Angel's Mercy",
        "{2}{W}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(7)],
        }],
    ),
    CardDef::spell(
        "f6862d7a-04ee-48ac-a5b3-46a4e8694d5b",
        "Spring of Eternal Peace",
        "{3}{G}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(8)],
        }],
    ),
    CardDef::spell(
        "438a324b-cf3e-4a0f-95c4-cd548586f7e5",
        "Might of Oaks",
        "{3}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 7,
                toughness: 7,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "c96ac326-de44-470b-a592-a4c2a052c091",
        "Fell",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "1f29d9e4-3100-43cb-9723-7d5c23f89b12",
        "Murder",
        "{1}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "1ab07387-a9f2-4325-804e-6383408644fd",
        "Show of Valor",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 2,
                toughness: 4,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "89db7256-3bd0-4c1d-9c6f-de81f7d3c1a2",
        "Brute Force",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 3,
                toughness: 3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "0597dd97-fe6f-4e74-88e5-35528ada0140",
        "Nourish",
        "{G}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(6)],
        }],
    ),
    CardDef::spell(
        "62ba90b8-3a30-4058-b8d3-72900b1f4fe0",
        "Eviscerate",
        "{3}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "0b6d5d29-4f38-4229-ac50-c4fa97fcc536",
        "Reach Through Mists",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Draw(1)],
        }],
    ),
    CardDef::spell(
        "fcf1c8b3-5504-477a-8cf0-5a30dbf54075",
        "Infuriate",
        "{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 3,
                toughness: 2,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "7507afc4-f504-4eb2-a86d-f99bc2860838",
        "Phytoburst",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 5,
                toughness: 5,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "5c926d38-a741-47a9-8961-f5bcf2909939",
        "Dark Remedy",
        "{1}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 1,
                toughness: 3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "dfa0c4f7-3497-467d-9453-104fb4b5a0f3",
        "Impale",
        "{2}{B}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Destroy {
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "a74d1bf3-4630-4be0-af5f-590789d27a0c",
        "Whitesun's Passage",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::GainLife(5)],
        }],
    ),
    CardDef::spell(
        "b7107b11-308e-4eb1-b16f-1fe92ecfe903",
        "Howling Fury",
        "{2}{B}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 0,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "8bac1d2a-99dd-40b3-8823-ce9225efcdcf",
        "Antagonize",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 3,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "a94f356d-4714-4500-8fb0-1ac68ec5c1cf",
        "Aegis of the Heavens",
        "{1}{W}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 1,
                toughness: 7,
                target: TargetKind::Creature,
            }],
        }],
    ),
    CardDef::spell(
        "5fab4a7e-ef8a-4f38-b659-5598a2ead833",
        "Fists of the Anvil",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Pump {
                power: 4,
                toughness: 0,
                target: TargetKind::Creature,
            }],
        }],
    ),
];
