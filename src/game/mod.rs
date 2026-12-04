//! Experimental rules core. Only the explicitly defined subset is supported.
//! The authoritative HTTP boundary persists this state; the frontend still plays on the
//! legacy table. Card data lives in `cards/` and is rejected when the engine cannot
//! execute all of it.

pub mod cards;

use serde::{Deserialize, Serialize};
use thiserror::Error;

pub type PlayerId = u8;
pub type ObjectId = u64;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum CardDefinition {
    BasicLand {
        oracle_id: String,
        name: String,
        mana: ManaColor,
    },
    Land {
        oracle_id: String,
        name: String,
        enters_tapped: bool,
        colors: Vec<ManaColor>,
        #[serde(default)]
        triggers: Vec<TriggeredAbility>,
        /// Utility abilities printed on the land in addition to its mana ability.
        #[serde(default)]
        activated: Vec<ActivatedAbility>,
    },
    Creature {
        oracle_id: String,
        cost: Cost,
        power: i32,
        toughness: i32,
        #[serde(default)]
        keywords: Keywords,
        #[serde(default)]
        triggers: Vec<TriggeredAbility>,
        #[serde(default)]
        activated: Vec<ActivatedAbility>,
        #[serde(default)]
        static_anthem: Option<(i16, i16)>,
        #[serde(default)]
        static_keywords: Keywords,
        #[serde(default)]
        static_include_self: bool,
        #[serde(default)]
        enters_with_counters: u8,
        /// When set, the creature's power is this dynamic amount instead of `power`.
        #[serde(default)]
        dynamic_power: Option<Amount>,
        /// When set, the creature's toughness is this dynamic amount instead of `toughness`.
        #[serde(default)]
        dynamic_toughness: Option<Amount>,
    },
    Artifact {
        oracle_id: String,
        cost: Cost,
        #[serde(default)]
        activated: Vec<ActivatedAbility>,
        #[serde(default)]
        triggers: Vec<TriggeredAbility>,
    },
    /// A Vehicle artifact: printed power/toughness and a `crew` cost, but not a creature
    /// until its crew ability is activated. It stays a creature until end of turn.
    Vehicle {
        oracle_id: String,
        cost: Cost,
        power: i32,
        toughness: i32,
        crew: u8,
        #[serde(default)]
        keywords: Keywords,
        #[serde(default)]
        activated: Vec<ActivatedAbility>,
        #[serde(default)]
        triggers: Vec<TriggeredAbility>,
    },
    /// An artifact that attaches to a creature it controls and modifies it. Unlike an aura,
    /// it stays on the battlefield when its host leaves.
    Equipment {
        oracle_id: String,
        cost: Cost,
        pump_power: i16,
        pump_toughness: i16,
        keywords: Keywords,
        #[serde(default)]
        activated: Vec<ActivatedAbility>,
        #[serde(default)]
        triggers: Vec<TriggeredAbility>,
    },
    Spell {
        oracle_id: String,
        cost: Cost,
        effect: SpellEffect,
    },
    /// An instant or sorcery with an optional kicker and/or a mandatory additional cost.
    /// The bonus effect resolves after `effect` only when the spell was kicked.
    SpellWithCosts {
        oracle_id: String,
        cost: Cost,
        effect: SpellEffect,
        /// Paid in addition to `cost` when the spell is kicked.
        #[serde(default)]
        kicker: Option<Cost>,
        /// Resolves after `effect` when the spell is kicked.
        #[serde(default)]
        bonus: Option<SpellEffect>,
        /// Paid as part of casting, before the spell resolves.
        #[serde(default)]
        additional: Option<AdditionalCost>,
        /// When kicked, `bonus` replaces `effect` ("it deals 4 damage instead") rather than
        /// following it.
        #[serde(default)]
        instead: bool,
    },
    /// A spell that resolves several effects in order. At most one of them may target,
    /// because the engine selects a single target for the whole spell.
    CompoundSpell {
        oracle_id: String,
        cost: Cost,
        effects: Vec<SpellEffect>,
    },
    ModalSpell {
        oracle_id: String,
        cost: Cost,
        /// One entry per mode; each mode resolves its effects in order. Every mode keeps
        /// the compound-spell invariant: all of its targeting effects want the same target.
        #[serde(deserialize_with = "deserialize_modal_modes", default = "Vec::new")]
        modes: Vec<Vec<SpellEffect>>,
    },
    Aura {
        oracle_id: String,
        cost: Cost,
        pump_power: i16,
        pump_toughness: i16,
        keywords: Keywords,
        #[serde(default)]
        target: AuraTarget,
        #[serde(default)]
        triggers: Vec<TriggeredAbility>,
        /// An activated ability the aura grants to the permanent it enchants.
        #[serde(default)]
        grant: Option<ActivatedAbility>,
        /// The aura's own activated abilities, such as "Sacrifice this Aura: ...".
        #[serde(default)]
        activated: Vec<ActivatedAbility>,
    },
    /// A non-aura enchantment permanent with a continuous effect and optional triggers.
    Enchantment {
        oracle_id: String,
        cost: Cost,
        #[serde(default)]
        static_anthem: Option<(i16, i16)>,
        #[serde(default)]
        static_keywords: Keywords,
        #[serde(default)]
        static_include_self: bool,
        #[serde(default)]
        triggers: Vec<TriggeredAbility>,
    },
    /// A card whose normal definition is `inner` plus a cycling ability. The wrapper is
    /// kept in hand, library and graveyard; casting or playing the card unwraps it because
    /// cycling only functions while the card is in hand.
    Cycling {
        inner: Box<CardDefinition>,
        cost: Cost,
        kind: CyclingKind,
    },
    /// A card with flashback. It keeps its normal definition and may also be cast from its
    /// graveyard for `cost`; a card cast that way is exiled instead of going to the graveyard.
    Flashback {
        inner: Box<CardDefinition>,
        cost: Cost,
    },
    /// A creature or artifact that enters with X +1/+1 counters, where X is the value paid
    /// for its `{X}` cost.
    XCounters {
        inner: Box<CardDefinition>,
    },
    /// A creature with kicker. It may be cast for its normal cost plus `cost`, in which case it
    /// enters with `counters` +1/+1 counters.
    Kicker {
        inner: Box<CardDefinition>,
        cost: Cost,
        counters: u8,
        /// Enter triggers that apply only to a kicked cast.
        kicked_triggers: Vec<TriggeredAbility>,
        /// Keywords the creature has only when it was kicked.
        kicked_keywords: Keywords,
    },
    /// A spell with "up to one target". Its target may be left out when it is cast, and then the
    /// spell does nothing.
    UpToOneTarget {
        inner: Box<CardDefinition>,
    },
    /// A planeswalker permanent. Loyalty abilities go on the stack when activated; damage
    /// removes loyalty and a planeswalker with no loyalty left is put into the graveyard.
    Planeswalker {
        oracle_id: String,
        cost: Cost,
        loyalty: u8,
        #[serde(default)]
        abilities: Vec<LoyaltyAbility>,
    },
    Unsupported {
        oracle_id: String,
    },
}

/// What a cycling ability does when it resolves.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum CyclingKind {
    /// Ordinary cycling: draw a card.
    Draw,
    /// Basic landcycling: search the library for a basic land card and put it into hand.
    SearchBasicLand,
}

impl CardDefinition {
    /// The card's normal definition. Cycling is a hand-only ability, so callers that ask
    /// what a card *is* (type, cost, triggers, static effects) must look through it.
    pub fn base(&self) -> &CardDefinition {
        match self {
            CardDefinition::Cycling { inner, .. }
            | CardDefinition::Flashback { inner, .. }
            | CardDefinition::XCounters { inner }
            | CardDefinition::UpToOneTarget { inner }
            | CardDefinition::Kicker { inner, .. } => inner.base(),
            other => other,
        }
    }

    /// The cycling cost and resolution when this card has cycling.
    pub fn cycling(&self) -> Option<(Cost, CyclingKind)> {
        match self {
            CardDefinition::Cycling { cost, kind, .. } => Some((*cost, *kind)),
            CardDefinition::Flashback { inner, .. } => inner.cycling(),
            _ => None,
        }
    }

    /// The flashback cost when this card can be cast from its graveyard.
    pub fn flashback(&self) -> Option<Cost> {
        match self {
            CardDefinition::Flashback { cost, .. } => Some(*cost),
            CardDefinition::Cycling { inner, .. } => inner.flashback(),
            _ => None,
        }
    }

    /// The kicker cost and the counters a kicked cast enters with, for a kicker creature.
    pub fn kicker(&self) -> Option<(Cost, u8)> {
        match self {
            CardDefinition::Kicker { cost, counters, .. } => Some((*cost, *counters)),
            _ => None,
        }
    }

    /// Whether the spell's target is optional ("up to one target").
    pub fn up_to_one_target(&self) -> bool {
        matches!(self, CardDefinition::UpToOneTarget { .. })
    }

    /// The keywords a kicked cast gives the creature.
    pub fn kicked_keywords(&self) -> Keywords {
        match self {
            CardDefinition::Kicker { kicked_keywords, .. } => *kicked_keywords,
            _ => Keywords::default(),
        }
    }

    /// The enter triggers that apply only to a kicked cast.
    pub fn kicked_triggers(&self) -> &[TriggeredAbility] {
        match self {
            CardDefinition::Kicker { kicked_triggers, .. } => kicked_triggers,
            _ => &[],
        }
    }

    /// Whether the card enters with X +1/+1 counters, X being the value paid for its `{X}`.
    pub fn enters_with_x_counters(&self) -> bool {
        match self {
            CardDefinition::XCounters { .. } => true,
            CardDefinition::Cycling { inner, .. } | CardDefinition::Flashback { inner, .. } => {
                inner.enters_with_x_counters()
            }
            _ => false,
        }
    }
}

/// The printed cost of a card cast with `CastSpell`/`CastConvoke`. Spells with a kicker or
/// modes have their own commands and are excluded here.
fn cast_cost_of(definition: &CardDefinition) -> Option<Cost> {
    match definition {
        CardDefinition::Creature { cost, .. }
        | CardDefinition::Artifact { cost, .. }
        | CardDefinition::Vehicle { cost, .. }
        | CardDefinition::Spell { cost, .. }
        | CardDefinition::CompoundSpell { cost, .. }
        | CardDefinition::Equipment { cost, .. }
        | CardDefinition::Enchantment { cost, .. }
        | CardDefinition::Planeswalker { cost, .. }
        | CardDefinition::Aura { cost, .. } => Some(*cost),
        _ => None,
    }
}

/// The mana cost of a creature, artifact or enchantment: the permanents that can be kicked.
fn permanent_cost(definition: &CardDefinition) -> Option<Cost> {
    match definition {
        CardDefinition::Creature { cost, .. }
        | CardDefinition::Artifact { cost, .. }
        | CardDefinition::Enchantment { cost, .. } => Some(*cost),
        _ => None,
    }
}

/// The printed mana cost of a permanent, or `None` for a card with no cost in this model.
fn definition_cost(definition: &CardDefinition) -> Option<Cost> {
    match definition.base() {
        CardDefinition::Creature { cost, .. }
        | CardDefinition::Artifact { cost, .. }
        | CardDefinition::Vehicle { cost, .. }
        | CardDefinition::Equipment { cost, .. }
        | CardDefinition::Enchantment { cost, .. }
        | CardDefinition::Planeswalker { cost, .. }
        | CardDefinition::Aura { cost, .. } => Some(*cost),
        _ => None,
    }
}

/// The mana value of a permanent's printed cost, with X counted as 0. `None` for a card with no
/// mana cost in this model, such as a land.
fn definition_mana_value(definition: &CardDefinition) -> Option<u16> {
    let cost = definition_cost(definition)?;
    Some(
        [
            cost.generic,
            cost.white,
            cost.blue,
            cost.black,
            cost.red,
            cost.green,
            cost.colorless,
        ]
        .iter()
        .map(|pips| u16::from(*pips))
        .sum(),
    )
}

/// Whether a permanent is a saga, which has chapter abilities.
fn is_saga(definition: &CardDefinition) -> bool {
    definition_triggers(definition)
        .iter()
        .any(|trigger| matches!(trigger.when, TriggerEvent::Chapter(_)))
}

/// The number of a saga's last chapter.
fn last_chapter(definition: &CardDefinition) -> u8 {
    definition_triggers(definition)
        .iter()
        .filter_map(|trigger| match trigger.when {
            TriggerEvent::Chapter(number) => Some(number),
            _ => None,
        })
        .max()
        .unwrap_or(0)
}

/// The +1/+1 counters, or loyalty, a permanent's printing says it enters with.
fn printed_counters(definition: &CardDefinition) -> u8 {
    match definition {
        CardDefinition::Creature {
            enters_with_counters, ..
        } => *enters_with_counters,
        CardDefinition::Planeswalker { loyalty, .. } => *loyalty,
        _ => 0,
    }
}

/// The permanent an aura can enchant.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub enum AuraTarget {
    #[default]
    Creature,
    Land,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Target {
    Player(PlayerId),
    Permanent(ObjectId),
    GraveyardCard(ObjectId),
    StackSpell(ObjectId),
    /// A card in the caster's own exile zone.
    ExileCard(ObjectId),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum TargetKind {
    Any,
    Creature,
    Player,
    Permanent,
    /// A battlefield permanent that is not a land.
    NonlandPermanent,
    Artifact,
    Enchantment,
    Land,
    ArtifactOrEnchantment,
    CreaturePowerAtLeast(u16),
    /// A creature whose mana value is at most this number.
    CreatureManaValueAtMost(u8),
    /// A creature that is attacking.
    AttackingCreature,
    /// A creature or a planeswalker.
    CreatureOrPlaneswalker,
    /// A creature that is not black, judged by its printed mana cost.
    NonblackCreature,
    /// An artifact or a creature.
    ArtifactOrCreature,
    /// A player or a planeswalker.
    PlayerOrPlaneswalker,
    FlyingCreature,
    TappedCreature,
    GraveyardCard,
    GraveyardPermanentCard,
    GraveyardCreatureCard,
    GraveyardArtifactCard,
    GraveyardInstantOrSorceryCard,
    GraveyardEnchantmentCard,
    GraveyardCreatureOrEnchantmentCard,
    Spell,
    NonartifactSpell,
    ArtifactOrCreatureSpell,
    NoncreatureSpell,
    InstantOrSorcerySpell,
    Opponent,
    CreatureYouControl,
    CreatureOpponentControls,
    /// A nonland permanent an opponent controls (O-Ring style exile).
    NonlandPermanentOpponentControls,
    /// A card in the caster's own exile zone.
    ExileCard,
}

/// How long a control-change effect lasts.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub enum Duration {
    /// The new controller keeps the permanent.
    #[default]
    Permanent,
    /// The permanent returns to its owner during the next end-of-turn cleanup.
    UntilEndOfTurn,
}

/// Restricts which permanents an [`Amount`] counts or a [`Condition`] inspects.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Filter {
    Creature,
    Artifact,
    Enchantment,
    Land,
    Permanent,
    TappedCreature,
}

impl Filter {
    fn matches(self, definition: &CardDefinition, tapped: bool) -> bool {
        match self {
            Self::Creature => matches!(definition, CardDefinition::Creature { .. }),
            Self::Artifact => matches!(
                definition,
                CardDefinition::Artifact { .. } | CardDefinition::Equipment { .. }
            ),
            Self::Enchantment => matches!(
                definition,
                CardDefinition::Aura { .. } | CardDefinition::Enchantment { .. }
            ),
            Self::Land => matches!(
                definition,
                CardDefinition::BasicLand { .. } | CardDefinition::Land { .. }
            ),
            Self::Permanent => is_permanent_card(definition),
            Self::TappedCreature => matches!(definition, CardDefinition::Creature { .. }) && tapped,
        }
    }
}

/// A dynamic number a card refers to ("for each", "equal to", X). Resolution is
/// deterministic and saturating: a life total below zero counts as zero and a value that
/// cannot fit in `u16` clamps to it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Amount {
    Fixed(u8),
    /// The value chosen for the spell's `{X}` cost, or 0 outside a spell.
    X,
    CountControlled(Filter),
    /// Like [`Amount::CountControlled`], but does not count the source permanent.
    CountControlledOther(Filter),
    CountOpponentControlled(Filter),
    YourLife,
    OpponentLife,
    CardsInYourHand,
    CardsInYourGraveyard,
    TargetPower,
    SourcePower,
}

impl Default for Amount {
    fn default() -> Self {
        Self::Fixed(0)
    }
}

fn life_as_amount(life: i32) -> u16 {
    u16::try_from(life.max(0)).unwrap_or(u16::MAX)
}

fn count_as_amount(count: usize) -> u16 {
    u16::try_from(count).unwrap_or(u16::MAX)
}

fn amount_as_i16(amount: u16) -> i16 {
    i16::try_from(amount).unwrap_or(i16::MAX)
}

impl Amount {
    pub fn resolve(&self, game: &Game, controller: PlayerId, source: Option<ObjectId>, target: Option<Target>) -> u16 {
        self.resolve_with_x(game, controller, source, target, 0)
    }

    /// Resolves the amount with an explicit X value. [`Amount::resolve`] passes X = 0.
    pub fn resolve_with_x(
        &self,
        game: &Game,
        controller: PlayerId,
        source: Option<ObjectId>,
        target: Option<Target>,
        x: u8,
    ) -> u16 {
        match self {
            Self::Fixed(value) => u16::from(*value),
            Self::X => u16::from(x),
            Self::CountControlled(filter) => game.count_controlled(controller, *filter, None),
            Self::CountControlledOther(filter) => game.count_controlled(controller, *filter, source),
            Self::CountOpponentControlled(filter) => game.count_opponent_controlled(controller, *filter),
            Self::YourLife => life_as_amount(game.player_life(controller)),
            Self::OpponentLife => game
                .players
                .iter()
                .find(|player| player.id != controller)
                .map_or(0, |player| life_as_amount(player.life)),
            Self::CardsInYourHand => game
                .players
                .iter()
                .find(|player| player.id == controller)
                .map_or(0, |player| count_as_amount(player.hand.len())),
            Self::CardsInYourGraveyard => count_as_amount(game.player_graveyard_len(controller)),
            Self::TargetPower => match target {
                Some(Target::Permanent(id)) => game.raw_power(id).map_or(0, life_as_amount),
                _ => 0,
            },
            Self::SourcePower => source.and_then(|id| game.raw_power(id)).map_or(0, life_as_amount),
        }
    }
}

/// A board or state check used by conditional triggers, static bonuses and spell effects.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Condition {
    YouControl(Filter, u8),
    OpponentControls(Filter, u8),
    YourLifeAtLeast(i16),
    YourLifeAtMost(i16),
    CardsInYourGraveyardAtLeast(u8),
    ItIsYourTurn,
    SourceTapped,
    SourceUntapped,
}

impl Condition {
    pub fn evaluate(&self, game: &Game, controller: PlayerId, source: Option<ObjectId>) -> bool {
        match self {
            Self::YouControl(filter, at_least) => {
                game.count_controlled(controller, *filter, None) >= u16::from(*at_least)
            }
            Self::OpponentControls(filter, at_least) => {
                game.count_opponent_controlled(controller, *filter) >= u16::from(*at_least)
            }
            Self::YourLifeAtLeast(amount) => game.player_life(controller) >= i32::from(*amount),
            Self::YourLifeAtMost(amount) => game.player_life(controller) <= i32::from(*amount),
            Self::CardsInYourGraveyardAtLeast(at_least) => {
                game.player_graveyard_len(controller) >= usize::from(*at_least)
            }
            Self::ItIsYourTurn => game.active == controller,
            Self::SourceTapped => source
                .and_then(|id| game.battlefield_object(id))
                .is_some_and(|object| object.tapped),
            Self::SourceUntapped => source
                .and_then(|id| game.battlefield_object(id))
                .is_some_and(|object| !object.tapped),
        }
    }
}

