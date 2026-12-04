//! Flash timing: permanents with flash may be cast whenever their controller has priority.

use app::game::{
    AuraTarget, CardDefinition, CardObject, Combat, Command, Cost, Game, GameError, Keywords, Phase, Player,
    SpellEffect, Target, choose_bot_action,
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

fn empty_game() -> Game {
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

fn creature(id: u64, definition_cost: Cost) -> CardObject {
    card(
        id,
        CardDefinition::Creature {
            oracle_id: format!("creature-{id}"),
            cost: definition_cost,
            power: 2,
            toughness: 2,
            keywords: if definition_cost.cast_keywords.contains(Keywords::FLASH) {
                Keywords::FLASH
            } else {
                Keywords::default()
            },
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

fn flash_creature(id: u64) -> CardObject {
    creature(id, Cost::generic(0).with_flash())
}

fn normal_creature(id: u64) -> CardObject {
    creature(id, Cost::generic(0))
}

/// Passes player 1's priority so player 2 can act on player 1's turn.
fn give_priority_to_player_two(state: Game) -> Game {
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    assert_eq!(state.priority, 2);
    state
}

#[test]
fn flash_creature_is_castable_on_the_opponents_turn() {
    let mut start = empty_game();
    start.players[1].hand.push(flash_creature(1));
    let state = give_priority_to_player_two(start);

    let legal = state.legal_actions(2).unwrap();
    assert!(legal.contains(&Command::CastSpell {
        card: 1,
        target: None,
        x: None
    }));

    let (state, _) = state
        .apply(
            2,
            Command::CastSpell {
                card: 1,
                target: None,
                x: None,
            },
        )
        .unwrap();
    assert_eq!(state.stack.len(), 1);

    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    assert!(state.stack.is_empty());
    assert_eq!(state.players[1].battlefield.len(), 1);
    assert!(matches!(
        state.players[1].battlefield[0].definition,
        CardDefinition::Creature { .. }
    ));
}

#[test]
fn flash_creature_is_castable_with_a_spell_on_the_stack() {
    let mut start = empty_game();
    start.players[0].hand.push(card(
        1,
        CardDefinition::Spell {
            oracle_id: "probe".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Draw { cards: 1 },
        },
    ));
    start.players[1].hand.push(flash_creature(2));
    start.players[1].hand.push(normal_creature(3));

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
    assert_eq!(state.stack.len(), 1);
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    assert_eq!(state.priority, 2);

    let legal = state.legal_actions(2).unwrap();
    assert!(legal.contains(&Command::CastSpell {
        card: 2,
        target: None,
        x: None
    }));
    assert!(!legal.contains(&Command::CastSpell {
        card: 3,
        target: None,
        x: None
    }));

    let (state, _) = state
        .apply(
            2,
            Command::CastSpell {
                card: 2,
                target: None,
                x: None,
            },
        )
        .unwrap();
    assert_eq!(state.stack.len(), 2);
}

#[test]
fn non_flash_creature_is_rejected_at_instant_speed_atomically() {
    let mut start = empty_game();
    start.players[1].hand.push(normal_creature(1));
    let state = give_priority_to_player_two(start);

    let legal = state.legal_actions(2).unwrap();
    assert!(!legal.contains(&Command::CastSpell {
        card: 1,
        target: None,
        x: None
    }));

    let before = state.clone();
    assert_eq!(
        state.apply(
            2,
            Command::CastSpell {
                card: 1,
                target: None,
                x: None
            }
        ),
        Err(GameError::IllegalAction)
    );
    assert_eq!(state, before);
}

fn flash_aura(id: u64) -> CardObject {
    card(
        id,
        CardDefinition::Aura {
            oracle_id: format!("flash-aura-{id}"),
            cost: Cost::generic(0).with_flash(),
            pump_power: 1,
            pump_toughness: 1,
            keywords: Keywords::default(),
            target: AuraTarget::Creature,
            triggers: vec![],
            grant: None,
            activated: vec![],
        },
    )
}

#[test]
fn flash_aura_still_needs_a_legal_target() {
    let mut start = empty_game();
    start.players[1].hand.push(flash_aura(1));
    let state = give_priority_to_player_two(start);

    // No creatures in play, so the aura has no legal target.
    let legal = state.legal_actions(2).unwrap();
    assert!(
        !legal
            .iter()
            .any(|command| matches!(command, Command::CastSpell { card: 1, .. }))
    );

    // A land is not a legal creature target.
    let mut state = state.clone();
    state.players[0].battlefield.push(card(
        40,
        CardDefinition::BasicLand {
            oracle_id: "forest".into(),
            name: "Forest".into(),
            mana: app::game::ManaColor::Green,
        },
    ));
    let legal = state.legal_actions(2).unwrap();
    assert!(!legal.contains(&Command::CastSpell {
        card: 1,
        target: Some(Target::Permanent(40)),
        x: None
    }));

    // Only a creature host is offered.
    state.players[0].battlefield.push(creature(41, Cost::generic(0)));
    let legal = state.legal_actions(2).unwrap();
    assert!(legal.contains(&Command::CastSpell {
        card: 1,
        target: Some(Target::Permanent(41)),
        x: None
    }));

    // A missing target is rejected without mutating the game.
    let before = state.clone();
    assert_eq!(
        state.apply(
            2,
            Command::CastSpell {
                card: 1,
                target: None,
                x: None
            }
        ),
        Err(GameError::IllegalAction)
    );
    assert_eq!(state, before);

    let (state, _) = state
        .apply(
            2,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(41)),
                x: None,
            },
        )
        .unwrap();
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    let aura = state.players[1]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::Aura { .. }))
        .expect("the aura resolves onto the battlefield");
    assert_eq!(aura.attached_to, Some(41));
}

#[test]
fn flash_artifact_and_enchantment_are_castable_at_instant_speed() {
    let mut start = empty_game();
    start.players[1].hand.push(card(
        1,
        CardDefinition::Artifact {
            oracle_id: "flash-relic".into(),
            cost: Cost::generic(0).with_flash(),
            activated: vec![],
            triggers: vec![],
        },
    ));
    start.players[1].hand.push(card(
        2,
        CardDefinition::Enchantment {
            oracle_id: "flash-sigil".into(),
            cost: Cost::generic(0).with_flash(),
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            triggers: vec![],
        },
    ));
    let state = give_priority_to_player_two(start);

    let legal = state.legal_actions(2).unwrap();
    assert!(legal.contains(&Command::CastSpell {
        card: 1,
        target: None,
        x: None
    }));
    assert!(legal.contains(&Command::CastSpell {
        card: 2,
        target: None,
        x: None
    }));

    let (state, _) = state
        .apply(
            2,
            Command::CastSpell {
                card: 1,
                target: None,
                x: None,
            },
        )
        .unwrap();
    let (state, _) = state
        .apply(
            2,
            Command::CastSpell {
                card: 2,
                target: None,
                x: None,
            },
        )
        .unwrap();
    assert_eq!(state.stack.len(), 2);
}

#[test]
fn bot_casts_flash_creature_in_the_opponents_blockers_phase() {
    let mut start = empty_game();
    start.players[0].battlefield.push(creature(20, Cost::generic(0)));
    start.players[1].hand.push(flash_creature(1));

    let (state, _) = start
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .unwrap();
    assert_eq!(state.phase, Phase::Blockers);
    assert_eq!(state.priority, 2);

    let legal = state.legal_actions(2).unwrap();
    assert!(legal.contains(&Command::CastSpell {
        card: 1,
        target: None,
        x: None
    }));
    let view = state.view_for(2).unwrap();
    let action = choose_bot_action(&view, &legal).unwrap();
    assert_eq!(
        action,
        Command::CastSpell {
            card: 1,
            target: None,
            x: None
        }
    );
    assert!(legal.contains(&action));

    // The defender casts the flash creature before declaring blockers.
    let (state, _) = state.apply(2, action).unwrap();
    assert_eq!(state.stack.len(), 1);

    // The attacker no longer receives an illegal DeclareBlockers action while the flash
    // spell is on the stack.
    let (state, _) = state.apply(2, Command::PassPriority).unwrap();
    assert_eq!(state.priority, 1);
    let view = state.view_for(1).unwrap();
    let legal = state.legal_actions(1).unwrap();
    let action = choose_bot_action(&view, &legal).unwrap();
    assert_eq!(action, Command::PassPriority);
    assert!(legal.contains(&action));
}
