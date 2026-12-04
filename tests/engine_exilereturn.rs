//! Exile interactions: flicker, "exile until this leaves", return-from-exile and
//! graveyard exile. These tests build small games directly; the rules core is the unit
//! under test.

use app::game::cards::{Ability, CardDef, Effect, Kind, Trigger};
use app::game::{
    AuraTarget, CardDefinition, CardObject, Combat, Command, Cost, Event, Game, GameError, Keywords, ManaColor,
    MillScope, Phase, Player, SpellEffect, StackEntry, StackSpell, Target, TargetKind, TriggerEvent, TriggeredAbility,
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
        exiled_by: None,
        owner: None,
        temporary_control: false,
        is_token: false,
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

fn combatant(id: u64, power: i32, toughness: i32, keywords: Keywords) -> CardObject {
    card(
        id,
        CardDefinition::Creature {
            oracle_id: format!("combatant-{id}"),
            cost: Cost::generic(0),
            power,
            toughness,
            keywords,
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

fn entering_creature(id: u64, life: u16) -> CardObject {
    card(
        id,
        CardDefinition::Creature {
            oracle_id: format!("entering-{id}"),
            cost: Cost::generic(0),
            power: 2,
            toughness: 2,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::GainLife { amount: life },
            }],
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

fn aura(id: u64, host: u64) -> CardObject {
    let mut object = card(
        id,
        CardDefinition::Aura {
            oracle_id: format!("aura-{id}"),
            cost: Cost::generic(0),
            pump_power: 1,
            pump_toughness: 1,
            keywords: Keywords::default(),
            target: AuraTarget::Creature,
            triggers: vec![],
            grant: None,
            activated: vec![],
        },
    );
    object.attached_to = Some(host);
    object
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

/// Passes priority until the stack, forced discards and pending choices are empty.
fn resolve_all(mut state: Game) -> (Game, Vec<Event>) {
    let mut events = Vec::new();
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
        let (next, step_events) = state.apply(state.priority, command).expect("stack step");
        state = next;
        events.extend(step_events);
        guard += 1;
        assert!(guard < 64, "the stack never emptied");
    }
    (state, events)
}

#[test]
fn flicker_returns_the_permanent_under_its_owners_control_as_a_new_object() {
    let mut start = game();
    start.players[0].hand.push(spell(
        1,
        SpellEffect::ExileThenReturn {
            target: TargetKind::Permanent,
        },
    ));
    let mut target = entering_creature(20, 1);
    target.tapped = true;
    target.damage = 1;
    target.pump_power = 2;
    target.plus_one = 3;
    target.granted = Keywords::FLYING;
    start.players[1].battlefield.push(target);
    start.players[1].battlefield.push(aura(30, 20));
    start.next_object_id = 100;

    let action = start
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::CastSpell {
                    card: 1,
                    target: Some(Target::Permanent(20)),
                    x: None
                }
            )
        })
        .expect("flicker must offer the opposing creature");
    let (state, mut events) = start.apply(1, action).unwrap();
    let (state, resolution_events) = resolve_all(state);
    events.extend(resolution_events);

    assert!(state.stack.is_empty());
    assert!(events.contains(&Event::Exiled { player: 2, object: 20 }));
    assert!(!state.players[1].battlefield.iter().any(|object| object.id == 20));
    assert!(!state.players[1].exile.iter().any(|object| object.id == 20));

    let returned = state.players[1]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::Creature { .. }))
        .expect("the creature must return to the battlefield");
    assert_ne!(returned.id, 20);
    assert!(!returned.tapped);
    assert_eq!(returned.damage, 0);
    assert_eq!(returned.pump_power, 0);
    assert_eq!(returned.plus_one, 0);
    assert_eq!(returned.granted, Keywords::default());
    assert_eq!(returned.entered_turn, state.turn);
    assert!(events.contains(&Event::CreatureEntered {
        player: 2,
        object: returned.id
    }));

    // The aura's old host left; the existing cleanup moves it to the graveyard.
    assert!(state.players[1].graveyard.iter().any(|object| object.id == 30));
    // The enter trigger ran again for the owner.
    assert_eq!(state.players[1].life, 21);
}

