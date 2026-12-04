//! One generic harness for every library card: cast it, land it, and activate each of its
//! abilities. Card-specific expectations live in the data, so this file does not grow with
//! the library.

use app::game::cards::library;
use app::game::{
    ActivatedEffect, AdditionalCost, AuraTarget, CardDefinition, CardObject, Command, Cost, Game, Keywords, LandFilter,
    ManaColor, Phase, SpellEffect, StackEntry, StackSpell, Target, TargetKind,
};

fn mana_for(cost: Cost) -> Vec<ManaColor> {
    let mut pool = Vec::new();
    for (color, count) in [
        (ManaColor::White, cost.white),
        (ManaColor::Blue, cost.blue),
        (ManaColor::Black, cost.black),
        (ManaColor::Red, cost.red),
        (ManaColor::Green, cost.green),
    ] {
        for _ in 0..count {
            pool.push(color);
        }
    }
    for _ in 0..cost.generic {
        pool.push(ManaColor::Colorless);
    }
    // Every flexible symbol is payable with its named color, so give the harness one of
    // each; twobrid and phyrexian symbols accept the color for a single mana.
    for (first, _) in cost.hybrid.iter().flatten() {
        pool.push(*first);
    }
    for color in cost.twobrid.iter().flatten() {
        pool.push(*color);
    }
    for color in cost.phyrexian.iter().flatten() {
        pool.push(*color);
    }
    for _ in 0..cost.colorless {
        pool.push(ManaColor::Colorless);
    }
    pool
}

fn game_with(rules_id: &str) -> Game {
    let seats: &[&[&str]] = &[&[rules_id], &[]];
    let mut state = Game::from_library(1, seats, 1).unwrap();
    // Drawing from an empty library now ends the game, so give both seats a buffer for
    // the ETB and activated draw effects the harness exercises.
    for offset in 0..12 {
        state.players[0].library.push(basic_land(50 + offset, "Forest"));
        state.players[1].library.push(basic_land(70 + offset, "Forest"));
    }
    state.next_object_id = state.next_object_id.max(82);
    state
}

fn resolve_stack(mut state: Game) -> Game {
    let mut passes = 0;
    while !state.stack.is_empty()
        || state.players.iter().any(|player| player.pending_discards > 0)
        || !state.pending_choices.is_empty()
    {
        assert!(passes < 64, "the stack or a forced choice never resolved");
        let actions = state
            .legal_actions(state.priority)
            .expect("the priority player must have actions");
        let command = actions
            .iter()
            .filter(|command| matches!(command, Command::TargetTrigger { .. }))
            .min_by_key(|command| match command {
                Command::TargetTrigger {
                    target: Target::Permanent(id),
                    ..
                } if !state
                    .players
                    .iter()
                    .find(|player| player.id == state.priority)
                    .is_some_and(|player| player.battlefield.iter().any(|object| object.id == *id)) =>
                {
                    0
                }
                Command::TargetTrigger {
                    target: Target::Player(id),
                    ..
                } if *id != state.priority => 1,
                _ => 2,
            })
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
            .expect("the stack step must be legal")
            .0;
        passes += 1;
    }
    state
}

fn land_one(rules_id: &str) {
    let state = game_with(rules_id);
    let (state, _) = state.apply(1, Command::PlayLand { card: 1 }).unwrap();
    // Resolve the land's own entry trigger (some require a target, which the priority
    // player must choose before mana abilities are offered again).
    let mut state = resolve_stack(state);
    assert!(
        matches!(
            state.players[0].battlefield[0].definition,
            CardDefinition::BasicLand { .. } | CardDefinition::Land { .. }
        ),
        "{rules_id} did not land as a land"
    );
    // Lands that enter tapped can still be tapped in this isolated check.
    state.players[0].battlefield[0].tapped = false;
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::TapLand { .. }))
        .expect("the land must be tappable");
    let (state, _) = state.apply(1, action).unwrap();
    assert_eq!(state.players[0].mana.len(), 1);
}

