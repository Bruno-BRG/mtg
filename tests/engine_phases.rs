//! Turn-structure trigger windows: upkeep, beginning of combat, end step, and delayed
//! "at the beginning of the next end step" effects.

use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, DelayedEffect, DiscardScope, Event, Game, GameError, Keywords,
    ManaColor, Phase, Player, StackEntry, TriggerEvent, TriggeredAbility, TriggeredEffect,
};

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

fn combatant(id: u64, power: i32, toughness: i32) -> CardObject {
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

fn with_trigger(mut permanent: CardObject, when: TriggerEvent, effect: TriggeredEffect) -> CardObject {
    let CardDefinition::Creature { triggers, .. } = &mut permanent.definition else {
        panic!("expected a creature");
    };
    triggers.push(TriggeredAbility { when, effect });
    permanent
}

fn player(id: u8) -> Player {
    Player {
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
    }
}

fn game() -> Game {
    Game {
        schema_version: 4,
        revision: 0,
        seed: 42,
        players: vec![player(1), player(2)],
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
    }
}

fn drain_stack(mut state: Game) -> Game {
    let mut guard = 0;
    while !state.stack.is_empty() {
        state = state.apply(state.priority, Command::PassPriority).unwrap().0;
        guard += 1;
        assert!(guard < 16, "the stack never emptied");
    }
    state
}

#[test]
fn upkeep_trigger_fires_on_own_upkeep_only() {
    let mut state = game();
    state.players[0].battlefield.push(with_trigger(
        combatant(20, 1, 1),
        TriggerEvent::Upkeep,
        TriggeredEffect::GainLife { amount: 1 },
    ));

    // Player 2's turn begins; player 1's "your upkeep" trigger must stay silent.
    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    assert_eq!(state.active, 2);
    assert!(state.stack.is_empty());
    assert_eq!(state.players[0].life, 20);

    // Player 1's next turn opens the upkeep window.
    let (state, _) = state.apply(2, Command::EndTurn).unwrap();
    assert_eq!(state.active, 1);
    assert_eq!(state.stack.len(), 1);
    assert!(matches!(
        &state.stack[0],
        StackEntry::Trigger(trigger) if trigger.controller == 1
    ));

    let state = drain_stack(state);
    assert_eq!(state.players[0].life, 21);
}

#[test]
fn each_upkeep_fires_for_every_player_on_any_turn() {
    let mut state = game();
    state.players[0].battlefield.push(with_trigger(
        combatant(20, 1, 1),
        TriggerEvent::EachUpkeep,
        TriggeredEffect::GainLife { amount: 1 },
    ));
    state.players[1].battlefield.push(with_trigger(
        combatant(21, 1, 1),
        TriggerEvent::EachUpkeep,
        TriggeredEffect::GainLife { amount: 2 },
    ));

    // Player 1 ends their turn; player 2's upkeep opens and both permanents trigger.
    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    assert_eq!(state.active, 2);
    assert_eq!(state.stack.len(), 2);
    assert!(state.stack.iter().all(|entry| matches!(
        entry,
        StackEntry::Trigger(trigger) if trigger.controller == 1 || trigger.controller == 2
    )));

    let state = drain_stack(state);
    assert_eq!(state.players[0].life, 21);
    assert_eq!(state.players[1].life, 22);
}

#[test]
fn upkeep_discard_with_controller_scope_discards_only_its_controller() {
    let mut state = game();
    state.players[0].hand.push(combatant(30, 1, 1));
    state.players[1].hand.push(combatant(31, 1, 1));
    state.players[0].battlefield.push(with_trigger(
        combatant(20, 1, 1),
        TriggerEvent::Upkeep,
        TriggeredEffect::Discard {
            count: 1,
            scope: DiscardScope::Controller,
        },
    ));

    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    let (state, _) = state.apply(2, Command::EndTurn).unwrap();
    assert_eq!(state.active, 1);
    assert_eq!(state.stack.len(), 1);

    let state = drain_stack(state);
    assert_eq!(state.players[0].pending_discards, 1);
    assert_eq!(state.players[1].pending_discards, 0);

    let (state, events) = state.apply(1, Command::Discard { card: 30 }).unwrap();
    assert_eq!(state.players[0].pending_discards, 0);
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 30));
    assert!(state.players[1].hand.iter().any(|object| object.id == 31));
    assert!(events.contains(&Event::Discarded { player: 1, object: 30 }));
}

