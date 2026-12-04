use app::game::{
    ActivatedAbility, ActivatedEffect, ArtifactTokenKind, AuraTarget, CardDefinition, CardObject, Combat, Command,
    Cost, Event, Game, GameError, Keywords, LandDestination, LandFilter, ManaColor, ManaKind, Phase, Player,
    SpellEffect, StackEntry, StackSpell, Target, TargetKind, TriggerEvent, TriggeredAbility, TriggeredEffect,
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
                hand: vec![
                    card(
                        1,
                        CardDefinition::BasicLand {
                            oracle_id: "land".into(),
                            name: "Forest".into(),
                            mana: ManaColor::Green,
                        },
                    ),
                    card(
                        2,
                        CardDefinition::Creature {
                            oracle_id: "creature".into(),
                            cost: Cost::generic(1),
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
                        },
                    ),
                    card(
                        3,
                        CardDefinition::Unsupported {
                            oracle_id: "unknown".into(),
                        },
                    ),
                ],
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

#[test]
fn land_mana_cast_and_all_players_pass_before_resolution() {
    let start = game();
    let (state, _) = start.apply(1, Command::PlayLand { card: 1 }).unwrap();
    assert!(!state.legal_actions(1).unwrap().contains(&Command::PlayLand { card: 1 }));
    let (state, _) = state
        .apply(
            1,
            Command::TapLand {
                permanent: 10,
                mana: None,
            },
        )
        .unwrap();
    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 2,
                target: None,
                x: None,
            },
        )
        .unwrap();
    assert_eq!(state.stack.len(), 1);
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    assert_eq!(state.stack.len(), 1);
    let (state, events) = state.apply(2, Command::PassPriority).unwrap();
    assert!(state.stack.is_empty());
    assert!(events.contains(&Event::CreatureEntered { player: 1, object: 12 }));
    assert_eq!(state.players[0].battlefield.len(), 2);
    assert_eq!(start, game());
}

#[test]
fn enters_trigger_uses_the_stack_and_resolves_after_all_players_pass() {
    let mut start = game();
    start.players[0].hand[0] = card(
        1,
        CardDefinition::Creature {
            oracle_id: "etb-life".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::GainLife { amount: 3 },
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    );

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
    assert_eq!(state.players[0].life, 20);

    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, events) = state.apply(2, Command::PassPriority).unwrap();
    // The creature entered, but its trigger is still on the stack: no life yet.
    assert_eq!(state.players[0].life, 20);
    assert!(state.players[0].battlefield.iter().any(|c| c.id == 11));
    assert_eq!(state.stack.len(), 1);
    assert!(events.contains(&Event::CreatureEntered { player: 1, object: 11 }));

    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, events) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.players[0].life, 23);
    assert!(state.stack.is_empty());
    assert!(events.contains(&Event::LifeGained { player: 1, amount: 3 }));
}

#[test]
fn illegal_or_unsupported_commands_do_not_mutate_state() {
    let state = game();
    assert_eq!(state.apply(2, Command::PassPriority), Err(GameError::NoPriority));
    assert_eq!(
        state.apply(
            1,
            Command::CastSpell {
                card: 3,
                target: None,
                x: None
            }
        ),
        Err(GameError::UnsupportedCard)
    );
    assert_eq!(
        state.apply(
            1,
            Command::CastSpell {
                card: 2,
                target: None,
                x: None
            }
        ),
        Err(GameError::IllegalAction)
    );
    assert_eq!(state, game());
}

#[test]
fn rejects_duplicate_ids_and_invalid_stack_controllers() {
    let mut state = game();
    let duplicate = state.players[0].hand[0].clone();
    state.players[1].library.push(duplicate);
    assert_eq!(state.legal_actions(1), Err(GameError::InvalidState));

    let mut state = game();
    state.next_object_id = 1;
    assert_eq!(state.legal_actions(1), Err(GameError::InvalidState));

    let mut state = game();
    state.stack.push(app::game::StackEntry::Spell(app::game::StackSpell {
        flashback: false,
        controller: 99,
        card: card(4, CardDefinition::Unsupported { oracle_id: "x".into() }),
        target: None,
        mode: None,
        x: 0,
    }));
    assert_eq!(state.legal_actions(1), Err(GameError::InvalidState));
}

#[test]
fn player_views_do_not_expose_hidden_cards_or_seed() {
    let mut state = game();
    state.players[1].hand.push(card(
        4,
        CardDefinition::Unsupported {
            oracle_id: "opponent-secret".into(),
        },
    ));
    state.players[0].library.push(card(
        5,
        CardDefinition::Unsupported {
            oracle_id: "library-secret".into(),
        },
    ));
    let view = state.view_for(1).unwrap();
    let json = serde_json::to_string(&view).unwrap();
    assert!(!json.contains("opponent-secret"));
    assert!(!json.contains("library-secret"));
    assert!(!json.contains("seed"));
    assert_eq!(view.hand.len(), 3);
    assert_eq!(view.players[1].hand_count, 1);
    assert_eq!(state.view_for(99), Err(GameError::InvalidState));
}

#[test]
fn bot_choices_are_engine_actions_and_use_the_same_apply_path() {
    let state = game();
    let legal = state.legal_actions(1).unwrap();
    let choice = app::game::choose_bot_action(&state.view_for(1).unwrap(), &legal).unwrap();
    assert!(legal.contains(&choice));
    assert_eq!(choice, Command::PlayLand { card: 1 });
    assert_eq!(state.apply(1, choice.clone()), state.apply(1, choice.clone()));
    assert_eq!(app::game::choose_bot_action(&state.view_for(2).unwrap(), &legal), None);
    let (state, _) = state.apply(1, choice).unwrap();
    let tap = app::game::choose_bot_action(&state.view_for(1).unwrap(), &state.legal_actions(1).unwrap()).unwrap();
    assert_eq!(
        tap,
        Command::TapLand {
            permanent: 10,
            mana: None
        }
    );
    let (state, _) = state.apply(1, tap).unwrap();
    let cast = app::game::choose_bot_action(&state.view_for(1).unwrap(), &state.legal_actions(1).unwrap()).unwrap();
    assert_eq!(
        cast,
        Command::CastSpell {
            card: 2,
            target: None,
            x: None
        }
    );
    assert!(state.apply(1, cast).is_ok());
}

#[test]
fn stale_revision_rejects_command_without_mutation() {
    let state = game();
    let (updated, _) = state.apply_at_revision(1, 0, Command::PlayLand { card: 1 }).unwrap();
    let snapshot = updated.clone();
    assert_eq!(
        updated.apply_at_revision(1, 0, Command::PassPriority),
        Err(GameError::StaleRevision)
    );
    assert_eq!(updated, snapshot);
    assert!(updated.apply_at_revision(1, 1, Command::PassPriority).is_ok());
}

#[test]
fn artifacts_cast_and_tap_for_mana() {
    const SOL_RING: &str = "fc817e07-c1f3-469f-9cf7-0945dea7400f";
    let seats: &[&[&str]] = &[&[SOL_RING], &[]];
    let mut start = Game::from_library(7, seats, 1).unwrap();
    start.players[0].mana = vec![ManaColor::Red];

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
    let (state, events) = state.apply(2, Command::PassPriority).unwrap();
    assert!(events.contains(&Event::ArtifactEntered { player: 1, object: 3 }));

    let activate = Command::Activate {
        permanent: 3,
        ability: 0,
        mana: None,
        target: None,
        discard: None,
        sacrifice: None,
        x: None,
    };
    assert!(state.legal_actions(1).unwrap().contains(&activate));
    let (state, events) = state.apply(1, activate).unwrap();
    assert_eq!(state.players[0].mana, vec![ManaColor::Colorless, ManaColor::Colorless]);
    assert!(events.contains(&Event::ManaAdded {
        player: 1,
        color: ManaColor::Colorless
    }));
}

#[test]
fn creature_tap_abilities_wait_for_the_next_turn() {
    const LLANOWAR_ELVES: &str = "6a0b230b-d391-4998-a3f7-7b158a0ec2cd";
    let seats: &[&[&str]] = &[&[LLANOWAR_ELVES], &[]];
    let mut start = Game::from_library(7, seats, 1).unwrap();
    start.players[0].mana = vec![ManaColor::Green];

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
    assert!(
        !state
            .legal_actions(1)
            .unwrap()
            .iter()
            .any(|action| matches!(action, Command::Activate { .. }))
    );

    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    let (state, _) = state.apply(2, Command::EndTurn).unwrap();
    let activate = Command::Activate {
        permanent: 3,
        ability: 0,
        mana: None,
        target: None,
        discard: None,
        sacrifice: None,
        x: None,
    };
    assert!(state.legal_actions(1).unwrap().contains(&activate));
    let (state, _) = state.apply(1, activate).unwrap();
    assert_eq!(state.players[0].mana, vec![ManaColor::Green]);
}