fn cast_one(card: &app::game::cards::CardDef, runtime: CardDefinition) {
    let cost = match &runtime {
        CardDefinition::Creature { cost, .. }
        | CardDefinition::Artifact { cost, .. }
        | CardDefinition::Vehicle { cost, .. }
        | CardDefinition::Enchantment { cost, .. } => *cost,
        _ => unreachable!(),
    };
    let mut state = game_with(card.rules_id);
    state.players[0].mana = mana_for(cost);

    let (mut state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: None,
                x: None,
            },
        )
        .unwrap();
    // Give the opponent a body while the spell is on the stack, so entry triggers with a
    // choice can pick it instead of destroying their own source.
    if free_id(&state, 1) == 1 {
        state.players[1].battlefield.push(dummy_creature(1));
    }
    let mut state = resolve_stack(state);
    assert_eq!(state.phase, Phase::Main);

    let landed = state.players[0]
        .battlefield
        .iter()
        .find(|object| match &object.definition {
            CardDefinition::Creature { oracle_id, .. }
            | CardDefinition::Artifact { oracle_id, .. }
            | CardDefinition::Vehicle { oracle_id, .. }
            | CardDefinition::Enchantment { oracle_id, .. } => oracle_id.as_str() == card.rules_id,
            _ => false,
        })
        .unwrap_or_else(|| panic!("{} did not resolve onto the battlefield", card.name));
    let landed_id = landed.id;
    match (&landed.definition, &runtime) {
        (
            CardDefinition::Creature {
                power,
                toughness,
                keywords,
                ..
            },
            CardDefinition::Creature {
                power: expected_power,
                toughness: expected_toughness,
                keywords: expected_keywords,
                ..
            },
        ) => assert_eq!(
            (power, toughness, keywords),
            (expected_power, expected_toughness, expected_keywords)
        ),
        (CardDefinition::Artifact { .. }, CardDefinition::Artifact { .. }) => {}
        (CardDefinition::Vehicle { .. }, CardDefinition::Vehicle { .. }) => {}
        (CardDefinition::Enchantment { .. }, CardDefinition::Enchantment { .. }) => {}
        _ => panic!("{} landed with the wrong kind", card.name),
    }
    let expected_counters = match &runtime {
        CardDefinition::Creature {
            enters_with_counters, ..
        } => *enters_with_counters,
        _ => 0,
    };
    assert!(landed.plus_one >= expected_counters, "{} counters", card.name);

    let activated = match &runtime {
        CardDefinition::Creature { activated, .. }
        | CardDefinition::Artifact { activated, .. }
        | CardDefinition::Vehicle { activated, .. } => activated.clone(),
        _ => vec![],
    };
    if activated.is_empty() {
        return;
    }

    if matches!(runtime, CardDefinition::Creature { .. }) {
        state = state.apply(1, Command::EndTurn).unwrap().0;
        state = state.apply(2, Command::EndTurn).unwrap().0;
    }

    for (index, ability) in activated.iter().enumerate() {
        if !state.players[0].battlefield.iter().any(|object| object.id == landed_id) {
            break;
        }
        if ability.discard {
            let id = free_id(&state, 200);
            state.players[0].hand.push(basic_land(id, "Forest"));
            state.next_object_id = state.next_object_id.max(id + 1).max(300);
        }
        if ability.sacrifice_other {
            let id = free_id(&state, 220);
            state.players[0].battlefield.push(dummy_creature(id));
            state.next_object_id = state.next_object_id.max(id + 1).max(300);
        }
        state.players[0].mana = ability.mana.map(mana_for).unwrap_or_default();
        for effect in &ability.effects {
            match effect {
                ActivatedEffect::PumpTarget { .. } | ActivatedEffect::GrantTarget { .. } => {
                    ensure_dummy_creature(&mut state)
                }
                ActivatedEffect::Spell(spell) => {
                    seed_target(&mut state, spell);
                    seed_counter_spell(&mut state, spell);
                }
                _ => {}
            }
        }
        if ability
            .effects
            .iter()
            .any(|effect| matches!(effect, ActivatedEffect::Spell(SpellEffect::SearchLand { .. })))
        {
            let id = free_id(&state, 60);
            state.players[0].library.push(basic_land(id, "Forest"));
            state.next_object_id = state.next_object_id.max(id + 1).max(100);
        }
        if let Some(object) = state.players[0]
            .battlefield
            .iter_mut()
            .find(|object| object.id == landed_id)
        {
            object.tapped = false;
        }
        let actions = match state.legal_actions(1) {
            Ok(actions) => actions,
            Err(error) => panic!("{} ability {index} legal_actions failed: {error:?}", card.name),
        };
        let action = actions.into_iter().find(|command| match command {
            Command::Activate {
                permanent,
                ability: found,
                target,
                ..
            } => {
                *permanent == landed_id
                    && usize::from(*found) == index
                    && !matches!(target, Some(Target::Player(1)))
                    && !matches!(target, Some(Target::Permanent(id)) if *id == landed_id)
            }
            _ => false,
        });
        let Some(action) = action else {
            panic!("{} ability {index} is not activatable", card.name);
        };

        let before_mana = state.players[0].mana.len() as i32;
        let before_life = state.players[0].life;
        let paid = ability.mana.map_or(0, |cost| i32::from(cost.total()));
        let added: i32 = ability
            .effects
            .iter()
            .map(|effect| match effect {
                ActivatedEffect::AddMana { amount, .. } => i32::from(*amount),
                _ => 0,
            })
            .sum();
        let lost: i32 = ability
            .effects
            .iter()
            .map(|effect| match effect {
                ActivatedEffect::LoseLife { amount } => i32::from(*amount),
                _ => 0,
            })
            .sum();
        let gained: i32 = ability
            .effects
            .iter()
            .map(|effect| match effect {
                ActivatedEffect::GainLife { amount } => i32::from(*amount),
                ActivatedEffect::GainLifeAndDraw { life, .. } => i32::from(*life),
                ActivatedEffect::Drain { gain, .. } => i32::from(*gain),
                _ => 0,
            })
            .sum();

        let (next, events) = match state.apply(1, action) {
            Ok(result) => result,
            Err(error) => panic!("{} ability {index} failed: {error:?}", card.name),
        };
        assert_eq!(
            next.players[0].mana.len() as i32,
            before_mana + added - paid,
            "{} ability {index} mana",
            card.name
        );
        assert_eq!(
            next.players[0].life,
            before_life - lost + gained,
            "{} ability {index} life",
            card.name
        );
        assert!(!events.is_empty(), "{} ability {index} produced no event", card.name);
        // Draw effects can leave a forced discard (and any trigger) waiting; clear it
        // before the next ability so priority returns to the controller.
        state = resolve_stack(next);
    }
}

