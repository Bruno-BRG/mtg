//! Kicker on an enchantment: the kicked cast is offered only when the kicker is affordable too,
//! and a kicked enchantment resolves onto the battlefield.

use app::game::{CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor, Phase, Player};

const CARD: u64 = 1;

/// An enchantment costing {G} with kicker {1}{G}.
fn kicker_enchantment() -> CardDefinition {
    CardDefinition::Kicker {
        inner: Box::new(CardDefinition::Enchantment {
            oracle_id: "kicker-enchantment".into(),
            cost: Cost::parse("{G}").unwrap(),
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            triggers: vec![],
        }),
        cost: Cost::parse("{1}{G}").unwrap(),
        counters: 0,
        kicked_triggers: vec![],
        kicked_keywords: Keywords::default(),
    }
}

fn game_with_enchantment_in_hand(mana: Vec<ManaColor>) -> Game {
    let hand_card = CardObject {
        id: CARD,
        definition: kicker_enchantment(),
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

#[test]
fn kicked_enchantment_is_offered_only_when_the_kicker_is_affordable_too() {
    let short = game_with_enchantment_in_hand(vec![ManaColor::Green]);
    assert!(
        !short
            .legal_actions(1)
            .unwrap()
            .contains(&Command::CastKicked { card: CARD })
    );

    let enough = game_with_enchantment_in_hand(vec![ManaColor::Green, ManaColor::Green, ManaColor::Colorless]);
    assert!(
        enough
            .legal_actions(1)
            .unwrap()
            .contains(&Command::CastKicked { card: CARD })
    );
}

#[test]
fn kicked_enchantment_resolves_onto_the_battlefield() {
    let state = game_with_enchantment_in_hand(vec![ManaColor::Green, ManaColor::Green, ManaColor::Colorless]);
    let (mut state, _) = state.apply(1, Command::CastKicked { card: CARD }).unwrap();
    for _ in 0..4 {
        if state.stack.is_empty() {
            break;
        }
        let seat = state.priority;
        state = state.apply(seat, Command::PassPriority).unwrap().0;
    }
    assert_eq!(state.players[0].battlefield.len(), 1);
}