#[test]
fn talisman_mana_costs_life() {
    const TALISMAN: &str = "5135919f-7b10-4a2e-a98a-83ed1347ad36";
    let seats: &[&[&str]] = &[&[TALISMAN], &[]];
    let mut start = Game::from_library(7, seats, 1).unwrap();
    start.players[0].mana = vec![ManaColor::Red, ManaColor::Red];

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
    let (state, events) = state
        .apply(
            1,
            Command::Activate {
                permanent: 3,
                ability: 1,
                mana: None,
                target: None,
                discard: None,
                sacrifice: None,
                x: None,
            },
        )
        .unwrap();
    assert_eq!(state.players[0].life, 19);
    assert_eq!(state.players[0].mana, vec![ManaColor::Red]);
    assert!(events.contains(&Event::LifeLost { player: 1, amount: 1 }));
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

fn combat_state(attacker: CardObject, blocker: Option<CardObject>) -> Game {
    let mut state = game();
    state.players[0].battlefield.push(attacker);
    if let Some(blocker) = blocker {
        state.players[1].battlefield.push(blocker);
    }
    state.next_object_id = 100;
    state
}

#[test]
fn flying_cannot_be_blocked_by_a_ground_creature() {
    let state = combat_state(
        combatant(20, 2, 2, Keywords::FLYING),
        Some(combatant(21, 2, 2, Keywords::default())),
    );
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
    assert_eq!(
        state.apply(2, Command::DeclareBlockers { blocks: vec![(21, 20)] }),
        Err(GameError::IllegalAction)
    );
    let (state, events) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert_eq!(state.players[1].life, 18);
    assert!(events.contains(&Event::DamagedPlayer { player: 2, amount: 2 }));
    assert_eq!(state.phase, Phase::Main);
}

#[test]
fn trample_carries_excess_damage_to_the_player() {
    let state = combat_state(
        combatant(20, 5, 5, Keywords::TRAMPLE),
        Some(combatant(21, 2, 2, Keywords::default())),
    );
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    let (state, _) = state
        .apply(2, Command::DeclareBlockers { blocks: vec![(21, 20)] })
        .unwrap();
    assert_eq!(state.players[1].life, 17);
    assert_eq!(state.players[1].graveyard.len(), 1);
    assert_eq!(state.players[0].battlefield.len(), 1);
}

#[test]
fn first_strike_and_lifelink_resolve_before_regular_damage() {
    let state = combat_state(
        combatant(20, 2, 2, Keywords::FIRST_STRIKE.union(Keywords::LIFELINK)),
        Some(combatant(21, 1, 1, Keywords::default())),
    );
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    let (state, _) = state
        .apply(2, Command::DeclareBlockers { blocks: vec![(21, 20)] })
        .unwrap();
    // Only lethal damage is assigned (1), and the dead blocker deals none back.
    assert_eq!(state.players[0].life, 21);
    assert_eq!(state.players[1].graveyard.len(), 1);
    let attacker = &state.players[0].battlefield[0];
    assert_eq!(attacker.damage, 0);
}

#[test]
fn deathtouch_kills_a_larger_creature() {
    let state = combat_state(
        combatant(20, 1, 1, Keywords::DEATHTOUCH),
        Some(combatant(21, 5, 5, Keywords::default())),
    );
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    let (state, _) = state
        .apply(2, Command::DeclareBlockers { blocks: vec![(21, 20)] })
        .unwrap();
    assert_eq!(state.players[0].graveyard.len(), 1);
    assert_eq!(state.players[1].graveyard.len(), 1);
}

#[test]
fn vigilance_attacks_without_tapping() {
    let state = combat_state(combatant(20, 2, 2, Keywords::VIGILANCE), None);
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    assert!(!state.players[0].battlefield[0].tapped);
    let (state, _) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert_eq!(state.players[1].life, 18);
}

#[test]
fn menace_needs_two_blockers() {
    let mut state = combat_state(
        combatant(20, 2, 2, Keywords::MENACE),
        Some(combatant(21, 1, 1, Keywords::default())),
    );
    state.players[1]
        .battlefield
        .push(combatant(22, 1, 1, Keywords::default()));
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    assert_eq!(
        state.apply(2, Command::DeclareBlockers { blocks: vec![(21, 20)] }),
        Err(GameError::IllegalAction)
    );
    let (state, _) = state
        .apply(
            2,
            Command::DeclareBlockers {
                blocks: vec![(21, 20), (22, 20)],
            },
        )
        .unwrap();
    assert_eq!(state.players[1].graveyard.len(), 2);
}

#[test]
fn summoning_sick_creatures_cannot_attack() {
    let mut state = combat_state(combatant(20, 2, 2, Keywords::default()), None);
    state.players[0].battlefield[0].entered_turn = state.turn;
    assert_eq!(
        state.apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2
            }
        ),
        Err(GameError::IllegalAction)
    );
}

#[test]
fn dies_trigger_goes_on_the_stack_and_resolves() {
    let mut state = game();
    state.players[0]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
    let mut blocker = combatant(21, 1, 1, Keywords::default());
    if let CardDefinition::Creature { triggers, .. } = &mut blocker.definition {
        triggers.push(TriggeredAbility {
            when: TriggerEvent::Dies,
            effect: TriggeredEffect::Draw { cards: 1 },
        });
    }
    state.players[1].battlefield.push(blocker);
    state.players[1].library.push(card(
        30,
        CardDefinition::Unsupported {
            oracle_id: "lib".into(),
        },
    ));
    state.next_object_id = 100;

    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    let (mut state, _) = state
        .apply(2, Command::DeclareBlockers { blocks: vec![(21, 20)] })
        .unwrap();
    assert_eq!(state.stack.len(), 1);

    let mut guard = 0;
    while !state.stack.is_empty() {
        state = state.apply(state.priority, Command::PassPriority).unwrap().0;
        guard += 1;
        assert!(guard < 12);
    }
    assert_eq!(state.players[1].hand.len(), 1);
}

#[test]
fn enters_with_counter_trigger_increases_the_body() {
    let mut start = game();
    start.players[0].hand[0] = card(
        1,
        CardDefinition::Creature {
            oracle_id: "counter".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::AddCounterSelf { count: 1 },
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    );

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
    let (mut state, _) = state.apply(2, Command::PassPriority).unwrap();
    let mut guard = 0;
    while !state.stack.is_empty() {
        state = state.apply(state.priority, Command::PassPriority).unwrap().0;
        guard += 1;
        assert!(guard < 12);
    }
    let creature = state.players[0]
        .battlefield
        .iter()
        .find(|object| object.id == 11)
        .unwrap();
    assert_eq!(creature.plus_one, 1);
}

#[test]
fn activated_pump_and_keyword_grants_work() {
    let mut state = game();
    state.players[0].battlefield.push(card(
        20,
        CardDefinition::Creature {
            oracle_id: "grant".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![],
            activated: vec![
                ActivatedAbility {
                    tap: false,
                    sacrifice: false,
                    mana: Some(Cost::generic(1)),
                    effects: vec![ActivatedEffect::PumpSelf { power: 1, toughness: 1 }],
                    discard: false,
                    sacrifice_other: false,
                },
                ActivatedAbility {
                    tap: false,
                    sacrifice: false,
                    mana: None,
                    effects: vec![ActivatedEffect::GrantSelf {
                        keyword: Keywords::FLYING,
                    }],
                    discard: false,
                    sacrifice_other: false,
                },
            ],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    state.next_object_id = 100;
    state.players[0].mana = vec![ManaColor::Red];

    let (state, _) = state
        .apply(
            1,
            Command::Activate {
                permanent: 20,
                ability: 0,
                mana: None,
                target: None,
                discard: None,
                sacrifice: None,
                x: None,
            },
        )
        .unwrap();
    assert_eq!(state.players[0].battlefield[0].pump_power, 1);
    assert_eq!(state.players[0].battlefield[0].pump_toughness, 1);

    let (state, _) = state
        .apply(
            1,
            Command::Activate {
                permanent: 20,
                ability: 1,
                mana: None,
                target: None,
                discard: None,
                sacrifice: None,
                x: None,
            },
        )
        .unwrap();
    assert!(state.players[0].battlefield[0].granted.contains(Keywords::FLYING));
}

#[test]
fn attack_trigger_uses_the_stack_and_hands_off_to_blockers() {
    let mut state = game();
    state.players[0].hand.clear();
    let mut attacker = combatant(20, 2, 2, Keywords::default());
    if let CardDefinition::Creature { triggers, .. } = &mut attacker.definition {
        triggers.push(TriggeredAbility {
            when: TriggerEvent::Attacks,
            effect: TriggeredEffect::Draw { cards: 1 },
        });
    }
    state.players[0].battlefield.push(attacker);
    state.players[0].library.push(card(
        30,
        CardDefinition::Unsupported {
            oracle_id: "lib".into(),
        },
    ));
    state.next_object_id = 100;

    let (mut state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    assert_eq!(state.stack.len(), 1);

    let mut guard = 0;
    while !state.stack.is_empty() {
        state = state.apply(state.priority, Command::PassPriority).unwrap().0;
        guard += 1;
        assert!(guard < 12);
    }
    assert_eq!(state.players[0].hand.len(), 1);

    // Hand the priority to the defender, then decline to block.
    state = state.apply(state.priority, Command::PassPriority).unwrap().0;
    state = state.apply(state.priority, Command::PassPriority).unwrap().0;
    assert_eq!(state.priority, 2);
    let (state, _) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert_eq!(state.players[1].life, 18);
}

#[test]
fn upkeep_trigger_fires_on_the_next_turn() {
    let mut state = game();
    let mut permanent = combatant(20, 1, 1, Keywords::default());
    if let CardDefinition::Creature { triggers, .. } = &mut permanent.definition {
        triggers.push(TriggeredAbility {
            when: TriggerEvent::Upkeep,
            effect: TriggeredEffect::Draw { cards: 1 },
        });
    }
    state.players[1].battlefield.push(permanent);
    state.players[1].library.push(card(
        30,
        CardDefinition::Unsupported {
            oracle_id: "lib".into(),
        },
    ));
    state.next_object_id = 100;

    let (mut state, _) = state.apply(1, Command::EndTurn).unwrap();
    assert_eq!(state.stack.len(), 1);
    assert_eq!(state.priority, 2);

    let mut guard = 0;
    while !state.stack.is_empty() {
        state = state.apply(state.priority, Command::PassPriority).unwrap().0;
        guard += 1;
        assert!(guard < 12);
    }
    assert_eq!(state.players[1].hand.len(), 1);
}

#[test]
fn static_anthem_and_keyword_grants_apply() {
    let mut state = game();
    state.players[0].battlefield.push(card(
        20,
        CardDefinition::Creature {
            oracle_id: "anthem".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![],
            activated: vec![],
            static_anthem: Some((1, 1)),
            static_keywords: Keywords::FLYING,
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    state.players[0]
        .battlefield
        .push(combatant(21, 1, 1, Keywords::default()));
    state.players[1]
        .battlefield
        .push(combatant(22, 2, 2, Keywords::default()));
    state.next_object_id = 100;

    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![21],
                target: 2,
            },
        )
        .unwrap();
    assert_eq!(
        state.apply(2, Command::DeclareBlockers { blocks: vec![(22, 21)] }),
        Err(GameError::IllegalAction)
    );
    let (state, _) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert_eq!(state.players[1].life, 18);
}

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
        assert!(guard < 64);
    }
    state
}

#[test]
fn mass_damage_kills_creatures_on_both_sides() {
    let mut state = game();
    state.players[0].hand.clear();
    state.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "sweep".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::DamageAllCreatures { amount: 1 },
        },
    ));
    state.players[0]
        .battlefield
        .push(combatant(20, 1, 1, Keywords::default()));
    state.players[1]
        .battlefield
        .push(combatant(21, 1, 1, Keywords::default()));
    state.next_object_id = 100;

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
    let state = resolve_all(state);
    assert_eq!(state.players[0].graveyard.len(), 2);
    assert_eq!(state.players[1].graveyard.len(), 1);
}

#[test]
fn mass_pump_is_controller_scoped() {
    let mut state = game();
    state.players[0].hand.clear();
    state.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "anthem-spell".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::PumpAll {
                power: 1,
                toughness: 1,
                controller_only: true,
            },
        },
    ));
    state.players[0]
        .battlefield
        .push(combatant(20, 1, 1, Keywords::default()));
    state.players[1]
        .battlefield
        .push(combatant(21, 1, 1, Keywords::default()));
    state.next_object_id = 100;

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
    let state = resolve_all(state);
    assert_eq!(state.players[0].battlefield[0].pump_power, 1);
    assert_eq!(state.players[1].battlefield[0].pump_power, 0);
}