fn dummy_creature(id: u64) -> CardObject {
    dummy_creature_with(id, 2, 2, Keywords::default(), false)
}

fn dummy_creature_with(id: u64, power: i32, toughness: i32, keywords: Keywords, tapped: bool) -> CardObject {
    CardObject {
        id,
        definition: CardDefinition::Creature {
            oracle_id: "dummy".to_string(),
            cost: Cost::generic(0),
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
        },
        tapped,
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

fn basic_land(id: u64, name: &str) -> CardObject {
    let mana = match name {
        "Forest" => ManaColor::Green,
        "Mountain" => ManaColor::Red,
        "Island" => ManaColor::Blue,
        "Plains" => ManaColor::White,
        _ => ManaColor::Black,
    };
    CardObject {
        id,
        definition: CardDefinition::BasicLand {
            oracle_id: format!("searched-land-{id}"),
            name: name.to_string(),
            mana,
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
    }
}

fn dummy_artifact(id: u64) -> CardObject {
    CardObject {
        id,
        definition: CardDefinition::Artifact {
            oracle_id: "dummy-artifact".to_string(),
            cost: Cost::generic(0),
            activated: vec![],
            triggers: vec![],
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
    }
}

fn dummy_aura(id: u64, host: u64) -> CardObject {
    CardObject {
        id,
        definition: CardDefinition::Aura {
            oracle_id: "dummy-aura".to_string(),
            cost: Cost::generic(0),
            pump_power: 0,
            pump_toughness: 0,
            keywords: Keywords::default(),
            target: AuraTarget::Creature,
            triggers: vec![],
            grant: None,
            activated: vec![],
        },
        tapped: false,
        entered_turn: 0,
        damage: 0,
        pump_power: 0,
        pump_toughness: 0,
        plus_one: 0,
        granted: Keywords::default(),
        attached_to: Some(host),
        owner: None,
        temporary_control: false,
        is_token: false,
        exiled_by: None,
    }
}

fn counter_target_kind(effect: &SpellEffect) -> Option<TargetKind> {
    match effect {
        SpellEffect::Counter { .. } => Some(TargetKind::Spell),
        SpellEffect::CounterUnlessPays { target, .. } => Some(*target),
        _ => None,
    }
}

fn seed_counter_spell(state: &mut Game, effect: &SpellEffect) {
    let Some(kind) = counter_target_kind(effect) else {
        return;
    };
    let spell_id = free_id(state, 40);
    let card = if matches!(kind, TargetKind::ArtifactOrCreatureSpell) {
        dummy_creature(spell_id)
    } else {
        CardObject {
            id: spell_id,
            definition: CardDefinition::Spell {
                oracle_id: "dummy-spell".to_string(),
                cost: Cost::generic(0),
                effect: SpellEffect::Draw { cards: 1 },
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
        }
    };
    state.stack.push(StackEntry::Spell(StackSpell {
        flashback: false,
        controller: 2,
        card,
        target: None,
        mode: None,
        x: 0,
    }));
    state.next_object_id = state.next_object_id.max(spell_id + 1).max(100);
}

fn effect_target_kind(effect: &SpellEffect) -> Option<TargetKind> {
    match effect {
        SpellEffect::Damage { target, .. }
        | SpellEffect::Destroy { target }
        | SpellEffect::Pump { target, .. }
        | SpellEffect::Bounce { target }
        | SpellEffect::PutOnLibraryTop { target }
        | SpellEffect::PutOnLibraryBottom { target }
        | SpellEffect::Tap { target }
        | SpellEffect::Untap { target }
        | SpellEffect::GrantKeyword { target, .. }
        | SpellEffect::ReturnGraveyardToHand { target }
        | SpellEffect::ReturnGraveyardToBattlefield { target }
        | SpellEffect::Exile { target }
        | SpellEffect::ExileThenReturn { target }
        | SpellEffect::AddCounter { target, .. }
        | SpellEffect::CantBlock { target }
        | SpellEffect::CantBeBlocked { target }
        | SpellEffect::PumpAmount { target, .. }
        | SpellEffect::DamageAmount { target, .. } => Some(*target),
        SpellEffect::DrawToTarget { .. } | SpellEffect::LifeToTarget { .. } => Some(TargetKind::Player),
        _ => None,
    }
}

fn free_id(state: &Game, start: u64) -> u64 {
    let mut id = start;
    while state.players.iter().any(|player| {
        player
            .hand
            .iter()
            .chain(&player.library)
            .chain(&player.graveyard)
            .chain(&player.battlefield)
            .any(|object| object.id == id)
    }) {
        id += 1;
    }
    id
}

fn ensure_dummy_creature(state: &mut Game) {
    let id = free_id(state, 40);
    state.players[1].battlefield.push(dummy_creature(id));
    state.next_object_id = state.next_object_id.max(id + 1).max(100);
}

/// Gives a targeted spell something legal to point at, so the harness can play it.
fn seed_target(state: &mut Game, effect: &SpellEffect) {
    let id = free_id(state, 40);
    let kind = effect_target_kind(effect);
    let graveyard = matches!(
        kind,
        Some(
            TargetKind::GraveyardCard
                | TargetKind::GraveyardPermanentCard
                | TargetKind::GraveyardCreatureCard
                | TargetKind::GraveyardArtifactCard
                | TargetKind::GraveyardInstantOrSorceryCard
                | TargetKind::GraveyardEnchantmentCard
                | TargetKind::GraveyardCreatureOrEnchantmentCard
        )
    );
    let seeded = match kind {
        Some(
            TargetKind::Creature
            | TargetKind::Permanent
            | TargetKind::NonlandPermanent
            | TargetKind::CreatureOrPlaneswalker
            | TargetKind::NonblackCreature
            | TargetKind::ArtifactOrCreature,
        ) => Some(dummy_creature(id)),
        Some(TargetKind::AttackingCreature) => {
            state.combat.attackers.push(id);
            Some(dummy_creature(id))
        }
        Some(TargetKind::Artifact | TargetKind::ArtifactOrEnchantment) => Some(dummy_artifact(id)),
        Some(TargetKind::Enchantment) => {
            let host = free_id(state, id + 1);
            state.players[1].battlefield.push(dummy_creature(host));
            Some(dummy_aura(id, host))
        }
        Some(TargetKind::Land) => Some(basic_land(id, "Forest")),
        Some(TargetKind::CreatureManaValueAtMost(_)) => Some(dummy_creature(id)),
        Some(TargetKind::CreaturePowerAtLeast(minimum)) => Some(dummy_creature_with(
            id,
            i32::from(minimum).max(2),
            10,
            Keywords::default(),
            false,
        )),
        Some(TargetKind::FlyingCreature) => Some(dummy_creature_with(id, 2, 2, Keywords::FLYING, false)),
        Some(TargetKind::TappedCreature) => Some(dummy_creature_with(id, 2, 2, Keywords::default(), true)),
        Some(TargetKind::GraveyardCard | TargetKind::GraveyardPermanentCard | TargetKind::GraveyardCreatureCard) => {
            Some(dummy_creature(id))
        }
        Some(TargetKind::GraveyardArtifactCard) => Some(dummy_artifact(id)),
        Some(TargetKind::GraveyardEnchantmentCard) => Some(dummy_aura(id, 999)),
        Some(TargetKind::GraveyardCreatureOrEnchantmentCard) => Some(dummy_creature(id)),
        Some(TargetKind::GraveyardInstantOrSorceryCard) => Some(CardObject {
            id,
            definition: CardDefinition::Spell {
                oracle_id: "dummy-instant".to_string(),
                cost: Cost::generic(0),
                effect: SpellEffect::Draw { cards: 1 },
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
        }),
        Some(TargetKind::CreatureYouControl | TargetKind::CreatureOpponentControls) => Some(dummy_creature(id)),
        _ => None,
    };
    if let Some(object) = seeded {
        if graveyard {
            state.players[0].graveyard.push(object);
        } else if matches!(kind, Some(TargetKind::CreatureYouControl)) {
            state.players[0].battlefield.push(object);
        } else {
            state.players[1].battlefield.push(object);
        }
        state.next_object_id = state.next_object_id.max(id + 2).max(100);
    }
}

fn cast_equipment(card: &app::game::cards::CardDef, runtime: CardDefinition) {
    let (cost, equip) = match &runtime {
        CardDefinition::Equipment { cost, activated, .. } => {
            (*cost, activated.first().and_then(|ability| ability.mana))
        }
        _ => unreachable!(),
    };
    let mut state = game_with(card.rules_id);
    state.players[0].mana = mana_for(cost);
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::CastSpell { card: 1, .. }))
        .expect("the equipment must be castable");
    let (state, _) = state.apply(1, action).unwrap();
    let state = resolve_stack(state);
    let mut state = state;
    let equipment_id = state.players[0]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::Equipment { .. }))
        .expect("the equipment entered the battlefield")
        .id;
    assert_eq!(
        state.players[0]
            .battlefield
            .iter()
            .find(|object| object.id == equipment_id)
            .unwrap()
            .attached_to,
        None,
        "{} entered unattached",
        card.name
    );
    let Some(equip) = equip else {
        return;
    };
    let host = free_id(&state, 40);
    state.players[0].battlefield.push(dummy_creature(host));
    state.next_object_id = state.next_object_id.max(host + 1).max(100);
    state.players[0].mana = mana_for(equip);
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::Activate { permanent, .. } if *permanent == equipment_id))
        .expect("the equip ability must be activatable");
    let (state, events) = state.apply(1, action).unwrap();
    assert!(!events.is_empty(), "{} equip produced no event", card.name);
    let equipment = state.players[0]
        .battlefield
        .iter()
        .find(|object| object.id == equipment_id)
        .unwrap();
    assert_eq!(equipment.attached_to, Some(host), "{} did not attach", card.name);
}

