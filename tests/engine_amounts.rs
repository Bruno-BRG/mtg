//! Dynamic amounts, intervening-if conditions, conditional spell effects and scaled static
//! bonuses. The engine keeps old serialized definitions untouched; these tests cover the
//! new representation directly and through `apply`.

use app::game::cards::{Ability, CardDef, Effect, Kind, Trigger};
use app::game::{
    Amount, CardDefinition, CardObject, Combat, Command, Condition, Cost, Event, Filter, Game, Keywords, Phase, Player,
    SpellEffect, Target, TargetKind, TriggerEvent, TriggeredAbility, TriggeredEffect,
};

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
        delayed: vec![],
        combat_started: false,
    }
}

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

fn creature(power: i32, toughness: i32, triggers: Vec<TriggeredAbility>) -> CardDefinition {
    CardDefinition::Creature {
        oracle_id: "creature".into(),
        cost: Cost::generic(0),
        power,
        toughness,
        keywords: Keywords::default(),
        triggers,
        activated: vec![],
        static_anthem: None,
        static_keywords: Keywords::default(),
        static_include_self: false,
        enters_with_counters: 0,
        dynamic_power: None,
        dynamic_toughness: None,
    }
}

fn artifact() -> CardDefinition {
    CardDefinition::Artifact {
        oracle_id: "artifact".into(),
        cost: Cost::generic(0),
        activated: vec![],
        triggers: vec![],
    }
}

fn land(id: u64) -> CardObject {
    card(
        id,
        CardDefinition::BasicLand {
            oracle_id: format!("land-{id}"),
            name: "Forest".into(),
            mana: app::game::ManaColor::Green,
        },
    )
}

/// Passes priority (and answers forced choices) until the stack is empty.
fn resolve_stack(mut state: Game) -> Game {
    let mut steps = 0;
    while !state.stack.is_empty()
        || !state.pending_choices.is_empty()
        || state.players.iter().any(|player| player.pending_discards > 0)
    {
        steps += 1;
        assert!(steps < 64, "the stack never resolved");
        let actions = state
            .legal_actions(state.priority)
            .expect("the priority player must have actions");
        let command = actions
            .iter()
            .find(|command| matches!(command, Command::TargetTrigger { .. }))
            .cloned()
            .or_else(|| {
                actions
                    .iter()
                    .find(|command| matches!(command, Command::Discard { .. }))
                    .cloned()
            })
            .or_else(|| {
                actions
                    .iter()
                    .find(|command| matches!(command, Command::AnswerChoice { accept: true }))
                    .cloned()
            })
            .unwrap_or(Command::PassPriority);
        state = state
            .apply(state.priority, command)
            .expect("every stack step must be legal")
            .0;
    }
    state
}

#[test]
fn every_amount_variant_resolves_deterministically() {
    let mut state = game();
    state.players[0].life = 17;
    state.players[1].life = 9;
    // Three creatures (one tapped), an artifact and a land.
    state.players[0].battlefield.push(card(10, creature(3, 3, vec![])));
    state.players[0].battlefield.push(card(11, creature(2, 2, vec![])));
    let mut tapped = card(13, creature(1, 1, vec![]));
    tapped.tapped = true;
    state.players[0].battlefield.push(tapped);
    state.players[0].battlefield.push(card(12, artifact()));
    state.players[0].battlefield.push(land(14));
    state.players[0].hand.push(land(15));
    state.players[0].hand.push(land(16));
    state.players[0].hand.push(land(17));
    state.players[0].graveyard.push(land(18));
    state.players[0].graveyard.push(land(19));
    state.players[1].battlefield.push(card(20, artifact()));
    state.players[1].battlefield.push(card(21, creature(4, 4, vec![])));
    // Power comes from the printed value plus marked pumping.
    state.players[0].battlefield[0].pump_power = 1;

    let resolve =
        |amount: Amount, source: Option<u64>, target: Option<Target>| amount.resolve(&state, 1, source, target);

    assert_eq!(resolve(Amount::Fixed(4), None, None), 4);
    assert_eq!(Amount::X.resolve_with_x(&state, 1, None, None, 7), 7);
    assert_eq!(resolve(Amount::X, None, None), 0);
    assert_eq!(resolve(Amount::CountControlled(Filter::Creature), None, None), 3);
    assert_eq!(
        resolve(Amount::CountControlledOther(Filter::Creature), Some(10), None),
        2
    );
    assert_eq!(resolve(Amount::CountControlled(Filter::TappedCreature), None, None), 1);
    assert_eq!(resolve(Amount::CountControlled(Filter::Artifact), None, None), 1);
    assert_eq!(resolve(Amount::CountControlled(Filter::Land), None, None), 1);
    assert_eq!(resolve(Amount::CountControlled(Filter::Permanent), None, None), 5);
    assert_eq!(
        resolve(Amount::CountOpponentControlled(Filter::Artifact), None, None),
        1
    );
    assert_eq!(
        resolve(Amount::CountOpponentControlled(Filter::Creature), None, None),
        1
    );
    assert_eq!(resolve(Amount::YourLife, None, None), 17);
    assert_eq!(resolve(Amount::OpponentLife, None, None), 9);
    assert_eq!(resolve(Amount::CardsInYourHand, None, None), 3);
    assert_eq!(resolve(Amount::CardsInYourGraveyard, None, None), 2);
    assert_eq!(resolve(Amount::TargetPower, None, Some(Target::Permanent(10))), 4);
    assert_eq!(resolve(Amount::SourcePower, Some(11), None), 2);
    assert_eq!(resolve(Amount::TargetPower, None, Some(Target::Permanent(12))), 0);
    assert_eq!(resolve(Amount::SourcePower, Some(12), None), 0);
}