#[test]
fn aura_pumps_grants_and_falls_off_when_the_host_dies() {
    let mut state = game();
    state.players[0].hand.clear();
    state.players[0].hand.push(card(
        1,
        CardDefinition::Aura {
            oracle_id: "aura".into(),
            cost: Cost::generic(0),
            pump_power: 2,
            pump_toughness: 2,
            keywords: Keywords::FLYING,
            target: AuraTarget::Creature,
            triggers: vec![],
            grant: None,
            activated: vec![],
        },
    ));
    state.players[0].hand.push(card(
        2,
        CardDefinition::Spell {
            oracle_id: "sweep".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::DamageAllCreatures { amount: 10 },
        },
    ));
    state.players[0]
        .battlefield
        .push(combatant(20, 1, 1, Keywords::default()));
    state.players[1]
        .battlefield
        .push(combatant(21, 2, 2, Keywords::default()));
    state.next_object_id = 100;

    let aura_action = state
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
        .expect("the aura must be castable on the host");
    let (state, _) = state.apply(1, aura_action).unwrap();
    let state = resolve_all(state);
    let aura = state.players[0]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::Aura { .. }))
        .expect("aura attached");
    assert_eq!(aura.attached_to, Some(20));

    // The host is a 3/3 flyer now, so a ground blocker is illegal.
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    assert_eq!(
        state.apply(2, Command::DeclareBlockers { blocks: vec![(21, 20)] }),
        Err(GameError::IllegalAction)
    );
    let (state, _) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert_eq!(state.players[1].life, 17);
    let state = resolve_all(state);

    let sweep_action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::CastSpell { card: 2, .. }))
        .expect("the sweep must be castable");
    let (state, _) = state.apply(1, sweep_action).unwrap();
    let state = resolve_all(state);
    assert!(
        state.players[0]
            .graveyard
            .iter()
            .any(|object| matches!(object.definition, CardDefinition::Aura { .. }))
    );
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 20));
}

#[test]
fn landfall_and_spellcast_triggers_queue() {
    let mut state = game();
    state.players[0].hand.clear();
    state.players[0].library.clear();
    let mut oracle = combatant(20, 1, 1, Keywords::default());
    if let CardDefinition::Creature { triggers, .. } = &mut oracle.definition {
        triggers.push(TriggeredAbility {
            when: TriggerEvent::Landfall,
            effect: TriggeredEffect::Draw { cards: 1 },
        });
        triggers.push(TriggeredAbility {
            when: TriggerEvent::SpellCast,
            effect: TriggeredEffect::Draw { cards: 1 },
        });
    }
    state.players[0].battlefield.push(oracle);
    state.players[0]
        .library
        .push(card(30, CardDefinition::Unsupported { oracle_id: "a".into() }));
    state.players[0]
        .library
        .push(card(31, CardDefinition::Unsupported { oracle_id: "b".into() }));
    state.next_object_id = 100;
    state.players[0].hand.push(card(
        40,
        CardDefinition::BasicLand {
            oracle_id: "land".into(),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    ));

    let (state, _) = state.apply(1, Command::PlayLand { card: 40 }).unwrap();
    assert_eq!(state.stack.len(), 1);
    let mut state = resolve_all(state);
    assert_eq!(state.players[0].hand.len(), 1);

    state.players[0].hand.push(card(
        41,
        CardDefinition::Spell {
            oracle_id: "draw".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Draw { cards: 1 },
        },
    ));
    let hand_before = state.players[0].hand.len();
    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 41,
                target: None,
                x: None,
            },
        )
        .unwrap();
    assert_eq!(state.stack.len(), 2);
    let state = resolve_all(state);
    assert_eq!(state.players[0].hand.len(), hand_before);
}

#[test]
fn combat_damage_trigger_queues_after_damage() {
    let mut state = game();
    state.players[0].hand.clear();
    state.players[0].library.clear();
    let mut attacker = combatant(20, 2, 2, Keywords::default());
    if let CardDefinition::Creature { triggers, .. } = &mut attacker.definition {
        triggers.push(TriggeredAbility {
            when: TriggerEvent::CombatDamage,
            effect: TriggeredEffect::Draw { cards: 1 },
        });
    }
    state.players[0].battlefield.push(attacker);
    state.players[0]
        .library
        .push(card(30, CardDefinition::Unsupported { oracle_id: "a".into() }));
    state.next_object_id = 100;

    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    let (state, _) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert_eq!(state.players[1].life, 18);
    assert_eq!(state.stack.len(), 1);
    let state = resolve_all(state);
    assert_eq!(state.players[0].hand.len(), 1);
}

#[test]
fn sacrifice_activation_moves_the_permanent_and_searches() {
    let mut state = game();
    state.players[0].battlefield.push(card(
        20,
        CardDefinition::Creature {
            oracle_id: "sacrifice-search".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![],
            activated: vec![ActivatedAbility {
                tap: false,
                sacrifice: true,
                mana: None,
                effects: vec![ActivatedEffect::Spell(SpellEffect::SearchLand {
                    count: 1,
                    tapped: true,
                    filter: LandFilter::Basic,
                    destination: LandDestination::Battlefield,
                })],
                discard: false,
                sacrifice_other: false,
            }],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    state.players[0].library.push(card(
        30,
        CardDefinition::BasicLand {
            oracle_id: "forest".into(),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    ));
    state.next_object_id = 100;

    let (state, _) = state
        .apply(
            1,
            Command::Activate {
                permanent: 20,
                ability: 0,
                mana: None,
                target: None,
                discard: None,
                sacrifice: None,
                x: None,
            },
        )
        .unwrap();
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 20));
    let land = state.players[0]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::BasicLand { .. }))
        .expect("the searched land entered");
    assert!(land.tapped);
}

