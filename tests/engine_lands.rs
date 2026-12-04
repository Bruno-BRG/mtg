//! Lands with utility abilities: a nonbasic land's activated ability is enumerated and paid
//! like any other permanent's ability, and its colored mana ability stays separate.

use app::game::{
    ActivatedAbility, ActivatedEffect, CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor,
    Phase, Player,
};

const LAND: u64 = 10;

fn utility_land() -> CardObject {
    CardObject {
        id: LAND,
        definition: CardDefinition::Land {
            oracle_id: "utility-land".into(),
            name: "Utility Land".into(),
            enters_tapped: false,
            colors: vec![ManaColor::Green],
            triggers: vec![],
            activated: vec![ActivatedAbility {
                tap: false,
                sacrifice: false,
                discard: false,
                sacrifice_other: false,
                mana: Some(Cost::generic(1)),
                effects: vec![ActivatedEffect::GainLife { amount: 2 }],
            }],
        },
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

fn game_with_pool(pool: Vec<ManaColor>) -> Game {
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
                hand: vec![],
                library: vec![],
                battlefield: vec![utility_land()],
                graveyard: vec![],
                exile: vec![],
                mana: pool,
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

/// Passes priority until the stack is empty, so the land ability resolves.
fn resolve(mut state: Game) -> Game {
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
fn land_utility_ability_is_paid_from_the_pool_and_resolves() {
    let state = game_with_pool(vec![ManaColor::Green]);
    let (state, _) = state
        .apply(
            1,
            Command::Activate {
                permanent: LAND,
                ability: 0,
                mana: None,
                target: None,
                discard: None,
                sacrifice: None,
                x: None,
            },
        )
        .unwrap();
    let state = resolve(state);

    assert_eq!(state.players[0].life, 22);
    assert!(
        state.players[0].mana.is_empty(),
        "the generic cost must consume the pool"
    );
}

#[test]
fn land_utility_ability_is_not_offered_without_its_mana() {
    let state = game_with_pool(vec![]);
    let legal = state.legal_actions(1).unwrap();

    assert!(
        !legal
            .iter()
            .any(|command| matches!(command, Command::Activate { permanent: LAND, .. })),
        "an unpaid utility ability must not be legal"
    );
}
