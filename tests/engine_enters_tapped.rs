//! "Enters the battlefield tapped": a creature whose printed text says so comes into play
//! tapped, and an otherwise identical creature does not.

use app::game::{CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, Phase, Player};

fn creature(enters_tapped: bool) -> CardDefinition {
    CardDefinition::Creature {
        oracle_id: "entrant".into(),
        cost: Cost::generic(0),
        power: 2,
        toughness: 2,
        keywords: if enters_tapped {
            Keywords::ENTERS_TAPPED
        } else {
            Keywords::default()
        },
        triggers: vec![],
        activated: vec![],
        static_anthem: None,
        static_keywords: Keywords::default(),
        static_include_self: false,
        enters_with_counters: 0,
        dynamic_power: None,
        dynamic_toughness: None,
    }
}

fn game_with_creature_in_hand(enters_tapped: bool) -> Game {
    let hand_card = CardObject {
        id: 1,
        definition: creature(enters_tapped),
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
                mana: vec![],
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

/// Casts the creature and passes priority until the spell has resolved.
fn cast_and_resolve(enters_tapped: bool) -> Game {
    let state = game_with_creature_in_hand(enters_tapped);
    let (mut state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: None,
                x: None,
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
    state
}

#[test]
fn creature_with_enters_tapped_comes_into_play_tapped() {
    let state = cast_and_resolve(true);
    assert_eq!(state.players[0].battlefield.len(), 1);
    assert!(state.players[0].battlefield[0].tapped);
}

#[test]
fn creature_without_enters_tapped_comes_into_play_untapped() {
    let state = cast_and_resolve(false);
    assert_eq!(state.players[0].battlefield.len(), 1);
    assert!(!state.players[0].battlefield[0].tapped);
}
