//! Data-driven card definitions.
//!
//! A card entry is data: identity, printed cost, kind, keywords, and the abilities the
//! engine can execute. Mechanics live in the engine, so teaching the engine a new card
//! is usually a small entry here plus a test. Cards whose rules need primitives the
//! engine does not have stay out of the library and are rejected as unsupported.

pub mod library;

use super::{
    ActivatedAbility, ActivatedEffect, AdditionalCost, Amount, ArtifactTokenKind, AuraTarget, CardDefinition,
    Condition, Cost, CyclingKind, DigFilter, DiscardScope, Duration, Filter, Keywords, LandDestination, LandFilter,
    LibraryFilter, LoyaltyAbility, ManaColor, ManaKind, MillScope, SpellEffect, TargetKind, TriggerEvent,
    TriggeredAbility, TriggeredEffect,
};

/// The data behind one card. `rules_id` starts as the printing's Scryfall id until a
/// shared rules identity exists; the engine only relies on it being stable.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct CardDef {
    pub rules_id: &'static str,
    pub name: &'static str,
    /// Printed mana cost as text, kept compact so a card stays one entry. The engine
    /// parses it when it needs the generic component or the colored pips.
    pub cost: &'static str,
    pub kind: Kind,
    pub keywords: &'static [Keyword],
    pub abilities: &'static [Ability],
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Land,
    Creature {
        power: i32,
        toughness: i32,
    },
    Instant,
    Sorcery,
    Enchantment,
    Artifact,
    /// A Vehicle artifact with printed power/toughness and a crew cost.
    Vehicle {
        power: i32,
        toughness: i32,
    },
    Planeswalker {
        loyalty: u8,
    },
    Other,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Keyword {
    Flying,
    Trample,
    FirstStrike,
    DoubleStrike,
    Vigilance,
    Haste,
    Deathtouch,
    Lifelink,
    Reach,
    Menace,
    Defender,
    Flash,
    Hexproof,
    Shroud,
    Indestructible,
    /// Protection from one color, from creatures, or from artifacts.
    Protection(ProtectionFrom),
    /// Ward {N}: the first opponent to target it must pay N generic or lose the spell.
    Ward(u8),
    /// The catalog lists Cycling among a card's keywords. The engine models it with
    /// `Ability::Cycling` (which carries the cost); this marker only keeps the card's
    /// keyword line intact.
    Cycling,
    /// "This creature enters the battlefield tapped." The permanent enters tapped whenever it
    /// comes into play from any zone.
    EntersTapped,
    /// "This creature can't block."
    CantBlock,
    /// "This creature can't be blocked."
    CantBeBlocked,
    /// "This creature attacks each combat if able."
    AttacksEachCombatIfAble,
    /// "This creature can't attack."
    CantAttack,
    /// "Convoke (Your creatures can help cast this spell. Each creature you tap while
    /// casting this spell pays for {1} or one mana of that creature's color.)"
    Convoke,
}

/// The qualities a protection ability names.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ProtectionFrom {
    Color(ManaColor),
    Creatures,
    Artifacts,
}

/// The events the engine can trigger on today.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Trigger {
    EntersBattlefield,
    Dies,
    LeavesBattlefield,
    Attacks,
    Upkeep,
    Landfall,
    SpellCast,
    CombatDamage,
    AnotherCreatureEnters,
    AnotherCreatureDies,
    YouGainLife,
    CreatureEntersAny,
    CreatureEntersAnyOther,
    ArtifactEnters,
    EnchantmentEnters,
    CreatureAttacks,
    YouAttack,
    CreatureDiesAny,
    YouDraw,
    CreatureSpellCast,
    InstantOrSorcerySpellCast,
    ArtifactSpellCast,
    EnchantmentSpellCast,
    NoncreatureSpellCast,
    MulticoloredSpellCast,
    /// Beginning of your upkeep.
    AtUpkeep,
    /// Beginning of your combat.
    AtBeginCombat,
    /// Beginning of your end step.
    AtEndStep,
    /// Beginning of each upkeep, on any player's turn.
    EachUpkeep,
    /// Beginning of each end step, on any player's turn.
    EachEndStep,
    YouLoseLife,
    OpponentLosesLife,
    OpponentGainsLife,
    YouDiscard,
    YouCycle,
}

/// Effects the engine can resolve today. A card that needs anything else is exotic for
/// now and must not be approximated with these.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Effect {
    GainLife(u16),
    GainLifeAndDraw {
        life: u16,
        cards: u8,
    },
    AddCounterSelfAndDraw {
        count: u8,
        cards: u8,
    },
    DamageEachOpponentAndGain {
        amount: u16,
        gain: u16,
    },
    CreateTokenAndGainLife {
        power: i16,
        toughness: i16,
        count: u8,
        keywords: &'static [Keyword],
        life: u16,
    },
    Draw(u8),
    /// Draws cards equal to the chosen X value.
    DrawX,
    LoseLife(u16),
    /// `None` means "one mana of any color" and requires the activator's choice.
    AddMana {
        amount: u8,
        color: Option<ManaColor>,
    },
    Damage {
        amount: u16,
        target: TargetKind,
    },
    /// Deals damage equal to the chosen X value to the target.
    DamageX {
        target: TargetKind,
    },
    Destroy {
        target: TargetKind,
    },
    Exile {
        target: TargetKind,
    },
    /// Flicker: exile the target permanent, then return it as a new object.
    Flicker {
        target: TargetKind,
    },
    /// Exile the target permanent until the source leaves the battlefield.
    ExileUntilLeaves {
        target: TargetKind,
    },
    /// Return one of the controller's exiled cards to their hand.
    ReturnFromExile {
        target: TargetKind,
    },
    /// Exile every card in the chosen graveyards.
    ExileGraveyard {
        scope: MillScope,
    },
    Pump {
        power: i16,
        toughness: i16,
        target: TargetKind,
    },
    SearchLand {
        count: u8,
        tapped: bool,
        filter: LandFilter,
        destination: LandDestination,
    },
    Mill {
        count: u8,
        scope: MillScope,
    },
    SearchLibrary {
        count: u8,
        filter: LibraryFilter,
    },
    PumpSelf {
        power: i16,
        toughness: i16,
    },
    AddCounterSelf(u8),
    GrantKeyword {
        keyword: Keyword,
        target: TargetKind,
    },
    GrantKeywordSelf(Keyword),
    CreateToken {
        power: i16,
        toughness: i16,
        count: u8,
        keywords: &'static [Keyword],
    },
    CreateTreasure {
        count: u8,
        tapped: bool,
    },
    CreateClue(u8),
    CreateFood(u8),
    CreateBlood(u8),
    CounterUnlessPays {
        amount: u8,
        target: TargetKind,
    },
    UntapSelf,
    EachOpponentLoses(u16),
    DamageEachOpponent(u16),
    EachPlayerLoses(u16),
    EachPlayerDraws(u8),
    Discard {
        count: u8,
        scope: DiscardScope,
    },
    ReturnFromGraveyard {
        target: TargetKind,
    },
    ReturnFromGraveyardToBattlefield {
        target: TargetKind,
    },
    Counter {
        target: TargetKind,
    },
    AddCounter {
        count: u8,
        target: TargetKind,
    },
    CantBlock {
        target: TargetKind,
    },
    CantBeBlocked {
        target: TargetKind,
    },
    DrawThenDiscard {
        draw: u8,
        discard: u8,
    },
    AddCounterEachOther(u8),
    DrainTarget {
        loss: u16,
        gain: u16,
    },
    DrawAndLoseLife {
        draw: u8,
        life: u16,
    },
    MayDraw(u8),
    MaySearchBasicLand,
    MayTapTarget,
    /// The controller may resolve this spell effect ("you may destroy/return/…").
    May(SpellEffect),
    /// The controller may gain this much life.
    MayGainLife(u16),
    DamageAllCreatures(u16),
    PumpAll {
        power: i16,
        toughness: i16,
        controller_only: bool,
    },
    Bounce {
        target: TargetKind,
    },
    /// Puts the target permanent on top of its owner's library.
    PutOnLibraryTop {
        target: TargetKind,
    },
    /// Puts the target permanent on the bottom of its owner's library.
    PutOnLibraryBottom {
        target: TargetKind,
    },
    /// Looks at the top `count` cards; one matching `filter` may go into hand, and the rest go on
    /// the bottom.
    Dig {
        count: u8,
        filter: DigFilter,
    },
    Tap {
        target: TargetKind,
    },
    Untap {
        target: TargetKind,
    },
    DrawToTarget(u8),
    Scry(u8),
    Surveil(u8),
    LifeToTarget {
        amount: u16,
        gain: bool,
    },
    /// Gain control of target permanent for the rest of the game.
    GainControl {
        target: TargetKind,
    },
    /// Threaten-style control change: the permanent returns to its owner at end of turn.
    GainControlUntilEot {
        target: TargetKind,
    },
    /// Create a token that is a copy of target creature permanent.
    CopyTarget {
        target: TargetKind,
    },
    /// Deals a dynamic amount of damage, e.g. "equal to the number of creatures you control".
    DamageAmount {
        amount: Amount,
        target: TargetKind,
    },
    /// Draws a dynamic number of cards, e.g. "for each artifact you control".
    DrawAmount(Amount),
    GainLifeAmount(Amount),
    PumpAmount {
        power: Amount,
        toughness: Amount,
        target: TargetKind,
    },
    DrainAmount(Amount),
    MillAmount {
        count: Amount,
        scope: MillScope,
    },
    /// Resolves `then` only while `condition` holds.
    Conditional {
        condition: Condition,
        then: &'static Effect,
    },
    /// Looks at the top `count` cards; one matching `filter` may go into hand, and the rest go
    /// into the controller's graveyard.
    DigToGraveyard {
        count: u8,
        filter: DigFilter,
    },
}

