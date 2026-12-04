use app::game::cards::{Ability, CardDef, Effect, Kind};
use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Duration, Event, Game, GameError, Keywords, ManaColor, Phase,
    Player, SpellEffect, Target, TargetKind, TriggerEvent, TriggeredAbility, TriggeredEffect,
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
        pending_choices: vec![],
        finished: false,
        delayed: Vec::new(),
        combat_started: false,
    }
}

fn creature(power: i32, toughness: i32, keywords: Keywords) -> CardDefinition {
    CardDefinition::Creature {
        oracle_id: "creature".into(),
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
    }
}

fn spell(effect: SpellEffect) -> CardDefinition {
    CardDefinition::Spell {
        oracle_id: "spell".into(),
        cost: Cost::generic(0),
        effect,
    }
}

fn steal(duration: Duration) -> CardDefinition {
    spell(SpellEffect::GainControl {
        target: TargetKind::Creature,
        duration,
    })
}

/// Passes priority for both players so the top of the stack resolves.
fn resolve(state: Game) -> Game {
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    state
}

#[test]
fn until_end_of_turn_control_keeps_identity_and_returns_at_end_turn() {
    let mut start = game();
    let mut source = card(20, creature(3, 3, Keywords::default()));
    source.tapped = true;
    source.damage = 1;
    source.plus_one = 2;
    start.players[1].battlefield.push(source);
    start.players[0].hand.push(card(1, steal(Duration::UntilEndOfTurn)));

    let (state, _) = start
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(20)),
                x: None,
            },
        )
        .unwrap();
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, resolved) = state.apply(2, Command::PassPriority).unwrap();

    let stolen = state.players[0]
        .battlefield
        .iter()
        .find(|object| object.id == 20)
        .expect("the caster controls the creature");
    assert!(state.players[1].battlefield.iter().all(|object| object.id != 20));
    assert_eq!(stolen.owner, Some(2));
    assert!(stolen.temporary_control);
    assert_eq!(stolen.entered_turn, state.turn);
    assert!(stolen.tapped);
    assert_eq!(stolen.damage, 1);
    assert_eq!(stolen.plus_one, 2);
    assert!(resolved.contains(&Event::ControlChanged { player: 1, object: 20 }));

    let (state, events) = state.apply(1, Command::EndTurn).unwrap();
    assert!(events.contains(&Event::ControlChanged { player: 2, object: 20 }));
    let returned = state.players[1]
        .battlefield
        .iter()
        .find(|object| object.id == 20)
        .expect("the permanent returned to its owner");
    assert!(state.players[0].battlefield.iter().all(|object| object.id != 20));
    assert_eq!(returned.owner, Some(2));
    assert!(!returned.temporary_control);
}

#[test]
fn permanent_steal_survives_cleanup() {
    let mut start = game();
    start.players[1]
        .battlefield
        .push(card(20, creature(3, 3, Keywords::default())));
    start.players[0].hand.push(card(1, steal(Duration::Permanent)));

    let (state, _) = start
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(20)),
                x: None,
            },
        )
        .unwrap();
    let state = resolve(state);
    assert!(state.players[0].battlefield.iter().any(|object| object.id == 20));

    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    assert!(state.players[0].battlefield.iter().any(|object| object.id == 20));
    assert!(state.players[1].battlefield.iter().all(|object| object.id != 20));
    let stolen = state.players[0]
        .battlefield
        .iter()
        .find(|object| object.id == 20)
        .unwrap();
    assert_eq!(stolen.owner, Some(2));
    assert!(!stolen.temporary_control);
}

#[test]
fn a_stolen_creature_is_summoning_sick_unless_it_has_haste() {
    let mut start = game();
    start.players[1]
        .battlefield
        .push(card(20, creature(3, 3, Keywords::default())));
    start.players[0].hand.push(card(1, steal(Duration::Permanent)));

    let (state, _) = start
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(20)),
                x: None,
            },
        )
        .unwrap();
    let state = resolve(state);
    assert_eq!(
        state.apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            }
        ),
        Err(GameError::IllegalAction)
    );

    // It can attack on a later turn once the summoning-sickness turn has passed.
    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    let (state, _) = state.apply(2, Command::EndTurn).unwrap();
    assert_eq!(state.turn, 3);
    state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .expect("no summoning sickness on a later turn");

    let mut hasty = game();
    hasty.players[1]
        .battlefield
        .push(card(20, creature(3, 3, Keywords::HASTE)));
    hasty.players[0].hand.push(card(1, steal(Duration::Permanent)));
    let (hasty, _) = hasty
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(20)),
                x: None,
            },
        )
        .unwrap();
    let hasty = resolve(hasty);
    hasty
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .expect("haste ignores summoning sickness");
}

#[test]
fn a_stolen_creature_dies_to_its_owners_graveyard() {
    let mut start = game();
    start.players[1]
        .battlefield
        .push(card(20, creature(3, 3, Keywords::default())));
    start.players[0].hand.push(card(1, steal(Duration::Permanent)));
    start.players[0].hand.push(card(
        2,
        spell(SpellEffect::Destroy {
            target: TargetKind::Creature,
        }),
    ));

    let (state, _) = start
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(20)),
                x: None,
            },
        )
        .unwrap();
    let state = resolve(state);
    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 2,
                target: Some(Target::Permanent(20)),
                x: None,
            },
        )
        .unwrap();
    let state = resolve(state);

    assert!(state.players[0].graveyard.iter().all(|object| object.id != 20));
    assert!(state.players[1].graveyard.iter().any(|object| object.id == 20));
}

