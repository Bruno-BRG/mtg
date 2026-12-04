//! Planeswalkers: loyalty on entry, loyalty ability costs, the once-per-turn limit,
//! state-based death at zero loyalty, and "any target" damage removing loyalty.

use app::game::{
    ActivatedEffect, CardDefinition, CardObject, Combat, Command, Cost, Event, Game, GameError, Keywords,
    LoyaltyAbility, ManaColor, Phase, Player, SpellEffect, StackEntry, StackSpell, Target, TargetKind,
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

fn basic_land(id: u64) -> CardObject {
    card(
        id,
        CardDefinition::BasicLand {
            oracle_id: format!("land-{id}"),
            name: "Island".into(),
            mana: ManaColor::Blue,
        },
    )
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
        next_object_id: 10,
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
                graveyard: vec![],
                exile: vec![],
                hand: vec![],
                library: vec![],
                battlefield: vec![],
                mana: vec![],
                land_played: false,
                pending_discards: 0,
            },
            Player {
                id: 2,
                life: 20,
                graveyard: vec![],
                exile: vec![],
                hand: vec![],
                library: vec![],
                battlefield: vec![],
                mana: vec![],
                land_played: false,
                pending_discards: 0,
            },
        ],
    }
}

fn ability(cost: i8, effects: Vec<ActivatedEffect>, target: Option<TargetKind>) -> LoyaltyAbility {
    LoyaltyAbility { cost, effects, target }
}

fn planeswalker(cost: Cost, loyalty: u8, abilities: Vec<LoyaltyAbility>) -> CardDefinition {
    CardDefinition::Planeswalker {
        oracle_id: "test-walker".into(),
        cost,
        loyalty,
        abilities,
    }
}

/// Puts a planeswalker with the given starting loyalty straight onto player 1's battlefield.
fn with_walker(definition: CardDefinition, loyalty: u8) -> Game {
    let mut state = game();
    let mut object = card(5, definition);
    object.plus_one = loyalty;
    state.players[0].battlefield.push(object);
    state.next_object_id = 100;
    state
}

fn loyalty_of(state: &Game, id: u64) -> u8 {
    state
        .players
        .iter()
        .flat_map(|player| player.battlefield.iter())
        .find(|object| object.id == id)
        .expect("the planeswalker is on the battlefield")
        .plus_one
}

fn resolve_all(mut state: Game) -> Game {
    for _ in 0..64 {
        if state.stack.is_empty() {
            break;
        }
        let player = state.priority;
        state = state.apply(player, Command::PassPriority).unwrap().0;
    }
    assert!(state.stack.is_empty(), "the stack did not resolve");
    state
}

#[test]
fn planeswalker_enters_with_starting_loyalty() {
    let mut state = game();
    let definition = planeswalker(
        Cost::generic(2),
        4,
        vec![ability(1, vec![ActivatedEffect::GainLife { amount: 1 }], None)],
    );
    state.players[0].hand.push(card(1, definition));
    state.players[0].mana = vec![ManaColor::Colorless; 2];

    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::CastSpell {
                    card: 1,
                    target: None,
                    ..
                }
            )
        })
        .expect("the planeswalker must be castable");
    let (state, _) = state.apply(1, action).unwrap();
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, events) = state.apply(2, Command::PassPriority).unwrap();

    assert!(events.contains(&Event::PlaneswalkerEntered { player: 1, object: 11 }));
    assert_eq!(loyalty_of(&state, 11), 4);
    assert!(state.stack.is_empty());
}