/// A mandatory additional cost written in the DSL.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Additional {
    Discard,
    SacrificeCreature,
    PayLife(u8),
    SacrificeArtifact,
    SacrificeCreatureOrPlaneswalker,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Ability {
    Triggered {
        when: Trigger,
        effect: &'static [Effect],
    },
    Activated {
        tap: bool,
        mana: &'static str,
        effect: &'static [Effect],
    },
    SacrificeActivated {
        tap: bool,
        mana: &'static str,
        effect: &'static [Effect],
    },
    /// The controller discards a card as an additional cost.
    DiscardActivated {
        tap: bool,
        mana: &'static str,
        effect: &'static [Effect],
    },
    /// The controller discards a card and sacrifices the source as additional costs.
    DiscardSacrificeActivated {
        tap: bool,
        mana: &'static str,
        effect: &'static [Effect],
    },
    /// The controller sacrifices another creature as an additional cost.
    SacrificeOtherActivated {
        tap: bool,
        mana: &'static str,
        effect: &'static [Effect],
    },
    Spell {
        effect: &'static [Effect],
    },
    /// An instant or sorcery with an optional kicker and/or a mandatory additional cost.
    /// `kicker` is the extra mana cost paid for the kicked cast; `bonus` resolves after
    /// `effect` when kicked.
    SpellWithCosts {
        effect: &'static [Effect],
        kicker: Option<&'static str>,
        bonus: &'static [Effect],
        additional: Option<Additional>,
    },
    Modal {
        modes: &'static [&'static [Effect]],
    },
    Static {
        anthem: Option<(i16, i16)>,
        keywords: &'static [Keyword],
        include_self: bool,
    },
    LandMana {
        colors: &'static [ManaColor],
        enters_tapped: bool,
    },
    Aura {
        pump_power: i16,
        pump_toughness: i16,
        keywords: &'static [Keyword],
    },
    /// An aura that enchants a land and grants it a `{T}` ability, with an optional
    /// enter-the-battlefield trigger for the aura itself.
    LandAura {
        /// The effects of the `{T}` ability granted to the enchanted land.
        effect: &'static [Effect],
        /// The aura's own enter-the-battlefield trigger, if any.
        enters: &'static [Effect],
    },
    /// A creature aura with a static bonus plus an activated ability granted to the host.
    AuraGrant {
        pump_power: i16,
        pump_toughness: i16,
        keywords: &'static [Keyword],
        tap: bool,
        mana: &'static str,
        effect: &'static [Effect],
        enters: &'static [Effect],
    },
    /// A creature aura with a static bonus and its own "Sacrifice this Aura" ability.
    AuraSacrifice {
        pump_power: i16,
        pump_toughness: i16,
        keywords: &'static [Keyword],
        tap: bool,
        mana: &'static str,
        effect: &'static [Effect],
        enters: &'static [Effect],
    },
    /// A land aura that grants a `{T}` ability and has its own sacrifice ability.
    LandAuraSacrifice {
        effect: &'static [Effect],
        enters: &'static [Effect],
        tap: bool,
        mana: &'static str,
        sacrifice_effect: &'static [Effect],
    },
    /// The permanent enters the battlefield with this many +1/+1 counters.
    EntersWithCounters(u8),
    /// The permanent enters the battlefield with X +1/+1 counters, where X is the value paid
    /// for its `{X}` cost.
    EntersWithXCounters,
    /// Crew N: tap untapped creatures you control with total power >= N to make the
    /// Vehicle an artifact creature until end of turn.
    Crew {
        n: u8,
    },
    /// An equipment's static bonus for the equipped creature plus its equip cost.
    Equipment {
        pump_power: i16,
        pump_toughness: i16,
        keywords: &'static [Keyword],
        equip: &'static str,
    },
    /// Cycling: pay this mana cost, discard the card from hand, then draw a card. Usable
    /// by any card kind while the card is in hand.
    Cycling {
        cost: &'static str,
    },
    /// Basic landcycling: pay this mana cost, discard the card from hand, then search the
    /// library for a basic land card and put it into your hand.
    LandCycling {
        cost: &'static str,
    },
    /// Flashback: the card may also be cast from its graveyard for this cost, then exiled
    /// instead of going to the graveyard.
    Flashback {
        cost: &'static str,
    },
    /// Kicker on a creature: it may be cast for its normal cost plus `cost`. A kicked
    /// creature enters with `counters` +1/+1 counters.
    Kicker {
        cost: &'static str,
        counters: u8,
    },
    /// A trigger that applies only when the creature was kicked when cast, for example "When
    /// this creature enters, if it was kicked, ...". Only enter triggers are supported.
    KickedTriggered {
        when: Trigger,
        effect: &'static [Effect],
    },
    /// Keywords a creature has only when it was kicked, for example "If this creature was
    /// kicked, it enters with flying and haste".
    KickedKeywords(&'static [Keyword]),
    /// A saga chapter: its effect resolves when the saga's lore counter reaches `number`.
    Chapter {
        number: u8,
        effect: &'static [Effect],
    },
    /// A spell with "up to one target": it may be cast without its target, and then does
    /// nothing. Only single-effect spells are supported.
    UpToOneTarget,
    /// Marks a kicker spell whose kicked text replaces its normal effect ("it deals 4 damage
    /// instead") rather than adding to it.
    KickedInstead,
    /// A triggered ability with an intervening-if condition, checked when it would be put
    /// on the stack and again when it resolves.
    TriggeredIf {
        when: Trigger,
        condition: Condition,
        effect: &'static [Effect],
    },
    /// A static anthem that may be conditional and/or scale per counted permanent, e.g.
    /// "as long as you control an artifact, creatures you control get +1/+1" or
    /// "other creatures you control get +1/+1 for each creature you control".
    StaticBonus {
        anthem: Option<(i16, i16)>,
        per_count: Option<(i16, i16, Amount)>,
        keywords: &'static [Keyword],
        include_self: bool,
        condition: Option<Condition>,
    },
    /// One loyalty ability of a planeswalker: a positive or negative loyalty cost and its
    /// effects. The target (if any) is derived from the effects.
    Loyalty {
        cost: i8,
        effect: &'static [Effect],
    },
    /// This creature's power is a dynamic amount resolved against the current state, e.g.
    /// "equal to the number of creatures you control". The printed power is ignored.
    CharacteristicPower(Amount),
    /// This creature's toughness is a dynamic amount resolved against the current state.
    CharacteristicToughness(Amount),
}

impl CardDef {
    /// The runtime definition the engine can execute for this card, or `None` when any
    /// part of the card needs a primitive the engine does not have. Rejecting the whole
    /// card is deliberate: partial execution would be a rules bug.
    pub fn runtime(&self) -> Option<CardDefinition> {
        let (abilities, cycling) = split_cycling(self.abilities)?;
        let (abilities, flashback) = split_flashback(&abilities)?;
        let (abilities, kicker) = split_kicker(&abilities)?;
        let (abilities, kicked) = split_kicked_triggers(&abilities);
        let kicked_triggers = runtime_triggers(&kicked)?;
        let (abilities, kicked_keywords) = split_kicked_keywords(&abilities)?;
        let mut base = self.runtime_base(&abilities)?;
        if abilities
            .iter()
            .any(|ability| matches!(ability, Ability::UpToOneTarget))
        {
            if !matches!(base, CardDefinition::Spell { .. }) {
                return None;
            }
            base = CardDefinition::UpToOneTarget { inner: Box::new(base) };
        }
        if abilities
            .iter()
            .any(|ability| matches!(ability, Ability::EntersWithXCounters))
        {
            base = CardDefinition::XCounters { inner: Box::new(base) };
        }
        if let Some((cost, counters)) = kicker {
            base = CardDefinition::Kicker {
                inner: Box::new(base),
                cost,
                counters,
                kicked_triggers,
                kicked_keywords,
            };
        } else if !kicked_triggers.is_empty() || kicked_keywords != Keywords::default() {
            return None;
        }
        if let Some(cost) = flashback {
            base = CardDefinition::Flashback {
                inner: Box::new(base),
                cost,
            };
        }
        Some(match cycling {
            Some((cost, kind)) => CardDefinition::Cycling {
                inner: Box::new(base),
                cost,
                kind,
            },
            None => base,
        })
    }