fn cast_spell_with_costs(rules_id: &str, cost: Cost, runtime: &CardDefinition) {
    let CardDefinition::SpellWithCosts { effect, additional, .. } = runtime else {
        unreachable!()
    };
    let mut state = game_with(rules_id);
    state.players[0].mana = mana_for(cost);
    if matches!(additional, Some(AdditionalCost::SacrificeCreature)) {
        let id = free_id(&state, 220);
        state.players[0].battlefield.push(dummy_creature(id));
        state.next_object_id = state.next_object_id.max(id + 1).max(300);
    }
    seed_target(&mut state, effect);
    seed_counter_spell(&mut state, effect);
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::CastSpellWithCosts { card: 1, .. }))
        .unwrap_or_else(|| panic!("{rules_id} must be castable"));
    let (state, _) = state.apply(1, action).unwrap();
    let state = resolve_stack(state);
    assert!(
        state.players[0].graveyard.iter().any(|object| {
            matches!(
                &object.definition,
                CardDefinition::SpellWithCosts { oracle_id, .. } if oracle_id == rules_id
            )
        }),
        "{} did not reach the graveyard",
        rules_id
    );
}

/// Casts an `{X}` creature with X = 2 and checks that it enters with two +1/+1 counters.
fn cast_x_counters(card: &app::game::cards::CardDef, runtime: CardDefinition) {
    let CardDefinition::Creature { cost, .. } = runtime.base() else {
        unreachable!()
    };
    let mut state = game_with(card.rules_id);
    state.players[0].mana = mana_for(*cost);
    state.players[0]
        .mana
        .extend([ManaColor::Colorless, ManaColor::Colorless]);
    let (state, _) = state
        .apply(
            1,
            Command::CastSpell {
                card: 1,
                target: None,
                x: Some(2),
            },
        )
        .unwrap();
    let state = resolve_stack(state);
    let [creature] = state.players[0].battlefield.as_slice() else {
        panic!("the X creature must land on the battlefield");
    };
    assert_eq!(creature.plus_one, 2);
}

