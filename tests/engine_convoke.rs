use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Game, GameError, Keywords, ManaColor, Phase, Player, SpellEffect,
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

fn creature(id: u64, cost: Cost, entered_turn: u32) -> CardObject {
    let mut object = card(
        id,
        CardDefinition::Creature {
            oracle_id: format!("creature-{id}"),
            cost,
            power: 1,
            toughness: 1,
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
    );
    object.entered_turn = entered_turn;
    object
}

fn spell(cost: Cost) -> CardDefinition {
    CardDefinition::Spell {
        oracle_id: "convoke-spell".into(),
        cost,
        effect: SpellEffect::GainLife { amount: 1 },
    }
}

fn convoke(mut cost: Cost) -> Cost {
    cost.convoke = true;
    cost
}

fn player(id: u8, hand: Vec<CardObject>, mana: Vec<ManaColor>, battlefield: Vec<CardObject>) -> Player {
    Player {
        id,
        life: 20,
        hand,
        library: vec![],
        battlefield,
        graveyard: vec![],
        exile: vec![],
        mana,
        land_played: false,
        pending_discards: 0,
    }
}

fn game(hand: Vec<CardObject>, battlefield: Vec<CardObject>) -> Game {
    Game {
        schema_version: 4,
        revision: 0,
        seed: 7,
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
        players: vec![player(1, hand, vec![], battlefield), player(2, vec![], vec![], vec![])],
    }
}

fn convoke_action(state: &Game) -> Command {
    state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|action| matches!(action, Command::CastConvoke { .. }))
        .expect("a convoke cast should be legal")
}

#[test]
fn convoke_is_castable_by_tapping_creatures() {
    let state = game(
        vec![card(1, spell(convoke(Cost::generic(2))))],
        vec![creature(10, Cost::generic(0), 0), creature(11, Cost::generic(0), 0)],
    );
    let action = convoke_action(&state);
    let Command::CastConvoke { creatures, .. } = action.clone() else {
        unreachable!();
    };
    assert_eq!(creatures.len(), 2);

    let (state, _) = state.apply(1, action).unwrap();
    assert!(state.players[0].hand.is_empty());
    assert_eq!(state.stack.len(), 1);
    assert!(state.players[0].battlefield.iter().all(|object| object.tapped));
    assert!(state.players[0].mana.is_empty());
}

#[test]
fn a_colored_pip_is_paid_only_by_a_creature_of_that_color() {
    // {G} can be paid by the green creature, never the red one.
    let state = game(
        vec![card(1, spell(convoke(Cost::parse("{G}").unwrap())))],
        vec![
            creature(10, Cost::parse("{R}").unwrap(), 0),
            creature(11, Cost::parse("{G}").unwrap(), 0),
        ],
    );
    let Command::CastConvoke { creatures, .. } = convoke_action(&state) else {
        unreachable!();
    };
    assert_eq!(creatures, vec![11]);

    let action = convoke_action(&state);
    let (state, _) = state.apply(1, action).unwrap();
    assert!(
        state.players[0]
            .battlefield
            .iter()
            .find(|object| object.id == 11)
            .unwrap()
            .tapped
    );
    assert!(
        !state.players[0]
            .battlefield
            .iter()
            .find(|object| object.id == 10)
            .unwrap()
            .tapped
    );

    // With only a red creature there is no legal convoke payment for a green pip.
    let state = game(
        vec![card(1, spell(convoke(Cost::parse("{G}").unwrap())))],
        vec![creature(10, Cost::parse("{R}").unwrap(), 0)],
    );
    assert!(
        !state
            .legal_actions(1)
            .unwrap()
            .iter()
            .any(|action| matches!(action, Command::CastConvoke { .. }))
    );
}

#[test]
fn an_illegal_convoke_tap_is_rejected_atomically() {
    let state = game(
        vec![card(1, spell(convoke(Cost::parse("{G}").unwrap())))],
        vec![
            creature(10, Cost::parse("{R}").unwrap(), 0),
            creature(11, Cost::parse("{G}").unwrap(), 0),
        ],
    );
    let illegal = Command::CastConvoke {
        card: 1,
        target: None,
        x: None,
        creatures: vec![10],
    };
    assert_eq!(state.apply(1, illegal), Err(GameError::IllegalAction));

    // Nothing changed: the rejected cast left every creature untapped and the card in hand.
    assert!(state.players[0].battlefield.iter().all(|object| !object.tapped));
    assert_eq!(state.players[0].hand.len(), 1);
    assert!(state.stack.is_empty());
}

#[test]
fn a_summoning_sick_creature_can_convoke() {
    // Convoke is not a {T} ability, so a creature that just entered (no haste) still helps.
    let state = game(
        vec![card(1, spell(convoke(Cost::generic(1))))],
        vec![creature(10, Cost::generic(0), 1)],
    );
    let action = convoke_action(&state);
    let (state, _) = state.apply(1, action).unwrap();
    assert!(state.players[0].battlefield[0].tapped);
    assert_eq!(state.stack.len(), 1);
}
