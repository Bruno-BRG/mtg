//! `{X}` creatures: the value paid for X is offered when casting, and a creature that
//! enters with X +1/+1 counters gets exactly the X that was paid.

use app::game::{CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor, Phase, Player};

/// A 0/0 creature with cost `{X}{G}` that enters with X counters when `enters_with_x` is set.
fn x_creature(enters_with_x: bool) -> CardDefinition {
    let creature = CardDefinition::Creature {
        oracle_id: "x-creature".into(),
        cost: Cost::parse("{X}{G}").unwrap(),
        power: 0,
        toughness: 0,
        keywords: Keywords::default(),
        triggers: vec![],
        activated: vec![],
        static_anthem: None,
        static_keywords: Keywords::default(),
        static_include_self: false,
        enters_with_counters: 0,
        dynamic_power: None,
        dynamic_toughness: None,
    };
    if enters_with_x {
        CardDefinition::XCounters {
            inner: Box::new(creature),
        }
    } else {
        creature
    }
}

fn game_with_x_creature_in_hand(enters_with_x: bool) -> Game {
    let hand_card = CardObject {
        id: 1,
        definition: x_creature(enters_with_x),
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
                // One green pays the {G}; the two colorless pay X = 2.
                mana: vec![ManaColor::Green, ManaColor::Colorless, ManaColor::Colorless],
                land_played: false,
                pending_discards: 0,
            },
            Player {
                id: 2,
                life: 20,
                hand: vec![],
                library: vec![],
                battlefield: vec![],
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
fn every_affordable_x_is_offered_when_casting_an_x_creature() {
    let state = game_with_x_creature_in_hand(true);
    let legal = state.legal_actions(1).unwrap();
    for x in 0..=2 {
        assert!(legal.contains(&Command::CastSpell {
            card: 1,
            target: None,
            x: Some(x),
        }));
    }
    assert!(!legal.contains(&Command::CastSpell {
        card: 1,
        target: None,
        x: Some(3),
    }));
}

#[test]
fn x_creature_enters_with_the_x_paid() {
    let state = game_with_x_creature_in_hand(true);
    let (mut state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: None,
                x: Some(2),
            },
        )
        .unwrap();
    for _ in 0..4 {
        if state.stack.is_empty() {
            break;
        }
        let seat = state.priority;
        state = state.apply(seat, Command::PassPriority).unwrap().0;
    }
    assert_eq!(state.players[0].battlefield.len(), 1);
    assert_eq!(state.players[0].battlefield[0].plus_one, 2);
}

#[test]
fn x_creature_without_the_x_counter_ability_enters_without_counters() {
    let state = game_with_x_creature_in_hand(false);
    let (mut state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: None,
                x: Some(2),
            },
        )
        .unwrap();
    for _ in 0..4 {
        if state.stack.is_empty() {
            break;
        }
        let seat = state.priority;
        state = state.apply(seat, Command::PassPriority).unwrap().0;
    }
    assert_eq!(state.players[0].battlefield.len(), 1);
    assert_eq!(state.players[0].battlefield[0].plus_one, 0);
}
