//! Cycling and basic landcycling: hand-only activated abilities, their stack behaviour,
//! discard watchers, and the bot's deterministic spare-land policy.

use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, CyclingKind, Event, Game, GameError, Keywords, ManaColor, Phase,
    Player, SpellEffect, StackEntry, TargetKind, TriggerEvent, TriggeredAbility, TriggeredEffect, choose_bot_action,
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

fn basic_forest(id: u64) -> CardObject {
    card(
        id,
        CardDefinition::BasicLand {
            oracle_id: format!("forest-{id}"),
            name: "Forest".to_owned(),
            mana: ManaColor::Green,
        },
    )
}

fn creature(id: String, cost: Cost) -> CardDefinition {
    CardDefinition::Creature {
        oracle_id: id,
        cost,
        power: 2,
        toughness: 2,
        keywords: Keywords::default(),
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

fn cycling_creature(cost: Cost, kind: CyclingKind) -> CardDefinition {
    CardDefinition::Cycling {
        inner: Box::new(creature("cycler".to_owned(), Cost::generic(1))),
        cost,
        kind,
    }
}

fn cycling_land(cost: Cost, kind: CyclingKind) -> CardDefinition {
    CardDefinition::Cycling {
        inner: Box::new(CardDefinition::BasicLand {
            oracle_id: "cycling-land".to_owned(),
            name: "Forest".to_owned(),
            mana: ManaColor::Green,
        }),
        cost,
        kind,
    }
}

fn permanent_with(triggers: Vec<TriggeredAbility>) -> CardDefinition {
    CardDefinition::Creature {
        oracle_id: "watcher".to_owned(),
        cost: Cost::generic(0),
        power: 1,
        toughness: 1,
        keywords: Keywords::default(),
        triggers,
        activated: vec![],
        static_anthem: None,
        static_keywords: Keywords::default(),
        static_include_self: false,
        enters_with_counters: 0,
        dynamic_power: None,
        dynamic_toughness: None,
    }
}

fn watcher(when: TriggerEvent, amount: u16) -> TriggeredAbility {
    TriggeredAbility {
        when,
        effect: TriggeredEffect::GainLife { amount },
    }
}

fn game() -> Game {
    let player = |id| Player {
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

/// Passes priority until the stack is empty and no forced choice remains.
fn drain_stack(mut state: Game) -> Game {
    for _ in 0..32 {
        if state.stack.is_empty()
            && state.players.iter().all(|player| player.pending_discards == 0)
            && state.pending_choices.is_empty()
        {
            return state;
        }
        let player = state.priority;
        state = state
            .apply(player, Command::PassPriority)
            .expect("a priority pass must be legal")
            .0;
    }
    panic!("the stack never emptied");
}

#[test]
fn cycling_draws_a_card_and_puts_the_card_into_the_graveyard() {
    let mut state = game();
    state.players[0].mana = vec![ManaColor::Green];
    state.players[0].hand.push(card(
        1,
        cycling_creature(Cost::parse("{G}").unwrap(), CyclingKind::Draw),
    ));
    state.players[0].library.push(basic_forest(50));

    let actions = state.legal_actions(1).unwrap();
    assert!(actions.contains(&Command::Cycle { card: 1 }));

    let (state, events) = state.apply(1, Command::Cycle { card: 1 }).unwrap();
    assert!(state.players[0].mana.is_empty(), "the cycling cost was not paid");
    assert!(state.players[0].hand.is_empty(), "the card was not discarded");
    assert!(
        state.players[0].graveyard.iter().any(|object| object.id == 1),
        "the cycled card must move to the graveyard"
    );
    assert!(events.contains(&Event::Discarded { player: 1, object: 1 }));
    assert!(events.contains(&Event::Cycled { player: 1, object: 1 }));
    assert_eq!(state.stack.len(), 1, "cycling goes on the stack");

    let state = drain_stack(state);
    assert!(state.players[0].hand.iter().any(|object| object.id == 50));
    assert!(state.players[0].library.is_empty());
}

#[test]
fn cycling_without_mana_is_rejected_and_leaves_state_untouched() {
    let mut state = game();
    state.players[0].hand.push(card(
        1,
        cycling_creature(Cost::parse("{G}").unwrap(), CyclingKind::Draw),
    ));
    state.players[0].library.push(basic_forest(50));

    assert!(!state.legal_actions(1).unwrap().contains(&Command::Cycle { card: 1 }));
    let error = state.apply(1, Command::Cycle { card: 1 }).unwrap_err();
    assert_eq!(error, GameError::IllegalAction);
    assert!(state.players[0].hand.iter().any(|object| object.id == 1));
    assert!(state.players[0].graveyard.is_empty());
}

#[test]
fn cycling_is_available_only_while_the_card_is_in_hand() {
    let mut state = game();
    state.players[0].mana = vec![ManaColor::Green];
    state.players[0].graveyard.push(card(
        1,
        cycling_creature(Cost::parse("{G}").unwrap(), CyclingKind::Draw),
    ));

    assert!(!state.legal_actions(1).unwrap().contains(&Command::Cycle { card: 1 }));
    assert_eq!(
        state.apply(1, Command::Cycle { card: 1 }).unwrap_err(),
        GameError::IllegalAction
    );
}

#[test]
fn cycling_is_instant_speed() {
    let mut state = game();
    state.active = 1;
    state.priority = 2;
    state.players[1].mana = vec![ManaColor::Green];
    state.players[1].hand.push(card(
        1,
        cycling_creature(Cost::parse("{G}").unwrap(), CyclingKind::Draw),
    ));
    state.players[1].library.push(basic_forest(50));

    let actions = state.legal_actions(2).unwrap();
    assert!(actions.contains(&Command::Cycle { card: 1 }));

    let (state, _) = state.apply(2, Command::Cycle { card: 1 }).unwrap();
    assert_eq!(state.priority, 2);
    assert!(!state.stack.is_empty());
}

#[test]
fn cycling_fires_cycle_and_discard_watchers() {
    let mut state = game();
    state.players[0].mana = vec![ManaColor::Green];
    state.players[0].hand.push(card(
        1,
        cycling_creature(Cost::parse("{G}").unwrap(), CyclingKind::Draw),
    ));
    state.players[0].library.push(basic_forest(50));
    state.players[0].battlefield.push(card(
        2,
        permanent_with(vec![
            watcher(TriggerEvent::YouCycle, 2),
            watcher(TriggerEvent::YouDiscard, 1),
        ]),
    ));

    let (state, _) = state.apply(1, Command::Cycle { card: 1 }).unwrap();
    assert_eq!(state.stack.len(), 3, "the ability plus both watchers use the stack");

    let state = drain_stack(state);
    assert_eq!(state.players[0].life, 23);
}

#[test]
fn ordinary_discards_also_fire_you_discard_watchers() {
    let mut state = game();
    state.players[0].pending_discards = 1;
    state.players[0].hand.push(basic_forest(1));
    state.players[0]
        .battlefield
        .push(card(2, permanent_with(vec![watcher(TriggerEvent::YouDiscard, 1)])));

    let (state, events) = state.apply(1, Command::Discard { card: 1 }).unwrap();
    assert!(events.contains(&Event::Discarded { player: 1, object: 1 }));
    assert_eq!(state.stack.len(), 1);
    let state = drain_stack(state);
    assert_eq!(state.players[0].life, 21);
}

#[test]
fn landcycling_searches_a_basic_land_instead_of_drawing() {
    let mut state = game();
    state.players[0].mana = vec![ManaColor::Green];
    state.players[0].hand.push(card(
        1,
        cycling_creature(Cost::parse("{G}").unwrap(), CyclingKind::SearchBasicLand),
    ));
    state.players[0].library.push(basic_forest(50));
    state.players[0].library.push(basic_forest(51));

    let (state, _) = state.apply(1, Command::Cycle { card: 1 }).unwrap();
    let state = drain_stack(state);

    assert!(
        state.players[0].hand.iter().any(|object| object.id == 50),
        "landcycling must put a basic land into hand"
    );
    assert_eq!(state.players[0].library.len(), 1);
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 1));
}

#[test]
fn a_cycling_card_is_still_castable_normally() {
    let mut state = game();
    state.players[0].mana = vec![ManaColor::Green];
    state.players[0].hand.push(card(
        1,
        cycling_creature(Cost::parse("{G}").unwrap(), CyclingKind::Draw),
    ));

    let actions = state.legal_actions(1).unwrap();
    assert!(actions.contains(&Command::CastSpell {
        card: 1,
        target: None,
        x: None
    }));
    assert!(actions.contains(&Command::Cycle { card: 1 }));

    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: None,
                x: None,
            },
        )
        .unwrap();
    match state.stack.first() {
        Some(StackEntry::Spell(spell)) => assert!(
            matches!(spell.card.definition, CardDefinition::Creature { .. }),
            "the card on the stack must be its normal definition"
        ),
        _ => panic!("the creature spell should be on the stack"),
    }

    let state = drain_stack(state);
    assert!(
        state.players[0]
            .battlefield
            .iter()
            .any(|object| matches!(object.definition, CardDefinition::Creature { .. })),
        "the cycling card must enter the battlefield as a creature"
    );
}

