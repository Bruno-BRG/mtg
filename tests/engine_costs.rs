use app::game::{
    AdditionalCost, CardDefinition, CardObject, Combat, Command, Cost, Event, Game, GameError, Keywords, ManaColor,
    Phase, Player, SpellEffect, Target,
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

fn creature(id: u64) -> CardObject {
    card(
        id,
        CardDefinition::Creature {
            oracle_id: format!("creature-{id}"),
            cost: Cost::generic(0),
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
    )
}

fn player(id: u8, hand: Vec<CardObject>, mana: Vec<ManaColor>, life: i32, battlefield: Vec<CardObject>) -> Player {
    Player {
        id,
        life,
        hand,
        library: vec![],
        battlefield,
        graveyard: vec![],
        exile: vec![],
        mana,
        land_played: false,
        pending_discards: 0,
    }
}

fn game(hand: Vec<CardObject>, mana: Vec<ManaColor>, life: i32) -> Game {
    game_with(hand, mana, life, vec![])
}

fn game_with(hand: Vec<CardObject>, mana: Vec<ManaColor>, life: i32, battlefield: Vec<CardObject>) -> Game {
    Game {
        schema_version: 4,
        revision: 0,
        seed: 7,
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
            player(1, hand, mana, life, battlefield),
            player(2, vec![], vec![], 20, vec![]),
        ],
    }
}

fn costly_spell(
    cost: Cost,
    effect: SpellEffect,
    kicker: Option<Cost>,
    bonus: Option<SpellEffect>,
    additional: Option<AdditionalCost>,
) -> CardDefinition {
    CardDefinition::SpellWithCosts {
        oracle_id: "costly".into(),
        cost,
        effect,
        kicker,
        bonus,
        additional,
        instead: false,
    }
}

fn cast_command(discard: Option<u64>, sacrifice: Option<u64>, kicked: bool) -> Command {
    Command::CastSpellWithCosts {
        card: 1,
        target: None,
        x: None,
        kicked,
        discard,
        sacrifice,
    }
}

fn resolve_spell(state: Game) -> (Game, Vec<Event>) {
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    state.apply(2, Command::PassPriority).unwrap()
}

#[test]
fn hybrid_twobrid_and_colorless_symbols_parse_and_pay() {
    let hybrid = Cost::parse("{W/U}").unwrap();
    assert_eq!(hybrid.total(), 1);
    assert!(hybrid.is_affordable(&[ManaColor::White]));
    assert!(hybrid.is_affordable(&[ManaColor::Blue]));
    assert!(!hybrid.is_affordable(&[ManaColor::Green]));
    let mut pool = vec![ManaColor::Blue];
    assert!(hybrid.pay(&mut pool));
    assert!(pool.is_empty());

    // Fixed pips are matched before hybrid symbols so the hybrid can use the leftover.
    let mixed = Cost::parse("{W}{W/U}").unwrap();
    let mut pool = vec![ManaColor::Blue, ManaColor::White];
    assert!(mixed.pay(&mut pool));
    assert!(pool.is_empty());

    let twobrid = Cost::parse("{2/W}").unwrap();
    assert_eq!(twobrid.total(), 2);
    let mut pool = vec![ManaColor::Colorless, ManaColor::Colorless];
    assert!(twobrid.pay(&mut pool));
    assert!(pool.is_empty());
    let mut pool = vec![ManaColor::White];
    assert!(twobrid.pay(&mut pool));
    assert!(pool.is_empty());
    assert!(twobrid.is_affordable(&[ManaColor::Green, ManaColor::Green]));

    let colorless = Cost::parse("{C}").unwrap();
    assert!(colorless.is_affordable(&[ManaColor::Colorless]));
    assert!(!colorless.is_affordable(&[ManaColor::White]));
    let mut pool = vec![ManaColor::Colorless];
    assert!(colorless.pay(&mut pool));
    assert!(pool.is_empty());
}

#[test]
fn phyrexian_pays_matching_mana_first_then_two_life() {
    let cost = Cost::parse("{W/P}").unwrap();
    assert_eq!(cost.total(), 1);

    let mut pool = vec![ManaColor::White];
    let mut life = 20;
    assert!(cost.pay_with_x_and_life(&mut pool, 0, &mut life));
    assert!(pool.is_empty());
    assert_eq!(life, 20);

    let mut pool = Vec::new();
    let mut life = 20;
    assert!(cost.pay_with_x_and_life(&mut pool, 0, &mut life));
    assert!(pool.is_empty());
    assert_eq!(life, 18);

    // Paying would leave 0 life, so the cost is rejected and nothing changes.
    let mut pool = Vec::new();
    let mut life = 2;
    assert!(!cost.pay_with_x_and_life(&mut pool, 0, &mut life));
    assert!(pool.is_empty());
    assert_eq!(life, 2);

    // Affordability uses the same plan as payment.
    assert!(!cost.is_affordable_with_x_and_life(&[], 0, 2));
    assert!(cost.is_affordable_with_x_and_life(&[], 0, 3));
}

#[test]
fn kicked_spell_charges_the_kicker_and_resolves_the_bonus() {
    let spell = costly_spell(
        Cost::generic(1),
        SpellEffect::GainLife { amount: 2 },
        Some(Cost::generic(2)),
        Some(SpellEffect::GainLife { amount: 3 }),
        None,
    );

    let state = game(vec![card(1, spell.clone())], vec![ManaColor::Colorless; 4], 20);
    let (state, _) = state.apply(1, cast_command(None, None, false)).unwrap();
    assert_eq!(state.players[0].mana.len(), 3);
    let (state, events) = resolve_spell(state);
    assert_eq!(state.players[0].life, 22);
    assert!(events.contains(&Event::LifeGained { player: 1, amount: 2 }));

    let state = game(vec![card(1, spell)], vec![ManaColor::Colorless; 4], 20);
    let (state, _) = state.apply(1, cast_command(None, None, true)).unwrap();
    assert_eq!(state.players[0].mana.len(), 1);
    let (state, events) = resolve_spell(state);
    assert_eq!(state.players[0].life, 25);
    assert!(events.contains(&Event::LifeGained { player: 1, amount: 2 }));
    assert!(events.contains(&Event::LifeGained { player: 1, amount: 3 }));
}

#[test]
fn legal_actions_offer_the_kicked_cast_only_when_it_is_payable() {
    let spell = costly_spell(
        Cost::generic(1),
        SpellEffect::GainLife { amount: 1 },
        Some(Cost::generic(2)),
        Some(SpellEffect::GainLife { amount: 1 }),
        None,
    );
    let state = game(vec![card(1, spell)], vec![ManaColor::Colorless; 3], 20);
    let actions = state.legal_actions(1).unwrap();
    assert!(
        actions
            .iter()
            .any(|action| matches!(action, Command::CastSpellWithCosts { kicked: false, .. }))
    );
    assert!(
        actions
            .iter()
            .any(|action| matches!(action, Command::CastSpellWithCosts { kicked: true, .. }))
    );

    let state = game(
        vec![card(
            1,
            costly_spell(
                Cost::generic(1),
                SpellEffect::GainLife { amount: 1 },
                Some(Cost::generic(2)),
                Some(SpellEffect::GainLife { amount: 1 }),
                None,
            ),
        )],
        vec![ManaColor::Colorless],
        20,
    );
    let actions = state.legal_actions(1).unwrap();
    assert!(
        actions
            .iter()
            .any(|action| matches!(action, Command::CastSpellWithCosts { kicked: false, .. }))
    );
    assert!(
        !actions
            .iter()
            .any(|action| matches!(action, Command::CastSpellWithCosts { kicked: true, .. }))
    );
}

#[test]
fn legal_actions_consider_life_for_phyrexian_spells() {
    let spell = costly_spell(
        Cost::parse("{W/P}").unwrap(),
        SpellEffect::GainLife { amount: 1 },
        None,
        None,
        None,
    );
    let state = game(vec![card(1, spell)], vec![], 3);
    assert!(
        state
            .legal_actions(1)
            .unwrap()
            .iter()
            .any(|action| matches!(action, Command::CastSpellWithCosts { .. }))
    );

    let state = game(
        vec![card(
            1,
            costly_spell(
                Cost::parse("{W/P}").unwrap(),
                SpellEffect::GainLife { amount: 1 },
                None,
                None,
                None,
            ),
        )],
        vec![],
        2,
    );
    assert!(
        !state
            .legal_actions(1)
            .unwrap()
            .iter()
            .any(|action| matches!(action, Command::CastSpellWithCosts { .. }))
    );
}

#[test]
fn additional_discard_cost_is_paid_as_the_spell_is_cast() {
    let spell = costly_spell(
        Cost::generic(0),
        SpellEffect::GainLife { amount: 1 },
        None,
        None,
        Some(AdditionalCost::Discard),
    );
    let fodder = card(
        2,
        CardDefinition::Unsupported {
            oracle_id: "fodder".into(),
        },
    );
    let state = game(vec![card(1, spell), fodder], vec![], 20);
    let actions = state.legal_actions(1).unwrap();
    assert!(actions.contains(&cast_command(Some(2), None, false)));

    let (state, events) = state.apply(1, cast_command(Some(2), None, false)).unwrap();
    assert!(state.players[0].hand.iter().all(|held| held.id != 2));
    assert!(state.players[0].graveyard.iter().any(|card| card.id == 2));
    assert!(events.contains(&Event::Discarded { player: 1, object: 2 }));

    // Missing the discard choice is rejected before any state changes.
    let untouched = game(
        vec![card(
            1,
            costly_spell(
                Cost::generic(0),
                SpellEffect::GainLife { amount: 1 },
                None,
                None,
                Some(AdditionalCost::Discard),
            ),
        )],
        vec![],
        20,
    );
    assert_eq!(
        untouched.apply(1, cast_command(None, None, false)),
        Err(GameError::IllegalAction)
    );
    assert_eq!(untouched.players[0].hand.len(), 1);
}

#[test]
fn additional_sacrifice_cost_is_paid_as_the_spell_is_cast() {
    let spell = costly_spell(
        Cost::generic(0),
        SpellEffect::GainLife { amount: 1 },
        None,
        None,
        Some(AdditionalCost::SacrificeCreature),
    );
    let state = game_with(vec![card(1, spell)], vec![], 20, vec![creature(10)]);
    let actions = state.legal_actions(1).unwrap();
    assert!(actions.contains(&cast_command(None, Some(10), false)));

    let (state, events) = state.apply(1, cast_command(None, Some(10), false)).unwrap();
    assert!(state.players[0].battlefield.is_empty());
    assert!(state.players[0].graveyard.iter().any(|card| card.id == 10));
    assert!(events.iter().any(|event| matches!(
        event,
        Event::PermanentDestroyed { object: 10, .. } | Event::CreatureDied { object: 10, .. }
    )));

    // Without a chosen creature the cast is illegal and leaves the board untouched.
    let untouched = game_with(
        vec![card(
            1,
            costly_spell(
                Cost::generic(0),
                SpellEffect::GainLife { amount: 1 },
                None,
                None,
                Some(AdditionalCost::SacrificeCreature),
            ),
        )],
        vec![],
        20,
        vec![creature(10)],
    );
    assert_eq!(
        untouched.apply(1, cast_command(None, None, false)),
        Err(GameError::IllegalAction)
    );
    assert_eq!(untouched.players[0].battlefield.len(), 1);
}

#[test]
fn additional_life_cost_is_paid_and_rejected_when_it_would_be_fatal() {
    let spell = costly_spell(
        Cost::generic(0),
        SpellEffect::GainLife { amount: 1 },
        None,
        None,
        Some(AdditionalCost::PayLife(3)),
    );
    let state = game(vec![card(1, spell)], vec![], 10);
    let (state, events) = state.apply(1, cast_command(None, None, false)).unwrap();
    assert_eq!(state.players[0].life, 7);
    assert!(events.contains(&Event::LifeLost { player: 1, amount: 3 }));

    let untouched = game(
        vec![card(
            1,
            costly_spell(
                Cost::generic(0),
                SpellEffect::GainLife { amount: 1 },
                None,
                None,
                Some(AdditionalCost::PayLife(3)),
            ),
        )],
        vec![],
        3,
    );
    assert_eq!(
        untouched.apply(1, cast_command(None, None, false)),
        Err(GameError::IllegalAction)
    );
    assert_eq!(untouched.players[0].life, 3);
    assert!(untouched.stack.is_empty());
}

#[test]
fn richer_costs_and_commands_round_trip_through_serde() {
    let cost = Cost::parse("{2}{W/U}{W/P}{C}").unwrap();
    assert_eq!(cost.hybrid.iter().flatten().count(), 1);
    assert_eq!(cost.phyrexian.iter().flatten().count(), 1);
    assert_eq!(cost.colorless, 1);
    let json = serde_json::to_string(&cost).unwrap();
    assert_eq!(serde_json::from_str::<Cost>(&json).unwrap(), cost);

    // Older serialized costs without the new fields still load.
    let legacy: Cost = serde_json::from_str(r#"{"generic":2,"white":1,"blue":0,"black":0,"red":0,"green":0}"#).unwrap();
    assert_eq!(legacy.generic, 2);
    assert!(legacy.hybrid.iter().all(Option::is_none));

    let command = Command::CastSpellWithCosts {
        card: 7,
        target: Some(Target::Player(2)),
        x: Some(2),
        kicked: true,
        discard: Some(3),
        sacrifice: None,
    };
    let json = serde_json::to_string(&command).unwrap();
    assert_eq!(serde_json::from_str::<Command>(&json).unwrap(), command);

    let definition = costly_spell(
        Cost::parse("{1}{G}").unwrap(),
        SpellEffect::Draw { cards: 1 },
        Some(Cost::parse("{2}").unwrap()),
        Some(SpellEffect::GainLife { amount: 2 }),
        Some(AdditionalCost::PayLife(2)),
    );
    let json = serde_json::to_string(&definition).unwrap();
    assert_eq!(serde_json::from_str::<CardDefinition>(&json).unwrap(), definition);
}