#[test]
fn plus_and_minus_loyalty_abilities_apply_their_effects() {
    let mut state = with_walker(
        planeswalker(
            Cost::generic(0),
            3,
            vec![
                ability(1, vec![ActivatedEffect::GainLife { amount: 2 }], None),
                ability(-2, vec![ActivatedEffect::Draw { cards: 1 }], None),
            ],
        ),
        3,
    );
    state.players[0].library.push(basic_land(20));

    let plus = Command::ActivateLoyalty {
        object: 5,
        ability_index: 0,
        target: None,
    };
    assert!(state.legal_actions(1).unwrap().contains(&plus));
    let (state, events) = state.apply(1, plus).unwrap();
    assert_eq!(loyalty_of(&state, 5), 4);
    assert!(events.contains(&Event::LoyaltyChanged { object: 5, loyalty: 4 }));
    assert_eq!(state.players[0].life, 20, "the ability still waits on the stack");
    let mut state = resolve_all(state);
    assert_eq!(state.players[0].life, 22);

    // A later turn: clear the used marker and take the negative ability.
    state.players[0]
        .battlefield
        .iter_mut()
        .find(|object| object.id == 5)
        .unwrap()
        .tapped = false;
    let minus = Command::ActivateLoyalty {
        object: 5,
        ability_index: 1,
        target: None,
    };
    assert!(state.legal_actions(1).unwrap().contains(&minus));
    let (state, _) = state.apply(1, minus).unwrap();
    assert_eq!(loyalty_of(&state, 5), 2);
    assert_eq!(state.players[0].hand.len(), 0);
    let state = resolve_all(state);
    assert_eq!(state.players[0].hand.len(), 1);
}

#[test]
fn only_one_loyalty_ability_per_turn() {
    let state = with_walker(
        planeswalker(
            Cost::generic(0),
            3,
            vec![ability(0, vec![ActivatedEffect::GainLife { amount: 1 }], None)],
        ),
        3,
    );
    let command = Command::ActivateLoyalty {
        object: 5,
        ability_index: 0,
        target: None,
    };
    let (state, _) = state.apply(1, command.clone()).unwrap();
    let state = resolve_all(state);

    assert!(
        !state
            .legal_actions(1)
            .unwrap()
            .iter()
            .any(|action| matches!(action, Command::ActivateLoyalty { object, .. } if *object == 5)),
        "the planeswalker already used its loyalty ability this turn"
    );
    assert_eq!(state.apply(1, command.clone()), Err(GameError::IllegalAction));

    // Wrap around the table: the next turn clears the one-per-turn marker.
    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    let (state, _) = state.apply(2, Command::EndTurn).unwrap();
    assert!(state.legal_actions(1).unwrap().contains(&command));
}

#[test]
fn insufficient_loyalty_is_rejected_atomically() {
    let state = with_walker(
        planeswalker(
            Cost::generic(0),
            2,
            vec![ability(-3, vec![ActivatedEffect::GainLife { amount: 5 }], None)],
        ),
        2,
    );
    let command = Command::ActivateLoyalty {
        object: 5,
        ability_index: 0,
        target: None,
    };
    assert!(!state.legal_actions(1).unwrap().contains(&command));
    assert_eq!(state.apply(1, command), Err(GameError::IllegalAction));
    assert_eq!(loyalty_of(&state, 5), 2);
    assert!(state.stack.is_empty());
}

#[test]
fn zero_loyalty_sends_the_planeswalker_to_the_graveyard() {
    let mut state = with_walker(
        planeswalker(
            Cost::generic(0),
            1,
            vec![ability(-1, vec![ActivatedEffect::Draw { cards: 1 }], None)],
        ),
        1,
    );
    state.players[0].library.push(basic_land(20));

    let (state, events) = state
        .apply(
            1,
            Command::ActivateLoyalty {
                object: 5,
                ability_index: 0,
                target: None,
            },
        )
        .unwrap();
    assert!(events.contains(&Event::LoyaltyChanged { object: 5, loyalty: 0 }));
    assert_eq!(loyalty_of(&state, 5), 0);

    // The ability resolves first, then the state-based action moves it off the battlefield.
    let state = resolve_all(state);
    assert!(state.players[0].battlefield.iter().all(|object| object.id != 5));
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 5));
    assert_eq!(state.players[0].hand.len(), 1, "the ability still resolved");
}

#[test]
fn damage_removes_loyalty_from_any_target() {
    let mut state = with_walker(
        planeswalker(
            Cost::generic(0),
            4,
            vec![ability(1, vec![ActivatedEffect::GainLife { amount: 1 }], None)],
        ),
        4,
    );
    state.players[0].hand.push(card(
        30,
        CardDefinition::Spell {
            oracle_id: "test-bolt".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Damage {
                amount: 3,
                target: TargetKind::Any,
            },
        },
    ));
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::CastSpell {
                    card: 30,
                    target: Some(Target::Permanent(5)),
                    ..
                }
            )
        })
        .expect("the damage spell must be able to target the planeswalker");
    let (state, _) = state.apply(1, action).unwrap();
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, events2) = state.apply(2, Command::PassPriority).unwrap();
    assert!(events2.contains(&Event::LoyaltyChanged { object: 5, loyalty: 1 }));
    let state = resolve_all(state);
    assert_eq!(loyalty_of(&state, 5), 1);
}

