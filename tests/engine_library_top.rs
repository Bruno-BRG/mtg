//! "Put target creature on top of its owner's library": the permanent leaves the battlefield and
//! becomes the owner's top card, the one a draw takes next.

use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor, Phase, Player, SpellEffect, Target,
    TargetKind,
};

const SPELL: u64 = 1;
const CREATURE: u64 = 10;

fn creature() -> CardObject {
    CardObject {
        id: CREATURE,
        definition: CardDefinition::Creature {
            oracle_id: "bear".into(),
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
        },
        tapped: false,
        entered_turn: 0,
        damage: 0,
        pump_power: 0,
        pump_toughness: 0,
        plus_one: 0,
        granted: Keywords::default(),
        attached_to: None,
        owner: Some(2),
        temporary_control: false,
        is_token: false,
        exiled_by: None,
    }
}

fn game() -> Game {
    let hand_card = CardObject {
        id: SPELL,
        definition: CardDefinition::Spell {
            oracle_id: "put-on-top".into(),
            cost: Cost::parse("{U}").unwrap(),
            effect: SpellEffect::PutOnLibraryTop {
                target: TargetKind::Creature,
            },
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
                mana: vec![ManaColor::Blue],
                land_played: false,
                pending_discards: 0,
            },
            Player {
                id: 2,
                life: 20,
                hand: vec![],
                library: vec![],
                battlefield: vec![creature()],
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
fn targeted_creature_goes_to_the_bottom_of_its_owners_library() {
    let mut state = game();
    let mut existing = creature();
    existing.id = 30;
    state.players[1].library.push(existing);
    state.players[0].hand[0].definition = CardDefinition::Spell {
        oracle_id: "put-on-bottom".into(),
        cost: Cost::parse("{U}").unwrap(),
        effect: SpellEffect::PutOnLibraryBottom {
            target: TargetKind::Creature,
        },
    };

    let (mut state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: SPELL,
                target: Some(Target::Permanent(CREATURE)),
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

    assert_eq!(state.players[1].library.first().map(|object| object.id), Some(CREATURE));
    assert_eq!(state.players[1].library.last().map(|object| object.id), Some(30));
}

#[test]
fn graveyard_card_goes_to_the_top_of_the_casters_library() {
    let mut state = game();
    state.players[0].hand[0].definition = CardDefinition::Spell {
        oracle_id: "put-graveyard-card-on-top".into(),
        cost: Cost::parse("{U}").unwrap(),
        effect: SpellEffect::PutOnLibraryTop {
            target: TargetKind::GraveyardCard,
        },
    };
    let mut card = creature();
    card.id = 20;
    card.owner = Some(1);
    state.players[0].graveyard.push(card);
    state.players[1].battlefield.clear();

    let (mut state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: SPELL,
                target: Some(Target::GraveyardCard(20)),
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

    assert!(!state.players[0].graveyard.iter().any(|object| object.id == 20));
    assert_eq!(state.players[0].library.last().map(|object| object.id), Some(20));
}

#[test]
fn targeted_creature_goes_to_the_top_of_its_owners_library() {
    let state = game();
    let (mut state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: SPELL,
                target: Some(Target::Permanent(CREATURE)),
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

    assert!(state.players[1].battlefield.is_empty());
    assert_eq!(state.players[1].library.last().map(|object| object.id), Some(CREATURE));
}
