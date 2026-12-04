//! "Up to one target": a spell may be cast without its target, and then does nothing. With a
//! target it works as usual.

use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor, Phase, Player, SpellEffect, Target,
    TargetKind,
};

const CARD: u64 = 1;

/// "Up to one target player. Deal 2 damage to that player." for {R}.
fn up_to_one_damage() -> CardDefinition {
    CardDefinition::UpToOneTarget {
        inner: Box::new(CardDefinition::Spell {
            oracle_id: "up-to-one".into(),
            cost: Cost::parse("{R}").unwrap(),
            effect: SpellEffect::Damage {
                amount: 2,
                target: TargetKind::Player,
            },
        }),
    }
}

fn game_with_spell_in_hand() -> Game {
    let hand_card = CardObject {
        id: CARD,
        definition: up_to_one_damage(),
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
    Game {
        schema_version: 4,
        revision: 0,
        seed: 1,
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
        players: vec![
            Player {
                id: 1,
                life: 20,
                hand: vec![hand_card],
                library: vec![],
                battlefield: vec![],
                graveyard: vec![],
                exile: vec![],
                mana: vec![ManaColor::Red],
                land_played: false,
                pending_discards: 0,
            },
            Player {
                id: 2,
                life: 20,
                hand: vec![],
                library: vec![],
                battlefield: vec![],
                graveyard: vec![],
                exile: vec![],
                mana: vec![],
                land_played: false,
                pending_discards: 0,
            },
        ],
    }
}

fn resolve(mut state: Game) -> Game {
    for _ in 0..4 {
        if state.stack.is_empty() {
            break;
        }
        let seat = state.priority;
        state = state.apply(seat, Command::PassPriority).unwrap().0;
    }
    state
}

#[test]
fn spell_is_offered_without_its_target() {
    let state = game_with_spell_in_hand();
    let legal = state.legal_actions(1).unwrap();
    assert!(legal.contains(&Command::CastSpell {
        card: CARD,
        target: None,
        x: None,
    }));
}

#[test]
fn spell_cast_without_a_target_does_nothing() {
    let state = game_with_spell_in_hand();
    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: CARD,
                target: None,
                x: None,
            },
        )
        .unwrap();
    let state = resolve(state);

    assert_eq!(state.players[1].life, 20);
    assert!(state.stack.is_empty());
}

#[test]
fn spell_cast_with_a_target_deals_its_damage() {
    let state = game_with_spell_in_hand();
    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: CARD,
                target: Some(Target::Player(2)),
                x: None,
            },
        )
        .unwrap();
    let state = resolve(state);

    assert_eq!(state.players[1].life, 18);
}