fn cast_spell_one(rules_id: &str, cost: Cost, effect: SpellEffect) {
    let mut state = game_with(rules_id);
    state.players[0].mana = mana_for(cost);
    if let SpellEffect::SearchLand { count, filter, .. } = effect {
        // The harness buffer must not survive the exact-count search check.
        state.players[0].library.clear();
        let name = match filter {
            LandFilter::Forest => "Forest",
            LandFilter::PlainsIslandSwampMountain => "Mountain",
            _ => "Forest",
        };
        for index in 0..count {
            state.players[0].library.push(basic_land(41 + u64::from(index), name));
        }
        state.next_object_id = 100;
        let action = state
            .legal_actions(1)
            .unwrap()
            .into_iter()
            .find(|command| matches!(command, Command::CastSpell { card: 1, .. }))
            .expect("the ramp spell must be castable");
        let (state, _) = state.apply(1, action).unwrap();
        let state = resolve_stack(state);
        assert!(
            state.players[0].library.is_empty(),
            "{rules_id} left lands in the library"
        );
        let lands = state.players[0]
            .battlefield
            .iter()
            .chain(state.players[0].hand.iter())
            .filter(|object| matches!(object.definition, CardDefinition::BasicLand { .. }))
            .count();
        assert_eq!(lands, usize::from(count), "{rules_id} searched the wrong count");
        assert!(state.players[0].graveyard.iter().any(|object| object.id == 100));
        return;
    }
    seed_target(&mut state, &effect);
    seed_counter_spell(&mut state, &effect);
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::CastSpell { card: 1, .. }))
        .expect("the spell must be castable");
    let (state, _) = state
        .apply(1, action)
        .unwrap_or_else(|error| panic!("{rules_id} could not be cast: {error:?}"));
    let state = resolve_stack(state);
    assert!(
        state.players[0].graveyard.iter().any(|object| {
            matches!(
                object.definition.base(),
                CardDefinition::Spell { oracle_id, .. } if oracle_id == rules_id
            )
        }),
        "{} did not reach the graveyard",
        rules_id
    );
}