#[test]
fn end_step_trigger_fires_once_per_turn() {
    let mut state = game();
    state.players[0].battlefield.push(with_trigger(
        combatant(20, 1, 1),
        TriggerEvent::EndStep,
        TriggeredEffect::GainLife { amount: 1 },
    ));

    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    assert_eq!(state.phase, Phase::EndStep);
    assert_eq!(state.active, 1);
    assert_eq!(state.turn, 1);
    assert_eq!(state.stack.len(), 1);

    let state = drain_stack(state);
    assert_eq!(state.players[0].life, 21);
    assert_eq!(state.phase, Phase::EndStep);
    assert_eq!(state.turn, 1);

    // The window closes when both players pass on the empty stack.
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.active, 2);
    assert_eq!(state.turn, 2);
    assert_eq!(state.phase, Phase::Main);
    assert_eq!(state.players[0].life, 21);
}

#[test]
fn each_end_step_fires_for_the_other_player_too() {
    let mut state = game();
    state.players[1].battlefield.push(with_trigger(
        combatant(21, 1, 1),
        TriggerEvent::EachEndStep,
        TriggeredEffect::GainLife { amount: 2 },
    ));

    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    assert_eq!(state.phase, Phase::EndStep);
    assert_eq!(state.stack.len(), 1);
    assert!(matches!(
        &state.stack[0],
        StackEntry::Trigger(trigger) if trigger.controller == 2
    ));

    let state = drain_stack(state);
    assert_eq!(state.players[1].life, 22);
}

#[test]
fn beginning_of_combat_trigger_gives_a_response_window_then_combat_continues() {
    let mut state = game();
    state.players[0].battlefield.push(with_trigger(
        combatant(20, 2, 2),
        TriggerEvent::BeginningOfCombat,
        TriggeredEffect::GainLife { amount: 1 },
    ));

    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    assert_eq!(state.phase, Phase::Blockers);
    assert_eq!(state.stack.len(), 1);
    assert_eq!(state.priority, 1);

    // Player 1 passes; player 2 may respond while the trigger is still on the stack.
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    assert_eq!(state.priority, 2);
    assert_eq!(state.stack.len(), 1);

    // Player 2 passes; the trigger resolves and the active player regains priority.
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.players[0].life, 21);
    assert!(state.stack.is_empty());
    assert_eq!(state.priority, 1);

    // Both pass on the empty stack and the defender is handed the combat.
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.priority, 2);

    let (state, _) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert_eq!(state.players[1].life, 18);
    assert_eq!(state.phase, Phase::Main);
}

#[test]
fn delayed_sacrifice_resolves_at_the_end_step() {
    let mut state = game();
    state.players[0].battlefield.push(with_trigger(
        combatant(20, 1, 1),
        TriggerEvent::Dies,
        TriggeredEffect::GainLife { amount: 3 },
    ));
    state.delayed.push(DelayedEffect::SacrificeAtEndStep { object: 20 });

    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    assert_eq!(state.phase, Phase::EndStep);
    assert!(state.delayed.is_empty());
    assert!(state.players[0].battlefield.iter().all(|object| object.id != 20));
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 20));
    // The sacrifice ran through the normal death path, so its dies trigger is on the stack.
    assert_eq!(state.stack.len(), 1);

    let state = drain_stack(state);
    assert_eq!(state.players[0].life, 23);
}

