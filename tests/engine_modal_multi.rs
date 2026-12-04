//! Modal spells whose modes resolve more than one effect in order.

use app::game::{
    CardDefinition, CardObject, Command, Cost, Game, GameError, Keywords, Phase, Player, SpellEffect, Target,
    TargetKind,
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

fn player(id: u8) -> Player {
    Player {
        id,
        life: 20,
        graveyard: vec![],
        exile: vec![],
        hand: vec![],
        library: vec![],
        battlefield: vec![],
        mana: vec![],
        land_played: false,
        pending_discards: 0,
    }
}

fn combatant(id: u64, power: i32, toughness: i32) -> CardObject {
    card(
        id,
        CardDefinition::Creature {
            oracle_id: format!("combatant-{id}"),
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

fn modal(cost: Cost, modes: Vec<Vec<SpellEffect>>) -> CardDefinition {
    CardDefinition::ModalSpell {
        oracle_id: "modal-multi".into(),
        cost,
        modes,
    }
}

fn game() -> Game {
    let mut players = vec![player(1), player(2)];
    players[0].hand.push(card(
        1,
        modal(
            Cost::generic(0),
            vec![
                vec![
                    SpellEffect::Pump {
                        power: 2,
                        toughness: 2,
                        target: TargetKind::Creature,
                    },
                    SpellEffect::GrantKeyword {
                        keyword: Keywords::FLYING,
                        target: TargetKind::Creature,
                    },
                ],
                vec![SpellEffect::Draw { cards: 1 }],
            ],
        ),
    ));
    Game {
        schema_version: 4,
        revision: 0,
        seed: 42,
        active: 1,
        priority: 1,
        consecutive_passes: 0,
        stack: vec![],
        next_object_id: 100,
        turn: 1,
        phase: Phase::Main,
        combat: Default::default(),
        pending_choices: Vec::new(),
        finished: false,
        delayed: Vec::new(),
        combat_started: false,
        players,
    }
}

fn resolve_all(mut state: Game) -> Game {
    let mut guard = 0;
    while !state.stack.is_empty()
        || state.players.iter().any(|player| player.pending_discards > 0)
        || !state.pending_choices.is_empty()
    {
        assert!(guard < 64, "the stack never resolved");
        guard += 1;
        let actions = state
            .legal_actions(state.priority)
            .expect("the priority player must have actions");
        let command = actions
            .iter()
            .find(|command| matches!(command, Command::TargetTrigger { .. }))
            .cloned()
            .or_else(|| {
                actions
                    .iter()
                    .find(|command| matches!(command, Command::Discard { .. }))
                    .cloned()
            })
            .or_else(|| {
                actions
                    .iter()
                    .find(|command| matches!(command, Command::AnswerChoice { accept: true }))
                    .cloned()
            })
            .unwrap_or(Command::PassPriority);
        state = state.apply(state.priority, command).expect("stack step").0;
    }
    state
}

#[test]
fn multi_effect_mode_resolves_every_effect_in_order() {
    let mut start = game();
    start.players[1].battlefield.push(combatant(20, 2, 2));
    start.players[0].library.push(card(
        50,
        CardDefinition::Unsupported {
            oracle_id: "draw".into(),
        },
    ));
    start.next_object_id = 100;

    let action = start
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::CastModal {
                    card: 1,
                    mode: 0,
                    target: Some(Target::Permanent(20))
                }
            )
        })
        .expect("the multi-effect mode must be castable");
    let (state, _) = start.apply(1, action).unwrap();
    let state = resolve_all(state);
    let object = state.players[1]
        .battlefield
        .iter()
        .find(|object| object.id == 20)
        .expect("the target survived");
    assert_eq!((object.pump_power, object.pump_toughness), (2, 2));
    assert!(object.granted.contains(Keywords::FLYING));
}

#[test]
fn illegal_target_leaves_state_unchanged() {
    let mut start = game();
    start.players[0].battlefield.push(combatant(20, 2, 2));
    start.players[1].battlefield.push(combatant(21, 2, 2));

    // Permanent 999 does not exist, so this command is not among the legal actions and
    // `apply` must reject it before cloning any state.
    let result = start.apply(
        1,
        Command::CastModal {
            card: 1,
            mode: 0,
            target: Some(Target::Permanent(999)),
        },
    );
    assert_eq!(result, Err(GameError::IllegalAction));
    // The rejection happens before any mutation: the spell stays in hand with its mana
    // untouched and nothing reaches the stack.
    assert_eq!(start.players[0].hand.len(), 1);
    assert!(start.stack.is_empty());
    assert_eq!(start.players[0].mana, Vec::new());
}

#[test]
fn single_effect_mode_still_works() {
    let mut start = game();
    start.players[0].library.push(card(
        50,
        CardDefinition::Unsupported {
            oracle_id: "draw".into(),
        },
    ));

    let action = start
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::CastModal {
                    card: 1,
                    mode: 1,
                    target: None
                }
            )
        })
        .expect("the single-effect mode must be castable");
    let (state, _) = start.apply(1, action).unwrap();
    let state = resolve_all(state);
    assert_eq!(state.players[0].hand.len(), 1);
    assert!(
        state.players[0]
            .graveyard
            .iter()
            .any(|object| matches!(object.definition, CardDefinition::ModalSpell { .. }))
    );
}
