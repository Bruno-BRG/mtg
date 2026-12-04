//! "Look at the top two cards. Put one into your hand and the other on the bottom": each looked-at
//! card is decided in turn, accepted to hand or declined to the bottom.

use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, DigFilter, Game, Keywords, ManaColor, Phase, Player, SpellEffect,
};

const SPELL: u64 = 1;

fn card(id: u64) -> CardObject {
    CardObject {
        id,
        definition: CardDefinition::Creature {
            oracle_id: format!("library-{id}"),
            cost: Cost::parse("{G}").unwrap(),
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
        tapped: false,
        entered_turn: 0,
        damage: 0,
        pump_power: 0,
        pump_toughness: 0,
        plus_one: 0,
        granted: Keywords::default(),
        attached_to: None,
        owner: Some(1),
        temporary_control: false,
        is_token: false,
        exiled_by: None,
    }
}

fn game() -> Game {
    let hand_card = CardObject {
        id: SPELL,
        definition: CardDefinition::Spell {
            oracle_id: "dig-two".into(),
            cost: Cost::parse("{U}").unwrap(),
            effect: SpellEffect::Dig {
                count: 2,
                filter: DigFilter::Any,
            },
        },
        ..card(SPELL)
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
                // Draws take from the end, so the last card is the top: 42, then 41, then 40.
                library: vec![card(40), card(41), card(42)],
                battlefield: vec![],
                graveyard: vec![],
                exile: vec![],
                mana: vec![ManaColor::Blue],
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
fn accepted_card_goes_to_hand_and_declined_card_goes_to_the_bottom() {
    let state = game();
    let (mut state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: SPELL,
                target: None,
                x: None,
            },
        )
        .unwrap();
    for _ in 0..4 {
        if state.stack.is_empty() {
            break;
        }
        let seat = state.priority;
        state = state.apply(seat, Command::PassPriority).unwrap().0;
    }

    // The top card (42) is decided first: take it.
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: true }).unwrap();
    // Then 41 goes to the bottom.
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: false }).unwrap();

    assert!(state.pending_choices.is_empty());
    assert!(state.players[0].hand.iter().any(|object| object.id == 42));
    assert_eq!(state.players[0].library.first().map(|object| object.id), Some(41));
    assert_eq!(state.players[0].library.last().map(|object| object.id), Some(40));
}