    /// Builds the card's normal definition from the abilities that are not cycling.
    fn runtime_base(&self, abilities: &[Ability]) -> Option<CardDefinition> {
        match self.kind {
            Kind::Creature { power, toughness } => {
                let allowed = abilities.iter().all(|ability| {
                    matches!(
                        ability,
                        Ability::Triggered { .. }
                            | Ability::TriggeredIf { .. }
                            | Ability::Activated { .. }
                            | Ability::SacrificeActivated { .. }
                            | Ability::DiscardActivated { .. }
                            | Ability::DiscardSacrificeActivated { .. }
                            | Ability::SacrificeOtherActivated { .. }
                            | Ability::Static { .. }
                            | Ability::StaticBonus { .. }
                            | Ability::EntersWithCounters(_)
                            | Ability::EntersWithXCounters
                            | Ability::CharacteristicPower(_)
                            | Ability::CharacteristicToughness(_)
                    )
                });
                if !allowed {
                    return None;
                }
                let cost = cast_cost(Cost::parse(self.cost)?, self.keywords);
                let keywords = runtime_keywords(self.keywords)?;
                let triggers = runtime_triggers(abilities)?;
                let activated = activated_abilities(abilities)?;
                let (static_anthem, static_keywords, static_include_self) = static_ability(abilities)?;
                let mut enters_with_counters = 0;
                for ability in abilities {
                    if let Ability::EntersWithCounters(count) = ability {
                        if enters_with_counters > 0 {
                            return None;
                        }
                        enters_with_counters = *count;
                    }
                }
                let mut dynamic_power = None;
                let mut dynamic_toughness = None;
                for ability in abilities {
                    match ability {
                        Ability::CharacteristicPower(amount) => {
                            if dynamic_power.is_some() {
                                return None;
                            }
                            dynamic_power = Some(*amount);
                        }
                        Ability::CharacteristicToughness(amount) => {
                            if dynamic_toughness.is_some() {
                                return None;
                            }
                            dynamic_toughness = Some(*amount);
                        }
                        _ => {}
                    }
                }
                Some(CardDefinition::Creature {
                    oracle_id: self.rules_id.to_owned(),
                    cost,
                    power,
                    toughness,
                    keywords,
                    triggers,
                    activated,
                    static_anthem,
                    static_keywords,
                    static_include_self,
                    enters_with_counters,
                    dynamic_power,
                    dynamic_toughness,
                })
            }
            Kind::Artifact if only_cast_keywords(self.keywords) => {
                let cost = cast_cost(Cost::parse(self.cost)?, self.keywords);
                if let [
                    Ability::Equipment {
                        pump_power,
                        pump_toughness,
                        keywords,
                        equip,
                    },
                ] = abilities
                {
                    let equip = if equip.is_empty() {
                        None
                    } else {
                        Some(Cost::parse(equip)?)
                    };
                    let activated = match equip {
                        None => Vec::new(),
                        Some(equip) => vec![ActivatedAbility {
                            tap: false,
                            sacrifice: false,
                            discard: false,
                            sacrifice_other: false,
                            mana: Some(equip),
                            effects: vec![ActivatedEffect::AttachSelf],
                        }],
                    };
                    return Some(CardDefinition::Equipment {
                        oracle_id: self.rules_id.to_owned(),
                        cost,
                        pump_power: *pump_power,
                        pump_toughness: *pump_toughness,
                        keywords: runtime_keywords(keywords)?,
                        activated,
                        triggers: Vec::new(),
                    });
                }
                let allowed = abilities.iter().all(|ability| {
                    matches!(
                        ability,
                        Ability::Triggered { .. }
                            | Ability::TriggeredIf { .. }
                            | Ability::Activated { .. }
                            | Ability::SacrificeActivated { .. }
                            | Ability::DiscardActivated { .. }
                            | Ability::DiscardSacrificeActivated { .. }
                            | Ability::SacrificeOtherActivated { .. }
                    )
                });
                if !allowed {
                    return None;
                }
                let activated = activated_abilities(abilities)?;
                Some(CardDefinition::Artifact {
                    oracle_id: self.rules_id.to_owned(),
                    cost,
                    activated,
                    triggers: runtime_triggers(abilities)?,
                })
            }
            Kind::Vehicle { power, toughness } => {
                let cost = cast_cost(Cost::parse(self.cost)?, self.keywords);
                let mut crew = None;
                for ability in self.abilities {
                    if let Ability::Crew { n } = ability {
                        if crew.is_some() || *n == 0 {
                            return None;
                        }
                        crew = Some(*n);
                    }
                }
                let crew = crew?;
                let allowed = self.abilities.iter().all(|ability| {
                    matches!(
                        ability,
                        Ability::Crew { .. }
                            | Ability::Triggered { .. }
                            | Ability::Activated { .. }
                            | Ability::SacrificeActivated { .. }
                            | Ability::DiscardActivated { .. }
                            | Ability::DiscardSacrificeActivated { .. }
                            | Ability::SacrificeOtherActivated { .. }
                    )
                });
                if !allowed {
                    return None;
                }
                Some(CardDefinition::Vehicle {
                    oracle_id: self.rules_id.to_owned(),
                    cost,
                    power,
                    toughness,
                    crew,
                    keywords: runtime_keywords(self.keywords)?,
                    activated: activated_abilities(self.abilities)?,
                    triggers: runtime_triggers(self.abilities)?,
                })
            }
            Kind::Enchantment if only_cast_keywords(self.keywords) => {
                let cost = cast_cost(Cost::parse(self.cost)?, self.keywords);
                if let [
                    Ability::Aura {
                        pump_power,
                        pump_toughness,
                        keywords,
                    },
                ] = abilities
                {
                    return Some(CardDefinition::Aura {
                        oracle_id: self.rules_id.to_owned(),
                        cost,
                        pump_power: *pump_power,
                        pump_toughness: *pump_toughness,
                        keywords: runtime_keywords(keywords)?,
                        target: AuraTarget::Creature,
                        triggers: Vec::new(),
                        grant: None,
                        activated: Vec::new(),
                    });
                }
                if let [
                    Ability::AuraGrant {
                        pump_power,
                        pump_toughness,
                        keywords,
                        tap,
                        mana,
                        effect,
                        enters,
                    },
                ] = abilities
                {
                    let mana = if mana.is_empty() {
                        None
                    } else {
                        Some(Cost::parse(mana)?)
                    };
                    let grant = Some(ActivatedAbility {
                        tap: *tap,
                        sacrifice: false,
                        discard: false,
                        sacrifice_other: false,
                        mana,
                        effects: activated_effects(effect)?,
                    });
                    let triggers = if enters.is_empty() {
                        Vec::new()
                    } else {
                        vec![TriggeredAbility {
                            when: TriggerEvent::EntersBattlefield,
                            effect: runtime_effect(enters)?,
                        }]
                    };
                    return Some(CardDefinition::Aura {
                        oracle_id: self.rules_id.to_owned(),
                        cost,
                        pump_power: *pump_power,
                        pump_toughness: *pump_toughness,
                        keywords: runtime_keywords(keywords)?,
                        target: AuraTarget::Creature,
                        triggers,
                        grant,
                        activated: Vec::new(),
                    });
                }
                if let [
                    Ability::AuraSacrifice {
                        pump_power,
                        pump_toughness,
                        keywords,
                        tap,
                        mana,
                        effect,
                        enters,
                    },
                ] = abilities
                {
                    let mana = if mana.is_empty() {
                        None
                    } else {
                        Some(Cost::parse(mana)?)
                    };
                    let activated = vec![ActivatedAbility {
                        tap: *tap,
                        sacrifice: true,
                        discard: false,
                        sacrifice_other: false,
                        mana,
                        effects: activated_effects(effect)?,
                    }];
                    let triggers = if enters.is_empty() {
                        Vec::new()
                    } else {
                        vec![TriggeredAbility {
                            when: TriggerEvent::EntersBattlefield,
                            effect: runtime_effect(enters)?,
                        }]
                    };
                    return Some(CardDefinition::Aura {
                        oracle_id: self.rules_id.to_owned(),
                        cost,
                        pump_power: *pump_power,
                        pump_toughness: *pump_toughness,
                        keywords: runtime_keywords(keywords)?,
                        target: AuraTarget::Creature,
                        triggers,
                        grant: None,
                        activated,
                    });
                }
                if let [
                    Ability::LandAuraSacrifice {
                        effect,
                        enters,
                        tap,
                        mana,
                        sacrifice_effect,
                    },
                ] = abilities
                {
                    let grant = Some(ActivatedAbility {
                        tap: true,
                        sacrifice: false,
                        discard: false,
                        sacrifice_other: false,
                        mana: None,
                        effects: activated_effects(effect)?,
                    });
                    let sacrifice_mana = if mana.is_empty() {
                        None
                    } else {
                        Some(Cost::parse(mana)?)
                    };
                    let activated = vec![ActivatedAbility {
                        tap: *tap,
                        sacrifice: true,
                        discard: false,
                        sacrifice_other: false,
                        mana: sacrifice_mana,
                        effects: activated_effects(sacrifice_effect)?,
                    }];
                    let triggers = if enters.is_empty() {
                        Vec::new()
                    } else {
                        vec![TriggeredAbility {
                            when: TriggerEvent::EntersBattlefield,
                            effect: runtime_effect(enters)?,
                        }]
                    };
                    return Some(CardDefinition::Aura {
                        oracle_id: self.rules_id.to_owned(),
                        cost,
                        pump_power: 0,
                        pump_toughness: 0,
                        keywords: Keywords::default(),
                        target: AuraTarget::Land,
                        triggers,
                        grant,
                        activated,
                    });
                }
                if let [Ability::LandAura { effect, enters }] = abilities {
                    let grant = Some(ActivatedAbility {
                        tap: true,
                        sacrifice: false,
                        discard: false,
                        sacrifice_other: false,
                        mana: None,
                        effects: activated_effects(effect)?,
                    });
                    let triggers = if enters.is_empty() {
                        Vec::new()
                    } else {
                        vec![TriggeredAbility {
                            when: TriggerEvent::EntersBattlefield,
                            effect: runtime_effect(enters)?,
                        }]
                    };
                    return Some(CardDefinition::Aura {
                        oracle_id: self.rules_id.to_owned(),
                        cost,
                        pump_power: 0,
                        pump_toughness: 0,
                        keywords: Keywords::default(),
                        target: AuraTarget::Land,
                        triggers,
                        grant,
                        activated: Vec::new(),
                    });
                }
                let allowed = self.abilities.iter().all(|ability| {
                    matches!(
                        ability,
                        Ability::Static { .. }
                            | Ability::StaticBonus { .. }
                            | Ability::Triggered { .. }
                            | Ability::TriggeredIf { .. }
                    )
                });
                if !allowed {
                    return None;
                }
                let (static_anthem, static_keywords, static_include_self) = static_ability(abilities)?;
                let triggers = runtime_triggers(abilities)?;
                if static_anthem.is_none() && static_keywords.is_empty() && triggers.is_empty() {
                    return None;
                }
                Some(CardDefinition::Enchantment {
                    oracle_id: self.rules_id.to_owned(),
                    cost,
                    static_anthem,
                    static_keywords,
                    static_include_self,
                    triggers,
                })
            }
            Kind::Instant | Kind::Sorcery => {
                let cost = cast_cost(Cost::parse(self.cost)?, self.keywords);
                if self
                    .abilities
                    .iter()
                    .any(|ability| matches!(ability, Ability::SpellWithCosts { .. }))
                {
                    let (effect, kicker, bonus, additional) = spell_with_costs(self.abilities)?;
                    let instead = self
                        .abilities
                        .iter()
                        .any(|ability| matches!(ability, Ability::KickedInstead));
                    return Some(CardDefinition::SpellWithCosts {
                        oracle_id: self.rules_id.to_owned(),
                        cost,
                        effect,
                        kicker,
                        bonus,
                        additional,
                        instead,
                    });
                }
                if let Some(modes) = modal_effects(self.abilities) {
                    return Some(CardDefinition::ModalSpell {
                        oracle_id: self.rules_id.to_owned(),
                        cost,
                        modes,
                    });
                }
                let mut effects = spell_effects(abilities)?;
                if effects.len() == 1 {
                    let effect = effects.remove(0);
                    return Some(CardDefinition::Spell {
                        oracle_id: self.rules_id.to_owned(),
                        cost,
                        effect,
                    });
                }
                Some(CardDefinition::CompoundSpell {
                    oracle_id: self.rules_id.to_owned(),
                    cost,
                    effects,
                })
            }
            Kind::Land => {
                if let Some(mana) = basic_land_mana(self.name) {
                    return (only_cast_keywords(self.keywords) && abilities.is_empty()).then(|| {
                        CardDefinition::BasicLand {
                            oracle_id: self.rules_id.to_owned(),
                            name: self.name.to_owned(),
                            mana,
                        }
                    });
                }
                if !only_cast_keywords(self.keywords) {
                    return None;
                }
                let mut land = None;
                for ability in abilities {
                    match ability {
                        Ability::LandMana { colors, enters_tapped } => {
                            if land.is_some() || colors.is_empty() {
                                return None;
                            }
                            land = Some((*colors, *enters_tapped));
                        }
                        Ability::Triggered { .. }
                        | Ability::Activated { .. }
                        | Ability::SacrificeActivated { .. }
                        | Ability::DiscardActivated { .. }
                        | Ability::DiscardSacrificeActivated { .. }
                        | Ability::SacrificeOtherActivated { .. } => {}
                        _ => return None,
                    }
                }
                let (colors, enters_tapped) = land?;
                Some(CardDefinition::Land {
                    oracle_id: self.rules_id.to_owned(),
                    name: self.name.to_owned(),
                    enters_tapped,
                    colors: colors.to_vec(),
                    triggers: runtime_triggers(abilities)?,
                    activated: activated_abilities(abilities)?,
                })
            }
            Kind::Planeswalker { loyalty } => {
                let cost = Cost::parse(self.cost)?;
                if !self.keywords.is_empty() || self.abilities.is_empty() {
                    return None;
                }
                let mut abilities = Vec::with_capacity(self.abilities.len());
                for ability in self.abilities {
                    let Ability::Loyalty { cost, effect } = ability else {
                        return None;
                    };
                    let effects = activated_effects(effect)?;
                    let target = super::activated_target_kind(&ActivatedAbility {
                        tap: false,
                        sacrifice: false,
                        discard: false,
                        sacrifice_other: false,
                        mana: None,
                        effects: effects.clone(),
                    });
                    abilities.push(LoyaltyAbility {
                        cost: *cost,
                        effects,
                        target,
                    });
                }
                Some(CardDefinition::Planeswalker {
                    oracle_id: self.rules_id.to_owned(),
                    cost,
                    loyalty,
                    abilities,
                })
            }
            _ => None,
        }
    }

