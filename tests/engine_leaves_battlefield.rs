//! "When this creature leaves the battlefield": the trigger fires however the permanent leaves,
//! here by sacrifice, which does not go through the dies path.

use app::game::{
    ActivatedAbility, CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, Phase, Player, TriggerEvent,
    TriggeredAbility, TriggeredEffect,
};

const CREATURE: u64 = 1;

/// A 1/1 with "{T}" replaced by a sacrifice ability and "When this creature leaves the
/// battlefield, you gain 3 life."
fn leaves_gaining_life() -> CardDefinition {
    CardDefinition::Creature {
        oracle_id: "leaver".into(),
        cost: Cost::parse("{G}").unwrap(),
        power: 1,
        toughness: 1,
        keywords: Keywords::default(),
        triggers: vec![TriggeredAbility {
            when: TriggerEvent::LeavesBattlefield,
            effect: TriggeredEffect::GainLife { amount: 3 },
        }],
        activated: vec![ActivatedAbility {
            tap: false,
            sacrifice: true,
            discard: false,
            sacrifice_other: false,
            mana: None,
            effects: vec![],
        }],
        static_anthem: None,
        static_keywords: Keywords::default(),
        static_include_self: false,
        enters_with_counters: 0,
        dynamic_power: None,
        dynamic_toughness: None,
    }
}

fn game_with_creature_on_battlefield() -> Game {
    let creature = CardObject {
        id: CREATURE,
        definition: leaves_gaining_life(),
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
                hand: vec![],
                library: vec![],
                battlefield: vec![creature],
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

/// Passes priority until the stack is empty, so the sacrifice and its trigger resolve.
fn resolve(mut state: Game) -> Game {
    for _ in 0..6 {
        if state.stack.is_empty() {
            break;
        }
        let seat = state.priority;
        state = state.apply(seat, Command::PassPriority).unwrap().0;
    }
    state
}

#[test]
fn leaves_trigger_fires_when_the_creature_is_sacrificed() {
    let state = game_with_creature_on_battlefield();
    let (state, _) = state
        .apply(
            1,
            Command::Activate {
                permanent: CREATURE,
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

    assert!(state.players[0].battlefield.is_empty());
    assert_eq!(state.players[0].life, 23);
}
