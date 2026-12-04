//! Sagas: chapter I is triggered when the saga enters, each later chapter on its controller's turn
//! start, and the saga is sacrificed once its last chapter has resolved.

use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor, Phase, Player, TriggerEvent,
    TriggeredAbility, TriggeredEffect,
};

const SAGA: u64 = 1;

/// A two-chapter saga for {G}: chapter I gains 3 life, chapter II gains 5 life.
fn two_chapter_saga() -> CardDefinition {
    CardDefinition::Enchantment {
        oracle_id: "two-chapter-saga".into(),
        cost: Cost::parse("{G}").unwrap(),
        static_anthem: None,
        static_keywords: Keywords::default(),
        static_include_self: false,
        triggers: vec![
            TriggeredAbility {
                when: TriggerEvent::Chapter(1),
                effect: TriggeredEffect::GainLife { amount: 3 },
            },
            TriggeredAbility {
                when: TriggerEvent::Chapter(2),
                effect: TriggeredEffect::GainLife { amount: 5 },
            },
        ],
    }
}

fn game_with_saga_in_hand() -> Game {
    let hand_card = CardObject {
        id: SAGA,
        definition: two_chapter_saga(),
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
                mana: vec![ManaColor::Green],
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
    for _ in 0..6 {
        if state.stack.is_empty() {
            break;
        }
        let seat = state.priority;
        state = state.apply(seat, Command::PassPriority).unwrap().0;
    }
    state
}

#[test]
fn saga_runs_each_chapter_on_its_controllers_turns_then_is_sacrificed() {
    let state = game_with_saga_in_hand();
    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: SAGA,
                target: None,
                x: None,
            },
        )
        .unwrap();
    let state = resolve(state);
    assert_eq!(state.players[0].life, 23, "chapter I resolves when the saga enters");
    assert_eq!(state.players[0].battlefield.len(), 1);

    let (state, _) = state.apply(1, Command::EndTurn).unwrap();
    let (state, _) = state.apply(2, Command::EndTurn).unwrap();
    let state = resolve(state);

    assert_eq!(
        state.players[0].life, 28,
        "chapter II resolves on the controller's next turn"
    );
    assert!(
        state.players[0].battlefield.is_empty(),
        "the saga is sacrificed after its last chapter"
    );
    assert_eq!(state.players[0].graveyard.len(), 1);
}
