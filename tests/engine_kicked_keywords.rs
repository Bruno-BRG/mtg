//! Keywords a creature has only when kicked: a kicked creature enters with them, and an unkicked
//! one does not.

use app::game::{CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor, Phase, Player};

const CARD: u64 = 1;

/// A 2/2 costing {G} with kicker {1}{G}. Kicked, it enters with flying.
fn flying_when_kicked() -> CardDefinition {
    CardDefinition::Kicker {
        inner: Box::new(CardDefinition::Creature {
            oracle_id: "flying-when-kicked".into(),
            cost: Cost::parse("{G}").unwrap(),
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
        }),
        cost: Cost::parse("{1}{G}").unwrap(),
        counters: 0,
        kicked_triggers: vec![],
        kicked_keywords: Keywords::FLYING,
    }
}

fn game_with_creature_in_hand(mana: Vec<ManaColor>) -> Game {
    let hand_card = CardObject {
        id: CARD,
        definition: flying_when_kicked(),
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

/// The keywords of the creature on the battlefield, which must be exactly one creature.
fn battlefield_keywords(state: &Game) -> Keywords {
    let [creature] = state.players[0].battlefield.as_slice() else {
        panic!("the creature must land on the battlefield");
    };
    match &creature.definition {
        CardDefinition::Creature { keywords, .. } => *keywords,
        other => panic!("expected a creature, found {other:?}"),
    }
}

#[test]
fn kicked_creature_enters_with_the_keywords_its_kicker_grants() {
    let state = game_with_creature_in_hand(vec![ManaColor::Green, ManaColor::Green, ManaColor::Colorless]);
    let (state, _) = state.apply(1, Command::CastKicked { card: CARD }).unwrap();
    let state = resolve(state);

    assert!(battlefield_keywords(&state).contains(Keywords::FLYING));
}

#[test]
fn unkicked_creature_does_not_gain_the_kicked_keywords() {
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

    assert!(!battlefield_keywords(&state).contains(Keywords::FLYING));
}