#[test]
fn delayed_return_to_hand_resolves_at_the_end_step() {
    let mut state = game();
    state.players[0].battlefield.push(combatant(20, 2, 2));
    state.delayed.push(DelayedEffect::ReturnToHandAtEndStep { object: 20 });

    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    assert_eq!(state.phase, Phase::Main);
    assert_eq!(state.active, 2);
    assert!(state.delayed.is_empty());
    assert!(state.players[0].battlefield.is_empty());
    assert!(state.players[0].hand.iter().any(|object| object.id == 20));
}

#[test]
fn turn_flow_without_triggers_is_unchanged() {
    let mut state = game();
    state.players[0].battlefield.push(combatant(20, 1, 1));
    state.players[0].battlefield[0].tapped = true;
    state.players[0].land_played = true;
    state.players[0].mana.push(ManaColor::Green);

    let (state, events) = state.apply(1, Command::EndTurn).unwrap();
    assert_eq!(state.active, 2);
    assert_eq!(state.turn, 2);
    assert_eq!(state.phase, Phase::Main);
    assert_eq!(state.priority, 2);
    assert!(state.stack.is_empty());
    assert!(state.delayed.is_empty());
    assert!(!state.players[0].battlefield[0].tapped);
    assert!(!state.players[0].land_played);
    assert!(state.players[0].mana.is_empty());
    assert!(events.contains(&Event::TurnStarted { player: 2, turn: 2 }));
}

#[test]
fn illegal_commands_are_rejected_atomically() {
    let mut state = game();
    state.players[0].battlefield.push(with_trigger(
        combatant(20, 1, 1),
        TriggerEvent::EndStep,
        TriggeredEffect::GainLife { amount: 1 },
    ));

    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    assert_eq!(state.phase, Phase::EndStep);
    let before = state.clone();

    // The end step is already being resolved; the turn cannot end again.
    assert_eq!(state.apply(1, Command::EndTurn), Err(GameError::IllegalAction));
    // Combat cannot be declared from the end step.
    assert_eq!(
        state.apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![],
                target: 2,
            }
        ),
        Err(GameError::IllegalAction)
    );
    // The player without priority cannot act.
    assert_eq!(state.apply(2, Command::PassPriority), Err(GameError::NoPriority));
    assert_eq!(state, before);
}

#[test]
fn card_dsl_maps_turn_structure_triggers() {
    use app::game::cards::{Ability, CardDef, Effect, Kind, Trigger};

    let definition = CardDef {
        rules_id: "turn-structure-dsl",
        name: "Turn Structure Test",
        cost: "{1}",
        kind: Kind::Creature { power: 1, toughness: 1 },
        keywords: &[],
        abilities: &[
            Ability::Triggered {
                when: Trigger::AtUpkeep,
                effect: &[Effect::GainLife(1)],
            },
            Ability::Triggered {
                when: Trigger::AtBeginCombat,
                effect: &[Effect::GainLife(2)],
            },
            Ability::Triggered {
                when: Trigger::AtEndStep,
                effect: &[Effect::GainLife(3)],
            },
            Ability::Triggered {
                when: Trigger::EachUpkeep,
                effect: &[Effect::GainLife(4)],
            },
            Ability::Triggered {
                when: Trigger::EachEndStep,
                effect: &[Effect::GainLife(5)],
            },
        ],
    };
    let runtime = definition.runtime().expect("turn-structure triggers are runnable");
    let CardDefinition::Creature { triggers, .. } = runtime else {
        panic!("expected a creature");
    };
    assert_eq!(
        triggers.iter().map(|trigger| trigger.when).collect::<Vec<_>>(),
        vec![
            TriggerEvent::Upkeep,
            TriggerEvent::BeginningOfCombat,
            TriggerEvent::EndStep,
            TriggerEvent::EachUpkeep,
            TriggerEvent::EachEndStep,
        ]
    );
}