#[test]
fn etb_land_search_trigger_resolves() {
    let mut start = game();
    start.players[0].hand[0] = card(
        1,
        CardDefinition::Creature {
            oracle_id: "wood-elves".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::Spell(SpellEffect::SearchLand {
                    count: 1,
                    tapped: false,
                    filter: LandFilter::Forest,
                    destination: LandDestination::Battlefield,
                }),
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    );
    start.players[0].library.push(card(
        30,
        CardDefinition::BasicLand {
            oracle_id: "forest".into(),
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
    let state = resolve_all(state);
    let land = state.players[0]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::BasicLand { .. }))
        .expect("the searched land entered");
    assert!(!land.tapped);
}

#[test]
fn modal_spell_applies_the_chosen_mode() {
    let mut state = game();
    state.players[0].hand.clear();
    state.players[0].hand.push(card(
        1,
        CardDefinition::ModalSpell {
            oracle_id: "modal".into(),
            cost: Cost::generic(0),
            modes: vec![
                vec![SpellEffect::Damage {
                    amount: 3,
                    target: TargetKind::Any,
                }],
                vec![SpellEffect::Draw { cards: 2 }],
            ],
        },
    ));
    state.players[1]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
    state.next_object_id = 100;

    let action = state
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
        .expect("mode 0 must be castable");
    let (state, _) = state.apply(1, action).unwrap();
    let state = resolve_all(state);
    assert_eq!(state.players[1].graveyard.len(), 1);
    assert!(
        state.players[0]
            .graveyard
            .iter()
            .any(|object| matches!(object.definition, CardDefinition::ModalSpell { .. }))
    );
}

#[test]
fn compound_spell_applies_every_effect_to_the_shared_target() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::CompoundSpell {
            oracle_id: "pump-grant".into(),
            cost: Cost::generic(0),
            effects: vec![
                SpellEffect::Pump {
                    power: 1,
                    toughness: 1,
                    target: TargetKind::Creature,
                },
                SpellEffect::GrantKeyword {
                    keyword: Keywords::FLYING,
                    target: TargetKind::Creature,
                },
            ],
        },
    ));
    start.players[1]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
    start.next_object_id = 100;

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
    let state = resolve_all(state);
    let object = state.players[1]
        .battlefield
        .iter()
        .find(|object| object.id == 20)
        .unwrap();
    assert_eq!((object.pump_power, object.pump_toughness), (1, 1));
    assert!(object.granted.contains(Keywords::FLYING));
}

#[test]
fn creature_enters_with_its_counters() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Creature {
            oracle_id: "watchdog".into(),
            cost: Cost::generic(0),
            power: 0,
            toughness: 0,
            keywords: Keywords::default(),
            triggers: vec![],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 3,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));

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
    let state = resolve_all(state);
    let object = state.players[0]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::Creature { .. }))
        .expect("the creature entered");
    assert_eq!(object.plus_one, 3);
}

#[test]
fn equipment_attaches_and_stays_when_its_host_dies() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Equipment {
            oracle_id: "sword".into(),
            cost: Cost::generic(0),
            pump_power: 2,
            pump_toughness: 2,
            keywords: Keywords::default(),
            activated: vec![ActivatedAbility {
                tap: false,
                sacrifice: false,
                mana: Some(Cost::generic(0)),
                effects: vec![ActivatedEffect::AttachSelf],
                discard: false,
                sacrifice_other: false,
            }],
            triggers: vec![],
        },
    ));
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
    let mut state = resolve_all(state);
    let equipment = state.players[0]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::Equipment { .. }))
        .unwrap()
        .id;

    state.players[0]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
    state.next_object_id = 30;
    let (state, _) = state
        .apply(
            1,
            Command::Activate {
                permanent: equipment,
                ability: 0,
                mana: None,
                target: Some(Target::Permanent(20)),
                discard: None,
                sacrifice: None,
                x: None,
            },
        )
        .unwrap();
    assert_eq!(
        state.players[0]
            .battlefield
            .iter()
            .find(|object| object.id == equipment)
            .unwrap()
            .attached_to,
        Some(20)
    );

    let mut state = state;
    state.players[0].hand.push(card(
        2,
        CardDefinition::Spell {
            oracle_id: "shatter".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Destroy {
                target: TargetKind::Creature,
            },
        },
    ));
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
    let state = resolve_all(state);
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 20));
    assert!(
        state.players[0].battlefield.iter().any(|object| object.id == equipment),
        "equipment must survive its host"
    );
}

#[test]
fn treasure_token_sacrifices_for_any_color() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "loot".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::CreateTreasure {
                count: 1,
                tapped: false,
            },
        },
    ));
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
    let state = resolve_all(state);
    let treasure = state.players[0]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::Artifact { .. }))
        .expect("the treasure entered")
        .id;
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::Activate { permanent, .. } if *permanent == treasure))
        .expect("the treasure must be activatable");
    let (state, _) = state.apply(1, action).unwrap();
    assert_eq!(state.players[0].mana.len(), 1);
    assert!(!state.players[0].battlefield.iter().any(|object| object.id == treasure));
}

#[test]
fn shroud_and_hexproof_restrict_targeting() {
    let mut state = game();
    state.players[0].hand.clear();
    state.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "removal".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Destroy {
                target: TargetKind::Creature,
            },
        },
    ));
    state.players[1].battlefield.push(combatant(20, 2, 2, Keywords::SHROUD));
    state.next_object_id = 100;

    assert!(state.legal_actions(1).unwrap().iter().all(|command| !matches!(
        command,
        Command::CastSpell {
            card: 1,
            target: Some(_),
            x: None
        }
    )));
    assert_eq!(
        state.apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(20)),
                x: None
            }
        ),
        Err(GameError::IllegalAction)
    );

    state.players[1].battlefield[0] = combatant(20, 2, 2, Keywords::HEXPROOF);
    state.players[0]
        .battlefield
        .push(combatant(21, 2, 2, Keywords::HEXPROOF));
    assert_eq!(
        state.apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(20)),
                x: None
            }
        ),
        Err(GameError::IllegalAction)
    );
    assert!(
        state
            .apply(
                1,
                Command::CastSpell {
                    card: 1,
                    target: Some(Target::Permanent(21)),
                    x: None
                }
            )
            .is_ok()
    );
}

#[test]
fn land_enters_and_triggers_its_etb() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Land {
            oracle_id: "refuge".into(),
            name: "Kazandu Refuge".into(),
            enters_tapped: true,
            colors: vec![ManaColor::Red, ManaColor::Green],
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::GainLife { amount: 1 },
            }],
            activated: vec![],
        },
    ));
    let (state, _) = start.apply(1, Command::PlayLand { card: 1 }).unwrap();
    let state = resolve_all(state);
    assert_eq!(state.players[0].life, 21);
    assert!(state.players[0].battlefield[0].tapped);
}

#[test]
fn raise_dead_returns_a_graveyard_card_to_hand() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "raise-dead".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::ReturnGraveyardToHand {
                target: TargetKind::GraveyardCreatureCard,
            },
        },
    ));
    start.players[0]
        .graveyard
        .push(combatant(20, 2, 2, Keywords::default()));
    start.next_object_id = 30;

    let action = start
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::CastSpell {
                    card: 1,
                    target: Some(_),
                    x: None
                }
            )
        })
        .expect("the raise-dead spell must be castable");
    let (state, _) = start.apply(1, action).unwrap();
    let state = resolve_all(state);
    assert!(state.players[0].hand.iter().any(|object| object.id == 20));
    assert!(state.players[0].graveyard.iter().any(
        |object| matches!(&object.definition, CardDefinition::Spell { oracle_id, .. } if oracle_id == "raise-dead")
    ));
}

#[test]
fn etb_trigger_chooses_its_target_and_resolves() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Creature {
            oracle_id: "bomber".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::Spell(SpellEffect::Damage {
                    amount: 2,
                    target: TargetKind::Creature,
                }),
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    start.players[1]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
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
    let actions = state.legal_actions(1).unwrap();
    assert!(!actions.is_empty());
    assert!(
        actions
            .iter()
            .all(|command| matches!(command, Command::TargetTrigger { .. }))
    );
    let action = actions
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
        .expect("the trigger can target the opposing creature");
    let (state, _) = state.apply(1, action).unwrap();
    let state = resolve_all(state);
    assert!(state.players[1].graveyard.iter().any(|object| object.id == 20));
}

#[test]
fn counterspell_removes_the_target_spell_from_the_stack() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Creature {
            oracle_id: "beater".into(),
            cost: Cost::generic(0),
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
        },
    ));
    start.players[1].hand.clear();
    start.players[1].hand.push(card(
        2,
        CardDefinition::Spell {
            oracle_id: "counter".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Counter {
                target: TargetKind::Spell,
            },
        },
    ));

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
    let stack_spell = state
        .stack
        .iter()
        .find_map(|entry| match entry {
            StackEntry::Spell(spell) => Some(spell.card.id),
            StackEntry::Trigger(_) => None,
        })
        .expect("the creature spell is on the stack");
    let action = state
        .legal_actions(2)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::CastSpell {
                    card: 2,
                    target: Some(Target::StackSpell(id))
                , x: None} if *id == stack_spell
            )
        })
        .expect("the counterspell must be castable");
    let (state, _) = state.apply(2, action).unwrap();
    let state = resolve_all(state);
    assert!(state.stack.is_empty());
    assert!(
        state.players[0]
            .graveyard
            .iter()
            .any(|object| matches!(object.definition, CardDefinition::Creature { .. }))
    );
    assert!(
        state.players[1].graveyard.iter().any(
            |object| matches!(&object.definition, CardDefinition::Spell { oracle_id, .. } if oracle_id == "counter")
        )
    );
}