fn cast_compound(rules_id: &str, cost: Cost, effects: &[SpellEffect]) {
    let mut state = game_with(rules_id);
    state.players[0].mana = mana_for(cost);
    for effect in effects {
        seed_target(&mut state, effect);
        seed_counter_spell(&mut state, effect);
    }
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::CastSpell { card: 1, .. }))
        .unwrap_or_else(|| panic!("{rules_id} compound spell must be castable"));
    let (state, _) = state.apply(1, action).unwrap();
    let state = resolve_stack(state);
    assert!(
        state.players[0].graveyard.iter().any(|object| {
            matches!(
                object.definition.base(),
                CardDefinition::CompoundSpell { oracle_id, .. } if oracle_id == rules_id
            )
        }),
        "{} did not reach the graveyard",
        rules_id
    );
}

fn cast_modal(rules_id: &str, cost: Cost, modes: &[Vec<SpellEffect>]) {
    for (index, mode) in modes.iter().enumerate() {
        let mut state = game_with(rules_id);
        state.players[0].mana = mana_for(cost);
        for effect in mode {
            seed_target(&mut state, effect);
            seed_counter_spell(&mut state, effect);
        }
        let action = state
            .legal_actions(1)
            .unwrap()
            .into_iter()
            .find(|command| {
                matches!(
                    command,
                    Command::CastModal {
                        card: 1,
                        mode: found,
                        ..
                    } if usize::from(*found) == index
                )
            })
            .expect("the modal spell must be castable");
        let (state, _) = state.apply(1, action).unwrap();
        let state = resolve_stack(state);
        assert!(
            state.players[0].graveyard.iter().any(|object| {
                matches!(
                    &object.definition,
                    CardDefinition::ModalSpell { oracle_id, .. } if oracle_id == rules_id
                )
            }),
            "{} mode {index} did not resolve",
            rules_id
        );
    }
}

fn cast_aura(rules_id: &str, runtime: &CardDefinition) {
    let CardDefinition::Aura {
        cost,
        target: aura_target,
        grant,
        activated,
        ..
    } = runtime
    else {
        unreachable!()
    };
    let mut state = game_with(rules_id);
    state.players[0].mana = mana_for(*cost);
    let host = match aura_target {
        AuraTarget::Creature => dummy_creature(40),
        AuraTarget::Land => basic_land(40, "Forest"),
    };
    state.players[0].battlefield.push(host);
    state.next_object_id = 100;
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::CastSpell { card: 1, .. }))
        .expect("the aura must be castable");
    let (state, _) = state.apply(1, action).unwrap();
    let mut state = resolve_stack(state);
    let aura = state.players[0]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::Aura { .. }))
        .expect("the aura must have entered attached");
    assert_eq!(aura.attached_to, Some(40));
    let aura_id = aura.id;
    let exercise = |state: &mut Game, ability: &app::game::ActivatedAbility, permanent: u64, label: &str| {
        state.players[0].mana = ability.mana.map(mana_for).unwrap_or_default();
        let needs_creature = ability.effects.iter().any(|effect| {
            matches!(
                effect,
                ActivatedEffect::PumpTarget { .. } | ActivatedEffect::GrantTarget { .. }
            )
        });
        if needs_creature {
            let id = free_id(state, 60);
            state.players[1].battlefield.push(dummy_creature(id));
            state.next_object_id = state.next_object_id.max(id + 1).max(100);
        }
        for effect in &ability.effects {
            if let ActivatedEffect::Spell(spell) = effect {
                seed_target(state, spell);
            }
        }
        if let Some(object) = state.players[0]
            .battlefield
            .iter_mut()
            .find(|object| object.id == permanent)
        {
            object.tapped = false;
        }
        let action = state
            .legal_actions(1)
            .unwrap()
            .into_iter()
            .find(|command| matches!(command, Command::Activate { permanent: id, .. } if *id == permanent))
            .unwrap_or_else(|| panic!("{label} ability must be activatable"));
        let (next, events) = state.apply(1, action).unwrap();
        assert!(!events.is_empty(), "{label} ability produced no event");
        *state = resolve_stack(next);
    };
    if let Some(grant) = grant {
        exercise(&mut state, grant, 40, "granted");
        assert!(
            state.players[0].battlefield.iter().any(|object| object.id == 40),
            "{rules_id} lost its host"
        );
    }
    for ability in activated {
        if !state.players[0].battlefield.iter().any(|object| object.id == aura_id) {
            break;
        }
        exercise(&mut state, ability, aura_id, "aura");
    }
}