#[test]
fn amounts_saturate_instead_of_underflowing_or_overflowing() {
    let mut state = game();
    state.players[0].life = -7;
    assert_eq!(Amount::YourLife.resolve(&state, 1, None, None), 0);

    state.players[0].life = i32::MAX;
    assert_eq!(Amount::YourLife.resolve(&state, 1, None, None), u16::MAX);

    state.players[0].life = i32::MAX;
    state.players[1].life = i32::MIN;
    assert_eq!(Amount::OpponentLife.resolve(&state, 1, None, None), 0);

    // A dynamically pumped target clamps at the representable range.
    state.players[0].life = 20;
    state.players[1].life = 20;
    state.players[0].battlefield.push(card(10, creature(2, 2, vec![])));
    state.players[0].hand.push(card(
        5,
        CardDefinition::Spell {
            oracle_id: "big-pump".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::PumpAmount {
                power: Amount::Fixed(255),
                toughness: Amount::Fixed(255),
                target: TargetKind::Creature,
            },
        },
    ));
    let (after_cast, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 5,
                target: Some(Target::Permanent(10)),
                x: None,
            },
        )
        .expect("the pump spell is castable");
    let next = resolve_stack(after_cast);
    let object = next
        .players
        .iter()
        .flat_map(|player| player.battlefield.iter())
        .find(|object| object.id == 10)
        .expect("the creature is still there");
    assert_eq!(object.pump_power, 255);
    assert_eq!(object.pump_toughness, 255);
}

#[test]
fn conditional_trigger_does_not_fire_when_false_and_fires_when_true() {
    let mut state = game();
    state.players[0].hand.push(card(
        5,
        creature(
            1,
            1,
            vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::Spell(SpellEffect::Conditional {
                    condition: Condition::YouControl(Filter::Artifact, 1),
                    then: Box::new(SpellEffect::GainLifeAmount {
                        amount: Amount::Fixed(3),
                    }),
                }),
            }],
        ),
    ));

    // No artifact: the trigger is never put on the stack.
    let (after_cast, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 5,
                target: None,
                x: None,
            },
        )
        .unwrap();
    let after_cast = resolve_stack(after_cast);
    assert_eq!(after_cast.players[0].life, 20);
    assert!(after_cast.stack.is_empty());

    // With an artifact the same trigger fires.
    let mut with_artifact = game();
    with_artifact.players[0].battlefield.push(card(8, artifact()));
    with_artifact.players[0].hand.push(card(
        5,
        creature(
            1,
            1,
            vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::Spell(SpellEffect::Conditional {
                    condition: Condition::YouControl(Filter::Artifact, 1),
                    then: Box::new(SpellEffect::GainLifeAmount {
                        amount: Amount::Fixed(3),
                    }),
                }),
            }],
        ),
    ));
    let (after_cast, _) = with_artifact
        .apply(
            1,
            Command::CastSpell {
                card: 5,
                target: None,
                x: None,
            },
        )
        .unwrap();
    let resolved = resolve_stack(after_cast);
    assert_eq!(resolved.players[0].life, 23);
    assert!(resolved.stack.is_empty());
}

