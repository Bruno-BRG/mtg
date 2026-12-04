//! Target restrictions "attacking creature" and "creature or planeswalker": only permanents that
//! match are legal targets.

use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Game, Keywords, ManaColor, Phase, Player, SpellEffect, Target,
    TargetKind,
};

const SPELL: u64 = 1;

fn permanent(id: u64, definition: CardDefinition) -> CardObject {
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
        owner: Some(2),
        temporary_control: false,
        is_token: false,
        exiled_by: None,
    }
}

fn creature() -> CardDefinition {
    CardDefinition::Creature {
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
    }
}

fn planeswalker() -> CardDefinition {
    CardDefinition::Planeswalker {
        oracle_id: "walker".into(),
        cost: Cost::parse("{1}{G}").unwrap(),
        loyalty: 3,
        abilities: vec![],
    }
}

/// A {R} spell with the given target restriction: "Deal 1 damage to target ...".
fn damage_spell(target: TargetKind) -> CardDefinition {
    CardDefinition::Spell {
        oracle_id: "damage".into(),
        cost: Cost::parse("{R}").unwrap(),
        effect: SpellEffect::Damage { amount: 1, target },
    }
}

fn game(spell_target: TargetKind, battlefield: Vec<CardObject>, attackers: Vec<u64>) -> Game {
    let hand_card = CardObject {
        id: SPELL,
        definition: damage_spell(spell_target),
        ..permanent(
            SPELL,
            CardDefinition::Unsupported {
                oracle_id: "hand".into(),
            },
        )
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
        combat: Combat {
            attackers,
            ..Combat::default()
        },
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
                mana: vec![ManaColor::Red],
                land_played: false,
                pending_discards: 0,
            },
            Player {
                id: 2,
                life: 20,
                hand: vec![],
                library: vec![],
                battlefield,
                graveyard: vec![],
                exile: vec![],
                mana: vec![],
                land_played: false,
                pending_discards: 0,
            },
        ],
    }
}

fn offered(state: &Game, target: u64) -> bool {
    state.legal_actions(1).unwrap().contains(&Command::CastSpell {
        card: SPELL,
        target: Some(Target::Permanent(target)),
        x: None,
    })
}

#[test]
fn only_attacking_creatures_are_offered_for_an_attacking_creature_restriction() {
    let state = game(
        TargetKind::AttackingCreature,
        vec![permanent(10, creature()), permanent(11, creature())],
        vec![10],
    );
    assert!(offered(&state, 10));
    assert!(!offered(&state, 11));
}

#[test]
fn players_and_planeswalkers_are_offered_but_not_artifacts() {
    let artifact = CardDefinition::Artifact {
        oracle_id: "rock".into(),
        cost: Cost::parse("{2}").unwrap(),
        activated: vec![],
        triggers: vec![],
    };
    let state = game(
        TargetKind::PlayerOrPlaneswalker,
        vec![permanent(12, planeswalker()), permanent(13, artifact)],
        vec![],
    );
    let legal = state.legal_actions(1).unwrap();
    assert!(legal.contains(&Command::CastSpell {
        card: SPELL,
        target: Some(Target::Player(2)),
        x: None,
    }));
    assert!(offered(&state, 12));
    assert!(!offered(&state, 13));
}

#[test]
fn artifacts_and_creatures_are_offered_but_not_enchantments() {
    let artifact = CardDefinition::Artifact {
        oracle_id: "rock".into(),
        cost: Cost::parse("{2}").unwrap(),
        activated: vec![],
        triggers: vec![],
    };
    let enchantment = CardDefinition::Enchantment {
        oracle_id: "ench".into(),
        cost: Cost::parse("{1}").unwrap(),
        static_anthem: None,
        static_keywords: Keywords::default(),
        static_include_self: false,
        triggers: vec![],
    };
    let state = game(
        TargetKind::ArtifactOrCreature,
        vec![
            permanent(10, creature()),
            permanent(15, artifact),
            permanent(16, enchantment),
        ],
        vec![],
    );
    assert!(offered(&state, 10));
    assert!(offered(&state, 15));
    assert!(!offered(&state, 16));
}

#[test]
fn nonblack_creatures_are_offered_and_black_ones_are_not() {
    let black = CardDefinition::Creature {
        oracle_id: "black-bear".into(),
        cost: Cost::parse("{B}").unwrap(),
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
    };
    let state = game(
        TargetKind::NonblackCreature,
        vec![permanent(10, creature()), permanent(14, black)],
        vec![],
    );
    assert!(offered(&state, 10));
    assert!(!offered(&state, 14));
}

#[test]
fn creatures_and_planeswalkers_are_offered_but_not_other_permanents() {
    let artifact = CardDefinition::Artifact {
        oracle_id: "rock".into(),
        cost: Cost::parse("{2}").unwrap(),
        activated: vec![],
        triggers: vec![],
    };
    let state = game(
        TargetKind::CreatureOrPlaneswalker,
        vec![
            permanent(10, creature()),
            permanent(12, planeswalker()),
            permanent(13, artifact),
        ],
        vec![],
    );
    assert!(offered(&state, 10));
    assert!(offered(&state, 12));
    assert!(!offered(&state, 13));
}