#[test]
fn etb_mass_life_loss_hits_every_opponent() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Creature {
            oracle_id: "mummy".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::EachOpponentLoses { amount: 2 },
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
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
    let state = resolve_all(state);
    assert_eq!(state.players[0].life, 20);
    assert_eq!(state.players[1].life, 18);
}

#[test]
fn discard_effect_makes_the_target_player_choose() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "mind-rot".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Discard {
                count: 2,
                scope: app::game::DiscardScope::TargetOpponent,
            },
        },
    ));
    start.players[1].hand = vec![
        combatant(20, 1, 1, Keywords::default()),
        combatant(21, 1, 1, Keywords::default()),
        combatant(22, 1, 1, Keywords::default()),
    ];
    start.next_object_id = 30;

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
    assert!(state.players[1].pending_discards > 0 || !state.stack.is_empty());
    let state = resolve_all(state);
    assert_eq!(state.players[1].hand.len(), 1);
    assert_eq!(state.players[1].graveyard.len(), 2);
    assert_eq!(state.players[1].pending_discards, 0);
}

#[test]
fn another_creature_enter_watcher_triggers() {
    let mut start = game();
    start.players[0].battlefield.push(card(
        20,
        CardDefinition::Creature {
            oracle_id: "orator".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::AnotherCreatureEnters,
                effect: TriggeredEffect::GainLife { amount: 1 },
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Creature {
            oracle_id: "friend".into(),
            cost: Cost::generic(0),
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
    ));
    start.next_object_id = 30;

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
    let state = resolve_all(state);
    assert_eq!(state.players[0].life, 21);
}

#[test]
fn lifegain_watcher_triggers_when_you_gain_life() {
    let mut start = game();
    start.players[0].battlefield.push(card(
        20,
        CardDefinition::Creature {
            oracle_id: "pridemate".into(),
            cost: Cost::generic(0),
            power: 2,
            toughness: 2,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::YouGainLife,
                effect: TriggeredEffect::AddCounterSelf { count: 1 },
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "heal".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::GainLife { amount: 3 },
        },
    ));
    start.next_object_id = 30;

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
    let state = resolve_all(state);
    assert_eq!(state.players[0].life, 23);
    assert_eq!(
        state.players[0]
            .battlefield
            .iter()
            .find(|object| object.id == 20)
            .unwrap()
            .plus_one,
        1
    );
}

#[test]
fn pump_and_grant_trigger_applies_both_to_the_target() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Creature {
            oracle_id: "guide".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::PumpAndGrant {
                    power: 2,
                    toughness: 2,
                    keyword: Keywords::FLYING,
                    target: TargetKind::Creature,
                },
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    start.players[1]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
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
    let action = state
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
        .expect("the trigger can target the opposing creature");
    let (state, _) = state.apply(1, action).unwrap();
    let state = resolve_all(state);
    let object = state.players[1]
        .battlefield
        .iter()
        .find(|object| object.id == 20)
        .unwrap();
    assert_eq!((object.pump_power, object.pump_toughness), (2, 2));
    assert!(object.granted.contains(Keywords::FLYING));
}

#[test]
fn cant_block_prevents_being_blocked() {
    let mut state = game();
    state.players[0]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
    state.players[1]
        .battlefield
        .push(combatant(21, 2, 2, Keywords::default()));
    state.players[0].battlefield[0].granted = Keywords::CANT_BLOCK;
    state.next_object_id = 30;

    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    assert_eq!(
        state.apply(2, Command::DeclareBlockers { blocks: vec![(21, 20)] }),
        Err(GameError::IllegalAction)
    );
}

#[test]
fn cant_be_blocked_prevents_blocking() {
    let mut state = game();
    state.players[0]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
    state.players[1]
        .battlefield
        .push(combatant(21, 2, 2, Keywords::default()));
    state.players[0].battlefield[0].granted = Keywords::CANT_BE_BLOCKED;
    state.next_object_id = 30;

    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    assert_eq!(
        state.apply(2, Command::DeclareBlockers { blocks: vec![(21, 20)] }),
        Err(GameError::IllegalAction)
    );
}

#[test]
fn clue_token_sacrifices_to_draw_a_card() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "investigate".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::CreateArtifactToken {
                kind: app::game::ArtifactTokenKind::Clue,
                count: 1,
            },
        },
    ));
    start.players[0].library.push(basic_land_card(30, "Forest"));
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
    let state = resolve_all(state);
    let clue = state.players[0]
        .battlefield
        .iter()
        .find(|object| matches!(&object.definition, CardDefinition::Artifact { oracle_id, .. } if oracle_id == "clue"))
        .expect("the clue entered")
        .id;
    let mut state = state;
    state.players[0].mana = vec![ManaColor::Colorless; 2];
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::Activate { permanent, .. } if *permanent == clue))
        .expect("the clue must be activatable");
    let (state, _) = state.apply(1, action).unwrap();
    assert!(state.players[0].hand.iter().any(|object| object.id == 30));
    assert!(!state.players[0].battlefield.iter().any(|object| object.id == clue));
}

fn basic_land_card(id: u64, name: &str) -> CardObject {
    card(
        id,
        CardDefinition::BasicLand {
            oracle_id: format!("basic-{id}"),
            name: name.to_string(),
            mana: ManaColor::Green,
        },
    )
}

#[test]
fn optional_draw_waits_for_the_players_answer() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Creature {
            oracle_id: "oracle".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::MayDraw { cards: 1 },
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    start.players[0].library.push(basic_land_card(30, "Forest"));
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
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.pending_choices.len(), 1);
    let actions = state.legal_actions(1).unwrap();
    assert!(
        actions
            .iter()
            .any(|command| matches!(command, Command::AnswerChoice { accept: false }))
    );
    let decline = actions
        .into_iter()
        .find(|command| matches!(command, Command::AnswerChoice { accept: false }))
        .unwrap();
    let (state, _) = state.apply(1, decline).unwrap();
    assert!(state.pending_choices.is_empty());
    assert!(state.players[0].hand.is_empty());
    assert_eq!(state.players[0].library.len(), 1);
}

#[test]
fn costs_pay_colored_pips_before_generic_mana() {
    let cost = Cost::parse("{4}{G}{G}").unwrap();
    assert_eq!(cost.total(), 6);
    assert!(cost.is_affordable(&[ManaColor::Green; 6]));
    assert!(!cost.is_affordable(&[ManaColor::Red; 6]));

    let mut pool = vec![
        ManaColor::Red,
        ManaColor::Red,
        ManaColor::Green,
        ManaColor::Green,
        ManaColor::Green,
        ManaColor::Green,
        ManaColor::Green,
    ];
    assert!(cost.pay(&mut pool));
    assert_eq!(pool, vec![ManaColor::Red]);
    assert!(Cost::parse("{W/U}").is_some());
}

#[test]
fn an_audited_card_plays_through_the_engine_from_the_library() {
    const HILL_GIANT: &str = "b69315cc-c230-4704-9d66-411f624f3e49";
    let seats: &[&[&str]] = &[&[HILL_GIANT], &[]];
    let mut start = Game::from_library(7, seats, 1).unwrap();
    assert_eq!(start.players[0].hand.len(), 1);
    start.players[0].mana = vec![ManaColor::Green; 6];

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
    assert!(state.players[0].mana.is_empty());
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.players[0].life, 20);
    assert_eq!(state.stack.len(), 1);

    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, events) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.players[0].life, 23);
    assert!(events.contains(&Event::LifeGained { player: 1, amount: 3 }));
}

#[test]
fn bounce_and_tap_move_and_tap_the_targeted_permanent() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "bounce".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Bounce {
                target: TargetKind::Creature,
            },
        },
    ));
    start.players[1]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
    start.next_object_id = 100;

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
    let mut state = resolve_all(state);
    assert!(state.players[1].battlefield.is_empty());
    assert!(state.players[1].hand.iter().any(|object| object.id == 20));

    state.players[0].hand.push(card(
        2,
        CardDefinition::Spell {
            oracle_id: "tap".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Tap {
                target: TargetKind::Creature,
            },
        },
    ));
    state.players[1]
        .battlefield
        .push(combatant(21, 2, 2, Keywords::default()));
    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 2,
                target: Some(Target::Permanent(21)),
                x: None,
            },
        )
        .unwrap();
    let state = resolve_all(state);
    let tapped = state.players[1]
        .battlefield
        .iter()
        .find(|object| object.id == 21)
        .unwrap();
    assert!(tapped.tapped);
}

#[test]
fn nonland_permanent_targets_exclude_lands_but_include_creatures() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "bounce-nonland".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Bounce {
                target: TargetKind::NonlandPermanent,
            },
        },
    ));
    start.players[1]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
    start.players[1].battlefield.push(card(
        21,
        CardDefinition::BasicLand {
            oracle_id: "island".into(),
            name: "Island".into(),
            mana: ManaColor::Blue,
        },
    ));
    start.next_object_id = 100;

    let actions = start.legal_actions(1).unwrap();
    assert!(actions.contains(&Command::CastSpell {
        card: 1,
        target: Some(Target::Permanent(20)),
        x: None,
    }));
    assert!(!actions.contains(&Command::CastSpell {
        card: 1,
        target: Some(Target::Permanent(21)),
        x: None,
    }));
    assert_eq!(
        start.apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(21)),
                x: None,
            },
        ),
        Err(GameError::IllegalAction)
    );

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
    let state = resolve_all(state);
    assert!(state.players[1].battlefield.iter().all(|object| object.id != 20));
    assert!(state.players[1].hand.iter().any(|object| object.id == 20));
    assert!(state.players[1].battlefield.iter().any(|object| object.id == 21));
}