    pub const fn creature(
        rules_id: &'static str,
        name: &'static str,
        cost: &'static str,
        power: i32,
        toughness: i32,
        keywords: &'static [Keyword],
        abilities: &'static [Ability],
    ) -> Self {
        Self {
            rules_id,
            name,
            cost,
            kind: Kind::Creature { power, toughness },
            keywords,
            abilities,
        }
    }

    pub const fn land(rules_id: &'static str, name: &'static str) -> Self {
        Self {
            rules_id,
            name,
            cost: "",
            kind: Kind::Land,
            keywords: &[],
            abilities: &[],
        }
    }

    pub const fn artifact(
        rules_id: &'static str,
        name: &'static str,
        cost: &'static str,
        abilities: &'static [Ability],
    ) -> Self {
        Self {
            rules_id,
            name,
            cost,
            kind: Kind::Artifact,
            keywords: &[],
            abilities,
        }
    }

    pub const fn vehicle(
        rules_id: &'static str,
        name: &'static str,
        cost: &'static str,
        power: i32,
        toughness: i32,
        abilities: &'static [Ability],
    ) -> Self {
        Self {
            rules_id,
            name,
            cost,
            kind: Kind::Vehicle { power, toughness },
            keywords: &[],
            abilities,
        }
    }

    pub const fn spell(
        rules_id: &'static str,
        name: &'static str,
        cost: &'static str,
        kind: Kind,
        abilities: &'static [Ability],
    ) -> Self {
        Self {
            rules_id,
            name,
            cost,
            kind,
            keywords: &[],
            abilities,
        }
    }

    pub const fn planeswalker(
        rules_id: &'static str,
        name: &'static str,
        cost: &'static str,
        loyalty: u8,
        abilities: &'static [Ability],
    ) -> Self {
        Self {
            rules_id,
            name,
            cost,
            kind: Kind::Planeswalker { loyalty },
            keywords: &[],
            abilities,
        }
    }
}

type CyclingSplit = (Vec<Ability>, Option<(Cost, CyclingKind)>);

/// Splits the flashback cost off a card's abilities. A card may have one flashback ability.
fn split_flashback(abilities: &[Ability]) -> Option<(Vec<Ability>, Option<Cost>)> {
    let mut rest = Vec::with_capacity(abilities.len());
    let mut flashback = None;
    for ability in abilities {
        match ability {
            Ability::Flashback { cost } => {
                if flashback.is_some() {
                    return None;
                }
                flashback = Some(Cost::parse(cost)?);
            }
            other => rest.push(*other),
        }
    }
    Some((rest, flashback))
}

/// Separates the keywords a kicked creature has from its other abilities.
fn split_kicked_keywords(abilities: &[Ability]) -> Option<(Vec<Ability>, Keywords)> {
    let mut rest = Vec::with_capacity(abilities.len());
    let mut keywords = Vec::new();
    for ability in abilities {
        match ability {
            Ability::KickedKeywords(list) => keywords.extend_from_slice(list),
            other => rest.push(*other),
        }
    }
    Some((rest, runtime_keywords(&keywords)?))
}

/// Separates kicked triggers from a creature's other abilities. A kicked trigger is returned
/// as an ordinary trigger, to be stored with the kicker.
fn split_kicked_triggers(abilities: &[Ability]) -> (Vec<Ability>, Vec<Ability>) {
    let mut rest = Vec::with_capacity(abilities.len());
    let mut kicked = Vec::new();
    for ability in abilities {
        match ability {
            Ability::KickedTriggered { when, effect } => kicked.push(Ability::Triggered { when: *when, effect }),
            other => rest.push(*other),
        }
    }
    (rest, kicked)
}

/// A creature's abilities without its kicker, and the kicker cost with its counters.
type KickerSplit = (Vec<Ability>, Option<(Cost, u8)>);

/// Separates a creature's kicker from its other abilities. A card may have one kicker.
fn split_kicker(abilities: &[Ability]) -> Option<KickerSplit> {
    let mut rest = Vec::with_capacity(abilities.len());
    let mut kicker = None;
    for ability in abilities {
        match ability {
            Ability::Kicker { cost, counters } => {
                if kicker.is_some() {
                    return None;
                }
                kicker = Some((Cost::parse(cost)?, *counters));
            }
            other => rest.push(*other),
        }
    }
    Some((rest, kicker))
}

/// Separates cycling abilities from the rest of a card's abilities. A card may have one
/// cycling ability; a second one is ambiguous and makes the card unsupported.
fn split_cycling(abilities: &[Ability]) -> Option<CyclingSplit> {
    let mut rest = Vec::with_capacity(abilities.len());
    let mut cycling = None;
    for ability in abilities {
        let found = match ability {
            Ability::Cycling { cost } => Some((Cost::parse(cost)?, CyclingKind::Draw)),
            Ability::LandCycling { cost } => Some((Cost::parse(cost)?, CyclingKind::SearchBasicLand)),
            _ => None,
        };
        match found {
            Some(found) => {
                if cycling.is_some() {
                    return None;
                }
                cycling = Some(found);
            }
            None => rest.push(*ability),
        }
    }
    Some((rest, cycling))
}

/// Whether a card's keyword list carries only markers the engine tracks outside the
/// printed keyword line (Flash for cast timing, Cycling for the hand ability, Convoke for
/// the cast-cost payment).
fn only_cast_keywords(keywords: &[Keyword]) -> bool {
    keywords
        .iter()
        .all(|keyword| matches!(keyword, Keyword::Flash | Keyword::Cycling | Keyword::Convoke))
}

fn trigger_event(when: Trigger) -> TriggerEvent {
    match when {
        Trigger::EntersBattlefield => TriggerEvent::EntersBattlefield,
        Trigger::Dies => TriggerEvent::Dies,
        Trigger::LeavesBattlefield => TriggerEvent::LeavesBattlefield,
        Trigger::Attacks => TriggerEvent::Attacks,
        Trigger::Upkeep => TriggerEvent::Upkeep,
        Trigger::Landfall => TriggerEvent::Landfall,
        Trigger::SpellCast => TriggerEvent::SpellCast,
        Trigger::CombatDamage => TriggerEvent::CombatDamage,
        Trigger::AnotherCreatureEnters => TriggerEvent::AnotherCreatureEnters,
        Trigger::AnotherCreatureDies => TriggerEvent::AnotherCreatureDies,
        Trigger::YouGainLife => TriggerEvent::YouGainLife,
        Trigger::CreatureEntersAny => TriggerEvent::CreatureEntersAny,
        Trigger::CreatureEntersAnyOther => TriggerEvent::CreatureEntersAnyOther,
        Trigger::ArtifactEnters => TriggerEvent::ArtifactEnters,
        Trigger::EnchantmentEnters => TriggerEvent::EnchantmentEnters,
        Trigger::CreatureAttacks => TriggerEvent::CreatureAttacks,
        Trigger::YouAttack => TriggerEvent::YouAttack,
        Trigger::CreatureDiesAny => TriggerEvent::CreatureDiesAny,
        Trigger::YouDraw => TriggerEvent::YouDraw,
        Trigger::CreatureSpellCast => TriggerEvent::CreatureSpellCast,
        Trigger::InstantOrSorcerySpellCast => TriggerEvent::InstantOrSorcerySpellCast,
        Trigger::ArtifactSpellCast => TriggerEvent::ArtifactSpellCast,
        Trigger::EnchantmentSpellCast => TriggerEvent::EnchantmentSpellCast,
        Trigger::NoncreatureSpellCast => TriggerEvent::NoncreatureSpellCast,
        Trigger::MulticoloredSpellCast => TriggerEvent::MulticoloredSpellCast,
        Trigger::AtUpkeep => TriggerEvent::Upkeep,
        Trigger::AtBeginCombat => TriggerEvent::BeginningOfCombat,
        Trigger::AtEndStep => TriggerEvent::EndStep,
        Trigger::EachUpkeep => TriggerEvent::EachUpkeep,
        Trigger::EachEndStep => TriggerEvent::EachEndStep,
        Trigger::YouLoseLife => TriggerEvent::YouLoseLife,
        Trigger::OpponentLosesLife => TriggerEvent::OpponentLosesLife,
        Trigger::OpponentGainsLife => TriggerEvent::OpponentGainsLife,
        Trigger::YouDiscard => TriggerEvent::YouDiscard,
        Trigger::YouCycle => TriggerEvent::YouCycle,
    }
}

