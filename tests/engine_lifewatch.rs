//! Life-change watchers and decking out.

use app::game::{
    ActivatedAbility, ActivatedEffect, CardDefinition, CardObject, Combat, Command, Cost, Event, Game, GameError,
    Keywords, MillScope, Phase, Player, SpellEffect, Target, TargetKind, TriggerEvent, TriggeredAbility,
    TriggeredEffect,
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

fn creature(id: u64, oracle_id: &str, triggers: Vec<TriggeredAbility>, activated: Vec<ActivatedAbility>) -> CardObject {
    card(
        id,
        CardDefinition::Creature {
            oracle_id: oracle_id.to_owned(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers,
            activated,
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    )
}

/// A creature whose only trigger puts one +1/+1 counter on itself, so a test can count
/// how many times the watcher fired without creating further life-change events.
fn watcher(id: u64, when: TriggerEvent) -> CardObject {
    creature(
        id,
        &format!("watcher-{id}"),
        vec![TriggeredAbility {
            when,
            effect: TriggeredEffect::AddCounterSelf { count: 1 },
        }],
        vec![],
    )
}

fn spell(id: u64, effect: SpellEffect) -> CardObject {
    card(
        id,
        CardDefinition::Spell {
            oracle_id: format!("spell-{id}"),
            cost: Cost::generic(0),
            effect,
        },
    )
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

fn game() -> Game {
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
        combat: Combat::default(),
        pending_choices: Vec::new(),
        finished: false,
        delayed: Vec::new(),
        combat_started: false,
        players: vec![player(1), player(2)],
    }
}

fn counters_of(state: &Game, player: u8, object: u64) -> u8 {
    state
        .players
        .iter()
        .find(|seat| seat.id == player)
        .and_then(|seat| seat.battlefield.iter().find(|object_state| object_state.id == object))
        .expect("the watcher is on the battlefield")
        .plus_one
}

/// Passes priority until the stack and forced choices are empty.
fn resolve_all(mut state: Game) -> Game {
    let mut guard = 0;
    while !state.stack.is_empty()
        || state.players.iter().any(|player| player.pending_discards > 0)
        || !state.pending_choices.is_empty()
    {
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
        guard += 1;
        assert!(guard < 64, "the stack never emptied");
    }
    state
}

fn cast(start: Game, controller: u8, target: Option<Target>) -> (Game, Vec<Event>) {
    start
        .apply(
            controller,
            Command::CastSpell {
                card: 1,
                target,
                x: None,
            },
        )
        .expect("the spell can be cast")
}

// ---------------------------------------------------------------------------
// Watchers fire once per life-change event, on the right controller.
// ---------------------------------------------------------------------------

#[test]
fn you_gain_life_fires_once_for_a_multi_point_gain() {
    let mut start = game();
    start.players[0]
        .battlefield
        .push(watcher(20, TriggerEvent::YouGainLife));
    start.players[1]
        .battlefield
        .push(watcher(21, TriggerEvent::OpponentGainsLife));
    start.players[0]
        .hand
        .push(spell(1, SpellEffect::GainLife { amount: 3 }));

    let (state, _) = cast(start, 1, None);
    let state = resolve_all(state);

    assert_eq!(state.players[0].life, 23);
    assert_eq!(
        counters_of(&state, 1, 20),
        1,
        "the gainer's watcher fires once, not per point"
    );
    assert_eq!(counters_of(&state, 2, 21), 1, "the opponent's watcher fires once");
}

#[test]
fn you_lose_life_and_opponent_loses_life_go_to_the_right_controller() {
    let mut start = game();
    start.players[0]
        .battlefield
        .push(watcher(20, TriggerEvent::YouLoseLife));
    start.players[0]
        .battlefield
        .push(watcher(21, TriggerEvent::OpponentLosesLife));
    start.players[1]
        .battlefield
        .push(watcher(22, TriggerEvent::YouLoseLife));
    start.players[1]
        .battlefield
        .push(watcher(23, TriggerEvent::OpponentLosesLife));
    start.players[0].hand.push(spell(
        1,
        SpellEffect::Damage {
            amount: 2,
            target: TargetKind::Player,
        },
    ));

    let (state, _) = cast(start, 1, Some(Target::Player(2)));
    let state = resolve_all(state);

    assert_eq!(state.players[1].life, 18);
    assert_eq!(counters_of(&state, 2, 22), 1, "the losing player's own watcher fires");
    assert_eq!(counters_of(&state, 1, 21), 1, "the opponent's watcher fires");
    assert_eq!(counters_of(&state, 1, 20), 0, "the winner did not lose life");
    assert_eq!(counters_of(&state, 2, 23), 0, "the loser is not their own opponent");
}

#[test]
fn opponent_gains_life_fires_on_the_other_controller_only() {
    let mut start = game();
    start.players[0]
        .battlefield
        .push(watcher(20, TriggerEvent::OpponentGainsLife));
    start.players[0]
        .battlefield
        .push(watcher(21, TriggerEvent::YouGainLife));
    start.players[1]
        .battlefield
        .push(watcher(22, TriggerEvent::OpponentGainsLife));
    start.players[1]
        .battlefield
        .push(watcher(23, TriggerEvent::YouGainLife));
    start.players[0]
        .hand
        .push(spell(1, SpellEffect::GainLife { amount: 2 }));

    let (state, _) = cast(start, 1, None);
    let state = resolve_all(state);

    assert_eq!(state.players[0].life, 22);
    assert_eq!(counters_of(&state, 1, 21), 1, "the gainer's own watcher fires");
    assert_eq!(counters_of(&state, 2, 22), 1, "the opponent's watcher fires");
    assert_eq!(counters_of(&state, 1, 20), 0, "no opponent gained life for player 1");
    assert_eq!(counters_of(&state, 2, 23), 0, "player 2 did not gain life");
}

#[test]
fn each_opponent_losing_life_queues_one_event_per_opponent() {
    let mut start = game();
    start.players.push(player(3));
    start.players[0]
        .battlefield
        .push(watcher(20, TriggerEvent::OpponentLosesLife));
    start.players[1]
        .battlefield
        .push(watcher(21, TriggerEvent::YouLoseLife));
    start.players[2]
        .battlefield
        .push(watcher(22, TriggerEvent::YouLoseLife));
    start.players[0]
        .hand
        .push(spell(1, SpellEffect::DamageEachOpponent { amount: 2 }));

    let (state, _) = cast(start, 1, None);
    let state = resolve_all(state);

    assert_eq!(state.players[1].life, 18);
    assert_eq!(state.players[2].life, 18);
    assert_eq!(
        counters_of(&state, 1, 20),
        2,
        "one watcher event for each opponent's loss, not one per point"
    );
    assert_eq!(counters_of(&state, 2, 21), 1);
    assert_eq!(counters_of(&state, 3, 22), 1);
}

#[test]
fn activated_life_loss_fires_the_loser_watcher() {
    let mut start = game();
    start.players[0]
        .battlefield
        .push(watcher(20, TriggerEvent::YouLoseLife));
    start.players[0].battlefield.push(creature(
        30,
        "pain-land",
        vec![],
        vec![ActivatedAbility {
            tap: false,
            sacrifice: false,
            discard: false,
            sacrifice_other: false,
            mana: None,
            effects: vec![ActivatedEffect::LoseLife { amount: 1 }],
        }],
    ));

    let (state, _) = start
        .apply(
            1,
            Command::Activate {
                permanent: 30,
                ability: 0,
                mana: None,
                target: None,
                discard: None,
                sacrifice: None,
                x: None,
            },
        )
        .unwrap();
    let state = resolve_all(state);

    assert_eq!(state.players[0].life, 19);
    assert_eq!(counters_of(&state, 1, 20), 1);
}

// ---------------------------------------------------------------------------
// Decking out.
// ---------------------------------------------------------------------------

#[test]
fn drawing_from_an_empty_library_ends_the_game() {
    let mut start = game();
    start.players[0].hand.push(spell(1, SpellEffect::Draw { cards: 1 }));

    let (state, _) = cast(start, 1, None);
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();

    assert!(state.finished);
    assert_eq!(state.legal_actions(1).unwrap(), Vec::new());
    assert_eq!(state.apply(1, Command::PassPriority), Err(GameError::IllegalAction));
}

#[test]
fn multi_card_draw_from_a_short_library_draws_then_loses() {
    let mut start = game();
    let last_card = creature(40, "last-card", vec![], vec![]);
    start.players[0].library.push(last_card);
    start.players[0].hand.push(spell(1, SpellEffect::Draw { cards: 3 }));

    let (state, _) = cast(start, 1, None);
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, events) = state.apply(2, Command::PassPriority).unwrap();

    assert!(
        events.contains(&Event::CardsDrawn { player: 1, count: 1 }),
        "the available card is still drawn"
    );
    assert!(state.players[0].library.is_empty());
    assert_eq!(state.players[0].hand.len(), 1);
    assert_eq!(state.players[0].hand[0].id, 40);
    assert!(state.finished);
}

#[test]
fn drawing_exactly_the_available_cards_does_not_lose() {
    let mut start = game();
    start.players[0].library.push(creature(40, "last-card", vec![], vec![]));
    start.players[0].hand.push(spell(1, SpellEffect::Draw { cards: 1 }));

    let (state, _) = cast(start, 1, None);
    let state = resolve_all(state);

    assert!(!state.finished);
    assert_eq!(state.players[0].hand.len(), 1);
    assert_eq!(state.players[0].hand[0].id, 40);
}

#[test]
fn milling_an_empty_library_does_not_lose() {
    let mut start = game();
    start.players[0].hand.push(spell(
        1,
        SpellEffect::Mill {
            count: 3,
            scope: MillScope::Controller,
        },
    ));

    let (state, _) = cast(start, 1, None);
    let state = resolve_all(state);

    assert!(!state.finished);
    assert!(state.players[0].library.is_empty());
    assert_eq!(
        state.players[0].graveyard.len(),
        1,
        "only the resolved mill spell is in the graveyard"
    );
}