fn cast_planeswalker(card: &app::game::cards::CardDef, runtime: &CardDefinition) {
    let CardDefinition::Planeswalker {
        cost,
        loyalty,
        abilities,
        ..
    } = runtime
    else {
        unreachable!()
    };
    let mut state = game_with(card.rules_id);
    state.players[0].mana = mana_for(*cost);
    let action = state
        .legal_actions(1)
        .unwrap()
        .into_iter()
        .find(|command| matches!(command, Command::CastSpell { card: 1, .. }))
        .expect("the planeswalker must be castable");
    let (state, _) = state.apply(1, action).unwrap();
    let mut state = resolve_stack(state);
    let walker = state.players[0]
        .battlefield
        .iter()
        .find(|object| matches!(object.definition, CardDefinition::Planeswalker { .. }))
        .expect("the planeswalker entered the battlefield");
    assert_eq!(
        walker.plus_one, *loyalty,
        "{} entered with the wrong loyalty",
        card.name
    );
    let walker_id = walker.id;
    for (index, ability) in abilities.iter().enumerate() {
        if !state.players[0].battlefield.iter().any(|object| object.id == walker_id) {
            break;
        }
        if let Some(object) = state.players[0]
            .battlefield
            .iter_mut()
            .find(|object| object.id == walker_id)
        {
            let needed = u8::try_from((-i16::from(ability.cost)).max(0)).unwrap_or(0);
            object.plus_one = object.plus_one.max(needed);
            object.tapped = false;
        }
        if let Some(kind) = ability.target {
            seed_target_kind(&mut state, kind);
        }
        let action = state
            .legal_actions(1)
            .unwrap()
            .into_iter()
            .find(|command| {
                matches!(
                    command,
                    Command::ActivateLoyalty { object, ability_index, .. }
                        if *object == walker_id && usize::from(*ability_index) == index
                )
            })
            .unwrap_or_else(|| panic!("{} loyalty ability {index} is not activatable", card.name));
        let (next, events) = state.apply(1, action).unwrap();
        assert!(
            !events.is_empty(),
            "{} loyalty ability {index} produced no event",
            card.name
        );
        state = resolve_stack(next);
    }
}

/// Gives a loyalty ability with a target something legal to point at.
fn seed_target_kind(state: &mut Game, kind: TargetKind) {
    let id = free_id(state, 40);
    let (object, controlled) = match kind {
        TargetKind::AttackingCreature => {
            state.combat.attackers.push(id);
            (dummy_creature(id), false)
        }
        TargetKind::Creature
        | TargetKind::Permanent
        | TargetKind::Any
        | TargetKind::CreatureOpponentControls
        | TargetKind::CreaturePowerAtLeast(_)
        | TargetKind::CreatureManaValueAtMost(_)
        | TargetKind::CreatureOrPlaneswalker
        | TargetKind::NonblackCreature
        | TargetKind::FlyingCreature
        | TargetKind::TappedCreature => {
            let object = match kind {
                TargetKind::CreaturePowerAtLeast(minimum) => {
                    dummy_creature_with(id, i32::from(minimum).max(2), 10, Keywords::default(), false)
                }
                TargetKind::FlyingCreature => dummy_creature_with(id, 2, 2, Keywords::FLYING, false),
                TargetKind::TappedCreature => dummy_creature_with(id, 2, 2, Keywords::default(), true),
                _ => dummy_creature(id),
            };
            (object, false)
        }
        TargetKind::CreatureYouControl => (dummy_creature(id), true),
        TargetKind::Artifact | TargetKind::ArtifactOrEnchantment => (dummy_artifact(id), false),
        TargetKind::Enchantment => {
            let host = free_id(state, id + 1);
            state.players[1].battlefield.push(dummy_creature(host));
            (dummy_aura(id, host), false)
        }
        TargetKind::Land => (basic_land(id, "Forest"), false),
        _ => return,
    };
    if controlled {
        state.players[0].battlefield.push(object);
    } else {
        state.players[1].battlefield.push(object);
    }
    state.next_object_id = state.next_object_id.max(id + 2).max(100);
}

