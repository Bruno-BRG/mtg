//! "Target creature with mana value N or less": only creatures at or under that mana value are
//! legal targets.

use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor, Phase, Player, SpellEffect, Target,
    TargetKind,
};

const SPELL: u64 = 1;
const CHEAP: u64 = 10;
const EXPENSIVE: u64 = 11;

fn creature(oracle_id: &str, cost: &str, id: u64) -> CardObject {
    CardObject {
        id,
        definition: CardDefinition::Creature {
            oracle_id: oracle_id.into(),
            cost: Cost::parse(cost).unwrap(),
            power: 1,
            toughness: 3,
            keywords: Keywords::default(),
            triggers: vec![],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
        tapped: false,
        entered_turn: 0,
        damage: 0,
        pump_power: 0,
        pump_toughness: 0,
        plus_one: 0,
        granted: Keywords::default(),
        attached_to: None,
        owner: Some(2),
        temporary_control: false,
        is_token: false,
        exiled_by: None,
    }
}

/// A {R} spell: "Deal 1 damage to target creature with mana value 2 or less."
fn damage_small_creature() -> CardDefinition {
    CardDefinition::Spell {
        oracle_id: "damage-small".into(),
        cost: Cost::parse("{R}").unwrap(),
        effect: SpellEffect::Damage {
            amount: 1,
            target: TargetKind::CreatureManaValueAtMost(2),
        },
    }
}

fn game() -> Game {
    let hand_card = CardObject {
        id: SPELL,
        definition: damage_small_creature(),
        tapped: false,
        entered_turn: 0,
        damage: 0,
        pump_power: 0,
        pump_toughness: 0,
        plus_one: 0,
        granted: Keywords::default(),
        attached_to: None,
        owner: None,
        temporary_control: false,
        is_token: false,
        exiled_by: None,
    };
    Game {
        schema_version: 4,
        revision: 0,
        seed: 1,
        active: 1,
        priority: 1,
        consecutive_passes: 0,
        stack: vec![],
        next_object_id: 100,
        turn: 1,
        phase: Phase::Main,
        combat: Combat::default(),
        pending_choices: Vec::new(),
        finished: false,
        delayed: Vec::new(),
        combat_started: false,
        players: vec![
            Player {
                id: 1,
                life: 20,
                hand: vec![hand_card],
                library: vec![],
                battlefield: vec![],
                graveyard: vec![],
                exile: vec![],
                mana: vec![ManaColor::Red],
                land_played: false,
                pending_discards: 0,
            },
            Player {
                id: 2,
                life: 20,
                hand: vec![],
                library: vec![],
                battlefield: vec![
                    creature("cheap", "{G}", CHEAP),
                    creature("expensive", "{2}{G}", EXPENSIVE),
                ],
                graveyard: vec![],
                exile: vec![],
                mana: vec![],
                land_played: false,
                pending_discards: 0,
            },
        ],
    }
}

#[test]
fn only_creatures_within_the_mana_value_are_offered_as_targets() {
    let legal = game().legal_actions(1).unwrap();
    assert!(legal.contains(&Command::CastSpell {
        card: SPELL,
        target: Some(Target::Permanent(CHEAP)),
        x: None,
    }));
    assert!(!legal.contains(&Command::CastSpell {
        card: SPELL,
        target: Some(Target::Permanent(EXPENSIVE)),
        x: None,
    }));
}