#[test]
fn flicker_rejects_bad_targets_without_mutating_state() {
    let mut start = game();
    start.players[0].hand.push(spell(
        1,
        SpellEffect::ExileThenReturn {
            target: TargetKind::Permanent,
        },
    ));
    start.players[1]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
    start.next_object_id = 100;
    let before = start.clone();

    assert_eq!(
        start.apply(
            1,
            Command::CastSpell {
                card: 1,
                target: None,
                x: None
            }
        ),
        Err(GameError::IllegalAction)
    );
    assert_eq!(
        start.apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Player(2)),
                x: None
            }
        ),
        Err(GameError::IllegalAction)
    );
    assert_eq!(start, before);

    // A spell already on the stack whose permanent target is gone is rejected atomically:
    // the resolvable clone is discarded instead of partially applied.
    start.stack.push(StackEntry::Spell(StackSpell {
        flashback: false,
        controller: 1,
        card: spell(
            50,
            SpellEffect::ExileThenReturn {
                target: TargetKind::Permanent,
            },
        ),
        target: Some(Target::Permanent(999)),
        mode: None,
        x: 0,
    }));
    start.next_object_id = 100;
    let snapshot = start.clone();
    let (passed, _) = start.apply(1, Command::PassPriority).unwrap();
    assert_eq!(passed.apply(2, Command::PassPriority), Err(GameError::InvalidState));
    assert_eq!(start, snapshot);
}

#[test]
fn o_ring_exiles_on_enter_and_returns_the_card_when_it_leaves() {
    let mut start = game();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Artifact {
            oracle_id: "o-ring".into(),
            cost: Cost::generic(0),
            activated: vec![],
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::ExileTargetUntilLeaves {
                    target: TargetKind::NonlandPermanentOpponentControls,
                },
            }],
        },
    ));
    start.players[0].hand.push(spell(
        2,
        SpellEffect::Destroy {
            target: TargetKind::Artifact,
        },
    ));
    let mut prey = entering_creature(20, 2);
    prey.tapped = true;
    prey.plus_one = 4;
    start.players[1].battlefield.push(prey);
    start.players[1].battlefield.push(card(
        21,
        CardDefinition::BasicLand {
            oracle_id: "land".into(),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    ));
    start.next_object_id = 100;

    let (state, _) = start
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: None,
                x: None,
            },
        )
        .unwrap();
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();

    let ring = state.players[0]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::Artifact { .. }))
        .expect("the artifact must have resolved")
        .id;
    let actions = state.legal_actions(1).unwrap();
    let target_creature = actions
        .iter()
        .find(|command| {
            matches!(
                command,
                Command::TargetTrigger {
                    target: Target::Permanent(20),
                    ..
                }
            )
        })
        .cloned()
        .expect("the nonland permanent must be a legal target");
    assert!(
        !actions.iter().any(|command| matches!(
            command,
            Command::TargetTrigger {
                target: Target::Permanent(21),
                ..
            }
        )),
        "lands are not legal targets"
    );

    let Command::TargetTrigger { trigger, .. } = target_creature.clone() else {
        unreachable!();
    };
    let before = state.clone();
    assert_eq!(
        state.apply(
            1,
            Command::TargetTrigger {
                trigger,
                target: Target::Permanent(21)
            }
        ),
        Err(GameError::IllegalAction)
    );
    assert_eq!(state, before);

    let (state, _) = state.apply(1, target_creature).unwrap();
    let (state, mut events) = resolve_all(state);
    assert!(!state.players[1].battlefield.iter().any(|object| object.id == 20));
    assert!(state.players[1].battlefield.iter().any(|object| object.id == 21));
    let exiled = state.players[1]
        .exile
        .iter()
        .find(|object| object.id == 20)
        .expect("the creature must be in exile");
    assert_eq!(exiled.exiled_by, Some(ring));
    assert!(events.contains(&Event::Exiled { player: 2, object: 20 }));

    // Destroying the source returns the card under its owner's control as a new object.
    let destroy = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::CastSpell {
                    card: 2,
                    target: Some(Target::Permanent(id))
                , x: None } if *id == ring
            )
        })
        .expect("the destroy spell must target the source artifact");
    let (state, destroy_events) = state.apply(1, destroy).unwrap();
    let (state, resolution_events) = resolve_all(state);
    events.extend(destroy_events);
    events.extend(resolution_events);

    assert!(!state.players[0].battlefield.iter().any(|object| object.id == ring));
    assert!(state.players[1].exile.is_empty());
    let returned = state.players[1]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::Creature { .. }))
        .expect("the exiled card must return");
    assert_ne!(returned.id, 20);
    assert_eq!(returned.exiled_by, None);
    assert!(!returned.tapped);
    assert_eq!(returned.plus_one, 0);
    assert!(events.contains(&Event::CreatureEntered {
        player: 2,
        object: returned.id
    }));
    // Its enter trigger runs again on return.
    assert_eq!(state.players[1].life, 22);
}

