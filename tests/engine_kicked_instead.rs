//! Kicker spells whose kicked text replaces the normal effect: a kicked cast deals only the kicked
//! amount, and an unkicked cast deals the normal amount.

use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor, Phase, Player, SpellEffect, Target,
    TargetKind,
};

const SPELL: u64 = 1;

/// "Deals 2 damage to target player. Kicker {1}. If this spell was kicked, it deals 4 damage instead."
fn damage_or_kicked_damage() -> CardDefinition {
    CardDefinition::SpellWithCosts {
        oracle_id: "kicked-instead".into(),
        cost: Cost::parse("{R}").unwrap(),
        effect: SpellEffect::Damage {
            amount: 2,
            target: TargetKind::Player,
        },
        kicker: Some(Cost::parse("{1}").unwrap()),
        bonus: Some(SpellEffect::Damage {
            amount: 4,
            target: TargetKind::Player,
        }),
        additional: None,
        instead: true,
    }
}

fn game(mana: Vec<ManaColor>) -> Game {
    let hand_card = CardObject {
        id: SPELL,
        definition: damage_or_kicked_damage(),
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
fn kicked_cast_deals_only_the_kicked_amount() {
    let state = game(vec![ManaColor::Red, ManaColor::Colorless]);
    let (state, _) = state
        .apply(
            1,
            Command::CastSpellWithCosts {
                card: SPELL,
                target: Some(Target::Player(2)),
                x: None,
                kicked: true,
                discard: None,
                sacrifice: None,
            },
        )
        .unwrap();
    let state = resolve(state);

    assert_eq!(state.players[1].life, 16);
}

#[test]
fn unkicked_cast_deals_the_normal_amount() {
    let state = game(vec![ManaColor::Red]);
    let (state, _) = state
        .apply(
            1,
            Command::CastSpellWithCosts {
                card: SPELL,
                target: Some(Target::Player(2)),
                x: None,
                kicked: false,
                discard: None,
                sacrifice: None,
            },
        )
        .unwrap();
    let state = resolve(state);

    assert_eq!(state.players[1].life, 18);
}