/// The ETB effect the engine can run, if any. `None` (the inner one) means the card has
/// no entry trigger; the outer `None` means its abilities are not runnable.
fn runtime_triggers(abilities: &[Ability]) -> Option<Vec<TriggeredAbility>> {
    let mut triggers = Vec::new();
    for ability in abilities {
        let (when, effect) = match ability {
            Ability::Triggered { when, effect } => (when, effect),
            Ability::TriggeredIf {
                when,
                condition,
                effect,
            } => {
                triggers.push(TriggeredAbility {
                    when: trigger_event(*when),
                    effect: TriggeredEffect::Spell(SpellEffect::Conditional {
                        condition: *condition,
                        then: Box::new(runtime_spell_effect(effect)?),
                    }),
                });
                continue;
            }
            Ability::Chapter { number, effect } => {
                triggers.push(TriggeredAbility {
                    when: TriggerEvent::Chapter(*number),
                    effect: runtime_effect(effect)?,
                });
                continue;
            }
            Ability::StaticBonus {
                anthem,
                per_count,
                keywords,
                include_self,
                condition,
            } => {
                triggers.push(TriggeredAbility {
                    when: TriggerEvent::Static,
                    effect: TriggeredEffect::StaticBonus {
                        anthem: *anthem,
                        per_count: *per_count,
                        keywords: runtime_keywords(keywords)?,
                        include_self: *include_self,
                        condition: *condition,
                    },
                });
                continue;
            }
            Ability::Spell { .. } => return None,
            _ => continue,
        };
        triggers.push(TriggeredAbility {
            when: trigger_event(*when),
            effect: runtime_effect(effect)?,
        });
    }
    Some(triggers)
}

type StaticAbility = (Option<(i16, i16)>, Keywords, bool);

fn static_ability(abilities: &[Ability]) -> Option<StaticAbility> {
    let mut found = None;
    for ability in abilities {
        if let Ability::Static {
            anthem,
            keywords,
            include_self,
        } = ability
        {
            if found.is_some() {
                return None;
            }
            found = Some((*anthem, runtime_keywords(keywords)?, *include_self));
        }
    }
    Some(found.unwrap_or((None, Keywords::default(), false)))
}

fn modal_effects(abilities: &[Ability]) -> Option<Vec<Vec<SpellEffect>>> {
    let mut modes = None;
    for ability in abilities {
        match ability {
            Ability::Modal { modes: raw } => {
                if modes.is_some() {
                    return None;
                }
                let mut built = Vec::with_capacity(raw.len());
                for mode in *raw {
                    let mut effects = Vec::with_capacity(mode.len());
                    for one in *mode {
                        effects.push(runtime_spell_effect(std::slice::from_ref(one))?);
                    }
                    if effects.is_empty() {
                        return None;
                    }
                    let kinds: Vec<TargetKind> = effects.iter().filter_map(super::spell_target_kind).collect();
                    if kinds.windows(2).any(|pair| pair[0] != pair[1]) {
                        return None;
                    }
                    built.push(effects);
                }
                modes = Some(built);
            }
            _ => return None,
        }
    }
    modes
}

type SpellWithCostsParts = (SpellEffect, Option<Cost>, Option<SpellEffect>, Option<AdditionalCost>);

fn spell_with_costs(abilities: &[Ability]) -> Option<SpellWithCostsParts> {
    let mut found = None;
    for ability in abilities {
        if matches!(ability, Ability::KickedInstead) {
            continue;
        }
        let Ability::SpellWithCosts {
            effect,
            kicker,
            bonus,
            additional,
        } = ability
        else {
            return None;
        };
        if found.is_some() {
            return None;
        }
        let base = runtime_spell_effect(effect)?;
        let kicker = match kicker {
            Some(text) => {
                let parsed = Cost::parse(text)?;
                if parsed.x != 0 {
                    return None;
                }
                Some(parsed)
            }
            None => None,
        };
        let bonus = if bonus.is_empty() {
            if kicker.is_some() {
                return None;
            }
            None
        } else {
            Some(runtime_spell_effect(bonus)?)
        };
        if let Some(bonus_effect) = bonus.as_ref()
            && super::spell_target_kind(bonus_effect) != super::spell_target_kind(&base)
        {
            return None;
        }
        let additional = match additional {
            None => None,
            Some(Additional::Discard) => Some(AdditionalCost::Discard),
            Some(Additional::SacrificeCreature) => Some(AdditionalCost::SacrificeCreature),
            Some(Additional::PayLife(amount)) => Some(AdditionalCost::PayLife(*amount)),
            Some(Additional::SacrificeArtifact) => Some(AdditionalCost::SacrificeArtifact),
            Some(Additional::SacrificeCreatureOrPlaneswalker) => Some(AdditionalCost::SacrificeCreatureOrPlaneswalker),
        };
        found = Some((base, kicker, bonus, additional));
    }
    found
}

fn spell_effects(abilities: &[Ability]) -> Option<Vec<SpellEffect>> {
    let mut found = None;
    for ability in abilities {
        match ability {
            Ability::Spell { effect } => {
                if found.is_some() {
                    return None;
                }
                let kinds: Vec<TargetKind> = effect.iter().filter_map(effect_target_kind).collect();
                if kinds.windows(2).any(|pair| pair[0] != pair[1]) {
                    return None;
                }
                let mut built = Vec::with_capacity(effect.len());
                for one in *effect {
                    built.push(runtime_spell_effect(std::slice::from_ref(one))?);
                }
                if built.is_empty() {
                    return None;
                }
                found = Some(built);
            }
            Ability::Triggered { .. }
            | Ability::TriggeredIf { .. }
            | Ability::Static { .. }
            | Ability::StaticBonus { .. }
            | Ability::Flashback { .. }
            | Ability::Activated { .. }
            | Ability::LandMana { .. }
            | Ability::Aura { .. }
            | Ability::LandAura { .. }
            | Ability::AuraGrant { .. }
            | Ability::AuraSacrifice { .. }
            | Ability::LandAuraSacrifice { .. }
            | Ability::SacrificeActivated { .. }
            | Ability::DiscardActivated { .. }
            | Ability::DiscardSacrificeActivated { .. }
            | Ability::SacrificeOtherActivated { .. }
            | Ability::EntersWithCounters(_)
            | Ability::EntersWithXCounters
            | Ability::Kicker { .. }
            | Ability::KickedTriggered { .. }
            | Ability::KickedKeywords(_)
            | Ability::UpToOneTarget
            | Ability::KickedInstead
            | Ability::Chapter { .. }
            | Ability::Crew { .. }
            | Ability::Equipment { .. }
            | Ability::Cycling { .. }
            | Ability::LandCycling { .. }
            | Ability::SpellWithCosts { .. }
            | Ability::Loyalty { .. }
            | Ability::CharacteristicPower(_)
            | Ability::CharacteristicToughness(_)
            | Ability::Modal { .. } => return None,
        }
    }
    found
}

fn effect_target_kind(effect: &Effect) -> Option<TargetKind> {
    match effect {
        Effect::Damage { target, .. }
        | Effect::DamageX { target }
        | Effect::Destroy { target }
        | Effect::Pump { target, .. }
        | Effect::Bounce { target }
        | Effect::PutOnLibraryTop { target }
        | Effect::PutOnLibraryBottom { target }
        | Effect::Tap { target }
        | Effect::Untap { target }
        | Effect::Flicker { target }
        | Effect::ReturnFromExile { target }
        | Effect::GrantKeyword { target, .. }
        | Effect::DamageAmount { target, .. }
        | Effect::PumpAmount { target, .. } => Some(*target),
        Effect::Conditional { then, .. } => effect_target_kind(then),
        Effect::DrawToTarget(_) | Effect::LifeToTarget { .. } => Some(TargetKind::Player),
        Effect::GainControl { target } | Effect::GainControlUntilEot { target } | Effect::CopyTarget { target } => {
            Some(*target)
        }
        Effect::ReturnFromGraveyard { target }
        | Effect::ReturnFromGraveyardToBattlefield { target }
        | Effect::Counter { target } => Some(*target),
        Effect::CounterUnlessPays { target, .. } => Some(*target),
        Effect::AddCounter { target, .. } => Some(*target),
        Effect::CantBlock { target } => Some(*target),
        Effect::CantBeBlocked { target } => Some(*target),
        Effect::DrainTarget { .. } => Some(TargetKind::Opponent),
        Effect::MayTapTarget => Some(TargetKind::Creature),
        Effect::Discard {
            scope: DiscardScope::TargetPlayer,
            ..
        } => Some(TargetKind::Player),
        Effect::Discard {
            scope: DiscardScope::TargetOpponent,
            ..
        } => Some(TargetKind::Opponent),
        Effect::Mill {
            scope: MillScope::TargetPlayer,
            ..
        } => Some(TargetKind::Player),
        Effect::Mill {
            scope: MillScope::TargetOpponent,
            ..
        } => Some(TargetKind::Opponent),
        Effect::ExileGraveyard {
            scope: MillScope::TargetPlayer,
        } => Some(TargetKind::Player),
        Effect::ExileGraveyard {
            scope: MillScope::TargetOpponent,
        } => Some(TargetKind::Opponent),
        Effect::MillAmount {
            scope: MillScope::TargetPlayer,
            ..
        } => Some(TargetKind::Player),
        Effect::MillAmount {
            scope: MillScope::TargetOpponent,
            ..
        } => Some(TargetKind::Opponent),
        _ => None,
    }
}