#[test]
fn return_from_exile_moves_only_the_controllers_exiled_card_to_hand() {
    let mut start = game();
    start.players[0].hand.push(spell(
        1,
        SpellEffect::ReturnExileToHand {
            target: TargetKind::ExileCard,
        },
    ));
    let mut marked = combatant(20, 2, 2, Keywords::default());
    marked.exiled_by = Some(9);
    start.players[0].exile.push(marked);
    start.players[0].exile.push(combatant(22, 1, 1, Keywords::default()));
    start.players[1].exile.push(combatant(21, 1, 1, Keywords::default()));
    start.next_object_id = 100;

    let actions = start.legal_actions(1).unwrap();
    assert!(actions.contains(&Command::CastSpell {
        card: 1,
        target: Some(Target::ExileCard(20)),
        x: None
    }));
    assert!(actions.contains(&Command::CastSpell {
        card: 1,
        target: Some(Target::ExileCard(22)),
        x: None
    }));
    assert!(!actions.contains(&Command::CastSpell {
        card: 1,
        target: Some(Target::ExileCard(21)),
        x: None
    }));

    let before = start.clone();
    assert_eq!(
        start.apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::ExileCard(21)),
                x: None
            }
        ),
        Err(GameError::IllegalAction)
    );
    assert_eq!(start, before);

    let (state, _) = start
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::ExileCard(20)),
                x: None,
            },
        )
        .unwrap();
    let (state, events) = resolve_all(state);
    assert!(!state.players[0].exile.iter().any(|object| object.id == 20));
    let returned = state.players[0]
        .hand
        .iter()
        .find(|object| object.id == 20)
        .expect("the exiled card must go to hand");
    assert_eq!(returned.exiled_by, None);
    assert!(events.contains(&Event::ReturnedToHand { player: 1, object: 20 }));
}

#[test]
fn exile_graveyard_for_an_opponent_leaves_other_graveyards_alone() {
    let mut start = game();
    start.players[0].hand.push(spell(
        1,
        SpellEffect::ExileGraveyard {
            scope: MillScope::TargetOpponent,
        },
    ));
    start.players[0]
        .graveyard
        .push(combatant(30, 1, 1, Keywords::default()));
    start.players[1]
        .graveyard
        .push(combatant(20, 2, 2, Keywords::default()));
    start.players[1]
        .graveyard
        .push(combatant(21, 2, 2, Keywords::default()));
    start.next_object_id = 100;

    assert!(start.legal_actions(1).unwrap().contains(&Command::CastSpell {
        card: 1,
        target: Some(Target::Player(2)),
        x: None
    }));
    let before = start.clone();
    assert_eq!(
        start.apply(
            1,
            Command::CastSpell {
                card: 1,
                target: None,
                x: None
            }
        ),
        Err(GameError::IllegalAction)
    );
    assert_eq!(start, before);

    let (state, _) = start
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Player(2)),
                x: None,
            },
        )
        .unwrap();
    let (state, events) = resolve_all(state);
    assert!(state.players[1].graveyard.is_empty());
    assert!(state.players[1].exile.iter().any(|object| object.id == 20));
    assert!(state.players[1].exile.iter().any(|object| object.id == 21));
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 30));
    assert!(events.contains(&Event::Exiled { player: 2, object: 20 }));
    assert!(events.contains(&Event::Exiled { player: 2, object: 21 }));
}

