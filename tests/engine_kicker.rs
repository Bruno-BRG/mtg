//! Kicker on creatures: a kicked creature is cast for its cost plus its kicker, and enters with
//! the counters the kicker adds. Its kicked triggers fire only for a kicked cast.

use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor, Phase, Player, TriggerEvent,
    TriggeredAbility, TriggeredEffect,
};

const CARD: u64 = 1;

/// A 0/0 creature costing {G} with kicker {1}{G}. Kicked, it enters with `counters` +1/+1
/// counters and runs `kicked_triggers`.
fn kicker_creature(counters: u8, kicked_triggers: Vec<TriggeredAbility>) -> CardDefinition {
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
            dynamic_power: None,
            dynamic_toughness: None,
        }),
        cost: Cost::parse("{1}{G}").unwrap(),
        counters,
        kicked_triggers,
        kicked_keywords: Keywords::default(),
    }
}

/// Kicked: "When this creature enters, if it was kicked, you gain 3 life."
fn gain_life_when_kicked() -> Vec<TriggeredAbility> {
    vec![TriggeredAbility {
        when: TriggerEvent::EntersBattlefield,
        effect: TriggeredEffect::GainLife { amount: 3 },
    }]
}

fn game_with_creature_in_hand(definition: CardDefinition, mana: Vec<ManaColor>) -> Game {
    let hand_card = CardObject {
        id: CARD,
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

/// Passes priority until the stack is empty, so the creature spell and its triggers resolve.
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

/// Mana for {G} plus the kicker {1}{G}.
fn kicked_mana() -> Vec<ManaColor> {
    vec![ManaColor::Green, ManaColor::Green, ManaColor::Colorless]
}

#[test]
fn kicked_creature_enters_with_the_counters_its_kicker_adds() {
    let state = game_with_creature_in_hand(kicker_creature(2, vec![]), kicked_mana());
    let (state, _) = state.apply(1, Command::CastKicked { card: CARD }).unwrap();
    let state = resolve(state);

    assert_eq!(state.players[0].battlefield.len(), 1);
    assert_eq!(state.players[0].battlefield[0].plus_one, 2);
}

#[test]
fn unkicked_creature_enters_without_kicker_counters() {
    let state = game_with_creature_in_hand(kicker_creature(2, vec![]), vec![ManaColor::Green]);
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
    let short = game_with_creature_in_hand(kicker_creature(2, vec![]), vec![ManaColor::Green]);
    assert!(
        !short
            .legal_actions(1)
            .unwrap()
            .contains(&Command::CastKicked { card: CARD })
    );

    let enough = game_with_creature_in_hand(kicker_creature(2, vec![]), kicked_mana());
    assert!(
        enough
            .legal_actions(1)
            .unwrap()
            .contains(&Command::CastKicked { card: CARD })
    );
}

#[test]
fn kicked_trigger_fires_only_when_the_creature_was_kicked() {
    let state = game_with_creature_in_hand(kicker_creature(0, gain_life_when_kicked()), kicked_mana());
    let (state, _) = state.apply(1, Command::CastKicked { card: CARD }).unwrap();
    let state = resolve(state);
    assert_eq!(state.players[0].life, 23);

    let state = game_with_creature_in_hand(kicker_creature(0, gain_life_when_kicked()), vec![ManaColor::Green]);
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
    assert_eq!(state.players[0].life, 20);
}
