//! Dynamic power and toughness: a "star" creature whose power and/or toughness is an
//! [`Amount`] resolved against the current state, for example "Adeline's power is equal to
//! the number of creatures you control" or "its power is equal to the number of cards in
//! your graveyard". Fixed printed P/T stays the default.

use app::game::cards::{Ability, CardDef};
use app::game::{Amount, CardDefinition, CardObject, Combat, Command, Cost, Filter, Game, Keywords, Phase, Player};

const DYNAMIC: u64 = 20;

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

fn creature(id: u64, power: i32, toughness: i32) -> CardObject {
    card(
        id,
        CardDefinition::Creature {
            oracle_id: format!("creature-{id}"),
            cost: Cost::generic(0),
            power,
            toughness,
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

/// A creature whose printed P/T is 1/1, with any dynamic characteristic replacing that
/// printed value.
fn dynamic(power: Option<Amount>, toughness: Option<Amount>) -> CardObject {
    card(
        DYNAMIC,
        CardDefinition::Creature {
            oracle_id: "dynamic-star".into(),
            cost: Cost::generic(0),
            power: 1,
            toughness: 1,
            keywords: Keywords::default(),
            triggers: vec![],
            activated: vec![],
            static_anthem: None,
            static_keywords: Keywords::default(),
            static_include_self: false,
            enters_with_counters: 0,
            dynamic_power: power,
            dynamic_toughness: toughness,
        },
    )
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

fn game() -> Game {
    Game {
        schema_version: 4,
        revision: 0,
        seed: 42,
        active: 1,
        priority: 1,
        consecutive_passes: 0,
        stack: vec![],
        next_object_id: 100,
        turn: 3,
        phase: Phase::Main,
        combat: Combat::default(),
        pending_choices: Vec::new(),
        finished: false,
        delayed: Vec::new(),
        combat_started: false,
        players: vec![player(1), player(2)],
    }
}

/// Player 1 attacks with `attacker`, player 2 declines to block, and combat damage resolves.
fn attack_unblocked(mut state: Game, attacker: u64) -> Game {
    state = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![attacker],
                target: 2,
            },
        )
        .expect("declaring attackers is legal")
        .0;
    state
        .apply(2, Command::DeclareBlockers { blocks: vec![] })
        .expect("declaring no blockers is legal")
        .0
}

#[test]
fn characteristic_abilities_map_to_dynamic_power_and_toughness() {
    const ABILITIES: &[Ability] = &[
        Ability::CharacteristicPower(Amount::CountControlled(Filter::Creature)),
        Ability::CharacteristicToughness(Amount::CardsInYourGraveyard),
    ];
    let definition = CardDef::creature("dynamic-dsl", "Dynamic Test", "{1}{W}", 0, 1, &[], ABILITIES);
    let Some(CardDefinition::Creature {
        power,
        toughness,
        dynamic_power,
        dynamic_toughness,
        ..
    }) = definition.runtime()
    else {
        panic!("a creature with characteristic abilities should have a runtime definition");
    };
    assert_eq!(power, 0);
    assert_eq!(toughness, 1);
    assert_eq!(dynamic_power, Some(Amount::CountControlled(Filter::Creature)));
    assert_eq!(dynamic_toughness, Some(Amount::CardsInYourGraveyard));
}

#[test]
fn power_follows_the_number_of_creatures_you_control() {
    let mut state = game();
    state.players[0]
        .battlefield
        .push(dynamic(Some(Amount::CountControlled(Filter::Creature)), None));
    state.players[0].battlefield.push(creature(21, 1, 1));

    // Both creatures count, including the dynamic one: power 2, so player 2 goes to 18.
    let state = attack_unblocked(state, DYNAMIC);
    assert_eq!(state.players[1].life, 18);
}

#[test]
fn power_updates_when_the_creature_count_changes() {
    let mut state = game();
    state.players[0]
        .battlefield
        .push(dynamic(Some(Amount::CountControlled(Filter::Creature)), None));
    state.players[0].battlefield.push(creature(21, 1, 1));
    state.players[0].battlefield.push(creature(22, 1, 1));

    // Three creatures now: power 3.
    let state = attack_unblocked(state, DYNAMIC);
    assert_eq!(state.players[1].life, 17);
}

#[test]
fn a_dead_creature_no_longer_counts() {
    let mut state = game();
    state.players[0]
        .battlefield
        .push(dynamic(Some(Amount::CountControlled(Filter::Creature)), None));
    state.players[0].battlefield.push(creature(21, 1, 1));
    // A creature that died is in the graveyard, not on the battlefield, so it does not count.
    state.players[0].graveyard.push(creature(22, 1, 1));

    let state = attack_unblocked(state, DYNAMIC);
    assert_eq!(state.players[1].life, 18);
}

#[test]
fn dynamic_toughness_decides_whether_marked_damage_is_lethal() {
    let mut state = game();
    state.players[0]
        .battlefield
        .push(dynamic(None, Some(Amount::CountControlled(Filter::Creature))));
    state.players[0].battlefield.push(creature(21, 1, 1));
    // Toughness 2 with one marked damage survives combat.
    state.players[0].battlefield[0].damage = 1;

    let state = attack_unblocked(state, DYNAMIC);
    assert!(state.players[0].battlefield.iter().any(|object| object.id == DYNAMIC));

    let mut state = game();
    state.players[0]
        .battlefield
        .push(dynamic(None, Some(Amount::CountControlled(Filter::Creature))));
    state.players[0].battlefield.push(creature(21, 1, 1));
    // Toughness 2 with two marked damage dies to the state-based check after combat.
    state.players[0].battlefield[0].damage = 2;

    let state = attack_unblocked(state, DYNAMIC);
    assert!(state.players[0].battlefield.iter().all(|object| object.id != DYNAMIC));
    assert!(state.players[0].graveyard.iter().any(|object| object.id == DYNAMIC));
}

#[test]
fn fixed_power_and_toughness_are_unchanged() {
    let mut state = game();
    state.players[0].battlefield.push(creature(DYNAMIC, 3, 2));

    let state = attack_unblocked(state, DYNAMIC);
    assert_eq!(state.players[1].life, 17);
    assert!(state.players[0].battlefield.iter().any(|object| object.id == DYNAMIC));
}