#[test]
fn conditional_spell_effect_resolves_only_when_the_condition_holds() {
    fn spell_with_condition() -> CardDefinition {
        CardDefinition::Spell {
            oracle_id: "conditional-draw".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::Conditional {
                condition: Condition::YouControl(Filter::Artifact, 1),
                then: Box::new(SpellEffect::DrawAmount {
                    amount: Amount::Fixed(2),
                }),
            },
        }
    }

    let mut state = game();
    state.players[0].hand.push(card(5, spell_with_condition()));
    for id in 10..13 {
        state.players[0].library.push(land(id));
    }
    let (after_cast, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 5,
                target: None,
                x: None,
            },
        )
        .unwrap();
    let resolved = resolve_stack(after_cast);
    assert_eq!(resolved.players[0].hand.len(), 0);
    assert_eq!(resolved.players[0].library.len(), 3);

    let mut with_artifact = game();
    with_artifact.players[0].battlefield.push(card(8, artifact()));
    with_artifact.players[0].hand.push(card(5, spell_with_condition()));
    for id in 10..13 {
        with_artifact.players[0].library.push(land(id));
    }
    let (after_cast, _) = with_artifact
        .apply(
            1,
            Command::CastSpell {
                card: 5,
                target: None,
                x: None,
            },
        )
        .unwrap();
    let resolved = resolve_stack(after_cast);
    assert_eq!(resolved.players[0].hand.len(), 2);
    assert_eq!(resolved.players[0].library.len(), 1);
}

fn static_bonus(
    anthem: Option<(i16, i16)>,
    per_count: Option<(i16, i16, Amount)>,
    include_self: bool,
    condition: Option<Condition>,
) -> TriggeredAbility {
    TriggeredAbility {
        when: TriggerEvent::Static,
        effect: TriggeredEffect::StaticBonus {
            anthem,
            per_count,
            keywords: Keywords::default(),
            include_self,
            condition,
        },
    }
}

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
    state = state
        .apply(2, Command::DeclareBlockers { blocks: vec![] })
        .expect("declaring no blockers is legal")
        .0;
    state
}

#[test]
fn static_condition_toggles_as_permanents_enter_and_leave() {
    let mut state = game();
    state.players[0].battlefield.push(card(
        10,
        creature(
            2,
            2,
            vec![static_bonus(
                Some((2, 0)),
                None,
                true,
                Some(Condition::YouControl(Filter::Artifact, 1)),
            )],
        ),
    ));
    // No artifact yet: the creature is a 2/2.
    state = attack_unblocked(state, 10);
    assert_eq!(state.players[1].life, 18);

    // Roll the turn over and add an artifact: the same creature is now a 4/2.
    state = state.apply(1, Command::EndTurn).unwrap().0;
    state = state.apply(2, Command::EndTurn).unwrap().0;
    state.players[0].battlefield.push(card(12, artifact()));
    state = attack_unblocked(state, 10);
    assert_eq!(state.players[1].life, 14);

    // Remove the artifact again: back to a 2/2.
    state = state.apply(1, Command::EndTurn).unwrap().0;
    state = state.apply(2, Command::EndTurn).unwrap().0;
    state.players[0].battlefield.retain(|object| object.id != 12);
    state = attack_unblocked(state, 10);
    assert_eq!(state.players[1].life, 12);
}

#[test]
fn static_bonus_scales_per_counted_permanent() {
    let mut state = game();
    state.players[0].battlefield.push(card(
        10,
        creature(
            1,
            1,
            vec![static_bonus(
                None,
                Some((1, 0, Amount::CountControlledOther(Filter::Creature))),
                true,
                None,
            )],
        ),
    ));
    state.players[0].battlefield.push(card(11, creature(1, 1, vec![])));
    state.players[0].battlefield.push(card(12, creature(1, 1, vec![])));

    // 1 printed + 1 for each of the two other creatures = 3.
    state = attack_unblocked(state, 10);
    assert_eq!(state.players[1].life, 17);
}

#[test]
fn old_definitions_round_trip_through_serde_unchanged() {
    let definition = card(
        7,
        CardDefinition::Creature {
            oracle_id: "oldtimer".into(),
            cost: Cost::generic(2),
            power: 3,
            toughness: 4,
            keywords: Keywords::FLYING,
            triggers: vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::GainLife { amount: 3 },
            }],
            activated: vec![],
            static_anthem: Some((1, 1)),
            static_keywords: Keywords::default(),
            static_include_self: true,
            enters_with_counters: 0,
            dynamic_power: None,
            dynamic_toughness: None,
        },
    );
    let json = serde_json::to_string(&definition).expect("old definition serializes");
    let back: CardObject = serde_json::from_str(&json).expect("old definition deserializes");
    assert_eq!(definition, back);

    let spell = SpellEffect::Damage {
        amount: 3,
        target: TargetKind::Any,
    };
    let json = serde_json::to_string(&spell).unwrap();
    assert_eq!(serde_json::from_str::<SpellEffect>(&json).unwrap(), spell);
    assert_eq!(Amount::default(), Amount::Fixed(0));
}