#[test]
fn player_targeted_spells_draw_and_change_life() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[1].library.push(card(
        30,
        CardDefinition::BasicLand {
            oracle_id: "drawn-land".into(),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    ));
    start.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "draw-for-target".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::DrawToTarget { cards: 1 },
        },
    ));
    start.next_object_id = 100;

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
    let mut state = resolve_all(state);
    assert_eq!(state.players[1].hand.len(), 1);
    assert!(state.players[1].library.is_empty());

    state.players[0].hand.push(card(
        2,
        CardDefinition::Spell {
            oracle_id: "drain".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::LifeToTarget { amount: 3, gain: false },
        },
    ));
    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 2,
                target: Some(Target::Player(2)),
                x: None,
            },
        )
        .unwrap();
    let state = resolve_all(state);
    assert_eq!(state.players[1].life, 17);
}

#[test]
fn compound_spell_resolves_its_effects_in_order() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::CompoundSpell {
            oracle_id: "revitalize".into(),
            cost: Cost::generic(0),
            effects: vec![SpellEffect::GainLife { amount: 3 }, SpellEffect::Draw { cards: 1 }],
        },
    ));
    start.players[0].library.push(card(
        30,
        CardDefinition::BasicLand {
            oracle_id: "drawn-land".into(),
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
    let state = resolve_all(state);
    assert_eq!(state.players[0].life, 23);
    assert_eq!(state.players[0].hand.len(), 1);
    assert!(
        state.players[0]
            .graveyard
            .iter()
            .any(|object| matches!(object.definition, CardDefinition::CompoundSpell { .. }))
    );
}

#[laravel::test]
async fn persistence_compare_and_update_guards_revision_and_owner(
    _app: laravel::foundation::Application,
) -> laravel::Result<()> {
    use app::models::AuthoritativeGame;
    use app::services::authoritative_games::save_if_revision;
    use laravel::model::create;

    let initial = game();
    let row = create!(AuthoritativeGame {
        owner_id: 123_i64,
        table_code: None,
        revision: 0_i64,
        state_json: serde_json::to_string(&initial).unwrap(),
    })
    .await?;
    let (next, _) = initial.apply_at_revision(1, 0, Command::PlayLand { card: 1 }).unwrap();
    assert!(!save_if_revision(row.id, 999, 0, &next).await?);
    assert!(save_if_revision(row.id, 123, 0, &next).await?);
    assert!(!save_if_revision(row.id, 123, 0, &next).await?);
    let stored = AuthoritativeGame::query().find(row.id).await?.unwrap();
    assert_eq!(stored.revision, 1);
    assert_eq!(serde_json::from_str::<Game>(&stored.state_json).unwrap(), next);
    Ok(())
}

#[test]
fn replay_is_deterministic_and_round_trips() {
    let state = game();
    let command = Command::PlayLand { card: 1 };
    assert_eq!(state.apply(1, command.clone()), state.apply(1, command));
    let json = serde_json::to_string(&state).unwrap();
    assert_eq!(serde_json::from_str::<Game>(&json).unwrap(), state);
}

#[test]
fn land_aura_grants_mana_and_runs_its_enter_trigger() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0].battlefield.push(card(
        20,
        CardDefinition::BasicLand {
            oracle_id: "forest".into(),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    ));
    state.players[0].hand.push(card(
        1,
        CardDefinition::Aura {
            oracle_id: "wild-growth".into(),
            cost: Cost::generic(0),
            pump_power: 0,
            pump_toughness: 0,
            keywords: Keywords::default(),
            target: AuraTarget::Land,
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::GainLife { amount: 3 },
            }],
            grant: Some(ActivatedAbility {
                tap: true,
                sacrifice: false,
                mana: None,
                effects: vec![ActivatedEffect::AddMana {
                    amount: 1,
                    kind: ManaKind::AnyColor,
                }],
                discard: false,
                sacrifice_other: false,
            }),
            activated: vec![],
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
                    card: 1,
                    target: Some(Target::Permanent(20)),
                    x: None
                }
            )
        })
        .expect("the land aura must be castable");
    let (state, _) = state.apply(1, action).unwrap();
    let state = resolve_all(state);
    assert_eq!(state.players[0].life, 23);
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::Activate {
                    permanent: 20,
                    ability: 0,
                    mana: Some(ManaColor::Green),
                    target: None,
                    discard: None,
                    sacrifice: None,
                    x: None
                }
            )
        })
        .expect("the aura must grant the land an ability");
    let (next, events) = state.apply(1, action).unwrap();
    assert!(events.iter().any(|event| matches!(
        event,
        Event::ManaAdded {
            player: 1,
            color: ManaColor::Green
        }
    )));
    assert_eq!(next.players[0].mana, vec![ManaColor::Green]);
    assert!(
        next.players[0]
            .battlefield
            .iter()
            .find(|object| object.id == 20)
            .unwrap()
            .tapped
    );
}

#[test]
fn non_aura_enchantment_anthem_buffs_creatures() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
    state.players[0].hand.push(card(
        1,
        CardDefinition::Enchantment {
            oracle_id: "anthem".into(),
            cost: Cost::generic(0),
            static_anthem: Some((1, 1)),
            static_keywords: Keywords::default(),
            static_include_self: true,
            triggers: vec![],
        },
    ));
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
    let state = resolve_all(state);
    assert!(
        state.players[0]
            .battlefield
            .iter()
            .any(|object| matches!(object.definition, CardDefinition::Enchantment { .. }))
    );
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    let (state, _) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert_eq!(state.players[1].life, 17);
}

#[test]
fn optional_trigger_waits_for_the_choice_and_can_be_declined() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0].hand.push(card(
        1,
        CardDefinition::Creature {
            oracle_id: "benefactor".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::MayGainLife { amount: 2 },
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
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
    let mut state = state;
    for _ in 0..4 {
        if !state.pending_choices.is_empty() {
            break;
        }
        state = state.apply(state.priority, Command::PassPriority).unwrap().0;
    }
    assert_eq!(state.pending_choices.len(), 1);
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: false }).unwrap();
    assert_eq!(state.players[0].life, 20);
}

#[test]
fn optional_targeted_trigger_chooses_a_target_then_applies_on_accept() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[1].battlefield.push(card(
        30,
        CardDefinition::Artifact {
            oracle_id: "relic".into(),
            cost: Cost::generic(0),
            activated: vec![],
            triggers: vec![],
        },
    ));
    state.players[0].hand.push(card(
        1,
        CardDefinition::Creature {
            oracle_id: "sage".into(),
            cost: Cost::generic(0),
            power: 2,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::MaySpell(SpellEffect::Destroy {
                    target: TargetKind::Artifact,
                }),
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::CastSpell { card: 1, .. }))
        .expect("the creature must be castable");
    let (state, _) = state.apply(1, action).unwrap();
    let state = resolve_all(state);
    assert!(state.players[1].graveyard.iter().any(|object| object.id == 30));
    assert!(
        state.players[0]
            .battlefield
            .iter()
            .any(|object| matches!(object.definition, CardDefinition::Creature { .. }))
    );
}

#[test]
fn destroying_a_creature_runs_its_dies_triggers() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0].battlefield.push(card(
        20,
        CardDefinition::Creature {
            oracle_id: "mourner".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::Dies,
                effect: TriggeredEffect::Draw { cards: 1 },
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    state.players[0].library.push(card(
        40,
        CardDefinition::BasicLand {
            oracle_id: "forest".into(),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    ));
    state.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "doom".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Destroy {
                target: TargetKind::Creature,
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
                    card: 1,
                    target: Some(Target::Permanent(20)),
                    x: None
                }
            )
        })
        .expect("the removal spell must be castable");
    let (state, _) = state.apply(1, action).unwrap();
    let state = resolve_all(state);
    assert_eq!(state.players[0].library.len(), 0);
    assert!(state.players[0].hand.iter().any(|object| object.id == 40));
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 20));
}

#[test]
fn blood_token_activation_discards_and_sacrifices_itself() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "blood-maker".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::CreateArtifactToken {
                kind: ArtifactTokenKind::Blood,
                count: 1,
            },
        },
    ));
    state.players[0].library.push(card(
        60,
        CardDefinition::BasicLand {
            oracle_id: "forest".into(),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    ));
    state.players[0].mana = vec![ManaColor::Colorless];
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
    let mut state = resolve_all(state);
    let blood_id = state.players[0]
        .battlefield
        .iter()
        .find(|object| {
            matches!(
                &object.definition,
                CardDefinition::Artifact { oracle_id, .. } if oracle_id == "blood"
            )
        })
        .expect("the blood token must enter")
        .id;
    state.players[0].hand.push(card(
        70,
        CardDefinition::BasicLand {
            oracle_id: "discard-me".into(),
            name: "Island".into(),
            mana: ManaColor::Blue,
        },
    ));
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::Activate {
                    permanent: id,
                    discard: Some(70),
                    ..
                } if *id == blood_id
            )
        })
        .expect("the blood ability must be activatable with a discard");
    let (state, events) = state.apply(1, action).unwrap();
    assert!(events.contains(&Event::Discarded { player: 1, object: 70 }));
    assert_eq!(state.players[0].life, 20);
    assert!(state.players[0].hand.iter().any(|object| object.id == 60));
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 70));
    assert!(!state.players[0].battlefield.iter().any(|object| object.id == blood_id));
}