fn runtime_spell_effect(effect: &[Effect]) -> Option<SpellEffect> {
    match effect {
        [Effect::Damage { amount, target }] => Some(SpellEffect::Damage {
            amount: *amount,
            target: *target,
        }),
        [Effect::DamageX { target }] => Some(SpellEffect::DamageX { target: *target }),
        [Effect::Destroy { target }] => Some(SpellEffect::Destroy { target: *target }),
        [Effect::Exile { target }] => Some(SpellEffect::Exile { target: *target }),
        [Effect::Flicker { target }] => Some(SpellEffect::ExileThenReturn { target: *target }),
        [Effect::ReturnFromExile { target }] => Some(SpellEffect::ReturnExileToHand { target: *target }),
        [Effect::ExileGraveyard { scope }] => Some(SpellEffect::ExileGraveyard { scope: *scope }),
        [Effect::Draw(cards)] => Some(SpellEffect::Draw { cards: *cards }),
        [Effect::DrawX] => Some(SpellEffect::DrawX),
        [Effect::GainLife(amount)] => Some(SpellEffect::GainLife { amount: *amount }),
        [
            Effect::Pump {
                power,
                toughness,
                target,
            },
        ] => Some(SpellEffect::Pump {
            power: *power,
            toughness: *toughness,
            target: *target,
        }),
        [
            Effect::CreateToken {
                power,
                toughness,
                count,
                keywords,
            },
        ] => Some(SpellEffect::CreateToken(super::TokenSpec {
            power: *power,
            toughness: *toughness,
            count: *count,
            keywords: runtime_keywords(keywords)?,
        })),
        [Effect::CreateTreasure { count, tapped }] => Some(SpellEffect::CreateTreasure {
            count: *count,
            tapped: *tapped,
        }),
        [Effect::CreateClue(count)] => Some(SpellEffect::CreateArtifactToken {
            kind: ArtifactTokenKind::Clue,
            count: *count,
        }),
        [Effect::CreateFood(count)] => Some(SpellEffect::CreateArtifactToken {
            kind: ArtifactTokenKind::Food,
            count: *count,
        }),
        [Effect::CreateBlood(count)] => Some(SpellEffect::CreateArtifactToken {
            kind: ArtifactTokenKind::Blood,
            count: *count,
        }),
        [Effect::CounterUnlessPays { amount, target }] => Some(SpellEffect::CounterUnlessPays {
            amount: *amount,
            target: *target,
        }),
        [Effect::ReturnFromGraveyard { target }] => Some(SpellEffect::ReturnGraveyardToHand { target: *target }),
        [Effect::ReturnFromGraveyardToBattlefield { target }] => {
            Some(SpellEffect::ReturnGraveyardToBattlefield { target: *target })
        }
        [Effect::Counter { target }] => Some(SpellEffect::Counter { target: *target }),
        [Effect::AddCounter { count, target }] => Some(SpellEffect::AddCounter {
            count: *count,
            target: *target,
        }),
        [Effect::CantBlock { target }] => Some(SpellEffect::CantBlock { target: *target }),
        [Effect::CantBeBlocked { target }] => Some(SpellEffect::CantBeBlocked { target: *target }),
        [Effect::DrawThenDiscard { draw, discard }] => Some(SpellEffect::DrawThenDiscard {
            draw: *draw,
            discard: *discard,
        }),
        [Effect::Discard { count, scope }] => Some(SpellEffect::Discard {
            count: *count,
            scope: *scope,
        }),
        [Effect::DamageAllCreatures(amount)] => Some(SpellEffect::DamageAllCreatures { amount: *amount }),
        [Effect::DamageEachOpponent(amount)] => Some(SpellEffect::DamageEachOpponent { amount: *amount }),
        [
            Effect::PumpAll {
                power,
                toughness,
                controller_only,
            },
        ] => Some(SpellEffect::PumpAll {
            power: *power,
            toughness: *toughness,
            controller_only: *controller_only,
        }),
        [Effect::Bounce { target }] => Some(SpellEffect::Bounce { target: *target }),
        [Effect::PutOnLibraryTop { target }] => Some(SpellEffect::PutOnLibraryTop { target: *target }),
        [Effect::PutOnLibraryBottom { target }] => Some(SpellEffect::PutOnLibraryBottom { target: *target }),
        [Effect::Dig { count, filter }] => Some(SpellEffect::Dig {
            count: *count,
            filter: *filter,
        }),
        [Effect::DigToGraveyard { count, filter }] => Some(SpellEffect::DigToGraveyard {
            count: *count,
            filter: *filter,
        }),
        [Effect::Tap { target }] => Some(SpellEffect::Tap { target: *target }),
        [Effect::Untap { target }] => Some(SpellEffect::Untap { target: *target }),
        [Effect::GrantKeyword { keyword, target }] => Some(SpellEffect::GrantKeyword {
            keyword: runtime_keywords(std::slice::from_ref(keyword))?,
            target: *target,
        }),
        [Effect::DrawToTarget(cards)] => Some(SpellEffect::DrawToTarget { cards: *cards }),
        [Effect::Scry(count)] => Some(SpellEffect::Scry { count: *count }),
        [Effect::Surveil(count)] => Some(SpellEffect::Surveil { count: *count }),
        [Effect::LifeToTarget { amount, gain }] => Some(SpellEffect::LifeToTarget {
            amount: *amount,
            gain: *gain,
        }),
        [Effect::GainControl { target }] => Some(SpellEffect::GainControl {
            target: *target,
            duration: Duration::Permanent,
        }),
        [Effect::GainControlUntilEot { target }] => Some(SpellEffect::GainControl {
            target: *target,
            duration: Duration::UntilEndOfTurn,
        }),
        [Effect::CopyTarget { target }] => Some(SpellEffect::CopyCreatureToken { target: *target }),
        [
            Effect::SearchLand {
                count,
                tapped,
                filter,
                destination,
            },
        ] => Some(SpellEffect::SearchLand {
            count: *count,
            tapped: *tapped,
            filter: *filter,
            destination: *destination,
        }),
        [Effect::Mill { count, scope }] => Some(SpellEffect::Mill {
            count: *count,
            scope: *scope,
        }),
        [Effect::SearchLibrary { count, filter }] => Some(SpellEffect::SearchLibrary {
            count: *count,
            filter: *filter,
        }),
        [Effect::DamageAmount { amount, target }] => Some(SpellEffect::DamageAmount {
            amount: *amount,
            target: *target,
        }),
        [Effect::DrawAmount(amount)] => Some(SpellEffect::DrawAmount { amount: *amount }),
        [Effect::GainLifeAmount(amount)] => Some(SpellEffect::GainLifeAmount { amount: *amount }),
        [
            Effect::PumpAmount {
                power,
                toughness,
                target,
            },
        ] => Some(SpellEffect::PumpAmount {
            power: *power,
            toughness: *toughness,
            target: *target,
        }),
        [Effect::DrainAmount(amount)] => Some(SpellEffect::DrainAmount { amount: *amount }),
        [Effect::MillAmount { count, scope }] => Some(SpellEffect::MillAmount {
            count: *count,
            scope: *scope,
        }),
        [Effect::Conditional { condition, then }] => Some(SpellEffect::Conditional {
            condition: *condition,
            then: Box::new(runtime_spell_effect(std::slice::from_ref(*then))?),
        }),
        _ => None,
    }
}

fn activated_abilities(abilities: &[Ability]) -> Option<Vec<ActivatedAbility>> {
    let mut activated = Vec::new();
    for ability in abilities {
        let (tap, sacrifice, discard, sacrifice_other, mana, effect) = match ability {
            Ability::Activated { tap, mana, effect } => (*tap, false, false, false, *mana, *effect),
            Ability::SacrificeActivated { tap, mana, effect } => (*tap, true, false, false, *mana, *effect),
            Ability::DiscardActivated { tap, mana, effect } => (*tap, false, true, false, *mana, *effect),
            Ability::DiscardSacrificeActivated { tap, mana, effect } => (*tap, true, true, false, *mana, *effect),
            Ability::SacrificeOtherActivated { tap, mana, effect } => (*tap, false, false, true, *mana, *effect),
            _ => continue,
        };
        let mana = if mana.is_empty() {
            None
        } else {
            let cost = Cost::parse(mana)?;
            // X on activated abilities is not supported; reject the card.
            if cost.x != 0 {
                return None;
            }
            Some(cost)
        };
        activated.push(ActivatedAbility {
            tap,
            sacrifice,
            discard,
            sacrifice_other,
            mana,
            effects: activated_effects(effect)?,
        });
    }
    Some(activated)
}

