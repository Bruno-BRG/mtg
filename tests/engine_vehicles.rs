//! Vehicles and crew: tapping creatures to make a Vehicle an artifact creature until end
//! of turn, and fighting with it.

use app::game::cards::{Ability, CardDef};
use app::game::{CardDefinition, CardObject, Combat, Command, Cost, Event, Game, GameError, Keywords, Phase, Player};

fn card(id: u64, definition: CardDefinition) -> CardObject {
    CardObject {
        id,
        definition,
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
    }
}

fn vehicle(id: u64, power: i32, toughness: i32, crew: u8) -> CardObject {
    card(
        id,
        CardDefinition::Vehicle {
            oracle_id: format!("vehicle-{id}"),
            cost: Cost::generic(0),
            power,
            toughness,
            crew,
            keywords: Keywords::default(),
            activated: vec![],
            triggers: vec![],
        },
    )
}

fn creature(id: u64, power: i32, toughness: i32) -> CardObject {
    card(
        id,
        CardDefinition::Creature {
            oracle_id: format!("creature-{id}"),
            cost: Cost::generic(0),
            power,
            toughness,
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
    )
}

fn game() -> Game {
    let seat = |id: u8| Player {
        id,
        life: 20,
        hand: vec![],
        library: vec![],
        battlefield: vec![],
        graveyard: vec![],
        exile: vec![],
        mana: vec![],
        land_played: false,
        pending_discards: 0,
    };
    Game {
        schema_version: 4,
        revision: 0,
        seed: 42,
        active: 1,
        priority: 1,
        consecutive_passes: 0,
        stack: vec![],
        next_object_id: 100,
        turn: 3,
        phase: Phase::Main,
        combat: Combat::default(),
        pending_choices: Vec::new(),
        finished: false,
        delayed: Vec::new(),
        combat_started: false,
        players: vec![seat(1), seat(2)],
    }
}

fn crewed_game() -> Game {
    let mut state = game();
    state.players[0].battlefield.push(vehicle(20, 4, 4, 2));
    state.players[0].battlefield.push(creature(21, 1, 1));
    state.players[0].battlefield.push(creature(22, 1, 1));
    state
}

fn is_crewed(state: &Game, id: u64) -> bool {
    state.players[0]
        .battlefield
        .iter()
        .find(|object| object.id == id)
        .is_some_and(CardObject::crewed_until_eot)
}

#[test]
fn crew_with_exactly_enough_power_taps_the_crew_and_makes_a_creature() {
    let state = crewed_game();
    let (state, events) = state
        .apply(
            1,
            Command::Crew {
                vehicle: 20,
                crew: vec![21, 22],
            },
        )
        .unwrap();
    assert!(events.contains(&Event::Crewed {
        player: 1,
        vehicle: 20,
        crew: vec![21, 22],
    }));
    assert!(is_crewed(&state, 20));
    assert!(
        state.players[0]
            .battlefield
            .iter()
            .filter(|o| o.id == 21 || o.id == 22)
            .all(|o| o.tapped)
    );
}

#[test]
fn insufficient_power_rejects_the_whole_crew_atomically() {
    let mut state = game();
    state.players[0].battlefield.push(vehicle(20, 4, 4, 3));
    state.players[0].battlefield.push(creature(21, 2, 2));
    let before = state.clone();
    assert_eq!(
        state.apply(
            1,
            Command::Crew {
                vehicle: 20,
                crew: vec![21],
            },
        ),
        Err(GameError::IllegalAction)
    );
    assert_eq!(state, before);
    assert!(!is_crewed(&state, 20));
    assert!(!state.players[0].battlefield.iter().any(|object| object.tapped));
}

#[test]
fn a_tapped_creature_cannot_be_tapped_again_for_crew() {
    let mut state = game();
    state.players[0].battlefield.push(vehicle(20, 4, 4, 1));
    let mut tapped = creature(21, 2, 2);
    tapped.tapped = true;
    state.players[0].battlefield.push(tapped);
    assert_eq!(
        state.apply(
            1,
            Command::Crew {
                vehicle: 20,
                crew: vec![21],
            },
        ),
        Err(GameError::IllegalAction)
    );
}

#[test]
fn crew_can_tap_a_summoning_sick_creature() {
    let mut state = game();
    state.players[0].battlefield.push(vehicle(20, 4, 4, 2));
    let mut sick = creature(21, 2, 2);
    sick.entered_turn = state.turn;
    state.players[0].battlefield.push(sick);
    let (state, _) = state
        .apply(
            1,
            Command::Crew {
                vehicle: 20,
                crew: vec![21],
            },
        )
        .unwrap();
    assert!(is_crewed(&state, 20));
}

#[test]
fn a_crewed_vehicle_attacks_and_deals_combat_damage() {
    let (state, _) = crewed_game()
        .apply(
            1,
            Command::Crew {
                vehicle: 20,
                crew: vec![21, 22],
            },
        )
        .unwrap();
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    let (state, events) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert_eq!(state.players[1].life, 16);
    assert!(events.contains(&Event::DamagedPlayer { player: 2, amount: 4 }));
    assert!(state.players[0].battlefield.iter().find(|o| o.id == 20).unwrap().tapped);
}

#[test]
fn a_crewed_vehicle_can_block_and_dies_from_lethal_damage() {
    let mut state = game();
    state.players[0].battlefield.push(creature(30, 3, 3));
    state.players[1].battlefield.push(vehicle(20, 2, 2, 2));
    state.players[1].battlefield.push(creature(21, 1, 1));
    state.players[1].battlefield.push(creature(22, 1, 1));

    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![30],
                target: 2,
            },
        )
        .unwrap();
    // The defender crews during the block window.
    let (state, _) = state
        .apply(
            2,
            Command::Crew {
                vehicle: 20,
                crew: vec![21, 22],
            },
        )
        .unwrap();
    let (state, _) = state
        .apply(2, Command::DeclareBlockers { blocks: vec![(20, 30)] })
        .unwrap();

    assert_eq!(state.players[1].life, 20);
    assert!(state.players[1].graveyard.iter().any(|o| o.id == 20));
    assert_eq!(
        state.players[0]
            .battlefield
            .iter()
            .find(|o| o.id == 30)
            .map(|o| o.damage),
        Some(2)
    );
}