#[test]
fn data_dsl_exposes_amounts_conditions_and_scaled_statics() {
    const SCALED_DAMAGE: CardDef = CardDef::spell(
        "amount-damage",
        "Amount Damage",
        "{1}{R}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::DamageAmount {
                amount: Amount::CountControlled(Filter::Creature),
                target: TargetKind::Any,
            }],
        }],
    );
    let CardDefinition::Spell {
        effect: SpellEffect::DamageAmount { amount, target },
        ..
    } = SCALED_DAMAGE.runtime().expect("scaled damage is supported")
    else {
        panic!("expected a scaled damage spell");
    };
    assert_eq!(amount, Amount::CountControlled(Filter::Creature));
    assert_eq!(target, TargetKind::Any);

    const CONDITIONAL_TRIGGER: CardDef = CardDef::creature(
        "conditional-trigger",
        "Conditional Trigger",
        "{1}{G}",
        2,
        2,
        &[],
        &[Ability::TriggeredIf {
            when: Trigger::EntersBattlefield,
            condition: Condition::YouControl(Filter::Artifact, 1),
            effect: &[Effect::Draw(1)],
        }],
    );
    let CardDefinition::Creature { triggers, .. } = CONDITIONAL_TRIGGER.runtime().expect("conditional trigger") else {
        panic!("expected a creature");
    };
    assert_eq!(triggers.len(), 1);
    assert_eq!(triggers[0].when, TriggerEvent::EntersBattlefield);
    assert!(matches!(
        &triggers[0].effect,
        TriggeredEffect::Spell(SpellEffect::Conditional { condition, then })
            if *condition == Condition::YouControl(Filter::Artifact, 1)
                && matches!(&**then, SpellEffect::Draw { cards: 1 })
    ));

    const SCALED_STATIC: CardDef = CardDef {
        rules_id: "scaled-static",
        name: "Scaled Static",
        cost: "{2}{G}",
        kind: Kind::Enchantment,
        keywords: &[],
        abilities: &[Ability::StaticBonus {
            anthem: None,
            per_count: Some((1, 1, Amount::CountControlled(Filter::Creature))),
            keywords: &[],
            include_self: true,
            condition: None,
        }],
    };
    let CardDefinition::Enchantment { triggers, .. } = SCALED_STATIC.runtime().expect("scaled static") else {
        panic!("expected an enchantment");
    };
    assert!(triggers.iter().any(|trigger| matches!(
        &trigger.effect,
        TriggeredEffect::StaticBonus {
            per_count: Some((1, 1, Amount::CountControlled(Filter::Creature))),
            ..
        }
    )));
}

#[test]
fn dynamic_damage_uses_the_amount_at_resolution() {
    let mut state = game();
    state.players[0].battlefield.push(card(10, creature(2, 2, vec![])));
    state.players[0].battlefield.push(card(11, creature(2, 2, vec![])));
    state.players[0].hand.push(card(
        5,
        CardDefinition::Spell {
            oracle_id: "creature-count-damage".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::DamageAmount {
                amount: Amount::CountControlled(Filter::Creature),
                target: TargetKind::Any,
            },
        },
    ));
    let (after_cast, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 5,
                target: Some(Target::Player(2)),
                x: None,
            },
        )
        .unwrap();
    let resolved = resolve_stack(after_cast);
    assert_eq!(resolved.players[1].life, 18);
    assert!(resolved.players[0].graveyard.iter().any(|object| {
        matches!(&object.definition, CardDefinition::Spell { oracle_id, .. } if oracle_id == "creature-count-damage")
    }));
    assert!(resolved.stack.is_empty());
}

#[test]
fn dynamic_drain_and_mill_events_fire() {
    let mut state = game();
    state.players[0].battlefield.push(card(10, creature(1, 1, vec![])));
    state.players[1].library.push(land(20));
    state.players[1].library.push(land(21));
    state.players[0].hand.push(card(
        5,
        CardDefinition::Spell {
            oracle_id: "drain-mill".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::DrainAmount {
                amount: Amount::Fixed(2),
            },
        },
    ));
    let (after_drain, events) = state
        .apply(
            1,
            Command::CastSpell {
                card: 5,
                target: None,
                x: None,
            },
        )
        .unwrap();
    assert!(matches!(
        events.iter().find(|event| matches!(event, Event::SpellCast { .. })),
        Some(Event::SpellCast { player: 1, .. })
    ));
    let after_drain = resolve_stack(after_drain);
    assert_eq!(after_drain.players[1].life, 18);
    assert_eq!(after_drain.players[0].life, 22);

    let mut state = after_drain;
    state.players[0].hand.push(card(
        6,
        CardDefinition::Spell {
            oracle_id: "mill-two".into(),
            cost: Cost::generic(0),
            effect: SpellEffect::MillAmount {
                count: Amount::Fixed(2),
                scope: app::game::MillScope::TargetOpponent,
            },
        },
    ));
    let (after_mill, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 6,
                target: Some(Target::Player(2)),
                x: None,
            },
        )
        .unwrap();
    let after_mill = resolve_stack(after_mill);
    assert_eq!(after_mill.players[1].library.len(), 0);
    assert_eq!(after_mill.players[1].graveyard.len(), 2);
}