/// The single effect an instant or sorcery can have in this subset.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum SpellEffect {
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
    /// Moves a battlefield permanent or a graveyard card to its owner's exile.
    Exile {
        target: TargetKind,
    },
    /// Flicker: exiles the target permanent and returns it to the battlefield under its
    /// owner's control as a new object, so enter triggers run again and counters reset.
    ExileThenReturn {
        target: TargetKind,
    },
    /// Returns one of the controller's exiled cards to their hand.
    ReturnExileToHand {
        target: TargetKind,
    },
    /// Exiles every card in the chosen players' graveyards.
    ExileGraveyard {
        scope: MillScope,
    },
    Draw {
        cards: u8,
    },
    /// Draws cards equal to the chosen X value.
    DrawX,
    GainLife {
        amount: u16,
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
    /// Puts the top cards of a library into their owner's graveyard.
    Mill {
        count: u8,
        scope: MillScope,
    },
    /// Searches the controller's library for matching cards and puts them into hand.
    SearchLibrary {
        count: u8,
        filter: LibraryFilter,
    },
    CreateToken(TokenSpec),
    DamageAllCreatures {
        amount: u16,
    },
    DamageEachOpponent {
        amount: u16,
    },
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
    Tap {
        target: TargetKind,
    },
    Untap {
        target: TargetKind,
    },
    GrantKeyword {
        keyword: Keywords,
        target: TargetKind,
    },
    CreateTreasure {
        count: u8,
        tapped: bool,
    },
    CreateArtifactToken {
        kind: ArtifactTokenKind,
        count: u8,
    },
    ReturnGraveyardToHand {
        target: TargetKind,
    },
    /// Moves a creature card from the controller's graveyard onto the battlefield.
    ReturnGraveyardToBattlefield {
        target: TargetKind,
    },
    Counter {
        target: TargetKind,
    },
    /// Counters the target spell unless its controller pays generic mana.
    CounterUnlessPays {
        amount: u8,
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
    Discard {
        count: u8,
        scope: DiscardScope,
    },
    DrawToTarget {
        cards: u8,
    },
    /// Look at the top card; the controller may put it on the bottom.
    Scry {
        count: u8,
    },
    /// Looks at the top `count` cards; the controller may put one matching `filter` into hand,
    /// and the rest go on the bottom.
    Dig {
        count: u8,
        filter: DigFilter,
    },
    /// Look at the top card; the controller may put it into the graveyard.
    Surveil {
        count: u8,
    },
    LifeToTarget {
        amount: u16,
        gain: bool,
    },
    /// Moves a permanent onto the caster's battlefield, keeping its identity and counters.
    GainControl {
        target: TargetKind,
        duration: Duration,
    },
    /// Creates a token that is a copy of target creature permanent.
    CopyCreatureToken {
        target: TargetKind,
    },
    /// Deals a dynamically determined amount of damage to the target.
    DamageAmount {
        amount: Amount,
        target: TargetKind,
    },
    /// Draws a dynamically determined number of cards.
    DrawAmount {
        amount: Amount,
    },
    /// Gains a dynamically determined amount of life.
    GainLifeAmount {
        amount: Amount,
    },
    /// Pumps the target by dynamically determined values.
    PumpAmount {
        power: Amount,
        toughness: Amount,
        target: TargetKind,
    },
    /// Each opponent loses and the controller gains the same dynamically determined amount.
    DrainAmount {
        amount: Amount,
    },
    /// Mills a dynamically determined number of cards.
    MillAmount {
        count: Amount,
        scope: MillScope,
    },
    /// Resolves `then` only while `condition` holds at resolution.
    Conditional {
        condition: Condition,
        then: Box<SpellEffect>,
    },
    /// Looks at the top `count` cards; one matching `filter` may go into hand, and the rest go
    /// into the controller's graveyard.
    DigToGraveyard {
        count: u8,
        filter: DigFilter,
    },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum LandFilter {
    Any,
    Basic,
    Forest,
    PlainsIslandSwampMountain,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum LandDestination {
    Battlefield,
    Hand,
    /// The first searched land enters tapped; the second goes to hand (Cultivate).
    Split,
}

/// An ability the card's controller may activate. Mana abilities resolve immediately and
/// do not use the stack.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct ActivatedAbility {
    pub tap: bool,
    #[serde(default)]
    pub sacrifice: bool,
    /// Discards a card as an additional cost; the command chooses which one.
    #[serde(default)]
    pub discard: bool,
    /// Sacrifices another creature you control as an additional cost.
    #[serde(default)]
    pub sacrifice_other: bool,
    #[serde(default)]
    pub mana: Option<Cost>,
    pub effects: Vec<ActivatedEffect>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct LoyaltyAbility {
    /// Positive adds loyalty counters, negative removes them. The ability may not be
    /// activated when the cost would take the planeswalker below zero loyalty.
    pub cost: i8,
    pub effects: Vec<ActivatedEffect>,
    /// The target the ability needs, derived from its effects. `None` for a targetless
    /// ability such as "draw a card".
    #[serde(default)]
    pub target: Option<TargetKind>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum ActivatedEffect {
    AddMana {
        amount: u8,
        kind: ManaKind,
    },
    LoseLife {
        amount: u16,
    },
    GainLife {
        amount: u16,
    },
    GainLifeAndDraw {
        life: u16,
        cards: u8,
    },
    Draw {
        cards: u8,
    },
    CreateToken(TokenSpec),
    CreateTreasure {
        count: u8,
        tapped: bool,
    },
    CreateArtifactToken {
        kind: ArtifactTokenKind,
        count: u8,
    },
    PumpSelf {
        power: i16,
        toughness: i16,
    },
    PumpTarget {
        power: i16,
        toughness: i16,
    },
    GrantSelf {
        keyword: Keywords,
    },
    GrantTarget {
        keyword: Keywords,
    },
    AddCounterSelf {
        count: u8,
    },
    UntapSelf,
    /// Each opponent loses `loss` life and the controller gains `gain` life.
    Drain {
        loss: u16,
        gain: u16,
    },
    /// Equip-style ability: attach the source to the chosen creature you control.
    AttachSelf,
    Spell(SpellEffect),
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum ManaKind {
    Fixed(ManaColor),
    AnyColor,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum DiscardScope {
    /// The player who controls the effect discards.
    Controller,
    EachOpponent,
    EachPlayer,
    TargetPlayer,
    TargetOpponent,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum MillScope {
    Controller,
    TargetPlayer,
    TargetOpponent,
    EachPlayer,
    EachOpponent,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum LibraryFilter {
    Any,
    Creature,
    Artifact,
    Enchantment,
    Permanent,
    InstantOrSorcery,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum ArtifactTokenKind {
    Clue,
    Food,
    Blood,
}

/// Whether a card passes a dig filter.
fn dig_filter_matches(filter: DigFilter, object: &CardObject) -> bool {
    let definition = object.definition.base();
    match filter {
        DigFilter::Any => true,
        DigFilter::Creature => matches!(definition, CardDefinition::Creature { .. }),
        DigFilter::Land => is_land_card(&object.definition),
        DigFilter::Artifact => {
            matches!(
                definition,
                CardDefinition::Artifact { .. } | CardDefinition::Equipment { .. } | CardDefinition::Vehicle { .. }
            )
        }
        DigFilter::Enchantment => {
            matches!(
                definition,
                CardDefinition::Aura { .. } | CardDefinition::Enchantment { .. }
            )
        }
        DigFilter::InstantOrSorcery => matches!(
            definition,
            CardDefinition::Spell { .. }
                | CardDefinition::SpellWithCosts { .. }
                | CardDefinition::CompoundSpell { .. }
                | CardDefinition::ModalSpell { .. }
        ),
        DigFilter::Planeswalker => matches!(definition, CardDefinition::Planeswalker { .. }),
        DigFilter::Permanent => is_permanent_card(&object.definition),
    }
}

/// Which looked-at cards a dig may put into hand.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum DigFilter {
    /// Any card.
    Any,
    /// A creature card.
    Creature,
    /// A land card.
    Land,
    /// An artifact card (artifact, equipment, or vehicle).
    Artifact,
    /// An enchantment card (aura or enchantment).
    Enchantment,
    /// An instant or sorcery card.
    InstantOrSorcery,
    /// A planeswalker card.
    Planeswalker,
    /// A permanent card.
    Permanent,
}

/// Where a dig sends the cards it does not put into hand.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub enum DigRest {
    /// The bottom of the library, under the surviving cards.
    #[default]
    Bottom,
    /// The controller's graveyard.
    Graveyard,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum ChoiceKind {
    /// "Look at the top cards of your library. You may put a card matching the filter into your
    /// hand; the rest go to `rest`." Each card is accepted (to hand) or declined (to `rest`).
    Dig {
        filter: DigFilter,
        #[serde(default)]
        rest: DigRest,
    },
    Draw {
        cards: u8,
    },
    SearchBasicLand,
    Tap {
        object: ObjectId,
    },
    /// Resolves a spell effect whose controller chose to accept the optional trigger.
    ResolveSpell {
        effect: SpellEffect,
        target: Option<Target>,
    },
    GainLife {
        amount: u16,
    },
    /// The controller of `spell` may pay `amount` generic mana to stop the counter.
    PayCounter {
        amount: u8,
        spell: ObjectId,
    },
    /// Keep the card being decided on top (accept) or put it on the bottom (decline).
    Scry,
    /// Keep the card being decided on top (accept) or put it into the graveyard (decline).
    Surveil,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct PendingChoice {
    pub player: PlayerId,
    pub kind: ChoiceKind,
    /// For scry/surveil: the cards under decision, top-first, frozen when the effect
    /// resolved. Empty for every other choice.
    #[serde(default)]
    pub cards: Vec<ObjectId>,
    /// Index into `cards` of the card currently being decided.
    #[serde(default)]
    pub decided: u8,
    /// For scry/surveil: how many cards have been kept on top so far. Kept cards stay
    /// together at the top of the library, in their original relative order.
    #[serde(default)]
    pub kept: u8,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum TriggerEvent {
    EntersBattlefield,
    Dies,
    /// A permanent with this trigger left the battlefield, by any means.
    LeavesBattlefield,
    /// A saga's chapter ability, triggered when its lore counter reaches this chapter number.
    Chapter(u8),
    Attacks,
    Upkeep,
    Landfall,
    SpellCast,
    CombatDamage,
    AnotherCreatureEnters,
    AnotherCreatureDies,
    YouGainLife,
    /// Any creature entering the battlefield, watched by every player.
    CreatureEntersAny,
    /// A creature other than the source entering the battlefield.
    CreatureEntersAnyOther,
    /// An artifact you control entering the battlefield.
    ArtifactEnters,
    /// An enchantment you control entering the battlefield.
    EnchantmentEnters,
    /// A creature you control attacking (one event per attacker).
    CreatureAttacks,
    /// You attacking with one or more creatures (one event per combat).
    YouAttack,
    /// Any creature dying, watched by every player.
    CreatureDiesAny,
    /// You drawing a card (one event per card).
    YouDraw,
    CreatureSpellCast,
    InstantOrSorcerySpellCast,
    ArtifactSpellCast,
    EnchantmentSpellCast,
    NoncreatureSpellCast,
    MulticoloredSpellCast,
    /// Beginning of the active player's combat, on that player's own turn only.
    BeginningOfCombat,
    /// Beginning of the active player's end step, on that player's own turn only.
    EndStep,
    /// Every player's upkeep, on any player's turn.
    EachUpkeep,
    /// Every player's end step, on any player's turn.
    EachEndStep,
    /// You losing life (one event per life-change effect, not per point).
    YouLoseLife,
    /// An opponent losing life; fires for every player other than the one who lost.
    OpponentLosesLife,
    /// An opponent gaining life; fires for every player other than the one who gained.
    OpponentGainsLife,
    /// You discard a card, for any reason (a cost, a cycling activation, or an effect).
    YouDiscard,
    /// You activate a cycling ability from your hand.
    YouCycle,
    /// Carrier for a conditional or per-count static bonus. It is never queued; static
    /// bonus lookup reads it directly from the permanent's trigger list.
    Static,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct TriggeredAbility {
    pub when: TriggerEvent,
    pub effect: TriggeredEffect,
}

/// An effect a triggered ability can execute. Only the explicitly listed kinds are
/// supported; a card that needs anything else stays `Unsupported`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum TriggeredEffect {
    GainLife {
        amount: u16,
    },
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
        spec: TokenSpec,
        gain: u16,
    },
    LoseLife {
        amount: u16,
    },
    Draw {
        cards: u8,
    },
    /// Applies to the trigger's own source while it is still on the battlefield.
    PumpSelf {
        power: i16,
        toughness: i16,
    },
    AddCounterSelf {
        count: u8,
    },
    CreateToken(TokenSpec),
    CreateTreasure {
        count: u8,
        tapped: bool,
    },
    CreateArtifactToken {
        kind: ArtifactTokenKind,
        count: u8,
    },
    EachOpponentLoses {
        amount: u16,
    },
    /// The source deals `amount` damage to each opponent.
    DamageEachOpponent {
        amount: u16,
    },
    EachPlayerLoses {
        amount: u16,
    },
    EachPlayerDraws {
        cards: u8,
    },
    Discard {
        count: u8,
        scope: DiscardScope,
    },
    PumpAndGrant {
        power: i16,
        toughness: i16,
        keyword: Keywords,
        target: TargetKind,
    },
    /// Each opponent loses `loss` life and the controller gains `gain` life.
    Drain {
        loss: u16,
        gain: u16,
    },
    DrawThenDiscard {
        draw: u8,
        discard: u8,
    },
    AddCounterEachOther {
        count: u8,
    },
    DrainTarget {
        loss: u16,
        gain: u16,
    },
    DrawAndLoseLife {
        draw: u8,
        life: u16,
    },
    MayDraw {
        cards: u8,
    },
    MaySearchBasicLand,
    MayTapTarget,
    /// The controller may resolve a supported spell effect (for "you may destroy/return/…").
    MaySpell(SpellEffect),
    /// The controller may gain the given amount of life.
    MayGainLife {
        amount: u16,
    },
    GrantSelf {
        keyword: Keywords,
    },
    /// A targetless spell-like effect (currently land search) resolved by the trigger.
    Spell(SpellEffect),
    /// Moves a permanent onto the trigger controller's battlefield.
    GainControl {
        target: TargetKind,
        duration: Duration,
    },
    /// Creates a token that is a copy of target creature permanent.
    CopyCreatureToken {
        target: TargetKind,
    },
    /// Exiles the target permanent until the source leaves the battlefield (O-Ring).
    ExileTargetUntilLeaves {
        target: TargetKind,
    },
    /// Static anthem data carried on the permanent's trigger list. Never queued; see
    /// [`static_bonus`]. `per_count` adds `(power, toughness)` once for each permanent the
    /// amount counts.
    StaticBonus {
        anthem: Option<(i16, i16)>,
        per_count: Option<(i16, i16, Amount)>,
        keywords: Keywords,
        include_self: bool,
        condition: Option<Condition>,
    },
    /// Resolves a planeswalker ability already paid for at activation. The effects are
    /// read from the source planeswalker's definition, since only the index is carried.
    Loyalty {
        ability: u8,
    },
}

impl TriggeredEffect {
    /// The condition guarding this effect, if it is a conditional spell-like effect.
    fn top_level_condition(&self) -> Option<Condition> {
        match self {
            Self::Spell(SpellEffect::Conditional { condition, .. }) => Some(*condition),
            _ => None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct TokenSpec {
    pub power: i16,
    pub toughness: i16,
    pub count: u8,
    #[serde(default)]
    pub keywords: Keywords,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum ManaColor {
    White,
    Blue,
    Black,
    Red,
    Green,
    Colorless,
}

impl ManaColor {
    const fn index(self) -> usize {
        match self {
            Self::White => 0,
            Self::Blue => 1,
            Self::Black => 2,
            Self::Red => 3,
            Self::Green => 4,
            Self::Colorless => 5,
        }
    }
}

/// Combat keywords the engine enforces. Anything not here is rejected at conversion.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Keywords(u64);

impl Keywords {
    pub const FLYING: Self = Self(1 << 0);
    pub const TRAMPLE: Self = Self(1 << 1);
    pub const FIRST_STRIKE: Self = Self(1 << 2);
    pub const DOUBLE_STRIKE: Self = Self(1 << 3);
    pub const VIGILANCE: Self = Self(1 << 4);
    pub const HASTE: Self = Self(1 << 5);
    pub const DEATHTOUCH: Self = Self(1 << 6);
    pub const LIFELINK: Self = Self(1 << 7);
    pub const REACH: Self = Self(1 << 8);
    pub const MENACE: Self = Self(1 << 9);
    pub const DEFENDER: Self = Self(1 << 10);
    pub const INDESTRUCTIBLE: Self = Self(1 << 11);
    pub const SHROUD: Self = Self(1 << 12);
    pub const HEXPROOF: Self = Self(1 << 13);
    pub const CANT_BLOCK: Self = Self(1 << 14);
    pub const CANT_BE_BLOCKED: Self = Self(1 << 15);
    /// Changes when the card may be cast; it has no combat effect.
    pub const FLASH: Self = Self(1 << 16);
    /// Internal state flag: a Vehicle was crewed this turn and is a creature until end of
    /// turn. It deliberately shares the end-of-turn reset with granted keywords.
    pub const CREWED: Self = Self(1 << 17);
    /// Printed "enters the battlefield tapped". It has no combat effect; the engine reads it
    /// when a permanent comes into play.
    pub const ENTERS_TAPPED: Self = Self(1 << 18);
    /// "This creature attacks each combat if able."
    pub const ATTACKS_EACH_COMBAT_IF_ABLE: Self = Self(1 << 19);
    /// "This creature can't attack."
    pub const CANT_ATTACK: Self = Self(1 << 20);
    pub const NONE: Self = Self(0);
    pub const PROTECTION_WHITE: Self = Self(1 << 32);
    pub const PROTECTION_BLUE: Self = Self(1 << 33);
    pub const PROTECTION_BLACK: Self = Self(1 << 34);
    pub const PROTECTION_RED: Self = Self(1 << 35);
    pub const PROTECTION_GREEN: Self = Self(1 << 36);
    pub const PROTECTION_CREATURES: Self = Self(1 << 37);
    pub const PROTECTION_ARTIFACTS: Self = Self(1 << 38);

    pub const fn contains(self, other: Self) -> bool {
        self.0 & other.0 == other.0
    }

    pub const fn union(self, other: Self) -> Self {
        Self(self.0 | other.0)
    }

    pub const fn is_empty(self) -> bool {
        self.0 == 0
    }

    pub const fn protection_from_color(color: ManaColor) -> Self {
        match color {
            ManaColor::White => Self::PROTECTION_WHITE,
            ManaColor::Blue => Self::PROTECTION_BLUE,
            ManaColor::Black => Self::PROTECTION_BLACK,
            ManaColor::Red => Self::PROTECTION_RED,
            ManaColor::Green => Self::PROTECTION_GREEN,
            ManaColor::Colorless => Self(0),
        }
    }

    /// True when a source carrying `color_mask` (one bit per WUBRG) is protected against.
    pub const fn protects_from_color_mask(self, color_mask: u8) -> bool {
        self.0 & ((color_mask as u64 & 0x1f) << 32) != 0
    }

    pub const fn protects_from_creatures(self) -> bool {
        self.contains(Self::PROTECTION_CREATURES)
    }

    pub const fn protects_from_artifacts(self) -> bool {
        self.contains(Self::PROTECTION_ARTIFACTS)
    }

    /// The generic mana an opponent must pay for this permanent's ward, or 0 when it has none.
    pub const fn ward(self) -> u8 {
        (self.0 >> 40) as u8
    }

    /// Sets the ward amount while preserving the other keyword and protection bits.
    pub const fn with_ward(self, amount: u8) -> Self {
        Self((self.0 & !(0xff_u64 << 40)) | ((amount as u64) << 40))
    }
}

/// Capacity for each kind of non-generic symbol in a single cost. Costs are tiny, so a
/// fixed table keeps `Cost` `Copy` while still round-tripping through serde.
pub const SYMBOL_SLOTS: usize = 8;

/// A printed mana cost. Colored pips must be paid with their color; the generic part
/// can be paid with any remaining mana. Hybrid, twobrid, colorless and Phyrexian
/// symbols are supported on both the printed and payment sides.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Cost {
    pub generic: u8,
    pub white: u8,
    pub blue: u8,
    pub black: u8,
    pub red: u8,
    pub green: u8,
    /// Number of `{X}` symbols in the printed cost. At most one is supported.
    #[serde(default)]
    pub x: u8,
    /// Keywords that only affect when the spell may be cast (currently `Flash`). They ride
    /// on the printed cost so every card shape carries its cast timing without widening each
    /// permanent variant.
    #[serde(default)]
    pub cast_keywords: Keywords,
    /// Two-color hybrid symbols `{W/U}`; each is payable with either color.
    #[serde(default)]
    pub hybrid: [Option<(ManaColor, ManaColor)>; SYMBOL_SLOTS],
    /// Twobrid symbols `{2/W}`; each is payable with two generic mana or the color.
    #[serde(default)]
    pub twobrid: [Option<ManaColor>; SYMBOL_SLOTS],
    /// Phyrexian symbols `{W/P}`; each is payable with the color or 2 life.
    #[serde(default)]
    pub phyrexian: [Option<ManaColor>; SYMBOL_SLOTS],
    /// Colorless pips `{C}`, payable only with colorless mana.
    #[serde(default)]
    pub colorless: u8,
    /// Set when the spell has convoke: untapped creatures the caster controls may be
    /// tapped to pay for it, each paying `{1}` or one mana of its color.
    #[serde(default)]
    pub convoke: bool,
}

impl Cost {
    pub const fn generic(generic: u8) -> Self {
        Self {
            generic,
            white: 0,
            blue: 0,
            black: 0,
            red: 0,
            green: 0,
            x: 0,
            cast_keywords: Keywords::NONE,
            hybrid: [None; SYMBOL_SLOTS],
            twobrid: [None; SYMBOL_SLOTS],
            phyrexian: [None; SYMBOL_SLOTS],
            colorless: 0,
            convoke: false,
        }
    }

    /// Marks this cost as castable any time its controller has priority.
    pub const fn with_flash(mut self) -> Self {
        self.cast_keywords = Keywords::FLASH;
        self
    }

    const fn empty() -> Self {
        Self::generic(0)
    }

    pub fn total(&self) -> u8 {
        let pips = u32::from(self.generic)
            + u32::from(self.white)
            + u32::from(self.blue)
            + u32::from(self.black)
            + u32::from(self.red)
            + u32::from(self.green)
            + u32::from(self.colorless);
        let hybrid = self.hybrid.iter().flatten().count() as u32;
        let twobrid = self.twobrid.iter().flatten().count() as u32 * 2;
        let phyrexian = self.phyrexian.iter().flatten().count() as u32;
        u8::try_from(pips + hybrid + twobrid + phyrexian).unwrap_or(u8::MAX)
    }

    /// Number of distinct colored symbols in the printed cost. Two or more means the
    /// spell is multicolored.
    pub fn distinct_colors(&self) -> u8 {
        let mut mask = 0_u8;
        for (color, count) in self.pips() {
            if count > 0 {
                mask |= 1_u8 << color.index();
            }
        }
        for (first, second) in self.hybrid.iter().flatten() {
            mask |= 1_u8 << first.index();
            mask |= 1_u8 << second.index();
        }
        for color in self.twobrid.iter().flatten().chain(self.phyrexian.iter().flatten()) {
            mask |= 1_u8 << color.index();
        }
        mask.count_ones() as u8
    }

    /// One bit per colored symbol, in WUBRG order; colorless cards produce 0.
    pub const fn color_mask(&self) -> u8 {
        ((self.white > 0) as u8)
            | (((self.blue > 0) as u8) << 1)
            | (((self.black > 0) as u8) << 2)
            | (((self.red > 0) as u8) << 3)
            | (((self.green > 0) as u8) << 4)
    }

    const fn pips(&self) -> [(ManaColor, u8); 5] {
        [
            (ManaColor::White, self.white),
            (ManaColor::Blue, self.blue),
            (ManaColor::Black, self.black),
            (ManaColor::Red, self.red),
            (ManaColor::Green, self.green),
        ]
    }

    fn symbol_color(symbol: &str) -> Option<ManaColor> {
        match symbol {
            "W" => Some(ManaColor::White),
            "U" => Some(ManaColor::Blue),
            "B" => Some(ManaColor::Black),
            "R" => Some(ManaColor::Red),
            "G" => Some(ManaColor::Green),
            "C" => Some(ManaColor::Colorless),
            _ => None,
        }
    }

    fn push_hybrid(&mut self, first: ManaColor, second: ManaColor) -> Option<()> {
        let slot = self.hybrid.iter_mut().find(|slot| slot.is_none())?;
        *slot = Some((first, second));
        Some(())
    }

    fn push_twobrid(&mut self, color: ManaColor) -> Option<()> {
        let slot = self.twobrid.iter_mut().find(|slot| slot.is_none())?;
        *slot = Some(color);
        Some(())
    }

    fn push_phyrexian(&mut self, color: ManaColor) -> Option<()> {
        let slot = self.phyrexian.iter_mut().find(|slot| slot.is_none())?;
        *slot = Some(color);
        Some(())
    }

    /// Parses a printed cost such as `{4}{G}{G}`. Hybrid `{W/U}`, twobrid `{2/W}`,
    /// colorless `{C}` and Phyrexian `{W/P}` symbols are accepted. `{X}` is accepted
    /// once and recorded as `x = 1`.
    pub fn parse(cost: &str) -> Option<Self> {
        let mut parsed = Self::empty();
        let mut rest = cost;
        while let Some(start) = rest.find('{') {
            let end = rest[start..].find('}')? + start;
            let symbol = &rest[start + 1..end];
            match symbol {
                "W" => parsed.white = parsed.white.checked_add(1)?,
                "U" => parsed.blue = parsed.blue.checked_add(1)?,
                "B" => parsed.black = parsed.black.checked_add(1)?,
                "R" => parsed.red = parsed.red.checked_add(1)?,
                "G" => parsed.green = parsed.green.checked_add(1)?,
                "C" => parsed.colorless = parsed.colorless.checked_add(1)?,
                "X" => {
                    if parsed.x != 0 {
                        return None;
                    }
                    parsed.x = 1;
                }
                _ => {
                    if let Some((left, right)) = symbol.split_once('/') {
                        if let Some(first) = Self::symbol_color(left) {
                            if first == ManaColor::Colorless {
                                return None;
                            }
                            if right == "P" {
                                parsed.push_phyrexian(first)?;
                            } else {
                                let second = Self::symbol_color(right)?;
                                if second == ManaColor::Colorless {
                                    return None;
                                }
                                parsed.push_hybrid(first, second)?;
                            }
                        } else if left == "2" {
                            let color = Self::symbol_color(right)?;
                            if color == ManaColor::Colorless {
                                return None;
                            }
                            parsed.push_twobrid(color)?;
                        } else {
                            return None;
                        }
                    } else {
                        if symbol.len() > 1 && symbol.starts_with('0') {
                            return None;
                        }
                        let generic: u8 = symbol.parse().ok()?;
                        parsed.generic = parsed.generic.checked_add(generic)?;
                    }
                }
            }
            rest = &rest[end + 1..];
        }
        rest.trim().is_empty().then_some(parsed)
    }

    pub fn is_affordable(&self, pool: &[ManaColor]) -> bool {
        self.is_affordable_with_x(pool, 0)
    }

    /// Like `is_affordable`, but pays `x` for each `{X}` symbol in addition to the
    /// printed generic component. Phyrexian symbols are paid with mana only here,
    /// because no life total is supplied.
    pub fn is_affordable_with_x(&self, pool: &[ManaColor], x: u8) -> bool {
        self.is_affordable_with_x_and_life(pool, x, 0)
    }

    /// Affordability using the same plan as `pay_with_x_and_life`; Phyrexian symbols
    /// may be paid with life when the pool has no matching mana.
    pub fn is_affordable_with_x_and_life(&self, pool: &[ManaColor], x: u8, life: i32) -> bool {
        plan_costs(std::slice::from_ref(self), pool, x, life, 0).is_some()
    }

    /// Affordability for several costs paid together (for example a spell plus its
    /// kicker), optionally reserving `extra_life` for a mandatory additional cost.
    pub fn is_affordable_costs_with_x_and_life(
        costs: &[Cost],
        pool: &[ManaColor],
        x: u8,
        life: i32,
        extra_life: i32,
    ) -> bool {
        plan_costs(costs, pool, x, life, extra_life).is_some()
    }

    /// Pays the cost from `pool`, colored pips first, then generic from what remains.
    /// A false result leaves `pool` unchanged.
    pub fn pay(&self, pool: &mut Vec<ManaColor>) -> bool {
        self.pay_with_x(pool, 0)
    }

    /// Like `pay`, but charges `x` for each `{X}` symbol in addition to generic.
    /// Phyrexian symbols must be paid with mana here; use `pay_with_x_and_life` to
    /// allow paying 2 life.
    /// A false result leaves `pool` unchanged.
    pub fn pay_with_x(&self, pool: &mut Vec<ManaColor>, x: u8) -> bool {
        let mut life = 0;
        Self::pay_costs_with_x_and_life(std::slice::from_ref(self), pool, x, &mut life)
    }

    /// Pays a single cost, spending the supplied life total on Phyrexian symbols when
    /// the pool has no matching mana. A false result leaves both arguments unchanged.
    pub fn pay_with_x_and_life(&self, pool: &mut Vec<ManaColor>, x: u8, life: &mut i32) -> bool {
        Self::pay_costs_with_x_and_life(std::slice::from_ref(self), pool, x, life)
    }

    /// Pays several costs together. Colored pips are matched across all of them before
    /// generic mana, so a spell and its kicker are charged deterministically.
    pub fn pay_costs_with_x_and_life(costs: &[Cost], pool: &mut Vec<ManaColor>, x: u8, life: &mut i32) -> bool {
        Self::pay_costs_with_x_and_life_and_extra(costs, pool, x, life, 0)
    }

    /// Like `pay_costs_with_x_and_life`, but also reserves and pays `extra_life` for a
    /// mandatory additional cost such as "pay N life as an additional cost".
    pub fn pay_costs_with_x_and_life_and_extra(
        costs: &[Cost],
        pool: &mut Vec<ManaColor>,
        x: u8,
        life: &mut i32,
        extra_life: i32,
    ) -> bool {
        let Some(payment) = plan_costs(costs, pool, x, *life, extra_life) else {
            return false;
        };
        apply_payment(pool, &payment);
        *life -= payment.life;
        true
    }
}

/// The qualities of a spell, ability or permanent that a protection ability is checked
/// against. A source is colored by its printed mana cost and is a creature/artifact by
/// its card type; tokens are colorless.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
struct SourceInfo {
    color_mask: u8,
    is_creature: bool,
    is_artifact: bool,
    /// The source permanent's object id when it has one, used by dynamic amounts that
    /// count "other" permanents.
    object_id: Option<ObjectId>,
}

impl SourceInfo {
    fn with_object(mut self, id: ObjectId) -> Self {
        self.object_id = Some(id);
        self
    }

    fn from_definition(definition: &CardDefinition) -> Self {
        match definition {
            CardDefinition::Creature { cost, .. } => Self {
                color_mask: cost.color_mask(),
                is_creature: true,
                is_artifact: false,
                object_id: None,
            },
            CardDefinition::Artifact { cost, .. } | CardDefinition::Equipment { cost, .. } => Self {
                color_mask: cost.color_mask(),
                is_creature: false,
                is_artifact: true,
                object_id: None,
            },
            CardDefinition::Spell { cost, .. }
            | CardDefinition::CompoundSpell { cost, .. }
            | CardDefinition::ModalSpell { cost, .. }
            | CardDefinition::Aura { cost, .. }
            | CardDefinition::Enchantment { cost, .. } => Self {
                color_mask: cost.color_mask(),
                is_creature: false,
                is_artifact: false,
                object_id: None,
            },
            _ => Self::default(),
        }
    }
}

enum CostSymbol {
    Hybrid(ManaColor, ManaColor),
    Twobrid(ManaColor),
}

struct Payment {
    remove: [u8; 6],
    generic: u32,
    life: i32,
}

/// Builds a deterministic payment plan, or `None` when the costs cannot be paid.
/// Fixed pips are matched first, then Phyrexian symbols (mana before life), then the
/// flexible symbols via backtracking, and finally the generic total.
fn plan_costs(costs: &[Cost], pool: &[ManaColor], x: u8, life: i32, extra_life: i32) -> Option<Payment> {
    if extra_life > 0 && life <= extra_life {
        return None;
    }
    let mut initial = [0_u8; 6];
    for mana in pool {
        initial[mana.index()] = initial[mana.index()].saturating_add(1);
    }
    let mut counts = initial;
    let mut generic = 0_u32;
    let mut symbols = Vec::new();
    let mut phyrexian = Vec::new();
    for cost in costs {
        for (color, need) in cost.pips() {
            let available = counts[color.index()];
            if available < need {
                return None;
            }
            counts[color.index()] = available - need;
        }
        let colorless = counts[ManaColor::Colorless.index()];
        if colorless < cost.colorless {
            return None;
        }
        counts[ManaColor::Colorless.index()] = colorless - cost.colorless;
        generic = generic
            .saturating_add(u32::from(cost.generic))
            .saturating_add(u32::from(cost.x) * u32::from(x));
        for (first, second) in cost.hybrid.iter().flatten() {
            symbols.push(CostSymbol::Hybrid(*first, *second));
        }
        for color in cost.twobrid.iter().flatten() {
            symbols.push(CostSymbol::Twobrid(*color));
        }
        phyrexian.extend(cost.phyrexian.iter().flatten().copied());
    }
    let mut life_spent = extra_life;
    let mut working_life = life - extra_life;
    for color in phyrexian {
        let index = color.index();
        if counts[index] > 0 {
            counts[index] -= 1;
        } else if working_life > 2 {
            working_life -= 2;
            life_spent += 2;
        } else {
            return None;
        }
    }
    let generic = solve_symbols(&mut counts, &symbols, 0, generic)?;
    let mut remove = [0_u8; 6];
    for index in 0..6 {
        remove[index] = initial[index] - counts[index];
    }
    Some(Payment {
        remove,
        generic,
        life: life_spent,
    })
}

fn solve_symbols(counts: &mut [u8; 6], symbols: &[CostSymbol], index: usize, generic: u32) -> Option<u32> {
    if index == symbols.len() {
        let available: u32 = counts.iter().map(|count| u32::from(*count)).sum();
        return (available >= generic).then_some(generic);
    }
    match symbols[index] {
        CostSymbol::Hybrid(first, second) => {
            for color in [first, second] {
                let slot = counts[color.index()];
                if slot == 0 {
                    continue;
                }
                counts[color.index()] = slot - 1;
                if let Some(found) = solve_symbols(counts, symbols, index + 1, generic) {
                    return Some(found);
                }
                counts[color.index()] = slot;
            }
            None
        }
        CostSymbol::Twobrid(color) => {
            let slot = counts[color.index()];
            if slot > 0 {
                counts[color.index()] = slot - 1;
                if let Some(found) = solve_symbols(counts, symbols, index + 1, generic) {
                    return Some(found);
                }
                counts[color.index()] = slot;
            }
            solve_symbols(counts, symbols, index + 1, generic.saturating_add(2))
        }
    }
}

/// Whether `keywords` contains a protection ability that shields its permanent from
/// `source`.
fn keywords_protect_from(keywords: Keywords, source: SourceInfo) -> bool {
    keywords.protects_from_color_mask(source.color_mask)
        || (keywords.protects_from_creatures() && source.is_creature)
        || (keywords.protects_from_artifacts() && source.is_artifact)
}

fn apply_payment(pool: &mut Vec<ManaColor>, payment: &Payment) {
    for (index, removed) in payment.remove.iter().enumerate() {
        let mut remaining = *removed;
        if remaining == 0 {
            continue;
        }
        pool.retain(|mana| {
            if mana.index() == index && remaining > 0 {
                remaining -= 1;
                false
            } else {
                true
            }
        });
    }
    let generic = usize::try_from(payment.generic).unwrap_or(usize::MAX);
    pool.truncate(pool.len().saturating_sub(generic));
}

/// One colored symbol a convoke payment must satisfy.
#[derive(Clone, Copy)]
enum ConvokeRequirement {
    Color(ManaColor),
    Hybrid(ManaColor, ManaColor),
    Twobrid(ManaColor),
    Phyrexian(ManaColor),
}

/// The outcome of planning a convoke payment.
struct ConvokePayment {
    /// Mana removed from the caster's pool, one count per color.
    remove: [u8; 6],
    /// Life paid for Phyrexian symbols.
    life: i32,
    /// The creatures the payment uses, as indexes into the convoke creature list.
    creatures: Vec<usize>,
}

/// Plans paying `cost` with the mana `pool` and the creatures `masks` (one color mask per
/// convoke creature, bit per WUBRG color it has). Colored symbols are matched to mana, then
/// to a creature of that color; remaining creatures pay `{1}` generic. With `exact`, every
/// listed creature must contribute, which is how a client's tap choice is validated; without
/// it a canonical subset is chosen so legal actions can offer one concrete payment.
fn plan_convoke(
    cost: &Cost,
    pool: &[ManaColor],
    x: u8,
    life: i32,
    masks: &[u8],
    exact: bool,
) -> Option<ConvokePayment> {
    let mut initial = [0_u8; 6];
    for mana in pool {
        initial[mana.index()] = initial[mana.index()].saturating_add(1);
    }
    let mut counts = initial;
    let colorless = ManaColor::Colorless.index();
    if counts[colorless] < cost.colorless {
        return None;
    }
    counts[colorless] -= cost.colorless;
    let generic = u32::from(cost.generic) + u32::from(cost.x) * u32::from(x);
    let mut requirements = Vec::new();
    for (color, need) in cost.pips() {
        for _ in 0..need {
            requirements.push(ConvokeRequirement::Color(color));
        }
    }
    for (first, second) in cost.hybrid.iter().flatten() {
        requirements.push(ConvokeRequirement::Hybrid(*first, *second));
    }
    for color in cost.twobrid.iter().flatten() {
        requirements.push(ConvokeRequirement::Twobrid(*color));
    }
    for color in cost.phyrexian.iter().flatten() {
        requirements.push(ConvokeRequirement::Phyrexian(*color));
    }
    let mut used = vec![false; masks.len()];
    solve_convoke(
        &requirements,
        0,
        &mut counts,
        &mut used,
        masks,
        generic,
        life,
        0,
        &initial,
        exact,
    )
}

#[allow(clippy::too_many_arguments)]
fn solve_convoke(
    requirements: &[ConvokeRequirement],
    index: usize,
    counts: &mut [u8; 6],
    used: &mut [bool],
    masks: &[u8],
    generic: u32,
    life: i32,
    life_spent: i32,
    initial: &[u8; 6],
    exact: bool,
) -> Option<ConvokePayment> {
    if index == requirements.len() {
        let unused: Vec<usize> = (0..masks.len()).filter(|creature| !used[*creature]).collect();
        let available: u32 = counts.iter().map(|count| u32::from(*count)).sum();
        let (generic_creatures, generic_from_pool) = if exact {
            let creatures = u32::try_from(unused.len()).ok()?;
            if creatures > generic || available + creatures < generic {
                return None;
            }
            (creatures, generic - creatures)
        } else {
            if available + u32::try_from(unused.len()).ok()? < generic {
                return None;
            }
            let from_creatures = generic.saturating_sub(available);
            (from_creatures, generic - from_creatures)
        };
        let mut after = *counts;
        let mut from_pool = generic_from_pool;
        for count in &mut after {
            if from_pool == 0 {
                break;
            }
            let take = u32::from(*count).min(from_pool) as u8;
            *count -= take;
            from_pool -= u32::from(take);
        }
        if from_pool != 0 {
            return None;
        }
        let mut remove = [0_u8; 6];
        for color in 0..6 {
            remove[color] = initial[color] - after[color];
        }
        let mut creatures: Vec<usize> = (0..masks.len()).filter(|creature| used[*creature]).collect();
        creatures.extend(unused.into_iter().take(generic_creatures as usize));
        creatures.sort_unstable();
        return Some(ConvokePayment {
            remove,
            life: life_spent,
            creatures,
        });
    }
    match requirements[index] {
        ConvokeRequirement::Color(color) => solve_convoke_color(
            color,
            requirements,
            index,
            counts,
            used,
            masks,
            generic,
            life,
            life_spent,
            initial,
            exact,
        ),
        ConvokeRequirement::Hybrid(first, second) => {
            for color in [first, second] {
                if let Some(payment) = solve_convoke_color(
                    color,
                    requirements,
                    index,
                    counts,
                    used,
                    masks,
                    generic,
                    life,
                    life_spent,
                    initial,
                    exact,
                ) {
                    return Some(payment);
                }
            }
            None
        }
        ConvokeRequirement::Twobrid(color) => {
            if let Some(payment) = solve_convoke_color(
                color,
                requirements,
                index,
                counts,
                used,
                masks,
                generic,
                life,
                life_spent,
                initial,
                exact,
            ) {
                return Some(payment);
            }
            solve_convoke(
                requirements,
                index + 1,
                counts,
                used,
                masks,
                generic.saturating_add(2),
                life,
                life_spent,
                initial,
                exact,
            )
        }
        ConvokeRequirement::Phyrexian(color) => {
            if let Some(payment) = solve_convoke_color(
                color,
                requirements,
                index,
                counts,
                used,
                masks,
                generic,
                life,
                life_spent,
                initial,
                exact,
            ) {
                return Some(payment);
            }
            if life > 2 {
                return solve_convoke(
                    requirements,
                    index + 1,
                    counts,
                    used,
                    masks,
                    generic,
                    life - 2,
                    life_spent + 2,
                    initial,
                    exact,
                );
            }
            None
        }
    }
}

#[allow(clippy::too_many_arguments)]
fn solve_convoke_color(
    color: ManaColor,
    requirements: &[ConvokeRequirement],
    index: usize,
    counts: &mut [u8; 6],
    used: &mut [bool],
    masks: &[u8],
    generic: u32,
    life: i32,
    life_spent: i32,
    initial: &[u8; 6],
    exact: bool,
) -> Option<ConvokePayment> {
    let slot = color.index();
    if counts[slot] > 0 {
        counts[slot] -= 1;
        if let Some(payment) = solve_convoke(
            requirements,
            index + 1,
            counts,
            used,
            masks,
            generic,
            life,
            life_spent,
            initial,
            exact,
        ) {
            return Some(payment);
        }
        counts[slot] += 1;
    }
    let bit = 1_u8 << slot;
    for creature in 0..masks.len() {
        if !used[creature] && masks[creature] & bit != 0 {
            used[creature] = true;
            if let Some(payment) = solve_convoke(
                requirements,
                index + 1,
                counts,
                used,
                masks,
                generic,
                life,
                life_spent,
                initial,
                exact,
            ) {
                return Some(payment);
            }
            used[creature] = false;
        }
    }
    None
}

fn pay_costs_for(
    player: &mut Player,
    player_id: PlayerId,
    costs: &[Cost],
    x: u8,
    extra_life: i32,
    events: &mut Vec<Event>,
) -> bool {
    let before = player.life;
    let mut life = before;
    if !Cost::pay_costs_with_x_and_life_and_extra(costs, &mut player.mana, x, &mut life, extra_life) {
        return false;
    }
    player.life = life;
    if life < before {
        events.push(Event::LifeLost {
            player: player_id,
            amount: u16::try_from(before - life).unwrap_or(u16::MAX),
        });
    }
    true
}

/// The card/permanent chosen to pay an additional spell cost.
type AdditionalPayment = (Option<ObjectId>, Option<ObjectId>);

/// An additional cost paid while casting a spell.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum AdditionalCost {
    /// Discard a card from hand.
    Discard,
    /// Sacrifice a creature you control.
    SacrificeCreature,
    /// Pay this much life.
    PayLife(u8),
    /// Sacrifice an artifact you control.
    SacrificeArtifact,
    /// Sacrifice a creature or planeswalker you control.
    SacrificeCreatureOrPlaneswalker,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct CardObject {
    pub id: ObjectId,
    pub definition: CardDefinition,
    pub tapped: bool,
    /// The turn this object entered the battlefield; a creature whose value is the current
    /// turn is summoning sick unless it has haste.
    #[serde(default)]
    pub entered_turn: u32,
    #[serde(default)]
    pub damage: u16,
    #[serde(default)]
    pub pump_power: i16,
    #[serde(default)]
    pub pump_toughness: i16,
    #[serde(default)]
    pub plus_one: u8,
    /// Keywords granted until end of turn.
    #[serde(default)]
    pub granted: Keywords,
    /// For an Aura, the permanent it is attached to.
    #[serde(default)]
    pub attached_to: Option<ObjectId>,
    /// The card's owner when it differs from the battlefield it sits on. `None` means the
    /// permanent has never changed controllers, so its current controller also owns it.
    #[serde(default)]
    pub owner: Option<PlayerId>,
    /// True while the permanent is controlled only until end of turn. Cleanup returns it
    /// to its owner.
    #[serde(default)]
    pub temporary_control: bool,
    /// True for tokens, including token copies of permanents.
    #[serde(default)]
    pub is_token: bool,
    /// Set while the card is in exile by a source's "exile until it leaves the
    /// battlefield" effect; the card returns when that source leaves the battlefield.
    #[serde(default)]
    pub exiled_by: Option<ObjectId>,
}

impl CardObject {
    /// Whether a Vehicle has been crewed this turn, making it an artifact creature. The
    /// flag lives in the end-of-turn keyword set so cleanup resets it automatically.
    pub fn crewed_until_eot(&self) -> bool {
        self.granted.contains(Keywords::CREWED)
    }

    /// Marks a Vehicle as crewed until end of turn.
    pub fn set_crewed_until_eot(&mut self) {
        self.granted = self.granted.union(Keywords::CREWED);
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Player {
    pub id: PlayerId,
    pub life: i32,
    pub hand: Vec<CardObject>,
    pub library: Vec<CardObject>,
    pub battlefield: Vec<CardObject>,
    #[serde(default)]
    pub graveyard: Vec<CardObject>,
    /// Cards exiled face up; public information like the graveyard.
    #[serde(default)]
    pub exile: Vec<CardObject>,
    pub mana: Vec<ManaColor>,
    pub land_played: bool,
    /// Cards this player still owes to discard effects before play can continue.
    #[serde(default)]
    pub pending_discards: u32,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct StackSpell {
    pub controller: PlayerId,
    pub card: CardObject,
    #[serde(default)]
    pub target: Option<Target>,
    #[serde(default)]
    pub mode: Option<u8>,
    /// The chosen value of X, or 0 for spells without X.
    #[serde(default)]
    pub x: u8,
    /// Cast with flashback from the graveyard: the card is exiled instead of going to the
    /// graveyard, whether it resolves or is countered.
    #[serde(default)]
    pub flashback: bool,
}

/// A triggered ability waiting on the stack. The source may leave the battlefield before
/// resolution; effects that do not reference it still resolve.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct StackTrigger {
    pub controller: PlayerId,
    pub source: ObjectId,
    pub effect: TriggeredEffect,
    #[serde(default)]
    pub target: Option<Target>,
}

impl StackTrigger {
    fn from_ability(controller: PlayerId, source: ObjectId, ability: &TriggeredAbility) -> Self {
        Self {
            controller,
            source,
            effect: ability.effect.clone(),
            target: None,
        }
    }
}

/// A one-shot effect scheduled for the beginning of the next end step. Delayed effects
/// are resolved when the active player ends their turn, after that step's triggers are
/// put on the stack.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum DelayedEffect {
    /// Moves the object from the battlefield to its controller's hand.
    ReturnToHandAtEndStep { object: ObjectId },
    /// The object's controller sacrifices it.
    SacrificeAtEndStep { object: ObjectId },
}

// The spell variant carries the full card definition by value so the stack is cheap to
// clone and the persisted state stays flat; boxing it would push that indirection into
// every construction site.
#[allow(clippy::large_enum_variant)]
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum StackEntry {
    Spell(StackSpell),
    Trigger(StackTrigger),
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Game {
    pub schema_version: u32,
    pub revision: u64,
    pub seed: u64,
    pub players: Vec<Player>,
    pub active: PlayerId,
    pub priority: PlayerId,
    pub consecutive_passes: usize,
    pub stack: Vec<StackEntry>,
    pub next_object_id: ObjectId,
    #[serde(default)]
    pub turn: u32,
    #[serde(default)]
    pub phase: Phase,
    #[serde(default)]
    pub combat: Combat,
    /// "You may ..." effects waiting for their controller's yes/no answer.
    #[serde(default)]
    pub pending_choices: Vec<PendingChoice>,
    /// True once any player's life total has dropped to zero or below, or a player has
    /// attempted to draw from an empty library.
    #[serde(default)]
    pub finished: bool,
    /// One-shot effects that resolve at the beginning of the next end step.
    #[serde(default)]
    pub delayed: Vec<DelayedEffect>,
    /// True once the active player's beginning-of-combat window has opened this turn.
    #[serde(default)]
    pub combat_started: bool,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub enum Phase {
    #[default]
    Main,
    Blockers,
    /// The end step's triggers are resolving; the next turn begins once the stack empties.
    EndStep,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Combat {
    pub attackers: Vec<ObjectId>,
    pub target: Option<PlayerId>,
    pub blockers: Vec<(ObjectId, ObjectId)>,
    /// True once the defending player has been given priority to block.
    #[serde(default)]
    pub handed_off: bool,
}

/// Public information about a seat; hidden zones are represented only by counts.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct PlayerView {
    pub id: PlayerId,
    pub life: i32,
    pub hand_count: usize,
    pub library_count: usize,
    pub battlefield: Vec<CardObject>,
    pub graveyard: Vec<CardObject>,
    pub exile: Vec<CardObject>,
    pub mana: Vec<ManaColor>,
    pub land_played: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct GameView {
    pub revision: u64,
    pub viewer: PlayerId,
    pub hand: Vec<CardObject>,
    pub players: Vec<PlayerView>,
    pub active: PlayerId,
    pub priority: PlayerId,
    pub stack: Vec<StackEntry>,
    pub turn: u32,
    pub phase: Phase,
    /// The single card the viewer is deciding on for a scry/surveil; only populated for
    /// the seat that owns the pending choice, so no other seat learns hidden cards.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pending_card: Option<CardObject>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Command {
    PlayLand {
        card: ObjectId,
    },
    TapLand {
        permanent: ObjectId,
        /// The chosen color for a land that can add one of several colors.
        mana: Option<ManaColor>,
    },
    /// Casts a card from its graveyard for its flashback cost. Targets are chosen as for a
    /// normal cast; the card is exiled afterwards instead of going to the graveyard.
    CastFlashback {
        card: ObjectId,
        target: Option<Target>,
    },
    /// Casts a kicker creature from hand, paying its kicker cost too. It enters with the
    /// counters its kicker adds.
    CastKicked {
        card: ObjectId,
    },
    CastSpell {
        card: ObjectId,
        target: Option<Target>,
        /// The chosen value of X for a spell with an `{X}` cost.
        #[serde(default)]
        x: Option<u8>,
    },
    /// Casts a spell that has a kicker and/or a mandatory additional cost. `x` is the
    /// value chosen for `{X}` in the printed cost; `kicked` pays the kicker and resolves
    /// the bonus; `discard`/`sacrifice` name the permanent or card paying the additional
    /// cost (mirroring `Activate`).
    CastSpellWithCosts {
        card: ObjectId,
        target: Option<Target>,
        #[serde(default)]
        x: Option<u8>,
        #[serde(default)]
        kicked: bool,
        #[serde(default)]
        discard: Option<ObjectId>,
        #[serde(default)]
        sacrifice: Option<ObjectId>,
    },
    /// Casts one mode of a "choose one" modal spell.
    CastModal {
        card: ObjectId,
        mode: u8,
        target: Option<Target>,
    },
    Activate {
        permanent: ObjectId,
        ability: u8,
        /// The color chosen for an "add one mana of any color" effect.
        mana: Option<ManaColor>,
        target: Option<Target>,
        /// The card discarded to pay a discard cost.
        #[serde(default)]
        discard: Option<ObjectId>,
        /// The other creature sacrificed to pay a sacrifice cost.
        #[serde(default)]
        sacrifice: Option<ObjectId>,
        /// The chosen value of X for an activated ability with an `{X}` cost. X on
        /// activated abilities is not supported yet.
        #[serde(default)]
        x: Option<u8>,
    },
    /// Activates a loyalty ability of a planeswalker you control. The ability is put on
    /// the stack and resolves after every player passes.
    ActivateLoyalty {
        object: ObjectId,
        ability_index: u8,
        #[serde(default)]
        target: Option<Target>,
    },
    /// Chooses the target of a triggered ability that is waiting on top of the stack.
    TargetTrigger {
        trigger: usize,
        target: Target,
    },
    /// Discards one card to satisfy a pending discard effect.
    Discard {
        card: ObjectId,
    },
    /// Activates a card's cycling ability from hand: pay the cycling cost, discard it,
    /// then draw a card (or search a basic land for landcycling) when the ability resolves.
    Cycle {
        card: ObjectId,
    },
    /// Answers a pending "you may ..." choice.
    AnswerChoice {
        accept: bool,
    },
    /// Taps the listed creatures you control (their total power must reach the Vehicle's
    /// crew cost) to make that Vehicle an artifact creature until end of turn.
    Crew {
        vehicle: ObjectId,
        crew: Vec<ObjectId>,
    },
    DeclareAttackers {
        attackers: Vec<ObjectId>,
        target: PlayerId,
    },
    DeclareBlockers {
        blocks: Vec<(ObjectId, ObjectId)>,
    },
    EndTurn,
    PassPriority,
    /// Casts a spell that has convoke, tapping the listed untapped creatures you control.
    /// Each tapped creature pays `{1}` or one mana of its color toward the cost.
    CastConvoke {
        card: ObjectId,
        target: Option<Target>,
        /// The chosen value of X for a spell with an `{X}` cost.
        #[serde(default)]
        x: Option<u8>,
        /// The creatures tapped for convoke; each must be an untapped creature you control.
        #[serde(default)]
        creatures: Vec<ObjectId>,
    },
}

/// Bot policy for cycling: once it already controls five or more lands and has used its
/// land play for the turn, it cycles a spare land instead of keeping it. Legal actions are
/// enumerated in hand order, so the choice is deterministic.
fn choose_cycle(view: &GameView, legal: &[Command]) -> Option<Command> {
    let viewer = view.players.iter().find(|player| player.id == view.viewer)?;
    if !viewer.land_played {
        return None;
    }
    let lands = viewer
        .battlefield
        .iter()
        .filter(|object| {
            matches!(
                object.definition.base(),
                CardDefinition::BasicLand { .. } | CardDefinition::Land { .. }
            )
        })
        .count();
    if lands < 5 {
        return None;
    }
    legal
        .iter()
        .find(|action| match action {
            Command::Cycle { card } => view.hand.iter().any(|held| {
                held.id == *card
                    && held.definition.cycling().is_some()
                    && matches!(
                        held.definition.base(),
                        CardDefinition::BasicLand { .. } | CardDefinition::Land { .. }
                    )
            }),
            _ => false,
        })
        .cloned()
}

/// Selects from engine-provided actions without access to hidden game state.
/// This simple policy is a starting point, not a complete bot strategy.
pub fn choose_bot_action(view: &GameView, legal: &[Command]) -> Option<Command> {
    if view.viewer != view.priority {
        return None;
    }
    if let Some(target) = legal
        .iter()
        .find(|action| matches!(action, Command::TargetTrigger { .. }))
    {
        return Some(target.clone());
    }
    if let Some(discard) = legal.iter().find(|action| matches!(action, Command::Discard { .. })) {
        return Some(discard.clone());
    }
    if let Some(card) = &view.pending_card {
        let land = matches!(
            card.definition,
            CardDefinition::BasicLand { .. } | CardDefinition::Land { .. }
        );
        let lands = view
            .players
            .iter()
            .find(|player| player.id == view.viewer)
            .map(|player| {
                player
                    .battlefield
                    .iter()
                    .filter(|object| {
                        matches!(
                            object.definition,
                            CardDefinition::BasicLand { .. } | CardDefinition::Land { .. }
                        )
                    })
                    .count()
            })
            .unwrap_or(0);
        // Keep lands while low on mana, otherwise keep nonland cards; never both.
        let keep = if lands < 3 { land } else { !land };
        if let Some(answer) = legal
            .iter()
            .find(|action| matches!(action, Command::AnswerChoice { accept } if *accept == keep))
        {
            return Some(answer.clone());
        }
    }
    if let Some(answer) = legal
        .iter()
        .find(|action| matches!(action, Command::AnswerChoice { accept: true }))
    {
        return Some(answer.clone());
    }
    // Flash permanents are cast at instant speed when priority is available outside the
    // bot's own main phase (for example during the opponent's blockers phase).
    if (view.viewer != view.active || !view.stack.is_empty())
        && let Some(flash) = legal.iter().find(|action| match action {
            Command::CastSpell { card, .. } => view
                .hand
                .iter()
                .any(|candidate| candidate.id == *card && has_flash(&candidate.definition)),
            _ => false,
        })
    {
        return Some(flash.clone());
    }
    if view.phase == Phase::Blockers
        && view.stack.is_empty()
        && let Some(declare) = legal
            .iter()
            .find(|action| matches!(action, Command::DeclareBlockers { .. }))
    {
        return Some(declare.clone());
    }
    if view.phase == Phase::Main && view.active == view.viewer && view.stack.is_empty() {
        if let Some(player) = view.players.iter().find(|player| player.id == view.viewer) {
            // Crew a Vehicle first when that turns it into an attacker this turn.
            for vehicle in &player.battlefield {
                let CardDefinition::Vehicle { crew, keywords, .. } = &vehicle.definition else {
                    continue;
                };
                if vehicle.tapped
                    || vehicle.crewed_until_eot()
                    || keywords.contains(Keywords::DEFENDER)
                    || vehicle.entered_turn == view.turn
                {
                    continue;
                }
                let mut chosen = Vec::new();
                let mut total = 0_i32;
                for creature in &player.battlefield {
                    if total >= i32::from(*crew) {
                        break;
                    }
                    let CardDefinition::Creature { power, .. } = &creature.definition else {
                        continue;
                    };
                    if creature.tapped {
                        continue;
                    }
                    chosen.push(creature.id);
                    total += (*power + i32::from(creature.pump_power) + i32::from(creature.plus_one)).max(0);
                }
                if total >= i32::from(*crew) {
                    return Some(Command::Crew {
                        vehicle: vehicle.id,
                        crew: chosen,
                    });
                }
            }
        }
        let attackers: Vec<ObjectId> = view
            .players
            .iter()
            .find(|player| player.id == view.viewer)
            .map(|player| {
                player
                    .battlefield
                    .iter()
                    .filter(|card| {
                        combatant_keywords(card).is_some_and(|keywords| {
                            !card.tapped
                                && !keywords.contains(Keywords::DEFENDER)
                                && !keywords.contains(Keywords::CANT_ATTACK)
                                && !(card.entered_turn == view.turn && !keywords.contains(Keywords::HASTE))
                        })
                    })
                    .map(|card| card.id)
                    .collect()
            })
            .unwrap_or_default();
        if !attackers.is_empty()
            && let Some(target) = view.players.iter().find(|p| p.id != view.viewer)
        {
            return Some(Command::DeclareAttackers {
                attackers,
                target: target.id,
            });
        }
    }
    if let Some(cycle) = choose_cycle(view, legal) {
        return Some(cycle);
    }
    let available_lands = legal
        .iter()
        .filter(|action| matches!(action, Command::TapLand { .. }))
        .count();
    let mana = view
        .players
        .iter()
        .find(|p| p.id == view.viewer)
        .map_or(0, |p| p.mana.len());
    let should_tap = view.active == view.viewer
        && view.stack.is_empty()
        && view.hand.iter().any(|card| {
            matches!(card.definition.base(), CardDefinition::Creature { cost, .. }
            if usize::from(cost.total()) > mana && usize::from(cost.total()) <= mana + available_lands)
        });
    legal
        .iter()
        .find(|action| matches!(action, Command::PlayLand { .. }))
        .or_else(|| legal.iter().find(|action| matches!(action, Command::CastSpell { .. })))
        .or_else(|| {
            legal
                .iter()
                .find(|action| matches!(action, Command::CastConvoke { .. }))
        })
        .or_else(|| {
            legal
                .iter()
                .find(|action| matches!(action, Command::CastSpellWithCosts { .. }))
        })
        .or_else(|| {
            should_tap
                .then(|| legal.iter().find(|action| matches!(action, Command::TapLand { .. })))
                .flatten()
        })
        .or_else(|| {
            legal
                .iter()
                .find(|action| matches!(action, Command::ActivateLoyalty { .. }))
        })
        .or_else(|| legal.iter().find(|action| matches!(action, Command::PassPriority)))
        .cloned()
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Event {
    LandPlayed {
        player: PlayerId,
        object: ObjectId,
    },
    ManaAdded {
        player: PlayerId,
        color: ManaColor,
    },
    SpellCast {
        player: PlayerId,
        object: ObjectId,
    },
    PriorityPassed {
        player: PlayerId,
    },
    CreatureEntered {
        player: PlayerId,
        object: ObjectId,
    },
    ArtifactEntered {
        player: PlayerId,
        object: ObjectId,
    },
    EnchantmentEntered {
        player: PlayerId,
        object: ObjectId,
    },
    PlaneswalkerEntered {
        player: PlayerId,
        object: ObjectId,
    },
    LifeGained {
        player: PlayerId,
        amount: u16,
    },
    LifeLost {
        player: PlayerId,
        amount: u16,
    },
    CardsDrawn {
        player: PlayerId,
        count: u8,
    },
    TurnStarted {
        player: PlayerId,
        turn: u32,
    },
    AttackersDeclared {
        player: PlayerId,
        attackers: Vec<ObjectId>,
        target: PlayerId,
    },
    BlockersDeclared {
        player: PlayerId,
        blocks: Vec<(ObjectId, ObjectId)>,
    },
    Crewed {
        player: PlayerId,
        vehicle: ObjectId,
        crew: Vec<ObjectId>,
    },
    DamagedPlayer {
        player: PlayerId,
        amount: u16,
    },
    DamagedCreature {
        object: ObjectId,
        amount: u16,
    },
    CreatureDied {
        player: PlayerId,
        object: ObjectId,
    },
    PermanentDestroyed {
        player: PlayerId,
        object: ObjectId,
    },
    Exiled {
        player: PlayerId,
        object: ObjectId,
    },
    LandSearched {
        player: PlayerId,
        object: ObjectId,
    },
    CardSearched {
        player: PlayerId,
        object: ObjectId,
    },
    Milled {
        player: PlayerId,
        count: u8,
    },
    Scried {
        player: PlayerId,
        /// Number of cards looked at (already bounded by the library size).
        #[serde(default)]
        count: u8,
    },
    Surveilled {
        player: PlayerId,
        /// Number of cards looked at (already bounded by the library size).
        #[serde(default)]
        count: u8,
    },
    TokenCreated {
        player: PlayerId,
        object: ObjectId,
    },
    AuraEntered {
        player: PlayerId,
        object: ObjectId,
        host: ObjectId,
    },
    AuraDestroyed {
        player: PlayerId,
        object: ObjectId,
    },
    Pumped {
        object: ObjectId,
    },
    Tapped {
        object: ObjectId,
    },
    Untapped {
        object: ObjectId,
    },
    ReturnedToHand {
        player: PlayerId,
        object: ObjectId,
    },
    PutOnLibrary {
        player: PlayerId,
        object: ObjectId,
    },
    Attached {
        object: ObjectId,
        host: ObjectId,
    },
    SpellCountered {
        player: PlayerId,
        object: ObjectId,
    },
    Discarded {
        player: PlayerId,
        object: ObjectId,
    },
    Cycled {
        player: PlayerId,
        object: ObjectId,
    },
    KeywordGranted {
        object: ObjectId,
        keyword: Keywords,
    },
    CounterAdded {
        object: ObjectId,
        count: u8,
    },
    /// A planeswalker's loyalty changed; `loyalty` is the new value.
    LoyaltyChanged {
        object: ObjectId,
        loyalty: u8,
    },
    AllPassed,
    ControlChanged {
        player: PlayerId,
        object: ObjectId,
    },
}

fn trigger_target_kind(effect: &TriggeredEffect) -> Option<TargetKind> {
    match effect {
        TriggeredEffect::Spell(spell) => spell_target_kind(spell),
        TriggeredEffect::MaySpell(spell) => spell_target_kind(spell),
        TriggeredEffect::Discard {
            scope: DiscardScope::TargetPlayer,
            ..
        } => Some(TargetKind::Player),
        TriggeredEffect::Discard {
            scope: DiscardScope::TargetOpponent,
            ..
        } => Some(TargetKind::Opponent),
        TriggeredEffect::PumpAndGrant { target, .. } => Some(*target),
        TriggeredEffect::DrainTarget { .. } => Some(TargetKind::Opponent),
        TriggeredEffect::MayTapTarget => Some(TargetKind::Creature),
        TriggeredEffect::GainControl { target, .. } | TriggeredEffect::CopyCreatureToken { target } => Some(*target),
        TriggeredEffect::ExileTargetUntilLeaves { target } => Some(*target),
        _ => None,
    }
}

fn is_permanent_card(definition: &CardDefinition) -> bool {
    matches!(
        definition.base(),
        CardDefinition::Creature { .. }
            | CardDefinition::Artifact { .. }
            | CardDefinition::Vehicle { .. }
            | CardDefinition::Equipment { .. }
            | CardDefinition::Aura { .. }
            | CardDefinition::Enchantment { .. }
            | CardDefinition::Planeswalker { .. }
            | CardDefinition::Land { .. }
            | CardDefinition::BasicLand { .. }
    )
}

/// True when a permanent card may be cast at instant speed.
fn has_flash(definition: &CardDefinition) -> bool {
    match definition {
        CardDefinition::Creature { cost, .. }
        | CardDefinition::Artifact { cost, .. }
        | CardDefinition::Equipment { cost, .. }
        | CardDefinition::Aura { cost, .. }
        | CardDefinition::Enchantment { cost, .. } => cost.cast_keywords.contains(Keywords::FLASH),
        _ => false,
    }
}

fn is_land_card(definition: &CardDefinition) -> bool {
    matches!(
        definition,
        CardDefinition::Land { .. } | CardDefinition::BasicLand { .. }
    )
}

/// Whether a battlefield object is currently a creature. A Vehicle is one only while
/// crewed this turn.
fn is_creature_object(object: &CardObject) -> bool {
    matches!(object.definition, CardDefinition::Creature { .. })
        || (matches!(object.definition, CardDefinition::Vehicle { .. }) && object.crewed_until_eot())
}

/// Whether a permanent comes into play tapped (printed "enters the battlefield tapped").
fn enters_tapped(definition: &CardDefinition) -> bool {
    match definition.base() {
        CardDefinition::Creature { keywords, .. } | CardDefinition::Vehicle { keywords, .. } => {
            keywords.contains(Keywords::ENTERS_TAPPED)
        }
        _ => false,
    }
}

/// Whether a card definition is an artifact for targeting and cast triggers.
fn is_artifact_definition(definition: &CardDefinition) -> bool {
    matches!(
        definition,
        CardDefinition::Artifact { .. } | CardDefinition::Equipment { .. } | CardDefinition::Vehicle { .. }
    )
}

/// The keywords an object uses while it is a creature, or `None` when it is not one.
fn combatant_keywords(object: &CardObject) -> Option<Keywords> {
    match &object.definition {
        CardDefinition::Creature { keywords, .. } => Some(keywords.union(object.granted)),
        CardDefinition::Vehicle { keywords, .. } if object.crewed_until_eot() => Some(keywords.union(object.granted)),
        _ => None,
    }
}

/// Whether a creature must be declared as an attacker this combat: it has "attacks each
/// combat if able" and nothing (tapped, summoning sickness, defender, "can't attack") stops it.
fn must_attack(object: &CardObject, turn: u32) -> bool {
    let Some(keywords) = combatant_keywords(object) else {
        return false;
    };
    let sick = object.entered_turn == turn && !keywords.contains(Keywords::HASTE);
    keywords.contains(Keywords::ATTACKS_EACH_COMBAT_IF_ABLE)
        && !object.tapped
        && !sick
        && !keywords.contains(Keywords::DEFENDER)
        && !keywords.contains(Keywords::CANT_ATTACK)
}

/// The continuous bonus a permanent contributes to creatures its controller controls.
/// `per_count` adds its bonus once per permanent the amount counts; `condition` gates the
/// whole bonus.
struct StaticBonus {
    anthem: Option<(i16, i16)>,
    per_count: Option<(i16, i16, Amount)>,
    keywords: Keywords,
    include_self: bool,
    condition: Option<Condition>,
}

fn static_bonus(definition: &CardDefinition) -> Option<StaticBonus> {
    let (anthem, keywords, include_self) = match definition.base() {
        CardDefinition::Creature {
            static_anthem,
            static_keywords,
            static_include_self,
            ..
        }
        | CardDefinition::Enchantment {
            static_anthem,
            static_keywords,
            static_include_self,
            ..
        } => (*static_anthem, *static_keywords, *static_include_self),
        _ => return None,
    };
    let mut bonus = StaticBonus {
        anthem,
        per_count: None,
        keywords,
        include_self,
        condition: None,
    };
    for trigger in definition_triggers(definition) {
        let TriggeredEffect::StaticBonus {
            anthem,
            per_count,
            keywords,
            include_self,
            condition,
        } = &trigger.effect
        else {
            continue;
        };
        if anthem.is_some() {
            bonus.anthem = *anthem;
        }
        if per_count.is_some() {
            bonus.per_count = *per_count;
        }
        bonus.keywords = bonus.keywords.union(*keywords);
        bonus.include_self |= *include_self;
        if condition.is_some() {
            bonus.condition = *condition;
        }
    }
    Some(bonus)
}

/// The triggers a permanent on the battlefield can contribute.
fn definition_triggers(definition: &CardDefinition) -> &[TriggeredAbility] {
    match definition.base() {
        CardDefinition::Creature { triggers, .. }
        | CardDefinition::Artifact { triggers, .. }
        | CardDefinition::Vehicle { triggers, .. }
        | CardDefinition::Equipment { triggers, .. }
        | CardDefinition::Aura { triggers, .. }
        | CardDefinition::Enchantment { triggers, .. }
        | CardDefinition::Land { triggers, .. } => triggers,
        _ => &[],
    }
}

fn card_matches_target(object: &CardObject, kind: TargetKind) -> bool {
    let definition = object.definition.base();
    match kind {
        TargetKind::GraveyardCard => true,
        TargetKind::GraveyardPermanentCard => is_permanent_card(definition),
        TargetKind::GraveyardCreatureCard => matches!(definition, CardDefinition::Creature { .. }),
        TargetKind::GraveyardArtifactCard => is_artifact_definition(definition),
        TargetKind::GraveyardInstantOrSorceryCard => matches!(
            definition,
            CardDefinition::Spell { .. }
                | CardDefinition::SpellWithCosts { .. }
                | CardDefinition::ModalSpell { .. }
                | CardDefinition::CompoundSpell { .. }
        ),
        TargetKind::GraveyardEnchantmentCard => matches!(
            definition,
            CardDefinition::Aura { .. } | CardDefinition::Enchantment { .. }
        ),
        TargetKind::GraveyardCreatureOrEnchantmentCard => matches!(
            definition,
            CardDefinition::Creature { .. } | CardDefinition::Aura { .. } | CardDefinition::Enchantment { .. }
        ),
        _ => false,
    }
}

fn is_graveyard_target_kind(kind: TargetKind) -> bool {
    matches!(
        kind,
        TargetKind::GraveyardCard
            | TargetKind::GraveyardPermanentCard
            | TargetKind::GraveyardCreatureCard
            | TargetKind::GraveyardArtifactCard
            | TargetKind::GraveyardInstantOrSorceryCard
            | TargetKind::GraveyardEnchantmentCard
            | TargetKind::GraveyardCreatureOrEnchantmentCard
    )
}

fn spell_target_kind(effect: &SpellEffect) -> Option<TargetKind> {
    match effect {
        SpellEffect::Damage { target, .. }
        | SpellEffect::DamageX { target }
        | SpellEffect::Destroy { target }
        | SpellEffect::Exile { target }
        | SpellEffect::ExileThenReturn { target }
        | SpellEffect::ReturnExileToHand { target }
        | SpellEffect::Pump { target, .. }
        | SpellEffect::Bounce { target }
        | SpellEffect::PutOnLibraryTop { target }
        | SpellEffect::PutOnLibraryBottom { target }
        | SpellEffect::Tap { target }
        | SpellEffect::Untap { target }
        | SpellEffect::GrantKeyword { target, .. } => Some(*target),
        SpellEffect::DrawToTarget { .. } | SpellEffect::LifeToTarget { .. } => Some(TargetKind::Player),
        SpellEffect::ReturnGraveyardToHand { target }
        | SpellEffect::ReturnGraveyardToBattlefield { target }
        | SpellEffect::Counter { target } => Some(*target),
        SpellEffect::CounterUnlessPays { target, .. } => Some(*target),
        SpellEffect::Mill {
            scope: MillScope::TargetPlayer,
            ..
        } => Some(TargetKind::Player),
        SpellEffect::Mill {
            scope: MillScope::TargetOpponent,
            ..
        } => Some(TargetKind::Opponent),
        SpellEffect::ExileGraveyard {
            scope: MillScope::TargetPlayer,
        } => Some(TargetKind::Player),
        SpellEffect::ExileGraveyard {
            scope: MillScope::TargetOpponent,
        } => Some(TargetKind::Opponent),
        SpellEffect::AddCounter { target, .. } => Some(*target),
        SpellEffect::CantBlock { target } => Some(*target),
        SpellEffect::CantBeBlocked { target } => Some(*target),
        SpellEffect::GainControl { target, .. } | SpellEffect::CopyCreatureToken { target } => Some(*target),
        SpellEffect::DamageAmount { target, .. } | SpellEffect::PumpAmount { target, .. } => Some(*target),
        SpellEffect::Conditional { then, .. } => spell_target_kind(then),
        SpellEffect::MillAmount { scope, .. } => match scope {
            MillScope::TargetPlayer => Some(TargetKind::Player),
            MillScope::TargetOpponent => Some(TargetKind::Opponent),
            MillScope::Controller | MillScope::EachPlayer | MillScope::EachOpponent => None,
        },
        SpellEffect::Discard { scope, .. } => match scope {
            DiscardScope::TargetPlayer => Some(TargetKind::Player),
            DiscardScope::TargetOpponent => Some(TargetKind::Opponent),
            DiscardScope::Controller | DiscardScope::EachOpponent | DiscardScope::EachPlayer => None,
        },
        _ => None,
    }
}

/// Whether a card on the stack is a legal target for a spell-targeting restriction.
fn spell_definition_matches(definition: &CardDefinition, kind: TargetKind) -> bool {
    let definition = definition.base();
    let creature = matches!(definition, CardDefinition::Creature { .. });
    let artifact = is_artifact_definition(definition);
    match kind {
        TargetKind::Spell => true,
        TargetKind::NonartifactSpell => !artifact,
        TargetKind::ArtifactOrCreatureSpell => artifact || creature,
        TargetKind::NoncreatureSpell => !creature,
        TargetKind::InstantOrSorcerySpell => matches!(
            definition,
            CardDefinition::Spell { .. }
                | CardDefinition::SpellWithCosts { .. }
                | CardDefinition::ModalSpell { .. }
                | CardDefinition::CompoundSpell { .. }
        ),
        _ => false,
    }
}

/// The shared target of a spell that resolves several effects, when every targeting effect
/// wants the same kind of target.
fn spell_targets(effects: &[SpellEffect]) -> Option<TargetKind> {
    let mut kinds = effects.iter().filter_map(spell_target_kind);
    let first = kinds.next()?;
    kinds.all(|kind| kind == first).then_some(first)
}

/// Normalizes stored modal modes. Saves written before multi-effect modes hold one
/// effect per mode; modes written since hold a list per mode.
fn deserialize_modal_modes<'de, D>(deserializer: D) -> Result<Vec<Vec<SpellEffect>>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum StoredMode {
        Single(SpellEffect),
        Multi(Vec<SpellEffect>),
    }
    let stored = Vec::<StoredMode>::deserialize(deserializer)?;
    Ok(stored
        .into_iter()
        .map(|mode| match mode {
            StoredMode::Single(effect) => vec![effect],
            StoredMode::Multi(effects) => effects,
        })
        .collect())
}

/// The target an activated ability needs, if any of its effects targets.
fn activated_target_kind(ability: &ActivatedAbility) -> Option<TargetKind> {
    for effect in &ability.effects {
        match effect {
            ActivatedEffect::PumpTarget { .. } | ActivatedEffect::GrantTarget { .. } | ActivatedEffect::AttachSelf => {
                return Some(TargetKind::Creature);
            }
            ActivatedEffect::Spell(spell) => return spell_target_kind(spell),
            _ => {}
        }
    }
    None
}

fn library_matches(definition: &CardDefinition, filter: LibraryFilter) -> bool {
    let definition = definition.base();
    match filter {
        LibraryFilter::Any => true,
        LibraryFilter::Creature => matches!(definition, CardDefinition::Creature { .. }),
        LibraryFilter::Artifact => is_artifact_definition(definition),
        LibraryFilter::Enchantment => matches!(
            definition,
            CardDefinition::Aura { .. } | CardDefinition::Enchantment { .. }
        ),
        LibraryFilter::Permanent => is_permanent_card(definition),
        LibraryFilter::InstantOrSorcery => matches!(
            definition,
            CardDefinition::Spell { .. }
                | CardDefinition::SpellWithCosts { .. }
                | CardDefinition::ModalSpell { .. }
                | CardDefinition::CompoundSpell { .. }
        ),
    }
}

fn land_matches(definition: &CardDefinition, filter: LandFilter) -> bool {
    let CardDefinition::BasicLand { name, .. } = definition else {
        return false;
    };
    match filter {
        LandFilter::Any | LandFilter::Basic => true,
        LandFilter::Forest => name == "Forest",
        LandFilter::PlainsIslandSwampMountain => {
            matches!(name.as_str(), "Plains" | "Island" | "Swamp" | "Mountain")
        }
    }
}

/// Draws up to `count` cards; the caller detects an empty-library draw and ends the game.
fn draw_cards(player: &mut Player, count: usize) -> usize {
    let drawn = count.min(player.library.len());
    for _ in 0..drawn {
        if let Some(card) = player.library.pop() {
            player.hand.push(card);
        }
    }
    drawn
}

#[derive(Clone, Debug, Error, PartialEq, Eq)]
pub enum GameError {
    #[error("Invalid game state")]
    InvalidState,
    #[error("Player does not have priority")]
    NoPriority,
    #[error("Action is not legal")]
    IllegalAction,
    #[error("Card definition is not supported")]
    UnsupportedCard,
    #[error("Game revision is stale")]
    StaleRevision,
}

impl Game {
    /// Builds the fixed starter the experimental online mode begins from. It holds only
    /// definitions this core implements, so any other card arrives as `Unsupported` and is
    /// rejected instead of falling back to heuristics.
    pub fn experimental_starter(seed: u64) -> Self {
        fn make(next: &mut ObjectId, definition: CardDefinition) -> CardObject {
            let object = CardObject {
                id: *next,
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
            };
            *next += 1;
            object
        }

        fn deck(next: &mut ObjectId) -> (Vec<CardObject>, Vec<CardObject>) {
            let forest = || CardDefinition::BasicLand {
                oracle_id: "basic-forest".to_owned(),
                name: "Forest".to_owned(),
                mana: ManaColor::Green,
            };
            let bears = || CardDefinition::Creature {
                oracle_id: "grizzly-bears".to_owned(),
                cost: Cost::generic(1),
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
            let hand = vec![
                make(next, forest()),
                make(next, forest()),
                make(next, forest()),
                make(next, bears()),
                make(next, bears()),
            ];
            let mut library = Vec::with_capacity(15);
            for _ in 0..10 {
                library.push(make(next, forest()));
            }
            for _ in 0..5 {
                library.push(make(next, bears()));
            }
            (hand, library)
        }

        let mut next = 1;
        let (hand_one, library_one) = deck(&mut next);
        let (hand_two, library_two) = deck(&mut next);

        Self {
            schema_version: 4,
            revision: 0,
            seed,
            players: vec![
                Player {
                    id: 1,
                    life: 20,
                    hand: hand_one,
                    library: library_one,
                    battlefield: vec![],
                    graveyard: vec![],
                    exile: vec![],
                    mana: vec![],
                    land_played: false,
                    pending_discards: 0,
                },
                Player {
                    id: 2,
                    life: 20,
                    hand: hand_two,
                    library: library_two,
                    battlefield: vec![],
                    graveyard: vec![],
                    exile: vec![],
                    mana: vec![],
                    land_played: false,
                    pending_discards: 0,
                },
            ],
            active: 1,
            priority: 1,
            consecutive_passes: 0,
            stack: vec![],
            next_object_id: next,
            turn: 1,
            phase: Phase::Main,
            combat: Combat::default(),
            pending_choices: Vec::new(),
            finished: false,
            delayed: Vec::new(),
            combat_started: false,
        }
    }

    /// Builds a game from library ids: the first `hand_size` cards of each seat start in
    /// hand, the rest in the library. Any card the engine cannot execute rejects the
    /// whole deck, so a game never contains a partially understood card.
    pub fn from_library(seed: u64, seats: &[&[&str]], hand_size: usize) -> Result<Self, GameError> {
        if seats.is_empty() || seats.len() > usize::from(PlayerId::MAX) {
            return Err(GameError::InvalidState);
        }
        let mut next_object_id = 1;
        let mut players = Vec::with_capacity(seats.len());
        for (index, ids) in seats.iter().enumerate() {
            let mut hand = Vec::new();
            let mut library = Vec::new();
            for rules_id in *ids {
                let definition = cards::library::find(rules_id)
                    .and_then(|card| card.runtime())
                    .ok_or(GameError::UnsupportedCard)?;
                let object = CardObject {
                    id: next_object_id,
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
                };
                next_object_id += 1;
                if hand.len() < hand_size {
                    hand.push(object);
                } else {
                    library.push(object);
                }
            }
            players.push(Player {
                id: PlayerId::try_from(index + 1).map_err(|_| GameError::InvalidState)?,
                life: 20,
                hand,
                library,
                battlefield: vec![],
                graveyard: vec![],
                exile: vec![],
                mana: vec![],
                land_played: false,
                pending_discards: 0,
            });
        }
        let game = Self {
            schema_version: 4,
            revision: 0,
            seed,
            players,
            active: 1,
            priority: 1,
            consecutive_passes: 0,
            stack: vec![],
            next_object_id,
            turn: 1,
            phase: Phase::Main,
            combat: Combat::default(),
            pending_choices: Vec::new(),
            finished: false,
            delayed: Vec::new(),
            combat_started: false,
        };
        game.validate()?;
        Ok(game)
    }

    fn validate(&self) -> Result<(), GameError> {
        if self.players.is_empty()
            || self.schema_version != 4
            || !self.players.iter().any(|p| p.id == self.active)
            || !self.players.iter().any(|p| p.id == self.priority)
            || self
                .players
                .iter()
                .enumerate()
                .any(|(i, p)| self.players[..i].iter().any(|q| q.id == p.id))
            || self.consecutive_passes >= self.players.len()
        {
            return Err(GameError::InvalidState);
        }
        let mut ids = std::collections::HashSet::new();
        let objects = self
            .players
            .iter()
            .flat_map(|player| player.hand.iter().chain(&player.library).chain(&player.battlefield))
            .chain(self.stack.iter().filter_map(|entry| match entry {
                StackEntry::Spell(spell) => Some(&spell.card),
                StackEntry::Trigger(_) => None,
            }));
        for object in objects {
            if object.id >= self.next_object_id || !ids.insert(object.id) {
                return Err(GameError::InvalidState);
            }
        }
        if self.revision == u64::MAX
            || self.next_object_id == u64::MAX
            || self.stack.iter().any(|entry| {
                let (controller, invalid_source) = match entry {
                    StackEntry::Spell(spell) => (spell.controller, false),
                    StackEntry::Trigger(trigger) => (trigger.controller, trigger.source >= self.next_object_id),
                };
                invalid_source || !self.players.iter().any(|p| p.id == controller)
            })
        {
            return Err(GameError::InvalidState);
        }
        Ok(())
    }

    /// Creates a player-scoped projection; the caller must authenticate the viewer.
    pub fn view_for(&self, viewer: PlayerId) -> Result<GameView, GameError> {
        self.validate()?;
        let player = self
            .players
            .iter()
            .find(|p| p.id == viewer)
            .ok_or(GameError::InvalidState)?;
        let pending_card = self
            .pending_choices
            .first()
            .filter(|choice| choice.player == viewer)
            .filter(|choice| matches!(choice.kind, ChoiceKind::Scry | ChoiceKind::Surveil))
            .and_then(|choice| choice.cards.get(usize::from(choice.decided)))
            .and_then(|id| player.library.iter().find(|card| card.id == *id))
            .cloned();
        Ok(GameView {
            revision: self.revision,
            viewer,
            hand: player.hand.clone(),
            players: self
                .players
                .iter()
                .map(|p| PlayerView {
                    id: p.id,
                    life: p.life,
                    hand_count: p.hand.len(),
                    library_count: p.library.len(),
                    battlefield: p.battlefield.clone(),
                    graveyard: p.graveyard.clone(),
                    exile: p.exile.clone(),
                    mana: p.mana.clone(),
                    land_played: p.land_played,
                })
                .collect(),
            active: self.active,
            priority: self.priority,
            stack: self.stack.clone(),
            turn: self.turn,
            phase: self.phase,
            pending_card,
        })
    }

    /// Enumerates only the actions currently implemented by this experimental core.
    pub fn legal_actions(&self, player: PlayerId) -> Result<Vec<Command>, GameError> {
        self.validate()?;
        if self.finished {
            return Ok(Vec::new());
        }
        if player != self.priority {
            return Err(GameError::NoPriority);
        }
        if let Some(StackEntry::Trigger(trigger)) = self.stack.last()
            && let Some(kind) = trigger_target_kind(&trigger.effect)
            && trigger.target.is_none()
        {
            if trigger.controller != player {
                return Ok(Vec::new());
            }
            let source = self.source_info_for_permanent(trigger.source);
            let index = self.stack.len() - 1;
            return Ok(self
                .legal_targets_for(player, source, kind)
                .into_iter()
                .map(|target| Command::TargetTrigger { trigger: index, target })
                .collect());
        }
        if let Some(player_state) = self.players.iter().find(|state| state.id == player)
            && player_state.pending_discards > 0
        {
            return Ok(player_state
                .hand
                .iter()
                .map(|card| Command::Discard { card: card.id })
                .collect());
        }
        if let Some(choice) = self.pending_choices.first().filter(|choice| choice.player == player) {
            // A dig may take only a card that passes its filter; any other card goes to `rest`.
            let takeable = match choice.kind {
                ChoiceKind::Dig { filter, .. } => choice
                    .cards
                    .get(usize::from(choice.decided))
                    .and_then(|id| {
                        self.players
                            .iter()
                            .find(|seat| seat.id == player)?
                            .library
                            .iter()
                            .find(|object| object.id == *id)
                    })
                    .is_some_and(|object| dig_filter_matches(filter, object)),
                _ => true,
            };
            return Ok(if takeable {
                vec![
                    Command::AnswerChoice { accept: true },
                    Command::AnswerChoice { accept: false },
                ]
            } else {
                vec![Command::AnswerChoice { accept: false }]
            });
        }
        let p = self
            .players
            .iter()
            .find(|p| p.id == player)
            .ok_or(GameError::InvalidState)?;
        let mut actions = vec![Command::PassPriority];
        // Cycling is an activated ability that works from hand at instant speed.
        for card in &p.hand {
            if let Some((cost, _)) = card.definition.cycling()
                && cost.is_affordable(&p.mana)
            {
                actions.push(Command::Cycle { card: card.id });
            }
        }
        for object in &p.battlefield {
            match &object.definition {
                CardDefinition::BasicLand { .. } if !object.tapped => {
                    actions.push(Command::TapLand {
                        permanent: object.id,
                        mana: None,
                    });
                }
                CardDefinition::Land { colors, .. } if !object.tapped => {
                    for color in colors {
                        actions.push(Command::TapLand {
                            permanent: object.id,
                            mana: Some(*color),
                        });
                    }
                }
                _ => {}
            }
            let sick = is_creature_object(object) && object.entered_turn == self.turn;
            for (index, ability) in self.activated_abilities_for(object).iter().enumerate() {
                let Ok(ability_index) = u8::try_from(index) else {
                    continue;
                };
                if ability.tap && (object.tapped || sick) {
                    continue;
                }
                if ability
                    .mana
                    .as_ref()
                    .is_some_and(|cost| !cost.is_affordable_with_x_and_life(&p.mana, 0, p.life))
                {
                    continue;
                }
                let any_color = ability.effects.iter().any(|effect| {
                    matches!(
                        effect,
                        ActivatedEffect::AddMana {
                            kind: ManaKind::AnyColor,
                            ..
                        }
                    )
                });
                let discard_cards: Vec<Option<ObjectId>> = if ability.discard {
                    if p.hand.is_empty() {
                        continue;
                    }
                    p.hand.iter().map(|card| Some(card.id)).collect()
                } else {
                    vec![None]
                };
                let sacrifice_cards: Vec<Option<ObjectId>> = if ability.sacrifice_other {
                    let ids: Vec<ObjectId> = p
                        .battlefield
                        .iter()
                        .filter(|candidate| candidate.id != object.id && is_creature_object(candidate))
                        .map(|candidate| candidate.id)
                        .collect();
                    if ids.is_empty() {
                        continue;
                    }
                    ids.into_iter().map(Some).collect()
                } else {
                    vec![None]
                };
                let mut choices = Vec::new();
                if any_color {
                    for color in [
                        ManaColor::White,
                        ManaColor::Blue,
                        ManaColor::Black,
                        ManaColor::Red,
                        ManaColor::Green,
                    ] {
                        choices.push((Some(color), None));
                    }
                } else if let Some(kind) = activated_target_kind(ability) {
                    let source = SourceInfo::from_definition(&object.definition);
                    for target in self.legal_targets_for(player, source, kind) {
                        choices.push((None, Some(target)));
                    }
                } else {
                    choices.push((None, None));
                }
                for (mana, target) in choices {
                    for discard in &discard_cards {
                        for sacrifice in &sacrifice_cards {
                            actions.push(Command::Activate {
                                permanent: object.id,
                                ability: ability_index,
                                mana,
                                target,
                                discard: *discard,
                                sacrifice: *sacrifice,
                                x: None,
                            });
                        }
                    }
                }
            }
        }
        if player == self.active && self.phase == Phase::Main && self.stack.is_empty() {
            // A planeswalker may activate one loyalty ability per turn. `tapped` doubles as
            // the once-per-turn marker for planeswalkers and is cleared at turn start.
            for object in &p.battlefield {
                let CardDefinition::Planeswalker { abilities, .. } = &object.definition else {
                    continue;
                };
                if object.tapped {
                    continue;
                }
                let loyalty = i16::from(object.plus_one);
                for (index, ability) in abilities.iter().enumerate() {
                    let Ok(ability_index) = u8::try_from(index) else {
                        continue;
                    };
                    if loyalty + i16::from(ability.cost) < 0 {
                        continue;
                    }
                    match ability.target {
                        None => actions.push(Command::ActivateLoyalty {
                            object: object.id,
                            ability_index,
                            target: None,
                        }),
                        Some(kind) => {
                            for target in
                                self.legal_targets_for(player, SourceInfo::from_definition(&object.definition), kind)
                            {
                                actions.push(Command::ActivateLoyalty {
                                    object: object.id,
                                    ability_index,
                                    target: Some(target),
                                });
                            }
                        }
                    }
                }
            }
        }
        if self.stack.iter().any(|entry| matches!(entry, StackEntry::Spell(_))) {
            for card in &p.hand {
                if let CardDefinition::ModalSpell { cost, modes, .. } = &card.definition {
                    if cost.x != 0 || !cost.is_affordable_with_x_and_life(&p.mana, 0, p.life) {
                        continue;
                    }
                    for (index, mode) in modes.iter().enumerate() {
                        let counters = mode.iter().any(|effect| {
                            matches!(
                                effect,
                                SpellEffect::Counter { .. } | SpellEffect::CounterUnlessPays { .. }
                            )
                        });
                        let kind = match (counters, spell_targets(mode)) {
                            (true, Some(kind)) => kind,
                            _ => continue,
                        };
                        let Ok(mode_index) = u8::try_from(index) else {
                            continue;
                        };
                        let source = SourceInfo::from_definition(&card.definition);
                        for target in self.legal_targets_for(player, source, kind) {
                            actions.push(Command::CastModal {
                                card: card.id,
                                mode: mode_index,
                                target: Some(target),
                            });
                        }
                        continue;
                    }
                    continue;
                }
                let (cost, kind) = match &card.definition {
                    CardDefinition::Spell { cost, effect, .. } => {
                        let kind = match effect {
                            SpellEffect::Counter { .. } => TargetKind::Spell,
                            SpellEffect::CounterUnlessPays { target, .. } => *target,
                            _ => continue,
                        };
                        (*cost, kind)
                    }
                    CardDefinition::CompoundSpell { cost, effects, .. } => {
                        let counters = effects.iter().any(|effect| {
                            matches!(
                                effect,
                                SpellEffect::Counter { .. } | SpellEffect::CounterUnlessPays { .. }
                            )
                        });
                        match (counters, spell_targets(effects)) {
                            (true, Some(kind)) => (*cost, kind),
                            _ => continue,
                        }
                    }
                    _ => continue,
                };
                if cost.x != 0 || !cost.is_affordable_with_x_and_life(&p.mana, 0, p.life) {
                    continue;
                }
                let source = SourceInfo::from_definition(&card.definition);
                for target in self.legal_targets_for(player, source, kind) {
                    actions.push(Command::CastSpell {
                        card: card.id,
                        target: Some(target),
                        x: None,
                    });
                }
            }
        }
        // Flash permanents follow instant timing: any time their controller has priority,
        // on either turn and while the stack is non-empty. The sorcery-speed block below
        // already covers their own main phase with an empty stack, so skip it here.
        let instant_speed = self.phase != Phase::Main || !self.stack.is_empty() || player != self.active;
        if instant_speed {
            for card in &p.hand {
                if !has_flash(&card.definition) {
                    continue;
                }
                let cost = match &card.definition {
                    CardDefinition::Creature { cost, .. }
                    | CardDefinition::Artifact { cost, .. }
                    | CardDefinition::Equipment { cost, .. }
                    | CardDefinition::Enchantment { cost, .. }
                    | CardDefinition::Aura { cost, .. } => *cost,
                    _ => continue,
                };
                if !cost.is_affordable(&p.mana) {
                    continue;
                }
                match &card.definition {
                    CardDefinition::Aura {
                        target: aura_target, ..
                    } => {
                        let kind = match aura_target {
                            AuraTarget::Creature => TargetKind::Creature,
                            AuraTarget::Land => TargetKind::Land,
                        };
                        for target in
                            self.legal_targets_for(player, SourceInfo::from_definition(&card.definition), kind)
                        {
                            actions.push(Command::CastSpell {
                                card: card.id,
                                target: Some(target),
                                x: None,
                            });
                        }
                    }
                    _ => actions.push(Command::CastSpell {
                        card: card.id,
                        target: None,
                        x: None,
                    }),
                }
            }
        }
        if self.phase == Phase::Blockers && self.combat.target == Some(player) {
            actions.push(Command::DeclareBlockers { blocks: vec![] });
        }
        if self.stack.is_empty() {
            // Crew is a special action usable whenever the player has priority with an
            // empty stack, which is also how a defender crews a Vehicle to block.
            for vehicle in &p.battlefield {
                let CardDefinition::Vehicle { crew, .. } = &vehicle.definition else {
                    continue;
                };
                if vehicle.crewed_until_eot() {
                    continue;
                }
                let mut chosen = Vec::new();
                let mut total = 0_i32;
                for candidate in &p.battlefield {
                    if total >= i32::from(*crew) {
                        break;
                    }
                    if candidate.id == vehicle.id || candidate.tapped {
                        continue;
                    }
                    let Some((_, power, _, _, _)) = self.creature_stats(candidate.id) else {
                        continue;
                    };
                    chosen.push(candidate.id);
                    total += power.max(0);
                }
                if total >= i32::from(*crew) {
                    actions.push(Command::Crew {
                        vehicle: vehicle.id,
                        crew: chosen,
                    });
                }
            }
        }
        if player == self.active && self.stack.is_empty() && self.phase == Phase::Main {
            if let Some(target) = self.players.iter().find(|p| p.id != player) {
                // A creature with "attacks each combat if able" must be included, so the
                // convenient empty declaration is only legal when nothing must attack.
                let required: Vec<ObjectId> = p
                    .battlefield
                    .iter()
                    .filter(|card| must_attack(card, self.turn))
                    .map(|card| card.id)
                    .collect();
                actions.push(Command::DeclareAttackers {
                    attackers: required,
                    target: target.id,
                });
            }
            for card in &p.hand {
                let (Some((kicker, _)), Some(cost)) =
                    (card.definition.kicker(), permanent_cost(card.definition.base()))
                else {
                    continue;
                };
                if Cost::is_affordable_costs_with_x_and_life(&[cost, kicker], &p.mana, 0, p.life, 0) {
                    actions.push(Command::CastKicked { card: card.id });
                }
            }
            for card in &p.hand {
                actions.extend(self.convoke_actions(player, card, p));
                match card.definition.base() {
                    CardDefinition::BasicLand { .. } | CardDefinition::Land { .. } if !p.land_played => {
                        actions.push(Command::PlayLand { card: card.id })
                    }
                    CardDefinition::Creature { cost, .. }
                    | CardDefinition::Artifact { cost, .. }
                    | CardDefinition::Vehicle { cost, .. }
                    | CardDefinition::Equipment { cost, .. }
                    | CardDefinition::Enchantment { cost, .. }
                    | CardDefinition::Planeswalker { cost, .. } => {
                        if cost.x == 0 {
                            if cost.is_affordable_with_x_and_life(&p.mana, 0, p.life) {
                                actions.push(Command::CastSpell {
                                    card: card.id,
                                    target: None,
                                    x: None,
                                });
                            }
                        } else if cost.is_affordable_with_x_and_life(&p.mana, 0, p.life) {
                            let mut max_x = 0_u8;
                            while max_x < u8::MAX && cost.is_affordable_with_x_and_life(&p.mana, max_x + 1, p.life) {
                                max_x += 1;
                            }
                            for x in 0..=max_x {
                                actions.push(Command::CastSpell {
                                    card: card.id,
                                    target: None,
                                    x: Some(x),
                                });
                            }
                        }
                    }
                    CardDefinition::Aura {
                        cost,
                        target: aura_target,
                        ..
                    } if cost.x == 0 && cost.is_affordable_with_x_and_life(&p.mana, 0, p.life) => {
                        let kind = match aura_target {
                            AuraTarget::Creature => TargetKind::Creature,
                            AuraTarget::Land => TargetKind::Land,
                        };
                        let source = SourceInfo::from_definition(&card.definition);
                        for target in self.legal_targets_for(player, source, kind) {
                            actions.push(Command::CastSpell {
                                card: card.id,
                                target: Some(target),
                                x: None,
                            });
                        }
                    }
                    CardDefinition::ModalSpell { cost, modes, .. }
                        if cost.x == 0 && cost.is_affordable_with_x_and_life(&p.mana, 0, p.life) =>
                    {
                        for (index, mode) in modes.iter().enumerate() {
                            let Ok(mode_index) = u8::try_from(index) else {
                                continue;
                            };
                            match spell_targets(mode) {
                                None if mode.iter().any(|effect| spell_target_kind(effect).is_some()) => {
                                    continue;
                                }
                                None => actions.push(Command::CastModal {
                                    card: card.id,
                                    mode: mode_index,
                                    target: None,
                                }),
                                Some(kind) => {
                                    let source = SourceInfo::from_definition(&card.definition);
                                    for target in self.legal_targets_for(player, source, kind) {
                                        actions.push(Command::CastModal {
                                            card: card.id,
                                            mode: mode_index,
                                            target: Some(target),
                                        });
                                    }
                                }
                            }
                        }
                    }
                    CardDefinition::Spell { cost, effect, .. } => {
                        let kind = spell_target_kind(effect);
                        if cost.x == 0 {
                            if !cost.is_affordable_with_x_and_life(&p.mana, 0, p.life) {
                                continue;
                            }
                            match kind {
                                None => actions.push(Command::CastSpell {
                                    card: card.id,
                                    target: None,
                                    x: None,
                                }),
                                Some(kind) => {
                                    if card.definition.up_to_one_target() {
                                        actions.push(Command::CastSpell {
                                            card: card.id,
                                            target: None,
                                            x: None,
                                        });
                                    }
                                    for target in self.legal_targets_for(
                                        player,
                                        SourceInfo::from_definition(&card.definition),
                                        kind,
                                    ) {
                                        actions.push(Command::CastSpell {
                                            card: card.id,
                                            target: Some(target),
                                            x: None,
                                        });
                                    }
                                }
                            }
                            continue;
                        }
                        if !cost.is_affordable_with_x_and_life(&p.mana, 0, p.life) {
                            continue;
                        }
                        let mut max_x = 0_u8;
                        while max_x < u8::MAX && cost.is_affordable_with_x_and_life(&p.mana, max_x + 1, p.life) {
                            max_x += 1;
                        }
                        for x in 0..=max_x {
                            match kind {
                                None => actions.push(Command::CastSpell {
                                    card: card.id,
                                    target: None,
                                    x: Some(x),
                                }),
                                Some(kind) => {
                                    for target in self.legal_targets_for(
                                        player,
                                        SourceInfo::from_definition(&card.definition),
                                        kind,
                                    ) {
                                        actions.push(Command::CastSpell {
                                            card: card.id,
                                            target: Some(target),
                                            x: Some(x),
                                        });
                                    }
                                }
                            }
                        }
                    }
                    CardDefinition::CompoundSpell { cost, effects, .. }
                        if cost.x == 0 && cost.is_affordable_with_x_and_life(&p.mana, 0, p.life) =>
                    {
                        match spell_targets(effects) {
                            None => actions.push(Command::CastSpell {
                                card: card.id,
                                target: None,
                                x: None,
                            }),
                            Some(kind) => {
                                let source = SourceInfo::from_definition(&card.definition);
                                for target in self.legal_targets_for(player, source, kind) {
                                    actions.push(Command::CastSpell {
                                        card: card.id,
                                        target: Some(target),
                                        x: None,
                                    });
                                }
                            }
                        }
                    }
                    CardDefinition::SpellWithCosts { .. } => {
                        actions.extend(self.spell_with_costs_actions(player, card, p));
                    }
                    _ => {}
                }
            }
            for card in &p.graveyard {
                let Some(flashback) = card.definition.flashback() else {
                    continue;
                };
                if !flashback.is_affordable(&p.mana) {
                    continue;
                }
                let base = card.definition.base();
                let source = SourceInfo::from_definition(base);
                let kind = match base {
                    CardDefinition::Spell { effect, .. } => spell_target_kind(effect),
                    CardDefinition::CompoundSpell { effects, .. } => spell_targets(effects),
                    _ => continue,
                };
                match kind {
                    None => actions.push(Command::CastFlashback {
                        card: card.id,
                        target: None,
                    }),
                    Some(kind) => {
                        for target in self.legal_targets_for(player, source, kind) {
                            actions.push(Command::CastFlashback {
                                card: card.id,
                                target: Some(target),
                            });
                        }
                    }
                }
            }
            actions.push(Command::EndTurn);
        }
        Ok(actions)
    }

    /// Enumerates casts of a kicker/additional-cost spell, pairing each affordable
    /// kicker choice with every legal source for its additional cost and target.
    fn spell_with_costs_actions(&self, player: PlayerId, card: &CardObject, state: &Player) -> Vec<Command> {
        let CardDefinition::SpellWithCosts {
            cost,
            effect,
            kicker,
            additional,
            ..
        } = &card.definition
        else {
            return Vec::new();
        };
        let (mandatory_life, payments): (i32, Vec<AdditionalPayment>) = match additional {
            None => (0, vec![(None, None)]),
            Some(AdditionalCost::Discard) => {
                let cards = state
                    .hand
                    .iter()
                    .filter(|held| held.id != card.id)
                    .map(|held| (Some(held.id), None))
                    .collect();
                (0, cards)
            }
            Some(AdditionalCost::SacrificeCreature) => {
                let creatures = state
                    .battlefield
                    .iter()
                    .filter(|object| is_creature_object(object))
                    .map(|object| (None, Some(object.id)))
                    .collect();
                (0, creatures)
            }
            Some(AdditionalCost::SacrificeArtifact) => {
                let artifacts = state
                    .battlefield
                    .iter()
                    .filter(|object| is_artifact_definition(&object.definition))
                    .map(|object| (None, Some(object.id)))
                    .collect();
                (0, artifacts)
            }
            Some(AdditionalCost::SacrificeCreatureOrPlaneswalker) => {
                let choices = state
                    .battlefield
                    .iter()
                    .filter(|object| {
                        is_creature_object(object) || matches!(object.definition, CardDefinition::Planeswalker { .. })
                    })
                    .map(|object| (None, Some(object.id)))
                    .collect();
                (0, choices)
            }
            Some(AdditionalCost::PayLife(amount)) => (i32::from(*amount), vec![(None, None)]),
        };
        if payments.is_empty() {
            return Vec::new();
        }
        let mut actions = Vec::new();
        for kicked in [false, true] {
            let mut costs = vec![*cost];
            if kicked {
                let Some(kicker) = kicker else {
                    continue;
                };
                costs.push(*kicker);
            }
            let mut x_values = Vec::new();
            let mut x = 0;
            loop {
                if !Cost::is_affordable_costs_with_x_and_life(&costs, &state.mana, x, state.life, mandatory_life) {
                    break;
                }
                x_values.push(x);
                if cost.x == 0 || x == u8::MAX {
                    break;
                }
                x += 1;
            }
            let targets: Vec<Option<Target>> = match spell_target_kind(effect) {
                None => vec![None],
                Some(kind) => self
                    .legal_targets_for(player, SourceInfo::default(), kind)
                    .into_iter()
                    .map(Some)
                    .collect(),
            };
            for x in x_values {
                for (discard, sacrifice) in &payments {
                    for target in &targets {
                        actions.push(Command::CastSpellWithCosts {
                            card: card.id,
                            target: *target,
                            x: (cost.x != 0).then_some(x),
                            kicked,
                            discard: *discard,
                            sacrifice: *sacrifice,
                        });
                    }
                }
            }
        }
        actions
    }

    /// Enumerates convoke casts of a hand card. A convoke spell may be paid partly with
    /// untapped creatures; this offers one concrete tap set per legal target and X value.
    fn convoke_actions(&self, player: PlayerId, card: &CardObject, state: &Player) -> Vec<Command> {
        let base = card.definition.base();
        let Some(cost) = cast_cost_of(base) else {
            return Vec::new();
        };
        if !cost.convoke {
            return Vec::new();
        }
        let creatures: Vec<(ObjectId, u8)> = state
            .battlefield
            .iter()
            .filter(|object| !object.tapped && is_creature_object(object))
            .map(|object| (object.id, SourceInfo::from_definition(&object.definition).color_mask))
            .collect();
        if creatures.is_empty() {
            return Vec::new();
        }
        let masks: Vec<u8> = creatures.iter().map(|(_, mask)| *mask).collect();
        let source = SourceInfo::from_definition(base);
        let targets: Vec<Option<Target>> = match base {
            CardDefinition::Aura {
                target: aura_target, ..
            } => {
                let kind = match aura_target {
                    AuraTarget::Creature => TargetKind::Creature,
                    AuraTarget::Land => TargetKind::Land,
                };
                self.legal_targets_for(player, source, kind)
                    .into_iter()
                    .map(Some)
                    .collect()
            }
            CardDefinition::Spell { effect, .. } => match spell_target_kind(effect) {
                None => vec![None],
                Some(kind) => {
                    let mut options = Vec::new();
                    if card.definition.up_to_one_target() {
                        options.push(None);
                    }
                    options.extend(self.legal_targets_for(player, source, kind).into_iter().map(Some));
                    options
                }
            },
            CardDefinition::CompoundSpell { effects, .. } => match spell_targets(effects) {
                None => vec![None],
                Some(kind) => self
                    .legal_targets_for(player, source, kind)
                    .into_iter()
                    .map(Some)
                    .collect(),
            },
            _ => vec![None],
        };
        let mut actions = Vec::new();
        let mut x = 0;
        while let Some(plan) = plan_convoke(&cost, &state.mana, x, state.life, &masks, false) {
            if !plan.creatures.is_empty() {
                let tapped: Vec<ObjectId> = plan.creatures.iter().map(|index| creatures[*index].0).collect();
                for target in &targets {
                    actions.push(Command::CastConvoke {
                        card: card.id,
                        target: *target,
                        x: (cost.x != 0).then_some(x),
                        creatures: tapped.clone(),
                    });
                }
            }
            if cost.x == 0 || x == u8::MAX {
                break;
            }
            x += 1;
        }
        actions
    }

    /// The activated abilities a permanent can use: its own, followed by any granted by
    /// auras attached to it. Indexes in `Command::Activate` refer to this order.
    fn activated_abilities_for(&self, object: &CardObject) -> Vec<ActivatedAbility> {
        let mut abilities = match object.definition.base() {
            CardDefinition::Creature { activated, .. }
            | CardDefinition::Artifact { activated, .. }
            | CardDefinition::Vehicle { activated, .. }
            | CardDefinition::Equipment { activated, .. }
            | CardDefinition::Aura { activated, .. }
            | CardDefinition::Land { activated, .. } => activated.clone(),
            _ => Vec::new(),
        };
        for player in &self.players {
            for aura in &player.battlefield {
                if aura.attached_to == Some(object.id)
                    && let CardDefinition::Aura { grant: Some(grant), .. } = &aura.definition
                {
                    abilities.push(grant.clone());
                }
            }
        }
        abilities
    }

    fn legal_targets(&self, kind: TargetKind) -> Vec<Target> {
        let mut targets = Vec::new();
        if matches!(kind, TargetKind::Any | TargetKind::Player) {
            targets.extend(self.players.iter().map(|player| Target::Player(player.id)));
        }
        if matches!(kind, TargetKind::Any | TargetKind::Creature) {
            for player in &self.players {
                for object in &player.battlefield {
                    if self.creature_stats(object.id).is_some() {
                        targets.push(Target::Permanent(object.id));
                    }
                }
            }
        }
        // "Any target" also reaches planeswalkers; damage removes their loyalty.
        if matches!(kind, TargetKind::Any) {
            for player in &self.players {
                for object in &player.battlefield {
                    if matches!(object.definition, CardDefinition::Planeswalker { .. }) {
                        targets.push(Target::Permanent(object.id));
                    }
                }
            }
        }
        if matches!(kind, TargetKind::AttackingCreature | TargetKind::CreatureOrPlaneswalker) {
            for player in &self.players {
                for object in &player.battlefield {
                    let is_creature = self.creature_stats(object.id).is_some();
                    let eligible = match kind {
                        TargetKind::AttackingCreature => is_creature && self.combat.attackers.contains(&object.id),
                        _ => is_creature || matches!(object.definition.base(), CardDefinition::Planeswalker { .. }),
                    };
                    if eligible {
                        targets.push(Target::Permanent(object.id));
                    }
                }
            }
        }
        if matches!(
            kind,
            TargetKind::CreaturePowerAtLeast(_)
                | TargetKind::CreatureManaValueAtMost(_)
                | TargetKind::NonblackCreature
                | TargetKind::FlyingCreature
                | TargetKind::TappedCreature
        ) {
            for player in &self.players {
                for object in &player.battlefield {
                    let Some((_, power, _, keywords, _)) = self.creature_stats(object.id) else {
                        continue;
                    };
                    let eligible = match kind {
                        TargetKind::CreaturePowerAtLeast(minimum) => power >= i32::from(minimum),
                        TargetKind::NonblackCreature => {
                            definition_cost(&object.definition).is_some_and(|cost| cost.black == 0)
                        }
                        TargetKind::CreatureManaValueAtMost(maximum) => {
                            definition_mana_value(&object.definition).is_some_and(|value| value <= u16::from(maximum))
                        }
                        TargetKind::FlyingCreature => keywords.contains(Keywords::FLYING),
                        TargetKind::TappedCreature => object.tapped,
                        _ => false,
                    };
                    if eligible {
                        targets.push(Target::Permanent(object.id));
                    }
                }
            }
        }
        if matches!(
            kind,
            TargetKind::Permanent
                | TargetKind::NonlandPermanent
                | TargetKind::Artifact
                | TargetKind::Enchantment
                | TargetKind::Land
                | TargetKind::ArtifactOrEnchantment
                | TargetKind::ArtifactOrCreature
        ) {
            for player in &self.players {
                for object in &player.battlefield {
                    let eligible = match kind {
                        TargetKind::Permanent => true,
                        TargetKind::NonlandPermanent => !is_land_card(&object.definition),
                        TargetKind::Artifact => is_artifact_definition(&object.definition),
                        TargetKind::Enchantment => matches!(
                            object.definition,
                            CardDefinition::Aura { .. } | CardDefinition::Enchantment { .. }
                        ),
                        TargetKind::Land => matches!(
                            object.definition,
                            CardDefinition::BasicLand { .. } | CardDefinition::Land { .. }
                        ),
                        TargetKind::ArtifactOrCreature => {
                            is_artifact_definition(&object.definition) || self.creature_stats(object.id).is_some()
                        }
                        TargetKind::ArtifactOrEnchantment => {
                            is_artifact_definition(&object.definition)
                                || matches!(
                                    object.definition,
                                    CardDefinition::Aura { .. } | CardDefinition::Enchantment { .. }
                                )
                        }
                        _ => false,
                    };
                    if eligible {
                        targets.push(Target::Permanent(object.id));
                    }
                }
            }
        }
        targets
    }

    fn target_is_legal(&self, kind: TargetKind, target: Target) -> bool {
        match (kind, target) {
            (TargetKind::Any | TargetKind::Player, Target::Player(id)) => {
                self.players.iter().any(|player| player.id == id)
            }
            (TargetKind::Any, Target::Permanent(id)) => self.creature_stats(id).is_some() || self.is_planeswalker(id),
            (TargetKind::Creature, Target::Permanent(id)) => self.creature_stats(id).is_some(),
            (TargetKind::Permanent, Target::Permanent(id)) => self
                .players
                .iter()
                .any(|player| player.battlefield.iter().any(|object| object.id == id)),
            (TargetKind::NonlandPermanent, Target::Permanent(id)) => self.players.iter().any(|player| {
                player
                    .battlefield
                    .iter()
                    .any(|object| object.id == id && !is_land_card(&object.definition))
            }),
            (TargetKind::Artifact, Target::Permanent(id)) => self.players.iter().any(|player| {
                player
                    .battlefield
                    .iter()
                    .any(|object| object.id == id && is_artifact_definition(&object.definition))
            }),
            (TargetKind::Enchantment, Target::Permanent(id)) => self.players.iter().any(|player| {
                player.battlefield.iter().any(|object| {
                    object.id == id
                        && matches!(
                            object.definition,
                            CardDefinition::Aura { .. } | CardDefinition::Enchantment { .. }
                        )
                })
            }),
            (TargetKind::Land, Target::Permanent(id)) => self.players.iter().any(|player| {
                player.battlefield.iter().any(|object| {
                    object.id == id
                        && matches!(
                            object.definition,
                            CardDefinition::BasicLand { .. } | CardDefinition::Land { .. }
                        )
                })
            }),
            (TargetKind::ArtifactOrCreature, Target::Permanent(id)) => {
                self.creature_stats(id).is_some()
                    || self.players.iter().any(|player| {
                        player
                            .battlefield
                            .iter()
                            .any(|object| object.id == id && is_artifact_definition(&object.definition))
                    })
            }
            (TargetKind::ArtifactOrEnchantment, Target::Permanent(id)) => self.players.iter().any(|player| {
                player.battlefield.iter().any(|object| {
                    object.id == id
                        && (is_artifact_definition(&object.definition)
                            || matches!(
                                object.definition,
                                CardDefinition::Aura { .. } | CardDefinition::Enchantment { .. }
                            ))
                })
            }),
            (TargetKind::NonblackCreature, Target::Permanent(id)) => {
                self.creature_stats(id).is_some()
                    && self
                        .players
                        .iter()
                        .flat_map(|player| player.battlefield.iter())
                        .any(|object| {
                            object.id == id && definition_cost(&object.definition).is_some_and(|cost| cost.black == 0)
                        })
            }
            (TargetKind::PlayerOrPlaneswalker, Target::Player(id)) => self.players.iter().any(|player| player.id == id),
            (TargetKind::PlayerOrPlaneswalker, Target::Permanent(id)) => self
                .players
                .iter()
                .flat_map(|player| player.battlefield.iter())
                .any(|object| {
                    object.id == id && matches!(object.definition.base(), CardDefinition::Planeswalker { .. })
                }),
            (TargetKind::AttackingCreature, Target::Permanent(id)) => {
                self.creature_stats(id).is_some() && self.combat.attackers.contains(&id)
            }
            (TargetKind::CreatureOrPlaneswalker, Target::Permanent(id)) => {
                self.creature_stats(id).is_some()
                    || self
                        .players
                        .iter()
                        .flat_map(|player| player.battlefield.iter())
                        .any(|object| {
                            object.id == id && matches!(object.definition.base(), CardDefinition::Planeswalker { .. })
                        })
            }
            (TargetKind::CreatureManaValueAtMost(maximum), Target::Permanent(id)) => {
                self.creature_stats(id).is_some()
                    && self
                        .players
                        .iter()
                        .flat_map(|player| player.battlefield.iter())
                        .any(|object| {
                            object.id == id
                                && definition_mana_value(&object.definition)
                                    .is_some_and(|value| value <= u16::from(maximum))
                        })
            }
            (TargetKind::CreaturePowerAtLeast(minimum), Target::Permanent(id)) => self
                .creature_stats(id)
                .is_some_and(|(_, power, _, _, _)| power >= i32::from(minimum)),
            (TargetKind::FlyingCreature, Target::Permanent(id)) => self
                .creature_stats(id)
                .is_some_and(|(_, _, _, keywords, _)| keywords.contains(Keywords::FLYING)),
            (TargetKind::TappedCreature, Target::Permanent(id)) => {
                self.creature_stats(id).is_some()
                    && self
                        .players
                        .iter()
                        .any(|player| player.battlefield.iter().any(|object| object.id == id && object.tapped))
            }
            _ => false,
        }
    }

    /// Whether `caster` may choose `target` for a spell or ability of `kind` whose source
    /// has the given qualities.
    fn can_target(&self, caster: PlayerId, source: SourceInfo, kind: TargetKind, target: Target) -> bool {
        if matches!(kind, TargetKind::Opponent) {
            return matches!(target, Target::Player(id) if id != caster);
        }
        if let Target::ExileCard(id) = target {
            return matches!(kind, TargetKind::ExileCard)
                && self
                    .players
                    .iter()
                    .find(|player| player.id == caster)
                    .is_some_and(|player| player.exile.iter().any(|object| object.id == id));
        }
        if let Target::GraveyardCard(id) = target {
            return self
                .players
                .iter()
                .find(|player| player.id == caster)
                .is_some_and(|player| {
                    player
                        .graveyard
                        .iter()
                        .any(|object| object.id == id && card_matches_target(object, kind))
                });
        }
        if let Target::StackSpell(id) = target {
            return self.stack.iter().any(|entry| {
                matches!(entry, StackEntry::Spell(spell) if spell.card.id == id
                    && spell_definition_matches(spell.card.definition.base(), kind))
            });
        }
        let type_ok = match kind {
            TargetKind::CreatureYouControl | TargetKind::CreatureOpponentControls => match target {
                Target::Permanent(id) => self.creature_stats(id).is_some_and(|(index, _, _, _, _)| {
                    let controller = self.players[index].id;
                    if matches!(kind, TargetKind::CreatureYouControl) {
                        controller == caster
                    } else {
                        controller != caster
                    }
                }),
                _ => false,
            },
            TargetKind::NonlandPermanentOpponentControls => match target {
                Target::Permanent(id) => self
                    .players
                    .iter()
                    .enumerate()
                    .find_map(|(index, player)| {
                        player
                            .battlefield
                            .iter()
                            .find(|object| object.id == id)
                            .map(|object| (index, object))
                    })
                    .is_some_and(|(index, object)| {
                        self.players[index].id != caster
                            && is_permanent_card(&object.definition)
                            && !is_land_card(&object.definition)
                    }),
                _ => false,
            },
            _ => self.target_is_legal(kind, target),
        };
        if !type_ok {
            return false;
        }
        let Target::Permanent(id) = target else {
            return true;
        };
        if let Some((index, _, _, keywords, _)) = self.creature_stats(id) {
            let controller = self.players[index].id;
            if keywords.contains(Keywords::SHROUD) {
                return false;
            }
            if keywords.contains(Keywords::HEXPROOF) && controller != caster {
                return false;
            }
        }
        // Protection stops the color/type of the source, whoever controls it.
        !keywords_protect_from(self.permanent_keywords(id), source)
    }

    fn legal_targets_for(&self, caster: PlayerId, source: SourceInfo, kind: TargetKind) -> Vec<Target> {
        if matches!(
            kind,
            TargetKind::CreatureYouControl | TargetKind::CreatureOpponentControls
        ) {
            let mut targets = Vec::new();
            for player in &self.players {
                let controlled_by_caster = player.id == caster;
                let eligible = match kind {
                    TargetKind::CreatureYouControl => controlled_by_caster,
                    TargetKind::CreatureOpponentControls => !controlled_by_caster,
                    _ => false,
                };
                if !eligible {
                    continue;
                }
                for object in &player.battlefield {
                    if self.creature_stats(object.id).is_some()
                        && self.can_target(caster, source, kind, Target::Permanent(object.id))
                    {
                        targets.push(Target::Permanent(object.id));
                    }
                }
            }
            return targets;
        }
        if matches!(kind, TargetKind::Opponent) {
            return self
                .players
                .iter()
                .filter(|player| player.id != caster)
                .map(|player| Target::Player(player.id))
                .collect();
        }
        if matches!(kind, TargetKind::PlayerOrPlaneswalker) {
            let mut targets: Vec<Target> = self.players.iter().map(|player| Target::Player(player.id)).collect();
            for player in &self.players {
                for object in &player.battlefield {
                    if matches!(object.definition.base(), CardDefinition::Planeswalker { .. }) {
                        targets.push(Target::Permanent(object.id));
                    }
                }
            }
            return targets;
        }
        if matches!(
            kind,
            TargetKind::Spell
                | TargetKind::NonartifactSpell
                | TargetKind::ArtifactOrCreatureSpell
                | TargetKind::NoncreatureSpell
                | TargetKind::InstantOrSorcerySpell
        ) {
            return self
                .stack
                .iter()
                .filter_map(|entry| match entry {
                    StackEntry::Spell(spell) if spell_definition_matches(spell.card.definition.base(), kind) => {
                        Some(Target::StackSpell(spell.card.id))
                    }
                    _ => None,
                })
                .collect();
        }
        if is_graveyard_target_kind(kind) {
            let Some(player) = self.players.iter().find(|player| player.id == caster) else {
                return Vec::new();
            };
            return player
                .graveyard
                .iter()
                .filter(|object| card_matches_target(object, kind))
                .map(|object| Target::GraveyardCard(object.id))
                .collect();
        }
        if matches!(kind, TargetKind::NonlandPermanentOpponentControls) {
            let mut targets = Vec::new();
            for player in &self.players {
                if player.id == caster {
                    continue;
                }
                for object in &player.battlefield {
                    if is_permanent_card(&object.definition)
                        && !is_land_card(&object.definition)
                        && self.can_target(caster, source, kind, Target::Permanent(object.id))
                    {
                        targets.push(Target::Permanent(object.id));
                    }
                }
            }
            return targets;
        }
        if matches!(kind, TargetKind::ExileCard) {
            let Some(player) = self.players.iter().find(|player| player.id == caster) else {
                return Vec::new();
            };
            return player.exile.iter().map(|object| Target::ExileCard(object.id)).collect();
        }
        self.legal_targets(kind)
            .into_iter()
            .filter(|target| self.can_target(caster, source, kind, *target))
            .collect()
    }

    /// The keywords that matter for targeting and damage: a creature's effective keywords,
    /// or a non-creature permanent's printed/granted keywords.
    fn permanent_keywords(&self, id: ObjectId) -> Keywords {
        if let Some((_, _, _, keywords, _)) = self.creature_stats(id) {
            return keywords;
        }
        for player in &self.players {
            if let Some(object) = player.battlefield.iter().find(|object| object.id == id) {
                let base = match &object.definition {
                    CardDefinition::Equipment { keywords, .. } | CardDefinition::Aura { keywords, .. } => *keywords,
                    CardDefinition::Enchantment { static_keywords, .. } => *static_keywords,
                    _ => Keywords::default(),
                };
                return base.union(object.granted);
            }
        }
        Keywords::default()
    }

    /// The source qualities of a permanent currently on the battlefield.
    fn source_info_for_permanent(&self, id: ObjectId) -> SourceInfo {
        for player in &self.players {
            if let Some(object) = player.battlefield.iter().find(|object| object.id == id) {
                return SourceInfo::from_definition(&object.definition);
            }
        }
        SourceInfo::default()
    }

    fn controller_of(&self, id: ObjectId) -> Option<PlayerId> {
        self.players
            .iter()
            .find(|player| player.battlefield.iter().any(|object| object.id == id))
            .map(|player| player.id)
    }

    /// The generic mana an opponent must pay when this permanent's ward triggers.
    fn ward_amount(&self, id: ObjectId) -> u8 {
        for player in &self.players {
            if let Some(object) = player.battlefield.iter().find(|object| object.id == id) {
                let base = match &object.definition {
                    CardDefinition::Creature { keywords, .. }
                    | CardDefinition::Equipment { keywords, .. }
                    | CardDefinition::Aura { keywords, .. } => *keywords,
                    CardDefinition::Enchantment { static_keywords, .. } => *static_keywords,
                    _ => Keywords::default(),
                };
                return base.union(object.granted).ward();
            }
        }
        0
    }

    /// Whether the attacker's protection stops `blocker` from blocking it.
    fn protection_prevents_block(&self, attacker: ObjectId, blocker: ObjectId) -> bool {
        let Some((_, _, _, keywords, _)) = self.creature_stats(attacker) else {
            return false;
        };
        keywords_protect_from(keywords, self.source_info_for_permanent(blocker))
    }

    /// Puts a ward trigger above a just-cast spell that targeted an opponent's warded
    /// permanent. Paying the generic cost stops the triggered counter; otherwise the
    /// spell is countered when the trigger resolves.
    fn queue_ward_trigger(&mut self, caster: PlayerId, spell: ObjectId, target: Option<Target>) {
        let Some(Target::Permanent(permanent)) = target else {
            return;
        };
        let Some(controller) = self.controller_of(permanent) else {
            return;
        };
        if controller == caster {
            return;
        }
        let amount = self.ward_amount(permanent);
        if amount == 0 {
            return;
        }
        self.stack.push(StackEntry::Trigger(StackTrigger {
            controller,
            source: permanent,
            effect: TriggeredEffect::Spell(SpellEffect::CounterUnlessPays {
                amount,
                target: TargetKind::Spell,
            }),
            target: Some(Target::StackSpell(spell)),
        }));
    }

    fn apply_spell_effect(
        &mut self,
        controller: PlayerId,
        source: SourceInfo,
        target: Option<Target>,
        effect: SpellEffect,
        x: u8,
        events: &mut Vec<Event>,
    ) -> Result<(), GameError> {
        match effect {
            SpellEffect::Damage { amount, .. } => match target {
                Some(Target::Player(player)) => {
                    let index = self
                        .players
                        .iter()
                        .position(|seat| seat.id == player)
                        .ok_or(GameError::InvalidState)?;
                    self.players[index].life -= i32::from(amount);
                    events.push(Event::DamagedPlayer { player, amount });
                    self.queue_life_loss_watchers(player);
                }
                Some(Target::Permanent(permanent)) => {
                    if let Some(loyalty) = self.reduce_loyalty(permanent, amount) {
                        events.push(Event::LoyaltyChanged {
                            object: permanent,
                            loyalty,
                        });
                    } else if self.damage_creature(permanent, amount, false, source) {
                        events.push(Event::DamagedCreature {
                            object: permanent,
                            amount,
                        });
                    }
                }
                None | Some(Target::GraveyardCard(_)) | Some(Target::StackSpell(_)) | Some(Target::ExileCard(_)) => {
                    return Err(GameError::InvalidState);
                }
            },
            SpellEffect::DamageX { .. } if x == 0 => {}
            SpellEffect::DamageX { .. } => match target {
                Some(Target::Player(player)) => {
                    let index = self
                        .players
                        .iter()
                        .position(|seat| seat.id == player)
                        .ok_or(GameError::InvalidState)?;
                    self.players[index].life -= i32::from(x);
                    events.push(Event::DamagedPlayer {
                        player,
                        amount: u16::from(x),
                    });
                }
                Some(Target::Permanent(permanent)) => {
                    self.damage_creature(permanent, u16::from(x), false, source);
                    events.push(Event::DamagedCreature {
                        object: permanent,
                        amount: u16::from(x),
                    });
                }
                None | Some(Target::GraveyardCard(_)) | Some(Target::StackSpell(_)) | Some(Target::ExileCard(_)) => {
                    return Err(GameError::InvalidState);
                }
            },
            SpellEffect::Destroy { .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                self.destroy_permanent(permanent, events);
            }
            SpellEffect::Exile { target: kind } => {
                if is_graveyard_target_kind(kind) {
                    let Some(Target::GraveyardCard(card)) = target else {
                        return Err(GameError::InvalidState);
                    };
                    let Some(index) = self
                        .players
                        .iter()
                        .position(|player| player.graveyard.iter().any(|object| object.id == card))
                    else {
                        return Err(GameError::InvalidState);
                    };
                    let position = self.players[index]
                        .graveyard
                        .iter()
                        .position(|object| object.id == card)
                        .ok_or(GameError::InvalidState)?;
                    let mut object = self.players[index].graveyard.remove(position);
                    object.exiled_by = None;
                    let owner = self.players[index].id;
                    self.players[index].exile.push(object);
                    events.push(Event::Exiled {
                        player: owner,
                        object: card,
                    });
                } else {
                    let Some(Target::Permanent(permanent)) = target else {
                        return Err(GameError::InvalidState);
                    };
                    let Some(index) = self
                        .players
                        .iter()
                        .position(|player| player.battlefield.iter().any(|object| object.id == permanent))
                    else {
                        return Err(GameError::InvalidState);
                    };
                    let position = self.players[index]
                        .battlefield
                        .iter()
                        .position(|object| object.id == permanent)
                        .ok_or(GameError::InvalidState)?;
                    let mut object = self.players[index].battlefield.remove(position);
                    object.exiled_by = None;
                    let controller = self.players[index].id;
                    self.players[index].exile.push(object);
                    events.push(Event::Exiled {
                        player: controller,
                        object: permanent,
                    });
                    self.return_cards_exiled_by(permanent, events);
                }
            }
            SpellEffect::ExileThenReturn { .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                let Some((index, position)) = self.players.iter().enumerate().find_map(|(index, player)| {
                    player
                        .battlefield
                        .iter()
                        .position(|object| object.id == permanent)
                        .map(|position| (index, position))
                }) else {
                    return Err(GameError::InvalidState);
                };
                let mut object = self.players[index].battlefield.remove(position);
                object.exiled_by = None;
                let owner = self.players[index].id;
                events.push(Event::Exiled {
                    player: owner,
                    object: permanent,
                });
                self.return_cards_exiled_by(permanent, events);
                self.enter_battlefield(owner, object, events)?;
            }
            SpellEffect::ReturnExileToHand { .. } => {
                let Some(Target::ExileCard(card)) = target else {
                    return Err(GameError::InvalidState);
                };
                let index = self
                    .players
                    .iter()
                    .position(|player| player.id == controller)
                    .ok_or(GameError::InvalidState)?;
                let Some(position) = self.players[index].exile.iter().position(|object| object.id == card) else {
                    return Err(GameError::InvalidState);
                };
                let mut object = self.players[index].exile.remove(position);
                object.exiled_by = None;
                object.attached_to = None;
                self.players[index].hand.push(object);
                events.push(Event::ReturnedToHand {
                    player: controller,
                    object: card,
                });
            }
            SpellEffect::ExileGraveyard { scope } => {
                let affected: Vec<usize> = match scope {
                    MillScope::Controller => vec![
                        self.players
                            .iter()
                            .position(|player| player.id == controller)
                            .ok_or(GameError::InvalidState)?,
                    ],
                    MillScope::TargetPlayer | MillScope::TargetOpponent => {
                        let Some(Target::Player(id)) = target else {
                            return Err(GameError::InvalidState);
                        };
                        vec![
                            self.players
                                .iter()
                                .position(|player| player.id == id)
                                .ok_or(GameError::InvalidState)?,
                        ]
                    }
                    MillScope::EachPlayer => (0..self.players.len()).collect(),
                    MillScope::EachOpponent => (0..self.players.len())
                        .filter(|index| self.players[*index].id != controller)
                        .collect(),
                };
                for index in affected {
                    let owner = self.players[index].id;
                    for mut object in std::mem::take(&mut self.players[index].graveyard) {
                        object.exiled_by = None;
                        let id = object.id;
                        self.players[index].exile.push(object);
                        events.push(Event::Exiled {
                            player: owner,
                            object: id,
                        });
                    }
                }
            }
            SpellEffect::Draw { cards } => {
                self.draw_for(controller, cards, events);
            }
            SpellEffect::DrawX => {
                self.draw_for(controller, x, events);
            }
            SpellEffect::GainLife { amount } => {
                self.gain_life(controller, amount, events);
            }
            SpellEffect::SearchLand {
                count,
                tapped,
                filter,
                destination,
            } => {
                let index = self
                    .players
                    .iter()
                    .position(|seat| seat.id == controller)
                    .ok_or(GameError::InvalidState)?;
                for _ in 0..count {
                    let position = self.players[index]
                        .library
                        .iter()
                        .position(|card| land_matches(&card.definition, filter));
                    let Some(position) = position else {
                        break;
                    };
                    let mut land = self.players[index].library.remove(position);
                    let landed = match destination {
                        LandDestination::Battlefield => {
                            land.id = self.next_object_id;
                            self.next_object_id += 1;
                            land.tapped = tapped;
                            land.entered_turn = self.turn;
                            let id = land.id;
                            self.players[index].battlefield.push(land);
                            self.queue_triggers(controller, TriggerEvent::Landfall);
                            id
                        }
                        LandDestination::Hand => {
                            let id = land.id;
                            self.players[index].hand.push(land);
                            id
                        }
                        LandDestination::Split => {
                            if events.iter().any(|event| matches!(event, Event::LandSearched { .. })) {
                                let id = land.id;
                                self.players[index].hand.push(land);
                                id
                            } else {
                                land.id = self.next_object_id;
                                self.next_object_id += 1;
                                land.tapped = true;
                                land.entered_turn = self.turn;
                                let id = land.id;
                                self.players[index].battlefield.push(land);
                                self.queue_triggers(controller, TriggerEvent::Landfall);
                                id
                            }
                        }
                    };
                    events.push(Event::LandSearched {
                        player: controller,
                        object: landed,
                    });
                }
            }
            SpellEffect::Mill { count, scope } => {
                let affected: Vec<usize> = match scope {
                    MillScope::Controller => vec![
                        self.players
                            .iter()
                            .position(|player| player.id == controller)
                            .ok_or(GameError::InvalidState)?,
                    ],
                    MillScope::TargetPlayer | MillScope::TargetOpponent => {
                        let Some(Target::Player(id)) = target else {
                            return Err(GameError::InvalidState);
                        };
                        vec![
                            self.players
                                .iter()
                                .position(|player| player.id == id)
                                .ok_or(GameError::InvalidState)?,
                        ]
                    }
                    MillScope::EachPlayer => (0..self.players.len()).collect(),
                    MillScope::EachOpponent => (0..self.players.len())
                        .filter(|index| self.players[*index].id != controller)
                        .collect(),
                };
                for index in affected {
                    let mut milled = 0_u8;
                    for _ in 0..count {
                        let Some(card) = self.players[index].library.pop() else {
                            break;
                        };
                        self.players[index].graveyard.push(card);
                        milled += 1;
                    }
                    events.push(Event::Milled {
                        player: self.players[index].id,
                        count: milled,
                    });
                }
            }
            SpellEffect::SearchLibrary { count, filter } => {
                let index = self
                    .players
                    .iter()
                    .position(|player| player.id == controller)
                    .ok_or(GameError::InvalidState)?;
                for _ in 0..count {
                    let Some(position) = self.players[index]
                        .library
                        .iter()
                        .position(|card| library_matches(&card.definition, filter))
                    else {
                        break;
                    };
                    let card = self.players[index].library.remove(position);
                    let id = card.id;
                    self.players[index].hand.push(card);
                    events.push(Event::CardSearched {
                        player: controller,
                        object: id,
                    });
                }
            }
            SpellEffect::CreateToken(spec) => {
                let created = self.create_tokens(controller, spec)?;
                events.extend(created);
            }
            SpellEffect::CreateTreasure { count, tapped } => {
                let created = self.create_treasures(controller, count, tapped)?;
                events.extend(created);
            }
            SpellEffect::CreateArtifactToken { kind, count } => {
                let created = self.create_artifact_tokens(controller, kind, count)?;
                events.extend(created);
            }
            SpellEffect::Counter { .. } => {
                let Some(Target::StackSpell(id)) = target else {
                    return Err(GameError::InvalidState);
                };
                self.counter_spell(id, events);
            }
            SpellEffect::CounterUnlessPays { amount, .. } => {
                let Some(Target::StackSpell(id)) = target else {
                    return Err(GameError::InvalidState);
                };
                let Some(controller) = self.stack.iter().find_map(|entry| match entry {
                    StackEntry::Spell(spell) if spell.card.id == id => Some(spell.controller),
                    _ => None,
                }) else {
                    return Ok(());
                };
                self.pending_choices.push(PendingChoice {
                    player: controller,
                    kind: ChoiceKind::PayCounter { amount, spell: id },
                    cards: Vec::new(),
                    decided: 0,
                    kept: 0,
                });
            }
            SpellEffect::Discard { count, scope } => {
                let affected: Vec<usize> = match scope {
                    DiscardScope::Controller => vec![
                        self.players
                            .iter()
                            .position(|player| player.id == controller)
                            .ok_or(GameError::InvalidState)?,
                    ],
                    DiscardScope::EachOpponent => (0..self.players.len())
                        .filter(|index| self.players[*index].id != controller)
                        .collect(),
                    DiscardScope::EachPlayer => (0..self.players.len()).collect(),
                    DiscardScope::TargetPlayer | DiscardScope::TargetOpponent => {
                        let Some(Target::Player(id)) = target else {
                            return Err(GameError::InvalidState);
                        };
                        vec![
                            self.players
                                .iter()
                                .position(|player| player.id == id)
                                .ok_or(GameError::InvalidState)?,
                        ]
                    }
                };
                for index in affected {
                    self.players[index].pending_discards += u32::from(count);
                }
            }
            SpellEffect::AddCounter { count, .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                for player in self.players.iter_mut() {
                    if let Some(object) = player.battlefield.iter_mut().find(|object| object.id == permanent) {
                        object.plus_one = object.plus_one.saturating_add(count);
                        break;
                    }
                }
                events.push(Event::CounterAdded {
                    object: permanent,
                    count,
                });
            }
            SpellEffect::CantBlock { .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                self.grant_keyword(permanent, Keywords::CANT_BLOCK)?;
                events.push(Event::KeywordGranted {
                    object: permanent,
                    keyword: Keywords::CANT_BLOCK,
                });
            }
            SpellEffect::CantBeBlocked { .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                self.grant_keyword(permanent, Keywords::CANT_BE_BLOCKED)?;
                events.push(Event::KeywordGranted {
                    object: permanent,
                    keyword: Keywords::CANT_BE_BLOCKED,
                });
            }
            SpellEffect::DrawThenDiscard { draw, discard } => {
                let index = self
                    .players
                    .iter()
                    .position(|player| player.id == controller)
                    .ok_or(GameError::InvalidState)?;
                self.draw_for(controller, draw, events);
                self.players[index].pending_discards += u32::from(discard);
            }
            SpellEffect::ReturnGraveyardToHand { .. } => {
                let Some(Target::GraveyardCard(card)) = target else {
                    return Err(GameError::InvalidState);
                };
                let index = self
                    .players
                    .iter()
                    .position(|player| player.id == controller)
                    .ok_or(GameError::InvalidState)?;
                let position = self.players[index]
                    .graveyard
                    .iter()
                    .position(|object| object.id == card)
                    .ok_or(GameError::InvalidState)?;
                let object = self.players[index].graveyard.remove(position);
                self.players[index].hand.push(object);
                events.push(Event::ReturnedToHand {
                    player: controller,
                    object: card,
                });
            }
            SpellEffect::ReturnGraveyardToBattlefield { .. } => {
                let Some(Target::GraveyardCard(card)) = target else {
                    return Err(GameError::InvalidState);
                };
                self.return_graveyard_card_to_battlefield(controller, card, events)?;
            }
            SpellEffect::DamageAllCreatures { amount } => {
                let ids: Vec<ObjectId> = self
                    .players
                    .iter()
                    .flat_map(|player| player.battlefield.iter())
                    .filter(|object| is_creature_object(object))
                    .map(|object| object.id)
                    .collect();
                for id in ids {
                    self.damage_creature(id, amount, false, source);
                }
            }
            SpellEffect::DamageEachOpponent { amount } => {
                let affected: Vec<PlayerId> = self
                    .players
                    .iter()
                    .filter(|player| player.id != controller)
                    .map(|player| player.id)
                    .collect();
                for player in self.players.iter_mut() {
                    if player.id != controller {
                        player.life -= i32::from(amount);
                        events.push(Event::DamagedPlayer {
                            player: player.id,
                            amount,
                        });
                    }
                }
                for player in affected {
                    self.queue_life_loss_watchers(player);
                }
            }
            SpellEffect::PumpAll {
                power,
                toughness,
                controller_only,
            } => {
                for player in self.players.iter_mut() {
                    if controller_only && player.id != controller {
                        continue;
                    }
                    for object in player.battlefield.iter_mut() {
                        if is_creature_object(object) {
                            object.pump_power += power;
                            object.pump_toughness += toughness;
                        }
                    }
                }
            }
            SpellEffect::Bounce { .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                for index in 0..self.players.len() {
                    if let Some(position) = self.players[index]
                        .battlefield
                        .iter()
                        .position(|object| object.id == permanent)
                    {
                        let mut object = self.players[index].battlefield.remove(position);
                        object.exiled_by = None;
                        let object_id = object.id;
                        self.players[index].hand.push(object);
                        events.push(Event::ReturnedToHand {
                            player: self.players[index].id,
                            object: object_id,
                        });
                        self.return_cards_exiled_by(object_id, events);
                        break;
                    }
                }
            }
            SpellEffect::PutOnLibraryTop { .. } => self.put_on_library(controller, target, true, events)?,
            SpellEffect::PutOnLibraryBottom { .. } => self.put_on_library(controller, target, false, events)?,
            SpellEffect::Tap { .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                for player in self.players.iter_mut() {
                    if let Some(object) = player.battlefield.iter_mut().find(|object| object.id == permanent) {
                        object.tapped = true;
                        break;
                    }
                }
                events.push(Event::Tapped { object: permanent });
            }
            SpellEffect::Untap { .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                for player in self.players.iter_mut() {
                    if let Some(object) = player.battlefield.iter_mut().find(|object| object.id == permanent) {
                        object.tapped = false;
                        break;
                    }
                }
                events.push(Event::Untapped { object: permanent });
            }
            SpellEffect::GrantKeyword { keyword, .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                self.grant_keyword(permanent, keyword)?;
                events.push(Event::KeywordGranted {
                    object: permanent,
                    keyword,
                });
            }
            SpellEffect::DrawToTarget { cards } => {
                let Some(Target::Player(player)) = target else {
                    return Err(GameError::InvalidState);
                };
                self.draw_for(player, cards, events);
            }
            SpellEffect::Scry { count } => {
                self.begin_scry_or_surveil(controller, count, ChoiceKind::Scry, events);
            }
            SpellEffect::Dig { count, filter } => self.begin_dig(controller, count, filter, DigRest::Bottom),
            SpellEffect::DigToGraveyard { count, filter } => {
                self.begin_dig(controller, count, filter, DigRest::Graveyard)
            }
            SpellEffect::Surveil { count } => {
                self.begin_scry_or_surveil(controller, count, ChoiceKind::Surveil, events);
            }
            SpellEffect::LifeToTarget { amount, gain } => {
                let Some(Target::Player(player)) = target else {
                    return Err(GameError::InvalidState);
                };
                let index = self
                    .players
                    .iter()
                    .position(|seat| seat.id == player)
                    .ok_or(GameError::InvalidState)?;
                if gain {
                    self.gain_life(player, amount, events);
                } else {
                    self.players[index].life -= i32::from(amount);
                    events.push(Event::LifeLost { player, amount });
                    self.queue_life_loss_watchers(player);
                }
            }
            SpellEffect::Pump { power, toughness, .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                for player in self.players.iter_mut() {
                    if let Some(object) = player.battlefield.iter_mut().find(|object| object.id == permanent) {
                        object.pump_power += power;
                        object.pump_toughness += toughness;
                        break;
                    }
                }
            }
            SpellEffect::GainControl { duration, .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                self.gain_control(controller, permanent, duration, events)?;
            }
            SpellEffect::CopyCreatureToken { .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                self.copy_creature_token(controller, permanent, events)?;
            }
            SpellEffect::DamageAmount { amount, .. } => {
                let amount = amount.resolve_with_x(self, controller, source.object_id, target, x);
                match target {
                    Some(Target::Player(player)) => {
                        let index = self
                            .players
                            .iter()
                            .position(|seat| seat.id == player)
                            .ok_or(GameError::InvalidState)?;
                        self.players[index].life -= i32::from(amount);
                        events.push(Event::DamagedPlayer { player, amount });
                    }
                    Some(Target::Permanent(permanent)) => {
                        self.damage_creature(permanent, amount, false, source);
                        events.push(Event::DamagedCreature {
                            object: permanent,
                            amount,
                        });
                    }
                    None
                    | Some(Target::GraveyardCard(_))
                    | Some(Target::StackSpell(_))
                    | Some(Target::ExileCard(_)) => {
                        return Err(GameError::InvalidState);
                    }
                }
            }
            SpellEffect::DrawAmount { amount } => {
                let count = amount.resolve_with_x(self, controller, source.object_id, target, x);
                self.draw_for(controller, u8::try_from(count).unwrap_or(u8::MAX), events);
            }
            SpellEffect::GainLifeAmount { amount } => {
                let amount = amount.resolve_with_x(self, controller, source.object_id, target, x);
                self.gain_life(controller, amount, events);
            }
            SpellEffect::PumpAmount { power, toughness, .. } => {
                let Some(Target::Permanent(permanent)) = target else {
                    return Err(GameError::InvalidState);
                };
                let power = amount_as_i16(power.resolve_with_x(self, controller, source.object_id, target, x));
                let toughness = amount_as_i16(toughness.resolve_with_x(self, controller, source.object_id, target, x));
                for player in self.players.iter_mut() {
                    if let Some(object) = player.battlefield.iter_mut().find(|object| object.id == permanent) {
                        object.pump_power = object.pump_power.saturating_add(power);
                        object.pump_toughness = object.pump_toughness.saturating_add(toughness);
                        break;
                    }
                }
            }
            SpellEffect::DrainAmount { amount } => {
                let amount = amount.resolve_with_x(self, controller, source.object_id, target, x);
                for player in self.players.iter_mut() {
                    if player.id != controller {
                        player.life -= i32::from(amount);
                        events.push(Event::LifeLost {
                            player: player.id,
                            amount,
                        });
                    }
                }
                self.gain_life(controller, amount, events);
            }
            SpellEffect::MillAmount { count, scope } => {
                let count = u8::try_from(count.resolve_with_x(self, controller, source.object_id, target, x))
                    .unwrap_or(u8::MAX);
                let affected: Vec<usize> = match scope {
                    MillScope::Controller => vec![
                        self.players
                            .iter()
                            .position(|player| player.id == controller)
                            .ok_or(GameError::InvalidState)?,
                    ],
                    MillScope::TargetPlayer | MillScope::TargetOpponent => {
                        let Some(Target::Player(id)) = target else {
                            return Err(GameError::InvalidState);
                        };
                        vec![
                            self.players
                                .iter()
                                .position(|player| player.id == id)
                                .ok_or(GameError::InvalidState)?,
                        ]
                    }
                    MillScope::EachPlayer => (0..self.players.len()).collect(),
                    MillScope::EachOpponent => (0..self.players.len())
                        .filter(|index| self.players[*index].id != controller)
                        .collect(),
                };
                for index in affected {
                    let mut milled = 0_u8;
                    for _ in 0..count {
                        let Some(card) = self.players[index].library.pop() else {
                            break;
                        };
                        self.players[index].graveyard.push(card);
                        milled += 1;
                    }
                    events.push(Event::Milled {
                        player: self.players[index].id,
                        count: milled,
                    });
                }
            }
            SpellEffect::Conditional { condition, then } => {
                if condition.evaluate(self, controller, source.object_id) {
                    self.apply_spell_effect(controller, source, target, *then, x, events)?;
                }
            }
        }
        self.check_deaths(events);
        Ok(())
    }

    fn player_life(&self, id: PlayerId) -> i32 {
        self.players
            .iter()
            .find(|player| player.id == id)
            .map_or(0, |player| player.life)
    }

    fn player_graveyard_len(&self, id: PlayerId) -> usize {
        self.players
            .iter()
            .find(|player| player.id == id)
            .map_or(0, |player| player.graveyard.len())
    }

    fn battlefield_object(&self, id: ObjectId) -> Option<&CardObject> {
        self.players
            .iter()
            .flat_map(|player| player.battlefield.iter())
            .find(|object| object.id == id)
    }

    /// A creature's printed power plus marked pumping and counters. Static anthems are not
    /// included, so an amount that scales with power cannot recurse through `creature_stats`.
    /// A dynamic characteristic is resolved with no source, so it never recurses through
    /// [`Amount::SourcePower`].
    fn raw_power(&self, id: ObjectId) -> Option<i32> {
        for player in &self.players {
            for object in &player.battlefield {
                if object.id != id {
                    continue;
                }
                let CardDefinition::Creature {
                    power, dynamic_power, ..
                } = &object.definition
                else {
                    return None;
                };
                let base = match dynamic_power {
                    Some(amount) => i32::from(amount.resolve(self, player.id, None, None)),
                    None => *power,
                };
                return Some(base + i32::from(object.pump_power) + i32::from(object.plus_one));
            }
        }
        None
    }

    fn is_planeswalker(&self, id: ObjectId) -> bool {
        self.players.iter().any(|player| {
            player
                .battlefield
                .iter()
                .any(|object| object.id == id && matches!(object.definition, CardDefinition::Planeswalker { .. }))
        })
    }

    /// Subtracts damage from a planeswalker's loyalty. Returns `None` when the target is
    /// not a planeswalker, letting the caller fall back to creature damage.
    fn reduce_loyalty(&mut self, id: ObjectId, amount: u16) -> Option<u8> {
        let damage = u8::try_from(amount).unwrap_or(u8::MAX);
        for player in self.players.iter_mut() {
            if let Some(object) = player.battlefield.iter_mut().find(|object| object.id == id) {
                if !matches!(object.definition, CardDefinition::Planeswalker { .. }) {
                    return None;
                }
                object.plus_one = object.plus_one.saturating_sub(damage);
                return Some(object.plus_one);
            }
        }
        None
    }

    fn count_controlled(&self, controller: PlayerId, filter: Filter, exclude: Option<ObjectId>) -> u16 {
        let count = self
            .players
            .iter()
            .filter(|player| player.id == controller)
            .flat_map(|player| player.battlefield.iter())
            .filter(|object| Some(object.id) != exclude && filter.matches(&object.definition, object.tapped))
            .count();
        count_as_amount(count)
    }

    fn count_opponent_controlled(&self, controller: PlayerId, filter: Filter) -> u16 {
        let count = self
            .players
            .iter()
            .filter(|player| player.id != controller)
            .flat_map(|player| player.battlefield.iter())
            .filter(|object| filter.matches(&object.definition, object.tapped))
            .count();
        count_as_amount(count)
    }

    /// State-based action: a planeswalker with no loyalty left goes to the graveyard.
    fn check_planeswalker_loyalty(&mut self, events: &mut Vec<Event>) {
        for index in 0..self.players.len() {
            let controller = self.players[index].id;
            let mut alive = Vec::new();
            for object in std::mem::take(&mut self.players[index].battlefield) {
                let dies = matches!(object.definition, CardDefinition::Planeswalker { .. }) && object.plus_one == 0;
                if dies {
                    events.push(Event::PermanentDestroyed {
                        player: controller,
                        object: object.id,
                    });
                    self.players[index].graveyard.push(object);
                } else {
                    alive.push(object);
                }
            }
            self.players[index].battlefield = alive;
        }
    }

    /// A creature's controller, effective power and toughness, keywords, and marked damage.
    /// A crewed Vehicle is a creature until end of turn, so it uses the same path.
    fn creature_stats(&self, id: ObjectId) -> Option<(usize, i32, i32, Keywords, u16)> {
        for (index, player) in self.players.iter().enumerate() {
            let Some(object) = player.battlefield.iter().find(|card| card.id == id) else {
                continue;
            };
            let (base_power, base_toughness, base_keywords, dynamic_power, dynamic_toughness) = match &object.definition
            {
                CardDefinition::Creature {
                    power,
                    toughness,
                    keywords,
                    dynamic_power,
                    dynamic_toughness,
                    ..
                } => (*power, *toughness, *keywords, *dynamic_power, *dynamic_toughness),
                CardDefinition::Vehicle {
                    power,
                    toughness,
                    keywords,
                    ..
                } if object.crewed_until_eot() => (*power, *toughness, *keywords, None, None),
                _ => continue,
            };
            let base_power = match dynamic_power {
                Some(amount) => i32::from(amount.resolve(self, player.id, Some(id), None)),
                None => base_power,
            };
            let base_toughness = match dynamic_toughness {
                Some(amount) => i32::from(amount.resolve(self, player.id, Some(id), None)),
                None => base_toughness,
            };
            {
                let mut bonus_power = 0;
                let mut bonus_toughness = 0;
                let mut effective_keywords = base_keywords.union(object.granted);
                for source in player.battlefield.iter() {
                    let Some(bonus) = static_bonus(&source.definition) else {
                        continue;
                    };
                    if let Some(condition) = bonus.condition
                        && !condition.evaluate(self, player.id, Some(source.id))
                    {
                        continue;
                    }
                    if !bonus.include_self && source.id == id {
                        continue;
                    }
                    if let Some((p, t)) = bonus.anthem {
                        bonus_power += i32::from(p);
                        bonus_toughness += i32::from(t);
                    }
                    if let Some((p, t, amount)) = bonus.per_count {
                        let count = i32::from(amount.resolve_with_x(
                            self,
                            player.id,
                            Some(source.id),
                            Some(Target::Permanent(id)),
                            0,
                        ));
                        bonus_power = bonus_power.saturating_add(i32::from(p).saturating_mul(count));
                        bonus_toughness = bonus_toughness.saturating_add(i32::from(t).saturating_mul(count));
                    }
                    effective_keywords = effective_keywords.union(bonus.keywords);
                }
                for aura_owner in self.players.iter() {
                    for source in aura_owner.battlefield.iter() {
                        if source.attached_to != Some(id) {
                            continue;
                        }
                        if let CardDefinition::Aura {
                            pump_power,
                            pump_toughness,
                            keywords: aura_keywords,
                            ..
                        } = &source.definition
                        {
                            bonus_power += i32::from(*pump_power);
                            bonus_toughness += i32::from(*pump_toughness);
                            effective_keywords = effective_keywords.union(*aura_keywords);
                        }
                        if let CardDefinition::Equipment {
                            pump_power,
                            pump_toughness,
                            keywords: equipment_keywords,
                            ..
                        } = &source.definition
                        {
                            bonus_power += i32::from(*pump_power);
                            bonus_toughness += i32::from(*pump_toughness);
                            effective_keywords = effective_keywords.union(*equipment_keywords);
                        }
                    }
                }
                return Some((
                    index,
                    base_power + i32::from(object.pump_power) + i32::from(object.plus_one) + bonus_power,
                    base_toughness + i32::from(object.pump_toughness) + i32::from(object.plus_one) + bonus_toughness,
                    effective_keywords,
                    object.damage,
                ));
            }
        }
        None
    }

    fn pump_permanent(&mut self, id: ObjectId, power: i16, toughness: i16) -> Result<(), GameError> {
        for player in self.players.iter_mut() {
            if let Some(object) = player.battlefield.iter_mut().find(|object| object.id == id) {
                object.pump_power += power;
                object.pump_toughness += toughness;
                return Ok(());
            }
        }
        Err(GameError::IllegalAction)
    }

    fn grant_keyword(&mut self, id: ObjectId, keyword: Keywords) -> Result<(), GameError> {
        for player in self.players.iter_mut() {
            if let Some(object) = player.battlefield.iter_mut().find(|object| object.id == id) {
                object.granted = object.granted.union(keyword);
                return Ok(());
            }
        }
        Err(GameError::IllegalAction)
    }

    /// Applies the effects of an activated or loyalty ability. `chosen_mana` is the color
    /// chosen for an "add one mana of any color" effect.
    fn resolve_activated_effects(
        &mut self,
        player: PlayerId,
        source: ObjectId,
        target: Option<Target>,
        chosen_mana: Option<ManaColor>,
        effects: &[ActivatedEffect],
        events: &mut Vec<Event>,
    ) -> Result<(), GameError> {
        let index = self
            .players
            .iter()
            .position(|seat| seat.id == player)
            .ok_or(GameError::InvalidState)?;
        for effect in effects {
            match effect {
                ActivatedEffect::AddMana { amount, kind } => {
                    let color = match kind {
                        ManaKind::Fixed(color) => *color,
                        ManaKind::AnyColor => match chosen_mana {
                            Some(color) if color != ManaColor::Colorless => color,
                            _ => return Err(GameError::IllegalAction),
                        },
                    };
                    for _ in 0..*amount {
                        self.players[index].mana.push(color);
                    }
                    events.push(Event::ManaAdded { player, color });
                }
                ActivatedEffect::LoseLife { amount } => {
                    self.players[index].life -= i32::from(*amount);
                    events.push(Event::LifeLost {
                        player,
                        amount: *amount,
                    });
                }
                ActivatedEffect::GainLife { amount } => {
                    self.gain_life(player, *amount, events);
                }
                ActivatedEffect::GainLifeAndDraw { life, cards } => {
                    self.gain_life(player, *life, events);
                    self.draw_for(player, *cards, events);
                }
                ActivatedEffect::Drain { loss, gain } => {
                    for seat in self.players.iter_mut() {
                        if seat.id != player {
                            seat.life -= i32::from(*loss);
                            events.push(Event::LifeLost {
                                player: seat.id,
                                amount: *loss,
                            });
                        }
                    }
                    self.gain_life(player, *gain, events);
                }
                ActivatedEffect::Draw { cards } => {
                    self.draw_for(player, *cards, events);
                }
                ActivatedEffect::CreateToken(spec) => {
                    let created = self.create_tokens(player, *spec)?;
                    events.extend(created);
                }
                ActivatedEffect::CreateTreasure { count, tapped } => {
                    let created = self.create_treasures(player, *count, *tapped)?;
                    events.extend(created);
                }
                ActivatedEffect::CreateArtifactToken { kind, count } => {
                    let created = self.create_artifact_tokens(player, *kind, *count)?;
                    events.extend(created);
                }
                ActivatedEffect::PumpSelf { power, toughness } => {
                    self.pump_permanent(source, *power, *toughness)?;
                    events.push(Event::Pumped { object: source });
                }
                ActivatedEffect::PumpTarget { power, toughness } => {
                    let Some(Target::Permanent(object)) = target else {
                        return Err(GameError::IllegalAction);
                    };
                    self.pump_permanent(object, *power, *toughness)?;
                    events.push(Event::Pumped { object });
                }
                ActivatedEffect::GrantSelf { keyword } => {
                    self.grant_keyword(source, *keyword)?;
                    events.push(Event::KeywordGranted {
                        object: source,
                        keyword: *keyword,
                    });
                }
                ActivatedEffect::GrantTarget { keyword } => {
                    let Some(Target::Permanent(object)) = target else {
                        return Err(GameError::IllegalAction);
                    };
                    self.grant_keyword(object, *keyword)?;
                    events.push(Event::KeywordGranted {
                        object,
                        keyword: *keyword,
                    });
                }
                ActivatedEffect::AddCounterSelf { count } => {
                    for seat in self.players.iter_mut() {
                        if let Some(object) = seat.battlefield.iter_mut().find(|object| object.id == source) {
                            object.plus_one = object.plus_one.saturating_add(*count);
                            break;
                        }
                    }
                    events.push(Event::CounterAdded {
                        object: source,
                        count: *count,
                    });
                }
                ActivatedEffect::UntapSelf => {
                    for seat in self.players.iter_mut() {
                        if let Some(object) = seat.battlefield.iter_mut().find(|object| object.id == source) {
                            object.tapped = false;
                            break;
                        }
                    }
                    events.push(Event::Untapped { object: source });
                }
                ActivatedEffect::AttachSelf => {
                    let Some(Target::Permanent(host)) = target else {
                        return Err(GameError::IllegalAction);
                    };
                    if !self.players[index]
                        .battlefield
                        .iter()
                        .any(|object| object.id == host && matches!(object.definition, CardDefinition::Creature { .. }))
                    {
                        return Err(GameError::IllegalAction);
                    }
                    for seat in self.players.iter_mut() {
                        if let Some(object) = seat.battlefield.iter_mut().find(|object| object.id == source) {
                            object.attached_to = Some(host);
                            break;
                        }
                    }
                    events.push(Event::Attached { object: source, host });
                }
                ActivatedEffect::Spell(spell) => {
                    self.apply_spell_effect(
                        player,
                        SourceInfo::default().with_object(source),
                        target,
                        (*spell).clone(),
                        0,
                        events,
                    )?;
                }
            }
        }
        Ok(())
    }

    /// Gives priority to the controller of a trigger that still needs a target, removing
    /// triggers that have no legal target (they are simply not put on the stack).
    #[allow(clippy::while_let_loop)]
    fn settle_trigger_priority(&mut self) {
        loop {
            let Some(StackEntry::Trigger(trigger)) = self.stack.last() else {
                break;
            };
            let Some(kind) = trigger_target_kind(&trigger.effect) else {
                break;
            };
            if trigger.target.is_some() {
                break;
            }
            let controller = trigger.controller;
            let source = self.source_info_for_permanent(trigger.source);
            if self.legal_targets_for(controller, source, kind).is_empty() {
                self.stack.pop();
                continue;
            }
            self.priority = controller;
            self.consecutive_passes = 0;
            return;
        }
        for player in self.players.iter_mut() {
            if player.pending_discards > 0 && player.hand.is_empty() {
                player.pending_discards = 0;
            }
        }
        if let Some(player) = self.players.iter().find(|player| player.pending_discards > 0) {
            self.priority = player.id;
            self.consecutive_passes = 0;
            return;
        }
        if let Some(choice) = self.pending_choices.first() {
            self.priority = choice.player;
            self.consecutive_passes = 0;
        }
    }

    /// Starts a dig of up to `count` top cards. Each card is decided in turn: a card that passes
    /// the filter may go to hand, and the rest go to `rest`.
    fn begin_dig(&mut self, player: PlayerId, count: u8, filter: DigFilter, rest: DigRest) {
        let Some(index) = self.players.iter().position(|state| state.id == player) else {
            return;
        };
        let looked = usize::from(count).min(self.players[index].library.len());
        let cards: Vec<ObjectId> = self.players[index]
            .library
            .iter()
            .rev()
            .take(looked)
            .map(|object| object.id)
            .collect();
        if !cards.is_empty() {
            self.pending_choices.push(PendingChoice {
                player,
                kind: ChoiceKind::Dig { filter, rest },
                cards,
                decided: 0,
                kept: 0,
            });
        }
    }

    /// Starts a scry or surveil of up to `count` top cards. The cards stay in the library;
    /// the first pending choice freezes their order, and each answer resolves one card.
    fn begin_scry_or_surveil(&mut self, player: PlayerId, count: u8, kind: ChoiceKind, events: &mut Vec<Event>) {
        let Some(index) = self.players.iter().position(|state| state.id == player) else {
            return;
        };
        let looked = usize::from(count).min(self.players[index].library.len());
        let cards: Vec<ObjectId> = self.players[index]
            .library
            .iter()
            .rev()
            .take(looked)
            .map(|object| object.id)
            .collect();
        if !cards.is_empty() {
            self.pending_choices.push(PendingChoice {
                player,
                kind: kind.clone(),
                cards,
                decided: 0,
                kept: 0,
            });
        }
        let looked = u8::try_from(looked).unwrap_or(u8::MAX);
        events.push(match kind {
            ChoiceKind::Surveil => Event::Surveilled { player, count: looked },
            _ => Event::Scried { player, count: looked },
        });
    }

    /// Resolves the current card of a scry/surveil choice and, while cards remain, queues
    /// the next choice so the player decides them one at a time in order.
    fn resolve_topdeck_choice(
        &mut self,
        player: PlayerId,
        choice: &PendingChoice,
        keep: bool,
    ) -> Result<(), GameError> {
        let index = self
            .players
            .iter()
            .position(|state| state.id == player)
            .ok_or(GameError::InvalidState)?;
        let card = *choice
            .cards
            .get(usize::from(choice.decided))
            .ok_or(GameError::InvalidState)?;
        // A card drawn by a later effect of the same spell has left the library; its decision is moot.
        let position = self.players[index].library.iter().position(|object| object.id == card);
        let mut kept = keep;
        if let Some(position) = position {
            let object = self.players[index].library.remove(position);
            match (&choice.kind, keep) {
                (ChoiceKind::Surveil, false) => self.players[index].graveyard.push(object),
                (ChoiceKind::Dig { .. }, true) => self.players[index].hand.push(object),
                (
                    ChoiceKind::Dig {
                        rest: DigRest::Graveyard,
                        ..
                    },
                    false,
                ) => self.players[index].graveyard.push(object),
                (_, true) => {
                    let at = self.players[index]
                        .library
                        .len()
                        .checked_sub(usize::from(choice.kept))
                        .ok_or(GameError::InvalidState)?;
                    self.players[index].library.insert(at, object);
                }
                (_, false) => self.players[index].library.insert(0, object),
            }
        } else {
            kept = false;
        }
        let decided = choice.decided.saturating_add(1);
        if usize::from(decided) < choice.cards.len() {
            self.pending_choices.push(PendingChoice {
                player,
                kind: choice.kind.clone(),
                cards: choice.cards.clone(),
                decided,
                kept: choice.kept.saturating_add(u8::from(kept)),
            });
        }
        Ok(())
    }

    /// Gains life and queues the player's "whenever you gain life" triggers.
    fn gain_life(&mut self, player: PlayerId, amount: u16, events: &mut Vec<Event>) {
        if let Some(index) = self.players.iter().position(|state| state.id == player) {
            self.players[index].life += i32::from(amount);
        }
        events.push(Event::LifeGained { player, amount });
        self.queue_life_gain_watchers(player);
    }

    /// Queues one watcher pass per life-change event: the gaining player's own "you gain"
    /// triggers, plus each opponent's "an opponent gains" triggers.
    fn queue_life_gain_watchers(&mut self, player: PlayerId) {
        self.queue_triggers(player, TriggerEvent::YouGainLife);
        let opponents: Vec<PlayerId> = self
            .players
            .iter()
            .map(|seat| seat.id)
            .filter(|id| *id != player)
            .collect();
        for opponent in opponents {
            self.queue_triggers(opponent, TriggerEvent::OpponentGainsLife);
        }
    }

    /// Queues one watcher pass per life-change event: the losing player's own "you lose"
    /// triggers, plus each opponent's "an opponent loses" triggers.
    fn queue_life_loss_watchers(&mut self, player: PlayerId) {
        self.queue_triggers(player, TriggerEvent::YouLoseLife);
        let opponents: Vec<PlayerId> = self
            .players
            .iter()
            .map(|seat| seat.id)
            .filter(|id| *id != player)
            .collect();
        for opponent in opponents {
            self.queue_triggers(opponent, TriggerEvent::OpponentLosesLife);
        }
    }

    /// Puts a triggered ability on the stack, unless its intervening-if condition is false
    /// right now. The condition is checked again at resolution by the conditional effect.
    fn push_trigger(&mut self, controller: PlayerId, source: ObjectId, ability: &TriggeredAbility) {
        if let Some(condition) = ability.effect.top_level_condition()
            && !condition.evaluate(self, controller, Some(source))
        {
            return;
        }
        self.stack.push(StackEntry::Trigger(StackTrigger::from_ability(
            controller, source, ability,
        )));
    }

    /// Queues triggers on the other creatures the controller has for a creature event.
    fn queue_watchers(&mut self, controller: PlayerId, subject: ObjectId, event: TriggerEvent) {
        let Some(index) = self.players.iter().position(|player| player.id == controller) else {
            return;
        };
        let mut found = Vec::new();
        for object in &self.players[index].battlefield {
            if object.id == subject {
                continue;
            }
            for trigger in definition_triggers(&object.definition)
                .iter()
                .filter(|trigger| trigger.when == event)
            {
                found.push((object.id, trigger.clone()));
            }
        }
        for (source, trigger) in found {
            self.push_trigger(controller, source, &trigger);
        }
    }

    fn queue_triggers(&mut self, controller: PlayerId, event: TriggerEvent) {
        let Some(index) = self.players.iter().position(|player| player.id == controller) else {
            return;
        };
        let mut found = Vec::new();
        for object in &self.players[index].battlefield {
            for trigger in definition_triggers(&object.definition)
                .iter()
                .filter(|trigger| trigger.when == event)
            {
                found.push((object.id, trigger.clone()));
            }
        }
        for (source, trigger) in found {
            self.push_trigger(controller, source, &trigger);
        }
    }

    /// Queues triggers from every player's permanents, including the subject itself.
    fn queue_global_watchers(&mut self, _subject: ObjectId, event: TriggerEvent) {
        let mut found = Vec::new();
        for player in &self.players {
            for object in &player.battlefield {
                for trigger in definition_triggers(&object.definition)
                    .iter()
                    .filter(|trigger| trigger.when == event)
                {
                    found.push((player.id, object.id, trigger.clone()));
                }
            }
        }
        for (controller, source, trigger) in found {
            self.push_trigger(controller, source, &trigger);
        }
    }

    /// Queues triggers from every player's permanents, excluding the event's subject.
    fn queue_global_watchers_other(&mut self, subject: ObjectId, event: TriggerEvent) {
        let mut found = Vec::new();
        for player in &self.players {
            for object in &player.battlefield {
                if object.id == subject {
                    continue;
                }
                for trigger in definition_triggers(&object.definition)
                    .iter()
                    .filter(|trigger| trigger.when == event)
                {
                    found.push((player.id, object.id, trigger.clone()));
                }
            }
        }
        for (controller, source, trigger) in found {
            self.push_trigger(controller, source, &trigger);
        }
    }

    /// Opens the beginning of the end step. End-step triggers are put on the stack and
    /// delayed effects are resolved; priority returns while anything is pending, and the
    /// next turn begins at once when nothing is.
    fn start_end_step(&mut self, events: &mut Vec<Event>) -> Result<(), GameError> {
        let active = self.active;
        self.queue_triggers(active, TriggerEvent::EndStep);
        self.queue_global_watchers(0, TriggerEvent::EachEndStep);
        let delayed = std::mem::take(&mut self.delayed);
        for effect in delayed {
            self.resolve_delayed_effect(effect, events);
        }
        if self.stack.is_empty() {
            self.begin_next_turn(events)
        } else {
            self.phase = Phase::EndStep;
            self.priority = active;
            self.consecutive_passes = 0;
            Ok(())
        }
    }

    fn resolve_delayed_effect(&mut self, effect: DelayedEffect, events: &mut Vec<Event>) {
        let object_id = match effect {
            DelayedEffect::ReturnToHandAtEndStep { object } | DelayedEffect::SacrificeAtEndStep { object } => object,
        };
        for index in 0..self.players.len() {
            let Some(position) = self.players[index]
                .battlefield
                .iter()
                .position(|object| object.id == object_id)
            else {
                continue;
            };
            let object = self.players[index].battlefield.remove(position);
            let controller = self.players[index].id;
            match effect {
                DelayedEffect::ReturnToHandAtEndStep { .. } => {
                    self.players[index].hand.push(object);
                    events.push(Event::ReturnedToHand {
                        player: controller,
                        object: object_id,
                    });
                }
                DelayedEffect::SacrificeAtEndStep { .. } => {
                    self.send_permanent_to_graveyard(controller, object, events);
                }
            }
            break;
        }
    }

    /// Ends the current turn and begins the next one exactly as the engine did before
    /// trigger windows existed: refresh the board, advance the active player, then queue
    /// the new active player's upkeep triggers.
    fn begin_next_turn(&mut self, events: &mut Vec<Event>) -> Result<(), GameError> {
        self.return_temporary_controls(events);
        let active_index = self
            .players
            .iter()
            .position(|p| p.id == self.active)
            .ok_or(GameError::InvalidState)?;
        let next_active = self.players[(active_index + 1) % self.players.len()].id;
        self.active = next_active;
        self.priority = next_active;
        self.turn += 1;
        self.consecutive_passes = 0;
        self.combat = Combat::default();
        self.combat_started = false;
        self.phase = Phase::Main;
        for player in self.players.iter_mut() {
            player.land_played = false;
            player.mana.clear();
            for object in player.battlefield.iter_mut() {
                object.tapped = false;
                object.damage = 0;
                object.pump_power = 0;
                object.pump_toughness = 0;
                object.granted = Keywords::default();
            }
        }
        events.push(Event::TurnStarted {
            player: next_active,
            turn: self.turn,
        });
        self.queue_triggers(next_active, TriggerEvent::Upkeep);
        self.advance_sagas(next_active);
        self.queue_global_watchers(0, TriggerEvent::EachUpkeep);
        Ok(())
    }

    /// Queues the typed "whenever you cast a ... spell" triggers for a cast card.
    fn queue_spell_cast_triggers(&mut self, player: PlayerId, definition: &CardDefinition) {
        let mut events = Vec::new();
        match definition {
            CardDefinition::Creature { .. } => events.push(TriggerEvent::CreatureSpellCast),
            CardDefinition::Artifact { .. } | CardDefinition::Vehicle { .. } | CardDefinition::Equipment { .. } => {
                events.push(TriggerEvent::ArtifactSpellCast)
            }
            CardDefinition::Aura { .. } | CardDefinition::Enchantment { .. } => {
                events.push(TriggerEvent::EnchantmentSpellCast)
            }
            CardDefinition::Spell { .. }
            | CardDefinition::SpellWithCosts { .. }
            | CardDefinition::ModalSpell { .. }
            | CardDefinition::CompoundSpell { .. } => events.push(TriggerEvent::InstantOrSorcerySpellCast),
            _ => {}
        }
        if !matches!(definition, CardDefinition::Creature { .. }) {
            events.push(TriggerEvent::NoncreatureSpellCast);
        }
        let cost = match definition {
            CardDefinition::Creature { cost, .. }
            | CardDefinition::Artifact { cost, .. }
            | CardDefinition::Vehicle { cost, .. }
            | CardDefinition::Equipment { cost, .. }
            | CardDefinition::Aura { cost, .. }
            | CardDefinition::Enchantment { cost, .. }
            | CardDefinition::Spell { cost, .. }
            | CardDefinition::SpellWithCosts { cost, .. }
            | CardDefinition::CompoundSpell { cost, .. }
            | CardDefinition::ModalSpell { cost, .. } => Some(*cost),
            _ => None,
        };
        if cost.is_some_and(|cost| cost.distinct_colors() >= 2) {
            events.push(TriggerEvent::MulticoloredSpellCast);
        }
        for event in events {
            self.queue_triggers(player, event);
        }
    }

    /// Draws cards and queues the drawing player's "whenever you draw" triggers. Attempting
    /// to draw from an empty library ends the game; milling does not go through this path.
    fn draw_for(&mut self, player: PlayerId, count: u8, events: &mut Vec<Event>) -> u8 {
        let Some(index) = self.players.iter().position(|seat| seat.id == player) else {
            return 0;
        };
        let available = self.players[index].library.len();
        let drawn = draw_cards(&mut self.players[index], usize::from(count)) as u8;
        if usize::from(count) > available {
            self.finished = true;
        }
        events.push(Event::CardsDrawn { player, count: drawn });
        for _ in 0..drawn {
            self.queue_triggers(player, TriggerEvent::YouDraw);
        }
        drawn
    }

    fn create_tokens(&mut self, controller: PlayerId, spec: TokenSpec) -> Result<Vec<Event>, GameError> {
        let index = self
            .players
            .iter()
            .position(|player| player.id == controller)
            .ok_or(GameError::InvalidState)?;
        let mut events = Vec::new();
        for _ in 0..spec.count {
            let object = CardObject {
                id: self.next_object_id,
                definition: CardDefinition::Creature {
                    oracle_id: "token".to_owned(),
                    cost: Cost::generic(0),
                    power: i32::from(spec.power),
                    toughness: i32::from(spec.toughness),
                    keywords: spec.keywords,
                    triggers: vec![],
                    activated: vec![],
                    static_anthem: None,
                    static_keywords: Keywords::default(),
                    static_include_self: false,
                    enters_with_counters: 0,
                    dynamic_power: None,
                    dynamic_toughness: None,
                },
                tapped: false,
                entered_turn: self.turn,
                damage: 0,
                pump_power: 0,
                pump_toughness: 0,
                plus_one: 0,
                granted: Keywords::default(),
                attached_to: None,
                owner: Some(controller),
                temporary_control: false,
                is_token: true,
                exiled_by: None,
            };
            self.next_object_id += 1;
            events.push(Event::TokenCreated {
                player: controller,
                object: object.id,
            });
            let token = object.id;
            self.players[index].battlefield.push(object);
            self.queue_watchers(controller, token, TriggerEvent::AnotherCreatureEnters);
            self.queue_global_watchers(token, TriggerEvent::CreatureEntersAny);
            self.queue_global_watchers_other(token, TriggerEvent::CreatureEntersAnyOther);
        }
        Ok(events)
    }

    fn create_treasures(&mut self, controller: PlayerId, count: u8, tapped: bool) -> Result<Vec<Event>, GameError> {
        let index = self
            .players
            .iter()
            .position(|player| player.id == controller)
            .ok_or(GameError::InvalidState)?;
        let mut events = Vec::new();
        for _ in 0..count {
            let object = CardObject {
                id: self.next_object_id,
                definition: CardDefinition::Artifact {
                    oracle_id: "treasure".to_owned(),
                    cost: Cost::generic(0),
                    activated: vec![ActivatedAbility {
                        tap: true,
                        sacrifice: true,
                        discard: false,
                        sacrifice_other: false,
                        mana: None,
                        effects: vec![ActivatedEffect::AddMana {
                            amount: 1,
                            kind: ManaKind::AnyColor,
                        }],
                    }],
                    triggers: Vec::new(),
                },
                tapped,
                entered_turn: self.turn,
                damage: 0,
                pump_power: 0,
                pump_toughness: 0,
                plus_one: 0,
                granted: Keywords::default(),
                attached_to: None,
                owner: Some(controller),
                temporary_control: false,
                is_token: true,
                exiled_by: None,
            };
            self.next_object_id += 1;
            events.push(Event::TokenCreated {
                player: controller,
                object: object.id,
            });
            self.players[index].battlefield.push(object);
            self.queue_triggers(controller, TriggerEvent::ArtifactEnters);
        }
        Ok(events)
    }

    fn create_artifact_tokens(
        &mut self,
        controller: PlayerId,
        kind: ArtifactTokenKind,
        count: u8,
    ) -> Result<Vec<Event>, GameError> {
        let index = self
            .players
            .iter()
            .position(|player| player.id == controller)
            .ok_or(GameError::InvalidState)?;
        let (oracle_id, tap, mana, discard, effects) = match kind {
            ArtifactTokenKind::Clue => (
                "clue",
                false,
                Some(Cost::generic(2)),
                false,
                vec![ActivatedEffect::Draw { cards: 1 }],
            ),
            ArtifactTokenKind::Food => (
                "food",
                true,
                Some(Cost::generic(2)),
                false,
                vec![ActivatedEffect::GainLife { amount: 3 }],
            ),
            ArtifactTokenKind::Blood => (
                "blood",
                true,
                Some(Cost::generic(1)),
                true,
                vec![ActivatedEffect::Draw { cards: 1 }],
            ),
        };
        let mut events = Vec::new();
        for _ in 0..count {
            let object = CardObject {
                id: self.next_object_id,
                definition: CardDefinition::Artifact {
                    oracle_id: oracle_id.to_owned(),
                    cost: Cost::generic(0),
                    activated: vec![ActivatedAbility {
                        tap,
                        sacrifice: true,
                        discard,
                        sacrifice_other: false,
                        mana,
                        effects: effects.clone(),
                    }],
                    triggers: Vec::new(),
                },
                tapped: false,
                entered_turn: self.turn,
                damage: 0,
                pump_power: 0,
                pump_toughness: 0,
                plus_one: 0,
                granted: Keywords::default(),
                attached_to: None,
                owner: Some(controller),
                temporary_control: false,
                is_token: true,
                exiled_by: None,
            };
            self.next_object_id += 1;
            events.push(Event::TokenCreated {
                player: controller,
                object: object.id,
            });
            self.players[index].battlefield.push(object);
            self.queue_triggers(controller, TriggerEvent::ArtifactEnters);
        }
        Ok(events)
    }

    /// Marks damage on a creature unless protection prevents it. Returns whether any
    /// damage was actually dealt, so lifelink does not fire on prevented damage.
    fn damage_creature(&mut self, id: ObjectId, amount: u16, deathtouch: bool, source: SourceInfo) -> bool {
        if keywords_protect_from(self.permanent_keywords(id), source) {
            return false;
        }
        for player in self.players.iter_mut() {
            if let Some(object) = player.battlefield.iter_mut().find(|card| card.id == id) {
                object.damage = object.damage.saturating_add(amount);
                let deathtouch_toughness = match &object.definition {
                    CardDefinition::Creature { toughness, .. } => Some(*toughness),
                    CardDefinition::Vehicle { toughness, .. } if object.crewed_until_eot() => Some(*toughness),
                    _ => None,
                };
                if deathtouch && let Some(toughness) = deathtouch_toughness {
                    object.damage = object.damage.max(u16::try_from(toughness).unwrap_or(0));
                }
                return true;
            }
        }
        false
    }

    /// Moves a permanent onto `controller`'s battlefield. Identity, counters, marked damage,
    /// tapped state and attachments are preserved; the new controller has summoning
    /// sickness. `UntilEndOfTurn` marks it for the end-of-turn cleanup.
    fn gain_control(
        &mut self,
        controller: PlayerId,
        id: ObjectId,
        duration: Duration,
        events: &mut Vec<Event>,
    ) -> Result<(), GameError> {
        let Some(from_index) = self
            .players
            .iter()
            .position(|player| player.battlefield.iter().any(|object| object.id == id))
        else {
            return Err(GameError::InvalidState);
        };
        let Some(to_index) = self.players.iter().position(|player| player.id == controller) else {
            return Err(GameError::InvalidState);
        };
        if from_index == to_index {
            return Ok(());
        }
        let position = self.players[from_index]
            .battlefield
            .iter()
            .position(|object| object.id == id)
            .ok_or(GameError::InvalidState)?;
        let mut object = self.players[from_index].battlefield.remove(position);
        let previous_controller = self.players[from_index].id;
        object.owner.get_or_insert(previous_controller);
        object.temporary_control = matches!(duration, Duration::UntilEndOfTurn);
        object.entered_turn = self.turn;
        self.players[to_index].battlefield.push(object);
        events.push(Event::ControlChanged {
            player: controller,
            object: id,
        });
        Ok(())
    }

    /// Creates a token that copies a creature permanent's definition under a fresh object
    /// id. The copy is not a spell, but its enter-the-battlefield triggers do fire.
    fn copy_creature_token(
        &mut self,
        controller: PlayerId,
        id: ObjectId,
        events: &mut Vec<Event>,
    ) -> Result<(), GameError> {
        let index = self
            .players
            .iter()
            .position(|player| player.id == controller)
            .ok_or(GameError::InvalidState)?;
        let definition = self
            .players
            .iter()
            .flat_map(|player| player.battlefield.iter())
            .find(|object| object.id == id)
            .map(|object| object.definition.clone())
            .ok_or(GameError::InvalidState)?;
        if !matches!(definition, CardDefinition::Creature { .. }) {
            return Err(GameError::InvalidState);
        }
        let object = CardObject {
            id: self.next_object_id,
            definition: definition.clone(),
            tapped: false,
            entered_turn: self.turn,
            damage: 0,
            pump_power: 0,
            pump_toughness: 0,
            plus_one: 0,
            granted: Keywords::default(),
            exiled_by: None,
            attached_to: None,
            owner: Some(controller),
            temporary_control: false,
            is_token: true,
        };
        self.next_object_id += 1;
        let token = object.id;
        events.push(Event::TokenCreated {
            player: controller,
            object: token,
        });
        self.players[index].battlefield.push(object);
        for trigger in definition_triggers(&definition)
            .iter()
            .filter(|trigger| trigger.when == TriggerEvent::EntersBattlefield)
        {
            self.stack.push(StackEntry::Trigger(StackTrigger::from_ability(
                controller, token, trigger,
            )));
        }
        self.queue_watchers(controller, token, TriggerEvent::AnotherCreatureEnters);
        self.queue_global_watchers(token, TriggerEvent::CreatureEntersAny);
        self.queue_global_watchers_other(token, TriggerEvent::CreatureEntersAnyOther);
        Ok(())
    }

    /// Returns every until-end-of-turn permanent to its owner and clears the marker.
    fn return_temporary_controls(&mut self, events: &mut Vec<Event>) {
        let mut returned: Vec<(PlayerId, CardObject)> = Vec::new();
        for index in 0..self.players.len() {
            let mut kept = Vec::new();
            for mut object in std::mem::take(&mut self.players[index].battlefield) {
                if !object.temporary_control {
                    kept.push(object);
                    continue;
                }
                object.temporary_control = false;
                let owner = object.owner.unwrap_or(self.players[index].id);
                events.push(Event::ControlChanged {
                    player: owner,
                    object: object.id,
                });
                returned.push((owner, object));
            }
            self.players[index].battlefield = kept;
        }
        for (owner, object) in returned {
            if let Some(index) = self.players.iter().position(|player| player.id == owner) {
                self.players[index].battlefield.push(object);
            }
        }
    }

    /// Removes a spell from the stack and moves it to its controller's graveyard.
    fn counter_spell(&mut self, id: ObjectId, events: &mut Vec<Event>) {
        let Some(position) = self
            .stack
            .iter()
            .position(|entry| matches!(entry, StackEntry::Spell(spell) if spell.card.id == id))
        else {
            return;
        };
        let StackEntry::Spell(spell) = self.stack.remove(position) else {
            return;
        };
        let controller = spell.controller;
        events.push(Event::SpellCountered {
            player: controller,
            object: id,
        });
        if let Some(index) = self.players.iter().position(|player| player.id == controller) {
            if spell.flashback {
                self.players[index].exile.push(spell.card);
            } else {
                self.players[index].graveyard.push(spell.card);
            }
        }
    }

    /// Moves a card from the controller's graveyard onto the battlefield with a fresh
    /// identity, queueing its enter triggers and any watcher triggers.
    fn return_graveyard_card_to_battlefield(
        &mut self,
        controller: PlayerId,
        id: ObjectId,
        events: &mut Vec<Event>,
    ) -> Result<(), GameError> {
        let index = self
            .players
            .iter()
            .position(|player| player.id == controller)
            .ok_or(GameError::InvalidState)?;
        let Some(position) = self.players[index].graveyard.iter().position(|object| object.id == id) else {
            return Ok(());
        };
        let mut object = self.players[index].graveyard.remove(position);
        object.definition = object.definition.base().clone();
        object.id = self.next_object_id;
        self.next_object_id += 1;
        object.tapped = false;
        object.entered_turn = self.turn;
        object.damage = 0;
        object.pump_power = 0;
        object.pump_toughness = 0;
        object.plus_one = 0;
        object.granted = Keywords::default();
        object.attached_to = None;
        let entered = object.id;
        let is_creature = matches!(object.definition, CardDefinition::Creature { .. });
        let is_enchantment = matches!(object.definition, CardDefinition::Enchantment { .. });
        let is_aura = matches!(object.definition, CardDefinition::Aura { .. });
        let is_artifact = is_artifact_definition(&object.definition);
        let triggers: Vec<TriggeredAbility> = definition_triggers(&object.definition)
            .iter()
            .filter(|trigger| trigger.when == TriggerEvent::EntersBattlefield)
            .cloned()
            .collect();
        self.players[index].battlefield.push(object);
        if is_creature {
            events.push(Event::CreatureEntered {
                player: controller,
                object: entered,
            });
            self.queue_watchers(controller, entered, TriggerEvent::AnotherCreatureEnters);
        } else if is_enchantment {
            events.push(Event::EnchantmentEntered {
                player: controller,
                object: entered,
            });
        } else {
            events.push(Event::ArtifactEntered {
                player: controller,
                object: entered,
            });
        }
        if is_creature {
            self.queue_global_watchers(entered, TriggerEvent::CreatureEntersAny);
            self.queue_global_watchers_other(entered, TriggerEvent::CreatureEntersAnyOther);
        }
        if is_artifact {
            self.queue_triggers(controller, TriggerEvent::ArtifactEnters);
        }
        if is_enchantment || is_aura {
            self.queue_triggers(controller, TriggerEvent::EnchantmentEnters);
        }
        for trigger in triggers {
            self.push_trigger(controller, entered, &trigger);
        }
        Ok(())
    }

    /// Puts a card from any non-battlefield zone onto the battlefield under `controller`
    /// as a new object, resetting temporary state and queueing its enter triggers.
    fn enter_battlefield(
        &mut self,
        controller: PlayerId,
        mut object: CardObject,
        events: &mut Vec<Event>,
    ) -> Result<ObjectId, GameError> {
        let index = self
            .players
            .iter()
            .position(|player| player.id == controller)
            .ok_or(GameError::InvalidState)?;
        object.id = self.next_object_id;
        self.next_object_id += 1;
        object.tapped = enters_tapped(&object.definition);
        object.entered_turn = self.turn;
        object.damage = 0;
        object.pump_power = 0;
        object.pump_toughness = 0;
        object.plus_one = match &object.definition {
            CardDefinition::Creature {
                enters_with_counters, ..
            } => *enters_with_counters,
            _ => 0,
        };
        object.granted = Keywords::default();
        object.attached_to = None;
        object.exiled_by = None;
        let entered = object.id;
        let is_creature = matches!(object.definition, CardDefinition::Creature { .. });
        let is_enchantment = matches!(object.definition, CardDefinition::Enchantment { .. });
        let is_aura = matches!(object.definition, CardDefinition::Aura { .. });
        let is_artifact = matches!(
            object.definition,
            CardDefinition::Artifact { .. } | CardDefinition::Equipment { .. }
        );
        let triggers: Vec<TriggeredAbility> = definition_triggers(&object.definition)
            .iter()
            .filter(|trigger| trigger.when == TriggerEvent::EntersBattlefield)
            .cloned()
            .collect();
        self.players[index].battlefield.push(object);
        if is_creature {
            events.push(Event::CreatureEntered {
                player: controller,
                object: entered,
            });
            self.queue_watchers(controller, entered, TriggerEvent::AnotherCreatureEnters);
            self.queue_global_watchers(entered, TriggerEvent::CreatureEntersAny);
            self.queue_global_watchers_other(entered, TriggerEvent::CreatureEntersAnyOther);
        } else if is_enchantment {
            events.push(Event::EnchantmentEntered {
                player: controller,
                object: entered,
            });
        } else {
            events.push(Event::ArtifactEntered {
                player: controller,
                object: entered,
            });
        }
        if is_artifact {
            self.queue_triggers(controller, TriggerEvent::ArtifactEnters);
        }
        if is_enchantment || is_aura {
            self.queue_triggers(controller, TriggerEvent::EnchantmentEnters);
        }
        for trigger in triggers {
            self.stack.push(StackEntry::Trigger(StackTrigger::from_ability(
                controller, entered, &trigger,
            )));
        }
        Ok(entered)
    }

    /// Returns every card exiled by `source` to the battlefield under its owner's control.
    /// Called whenever a permanent leaves the battlefield.
    fn return_cards_exiled_by(&mut self, source: ObjectId, events: &mut Vec<Event>) {
        let mut returning: Vec<(PlayerId, CardObject)> = Vec::new();
        for player in self.players.iter_mut() {
            let owner = player.id;
            let mut kept = Vec::with_capacity(player.exile.len());
            for mut object in std::mem::take(&mut player.exile) {
                if object.exiled_by == Some(source) {
                    object.exiled_by = None;
                    returning.push((owner, object));
                } else {
                    kept.push(object);
                }
            }
            player.exile = kept;
        }
        for (owner, object) in returning {
            let _ = self.enter_battlefield(owner, object, events);
        }
    }

    /// Moves a permanent that already left the battlefield into its controller's graveyard,
    /// queueing its dies triggers and the applicable watcher triggers.
    /// Battlefield permanents with a "leaves the battlefield" trigger, recorded before a command
    /// so their triggers can be queued if the command takes them off the battlefield.
    fn leaves_battlefield_watch(&self) -> Vec<(PlayerId, ObjectId, Vec<TriggeredAbility>)> {
        self.players
            .iter()
            .flat_map(|player| {
                player.battlefield.iter().filter_map(move |object| {
                    let triggers: Vec<TriggeredAbility> = definition_triggers(&object.definition)
                        .iter()
                        .filter(|trigger| trigger.when == TriggerEvent::LeavesBattlefield)
                        .cloned()
                        .collect();
                    (!triggers.is_empty()).then_some((player.id, object.id, triggers))
                })
            })
            .collect()
    }

    /// At the start of a player's turn, adds a lore counter to each saga they control and queues
    /// the chapter ability that matches it. The turn start stands in for the precombat main phase.
    fn advance_sagas(&mut self, player: PlayerId) {
        let Some(index) = self.players.iter().position(|seat| seat.id == player) else {
            return;
        };
        let mut chapters = Vec::new();
        for object in self.players[index].battlefield.iter_mut() {
            if !is_saga(&object.definition) {
                continue;
            }
            object.plus_one = object.plus_one.saturating_add(1);
            let number = object.plus_one;
            for trigger in definition_triggers(&object.definition) {
                if trigger.when == TriggerEvent::Chapter(number) {
                    chapters.push((object.id, trigger.clone()));
                }
            }
        }
        for (source, trigger) in chapters {
            self.push_trigger(player, source, &trigger);
        }
    }

    /// Sacrifices each saga whose last chapter has resolved: its lore counter has reached the last
    /// chapter and no chapter ability of it is still on the stack.
    fn sacrifice_finished_sagas(&mut self, events: &mut Vec<Event>) {
        let finished: Vec<(PlayerId, ObjectId)> = self
            .players
            .iter()
            .flat_map(|seat| {
                seat.battlefield
                    .iter()
                    .filter(|object| {
                        is_saga(&object.definition)
                            && object.plus_one >= last_chapter(&object.definition)
                            && !self.stack.iter().any(
                                |entry| matches!(entry, StackEntry::Trigger(trigger) if trigger.source == object.id),
                            )
                    })
                    .map(move |object| (seat.id, object.id))
            })
            .collect();
        for (controller, id) in finished {
            let Some(index) = self.players.iter().position(|seat| seat.id == controller) else {
                continue;
            };
            let Some(position) = self.players[index]
                .battlefield
                .iter()
                .position(|object| object.id == id)
            else {
                continue;
            };
            let object = self.players[index].battlefield.remove(position);
            self.send_permanent_to_graveyard(controller, object, events);
        }
    }

    /// Puts the target card into its owner's library, on top or on the bottom. A library's top card
    /// is the last one, since draws take from the end. The target is a graveyard card of the
    /// caster's, or a permanent anywhere.
    fn put_on_library(
        &mut self,
        controller: PlayerId,
        target: Option<Target>,
        top: bool,
        events: &mut Vec<Event>,
    ) -> Result<(), GameError> {
        let place = |library: &mut Vec<CardObject>, object: CardObject| {
            if top {
                library.push(object);
            } else {
                library.insert(0, object);
            }
        };
        match target {
            Some(Target::GraveyardCard(card)) => {
                let index = self
                    .players
                    .iter()
                    .position(|player| player.id == controller)
                    .ok_or(GameError::InvalidState)?;
                let position = self.players[index]
                    .graveyard
                    .iter()
                    .position(|object| object.id == card)
                    .ok_or(GameError::InvalidState)?;
                let object = self.players[index].graveyard.remove(position);
                place(&mut self.players[index].library, object);
                events.push(Event::PutOnLibrary {
                    player: controller,
                    object: card,
                });
                Ok(())
            }
            Some(Target::Permanent(permanent)) => {
                for index in 0..self.players.len() {
                    if let Some(position) = self.players[index]
                        .battlefield
                        .iter()
                        .position(|object| object.id == permanent)
                    {
                        let mut object = self.players[index].battlefield.remove(position);
                        object.exiled_by = None;
                        let object_id = object.id;
                        let owner = self.players[index].id;
                        place(&mut self.players[index].library, object);
                        events.push(Event::PutOnLibrary {
                            player: owner,
                            object: object_id,
                        });
                        self.return_cards_exiled_by(object_id, events);
                        return Ok(());
                    }
                }
                Ok(())
            }
            _ => Err(GameError::InvalidState),
        }
    }

    /// Queues the leave triggers of watched permanents that are no longer on any battlefield.
    /// A permanent that re-enters gets a new id, so a flicker counts as leaving.
    fn queue_left_battlefield(&mut self, watched: &[(PlayerId, ObjectId, Vec<TriggeredAbility>)]) {
        for (controller, id, triggers) in watched {
            let remains = self
                .players
                .iter()
                .any(|player| player.battlefield.iter().any(|object| object.id == *id));
            if !remains {
                for trigger in triggers {
                    self.push_trigger(*controller, *id, trigger);
                }
            }
        }
    }

    fn send_permanent_to_graveyard(&mut self, controller: PlayerId, object: CardObject, events: &mut Vec<Event>) {
        let source = object.id;
        self.return_cards_exiled_by(source, events);
        let is_creature = is_creature_object(&object);
        if is_creature {
            events.push(Event::CreatureDied {
                player: controller,
                object: source,
            });
        }
        for trigger in definition_triggers(&object.definition)
            .iter()
            .filter(|trigger| trigger.when == TriggerEvent::Dies)
        {
            self.push_trigger(controller, source, trigger);
        }
        if is_creature {
            self.queue_watchers(controller, source, TriggerEvent::AnotherCreatureDies);
            for trigger in definition_triggers(&object.definition)
                .iter()
                .filter(|trigger| trigger.when == TriggerEvent::CreatureDiesAny)
            {
                self.push_trigger(controller, source, trigger);
            }
        }
        let owner = object.owner.unwrap_or(controller);
        if let Some(index) = self.players.iter().position(|player| player.id == owner) {
            self.players[index].graveyard.push(object);
        }
        if is_creature {
            self.queue_global_watchers(source, TriggerEvent::CreatureDiesAny);
        }
        self.check_deaths(events);
    }

    /// Destroys a battlefield permanent unless it is indestructible, then runs dies triggers
    /// and cleans up auras whose host left.
    fn destroy_permanent(&mut self, id: ObjectId, events: &mut Vec<Event>) {
        if let Some((_, _, _, keywords, _)) = self.creature_stats(id)
            && keywords.contains(Keywords::INDESTRUCTIBLE)
        {
            return;
        }
        for index in 0..self.players.len() {
            if let Some(position) = self.players[index]
                .battlefield
                .iter()
                .position(|object| object.id == id)
            {
                let object = self.players[index].battlefield.remove(position);
                let controller = self.players[index].id;
                events.push(Event::PermanentDestroyed {
                    player: controller,
                    object: id,
                });
                self.send_permanent_to_graveyard(controller, object, events);
                break;
            }
        }
    }

    fn check_deaths(&mut self, events: &mut Vec<Event>) {
        self.check_planeswalker_loyalty(events);
        let effective_toughness: Vec<(ObjectId, i32)> = self
            .players
            .iter()
            .flat_map(|player| player.battlefield.iter())
            .filter_map(|object| {
                self.creature_stats(object.id)
                    .map(|(_, _, toughness, _, _)| (object.id, toughness))
            })
            .collect();
        let mut dying_triggers = Vec::new();
        let mut all_died_ids = Vec::new();
        for index in 0..self.players.len() {
            let mut alive = Vec::new();
            let mut died_ids = Vec::new();
            for object in std::mem::take(&mut self.players[index].battlefield) {
                let dies = match &object.definition {
                    CardDefinition::Creature {
                        toughness, keywords, ..
                    } => {
                        let effective = effective_toughness
                            .iter()
                            .find(|(id, _)| *id == object.id)
                            .map(|(_, toughness)| *toughness)
                            .unwrap_or(*toughness);
                        object.damage >= u16::try_from(effective).unwrap_or(0)
                            && !keywords.union(object.granted).contains(Keywords::INDESTRUCTIBLE)
                    }
                    CardDefinition::Vehicle {
                        toughness, keywords, ..
                    } if object.crewed_until_eot() => {
                        let effective = effective_toughness
                            .iter()
                            .find(|(id, _)| *id == object.id)
                            .map(|(_, toughness)| *toughness)
                            .unwrap_or(*toughness);
                        object.damage >= u16::try_from(effective).unwrap_or(0)
                            && !keywords.union(object.granted).contains(Keywords::INDESTRUCTIBLE)
                    }
                    _ => false,
                };
                if dies {
                    for trigger in definition_triggers(&object.definition)
                        .iter()
                        .filter(|trigger| matches!(trigger.when, TriggerEvent::Dies | TriggerEvent::CreatureDiesAny))
                    {
                        dying_triggers.push((self.players[index].id, object.id, trigger.clone()));
                    }
                    died_ids.push(object.id);
                    all_died_ids.push(object.id);
                    events.push(Event::CreatureDied {
                        player: self.players[index].id,
                        object: object.id,
                    });
                    let owner = object.owner.unwrap_or(self.players[index].id);
                    if let Some(owner_index) = self.players.iter().position(|player| player.id == owner) {
                        self.players[owner_index].graveyard.push(object);
                    }
                } else {
                    alive.push(object);
                }
            }
            self.players[index].battlefield = alive;
            for _ in died_ids {
                let controller = self.players[index].id;
                let mut watchers = Vec::new();
                for object in &self.players[index].battlefield {
                    for trigger in definition_triggers(&object.definition)
                        .iter()
                        .filter(|trigger| trigger.when == TriggerEvent::AnotherCreatureDies)
                    {
                        watchers.push((object.id, trigger.clone()));
                    }
                }
                for (source, trigger) in watchers {
                    dying_triggers.push((controller, source, trigger));
                }
            }
        }
        for &id in &all_died_ids {
            self.queue_global_watchers(id, TriggerEvent::CreatureDiesAny);
            self.return_cards_exiled_by(id, events);
        }
        let alive_ids: std::collections::HashSet<ObjectId> = self
            .players
            .iter()
            .flat_map(|player| player.battlefield.iter().map(|object| object.id))
            .collect();
        for index in 0..self.players.len() {
            let mut kept = Vec::new();
            for object in std::mem::take(&mut self.players[index].battlefield) {
                let orphan = matches!(&object.definition, CardDefinition::Aura { .. })
                    && object.attached_to.is_some_and(|host| !alive_ids.contains(&host));
                if orphan {
                    events.push(Event::AuraDestroyed {
                        player: self.players[index].id,
                        object: object.id,
                    });
                    let owner = object.owner.unwrap_or(self.players[index].id);
                    if let Some(owner_index) = self.players.iter().position(|player| player.id == owner) {
                        self.players[owner_index].graveyard.push(object);
                    }
                } else {
                    kept.push(object);
                }
            }
            self.players[index].battlefield = kept;
        }
        for (controller, source, trigger) in dying_triggers {
            self.push_trigger(controller, source, &trigger);
        }
    }

    fn resolve_combat(&mut self, events: &mut Vec<Event>) -> Result<(), GameError> {
        let attackers = self.combat.attackers.clone();
        let blocks = self.combat.blockers.clone();
        let target = self.combat.target.ok_or(GameError::InvalidState)?;

        for first_strike_pass in [true, false] {
            for attacker_id in &attackers {
                let Some((controller, power, _, keywords, _)) = self.creature_stats(*attacker_id) else {
                    continue;
                };
                let strikes = keywords.contains(Keywords::FIRST_STRIKE) || keywords.contains(Keywords::DOUBLE_STRIKE);
                let deals_now = if first_strike_pass {
                    strikes
                } else {
                    !keywords.contains(Keywords::FIRST_STRIKE) || keywords.contains(Keywords::DOUBLE_STRIKE)
                };
                if !deals_now {
                    continue;
                }
                let attacker_source = self.source_info_for_permanent(*attacker_id);
                let mut remaining = u16::try_from(power.max(0)).unwrap_or(0);
                let assigned: Vec<ObjectId> = blocks
                    .iter()
                    .filter(|(_, attacker)| attacker == attacker_id)
                    .map(|(blocker, _)| *blocker)
                    .collect();
                for blocker_id in &assigned {
                    let (_, _, toughness, _, damage) =
                        self.creature_stats(*blocker_id).ok_or(GameError::InvalidState)?;
                    let lethal = if keywords.contains(Keywords::DEATHTOUCH) {
                        1
                    } else {
                        u16::try_from((toughness - i32::from(damage)).max(1)).unwrap_or(1)
                    };
                    let amount = remaining.min(lethal);
                    if amount == 0 {
                        continue;
                    }
                    let dealt = self.damage_creature(
                        *blocker_id,
                        amount,
                        keywords.contains(Keywords::DEATHTOUCH),
                        attacker_source,
                    );
                    remaining -= amount;
                    if dealt && keywords.contains(Keywords::LIFELINK) {
                        let lifelink_player = self.players[controller].id;
                        self.gain_life(lifelink_player, amount, events);
                    }
                }
                let to_player = if assigned.is_empty() || keywords.contains(Keywords::TRAMPLE) {
                    remaining
                } else {
                    0
                };
                if to_player > 0 {
                    let target_index = self
                        .players
                        .iter()
                        .position(|player| player.id == target)
                        .ok_or(GameError::InvalidState)?;
                    self.players[target_index].life -= i32::from(to_player);
                    events.push(Event::DamagedPlayer {
                        player: target,
                        amount: to_player,
                    });
                    self.queue_life_loss_watchers(target);
                    if keywords.contains(Keywords::LIFELINK) {
                        let lifelink_player = self.players[controller].id;
                        self.gain_life(lifelink_player, to_player, events);
                    }
                    let attacker_controller = self.players[controller].id;
                    self.queue_triggers(attacker_controller, TriggerEvent::CombatDamage);
                }
            }

            for (blocker_id, attacker_id) in &blocks {
                let Some((controller, power, _, keywords, _)) = self.creature_stats(*blocker_id) else {
                    continue;
                };
                let strikes = keywords.contains(Keywords::FIRST_STRIKE) || keywords.contains(Keywords::DOUBLE_STRIKE);
                let deals_now = if first_strike_pass {
                    strikes
                } else {
                    !keywords.contains(Keywords::FIRST_STRIKE) || keywords.contains(Keywords::DOUBLE_STRIKE)
                };
                if !deals_now {
                    continue;
                }
                let amount = u16::try_from(power.max(0)).unwrap_or(0);
                if amount == 0 {
                    continue;
                }
                let blocker_source = self.source_info_for_permanent(*blocker_id);
                let dealt = self.damage_creature(
                    *attacker_id,
                    amount,
                    keywords.contains(Keywords::DEATHTOUCH),
                    blocker_source,
                );
                if dealt && keywords.contains(Keywords::LIFELINK) {
                    let lifelink_player = self.players[controller].id;
                    self.gain_life(lifelink_player, amount, events);
                }
            }

            self.check_deaths(events);
        }
        Ok(())
    }

    /// Checks a client's revision before applying a command. Persistence must also
    /// compare and update the revision atomically; this check alone cannot prevent races.
    pub fn apply_at_revision(
        &self,
        player: PlayerId,
        expected_revision: u64,
        command: Command,
    ) -> Result<(Self, Vec<Event>), GameError> {
        if expected_revision != self.revision {
            return Err(GameError::StaleRevision);
        }
        self.apply(player, command)
    }

    /// Applies a player's command. The caller is responsible for authenticating the player.
    pub fn apply(&self, player: PlayerId, command: Command) -> Result<(Self, Vec<Event>), GameError> {
        if self.finished {
            return Err(GameError::IllegalAction);
        }
        let legal = self.legal_actions(player)?;
        let leaving_watch = self.leaves_battlefield_watch();
        let declaration = matches!(
            command,
            Command::DeclareAttackers { .. } | Command::DeclareBlockers { .. } | Command::Crew { .. }
        );
        if !declaration && !legal.contains(&command) {
            let card_id = match command {
                Command::PlayLand { card } | Command::CastSpell { card, .. } => Some(card),
                _ => None,
            };
            if card_id.is_some_and(|id| {
                self.players.iter().find(|p| p.id == player).is_some_and(|p| {
                    p.hand
                        .iter()
                        .any(|c| c.id == id && matches!(c.definition, CardDefinition::Unsupported { .. }))
                })
            }) {
                return Err(GameError::UnsupportedCard);
            }
            return Err(GameError::IllegalAction);
        }
        let mut next = self.clone();
        let index = next
            .players
            .iter()
            .position(|p| p.id == player)
            .ok_or(GameError::InvalidState)?;
        let mut events = Vec::new();
        match command {
            Command::PlayLand { card } => {
                let pos = next.players[index]
                    .hand
                    .iter()
                    .position(|c| c.id == card)
                    .ok_or(GameError::InvalidState)?;
                let mut object = next.players[index].hand.remove(pos);
                object.id = next.next_object_id;
                next.next_object_id += 1;
                object.tapped = matches!(
                    object.definition.base(),
                    CardDefinition::Land {
                        enters_tapped: true,
                        ..
                    }
                );
                next.players[index].land_played = true;
                let entered = object.id;
                events.push(Event::LandPlayed {
                    player,
                    object: object.id,
                });
                let triggers = match object.definition.base() {
                    CardDefinition::Land { triggers, .. } => triggers.clone(),
                    _ => vec![],
                };
                // Cycling only functions in hand; the battlefield holds the normal card.
                object.definition = object.definition.base().clone();
                next.players[index].battlefield.push(object);
                for trigger in triggers {
                    next.push_trigger(player, entered, &trigger);
                }
                next.queue_triggers(player, TriggerEvent::Landfall);
                next.consecutive_passes = 0;
            }
            Command::TapLand { permanent, mana } => {
                let object = next.players[index]
                    .battlefield
                    .iter_mut()
                    .find(|c| c.id == permanent)
                    .ok_or(GameError::InvalidState)?;
                let color = match &object.definition {
                    CardDefinition::BasicLand { mana, .. } => *mana,
                    CardDefinition::Land { colors, .. } => {
                        let chosen = mana.ok_or(GameError::IllegalAction)?;
                        if !colors.contains(&chosen) {
                            return Err(GameError::IllegalAction);
                        }
                        chosen
                    }
                    _ => return Err(GameError::InvalidState),
                };
                object.tapped = true;
                next.players[index].mana.push(color);
                next.consecutive_passes = 0;
                events.push(Event::ManaAdded { player, color });
            }
            Command::CastFlashback { card, target } => {
                let pos = next.players[index]
                    .graveyard
                    .iter()
                    .position(|c| c.id == card)
                    .ok_or(GameError::IllegalAction)?;
                let flashback = next.players[index].graveyard[pos]
                    .definition
                    .flashback()
                    .ok_or(GameError::IllegalAction)?;
                let base = next.players[index].graveyard[pos].definition.base().clone();
                let source = SourceInfo::from_definition(&base);
                let kind = match &base {
                    CardDefinition::Spell { effect, .. } => spell_target_kind(effect),
                    CardDefinition::CompoundSpell { effects, .. } => spell_targets(effects),
                    _ => return Err(GameError::IllegalAction),
                };
                match (kind, target) {
                    (None, None) => {}
                    (Some(kind), Some(target)) if self.can_target(player, source, kind, target) => {}
                    _ => return Err(GameError::IllegalAction),
                }
                if !flashback.pay(&mut next.players[index].mana) {
                    return Err(GameError::IllegalAction);
                }
                let mut object = next.players[index].graveyard.remove(pos);
                object.id = next.next_object_id;
                next.next_object_id += 1;
                object.definition = base.clone();
                let spell_object = object.id;
                events.push(Event::SpellCast {
                    player,
                    object: spell_object,
                });
                next.stack.push(StackEntry::Spell(StackSpell {
                    controller: player,
                    card: object,
                    target,
                    mode: None,
                    x: 0,
                    flashback: true,
                }));
                next.queue_triggers(player, TriggerEvent::SpellCast);
                next.queue_spell_cast_triggers(player, &base);
                next.queue_ward_trigger(player, spell_object, target);
                next.consecutive_passes = 0;
            }
            Command::CastKicked { card } => {
                let position = next.players[index]
                    .hand
                    .iter()
                    .position(|held| held.id == card)
                    .ok_or(GameError::InvalidState)?;
                let mut object = next.players[index].hand.remove(position);
                let (kicker, counters) = object.definition.kicker().ok_or(GameError::IllegalAction)?;
                let cost = permanent_cost(object.definition.base()).ok_or(GameError::IllegalAction)?;
                if !pay_costs_for(&mut next.players[index], player, &[cost, kicker], 0, 0, &mut events) {
                    return Err(GameError::IllegalAction);
                }
                // The kicker wrapper stays on the stack so the kicked triggers can be queued when
                // the creature enters; resolution strips it before the creature reaches the battlefield.
                let cast_base = object.definition.base().clone();
                object.plus_one = counters;
                object.id = next.next_object_id;
                next.next_object_id += 1;
                let spell_object = object.id;
                events.push(Event::SpellCast {
                    player,
                    object: spell_object,
                });
                next.stack.push(StackEntry::Spell(StackSpell {
                    controller: player,
                    card: object,
                    target: None,
                    mode: Some(1),
                    x: 0,
                    flashback: false,
                }));
                next.queue_triggers(player, TriggerEvent::SpellCast);
                next.queue_spell_cast_triggers(player, &cast_base);
                next.consecutive_passes = 0;
            }
            Command::CastSpell { card, target, x } => {
                let pos = next.players[index]
                    .hand
                    .iter()
                    .position(|c| c.id == card)
                    .ok_or(GameError::InvalidState)?;
                let mut object = next.players[index].hand.remove(pos);
                let cost = match object.definition.base() {
                    CardDefinition::Creature { cost, .. }
                    | CardDefinition::Artifact { cost, .. }
                    | CardDefinition::Vehicle { cost, .. }
                    | CardDefinition::Spell { cost, .. }
                    | CardDefinition::CompoundSpell { cost, .. }
                    | CardDefinition::Equipment { cost, .. }
                    | CardDefinition::Enchantment { cost, .. }
                    | CardDefinition::Planeswalker { cost, .. }
                    | CardDefinition::Aura { cost, .. } => *cost,
                    _ => return Err(GameError::IllegalAction),
                };
                let cast_source = SourceInfo::from_definition(object.definition.base());
                let optional = object.definition.up_to_one_target();
                match object.definition.base() {
                    CardDefinition::Aura {
                        target: aura_target, ..
                    } => {
                        let Some(Target::Permanent(host)) = target else {
                            return Err(GameError::IllegalAction);
                        };
                        let kind = match aura_target {
                            AuraTarget::Creature => TargetKind::Creature,
                            AuraTarget::Land => TargetKind::Land,
                        };
                        if !self.can_target(player, cast_source, kind, Target::Permanent(host)) {
                            return Err(GameError::IllegalAction);
                        }
                    }
                    CardDefinition::Spell { effect, .. } => {
                        let kind = spell_target_kind(effect);
                        match (kind, target) {
                            (None, None) => {}
                            (Some(_), None) if optional => {}
                            (Some(kind), Some(target)) if self.can_target(player, cast_source, kind, target) => {}
                            _ => return Err(GameError::IllegalAction),
                        }
                    }
                    CardDefinition::CompoundSpell { effects, .. } => {
                        let kind = spell_targets(effects);
                        match (kind, target) {
                            (None, None) => {}
                            (Some(kind), Some(target)) if self.can_target(player, cast_source, kind, target) => {}
                            _ => return Err(GameError::IllegalAction),
                        }
                    }
                    _ if target.is_some() => return Err(GameError::IllegalAction),
                    _ => {}
                }
                let x = match (cost.x, x) {
                    (0, None) => 0,
                    (1, Some(value)) => value,
                    _ => return Err(GameError::IllegalAction),
                };
                if !pay_costs_for(&mut next.players[index], player, &[cost], x, 0, &mut events) {
                    return Err(GameError::IllegalAction);
                }
                let x_counters = object.definition.enters_with_x_counters();
                let cast_base = object.definition.base().clone();
                // The stack holds the normal definition, except that a flashback card keeps its
                // wrapper so it still has flashback once it is in the graveyard. An X creature's
                // X is recorded as its counters now, because the X wrapper does not survive the cast.
                object.definition = match &object.definition {
                    CardDefinition::Flashback { .. } => object.definition.clone(),
                    _ => cast_base.clone(),
                };
                object.plus_one = if x_counters { x } else { 0 };
                object.id = next.next_object_id;
                next.next_object_id += 1;
                let spell_object = object.id;
                events.push(Event::SpellCast {
                    player,
                    object: spell_object,
                });
                next.stack.push(StackEntry::Spell(StackSpell {
                    controller: player,
                    card: object,
                    target,
                    mode: None,
                    x,
                    flashback: false,
                }));
                next.queue_triggers(player, TriggerEvent::SpellCast);
                next.queue_spell_cast_triggers(player, &cast_base);
                next.queue_ward_trigger(player, spell_object, target);
                next.consecutive_passes = 0;
            }
            Command::CastConvoke {
                card,
                target,
                x,
                creatures,
            } => {
                let position = next.players[index]
                    .hand
                    .iter()
                    .position(|held| held.id == card)
                    .ok_or(GameError::InvalidState)?;
                let mut object = next.players[index].hand.remove(position);
                let base = object.definition.base().clone();
                let cost = cast_cost_of(&base).ok_or(GameError::IllegalAction)?;
                if !cost.convoke {
                    return Err(GameError::IllegalAction);
                }
                let cast_source = SourceInfo::from_definition(&base);
                let optional = object.definition.up_to_one_target();
                match &base {
                    CardDefinition::Aura {
                        target: aura_target, ..
                    } => {
                        let Some(Target::Permanent(host)) = target else {
                            return Err(GameError::IllegalAction);
                        };
                        let kind = match aura_target {
                            AuraTarget::Creature => TargetKind::Creature,
                            AuraTarget::Land => TargetKind::Land,
                        };
                        if !self.can_target(player, cast_source, kind, Target::Permanent(host)) {
                            return Err(GameError::IllegalAction);
                        }
                    }
                    CardDefinition::Spell { effect, .. } => {
                        let kind = spell_target_kind(effect);
                        match (kind, target) {
                            (None, None) => {}
                            (Some(_), None) if optional => {}
                            (Some(kind), Some(target)) if self.can_target(player, cast_source, kind, target) => {}
                            _ => return Err(GameError::IllegalAction),
                        }
                    }
                    CardDefinition::CompoundSpell { effects, .. } => {
                        let kind = spell_targets(effects);
                        match (kind, target) {
                            (None, None) => {}
                            (Some(kind), Some(target)) if self.can_target(player, cast_source, kind, target) => {}
                            _ => return Err(GameError::IllegalAction),
                        }
                    }
                    _ if target.is_some() => return Err(GameError::IllegalAction),
                    _ => {}
                }
                let x = match (cost.x, x) {
                    (0, None) => 0,
                    (1, Some(value)) => value,
                    _ => return Err(GameError::IllegalAction),
                };
                let mut masks = Vec::with_capacity(creatures.len());
                let mut seen = Vec::with_capacity(creatures.len());
                for id in &creatures {
                    if seen.contains(id) {
                        return Err(GameError::IllegalAction);
                    }
                    seen.push(*id);
                    let Some(creature) = next.players[index].battlefield.iter().find(|object| object.id == *id) else {
                        return Err(GameError::IllegalAction);
                    };
                    if creature.tapped || !is_creature_object(creature) {
                        return Err(GameError::IllegalAction);
                    }
                    masks.push(SourceInfo::from_definition(&creature.definition).color_mask);
                }
                // A convoke cast taps at least one creature; otherwise it is an ordinary cast.
                if masks.is_empty() {
                    return Err(GameError::IllegalAction);
                }
                let Some(payment) = plan_convoke(
                    &cost,
                    &next.players[index].mana,
                    x,
                    next.players[index].life,
                    &masks,
                    true,
                ) else {
                    return Err(GameError::IllegalAction);
                };
                apply_payment(
                    &mut next.players[index].mana,
                    &Payment {
                        remove: payment.remove,
                        generic: 0,
                        life: 0,
                    },
                );
                for id in &creatures {
                    if let Some(creature) = next.players[index]
                        .battlefield
                        .iter_mut()
                        .find(|object| object.id == *id)
                    {
                        creature.tapped = true;
                    }
                }
                if payment.life > 0 {
                    next.players[index].life -= payment.life;
                    events.push(Event::LifeLost {
                        player,
                        amount: u16::try_from(payment.life).unwrap_or(u16::MAX),
                    });
                }
                let x_counters = object.definition.enters_with_x_counters();
                let cast_base = object.definition.base().clone();
                object.definition = match &object.definition {
                    CardDefinition::Flashback { .. } => object.definition.clone(),
                    _ => cast_base.clone(),
                };
                object.plus_one = if x_counters { x } else { 0 };
                object.id = next.next_object_id;
                next.next_object_id += 1;
                let spell_object = object.id;
                events.push(Event::SpellCast {
                    player,
                    object: spell_object,
                });
                next.stack.push(StackEntry::Spell(StackSpell {
                    controller: player,
                    card: object,
                    target,
                    mode: None,
                    x,
                    flashback: false,
                }));
                next.queue_triggers(player, TriggerEvent::SpellCast);
                next.queue_spell_cast_triggers(player, &cast_base);
                next.queue_ward_trigger(player, spell_object, target);
                next.consecutive_passes = 0;
            }
            Command::CastSpellWithCosts {
                card,
                target,
                x,
                kicked,
                discard,
                sacrifice,
            } => {
                let position = next.players[index]
                    .hand
                    .iter()
                    .position(|held| held.id == card)
                    .ok_or(GameError::InvalidState)?;
                let mut object = next.players[index].hand.remove(position);
                let (cost, effect, kicker, additional) = match &object.definition {
                    CardDefinition::SpellWithCosts {
                        cost,
                        effect,
                        kicker,
                        additional,
                        ..
                    } => (*cost, effect.clone(), *kicker, *additional),
                    _ => return Err(GameError::IllegalAction),
                };
                if kicked && kicker.is_none() {
                    return Err(GameError::IllegalAction);
                }
                let mandatory_life = match additional {
                    None => {
                        if discard.is_some() || sacrifice.is_some() {
                            return Err(GameError::IllegalAction);
                        }
                        0
                    }
                    Some(AdditionalCost::PayLife(amount)) => {
                        if discard.is_some() || sacrifice.is_some() {
                            return Err(GameError::IllegalAction);
                        }
                        i32::from(amount)
                    }
                    Some(AdditionalCost::Discard) => {
                        if sacrifice.is_some() || discard.is_none() {
                            return Err(GameError::IllegalAction);
                        }
                        0
                    }
                    Some(AdditionalCost::SacrificeCreature) => {
                        if discard.is_some() || sacrifice.is_none() {
                            return Err(GameError::IllegalAction);
                        }
                        0
                    }
                    Some(AdditionalCost::SacrificeArtifact) => {
                        if discard.is_some() || sacrifice.is_none() {
                            return Err(GameError::IllegalAction);
                        }
                        0
                    }
                    Some(AdditionalCost::SacrificeCreatureOrPlaneswalker) => {
                        if discard.is_some() || sacrifice.is_none() {
                            return Err(GameError::IllegalAction);
                        }
                        0
                    }
                };
                match spell_target_kind(&effect) {
                    None => {
                        if target.is_some() {
                            return Err(GameError::IllegalAction);
                        }
                    }
                    Some(kind) => {
                        let Some(target) = target else {
                            return Err(GameError::IllegalAction);
                        };
                        let cast_source = SourceInfo::from_definition(&object.definition);
                        if !self.can_target(player, cast_source, kind, target) {
                            return Err(GameError::IllegalAction);
                        }
                    }
                }
                let x = match (cost.x, x) {
                    (0, None) => 0,
                    (1, Some(value)) => value,
                    _ => return Err(GameError::IllegalAction),
                };
                let mut costs = vec![cost];
                if kicked {
                    costs.push(kicker.ok_or(GameError::IllegalAction)?);
                }
                if !pay_costs_for(&mut next.players[index], player, &costs, x, mandatory_life, &mut events) {
                    return Err(GameError::IllegalAction);
                }
                if additional == Some(AdditionalCost::Discard) {
                    let discarded = discard.ok_or(GameError::IllegalAction)?;
                    let Some(position) = next.players[index].hand.iter().position(|held| held.id == discarded) else {
                        return Err(GameError::IllegalAction);
                    };
                    let card = next.players[index].hand.remove(position);
                    next.players[index].graveyard.push(card);
                    events.push(Event::Discarded {
                        player,
                        object: discarded,
                    });
                }
                if additional == Some(AdditionalCost::SacrificeCreature)
                    || additional == Some(AdditionalCost::SacrificeArtifact)
                    || additional == Some(AdditionalCost::SacrificeCreatureOrPlaneswalker)
                {
                    let victim = sacrifice.ok_or(GameError::IllegalAction)?;
                    let Some(position) = next.players[index].battlefield.iter().position(|object| {
                        object.id == victim
                            && (is_creature_object(object)
                                || is_artifact_definition(&object.definition)
                                || matches!(object.definition, CardDefinition::Planeswalker { .. }))
                    }) else {
                        return Err(GameError::IllegalAction);
                    };
                    let object = next.players[index].battlefield.remove(position);
                    next.send_permanent_to_graveyard(player, object, &mut events);
                }
                let cast_definition = object.definition.clone();
                object.id = next.next_object_id;
                next.next_object_id += 1;
                events.push(Event::SpellCast {
                    player,
                    object: object.id,
                });
                next.stack.push(StackEntry::Spell(StackSpell {
                    controller: player,
                    card: object,
                    target,
                    mode: kicked.then_some(1),
                    x,
                    flashback: false,
                }));
                next.queue_triggers(player, TriggerEvent::SpellCast);
                next.queue_spell_cast_triggers(player, &cast_definition);
                next.consecutive_passes = 0;
            }
            Command::CastModal { card, mode, target } => {
                let pos = next.players[index]
                    .hand
                    .iter()
                    .position(|c| c.id == card)
                    .ok_or(GameError::InvalidState)?;
                let mut object = next.players[index].hand.remove(pos);
                let (cost, effects) = match object.definition.base() {
                    CardDefinition::ModalSpell { cost, modes, .. } => {
                        let effects = modes.get(usize::from(mode)).cloned().ok_or(GameError::IllegalAction)?;
                        (*cost, effects)
                    }
                    _ => return Err(GameError::IllegalAction),
                };
                let cast_source = SourceInfo::from_definition(&object.definition);
                match spell_targets(&effects) {
                    None if effects.iter().any(|effect| spell_target_kind(effect).is_some()) => {
                        return Err(GameError::IllegalAction);
                    }
                    None => {
                        if target.is_some() {
                            return Err(GameError::IllegalAction);
                        }
                    }
                    Some(kind) => {
                        let Some(target) = target else {
                            return Err(GameError::IllegalAction);
                        };
                        if !self.can_target(player, cast_source, kind, target) {
                            return Err(GameError::IllegalAction);
                        }
                    }
                }
                if !pay_costs_for(&mut next.players[index], player, &[cost], 0, 0, &mut events) {
                    return Err(GameError::IllegalAction);
                }
                let cast_definition = object.definition.base().clone();
                object.definition = cast_definition.clone();
                object.id = next.next_object_id;
                next.next_object_id += 1;
                let spell_object = object.id;
                events.push(Event::SpellCast {
                    player,
                    object: spell_object,
                });
                next.stack.push(StackEntry::Spell(StackSpell {
                    controller: player,
                    card: object,
                    target,
                    mode: Some(mode),
                    x: 0,
                    flashback: false,
                }));
                next.queue_triggers(player, TriggerEvent::SpellCast);
                next.queue_spell_cast_triggers(player, &cast_definition);
                next.queue_ward_trigger(player, spell_object, target);
                next.consecutive_passes = 0;
            }
            Command::TargetTrigger { trigger, target } => {
                let (kind, source) = match next.stack.get(trigger) {
                    Some(StackEntry::Trigger(entry)) => (
                        trigger_target_kind(&entry.effect).ok_or(GameError::IllegalAction)?,
                        next.source_info_for_permanent(entry.source),
                    ),
                    _ => return Err(GameError::IllegalAction),
                };
                if !self.can_target(player, source, kind, target) {
                    return Err(GameError::IllegalAction);
                }
                let Some(StackEntry::Trigger(entry)) = next.stack.get_mut(trigger) else {
                    return Err(GameError::IllegalAction);
                };
                if entry.target.is_some() {
                    return Err(GameError::IllegalAction);
                }
                entry.target = Some(target);
                next.priority = next.active;
                next.consecutive_passes = 0;
            }
            Command::Discard { card } => {
                let Some(state) = next.players.iter_mut().find(|state| state.id == player) else {
                    return Err(GameError::InvalidState);
                };
                if state.pending_discards == 0 {
                    return Err(GameError::IllegalAction);
                }
                let Some(position) = state.hand.iter().position(|object| object.id == card) else {
                    return Err(GameError::IllegalAction);
                };
                let object = state.hand.remove(position);
                state.pending_discards -= 1;
                state.graveyard.push(object);
                events.push(Event::Discarded { player, object: card });
                next.queue_watchers(player, card, TriggerEvent::YouDiscard);
                if next.players.iter().all(|state| state.pending_discards == 0) {
                    next.priority = next.active;
                }
                next.consecutive_passes = 0;
            }
            Command::AnswerChoice { accept } => {
                let Some(position) = next.pending_choices.iter().position(|choice| choice.player == player) else {
                    return Err(GameError::IllegalAction);
                };
                let choice = next.pending_choices.remove(position);
                let index = next
                    .players
                    .iter()
                    .position(|state| state.id == player)
                    .ok_or(GameError::InvalidState)?;
                if accept {
                    match choice.kind.clone() {
                        ChoiceKind::Draw { cards } => {
                            next.draw_for(player, cards, &mut events);
                        }
                        ChoiceKind::SearchBasicLand => {
                            if let Some(found) = next.players[index]
                                .library
                                .iter()
                                .position(|object| matches!(object.definition, CardDefinition::BasicLand { .. }))
                            {
                                let object = next.players[index].library.remove(found);
                                let id = object.id;
                                next.players[index].hand.push(object);
                                events.push(Event::LandSearched { player, object: id });
                            }
                        }
                        ChoiceKind::Tap { object } => {
                            for state in next.players.iter_mut() {
                                if let Some(permanent) =
                                    state.battlefield.iter_mut().find(|permanent| permanent.id == object)
                                {
                                    permanent.tapped = true;
                                    break;
                                }
                            }
                            events.push(Event::Tapped { object });
                        }
                        ChoiceKind::ResolveSpell { effect, target } => {
                            next.apply_spell_effect(player, SourceInfo::default(), target, effect, 0, &mut events)?;
                        }
                        ChoiceKind::GainLife { amount } => {
                            next.gain_life(player, amount, &mut events);
                        }
                        ChoiceKind::PayCounter { .. } => {}
                        ChoiceKind::Scry | ChoiceKind::Surveil | ChoiceKind::Dig { .. } => {
                            next.resolve_topdeck_choice(player, &choice, true)?;
                        }
                    }
                }
                if let ChoiceKind::PayCounter { amount, spell } = &choice.kind {
                    let paid = accept && Cost::generic(*amount).pay(&mut next.players[index].mana);
                    if !paid {
                        next.counter_spell(*spell, &mut events);
                    }
                }
                if !accept {
                    match choice.kind {
                        ChoiceKind::Scry | ChoiceKind::Surveil | ChoiceKind::Dig { .. } => {
                            next.resolve_topdeck_choice(player, &choice, false)?;
                        }
                        _ => {}
                    }
                }
                next.priority = next.active;
                next.consecutive_passes = 0;
            }
            Command::Activate {
                permanent,
                ability,
                mana,
                target,
                discard,
                sacrifice,
                x: _,
            } => {
                let position = next.players[index]
                    .battlefield
                    .iter()
                    .position(|c| c.id == permanent)
                    .ok_or(GameError::IllegalAction)?;
                let activated = next.activated_abilities_for(&next.players[index].battlefield[position]);
                let ability = activated
                    .get(usize::from(ability))
                    .cloned()
                    .ok_or(GameError::IllegalAction)?;
                let source = SourceInfo::from_definition(&next.players[index].battlefield[position].definition);
                let sick = is_creature_object(&next.players[index].battlefield[position])
                    && next.players[index].battlefield[position].entered_turn == next.turn;
                if ability.tap {
                    if next.players[index].battlefield[position].tapped || sick {
                        return Err(GameError::IllegalAction);
                    }
                    next.players[index].battlefield[position].tapped = true;
                }
                if let Some(target) = target {
                    let kind = activated_target_kind(&ability).ok_or(GameError::IllegalAction)?;
                    if !self.can_target(player, source, kind, target) {
                        return Err(GameError::IllegalAction);
                    }
                }
                if let Some(cost) = ability.mana
                    && !pay_costs_for(&mut next.players[index], player, &[cost], 0, 0, &mut events)
                {
                    return Err(GameError::IllegalAction);
                }
                if ability.discard {
                    let Some(card) = discard else {
                        return Err(GameError::IllegalAction);
                    };
                    let Some(position) = next.players[index].hand.iter().position(|held| held.id == card) else {
                        return Err(GameError::IllegalAction);
                    };
                    let object = next.players[index].hand.remove(position);
                    next.players[index].graveyard.push(object);
                    events.push(Event::Discarded { player, object: card });
                    next.queue_watchers(player, card, TriggerEvent::YouDiscard);
                }
                if ability.sacrifice {
                    let object = next.players[index].battlefield.remove(position);
                    let controller_id = next.players[index].id;
                    next.send_permanent_to_graveyard(controller_id, object, &mut events);
                }
                if ability.sacrifice_other {
                    let Some(other) = sacrifice else {
                        return Err(GameError::IllegalAction);
                    };
                    if other == permanent {
                        return Err(GameError::IllegalAction);
                    }
                    let Some(position) = next.players[index]
                        .battlefield
                        .iter()
                        .position(|object| object.id == other && is_creature_object(object))
                    else {
                        return Err(GameError::IllegalAction);
                    };
                    let object = next.players[index].battlefield.remove(position);
                    next.send_permanent_to_graveyard(player, object, &mut events);
                }
                for effect in ability.effects {
                    match effect {
                        ActivatedEffect::AddMana { amount, kind } => {
                            let color = match kind {
                                ManaKind::Fixed(color) => color,
                                ManaKind::AnyColor => match mana {
                                    Some(color) if color != ManaColor::Colorless => color,
                                    _ => return Err(GameError::IllegalAction),
                                },
                            };
                            for _ in 0..amount {
                                next.players[index].mana.push(color);
                            }
                            events.push(Event::ManaAdded { player, color });
                        }
                        ActivatedEffect::LoseLife { amount } => {
                            next.players[index].life -= i32::from(amount);
                            events.push(Event::LifeLost { player, amount });
                            next.queue_life_loss_watchers(player);
                        }
                        ActivatedEffect::GainLife { amount } => {
                            next.gain_life(player, amount, &mut events);
                        }
                        ActivatedEffect::GainLifeAndDraw { life, cards } => {
                            next.gain_life(player, life, &mut events);
                            next.draw_for(player, cards, &mut events);
                        }
                        ActivatedEffect::Drain { loss, gain } => {
                            let affected: Vec<PlayerId> = next
                                .players
                                .iter()
                                .map(|seat| seat.id)
                                .filter(|id| *id != player)
                                .collect();
                            for seat in next.players.iter_mut() {
                                if seat.id != player {
                                    seat.life -= i32::from(loss);
                                    events.push(Event::LifeLost {
                                        player: seat.id,
                                        amount: loss,
                                    });
                                }
                            }
                            for seat in affected {
                                next.queue_life_loss_watchers(seat);
                            }
                            next.gain_life(player, gain, &mut events);
                        }
                        ActivatedEffect::Draw { cards } => {
                            next.draw_for(player, cards, &mut events);
                        }
                        ActivatedEffect::CreateToken(spec) => {
                            let created = next.create_tokens(player, spec)?;
                            events.extend(created);
                        }
                        ActivatedEffect::CreateTreasure { count, tapped } => {
                            let created = next.create_treasures(player, count, tapped)?;
                            events.extend(created);
                        }
                        ActivatedEffect::CreateArtifactToken { kind, count } => {
                            let created = next.create_artifact_tokens(player, kind, count)?;
                            events.extend(created);
                        }
                        ActivatedEffect::PumpSelf { power, toughness } => {
                            next.pump_permanent(permanent, power, toughness)?;
                            events.push(Event::Pumped { object: permanent });
                        }
                        ActivatedEffect::PumpTarget { power, toughness } => {
                            let Some(Target::Permanent(object)) = target else {
                                return Err(GameError::IllegalAction);
                            };
                            next.pump_permanent(object, power, toughness)?;
                            events.push(Event::Pumped { object });
                        }
                        ActivatedEffect::GrantSelf { keyword } => {
                            next.grant_keyword(permanent, keyword)?;
                            events.push(Event::KeywordGranted {
                                object: permanent,
                                keyword,
                            });
                        }
                        ActivatedEffect::GrantTarget { keyword } => {
                            let Some(Target::Permanent(object)) = target else {
                                return Err(GameError::IllegalAction);
                            };
                            next.grant_keyword(object, keyword)?;
                            events.push(Event::KeywordGranted { object, keyword });
                        }
                        ActivatedEffect::AddCounterSelf { count } => {
                            for player in next.players.iter_mut() {
                                if let Some(object) =
                                    player.battlefield.iter_mut().find(|object| object.id == permanent)
                                {
                                    object.plus_one = object.plus_one.saturating_add(count);
                                    break;
                                }
                            }
                            events.push(Event::CounterAdded {
                                object: permanent,
                                count,
                            });
                        }
                        ActivatedEffect::UntapSelf => {
                            for player in next.players.iter_mut() {
                                if let Some(object) =
                                    player.battlefield.iter_mut().find(|object| object.id == permanent)
                                {
                                    object.tapped = false;
                                    break;
                                }
                            }
                            events.push(Event::Untapped { object: permanent });
                        }
                        ActivatedEffect::AttachSelf => {
                            let Some(Target::Permanent(host)) = target else {
                                return Err(GameError::IllegalAction);
                            };
                            if !next.players[index]
                                .battlefield
                                .iter()
                                .any(|object| object.id == host && is_creature_object(object))
                            {
                                return Err(GameError::IllegalAction);
                            }
                            for player in next.players.iter_mut() {
                                if let Some(object) =
                                    player.battlefield.iter_mut().find(|object| object.id == permanent)
                                {
                                    object.attached_to = Some(host);
                                    break;
                                }
                            }
                            events.push(Event::Attached {
                                object: permanent,
                                host,
                            });
                        }
                        ActivatedEffect::Spell(spell) => {
                            next.apply_spell_effect(
                                player,
                                SourceInfo::default().with_object(permanent),
                                target,
                                spell,
                                0,
                                &mut events,
                            )?;
                        }
                    }
                }
                next.consecutive_passes = 0;
            }
            Command::ActivateLoyalty {
                object,
                ability_index,
                target,
            } => {
                if player != self.active || self.phase != Phase::Main || !self.stack.is_empty() {
                    return Err(GameError::IllegalAction);
                }
                let position = next.players[index]
                    .battlefield
                    .iter()
                    .position(|candidate| candidate.id == object)
                    .ok_or(GameError::IllegalAction)?;
                if next.players[index].battlefield[position].tapped {
                    return Err(GameError::IllegalAction);
                }
                let (cost, kind) = match &next.players[index].battlefield[position].definition {
                    CardDefinition::Planeswalker { abilities, .. } => {
                        let ability = abilities
                            .get(usize::from(ability_index))
                            .ok_or(GameError::IllegalAction)?;
                        (ability.cost, ability.target)
                    }
                    _ => return Err(GameError::IllegalAction),
                };
                match (kind, target) {
                    (None, None) => {}
                    (Some(kind), Some(target))
                        if self.can_target(player, self.source_info_for_permanent(object), kind, target) => {}
                    _ => return Err(GameError::IllegalAction),
                }
                let current = i16::from(next.players[index].battlefield[position].plus_one);
                let updated = current + i16::from(cost);
                if !(0..=i16::from(u8::MAX)).contains(&updated) {
                    return Err(GameError::IllegalAction);
                }
                let loyalty = u8::try_from(updated).map_err(|_| GameError::IllegalAction)?;
                next.players[index].battlefield[position].plus_one = loyalty;
                next.players[index].battlefield[position].tapped = true;
                events.push(Event::LoyaltyChanged { object, loyalty });
                next.stack.push(StackEntry::Trigger(StackTrigger {
                    controller: player,
                    source: object,
                    effect: TriggeredEffect::Loyalty { ability: ability_index },
                    target,
                }));
                next.consecutive_passes = 0;
            }
            Command::Cycle { card } => {
                let pos = next.players[index]
                    .hand
                    .iter()
                    .position(|c| c.id == card)
                    .ok_or(GameError::IllegalAction)?;
                let Some((cost, kind)) = next.players[index].hand[pos].definition.cycling() else {
                    return Err(GameError::IllegalAction);
                };
                // Costs are paid up front: mana first, then the card is discarded.
                if !cost.pay(&mut next.players[index].mana) {
                    return Err(GameError::IllegalAction);
                }
                let object = next.players[index].hand.remove(pos);
                next.players[index].graveyard.push(object);
                events.push(Event::Discarded { player, object: card });
                events.push(Event::Cycled { player, object: card });
                // The cycling ability goes on the stack first; the watcher triggers it
                // raises are put on top and resolve before the draw or land search.
                let effect = match kind {
                    CyclingKind::Draw => TriggeredEffect::Draw { cards: 1 },
                    CyclingKind::SearchBasicLand => TriggeredEffect::Spell(SpellEffect::SearchLand {
                        count: 1,
                        tapped: false,
                        filter: LandFilter::Basic,
                        destination: LandDestination::Hand,
                    }),
                };
                next.stack.push(StackEntry::Trigger(StackTrigger {
                    controller: player,
                    source: card,
                    effect,
                    target: None,
                }));
                next.queue_watchers(player, card, TriggerEvent::YouDiscard);
                next.queue_watchers(player, card, TriggerEvent::YouCycle);
                next.priority = player;
                next.consecutive_passes = 0;
            }
            Command::Crew { vehicle, crew } => {
                if !self.stack.is_empty() {
                    return Err(GameError::IllegalAction);
                }
                let vehicle_position = next.players[index]
                    .battlefield
                    .iter()
                    .position(|object| object.id == vehicle)
                    .ok_or(GameError::IllegalAction)?;
                let required = match &next.players[index].battlefield[vehicle_position].definition {
                    CardDefinition::Vehicle { crew, .. } => *crew,
                    _ => return Err(GameError::IllegalAction),
                };
                if next.players[index].battlefield[vehicle_position].crewed_until_eot() {
                    return Err(GameError::IllegalAction);
                }
                if crew.is_empty() {
                    return Err(GameError::IllegalAction);
                }
                let mut seen = std::collections::HashSet::new();
                let mut total_power = 0_i32;
                for id in &crew {
                    if *id == vehicle || !seen.insert(*id) {
                        return Err(GameError::IllegalAction);
                    }
                    let Some(candidate) = next.players[index].battlefield.iter().find(|object| object.id == *id) else {
                        return Err(GameError::IllegalAction);
                    };
                    if candidate.tapped {
                        return Err(GameError::IllegalAction);
                    }
                    let Some((owner, power, _, _, _)) = next.creature_stats(*id) else {
                        return Err(GameError::IllegalAction);
                    };
                    if owner != index {
                        return Err(GameError::IllegalAction);
                    }
                    total_power += power.max(0);
                }
                if total_power < i32::from(required) {
                    return Err(GameError::IllegalAction);
                }
                for id in &crew {
                    if let Some(object) = next.players[index]
                        .battlefield
                        .iter_mut()
                        .find(|object| object.id == *id)
                    {
                        object.tapped = true;
                    }
                }
                next.players[index].battlefield[vehicle_position].set_crewed_until_eot();
                events.push(Event::Crewed { player, vehicle, crew });
                next.consecutive_passes = 0;
            }
            Command::DeclareAttackers { attackers, target } => {
                if self.phase != Phase::Main || player != self.active || !self.stack.is_empty() || target == player {
                    return Err(GameError::IllegalAction);
                }
                if !next.players.iter().any(|p| p.id == target) {
                    return Err(GameError::IllegalAction);
                }
                let mut unique = std::collections::HashSet::new();
                for id in &attackers {
                    if !unique.insert(*id) {
                        return Err(GameError::IllegalAction);
                    }
                    let object = next.players[index]
                        .battlefield
                        .iter()
                        .find(|c| c.id == *id)
                        .ok_or(GameError::IllegalAction)?;
                    let Some(keywords) = combatant_keywords(object) else {
                        return Err(GameError::IllegalAction);
                    };
                    let sick = object.entered_turn == next.turn && !keywords.contains(Keywords::HASTE);
                    if object.tapped
                        || sick
                        || keywords.contains(Keywords::DEFENDER)
                        || keywords.contains(Keywords::CANT_ATTACK)
                    {
                        return Err(GameError::IllegalAction);
                    }
                }
                // A creature that must attack each combat if able has to be in the declaration.
                for object in &next.players[index].battlefield {
                    if must_attack(object, next.turn) && !unique.contains(&object.id) {
                        return Err(GameError::IllegalAction);
                    }
                }
                for id in &attackers {
                    let object = next.players[index]
                        .battlefield
                        .iter_mut()
                        .find(|c| c.id == *id)
                        .ok_or(GameError::IllegalAction)?;
                    let Some(keywords) = combatant_keywords(object) else {
                        return Err(GameError::IllegalAction);
                    };
                    if !keywords.contains(Keywords::VIGILANCE) {
                        object.tapped = true;
                    }
                }
                let mut attack_triggers = Vec::new();
                for id in &attackers {
                    if let Some(object) = next.players[index].battlefield.iter().find(|c| c.id == *id) {
                        for trigger in definition_triggers(&object.definition)
                            .iter()
                            .filter(|trigger| trigger.when == TriggerEvent::Attacks)
                        {
                            attack_triggers.push((*id, trigger.clone()));
                        }
                    }
                }
                next.combat = Combat {
                    attackers: attackers.clone(),
                    target: Some(target),
                    blockers: vec![],
                    handed_off: true,
                };
                next.phase = Phase::Blockers;
                next.consecutive_passes = 0;
                events.push(Event::AttackersDeclared {
                    player,
                    attackers,
                    target,
                });
                for (source, trigger) in attack_triggers {
                    next.push_trigger(player, source, &trigger);
                }
                next.queue_triggers(player, TriggerEvent::YouAttack);
                for _ in 0..next.combat.attackers.len() {
                    next.queue_triggers(player, TriggerEvent::CreatureAttacks);
                }
                // This engine has no separate combat-phase command, so declaring attackers
                // is when combat opens. Queue these last so they resolve before the attack
                // triggers pushed above, and open the window only once per turn.
                if !next.combat_started {
                    next.combat_started = true;
                    next.queue_triggers(player, TriggerEvent::BeginningOfCombat);
                }
                if next.stack.is_empty() {
                    next.priority = target;
                    next.combat.handed_off = true;
                } else {
                    next.priority = player;
                    next.combat.handed_off = false;
                }
            }
            Command::DeclareBlockers { blocks } => {
                if self.phase != Phase::Blockers || next.combat.target != Some(player) || !self.stack.is_empty() {
                    return Err(GameError::IllegalAction);
                }
                let mut blocked = std::collections::HashMap::new();
                for (blocker_id, attacker_id) in &blocks {
                    if !next.combat.attackers.contains(attacker_id) {
                        return Err(GameError::IllegalAction);
                    }
                    let blocker = next.players[index]
                        .battlefield
                        .iter()
                        .find(|c| c.id == *blocker_id)
                        .ok_or(GameError::IllegalAction)?;
                    let blocker_keywords = combatant_keywords(blocker).ok_or(GameError::IllegalAction)?;
                    if blocker.tapped {
                        return Err(GameError::IllegalAction);
                    }
                    let attacker_keywords = next
                        .creature_stats(*attacker_id)
                        .map(|(_, _, _, keywords, _)| keywords)
                        .ok_or(GameError::IllegalAction)?;
                    let can_block_flyer =
                        blocker_keywords.contains(Keywords::FLYING) || blocker_keywords.contains(Keywords::REACH);
                    if attacker_keywords.contains(Keywords::FLYING) && !can_block_flyer {
                        return Err(GameError::IllegalAction);
                    }
                    if attacker_keywords.contains(Keywords::CANT_BLOCK) {
                        return Err(GameError::IllegalAction);
                    }
                    if attacker_keywords.contains(Keywords::CANT_BE_BLOCKED) {
                        return Err(GameError::IllegalAction);
                    }
                    if next.protection_prevents_block(*attacker_id, *blocker_id) {
                        return Err(GameError::IllegalAction);
                    }
                    *blocked.entry(*attacker_id).or_insert(0_usize) += 1;
                }
                for (attacker_id, count) in blocked {
                    let keywords = next
                        .creature_stats(attacker_id)
                        .map(|(_, _, _, keywords, _)| keywords)
                        .ok_or(GameError::IllegalAction)?;
                    if keywords.contains(Keywords::MENACE) && count == 1 {
                        return Err(GameError::IllegalAction);
                    }
                }
                next.combat.blockers = blocks.clone();
                events.push(Event::BlockersDeclared { player, blocks });
                next.resolve_combat(&mut events)?;
                next.combat = Combat::default();
                next.phase = Phase::Main;
                next.priority = next.active;
                next.consecutive_passes = 0;
            }
            Command::EndTurn => {
                next.start_end_step(&mut events)?;
            }
            Command::PassPriority => {
                events.push(Event::PriorityPassed { player });
                next.consecutive_passes += 1;
                if next.consecutive_passes == next.players.len() {
                    next.consecutive_passes = 0;
                    let resolved = next.stack.pop();
                    if resolved.is_some() {
                        next.priority = next.active;
                    }
                    match resolved {
                        Some(StackEntry::Spell(spell)) => {
                            let spell_effects = match spell.card.definition.base() {
                                CardDefinition::Spell { effect, .. } => {
                                    // An "up to one target" spell cast without its target does nothing.
                                    let untargeted = spell.target.is_none() && spell_target_kind(effect).is_some();
                                    Some(if untargeted { Vec::new() } else { vec![effect.clone()] })
                                }
                                CardDefinition::SpellWithCosts {
                                    effect, bonus, instead, ..
                                } => {
                                    let kicked_bonus = if spell.mode.is_some() { bonus.as_ref() } else { None };
                                    Some(match kicked_bonus {
                                        Some(bonus) if *instead => vec![bonus.clone()],
                                        Some(bonus) => vec![effect.clone(), bonus.clone()],
                                        None => vec![effect.clone()],
                                    })
                                }
                                CardDefinition::CompoundSpell { effects, .. } => Some(effects.clone()),
                                CardDefinition::ModalSpell { modes, .. } => {
                                    spell.mode.and_then(|mode| modes.get(usize::from(mode)).cloned())
                                }
                                _ => None,
                            };
                            if let Some(effects) = spell_effects {
                                let spell_source = SourceInfo::from_definition(spell.card.definition.base());
                                for effect in effects {
                                    next.apply_spell_effect(
                                        spell.controller,
                                        spell_source.with_object(spell.card.id),
                                        spell.target,
                                        effect,
                                        spell.x,
                                        &mut events,
                                    )?;
                                }
                                let controller = next
                                    .players
                                    .iter()
                                    .position(|p| p.id == spell.controller)
                                    .ok_or(GameError::InvalidState)?;
                                if spell.flashback {
                                    next.players[controller].exile.push(spell.card);
                                } else {
                                    next.players[controller].graveyard.push(spell.card);
                                }
                            } else {
                                let controller = next
                                    .players
                                    .iter()
                                    .position(|p| p.id == spell.controller)
                                    .ok_or(GameError::InvalidState)?;
                                let mut object = spell.card;
                                let kicked_triggers = if spell.mode == Some(1) {
                                    object.definition.kicked_triggers().to_vec()
                                } else {
                                    Vec::new()
                                };
                                let kicked_keywords = if spell.mode == Some(1) {
                                    object.definition.kicked_keywords()
                                } else {
                                    Keywords::default()
                                };
                                object.definition = object.definition.base().clone();
                                if let CardDefinition::Creature { keywords, .. } = &mut object.definition {
                                    *keywords = keywords.union(kicked_keywords);
                                }
                                object.id = next.next_object_id;
                                next.next_object_id += 1;
                                object.tapped = false;
                                object.entered_turn = next.turn;
                                object.plus_one = object.plus_one.saturating_add(printed_counters(&object.definition));
                                if is_saga(&object.definition) {
                                    object.plus_one = 1;
                                }
                                let entered = object.id;
                                let aura_host = match (&object.definition, spell.target) {
                                    (CardDefinition::Aura { .. }, Some(Target::Permanent(host))) => Some(host),
                                    _ => None,
                                };
                                object.attached_to = aura_host;
                                let triggers: Vec<TriggeredAbility> = definition_triggers(&object.definition)
                                    .iter()
                                    .filter(|trigger| {
                                        matches!(
                                            trigger.when,
                                            TriggerEvent::EntersBattlefield | TriggerEvent::Chapter(1)
                                        )
                                    })
                                    .cloned()
                                    .chain(kicked_triggers)
                                    .collect();
                                let is_creature = matches!(object.definition, CardDefinition::Creature { .. });
                                let is_enchantment = matches!(object.definition, CardDefinition::Enchantment { .. });
                                let is_aura = matches!(object.definition, CardDefinition::Aura { .. });
                                let is_planeswalker = matches!(object.definition, CardDefinition::Planeswalker { .. });
                                let is_artifact = is_artifact_definition(&object.definition);
                                object.tapped = object.tapped || enters_tapped(&object.definition);
                                next.players[controller].battlefield.push(object);
                                if let Some(host) = aura_host {
                                    events.push(Event::AuraEntered {
                                        player: spell.controller,
                                        object: entered,
                                        host,
                                    });
                                } else if is_creature {
                                    events.push(Event::CreatureEntered {
                                        player: spell.controller,
                                        object: entered,
                                    });
                                } else if is_enchantment {
                                    events.push(Event::EnchantmentEntered {
                                        player: spell.controller,
                                        object: entered,
                                    });
                                } else if is_planeswalker {
                                    events.push(Event::PlaneswalkerEntered {
                                        player: spell.controller,
                                        object: entered,
                                    });
                                } else {
                                    events.push(Event::ArtifactEntered {
                                        player: spell.controller,
                                        object: entered,
                                    });
                                }
                                if is_creature {
                                    next.queue_watchers(spell.controller, entered, TriggerEvent::AnotherCreatureEnters);
                                    next.queue_global_watchers(entered, TriggerEvent::CreatureEntersAny);
                                    next.queue_global_watchers_other(entered, TriggerEvent::CreatureEntersAnyOther);
                                }
                                if is_artifact {
                                    next.queue_triggers(spell.controller, TriggerEvent::ArtifactEnters);
                                }
                                if is_enchantment || is_aura {
                                    next.queue_triggers(spell.controller, TriggerEvent::EnchantmentEnters);
                                }
                                for trigger in triggers {
                                    next.push_trigger(spell.controller, entered, &trigger);
                                }
                            }
                        }
                        Some(StackEntry::Trigger(trigger)) => {
                            let controller = next
                                .players
                                .iter()
                                .position(|p| p.id == trigger.controller)
                                .ok_or(GameError::InvalidState)?;
                            match trigger.effect {
                                TriggeredEffect::GainLife { amount } => {
                                    next.gain_life(trigger.controller, amount, &mut events);
                                }
                                TriggeredEffect::GainLifeAndDraw { life, cards } => {
                                    next.gain_life(trigger.controller, life, &mut events);
                                    next.draw_for(trigger.controller, cards, &mut events);
                                }
                                TriggeredEffect::AddCounterSelfAndDraw { count, cards } => {
                                    for player in next.players.iter_mut() {
                                        if let Some(object) =
                                            player.battlefield.iter_mut().find(|object| object.id == trigger.source)
                                        {
                                            object.plus_one = object.plus_one.saturating_add(count);
                                            events.push(Event::CounterAdded {
                                                object: trigger.source,
                                                count,
                                            });
                                            break;
                                        }
                                    }
                                    next.draw_for(trigger.controller, cards, &mut events);
                                }
                                TriggeredEffect::DamageEachOpponentAndGain { amount, gain } => {
                                    let affected: Vec<PlayerId> = next
                                        .players
                                        .iter()
                                        .map(|seat| seat.id)
                                        .filter(|id| *id != trigger.controller)
                                        .collect();
                                    for player in next.players.iter_mut() {
                                        if player.id != trigger.controller {
                                            player.life -= i32::from(amount);
                                            events.push(Event::DamagedPlayer {
                                                player: player.id,
                                                amount,
                                            });
                                        }
                                    }
                                    for seat in affected {
                                        next.queue_life_loss_watchers(seat);
                                    }
                                    next.gain_life(trigger.controller, gain, &mut events);
                                }
                                TriggeredEffect::CreateTokenAndGainLife { spec, gain } => {
                                    let created = next.create_tokens(trigger.controller, spec)?;
                                    events.extend(created);
                                    next.gain_life(trigger.controller, gain, &mut events);
                                }
                                TriggeredEffect::LoseLife { amount } => {
                                    next.players[controller].life -= i32::from(amount);
                                    events.push(Event::LifeLost {
                                        player: trigger.controller,
                                        amount,
                                    });
                                    next.queue_life_loss_watchers(trigger.controller);
                                }
                                TriggeredEffect::Draw { cards } => {
                                    next.draw_for(trigger.controller, cards, &mut events);
                                }
                                TriggeredEffect::PumpSelf { power, toughness } => {
                                    for player in next.players.iter_mut() {
                                        if let Some(object) =
                                            player.battlefield.iter_mut().find(|object| object.id == trigger.source)
                                        {
                                            object.pump_power += power;
                                            object.pump_toughness += toughness;
                                            break;
                                        }
                                    }
                                }
                                TriggeredEffect::AddCounterSelf { count } => {
                                    for player in next.players.iter_mut() {
                                        if let Some(object) =
                                            player.battlefield.iter_mut().find(|object| object.id == trigger.source)
                                        {
                                            object.plus_one = object.plus_one.saturating_add(count);
                                            break;
                                        }
                                    }
                                }
                                TriggeredEffect::CreateToken(spec) => {
                                    let created = next.create_tokens(trigger.controller, spec)?;
                                    events.extend(created);
                                }
                                TriggeredEffect::CreateTreasure { count, tapped } => {
                                    let created = next.create_treasures(trigger.controller, count, tapped)?;
                                    events.extend(created);
                                }
                                TriggeredEffect::CreateArtifactToken { kind, count } => {
                                    let created = next.create_artifact_tokens(trigger.controller, kind, count)?;
                                    events.extend(created);
                                }
                                TriggeredEffect::Drain { loss, gain } => {
                                    let affected: Vec<PlayerId> = next
                                        .players
                                        .iter()
                                        .map(|seat| seat.id)
                                        .filter(|id| *id != trigger.controller)
                                        .collect();
                                    for player in next.players.iter_mut() {
                                        if player.id != trigger.controller {
                                            player.life -= i32::from(loss);
                                            events.push(Event::LifeLost {
                                                player: player.id,
                                                amount: loss,
                                            });
                                        }
                                    }
                                    for seat in affected {
                                        next.queue_life_loss_watchers(seat);
                                    }
                                    next.gain_life(trigger.controller, gain, &mut events);
                                }
                                TriggeredEffect::DrainTarget { loss, gain } => {
                                    let Some(Target::Player(id)) = trigger.target else {
                                        return Err(GameError::InvalidState);
                                    };
                                    if let Some(player) = next.players.iter_mut().find(|player| player.id == id) {
                                        player.life -= i32::from(loss);
                                    }
                                    events.push(Event::LifeLost {
                                        player: id,
                                        amount: loss,
                                    });
                                    next.queue_life_loss_watchers(id);
                                    next.gain_life(trigger.controller, gain, &mut events);
                                }
                                TriggeredEffect::DrawAndLoseLife { draw, life } => {
                                    let index = next
                                        .players
                                        .iter()
                                        .position(|player| player.id == trigger.controller)
                                        .ok_or(GameError::InvalidState)?;
                                    next.draw_for(trigger.controller, draw, &mut events);
                                    next.players[index].life -= i32::from(life);
                                    events.push(Event::LifeLost {
                                        player: trigger.controller,
                                        amount: life,
                                    });
                                    next.queue_life_loss_watchers(trigger.controller);
                                }
                                TriggeredEffect::MayDraw { cards } => {
                                    next.pending_choices.push(PendingChoice {
                                        player: trigger.controller,
                                        kind: ChoiceKind::Draw { cards },
                                        cards: Vec::new(),
                                        decided: 0,
                                        kept: 0,
                                    });
                                }
                                TriggeredEffect::MaySearchBasicLand => {
                                    next.pending_choices.push(PendingChoice {
                                        player: trigger.controller,
                                        kind: ChoiceKind::SearchBasicLand,
                                        cards: Vec::new(),
                                        decided: 0,
                                        kept: 0,
                                    });
                                }
                                TriggeredEffect::MayTapTarget => {
                                    let Some(Target::Permanent(object)) = trigger.target else {
                                        return Err(GameError::InvalidState);
                                    };
                                    next.pending_choices.push(PendingChoice {
                                        player: trigger.controller,
                                        kind: ChoiceKind::Tap { object },
                                        cards: Vec::new(),
                                        decided: 0,
                                        kept: 0,
                                    });
                                }
                                TriggeredEffect::MaySpell(spell) => {
                                    next.pending_choices.push(PendingChoice {
                                        player: trigger.controller,
                                        kind: ChoiceKind::ResolveSpell {
                                            effect: spell,
                                            target: trigger.target,
                                        },
                                        cards: Vec::new(),
                                        decided: 0,
                                        kept: 0,
                                    });
                                }
                                TriggeredEffect::MayGainLife { amount } => {
                                    next.pending_choices.push(PendingChoice {
                                        player: trigger.controller,
                                        kind: ChoiceKind::GainLife { amount },
                                        cards: Vec::new(),
                                        decided: 0,
                                        kept: 0,
                                    });
                                }
                                TriggeredEffect::DrawThenDiscard { draw, discard } => {
                                    let index = next
                                        .players
                                        .iter()
                                        .position(|player| player.id == trigger.controller)
                                        .ok_or(GameError::InvalidState)?;
                                    next.draw_for(trigger.controller, draw, &mut events);
                                    next.players[index].pending_discards += u32::from(discard);
                                }
                                TriggeredEffect::AddCounterEachOther { count } => {
                                    let index = next
                                        .players
                                        .iter()
                                        .position(|player| player.id == trigger.controller)
                                        .ok_or(GameError::InvalidState)?;
                                    for object in next.players[index].battlefield.iter_mut() {
                                        if object.id != trigger.source && is_creature_object(object) {
                                            object.plus_one = object.plus_one.saturating_add(count);
                                            events.push(Event::CounterAdded {
                                                object: object.id,
                                                count,
                                            });
                                        }
                                    }
                                }
                                TriggeredEffect::EachOpponentLoses { amount } => {
                                    let affected: Vec<PlayerId> = next
                                        .players
                                        .iter()
                                        .map(|seat| seat.id)
                                        .filter(|id| *id != trigger.controller)
                                        .collect();
                                    for player in next.players.iter_mut() {
                                        if player.id != trigger.controller {
                                            player.life -= i32::from(amount);
                                            events.push(Event::LifeLost {
                                                player: player.id,
                                                amount,
                                            });
                                        }
                                    }
                                    for seat in affected {
                                        next.queue_life_loss_watchers(seat);
                                    }
                                }
                                TriggeredEffect::DamageEachOpponent { amount } => {
                                    let affected: Vec<PlayerId> = next
                                        .players
                                        .iter()
                                        .map(|seat| seat.id)
                                        .filter(|id| *id != trigger.controller)
                                        .collect();
                                    for player in next.players.iter_mut() {
                                        if player.id != trigger.controller {
                                            player.life -= i32::from(amount);
                                            events.push(Event::DamagedPlayer {
                                                player: player.id,
                                                amount,
                                            });
                                        }
                                    }
                                    for seat in affected {
                                        next.queue_life_loss_watchers(seat);
                                    }
                                }
                                TriggeredEffect::EachPlayerLoses { amount } => {
                                    let affected: Vec<PlayerId> = next.players.iter().map(|seat| seat.id).collect();
                                    for player in next.players.iter_mut() {
                                        player.life -= i32::from(amount);
                                        events.push(Event::LifeLost {
                                            player: player.id,
                                            amount,
                                        });
                                    }
                                    for seat in affected {
                                        next.queue_life_loss_watchers(seat);
                                    }
                                }
                                TriggeredEffect::EachPlayerDraws { cards } => {
                                    let ids: Vec<PlayerId> = next.players.iter().map(|player| player.id).collect();
                                    for id in ids {
                                        next.draw_for(id, cards, &mut events);
                                    }
                                }
                                TriggeredEffect::Discard { count, scope } => {
                                    let affected: Vec<usize> = match scope {
                                        DiscardScope::Controller => vec![
                                            next.players
                                                .iter()
                                                .position(|player| player.id == trigger.controller)
                                                .ok_or(GameError::InvalidState)?,
                                        ],
                                        DiscardScope::EachOpponent => (0..next.players.len())
                                            .filter(|index| next.players[*index].id != trigger.controller)
                                            .collect(),
                                        DiscardScope::EachPlayer => (0..next.players.len()).collect(),
                                        DiscardScope::TargetPlayer | DiscardScope::TargetOpponent => {
                                            let Some(Target::Player(id)) = trigger.target else {
                                                return Err(GameError::InvalidState);
                                            };
                                            vec![
                                                next.players
                                                    .iter()
                                                    .position(|player| player.id == id)
                                                    .ok_or(GameError::InvalidState)?,
                                            ]
                                        }
                                    };
                                    for index in affected {
                                        next.players[index].pending_discards += u32::from(count);
                                    }
                                }
                                TriggeredEffect::GrantSelf { keyword } => {
                                    for player in next.players.iter_mut() {
                                        if let Some(object) =
                                            player.battlefield.iter_mut().find(|object| object.id == trigger.source)
                                        {
                                            object.granted = object.granted.union(keyword);
                                            break;
                                        }
                                    }
                                }
                                TriggeredEffect::PumpAndGrant {
                                    power,
                                    toughness,
                                    keyword,
                                    ..
                                } => {
                                    let Some(Target::Permanent(object)) = trigger.target else {
                                        return Err(GameError::InvalidState);
                                    };
                                    next.pump_permanent(object, power, toughness)?;
                                    next.grant_keyword(object, keyword)?;
                                    events.push(Event::Pumped { object });
                                    events.push(Event::KeywordGranted { object, keyword });
                                }
                                TriggeredEffect::ExileTargetUntilLeaves { .. } => {
                                    let Some(Target::Permanent(permanent)) = trigger.target else {
                                        return Err(GameError::InvalidState);
                                    };
                                    let Some((index, position)) =
                                        next.players.iter().enumerate().find_map(|(index, player)| {
                                            player
                                                .battlefield
                                                .iter()
                                                .position(|object| object.id == permanent)
                                                .map(|position| (index, position))
                                        })
                                    else {
                                        return Err(GameError::InvalidState);
                                    };
                                    let mut object = next.players[index].battlefield.remove(position);
                                    let owner = next.players[index].id;
                                    object.exiled_by = Some(trigger.source);
                                    next.players[index].exile.push(object);
                                    events.push(Event::Exiled {
                                        player: owner,
                                        object: permanent,
                                    });
                                }
                                TriggeredEffect::Loyalty { ability } => {
                                    let effects = next
                                        .players
                                        .iter()
                                        .flat_map(|seat| seat.battlefield.iter())
                                        .find(|object| object.id == trigger.source)
                                        .and_then(|object| match &object.definition {
                                            CardDefinition::Planeswalker { abilities, .. } => {
                                                abilities.get(usize::from(ability)).map(|entry| entry.effects.clone())
                                            }
                                            _ => None,
                                        });
                                    if let Some(effects) = effects {
                                        next.resolve_activated_effects(
                                            trigger.controller,
                                            trigger.source,
                                            trigger.target,
                                            None,
                                            &effects,
                                            &mut events,
                                        )?;
                                    }
                                }
                                TriggeredEffect::Spell(effect) => {
                                    next.apply_spell_effect(
                                        trigger.controller,
                                        SourceInfo::default().with_object(trigger.source),
                                        trigger.target,
                                        effect,
                                        0,
                                        &mut events,
                                    )?;
                                }
                                TriggeredEffect::GainControl { duration, .. } => {
                                    let Some(Target::Permanent(id)) = trigger.target else {
                                        return Err(GameError::InvalidState);
                                    };
                                    next.gain_control(trigger.controller, id, duration, &mut events)?;
                                }
                                TriggeredEffect::CopyCreatureToken { .. } => {
                                    let Some(Target::Permanent(id)) = trigger.target else {
                                        return Err(GameError::InvalidState);
                                    };
                                    next.copy_creature_token(trigger.controller, id, &mut events)?;
                                }
                                // Static bonus data lives on the trigger list only; it never
                                // reaches the stack.
                                TriggeredEffect::StaticBonus { .. } => {}
                            }
                            next.check_deaths(&mut events);
                        }
                        None if next.phase == Phase::EndStep => {
                            events.push(Event::AllPassed);
                            next.begin_next_turn(&mut events)?;
                        }
                        None if next.phase == Phase::Blockers && next.combat.target.is_some() => {
                            if next.combat.handed_off {
                                next.resolve_combat(&mut events)?;
                                next.combat = Combat::default();
                                next.phase = Phase::Main;
                                next.priority = next.active;
                            } else {
                                next.combat.handed_off = true;
                                next.priority = next.combat.target.unwrap_or(next.active);
                                events.push(Event::AllPassed);
                            }
                        }
                        None => {
                            next.priority = next.active;
                            events.push(Event::AllPassed);
                        }
                    }
                } else {
                    next.priority = next.players[(index + 1) % next.players.len()].id;
                }
            }
        }
        next.sacrifice_finished_sagas(&mut events);
        next.queue_left_battlefield(&leaving_watch);
        next.revision += 1;
        next.settle_trigger_priority();
        next.finished |= next.players.iter().any(|p| p.life <= 0);
        Ok((next, events))
    }
}