#[test]
fn sacrifice_another_creature_is_an_activation_cost() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0].battlefield.push(card(
        20,
        CardDefinition::Creature {
            oracle_id: "devourer".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![],
            activated: vec![ActivatedAbility {
                tap: false,
                sacrifice: false,
                discard: false,
                sacrifice_other: true,
                mana: None,
                effects: vec![ActivatedEffect::Draw { cards: 1 }],
            }],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    state.players[0]
        .battlefield
        .push(combatant(21, 1, 1, Keywords::default()));
    state.players[0].library.push(card(
        60,
        CardDefinition::BasicLand {
            oracle_id: "forest".into(),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    ));
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::Activate {
                    permanent: 20,
                    sacrifice: Some(21),
                    ..
                }
            )
        })
        .expect("the sacrifice ability must offer the other creature");
    let (state, _) = state.apply(1, action).unwrap();
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 21));
    assert!(state.players[0].battlefield.iter().any(|object| object.id == 20));
    assert!(state.players[0].hand.iter().any(|object| object.id == 60));
}

#[test]
fn counter_unless_pays_counters_when_the_controller_declines() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "tax".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::CounterUnlessPays {
                amount: 2,
                target: TargetKind::Spell,
            },
        },
    ));
    let dummy = CardObject {
        id: 50,
        definition: CardDefinition::Spell {
            oracle_id: "threat".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Draw { cards: 1 },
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
    };
    state.stack.push(StackEntry::Spell(app::game::StackSpell {
        flashback: false,
        controller: 2,
        card: dummy,
        target: None,
        mode: None,
        x: 0,
    }));
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::CastSpell {
                    card: 1,
                    target: Some(Target::StackSpell(50)),
                    x: None
                }
            )
        })
        .expect("the counter spell must target the spell on the stack");
    let (state, _) = state.apply(1, action).unwrap();
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.pending_choices.len(), 1);
    assert_eq!(state.pending_choices[0].player, 2);
    let (state, _) = state.apply(2, Command::AnswerChoice { accept: false }).unwrap();
    assert!(!state.stack.iter().any(|entry| matches!(
        entry,
        StackEntry::Spell(spell) if spell.card.id == 50
    )));
    assert!(state.players[1].graveyard.iter().any(|object| object.id == 50));
}

#[test]
fn counter_unless_pays_lets_the_controller_pay_to_keep_the_spell() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "tax".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::CounterUnlessPays {
                amount: 2,
                target: TargetKind::Spell,
            },
        },
    ));
    state.players[1].mana = vec![ManaColor::Colorless, ManaColor::Colorless];
    let dummy = CardObject {
        id: 50,
        definition: CardDefinition::Spell {
            oracle_id: "threat".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Draw { cards: 1 },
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
    };
    state.stack.push(StackEntry::Spell(app::game::StackSpell {
        flashback: false,
        controller: 2,
        card: dummy,
        target: None,
        mode: None,
        x: 0,
    }));
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| {
            matches!(
                command,
                Command::CastSpell {
                    card: 1,
                    target: Some(Target::StackSpell(50)),
                    x: None
                }
            )
        })
        .expect("the counter spell must target the spell on the stack");
    let (state, _) = state.apply(1, action).unwrap();
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::AnswerChoice { accept: true }).unwrap();
    assert_eq!(state.players[1].mana.len(), 0);
    assert!(state.stack.iter().any(|entry| matches!(
        entry,
        StackEntry::Spell(spell) if spell.card.id == 50
    )));
}

#[test]
fn reanimation_returns_a_creature_card_with_a_new_identity() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0].graveyard.push(card(
        60,
        CardDefinition::Creature {
            oracle_id: "returned".into(),
            cost: Cost::generic(0),
            power: 2,
            toughness: 2,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::Draw { cards: 1 },
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    state.players[0].library.push(card(
        61,
        CardDefinition::BasicLand {
            oracle_id: "forest".into(),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    ));
    state.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "raise".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::ReturnGraveyardToBattlefield {
                target: TargetKind::GraveyardCreatureCard,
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
                    card: 1,
                    target: Some(Target::GraveyardCard(60)),
                    x: None
                }
            )
        })
        .expect("the reanimation spell must be castable");
    let (state, _) = state.apply(1, action).unwrap();
    let state = resolve_all(state);
    assert!(!state.players[0].graveyard.iter().any(|object| object.id == 60));
    let returned = state.players[0]
        .battlefield
        .iter()
        .find(|object| {
            matches!(
                &object.definition,
                CardDefinition::Creature { oracle_id, .. } if oracle_id == "returned"
            )
        })
        .expect("the creature must return to the battlefield");
    assert_ne!(returned.id, 60);
    assert_eq!(returned.entered_turn, state.turn);
    assert!(state.players[0].hand.iter().any(|object| object.id == 61));
}

#[test]
fn exile_moves_a_battlefield_creature_to_exile_and_orphans_its_auras() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "exile-creature".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Exile {
                target: TargetKind::Creature,
            },
        },
    ));
    start.players[1]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
    let mut aura = card(
        30,
        CardDefinition::Aura {
            oracle_id: "shackle".into(),
            cost: Cost::generic(0),
            pump_power: 0,
            pump_toughness: 0,
            keywords: Keywords::default(),
            target: AuraTarget::Creature,
            triggers: vec![],
            grant: None,
            activated: vec![],
        },
    );
    aura.attached_to = Some(20);
    start.players[1].battlefield.push(aura);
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
        .expect("the exile spell must target the creature");
    let (state, _) = start.apply(1, action).unwrap();
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, events) = state.apply(2, Command::PassPriority).unwrap();

    assert!(state.stack.is_empty());
    assert!(events.contains(&Event::Exiled { player: 2, object: 20 }));
    assert!(state.players[1].battlefield.is_empty());
    assert!(!state.players[1].graveyard.iter().any(|object| object.id == 20));
    assert_eq!(state.players[1].exile.len(), 1);
    assert_eq!(state.players[1].exile[0].id, 20);
    // The aura's host left, so the existing cleanup moves it to the graveyard.
    assert!(events.contains(&Event::AuraDestroyed { player: 2, object: 30 }));
    assert!(state.players[1].graveyard.iter().any(|object| object.id == 30));
}

#[test]
fn exile_moves_a_graveyard_card_to_its_owners_exile() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "exile-graveyard".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Exile {
                target: TargetKind::GraveyardCreatureCard,
            },
        },
    ));
    start.players[0]
        .graveyard
        .push(combatant(20, 2, 2, Keywords::default()));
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
                    target: Some(Target::GraveyardCard(20)),
                    x: None
                }
            )
        })
        .expect("the exile spell must target the graveyard card");
    let (state, _) = start.apply(1, action).unwrap();
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, events) = state.apply(2, Command::PassPriority).unwrap();

    assert!(events.contains(&Event::Exiled { player: 1, object: 20 }));
    assert!(!state.players[0].graveyard.iter().any(|object| object.id == 20));
    assert_eq!(state.players[0].exile.len(), 1);
    assert_eq!(state.players[0].exile[0].id, 20);
}

#[test]
fn player_view_exposes_every_players_exile() {
    let mut state = game();
    state.players[0].exile.push(combatant(20, 2, 2, Keywords::default()));
    state.players[1].exile.push(combatant(21, 1, 1, Keywords::default()));

    let view = state.view_for(2).unwrap();
    assert_eq!(view.players[0].exile.len(), 1);
    assert_eq!(view.players[0].exile[0].id, 20);
    assert_eq!(view.players[1].exile.len(), 1);
    assert_eq!(view.players[1].exile[0].id, 21);
}

