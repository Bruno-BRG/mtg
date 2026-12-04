//! Kicker on creatures: a kicked creature is cast for its cost plus its kicker, and enters with
//! the counters the kicker adds. An unkicked cast enters without them.

use app::game::{CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor, Phase, Player};

const CARD: u64 = 1;

/// A 0/0 creature costing {G} with kicker {1}{G} that adds two +1/+1 counters when kicked.
fn kicker_creature() -> CardDefinition {
    CardDefinition::Kicker {
        inner: Box::new(CardDefinition::Creature {
            oracle_id: "kicker-creature".into(),
            cost: Cost::parse("{G}").unwrap(),
            power: 0,
            toughness: 0,
            keywords: Keywords::default(),
            triggers: vec![],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
        }),
        cost: Cost::parse("{1}{G}").unwrap(),
        counters: 2,
    }
}

fn game_with_creature_in_hand(mana: Vec<ManaColor>) -> Game {
    let hand_card = CardObject {
        id: CARD,
        definition: kicker_creature(),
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
                mana,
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

/// Passes priority until the stack is empty, so the creature spell resolves.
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
fn kicked_creature_enters_with_the_counters_its_kicker_adds() {
    // {G} for the creature, then {1}{G} for the kicker.
    let state = game_with_creature_in_hand(vec![ManaColor::Green, ManaColor::Green, ManaColor::Colorless]);
    let (state, _) = state.apply(1, Command::CastKicked { card: CARD }).unwrap();
    let state = resolve(state);

    assert_eq!(state.players[0].battlefield.len(), 1);
    assert_eq!(state.players[0].battlefield[0].plus_one, 2);
}

#[test]
fn unkicked_creature_enters_without_kicker_counters() {
    let state = game_with_creature_in_hand(vec![ManaColor::Green]);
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

    assert_eq!(state.players[0].battlefield.len(), 1);
    assert_eq!(state.players[0].battlefield[0].plus_one, 0);
}

#[test]
fn kicked_cast_is_offered_only_when_the_kicker_is_affordable_too() {
    let short = game_with_creature_in_hand(vec![ManaColor::Green]);
    assert!(
        !short
            .legal_actions(1)
            .unwrap()
            .contains(&Command::CastKicked { card: CARD })
    );

    let enough = game_with_creature_in_hand(vec![ManaColor::Green, ManaColor::Green, ManaColor::Colorless]);
    assert!(
        enough
            .legal_actions(1)
            .unwrap()
            .contains(&Command::CastKicked { card: CARD })
    );
}