#[test]
fn exile_graveyard_for_each_player_exiles_both_graveyards() {
    let mut start = game();
    start.players[0].hand.push(spell(
        1,
        SpellEffect::ExileGraveyard {
            scope: MillScope::EachPlayer,
        },
    ));
    start.players[0]
        .graveyard
        .push(combatant(30, 1, 1, Keywords::default()));
    start.players[0]
        .graveyard
        .push(combatant(31, 1, 1, Keywords::default()));
    start.players[1]
        .graveyard
        .push(combatant(20, 2, 2, Keywords::default()));
    start.next_object_id = 100;

    assert!(start.legal_actions(1).unwrap().contains(&Command::CastSpell {
        card: 1,
        target: None,
        x: None
    }));
    let (state, _) = start
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: None,
                x: None,
            },
        )
        .unwrap();
    let (state, events) = resolve_all(state);

    assert!(!state.players[0].graveyard.iter().any(|object| object.id == 30));
    assert!(!state.players[0].graveyard.iter().any(|object| object.id == 31));
    assert!(state.players[0].exile.iter().any(|object| object.id == 30));
    assert!(state.players[0].exile.iter().any(|object| object.id == 31));
    assert!(state.players[1].graveyard.is_empty());
    assert!(state.players[1].exile.iter().any(|object| object.id == 20));
    assert!(events.contains(&Event::Exiled { player: 1, object: 30 }));
    assert!(events.contains(&Event::Exiled { player: 2, object: 20 }));
}

#[test]
fn exile_remains_public_in_the_player_view() {
    let mut state = game();
    let mut marked = combatant(20, 2, 2, Keywords::default());
    marked.exiled_by = Some(5);
    state.players[0].exile.push(marked);
    state.players[1].exile.push(combatant(21, 1, 1, Keywords::default()));

    let view = state.view_for(2).unwrap();
    assert_eq!(view.players[0].exile.len(), 1);
    assert_eq!(view.players[0].exile[0].id, 20);
    assert_eq!(view.players[0].exile[0].exiled_by, Some(5));
    assert_eq!(view.players[1].exile.len(), 1);
    assert_eq!(view.players[1].exile[0].id, 21);
}

#[test]
fn data_dsl_maps_the_exile_effects() {
    const FLICKER: CardDef = CardDef::spell(
        "flicker",
        "Flicker",
        "{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::Flicker {
                target: TargetKind::Permanent,
            }],
        }],
    );
    assert_eq!(
        FLICKER.runtime(),
        Some(CardDefinition::Spell {
            oracle_id: "flicker".into(),
            cost: Cost::parse("{U}").unwrap(),
            effect: SpellEffect::ExileThenReturn {
                target: TargetKind::Permanent
            },
        })
    );

    const REGROWTH: CardDef = CardDef::spell(
        "regrowth-exile",
        "Regrowth From Exile",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromExile {
                target: TargetKind::ExileCard,
            }],
        }],
    );
    assert!(matches!(
        REGROWTH.runtime(),
        Some(CardDefinition::Spell {
            effect: SpellEffect::ReturnExileToHand {
                target: TargetKind::ExileCard
            },
            ..
        })
    ));

    const GRAVE_EXILE: CardDef = CardDef::spell(
        "grave-exile",
        "Grave Exile",
        "{1}{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ExileGraveyard {
                scope: MillScope::EachOpponent,
            }],
        }],
    );
    assert!(matches!(
        GRAVE_EXILE.runtime(),
        Some(CardDefinition::Spell {
            effect: SpellEffect::ExileGraveyard {
                scope: MillScope::EachOpponent
            },
            ..
        })
    ));

    const RING: CardDef = CardDef::creature(
        "o-ring",
        "O-Ring",
        "{2}{W}",
        0,
        0,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::ExileUntilLeaves {
                target: TargetKind::NonlandPermanentOpponentControls,
            }],
        }],
    );
    let CardDefinition::Creature { triggers, .. } = RING.runtime().unwrap() else {
        panic!("expected a creature");
    };
    assert_eq!(
        triggers,
        vec![TriggeredAbility {
            when: TriggerEvent::EntersBattlefield,
            effect: TriggeredEffect::ExileTargetUntilLeaves {
                target: TargetKind::NonlandPermanentOpponentControls,
            },
        }]
    );
}