#[test]
fn every_library_card_is_playable() {
    // Every failing card is reported in one run, so bad library entries can be dropped in one pass.
    let previous_hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(|_| {}));
    let mut failures = Vec::new();
    let mut count = 0;
    for card in library::all() {
        match std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| play_library_card(card))) {
            Ok(()) => count += 1,
            Err(payload) => failures.push(format!(
                "{} ({}): {}",
                card.name,
                card.rules_id,
                panic_message(payload.as_ref())
            )),
        }
    }
    std::panic::set_hook(previous_hook);
    assert!(count > 0, "the library must not be empty");
    assert!(
        failures.is_empty(),
        "{} library cards failed:\n{}",
        failures.len(),
        failures.join("\n")
    );
}

fn panic_message(payload: &(dyn std::any::Any + Send)) -> String {
    payload
        .downcast_ref::<String>()
        .cloned()
        .or_else(|| payload.downcast_ref::<&str>().map(|text| (*text).to_owned()))
        .unwrap_or_else(|| "panicked".to_owned())
}

fn play_library_card(card: &app::game::cards::CardDef) {
    let runtime = card.runtime().expect(card.name);
    match &runtime {
        CardDefinition::BasicLand { .. } | CardDefinition::Land { .. } => land_one(card.rules_id),
        CardDefinition::Creature { .. } | CardDefinition::Artifact { .. } | CardDefinition::Enchantment { .. } => {
            cast_one(card, runtime)
        }
        CardDefinition::Vehicle { .. } => cast_one(card, runtime),
        CardDefinition::Equipment { .. } => cast_equipment(card, runtime),
        CardDefinition::Spell { cost, effect, .. } => cast_spell_one(card.rules_id, *cost, effect.clone()),
        CardDefinition::CompoundSpell { cost, effects, .. } => cast_compound(card.rules_id, *cost, effects),
        CardDefinition::ModalSpell { cost, modes, .. } => cast_modal(card.rules_id, *cost, modes),
        CardDefinition::SpellWithCosts { cost, .. } => cast_spell_with_costs(card.rules_id, *cost, &runtime),
        CardDefinition::Aura { .. } => cast_aura(card.rules_id, &runtime),
        CardDefinition::Cycling { inner, .. } => match inner.as_ref() {
            CardDefinition::BasicLand { .. } | CardDefinition::Land { .. } => land_one(card.rules_id),
            CardDefinition::Creature { .. } | CardDefinition::Artifact { .. } | CardDefinition::Enchantment { .. } => {
                cast_one(card, inner.as_ref().clone())
            }
            CardDefinition::Equipment { .. } => cast_equipment(card, inner.as_ref().clone()),
            CardDefinition::Spell { cost, effect, .. } => cast_spell_one(card.rules_id, *cost, effect.clone()),
            CardDefinition::CompoundSpell { cost, effects, .. } => cast_compound(card.rules_id, *cost, effects),
            CardDefinition::ModalSpell { cost, modes, .. } => cast_modal(card.rules_id, *cost, modes),
            CardDefinition::Aura { .. } => cast_aura(card.rules_id, inner),
            _ => {}
        },
        CardDefinition::Flashback { inner, .. } => match inner.as_ref() {
            CardDefinition::Spell { cost, effect, .. } => cast_spell_one(card.rules_id, *cost, effect.clone()),
            CardDefinition::CompoundSpell { cost, effects, .. } => cast_compound(card.rules_id, *cost, effects),
            CardDefinition::Creature { .. } | CardDefinition::Artifact { .. } | CardDefinition::Enchantment { .. } => {
                cast_one(card, inner.as_ref().clone())
            }
            _ => {}
        },
        CardDefinition::XCounters { inner } => cast_x_counters(card, inner.as_ref().clone()),
        CardDefinition::Kicker { inner, .. } => cast_one(card, inner.as_ref().clone()),
        CardDefinition::UpToOneTarget { inner } => {
            if let CardDefinition::Spell { cost, effect, .. } = inner.as_ref() {
                cast_spell_one(card.rules_id, *cost, effect.clone());
            }
        }
        CardDefinition::Planeswalker { .. } => cast_planeswalker(card, &runtime),
        CardDefinition::Unsupported { .. } => panic!("{} is unsupported", card.name),
    }
}

#[test]
fn keyword_data_survives_a_round_trip() {
    let card = library::all()
        .find(|card| matches!(card.name, "Hill Giant Herdgorger"))
        .unwrap();
    let CardDefinition::Creature { keywords, .. } = card.runtime().unwrap() else {
        panic!("expected a creature");
    };
    assert_eq!(keywords, Keywords::default());
}
