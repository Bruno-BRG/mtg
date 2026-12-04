//! Flashback: a card in its owner's graveyard is offered as a cast for its flashback cost,
//! and a card cast that way is exiled instead of going back to the graveyard.

use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor, Phase, Player, SpellEffect,
};

const CARD: u64 = 1;

/// "You gain 3 life. Flashback {1}{U}" with a {U} normal cost.
fn tranquil_spell() -> CardDefinition {
    CardDefinition::Flashback {
        inner: Box::new(CardDefinition::Spell {
            oracle_id: "tranquil".into(),
            cost: Cost::parse("{U}").unwrap(),
            effect: SpellEffect::GainLife { amount: 3 },
        }),
        cost: Cost::parse("{1}{U}").unwrap(),
    }
}

fn game_with_graveyard(mana: Vec<ManaColor>) -> Game {
    let graveyard_card = CardObject {
        id: CARD,
        definition: tranquil_spell(),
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
                hand: vec![],
                library: vec![],
                battlefield: vec![],
                graveyard: vec![graveyard_card],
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

/// Passes priority until the stack is empty, so the flashback spell resolves.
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
fn flashback_card_is_offered_from_the_graveyard_when_its_cost_is_payable() {
    let state = game_with_graveyard(vec![ManaColor::Blue, ManaColor::Colorless]);
    let legal = state.legal_actions(1).unwrap();
    assert!(legal.contains(&Command::CastFlashback {
        card: CARD,
        target: None,
    }));
}

#[test]
fn flashback_is_not_offered_without_its_flashback_cost() {
    let state = game_with_graveyard(vec![ManaColor::Blue]);
    let legal = state.legal_actions(1).unwrap();
    assert!(
        !legal
            .iter()
            .any(|command| matches!(command, Command::CastFlashback { .. }))
    );
}

#[test]
fn flashback_spell_resolves_and_is_exiled_instead_of_going_to_the_graveyard() {
    let state = game_with_graveyard(vec![ManaColor::Blue, ManaColor::Colorless]);
    let (state, _) = state
        .apply(
            1,
            Command::CastFlashback {
                card: CARD,
                target: None,
            },
        )
        .unwrap();
    let state = resolve(state);

    assert_eq!(state.players[0].life, 23);
    assert!(state.players[0].graveyard.is_empty());
    assert_eq!(state.players[0].exile.len(), 1);
    assert!(state.players[0].mana.is_empty(), "the flashback cost must be paid");
}