#[test]
fn the_bot_cycles_an_excess_land_deterministically() {
    let mut state = game();
    for id in 10..15 {
        state.players[0].battlefield.push(basic_forest(id));
    }
    state.players[0].land_played = true;
    state.players[0].mana = vec![ManaColor::Green];
    state.players[0]
        .hand
        .push(card(20, cycling_land(Cost::parse("{G}").unwrap(), CyclingKind::Draw)));
    state.players[0].library.push(basic_forest(50));

    let view = state.view_for(1).unwrap();
    let actions = state.legal_actions(1).unwrap();
    let choice = choose_bot_action(&view, &actions).unwrap();
    assert_eq!(choice, Command::Cycle { card: 20 });
}

fn cycling_spell(inner_cost: Cost) -> CardDefinition {
    CardDefinition::Cycling {
        inner: Box::new(CardDefinition::Spell {
            oracle_id: "cycling-spell".to_owned(),
            cost: inner_cost,
            effect: SpellEffect::Destroy {
                target: TargetKind::Land,
            },
        }),
        cost: Cost::parse("{2}").unwrap(),
        kind: CyclingKind::Draw,
    }
}

#[test]
fn a_cycling_spell_can_be_cast_at_the_target_of_its_base_definition() {
    let mut state = game();
    state.players[0].mana = vec![
        ManaColor::Colorless,
        ManaColor::Colorless,
        ManaColor::Colorless,
        ManaColor::Red,
    ];
    state.players[0]
        .hand
        .push(card(1, cycling_spell(Cost::parse("{3}{R}").unwrap())));
    state.players[1].battlefield.push(basic_forest(40));

    let cast = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::CastSpell { card: 1, .. }))
        .expect("the cycling spell must offer a target from its base definition");

    let (state, _) = state.apply(1, cast).unwrap();
    match state.stack.first() {
        Some(StackEntry::Spell(spell)) => assert!(
            matches!(spell.card.definition, CardDefinition::Spell { .. }),
            "the stack must hold the base spell, not the cycling wrapper"
        ),
        _ => panic!("the spell should be on the stack"),
    }
}
