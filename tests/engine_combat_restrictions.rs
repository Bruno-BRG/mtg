//! Combat restrictions on the creature itself: "attacks each combat if able" and
//! "can't attack", enforced when attackers are declared.

use app::game::cards::{CardDef, Keyword, Kind};
use app::game::{CardDefinition, CardObject, Combat, Command, Cost, Game, GameError, Keywords, Phase, Player};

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

fn creature(power: i32, toughness: i32, keywords: Keywords, oracle_id: &str) -> CardDefinition {
    CardDefinition::Creature {
        oracle_id: oracle_id.to_owned(),
        cost: Cost::generic(1),
        power,
        toughness,
        keywords,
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
        seed: 7,
        players: vec![player(1), player(2)],
        active: 1,
        priority: 1,
        consecutive_passes: 0,
        stack: vec![],
        next_object_id: 1000,
        turn: 1,
        phase: Phase::Main,
        combat: Combat::default(),
        pending_choices: vec![],
        finished: false,
        delayed: Vec::new(),
        combat_started: false,
    }
}

fn must_attack() -> Keywords {
    Keywords::default().union(Keywords::ATTACKS_EACH_COMBAT_IF_ABLE)
}

#[test]
fn must_attack_creature_is_required_in_the_declaration() {
    let mut state = game();
    state.players[0]
        .battlefield
        .push(card(20, creature(2, 2, must_attack(), "must-attack")));

    let empty = state.apply(
        1,
        Command::DeclareAttackers {
            attackers: vec![],
            target: 2,
        },
    );
    assert_eq!(empty.unwrap_err(), GameError::IllegalAction);

    let (state, events) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![20],
                target: 2,
            },
        )
        .expect("declaring the required attacker must succeed");
    assert_eq!(state.phase, Phase::Blockers);
    assert!(state.combat.attackers.contains(&20));
    assert!(!events.is_empty());
}

#[test]
fn cant_attack_creature_is_rejected_as_an_attacker() {
    let mut state = game();
    state.players[0].battlefield.push(card(
        21,
        creature(2, 2, Keywords::default().union(Keywords::CANT_ATTACK), "cant-attack"),
    ));

    let rejected = state.apply(
        1,
        Command::DeclareAttackers {
            attackers: vec![21],
            target: 2,
        },
    );
    assert_eq!(rejected.unwrap_err(), GameError::IllegalAction);

    // Rejecting the command left the game untouched: an empty declaration is legal.
    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![],
                target: 2,
            },
        )
        .expect("empty declaration must still succeed");
    assert_eq!(state.phase, Phase::Blockers);
    assert!(state.combat.attackers.is_empty());
}

#[test]
fn tapped_and_summoning_sick_must_attack_creatures_are_not_required() {
    let mut state = game();
    let mut tapped = card(22, creature(2, 2, must_attack(), "must-attack-tapped"));
    tapped.tapped = true;
    state.players[0].battlefield.push(tapped);
    let mut sick = card(23, creature(2, 2, must_attack(), "must-attack-sick"));
    sick.entered_turn = state.turn;
    state.players[0].battlefield.push(sick);

    let (state, _) = state
        .apply(
            1,
            Command::DeclareAttackers {
                attackers: vec![],
                target: 2,
            },
        )
        .expect("no creature is able to attack, so nothing is required");
    assert_eq!(state.phase, Phase::Blockers);
    assert!(state.combat.attackers.is_empty());
}

#[test]
fn legal_actions_offer_a_declaration_that_includes_the_required_attacker() {
    let mut state = game();
    state.players[0]
        .battlefield
        .push(card(24, creature(2, 2, must_attack(), "must-attack")));

    let legal = state.legal_actions(1).unwrap();
    assert!(legal.contains(&Command::DeclareAttackers {
        attackers: vec![24],
        target: 2,
    }));
    assert!(!legal.contains(&Command::DeclareAttackers {
        attackers: vec![],
        target: 2,
    }));
}

#[test]
fn keyword_variants_convert_to_their_runtime_bits() {
    static KEYWORDS: &[Keyword] = &[Keyword::AttacksEachCombatIfAble, Keyword::CantAttack];
    let definition = CardDef {
        rules_id: "combat-restrictions-w12",
        name: "Combat Restrictions",
        cost: "{1}",
        kind: Kind::Creature { power: 1, toughness: 1 },
        keywords: KEYWORDS,
        abilities: &[],
    };
    let CardDefinition::Creature { keywords, .. } = definition.runtime().expect("valid card") else {
        panic!("creature card must convert to a creature");
    };
    assert!(keywords.contains(Keywords::ATTACKS_EACH_COMBAT_IF_ABLE));
    assert!(keywords.contains(Keywords::CANT_ATTACK));
}