fn activated_effects(effect: &[Effect]) -> Option<Vec<ActivatedEffect>> {
    if let [Effect::EachOpponentLoses(loss), Effect::GainLife(gain)] = effect {
        return Some(vec![ActivatedEffect::Drain {
            loss: *loss,
            gain: *gain,
        }]);
    }
    let mut effects = Vec::with_capacity(effect.len());
    for effect in effect {
        effects.push(match effect {
            Effect::AddMana { amount, color } => ActivatedEffect::AddMana {
                amount: *amount,
                kind: match color {
                    Some(color) => ManaKind::Fixed(*color),
                    None => ManaKind::AnyColor,
                },
            },
            Effect::LoseLife(amount) => ActivatedEffect::LoseLife { amount: *amount },
            Effect::GainLife(amount) => ActivatedEffect::GainLife { amount: *amount },
            Effect::GainLifeAndDraw { life, cards } => ActivatedEffect::GainLifeAndDraw {
                life: *life,
                cards: *cards,
            },
            Effect::Draw(cards) => ActivatedEffect::Draw { cards: *cards },
            Effect::PumpSelf { power, toughness } => ActivatedEffect::PumpSelf {
                power: *power,
                toughness: *toughness,
            },
            Effect::Pump {
                power,
                toughness,
                target: TargetKind::Creature,
            } => ActivatedEffect::PumpTarget {
                power: *power,
                toughness: *toughness,
            },
            Effect::GrantKeywordSelf(keyword) => ActivatedEffect::GrantSelf {
                keyword: runtime_keywords(std::slice::from_ref(keyword))?,
            },
            Effect::GrantKeyword {
                keyword,
                target: TargetKind::Creature,
            } => ActivatedEffect::GrantTarget {
                keyword: runtime_keywords(std::slice::from_ref(keyword))?,
            },
            Effect::CreateToken {
                power,
                toughness,
                count,
                keywords,
            } => ActivatedEffect::CreateToken(super::TokenSpec {
                power: *power,
                toughness: *toughness,
                count: *count,
                keywords: runtime_keywords(keywords)?,
            }),
            Effect::AddCounterSelf(count) => ActivatedEffect::AddCounterSelf { count: *count },
            Effect::UntapSelf => ActivatedEffect::UntapSelf,
            Effect::SearchLand {
                count,
                tapped,
                filter,
                destination,
            } => ActivatedEffect::Spell(SpellEffect::SearchLand {
                count: *count,
                tapped: *tapped,
                filter: *filter,
                destination: *destination,
            }),
            Effect::Mill { count, scope } => ActivatedEffect::Spell(SpellEffect::Mill {
                count: *count,
                scope: *scope,
            }),
            Effect::SearchLibrary { count, filter } => ActivatedEffect::Spell(SpellEffect::SearchLibrary {
                count: *count,
                filter: *filter,
            }),
            Effect::Damage { amount, target } => ActivatedEffect::Spell(SpellEffect::Damage {
                amount: *amount,
                target: *target,
            }),
            Effect::Destroy { target } => ActivatedEffect::Spell(SpellEffect::Destroy { target: *target }),
            Effect::Flicker { target } => ActivatedEffect::Spell(SpellEffect::ExileThenReturn { target: *target }),
            Effect::ReturnFromExile { target } => {
                ActivatedEffect::Spell(SpellEffect::ReturnExileToHand { target: *target })
            }
            Effect::ExileGraveyard { scope } => ActivatedEffect::Spell(SpellEffect::ExileGraveyard { scope: *scope }),
            Effect::Bounce { target } => ActivatedEffect::Spell(SpellEffect::Bounce { target: *target }),
            Effect::Tap { target } => ActivatedEffect::Spell(SpellEffect::Tap { target: *target }),
            Effect::Untap { target } => ActivatedEffect::Spell(SpellEffect::Untap { target: *target }),
            Effect::DrawToTarget(cards) => ActivatedEffect::Spell(SpellEffect::DrawToTarget { cards: *cards }),
            Effect::Scry(count) => ActivatedEffect::Spell(SpellEffect::Scry { count: *count }),
            Effect::Surveil(count) => ActivatedEffect::Spell(SpellEffect::Surveil { count: *count }),
            Effect::LifeToTarget { amount, gain } => ActivatedEffect::Spell(SpellEffect::LifeToTarget {
                amount: *amount,
                gain: *gain,
            }),
            Effect::GainControl { target } => ActivatedEffect::Spell(SpellEffect::GainControl {
                target: *target,
                duration: Duration::Permanent,
            }),
            Effect::GainControlUntilEot { target } => ActivatedEffect::Spell(SpellEffect::GainControl {
                target: *target,
                duration: Duration::UntilEndOfTurn,
            }),
            Effect::CopyTarget { target } => ActivatedEffect::Spell(SpellEffect::CopyCreatureToken { target: *target }),
            Effect::GrantKeyword { keyword, target } => ActivatedEffect::Spell(SpellEffect::GrantKeyword {
                keyword: runtime_keywords(std::slice::from_ref(keyword))?,
                target: *target,
            }),
            Effect::CreateTreasure { count, tapped } => ActivatedEffect::CreateTreasure {
                count: *count,
                tapped: *tapped,
            },
            Effect::CreateClue(count) => ActivatedEffect::CreateArtifactToken {
                kind: ArtifactTokenKind::Clue,
                count: *count,
            },
            Effect::CreateFood(count) => ActivatedEffect::CreateArtifactToken {
                kind: ArtifactTokenKind::Food,
                count: *count,
            },
            Effect::CreateBlood(count) => ActivatedEffect::CreateArtifactToken {
                kind: ArtifactTokenKind::Blood,
                count: *count,
            },
            Effect::ReturnFromGraveyard { target } => {
                ActivatedEffect::Spell(SpellEffect::ReturnGraveyardToHand { target: *target })
            }
            Effect::ReturnFromGraveyardToBattlefield { target } => {
                ActivatedEffect::Spell(SpellEffect::ReturnGraveyardToBattlefield { target: *target })
            }
            Effect::Counter { target } => ActivatedEffect::Spell(SpellEffect::Counter { target: *target }),
            Effect::AddCounter { count, target } => ActivatedEffect::Spell(SpellEffect::AddCounter {
                count: *count,
                target: *target,
            }),
            Effect::CantBlock { target } => ActivatedEffect::Spell(SpellEffect::CantBlock { target: *target }),
            Effect::CantBeBlocked { target } => ActivatedEffect::Spell(SpellEffect::CantBeBlocked { target: *target }),
            Effect::DrawThenDiscard { draw, discard } => ActivatedEffect::Spell(SpellEffect::DrawThenDiscard {
                draw: *draw,
                discard: *discard,
            }),
            _ => return None,
        });
    }
    Some(effects)
}

fn runtime_effect(effect: &[Effect]) -> Option<TriggeredEffect> {
    match effect {
        [Effect::GainLife(amount)] => Some(TriggeredEffect::GainLife { amount: *amount }),
        [Effect::GainLifeAndDraw { life, cards }] => Some(TriggeredEffect::GainLifeAndDraw {
            life: *life,
            cards: *cards,
        }),
        [Effect::AddCounterSelfAndDraw { count, cards }] => Some(TriggeredEffect::AddCounterSelfAndDraw {
            count: *count,
            cards: *cards,
        }),
        [Effect::DamageEachOpponentAndGain { amount, gain }] => Some(TriggeredEffect::DamageEachOpponentAndGain {
            amount: *amount,
            gain: *gain,
        }),
        [
            Effect::CreateTokenAndGainLife {
                power,
                toughness,
                count,
                keywords,
                life,
            },
        ] => Some(TriggeredEffect::CreateTokenAndGainLife {
            spec: super::TokenSpec {
                power: *power,
                toughness: *toughness,
                count: *count,
                keywords: runtime_keywords(keywords)?,
            },
            gain: *life,
        }),
        [Effect::LoseLife(amount)] => Some(TriggeredEffect::LoseLife { amount: *amount }),
        [Effect::Draw(cards)] => Some(TriggeredEffect::Draw { cards: *cards }),
        [Effect::PumpSelf { power, toughness }] => Some(TriggeredEffect::PumpSelf {
            power: *power,
            toughness: *toughness,
        }),
        [Effect::AddCounterSelf(count)] => Some(TriggeredEffect::AddCounterSelf { count: *count }),
        [Effect::GrantKeywordSelf(keyword)] => Some(TriggeredEffect::GrantSelf {
            keyword: runtime_keywords(std::slice::from_ref(keyword))?,
        }),
        [
            Effect::CreateToken {
                power,
                toughness,
                count,
                keywords,
            },
        ] => Some(TriggeredEffect::CreateToken(super::TokenSpec {
            power: *power,
            toughness: *toughness,
            count: *count,
            keywords: runtime_keywords(keywords)?,
        })),
        [Effect::CreateTreasure { count, tapped }] => Some(TriggeredEffect::CreateTreasure {
            count: *count,
            tapped: *tapped,
        }),
        [Effect::CreateClue(count)] => Some(TriggeredEffect::CreateArtifactToken {
            kind: ArtifactTokenKind::Clue,
            count: *count,
        }),
        [Effect::CreateFood(count)] => Some(TriggeredEffect::CreateArtifactToken {
            kind: ArtifactTokenKind::Food,
            count: *count,
        }),
        [Effect::CreateBlood(count)] => Some(TriggeredEffect::CreateArtifactToken {
            kind: ArtifactTokenKind::Blood,
            count: *count,
        }),
        [Effect::EachOpponentLoses(amount)] => Some(TriggeredEffect::EachOpponentLoses { amount: *amount }),
        [Effect::DamageEachOpponent(amount)] => Some(TriggeredEffect::DamageEachOpponent { amount: *amount }),
        [Effect::EachPlayerLoses(amount)] => Some(TriggeredEffect::EachPlayerLoses { amount: *amount }),
        [Effect::EachPlayerDraws(cards)] => Some(TriggeredEffect::EachPlayerDraws { cards: *cards }),
        [Effect::DrawThenDiscard { draw, discard }] => Some(TriggeredEffect::DrawThenDiscard {
            draw: *draw,
            discard: *discard,
        }),
        [Effect::AddCounterEachOther(count)] => Some(TriggeredEffect::AddCounterEachOther { count: *count }),
        [Effect::DrainTarget { loss, gain }] => Some(TriggeredEffect::DrainTarget {
            loss: *loss,
            gain: *gain,
        }),
        [Effect::DrawAndLoseLife { draw, life }] => Some(TriggeredEffect::DrawAndLoseLife {
            draw: *draw,
            life: *life,
        }),
        [Effect::MayDraw(cards)] => Some(TriggeredEffect::MayDraw { cards: *cards }),
        [Effect::MaySearchBasicLand] => Some(TriggeredEffect::MaySearchBasicLand),
        [Effect::MayTapTarget] => Some(TriggeredEffect::MayTapTarget),
        [Effect::May(spell)] => Some(TriggeredEffect::MaySpell(spell.clone())),
        [Effect::MayGainLife(amount)] => Some(TriggeredEffect::MayGainLife { amount: *amount }),
        [Effect::Discard { count, scope }] => Some(TriggeredEffect::Discard {
            count: *count,
            scope: *scope,
        }),
        [Effect::Mill { count, scope }] => Some(TriggeredEffect::Spell(SpellEffect::Mill {
            count: *count,
            scope: *scope,
        })),
        [Effect::SearchLibrary { count, filter }] => Some(TriggeredEffect::Spell(SpellEffect::SearchLibrary {
            count: *count,
            filter: *filter,
        })),
        [
            Effect::SearchLand {
                count,
                tapped,
                filter,
                destination,
            },
        ] => Some(TriggeredEffect::Spell(SpellEffect::SearchLand {
            count: *count,
            tapped: *tapped,
            filter: *filter,
            destination: *destination,
        })),
        [Effect::EachOpponentLoses(loss), Effect::GainLife(gain)] => Some(TriggeredEffect::Drain {
            loss: *loss,
            gain: *gain,
        }),
        [
            Effect::PumpAll {
                power,
                toughness,
                controller_only,
            },
        ] => Some(TriggeredEffect::Spell(SpellEffect::PumpAll {
            power: *power,
            toughness: *toughness,
            controller_only: *controller_only,
        })),
        [Effect::Scry(count)] => Some(TriggeredEffect::Spell(SpellEffect::Scry { count: *count })),
        [Effect::Surveil(count)] => Some(TriggeredEffect::Spell(SpellEffect::Surveil { count: *count })),
        [Effect::GainControl { target }] => Some(TriggeredEffect::GainControl {
            target: *target,
            duration: Duration::Permanent,
        }),
        [Effect::GainControlUntilEot { target }] => Some(TriggeredEffect::GainControl {
            target: *target,
            duration: Duration::UntilEndOfTurn,
        }),
        [Effect::CopyTarget { target }] => Some(TriggeredEffect::CopyCreatureToken { target: *target }),
        [Effect::ExileUntilLeaves { target }] => Some(TriggeredEffect::ExileTargetUntilLeaves { target: *target }),
        [Effect::DrawAmount(amount)] => Some(TriggeredEffect::Spell(SpellEffect::DrawAmount { amount: *amount })),
        [Effect::GainLifeAmount(amount)] => {
            Some(TriggeredEffect::Spell(SpellEffect::GainLifeAmount { amount: *amount }))
        }
        [Effect::DrainAmount(amount)] => Some(TriggeredEffect::Spell(SpellEffect::DrainAmount { amount: *amount })),
        [Effect::MillAmount { count, scope }] => Some(TriggeredEffect::Spell(SpellEffect::MillAmount {
            count: *count,
            scope: *scope,
        })),
        [Effect::Conditional { condition, then }] => Some(TriggeredEffect::Spell(SpellEffect::Conditional {
            condition: *condition,
            then: Box::new(runtime_spell_effect(std::slice::from_ref(*then))?),
        })),
        [one] if effect_target_kind(one).is_some() => {
            Some(TriggeredEffect::Spell(runtime_spell_effect(std::slice::from_ref(one))?))
        }
        [
            Effect::Pump {
                power,
                toughness,
                target: TargetKind::Creature,
            },
            Effect::GrantKeyword {
                keyword,
                target: TargetKind::Creature,
            },
        ] => Some(TriggeredEffect::PumpAndGrant {
            power: *power,
            toughness: *toughness,
            keyword: runtime_keywords(std::slice::from_ref(keyword))?,
            target: TargetKind::Creature,
        }),
        _ => None,
    }
}