#[test]
fn crew_wears_off_at_end_of_turn() {
    let (state, _) = crewed_game()
        .apply(
            1,
            Command::Crew {
                vehicle: 20,
                crew: vec![21, 22],
            },
        )
        .unwrap();
    assert!(is_crewed(&state, 20));
    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    assert!(!is_crewed(&state, 20));
}

#[test]
fn an_uncrewed_vehicle_cannot_attack() {
    let state = crewed_game();
    assert_eq!(
        state.apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        ),
        Err(GameError::IllegalAction)
    );
}

#[test]
fn legal_actions_offer_crew_with_enough_power() {
    let state = crewed_game();
    let actions = state.legal_actions(1).unwrap();
    assert!(actions.iter().any(|action| matches!(
        action,
        Command::Crew { vehicle: 20, crew } if crew.as_slice() == [21, 22]
    )));
}

#[test]
fn the_data_dsl_builds_a_vehicle() {
    const TEST_VEHICLE: CardDef =
        CardDef::vehicle("test-vehicle", "Test Vehicle", "{3}", 4, 4, &[Ability::Crew { n: 2 }]);
    let CardDefinition::Vehicle {
        cost,
        power,
        toughness,
        crew,
        ..
    } = TEST_VEHICLE.runtime().expect("the vehicle is supported")
    else {
        panic!("expected a vehicle");
    };
    assert_eq!((cost.generic, power, toughness, crew), (3, 4, 4, 2));
}
