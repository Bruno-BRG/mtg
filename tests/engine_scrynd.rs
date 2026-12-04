use app::game::{
    CardDefinition, CardObject, Combat, Command, Cost, Event, Game, Keywords, ManaColor, Phase, Player, SpellEffect,
    choose_bot_action,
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

fn land(id: u64, name: &str) -> CardObject {
    card(
        id,
        CardDefinition::BasicLand {
            oracle_id: format!("oracle-{id}"),
            name: name.into(),
            mana: ManaColor::Green,
        },
    )
}

fn spell(id: u64, effect: SpellEffect) -> CardObject {
    card(
        id,
        CardDefinition::Spell {
            oracle_id: format!("spell-{id}"),
            cost: Cost::generic(0),
            effect,
        },
    )
}

/// Builds a two-seat game with `spell` in seat 1's hand and `top_first` as the library in
/// top-to-bottom order (the internal vector stores the top at the end).
fn game(spell: CardObject, top_first: &[CardObject]) -> Game {
    Game {
        schema_version: 4,
        revision: 0,
        seed: 42,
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
                graveyard: vec![],
                exile: vec![],
                hand: vec![spell],
                library: top_first.iter().rev().cloned().collect(),
                battlefield: vec![],
                mana: vec![],
                land_played: false,
                pending_discards: 0,
            },
            Player {
                id: 2,
                life: 20,
                graveyard: vec![],
                exile: vec![],
                hand: vec![],
                library: vec![],
                battlefield: vec![],
                mana: vec![],
                land_played: false,
                pending_discards: 0,
            },
        ],
    }
}

/// Casts seat 1's only spell and lets it resolve, returning the resulting state and events.
fn resolve_spell(state: Game) -> (Game, Vec<Event>) {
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
    let (state, _) = state.apply(1, Command::PassPriority).unwrap();
    state.apply(2, Command::PassPriority).unwrap()
}

fn top_first(state: &Game) -> Vec<u64> {
    state.players[0].library.iter().rev().map(|object| object.id).collect()
}

#[test]
fn scry_two_decides_each_card_in_order() {
    let state = game(
        spell(1, SpellEffect::Scry { count: 2 }),
        &[
            land(61, "Top"),
            land(62, "Second"),
            land(63, "Third"),
            land(64, "Fourth"),
        ],
    );
    let (state, events) = resolve_spell(state);
    assert!(events.contains(&Event::Scried { player: 1, count: 2 }));
    assert_eq!(state.pending_choices.len(), 1);
    assert_eq!(state.pending_choices[0].cards, vec![61, 62]);
    assert_eq!(state.pending_choices[0].decided, 0);

    // Keep the first card; the next decision is for the second.
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: true }).unwrap();
    assert_eq!(state.pending_choices.len(), 1);
    assert_eq!(state.pending_choices[0].cards, vec![61, 62]);
    assert_eq!(state.pending_choices[0].decided, 1);
    assert_eq!(top_first(&state), vec![61, 62, 63, 64]);

    // Put the second on the bottom; the kept card stays first, then the untouched rest.
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: false }).unwrap();
    assert!(state.pending_choices.is_empty());
    assert_eq!(top_first(&state), vec![61, 63, 64, 62]);
}

#[test]
fn scry_three_is_bounded_by_the_library_size() {
    let state = game(
        spell(1, SpellEffect::Scry { count: 3 }),
        &[land(61, "Top"), land(62, "Bottom")],
    );
    let (state, events) = resolve_spell(state);
    // Only two cards exist, so the event reports two and only two decisions are queued.
    assert!(events.contains(&Event::Scried { player: 1, count: 2 }));
    assert_eq!(state.pending_choices.len(), 1);
    assert_eq!(state.pending_choices[0].cards, vec![61, 62]);

    let (state, _) = state.apply(1, Command::AnswerChoice { accept: true }).unwrap();
    assert_eq!(state.pending_choices.len(), 1);
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: false }).unwrap();
    assert!(state.pending_choices.is_empty());
    assert_eq!(top_first(&state), vec![61, 62]);
}

#[test]
fn surveil_two_sends_only_declined_cards_to_the_graveyard() {
    let state = game(
        spell(1, SpellEffect::Surveil { count: 2 }),
        &[
            land(61, "Top"),
            land(62, "Declined"),
            land(63, "Third"),
            land(64, "Fourth"),
        ],
    );
    let (state, events) = resolve_spell(state);
    assert!(events.contains(&Event::Surveilled { player: 1, count: 2 }));
    assert_eq!(state.pending_choices[0].cards, vec![61, 62]);

    let (state, _) = state.apply(1, Command::AnswerChoice { accept: true }).unwrap();
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: false }).unwrap();
    assert!(state.pending_choices.is_empty());
    // The kept card stays on top; the declined one leaves the library.
    assert_eq!(top_first(&state), vec![61, 63, 64]);
    // Only the declined card joins the resolved spell in the graveyard.
    assert!(state.players[0].graveyard.iter().any(|object| object.id == 62));
    assert!(!state.players[0].graveyard.iter().any(|object| object.id == 61));
}

#[test]
fn pending_scry_card_is_visible_only_to_the_choosing_seat() {
    let state = game(
        spell(1, SpellEffect::Scry { count: 2 }),
        &[land(61, "HiddenTop"), land(62, "Second")],
    );
    let (state, _) = resolve_spell(state);

    let chooser = state.view_for(1).unwrap();
    let shown = chooser.pending_card.as_ref().expect("the chooser sees the card");
    assert_eq!(shown.id, 61);
    assert!(serde_json::to_string(&chooser).unwrap().contains("HiddenTop"));

    let opponent = state.view_for(2).unwrap();
    assert!(opponent.pending_card.is_none());
    let opponent_json = serde_json::to_string(&opponent).unwrap();
    assert!(!opponent_json.contains("HiddenTop"));
    assert!(!opponent_json.contains("oracle-61"));

    // After the first decision the view advances to the second card for the chooser only.
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: true }).unwrap();
    assert_eq!(state.view_for(1).unwrap().pending_card.unwrap().id, 62);
    assert!(state.view_for(2).unwrap().pending_card.is_none());
}

#[test]
fn wrong_seat_choice_is_rejected_without_mutation() {
    let state = game(
        spell(1, SpellEffect::Scry { count: 2 }),
        &[land(61, "Top"), land(62, "Second")],
    );
    let (state, _) = resolve_spell(state);
    let before = state.clone();

    assert!(state.apply(2, Command::AnswerChoice { accept: true }).is_err());
    assert_eq!(state, before);
    assert_eq!(state.players[0].library, before.players[0].library);
    assert_eq!(state.pending_choices.len(), 1);
    assert_eq!(state.pending_choices[0].decided, 0);

    // The legal chooser can still answer the untouched decision.
    let (state, _) = state.apply(1, Command::AnswerChoice { accept: true }).unwrap();
    assert_eq!(state.pending_choices.len(), 1);
    assert_eq!(state.pending_choices[0].decided, 1);
}

#[test]
fn bot_keeps_a_land_while_short_on_mana() {
    let state = game(
        spell(1, SpellEffect::Scry { count: 1 }),
        &[land(61, "Top"), land(62, "Second")],
    );
    let (state, _) = resolve_spell(state);
    let view = state.view_for(1).unwrap();
    let legal = state.legal_actions(1).unwrap();
    assert_eq!(
        choose_bot_action(&view, &legal),
        Some(Command::AnswerChoice { accept: true })
    );
}