fn runtime_keywords(keywords: &[Keyword]) -> Option<Keywords> {
    let mut set = Keywords::default();
    for keyword in keywords {
        if let Keyword::Ward(amount) = keyword {
            set = set.with_ward(*amount);
            continue;
        }
        set = set.union(match keyword {
            Keyword::Flying => Keywords::FLYING,
            Keyword::Trample => Keywords::TRAMPLE,
            Keyword::FirstStrike => Keywords::FIRST_STRIKE,
            Keyword::DoubleStrike => Keywords::DOUBLE_STRIKE,
            Keyword::Vigilance => Keywords::VIGILANCE,
            Keyword::Haste => Keywords::HASTE,
            Keyword::Deathtouch => Keywords::DEATHTOUCH,
            Keyword::Lifelink => Keywords::LIFELINK,
            Keyword::Reach => Keywords::REACH,
            Keyword::Menace => Keywords::MENACE,
            Keyword::Defender => Keywords::DEFENDER,
            Keyword::Indestructible => Keywords::INDESTRUCTIBLE,
            Keyword::Shroud => Keywords::SHROUD,
            Keyword::Hexproof => Keywords::HEXPROOF,
            Keyword::Flash => Keywords::FLASH,
            Keyword::Protection(from) => match from {
                ProtectionFrom::Color(color) => Keywords::protection_from_color(*color),
                ProtectionFrom::Creatures => Keywords::PROTECTION_CREATURES,
                ProtectionFrom::Artifacts => Keywords::PROTECTION_ARTIFACTS,
            },
            Keyword::Ward(_) => Keywords::default(),
            // Cycling is not a combat keyword; its cost lives in `Ability::Cycling`.
            Keyword::Cycling => Keywords::default(),
            // Convoke is a cast-cost option recorded on `Cost`, not a permanent keyword.
            Keyword::Convoke => Keywords::default(),
            Keyword::EntersTapped => Keywords::ENTERS_TAPPED,
            Keyword::CantBlock => Keywords::CANT_BLOCK,
            Keyword::CantBeBlocked => Keywords::CANT_BE_BLOCKED,
            Keyword::AttacksEachCombatIfAble => Keywords::ATTACKS_EACH_COMBAT_IF_ABLE,
            Keyword::CantAttack => Keywords::CANT_ATTACK,
        });
    }
    Some(set)
}

/// Records cast-time keyword abilities (flash, convoke) on the printed cost, where the
/// engine reads cast timing and the convoke payment option.
fn cast_cost(mut cost: Cost, keywords: &[Keyword]) -> Cost {
    if keywords.contains(&Keyword::Flash) {
        cost = cost.with_flash();
    }
    if keywords.contains(&Keyword::Convoke) {
        cost.convoke = true;
    }
    cost
}

fn basic_land_mana(name: &str) -> Option<ManaColor> {
    match name {
        "Plains" => Some(ManaColor::White),
        "Island" => Some(ManaColor::Blue),
        "Swamp" => Some(ManaColor::Black),
        "Mountain" => Some(ManaColor::Red),
        "Forest" => Some(ManaColor::Green),
        "Wastes" => Some(ManaColor::Colorless),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::game::{CardDefinition, TriggerEvent, TriggeredAbility, TriggeredEffect};

    const HILL_GIANT: CardDef = CardDef::creature(
        "b69315cc-c230-4704-9d66-411f624f3e49",
        "Hill Giant Herdgorger",
        "{4}{G}{G}",
        7,
        6,
        &[],
        &[Ability::Triggered {
            when: Trigger::EntersBattlefield,
            effect: &[Effect::GainLife(3)],
        }],
    );

    #[test]
    fn a_card_is_a_compact_data_entry() {
        assert_eq!(HILL_GIANT.kind, Kind::Creature { power: 7, toughness: 6 });
        assert!(matches!(
            HILL_GIANT.abilities[0],
            Ability::Triggered {
                when: Trigger::EntersBattlefield,
                effect: &[Effect::GainLife(3)],
            }
        ));
    }

    #[test]
    fn audited_cards_convert_to_runnable_definitions() {
        let CardDefinition::Creature {
            cost,
            power,
            toughness,
            triggers,
            ..
        } = HILL_GIANT.runtime().unwrap()
        else {
            panic!("expected a creature");
        };
        assert_eq!((cost.generic, cost.green, power, toughness), (4, 2, 7, 6));
        assert_eq!(
            triggers,
            vec![TriggeredAbility {
                when: TriggerEvent::EntersBattlefield,
                effect: TriggeredEffect::GainLife { amount: 3 },
            }]
        );
    }

    #[test]
    fn flash_converts_to_an_instant_speed_definition() {
        const FLASHY: CardDef = CardDef::creature("flashy", "Flashy", "{1}{U}", 2, 2, &[Keyword::Flash], &[]);
        let CardDefinition::Creature { cost, keywords, .. } = FLASHY.runtime().unwrap() else {
            panic!("expected a creature");
        };
        assert!(keywords.contains(Keywords::FLASH));
        assert!(cost.cast_keywords.contains(Keywords::FLASH));
    }

    #[test]
    fn unsupported_material_keeps_the_card_out_of_the_engine() {
        const EXOTIC: CardDef = CardDef::creature(
            "exotic",
            "Exotic",
            "{2}",
            2,
            2,
            &[],
            &[Ability::Triggered {
                when: Trigger::Attacks,
                effect: &[Effect::DamageAllCreatures(1)],
            }],
        );
        assert!(EXOTIC.runtime().is_none());
    }

    #[test]
    fn life_watch_triggers_convert_to_engine_events() {
        const WATCHER: CardDef = CardDef::creature(
            "watcher",
            "Life Watcher",
            "{1}{B}",
            2,
            2,
            &[],
            &[
                Ability::Triggered {
                    when: Trigger::YouLoseLife,
                    effect: &[Effect::Draw(1)],
                },
                Ability::Triggered {
                    when: Trigger::OpponentLosesLife,
                    effect: &[Effect::Draw(1)],
                },
                Ability::Triggered {
                    when: Trigger::OpponentGainsLife,
                    effect: &[Effect::Draw(1)],
                },
            ],
        );
        let CardDefinition::Creature { triggers, .. } = WATCHER.runtime().unwrap() else {
            panic!("expected a creature");
        };
        let events: Vec<TriggerEvent> = triggers.iter().map(|trigger| trigger.when).collect();
        assert_eq!(
            events,
            vec![
                TriggerEvent::YouLoseLife,
                TriggerEvent::OpponentLosesLife,
                TriggerEvent::OpponentGainsLife,
            ]
        );
    }
}