#[test]
fn copy_token_uses_the_source_definition_and_fires_its_etb() {
    let mut start = game();
    let mut source = creature(2, 2, Keywords::default());
    if let CardDefinition::Creature { triggers, .. } = &mut source {
        triggers.push(TriggeredAbility {
            when: TriggerEvent::EntersBattlefield,
            effect: TriggeredEffect::GainLife { amount: 2 },
        });
    }
    start.players[1].battlefield.push(card(20, source));
    start.players[0].hand.push(card(
        1,
        spell(SpellEffect::CopyCreatureToken {
            target: TargetKind::Creature,
        }),
    ));

    let (state, _) = start
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(20)),
                x: None,
            },
        )
        .unwrap();
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();

    let token = state.players[0]
        .battlefield
        .iter()
        .find(|object| object.is_token)
        .expect("the caster gets a token copy");
    assert_ne!(token.id, 20);
    assert_eq!(token.owner, Some(1));
    assert!(!token.temporary_control);
    let CardDefinition::Creature {
        power,
        toughness,
        triggers,
        ..
    } = &token.definition
    else {
        panic!("the copy is a creature");
    };
    assert_eq!((*power, *toughness), (2, 2));
    assert!(
        triggers
            .iter()
            .any(|trigger| trigger.when == TriggerEvent::EntersBattlefield)
    );
    // The copied enter-the-battlefield trigger is waiting on the stack.
    assert_eq!(state.stack.len(), 1);
    assert_eq!(state.players[0].life, 20);

    let state = resolve(state);
    assert_eq!(state.players[0].life, 22);
    assert!(state.stack.is_empty());
}

#[test]
fn bad_control_targets_are_rejected_atomically() {
    let mut start = game();
    start.players[1]
        .battlefield
        .push(card(20, creature(3, 3, Keywords::default())));
    start.players[1].battlefield.push(card(
        30,
        CardDefinition::BasicLand {
            oracle_id: "land".into(),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    ));
    start.players[0].hand.push(card(1, steal(Duration::Permanent)));

    let snapshot = start.clone();
    assert_eq!(
        start.apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(30)),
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
                target: Some(Target::Permanent(999)),
                x: None
            }
        ),
        Err(GameError::IllegalAction)
    );
    assert_eq!(start, snapshot);
}

#[test]
fn triggered_gain_control_asks_for_a_target_and_resolves() {
    let mut start = game();
    start.players[1]
        .battlefield
        .push(card(20, creature(3, 3, Keywords::default())));
    let mut enters = creature(1, 1, Keywords::default());
    if let CardDefinition::Creature { triggers, .. } = &mut enters {
        triggers.push(TriggeredAbility {
            when: TriggerEvent::EntersBattlefield,
            effect: TriggeredEffect::GainControl {
                target: TargetKind::Creature,
                duration: Duration::UntilEndOfTurn,
            },
        });
    }
    start.players[0].hand.push(card(1, enters));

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
    let state = resolve(state);
    assert_eq!(state.stack.len(), 1);

    let target = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::TargetTrigger {
                    target: Target::Permanent(20),
                    ..
                }
            )
        })
        .expect("the trigger offers the opponent's creature");
    let (state, _) = state.apply(1, target).unwrap();
    let state = resolve(state);

    let stolen = state.players[0]
        .battlefield
        .iter()
        .find(|object| object.id == 20)
        .expect("the trigger moved the creature");
    assert!(stolen.temporary_control);
    assert_eq!(stolen.owner, Some(2));
}

#[test]
fn data_dsl_exposes_control_and_copy_effects() {
    const CONTROL: CardDef = CardDef::spell(
        "control",
        "Control Magic",
        "{3}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::GainControl {
                target: TargetKind::Creature,
            }],
        }],
    );
    const THREATEN: CardDef = CardDef::spell(
        "threaten",
        "Threaten",
        "{2}{R}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::GainControlUntilEot {
                target: TargetKind::Creature,
            }],
        }],
    );
    const COPY: CardDef = CardDef::spell(
        "copy",
        "Copy",
        "{2}{U}{U}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::CopyTarget {
                target: TargetKind::Creature,
            }],
        }],
    );

    assert!(matches!(
        CONTROL.runtime(),
        Some(CardDefinition::Spell {
            effect: SpellEffect::GainControl {
                duration: Duration::Permanent,
                ..
            },
            ..
        })
    ));
    assert!(matches!(
        THREATEN.runtime(),
        Some(CardDefinition::Spell {
            effect: SpellEffect::GainControl {
                duration: Duration::UntilEndOfTurn,
                ..
            },
            ..
        })
    ));
    assert!(matches!(
        COPY.runtime(),
        Some(CardDefinition::Spell {
            effect: SpellEffect::CopyCreatureToken { .. },
            ..
        })
    ));
}