#[test]
fn illegal_exile_targeting_does_not_mutate_state() {
    let mut start = game();
    start.players[0].hand.clear();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "exile-creature".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Exile {
                target: TargetKind::Creature,
            },
        },
    ));
    start.players[0].hand.push(card(
        2,
        CardDefinition::Spell {
            oracle_id: "exile-graveyard".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Exile {
                target: TargetKind::GraveyardCard,
            },
        },
    ));
    start.players[1]
        .battlefield
        .push(combatant(20, 2, 2, Keywords::default()));
    start.players[0]
        .graveyard
        .push(combatant(21, 1, 1, Keywords::default()));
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
                target: Some(Target::GraveyardCard(21)),
                x: None
            }
        ),
        Err(GameError::IllegalAction)
    );
    assert_eq!(
        start.apply(
            1,
            Command::CastSpell {
                card: 2,
                target: Some(Target::Permanent(20)),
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
    assert_eq!(start, before);
}

#[test]
fn draw_and_artifact_entry_watchers_fire() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0].battlefield.push(card(
        20,
        CardDefinition::Creature {
            oracle_id: "watcher".into(),
            cost: Cost::generic(0),
            power: 0,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![
                TriggeredAbility {
                    when: TriggerEvent::YouDraw,
                    effect: TriggeredEffect::GainLife { amount: 1 },
                },
                TriggeredAbility {
                    when: TriggerEvent::ArtifactEnters,
                    effect: TriggeredEffect::DamageEachOpponent { amount: 1 },
                },
            ],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    state.players[0].hand.push(card(
        1,
        CardDefinition::Artifact {
            oracle_id: "trinket".into(),
            cost: Cost::generic(0),
            activated: vec![],
            triggers: vec![],
        },
    ));
    state.players[0].hand.push(card(
        2,
        CardDefinition::Spell {
            oracle_id: "insight".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Draw { cards: 1 },
        },
    ));
    state.players[0].library.push(card(
        60,
        CardDefinition::BasicLand {
            oracle_id: "forest".into(),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    ));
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
    let state = resolve_all(state);
    assert_eq!(state.players[1].life, 19);
    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 2,
                target: None,
                x: None,
            },
        )
        .unwrap();
    let state = resolve_all(state);
    assert_eq!(state.players[0].life, 21);
}

#[test]
fn typed_spell_cast_and_attack_watchers_fire() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0].battlefield.push(card(
        20,
        CardDefinition::Creature {
            oracle_id: "watcher".into(),
            cost: Cost::generic(0),
            power: 0,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![
                TriggeredAbility {
                    when: TriggerEvent::CreatureSpellCast,
                    effect: TriggeredEffect::AddCounterSelf { count: 1 },
                },
                TriggeredAbility {
                    when: TriggerEvent::YouAttack,
                    effect: TriggeredEffect::GainLife { amount: 1 },
                },
            ],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    state.players[0].hand.push(card(
        1,
        CardDefinition::Creature {
            oracle_id: "bear".into(),
            cost: Cost::generic(0),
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
    ));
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
    let state = resolve_all(state);
    assert_eq!(
        state.players[0]
            .battlefield
            .iter()
            .find(|object| object.id == 20)
            .unwrap()
            .plus_one,
        1
    );
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    let state = resolve_all(state);
    assert_eq!(state.players[0].life, 21);
}

#[test]
fn any_other_creature_enters_watcher_gains_life() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0].battlefield.push(card(
        20,
        CardDefinition::Creature {
            oracle_id: "attendant".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::CreatureEntersAnyOther,
                effect: TriggeredEffect::GainLife { amount: 1 },
            }],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    ));
    state.players[0].hand.push(card(
        1,
        CardDefinition::Creature {
            oracle_id: "friend".into(),
            cost: Cost::generic(0),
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
    ));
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
    let state = resolve_all(state);
    assert_eq!(state.players[0].life, 21);
}

#[test]
fn scry_and_surveil_one_move_the_top_card() {
    let mut state = game();
    state.next_object_id = 100;
    state.players[0].hand.clear();
    state.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "scry".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Scry { count: 1 },
        },
    ));
    state.players[0].hand.push(card(
        2,
        CardDefinition::Spell {
            oracle_id: "surveil".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Surveil { count: 1 },
        },
    ));
    state.players[0].library.push(card(
        61,
        CardDefinition::BasicLand {
            oracle_id: "island".into(),
            name: "Island".into(),
            mana: ManaColor::Blue,
        },
    ));
    state.players[0].library.push(card(
        60,
        CardDefinition::BasicLand {
            oracle_id: "forest".into(),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    ));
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
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.pending_choices.len(), 1);
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: false }).unwrap();
    assert_eq!(state.players[0].library.first().unwrap().id, 60);
    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 2,
                target: None,
                x: None,
            },
        )
        .unwrap();
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: false }).unwrap();
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 61));
}

#[test]
fn lethal_damage_finishes_the_game_and_stops_actions() {
    let mut state = combat_state(combatant(20, 2, 2, Keywords::default()), None);
    state.players[1].life = 2;
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    let (state, events) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert_eq!(state.players[1].life, 0);
    assert!(events.contains(&Event::DamagedPlayer { player: 2, amount: 2 }));
    assert!(state.finished);
}

#[test]
fn finished_game_has_no_legal_actions() {
    let mut state = combat_state(combatant(20, 2, 2, Keywords::default()), None);
    state.players[1].life = 2;
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    let (state, _) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert!(state.finished);
    assert!(state.legal_actions(1).unwrap().is_empty());
    assert!(state.legal_actions(2).unwrap().is_empty());
}

#[test]
fn finished_game_rejects_further_commands_without_mutation() {
    let mut state = combat_state(combatant(20, 2, 2, Keywords::default()), None);
    state.players[1].life = 2;
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    let (state, _) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert!(state.finished);
    let before = state.clone();
    assert_eq!(state.apply(1, Command::PassPriority), Err(GameError::IllegalAction));
    assert_eq!(state, before);
}

#[test]
fn nonlethal_damage_does_not_finish_the_game() {
    let state = combat_state(combatant(20, 2, 2, Keywords::default()), None);
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    let (state, _) = state.apply(2, Command::DeclareBlockers { blocks: vec![] }).unwrap();
    assert_eq!(state.players[1].life, 18);
    assert!(!state.finished);
}

fn x_damage_spell(cost: Cost) -> CardDefinition {
    CardDefinition::Spell {
        oracle_id: "x-damage".into(),
        cost,
        effect: SpellEffect::DamageX {
            target: TargetKind::Any,
        },
    }
}

fn x_game(definition: CardDefinition, mana: Vec<ManaColor>) -> Game {
    let mut state = game();
    state.players[0].hand = vec![card(1, definition)];
    state.players[0].mana = mana;
    state
}

#[test]
fn x_cost_parses_once_and_rejects_multiple_x() {
    let cost = Cost::parse("{X}{R}").unwrap();
    assert_eq!((cost.generic, cost.red, cost.x), (0, 1, 1));
    assert!(Cost::parse("{X}{X}{R}").is_none());
}

#[test]
fn x_spell_casts_at_chosen_value_and_pays_mana() {
    let state = x_game(
        x_damage_spell(Cost::parse("{X}{R}").unwrap()),
        vec![
            ManaColor::Red,
            ManaColor::Colorless,
            ManaColor::Colorless,
            ManaColor::Colorless,
        ],
    );
    let legal = state.legal_actions(1).unwrap();
    for x in 0..=3 {
        assert!(legal.contains(&Command::CastSpell {
            card: 1,
            target: Some(Target::Player(2)),
            x: Some(x),
        }));
    }
    assert_eq!(
        state.apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Player(2)),
                x: Some(4),
            }
        ),
        Err(GameError::IllegalAction)
    );

    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Player(2)),
                x: Some(3),
            },
        )
        .unwrap();
    assert!(state.players[0].mana.is_empty());
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.players[1].life, 17);
}

#[test]
fn x_equal_to_zero_is_legal_and_deals_no_damage() {
    let state = x_game(
        x_damage_spell(Cost::parse("{X}{R}").unwrap()),
        vec![ManaColor::Red, ManaColor::Colorless, ManaColor::Colorless],
    );
    let legal = state.legal_actions(1).unwrap();
    let zero = Command::CastSpell {
        card: 1,
        target: Some(Target::Player(2)),
        x: Some(0),
    };
    assert!(legal.contains(&zero));

    let (state, _) = state.apply(1, zero).unwrap();
    assert_eq!(state.players[0].mana, vec![ManaColor::Colorless, ManaColor::Colorless]);
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.players[1].life, 20);
}

#[test]
fn draw_x_draws_the_chosen_number_of_cards() {
    let mut state = x_game(
        CardDefinition::Spell {
            oracle_id: "x-draw".into(),
            cost: Cost::parse("{X}{R}").unwrap(),
            effect: SpellEffect::DrawX,
        },
        vec![ManaColor::Red, ManaColor::Colorless, ManaColor::Colorless],
    );
    state.players[0].library = vec![
        card(
            20,
            CardDefinition::BasicLand {
                oracle_id: "island".into(),
                name: "Island".into(),
                mana: ManaColor::Blue,
            },
        ),
        card(
            21,
            CardDefinition::BasicLand {
                oracle_id: "forest".into(),
                name: "Forest".into(),
                mana: ManaColor::Green,
            },
        ),
    ];
    state.next_object_id = 100;
    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: None,
                x: Some(2),
            },
        )
        .unwrap();
    assert!(state.players[0].mana.is_empty());
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.players[0].hand.len(), 2);
    assert!(state.players[0].library.is_empty());
}

#[test]
fn x_survives_serde_round_trip() {
    let command = Command::CastSpell {
        card: 1,
        target: None,
        x: Some(3),
    };
    let json = serde_json::to_string(&command).unwrap();
    assert_eq!(serde_json::from_str::<Command>(&json).unwrap(), command);

    let spell = StackSpell {
        flashback: false,
        controller: 1,
        card: card(1, x_damage_spell(Cost::parse("{X}{R}").unwrap())),
        target: None,
        mode: None,
        x: 3,
    };
    let json = serde_json::to_string(&spell).unwrap();
    let restored: StackSpell = serde_json::from_str(&json).unwrap();
    assert_eq!(restored, spell);
    assert_eq!(restored.x, 3);
}
