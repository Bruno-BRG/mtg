//! Protection and ward behavior: target legality, damage prevention, blocking and the
//! ward pay-or-counter trigger.

use app::game::cards::{CardDef, Keyword, ProtectionFrom};
use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Game, GameError, Keywords, ManaColor, Phase, Player,
    SpellEffect, StackEntry, Target, TargetKind, TriggeredEffect,
};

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

fn creature(cost: Cost, power: i32, toughness: i32, keywords: Keywords, oracle_id: &str) -> CardDefinition {
    CardDefinition::Creature {
        oracle_id: oracle_id.to_owned(),
        cost,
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

fn spell(cost: Cost, oracle_id: &str, effect: SpellEffect) -> CardDefinition {
    CardDefinition::Spell {
        oracle_id: oracle_id.to_owned(),
        cost,
        effect,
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

fn red() -> Cost {
    Cost {
        red: 1,
        ..Cost::default()
    }
}

fn blue() -> Cost {
    Cost {
        blue: 1,
        ..Cost::default()
    }
}

fn pass_both(state: Game, first: u8, second: u8) -> Game {
    let (state, _) = state
        .apply(first, Command::PassPriority)
        .expect("first pass must succeed");
    let (state, _) = state
        .apply(second, Command::PassPriority)
        .expect("second pass must succeed");
    state
}

#[test]
fn protection_blocks_same_color_targets_but_allows_other_colors() {
    let mut state = game();
    let protected = Keywords::default().union(Keywords::PROTECTION_RED);
    state.players[1]
        .battlefield
        .push(card(10, creature(Cost::generic(1), 2, 2, protected, "protected-red")));
    state.players[1]
        .battlefield
        .push(card(11, creature(Cost::generic(1), 2, 2, Keywords::default(), "plain")));
    state.players[0].hand.push(card(
        1,
        spell(
            red(),
            "red-spell",
            SpellEffect::Damage {
                amount: 3,
                target: TargetKind::Creature,
            },
        ),
    ));
    state.players[0].hand.push(card(
        2,
        spell(
            blue(),
            "blue-spell",
            SpellEffect::Damage {
                amount: 3,
                target: TargetKind::Creature,
            },
        ),
    ));
    state.players[0].mana = vec![ManaColor::Red, ManaColor::Blue];

    let legal = state.legal_actions(1).unwrap();
    assert!(
        !legal.contains(&Command::CastSpell {
            card: 1,
            target: Some(Target::Permanent(10)),
            x: None
        }),
        "a red spell must not be able to target a creature with protection from red"
    );
    assert!(
        legal.contains(&Command::CastSpell {
            card: 1,
            target: Some(Target::Permanent(11)),
            x: None
        }),
        "the red spell still targets an unprotected creature"
    );
    assert!(
        legal.contains(&Command::CastSpell {
            card: 2,
            target: Some(Target::Permanent(10)),
            x: None
        }),
        "a blue spell may target a creature protected from red"
    );

    let untouched = state.clone();
    assert_eq!(
        state.apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(10)),
                x: None
            }
        ),
        Err(GameError::IllegalAction),
        "apply must reject the illegal target atomically"
    );
    assert_eq!(state, untouched);

    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 2,
                target: Some(Target::Permanent(10)),
                x: None,
            },
        )
        .unwrap();
    assert_eq!(state.stack.len(), 1);
}

#[test]
fn protection_prevents_damage_from_sources_of_that_color() {
    let mut state = game();
    let protected = Keywords::default().union(Keywords::PROTECTION_RED);
    state.players[1]
        .battlefield
        .push(card(10, creature(Cost::generic(1), 3, 3, protected, "protected-red")));
    state.players[1]
        .battlefield
        .push(card(11, creature(Cost::generic(1), 3, 3, Keywords::default(), "plain")));
    state.players[0].hand.push(card(
        1,
        spell(red(), "red-sweeper", SpellEffect::DamageAllCreatures { amount: 2 }),
    ));
    state.players[0].mana = vec![ManaColor::Red];

    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: None,
                x: None,
            },
        )
        .unwrap();
    let state = pass_both(state, 1, 2);

    let protected = state.players[1].battlefield.iter().find(|c| c.id == 10).unwrap();
    let plain = state.players[1].battlefield.iter().find(|c| c.id == 11).unwrap();
    assert_eq!(protected.damage, 0, "damage from a red source is prevented");
    assert_eq!(plain.damage, 2, "unprotected creatures still take the damage");
}

#[test]
fn protection_stops_creatures_of_that_color_from_blocking() {
    let mut state = game();
    let protected = Keywords::default().union(Keywords::PROTECTION_RED);
    state.players[0].battlefield.push(card(
        10,
        creature(Cost::generic(1), 2, 2, protected, "protected-attacker"),
    ));
    state.players[1]
        .battlefield
        .push(card(20, creature(red(), 1, 1, Keywords::default(), "red-blocker")));
    state.active = 1;
    state.priority = 2;
    state.phase = Phase::Blockers;
    state.combat = Combat {
        attackers: vec![10],
        target: Some(2),
        blockers: vec![],
        handed_off: true,
    };

    assert_eq!(
        state.apply(2, Command::DeclareBlockers { blocks: vec![(20, 10)] }),
        Err(GameError::IllegalAction),
        "a red creature cannot block a creature with protection from red"
    );

    let mut state = game();
    state.players[0].battlefield.push(card(
        10,
        creature(
            Cost::generic(1),
            2,
            2,
            Keywords::default().union(Keywords::PROTECTION_RED),
            "protected",
        ),
    ));
    state.players[1]
        .battlefield
        .push(card(20, creature(blue(), 1, 1, Keywords::default(), "blue-blocker")));
    state.active = 1;
    state.priority = 2;
    state.phase = Phase::Blockers;
    state.combat = Combat {
        attackers: vec![10],
        target: Some(2),
        blockers: vec![],
        handed_off: true,
    };
    assert!(
        state
            .apply(2, Command::DeclareBlockers { blocks: vec![(20, 10)] })
            .is_ok(),
        "a creature of another color may block"
    );
}

