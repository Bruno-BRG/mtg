use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Game, GameError, Keywords, ManaColor, Phase, Player, SpellEffect,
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

fn artifact(id: u64) -> CardObject {
    card(
        id,
        CardDefinition::Artifact {
            oracle_id: format!("artifact-{id}"),
            cost: Cost::generic(0),
            activated: vec![],
            triggers: vec![],
        },
    )
}

fn planeswalker(id: u64) -> CardObject {
    let mut object = card(
        id,
        CardDefinition::Planeswalker {
            oracle_id: format!("planeswalker-{id}"),
            cost: Cost::generic(0),
            loyalty: 3,
            abilities: vec![],
        },
    );
    object.plus_one = 3;
    object
}

fn costly_spell(additional: app::game::AdditionalCost) -> CardDefinition {
    CardDefinition::SpellWithCosts {
        oracle_id: "costly".into(),
        cost: Cost::generic(0),
        effect: SpellEffect::GainLife { amount: 1 },
        kicker: None,
        bonus: None,
        additional: Some(additional),
        instead: false,
    }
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

fn game(hand: Vec<CardObject>, battlefield: Vec<CardObject>) -> Game {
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
            player(1, hand, vec![], 20, battlefield),
            player(2, vec![], vec![], 20, vec![]),
        ],
    }
}

fn cast_command(sacrifice: Option<u64>) -> Command {
    Command::CastSpellWithCosts {
        card: 1,
        target: None,
        x: None,
        kicked: false,
        discard: None,
        sacrifice,
    }
}

#[test]
fn sacrifice_artifact_cast_lists_only_artifacts() {
    let spell = costly_spell(app::game::AdditionalCost::SacrificeArtifact);
    let state = game(vec![card(1, spell)], vec![artifact(10), creature(11)]);
    let actions = state.legal_actions(1).unwrap();
    assert!(actions.contains(&cast_command(Some(10))));
    assert!(!actions.contains(&cast_command(Some(11))));
}

#[test]
fn sacrifice_artifact_cast_sacrifices_and_rejects_bad_choices() {
    let spell = costly_spell(app::game::AdditionalCost::SacrificeArtifact);
    let state = game(vec![card(1, spell)], vec![artifact(10), creature(11)]);
    let (state, _) = state.apply(1, cast_command(Some(10))).unwrap();
    assert!(state.players[0].battlefield.iter().any(|object| object.id == 11));
    assert!(state.players[0].battlefield.iter().all(|object| object.id != 10));
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 10));

    // A non-artifact sacrifice choice is rejected and leaves everything in place.
    let spell = costly_spell(app::game::AdditionalCost::SacrificeArtifact);
    let untouched = game(vec![card(1, spell)], vec![artifact(10), creature(11)]);
    assert_eq!(
        untouched.apply(1, cast_command(Some(11))),
        Err(GameError::IllegalAction)
    );
    assert_eq!(untouched.players[0].battlefield.len(), 2);

    // Missing the sacrifice choice is rejected as well.
    let spell = costly_spell(app::game::AdditionalCost::SacrificeArtifact);
    let untouched = game(vec![card(1, spell)], vec![artifact(10)]);
    assert_eq!(untouched.apply(1, cast_command(None)), Err(GameError::IllegalAction));
    assert_eq!(untouched.players[0].battlefield.len(), 1);
}

#[test]
fn sacrifice_creature_or_planeswalker_cast_lists_both() {
    let spell = costly_spell(app::game::AdditionalCost::SacrificeCreatureOrPlaneswalker);
    let state = game(vec![card(1, spell)], vec![creature(10), planeswalker(12), artifact(13)]);
    let actions = state.legal_actions(1).unwrap();
    assert!(actions.contains(&cast_command(Some(10))));
    assert!(actions.contains(&cast_command(Some(12))));
    assert!(!actions.contains(&cast_command(Some(13))));
}

#[test]
fn sacrifice_creature_or_planeswalker_cast_sacrifices_and_rejects_bad_choices() {
    let spell = costly_spell(app::game::AdditionalCost::SacrificeCreatureOrPlaneswalker);
    let state = game(vec![card(1, spell)], vec![planeswalker(12)]);
    let (state, _) = state.apply(1, cast_command(Some(12))).unwrap();
    assert!(state.players[0].battlefield.is_empty());
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 12));

    // An unrelated permanent is not a legal sacrifice choice.
    let spell = costly_spell(app::game::AdditionalCost::SacrificeCreatureOrPlaneswalker);
    let untouched = game(vec![card(1, spell)], vec![artifact(13)]);
    assert_eq!(
        untouched.apply(1, cast_command(Some(13))),
        Err(GameError::IllegalAction)
    );
    assert_eq!(untouched.players[0].battlefield.len(), 1);
    assert!(untouched.stack.is_empty());
}

#[test]
fn sacrifice_creature_choices_still_work() {
    let spell = costly_spell(app::game::AdditionalCost::SacrificeCreature);
    let state = game(vec![card(1, spell)], vec![creature(10), planeswalker(12)]);
    let actions = state.legal_actions(1).unwrap();
    assert!(actions.contains(&cast_command(Some(10))));
    assert!(!actions.contains(&cast_command(Some(12))));

    let (state, _) = state.apply(1, cast_command(Some(10))).unwrap();
    assert!(state.players[0].battlefield.iter().any(|object| object.id == 12));
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 10));
}
