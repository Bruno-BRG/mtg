//! "Look at the top N cards. Put one of them into your hand and the rest into your graveyard"
//! and "Look at the top N cards. Reveal a card matching a filter and put it into your hand.
//! Put the rest on the bottom": the destination of the unchosen cards is part of the effect,
//! and a filter restricts which cards may be taken.

use app::game::cards::{Ability, CardDef, Effect, Kind};
use app::game::{
    CardDefinition, CardObject, ChoiceKind, Combat, Command, Cost, DigFilter, DigRest, Game, GameError, Keywords,
    ManaColor, Phase, Player, SpellEffect,
};

const SPELL: u64 = 1;

fn object(id: u64, definition: CardDefinition) -> CardObject {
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
        owner: Some(1),
        temporary_control: false,
        is_token: false,
        exiled_by: None,
    }
}

fn land(id: u64) -> CardObject {
    object(
        id,
        CardDefinition::BasicLand {
            oracle_id: format!("land-{id}"),
            name: "Forest".into(),
            mana: ManaColor::Green,
        },
    )
}

fn creature(id: u64) -> CardObject {
    object(
        id,
        CardDefinition::Creature {
            oracle_id: format!("creature-{id}"),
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
    )
}

fn game(effect: SpellEffect, library: Vec<CardObject>) -> Game {
    let spell = object(
        SPELL,
        CardDefinition::Spell {
            oracle_id: "dig".into(),
            cost: Cost::parse("{U}").unwrap(),
            effect,
        },
    );
    let seat = |id, hand, library| Player {
        id,
        life: 20,
        hand,
        library,
        battlefield: vec![],
        graveyard: vec![],
        exile: vec![],
        mana: vec![ManaColor::Blue],
        land_played: false,
        pending_discards: 0,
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
        players: vec![seat(1, vec![spell], library), seat(2, vec![], vec![])],
    }
}

/// Casts the hand spell and lets it resolve, leaving any pending dig decision queued.
fn cast(state: Game) -> Game {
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
    while !state.stack.is_empty() {
        let seat = state.priority;
        state = state.apply(seat, Command::PassPriority).unwrap().0;
    }
    state
}

fn answer(state: Game, accept: bool) -> Game {
    state.apply(1, Command::AnswerChoice { accept }).unwrap().0
}

fn ids(cards: &[CardObject]) -> Vec<u64> {
    cards.iter().map(|card| card.id).collect()
}

/// The dug cards, ignoring the resolving spell itself (which gets a fresh object id).
fn dug_graveyard(cards: &[CardObject]) -> Vec<u64> {
    ids(cards).into_iter().filter(|id| (40..=43).contains(id)).collect()
}

#[test]
fn graveyard_form_puts_the_chosen_card_into_hand_and_the_rest_into_the_graveyard() {
    // Top card is last: the decisions run 43, 42, 41, 40.
    let state = cast(game(
        SpellEffect::DigToGraveyard {
            count: 4,
            filter: DigFilter::Any,
        },
        vec![land(40), creature(41), land(42), creature(43)],
    ));
    let state = answer(state, false); // 43 -> graveyard
    let state = answer(state, true); // 42 -> hand
    let state = answer(state, false); // 41 -> graveyard
    let state = answer(state, false); // 40 -> graveyard

    assert!(state.pending_choices.is_empty());
    assert_eq!(ids(&state.players[0].hand), vec![42]);
    assert!(state.players[0].library.is_empty());
    // The resolving spell itself is already in the graveyard; the dug cards follow in order.
    assert_eq!(dug_graveyard(&state.players[0].graveyard), vec![43, 41, 40]);
}

#[test]
fn bottom_form_sends_the_rest_to_the_bottom_and_respects_the_filter() {
    // Top card is last: the decisions run 42, 41, 40.
    let state = cast(game(
        SpellEffect::Dig {
            count: 3,
            filter: DigFilter::Creature,
        },
        vec![land(40), creature(41), land(42)],
    ));
    let state = answer(state, false); // 42 (land) -> bottom: library [42, 40, 41]
    let state = answer(state, true); // 41 (creature) -> hand: library [42, 40]
    let state = answer(state, false); // 40 (land) -> bottom: library [40, 42]

    assert!(state.pending_choices.is_empty());
    assert_eq!(ids(&state.players[0].hand), vec![41]);
    assert_eq!(ids(&state.players[0].library), vec![40, 42]);
    assert_eq!(state.players[0].graveyard.len(), 1);
}

#[test]
fn a_filter_that_matches_nothing_leaves_every_card_in_the_library() {
    let state = cast(game(
        SpellEffect::Dig {
            count: 3,
            filter: DigFilter::Creature,
        },
        vec![land(40), land(41), land(42)],
    ));
    // Only "decline" is a legal answer for every looked-at card.
    let state = answer(state, false);
    let state = answer(state, false);
    let state = answer(state, false);

    assert!(state.pending_choices.is_empty());
    assert!(state.players[0].hand.is_empty());
    assert_eq!(ids(&state.players[0].library), vec![40, 41, 42]);
    assert!(dug_graveyard(&state.players[0].graveyard).is_empty());
}

#[test]
fn the_choice_is_a_pending_decision() {
    let state = cast(game(
        SpellEffect::DigToGraveyard {
            count: 4,
            filter: DigFilter::Any,
        },
        vec![land(40), land(41), land(42), land(43)],
    ));

    assert_eq!(state.pending_choices.len(), 1);
    assert!(matches!(
        state.pending_choices[0].kind,
        ChoiceKind::Dig {
            filter: DigFilter::Any,
            rest: DigRest::Graveyard,
        }
    ));
    // Nothing has moved yet: the choice is still open.
    assert_eq!(state.players[0].library.len(), 4);
    assert!(state.players[0].hand.is_empty());
}

#[test]
fn taking_a_card_that_fails_the_filter_is_rejected_atomically() {
    let state = cast(game(
        SpellEffect::DigToGraveyard {
            count: 2,
            filter: DigFilter::Creature,
        },
        vec![land(40), land(41)],
    ));

    // The top card (41) is a land, so accepting it is not a legal action.
    let error = state
        .apply(1, Command::AnswerChoice { accept: true })
        .expect_err("accepting a card that fails the filter must fail");
    assert_eq!(error, GameError::IllegalAction);

    // The rejected command changed nothing.
    assert_eq!(state.pending_choices.len(), 1);
    assert_eq!(ids(&state.players[0].library), vec![40, 41]);
    assert!(state.players[0].hand.is_empty());
    assert_eq!(state.players[0].graveyard.len(), 1);
}

static GRAVEYARD_EFFECTS: &[Effect] = &[Effect::DigToGraveyard {
    count: 4,
    filter: DigFilter::Any,
}];

static GRAVEYARD_ABILITIES: &[Ability] = &[Ability::Spell {
    effect: GRAVEYARD_EFFECTS,
}];

#[test]
fn the_dsl_card_def_maps_to_the_runtime_effect() {
    let card = CardDef {
        rules_id: "test-dig-graveyard",
        name: "Test Dig",
        cost: "{2}{B}",
        kind: Kind::Sorcery,
        keywords: &[],
        abilities: GRAVEYARD_ABILITIES,
    };

    let Some(CardDefinition::Spell {
        effect: SpellEffect::DigToGraveyard { count, filter },
        ..
    }) = card.runtime()
    else {
        panic!("expected the dig-to-graveyard effect");
    };
    assert_eq!(count, 4);
    assert_eq!(filter, DigFilter::Any);
}