#[test]
fn ward_counters_the_spell_when_the_cost_is_not_paid() {
    let mut state = game();
    state.players[1].battlefield.push(card(
        20,
        creature(Cost::generic(1), 2, 2, Keywords::default().with_ward(2), "warded"),
    ));
    state.players[0].hand.push(card(
        1,
        spell(
            Cost::generic(0),
            "pump-spell",
            SpellEffect::Pump {
                power: 1,
                toughness: 1,
                target: TargetKind::Creature,
            },
        ),
    ));

    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(20)),
                x: None,
            },
        )
        .unwrap();
    assert_eq!(state.stack.len(), 2, "the ward trigger sits above the spell");
    assert!(matches!(
        state.stack.last(),
        Some(StackEntry::Trigger(trigger))
            if matches!(trigger.effect, TriggeredEffect::Spell(SpellEffect::CounterUnlessPays { amount: 2, .. }))
    ));

    let state = pass_both(state, 1, 2);
    assert_eq!(state.stack.len(), 1, "only the targeting spell remains");
    assert_eq!(state.pending_choices.len(), 1);

    let legal = state.legal_actions(1).unwrap();
    assert!(legal.contains(&Command::AnswerChoice { accept: false }));
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: false }).unwrap();
    assert!(state.stack.is_empty(), "declining to pay counters the spell");
    assert_eq!(state.players[0].graveyard.len(), 1);
}

#[test]
fn ward_lets_the_spell_resolve_when_the_cost_is_paid() {
    let mut state = game();
    state.players[1].battlefield.push(card(
        20,
        creature(Cost::generic(1), 2, 2, Keywords::default().with_ward(2), "warded"),
    ));
    state.players[0].hand.push(card(
        1,
        spell(
            Cost::generic(0),
            "pump-spell",
            SpellEffect::Pump {
                power: 1,
                toughness: 1,
                target: TargetKind::Creature,
            },
        ),
    ));
    state.players[0].mana = vec![ManaColor::Colorless, ManaColor::Colorless];

    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(20)),
                x: None,
            },
        )
        .unwrap();
    let state = pass_both(state, 1, 2);
    assert_eq!(state.pending_choices.len(), 1);

    let legal = state.legal_actions(1).unwrap();
    assert!(legal.contains(&Command::AnswerChoice { accept: true }));
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: true }).unwrap();
    assert!(state.players[0].mana.is_empty(), "the ward cost was paid");
    assert_eq!(state.stack.len(), 1, "the spell is no longer countered");

    let state = pass_both(state, 1, 2);
    assert!(state.stack.is_empty());
    let pumped = state.players[1].battlefield.iter().find(|c| c.id == 20).unwrap();
    assert_eq!(pumped.pump_power, 1, "the paid-for spell resolved");
}

#[test]
fn ward_ignores_spells_that_target_your_own_permanent() {
    let mut state = game();
    state.players[0].battlefield.push(card(
        20,
        creature(Cost::generic(1), 2, 2, Keywords::default().with_ward(2), "own-warded"),
    ));
    state.players[0].hand.push(card(
        1,
        spell(
            Cost::generic(0),
            "pump-spell",
            SpellEffect::Pump {
                power: 1,
                toughness: 1,
                target: TargetKind::Creature,
            },
        ),
    ));

    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: Some(Target::Permanent(20)),
                x: None,
            },
        )
        .unwrap();
    assert_eq!(state.stack.len(), 1, "ward only triggers for opponents' spells");
}

#[test]
fn data_dsl_maps_protection_and_ward_keywords() {
    static KEYWORDS: &[Keyword] = &[
        Keyword::Flying,
        Keyword::Protection(ProtectionFrom::Color(ManaColor::Red)),
        Keyword::Ward(3),
    ];
    let def = CardDef::creature("dsl-protection", "DSL Warded", "{1}{R}", 2, 2, KEYWORDS, &[]);
    let CardDefinition::Creature { keywords, .. } = def.runtime().expect("keyword mapping must succeed") else {
        panic!("expected a creature");
    };
    assert!(keywords.contains(Keywords::FLYING));
    assert!(keywords.protects_from_color_mask(0b0_1000));
    assert_eq!(keywords.ward(), 3);

    static CREATURE_PROTECTION: &[Keyword] = &[Keyword::Protection(ProtectionFrom::Creatures)];
    let def = CardDef::creature(
        "dsl-creatures",
        "Anti-Creatures",
        "{2}{W}",
        2,
        4,
        CREATURE_PROTECTION,
        &[],
    );
    let CardDefinition::Creature { keywords, .. } = def.runtime().expect("keyword mapping must succeed") else {
        panic!("expected a creature");
    };
    assert!(keywords.protects_from_creatures());
}