#[test]
fn lethal_damage_destroys_a_planeswalker() {
    let mut state = with_walker(
        planeswalker(
            Cost::generic(0),
            2,
            vec![ability(1, vec![ActivatedEffect::GainLife { amount: 1 }], None)],
        ),
        2,
    );
    state.players[0].hand.push(card(
        30,
        CardDefinition::Spell {
            oracle_id: "test-bolt".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Damage {
                amount: 3,
                target: TargetKind::Any,
            },
        },
    ));
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::CastSpell {
                    card: 30,
                    target: Some(Target::Permanent(5)),
                    ..
                }
            )
        })
        .unwrap();
    let (state, _) = state.apply(1, action).unwrap();
    let state = resolve_all(state);
    assert!(state.players[0].battlefield.iter().all(|object| object.id != 5));
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 5));
}

#[test]
fn loyalty_abilities_are_sorcery_speed_only() {
    let mut state = with_walker(
        planeswalker(
            Cost::generic(0),
            3,
            vec![ability(0, vec![ActivatedEffect::GainLife { amount: 1 }], None)],
        ),
        3,
    );
    let command = Command::ActivateLoyalty {
        object: 5,
        ability_index: 0,
        target: None,
    };

    // Not the active player.
    state.active = 2;
    state.priority = 1;
    assert!(
        !state
            .legal_actions(1)
            .unwrap()
            .iter()
            .any(|action| matches!(action, Command::ActivateLoyalty { .. }))
    );
    assert_eq!(state.apply(1, command.clone()), Err(GameError::IllegalAction));

    // The stack is not empty.
    let mut state = with_walker(
        planeswalker(
            Cost::generic(0),
            3,
            vec![ability(0, vec![ActivatedEffect::GainLife { amount: 1 }], None)],
        ),
        3,
    );
    state.next_object_id = 50;
    state.stack.push(StackEntry::Spell(StackSpell {
        flashback: false,
        controller: 2,
        x: 0,
        card: card(
            40,
            CardDefinition::Spell {
                oracle_id: "dummy".into(),
                cost: Cost::generic(0),
                effect: SpellEffect::Draw { cards: 1 },
            },
        ),
        target: None,
        mode: None,
    }));
    assert!(
        !state
            .legal_actions(1)
            .unwrap()
            .iter()
            .any(|action| matches!(action, Command::ActivateLoyalty { .. }))
    );
    assert_eq!(state.apply(1, command.clone()), Err(GameError::IllegalAction));

    // Blockers phase.
    let mut state = with_walker(
        planeswalker(
            Cost::generic(0),
            3,
            vec![ability(0, vec![ActivatedEffect::GainLife { amount: 1 }], None)],
        ),
        3,
    );
    state.phase = Phase::Blockers;
    assert!(
        !state
            .legal_actions(1)
            .unwrap()
            .iter()
            .any(|action| matches!(action, Command::ActivateLoyalty { .. }))
    );
}

#[test]
fn data_dsl_builds_a_planeswalker() {
    use app::game::cards::{Ability, CardDef, Effect, Kind};

    const WALKER: CardDef = CardDef::planeswalker(
        "planeswalker-dsl",
        "Test Walker",
        "{2}{U}",
        3,
        &[
            Ability::Loyalty {
                cost: 1,
                effect: &[Effect::Draw(1)],
            },
            Ability::Loyalty {
                cost: -2,
                effect: &[Effect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                }],
            },
        ],
    );
    assert!(matches!(WALKER.kind, Kind::Planeswalker { loyalty: 3 }));

    let CardDefinition::Planeswalker {
        cost,
        loyalty,
        abilities,
        ..
    } = WALKER.runtime().expect("the DSL entry must convert")
    else {
        panic!("expected a planeswalker");
    };
    assert_eq!((cost.generic, cost.blue, loyalty), (2, 1, 3));
    assert_eq!(abilities.len(), 2);
    assert_eq!(abilities[0].cost, 1);
    assert_eq!(abilities[0].target, None);
    assert_eq!(abilities[1].cost, -2);
    assert_eq!(abilities[1].target, Some(TargetKind::Any));
}
