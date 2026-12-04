# ManaForge card DSL — supported forms

Normalize Oracle text before matching:
1. Remove parenthetical reminder text: `\([^)]*\)`.
2. A line that only names an enforceable keyword (Flying, Trample, First strike, Double strike, Vigilance, Haste, Deathtouch, Lifelink, Reach, Menace, Defender, Indestructible, Hexproof, Shroud) is represented by the `keywords` argument; ignore that line. Map `First strike`→`Keyword::FirstStrike`, `Double strike`→`Keyword::DoubleStrike`. `Protection from <color>`→`Keyword::Protection(ProtectionFrom::Color(ManaColor::X))`, `Protection from creatures`→`Keyword::Protection(ProtectionFrom::Creatures)`, `Protection from artifacts`→`Keyword::Protection(ProtectionFrom::Artifacts)`, and `Ward {N}`→`Keyword::Ward(N)`. `Flash` is also allowed on permanents (see “Flash” below). Any other keyword (Landwalk, etc.) makes the card unsupported.
3. The remaining text must be exactly ONE supported form. Anything with targets not listed, "may", conditions, or a second sentence is unsupported. A single `{X}` cost is supported for the X spell forms below, and spells may use the kicker/additional-cost form below.

## Creature entries

```rust
CardDef::creature("scryfall-id", "Name", "{2}{G}", 3, 3, &[Keyword::Trample], &[ /* abilities */ ])
```

### Triggered abilities (`&[Ability::Triggered { when, effect: &[ ... ] }]`)
`when` is `Trigger::EntersBattlefield`, `Trigger::Dies`, `Trigger::Attacks`, `Trigger::Upkeep`, `Trigger::Landfall`, `Trigger::SpellCast`, `Trigger::CombatDamage`, or the turn-structure triggers `Trigger::AtBeginCombat`, `Trigger::AtEndStep`, `Trigger::EachUpkeep` and `Trigger::EachEndStep`.
Effects:
- `Effect::GainLife(N)`
- `Effect::Draw(N)`
- `Effect::PumpSelf { power: N, toughness: M }`
- `Effect::GrantKeywordSelf(Keyword::X)`
- `Effect::AddCounterSelf(N)`
- `Effect::CreateToken { power: 1, toughness: 1, count: 1, keywords: &[] }` (add the token's keyword to `keywords` if enforceable)

Matching text (use the card's exact name in place of "this creature" when the Oracle says so):
- `When this creature enters, you gain N life.` / `draw a card.` / `draw N cards.` / `put a +1/+1 counter on it.` / `create a 1/1 <type> creature token.`
- `When this creature dies, you gain N life.` / `draw a card.` / `draw N cards.` / `create a 1/1 <type> creature token.`
- `Whenever this creature attacks, you gain N life.` / `draw a card.` / `draw N cards.` / `put a +1/+1 counter on it.` / `it gets +N/+M until end of turn.` / `it gains <keyword> until end of turn.` / `create a 1/1 <type> creature token.`
- `At the beginning of your upkeep, you gain N life.` / `draw a card.` / `create a 1/1 <type> creature token.`
- `Whenever a land you control enters, you gain N life.` / `draw a card.` / `create a 1/1 <type> creature token.` → `Trigger::Landfall` (also accept a leading `Landfall — `)
- `Whenever you cast a spell, you gain N life.` / `draw a card.` → `Trigger::SpellCast`
- `Whenever this creature deals combat damage to a player, you gain N life.` / `draw a card.` / `create a 1/1 <type> creature token.` → `Trigger::CombatDamage`

### Activated abilities (`&[Ability::Activated { tap, mana, effect: &[ ... ] }]`)
`mana: ""` for no mana cost; `"{1}"`, `"{G}"`, `"{1}{W}"`, etc. otherwise. `tap: true/false`.
Effects: `Effect::AddMana { amount, color: Some(ManaColor::Green) }` (`color: None` = any color), `Effect::GainLife(N)`, `Effect::Draw(N)`, `Effect::LoseLife(N)`, `Effect::PumpSelf { power, toughness }`, `Effect::Pump { power, toughness, target: TargetKind::Creature }`, `Effect::GrantKeywordSelf(Keyword::X)`, `Effect::GrantKeyword { keyword: Keyword::X, target: TargetKind::Creature }`.
Matching text:
- `{T}: Add {C}.` / `{T}: Add {G}.` / `{T}: Add {R}{G}.` / `{N}, {T}: Add {...}.` / `{T}: Add one mana of any color.`
- `{T}: You gain N life.` / `{N}, {T}: You gain N life.`
- `{T}: Draw a card.` / `{N}, {T}: Draw a card.`
- `{T}: This creature gets +N/+M until end of turn.` / `<mana>: This creature gets +N/+M until end of turn.`
- `{T}: Target creature gets +N/+M until end of turn.` / `<mana>, {T}: Target creature gets ...`
- `{T}: This creature gains <keyword> until end of turn.` / `<mana>: This creature gains ...`
- `{T}: Target creature gains <keyword> until end of turn.` / `<mana>, {T}: Target creature gains ...`

### Sacrifice-activated abilities (`&[Ability::SacrificeActivated { tap, mana, effect }]`)
The permanent is sacrificed as a cost. Supported text:
- `Sacrifice this creature: Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.` → `Effect::SearchLand { count: 1, tapped: true, filter: LandFilter::Basic, destination: LandDestination::Battlefield }`
- `{N}, Sacrifice this artifact: You gain N life.` → `Effect::GainLife(N)`
- `{N}, Sacrifice this artifact: Draw a card.` → `Effect::Draw(1)`
- `{T}, Sacrifice this artifact: ...` sets `tap: true`.

### Static abilities (`&[Ability::Static { anthem, keywords, include_self }]`)
- `Creatures you control get +N/+M.` → `anthem: Some((N, M)), keywords: &[], include_self: true`
- `Other creatures you control get +N/+M.` → `include_self: false`
- `Creatures you control have <keyword>.` → `keywords: &[Keyword::X], include_self: true`
- `Other creatures you control have <keyword>.` → `include_self: false`

## Spell entries (Instant/Sorcery)

```rust
CardDef::spell("scryfall-id", "Name", "{1}{R}", Kind::Instant,
    &[Ability::Spell { effect: &[Effect::Damage { amount: 3, target: TargetKind::Any }] }])
```
Supported text:
- `<Name> deals N damage to any target.` / `to target creature.` / `to target player.`
- `Destroy target creature.`
- `Draw a card.` / `Draw N cards.`
- `You gain N life.`
- `Target creature gets +N/+M until end of turn.`
- `<Name> deals N damage to each creature.` → `Effect::DamageAllCreatures(N)`
- `Creatures you control get +N/+M until end of turn.` → `Effect::PumpAll { power: N, toughness: M, controller_only: true }`
- `Create a 1/1 <type> creature token.` → `Effect::CreateToken { ... }`
- `Scry N.` → `Effect::Scry(N)`; `Surveil N.` → `Effect::Surveil(N)`. The engine looks at
  up to N top cards and asks the controller, one card at a time, to keep it on top or put it
  on the bottom (scry) / into the graveyard (surveil). Kept cards stay on top in their
  original relative order. Also valid as the effect of a triggered or activated ability.
- Land search:
  - `Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.` → `Effect::SearchLand { count: 1, tapped: true, filter: LandFilter::Basic, destination: LandDestination::Battlefield }`
  - `Search your library for a Plains, Island, Swamp, or Mountain card, put it onto the battlefield tapped, then shuffle.` → `LandFilter::PlainsIslandSwampMountain`
  - `Search your library for a Forest card, put it onto the battlefield, then shuffle.` → `LandFilter::Forest`, `tapped: false`
  - `Search your library for up to two Forest cards, put them onto the battlefield tapped, then shuffle.` → count 2, `LandFilter::Forest`
  - `Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.` → `LandDestination::Split`

## X spells

A spell whose printed cost contains exactly one `{X}` (for example `{X}{R}`) may use the
X effects. The engine lists every X value the mana pool can pay, stores the chosen value
on the spell, and uses it at resolution (X = 0 resolves as a no-op for damage).

```rust
CardDef::spell("scryfall-id", "Name", "{X}{R}", Kind::Instant,
    &[Ability::Spell { effect: &[Effect::DamageX { target: TargetKind::Any }] }])
```

Supported text:
- `<Name> deals X damage to any target.` / `to target creature.` / `to target player.` → `Effect::DamageX { target }`
- `Draw X cards.` → `Effect::DrawX`

Only one `{X}` symbol is allowed. Combining X with any other effect, using it on a
creature/artifact/aura/modal/compound card, or on an activated ability is unsupported.
## Control and copy effects

```rust
CardDef::spell("scryfall-id", "Control Magic", "{3}{U}", Kind::Sorcery,
    &[Ability::Spell { effect: &[Effect::GainControl { target: TargetKind::Creature }] }])
```

- `Gain control of target creature.` → `Effect::GainControl { target: TargetKind::Creature }`. The permanent keeps its object id, counters, marked damage and tapped state; it has summoning sickness for its new controller and dies to its owner's graveyard.
- `Gain control of target creature until end of turn.` → `Effect::GainControlUntilEot { target: TargetKind::Creature }`. It returns to its owner during cleanup. Threaten-style riders (`Untap it.`, `It gains haste until end of turn.`) are not modelled, so a card whose full text includes them stays unsupported.
- `Create a token that's a copy of target creature.` → `Effect::CopyTarget { target: TargetKind::Creature }`. The token copies the source's current `CardDefinition` (printed P/T, keywords and triggers) under a new object id, is marked as a token, and fires the copy's enter-the-battlefield triggers. Counters, marked damage and temporary pumps are not copied.
- The same three effects are available to `Ability::Triggered`; the trigger asks for the target when it goes on the stack.
## Vehicles (Crew)

```rust
CardDef::vehicle("scryfall-id", "Name", "{3}", 4, 4, &[
    Ability::Crew { n: 2 },
])
```

Supported text: an optional crew line exactly of the form `Crew N`, plus at most one
supported triggered or activated ability. The Vehicle enters as an artifact (not a
creature); `Command::Crew { vehicle, crew }` taps any number of untapped creatures you
control (summoning sickness is irrelevant) with total power `>= N` and makes it an
artifact creature until end of turn. A crewed Vehicle uses its own power/toughness,
attacks and blocks, can be targeted as a creature, and dies from lethal damage; an
uncrewed one cannot attack or block. The `crewed_until_eot` state is cleared at end of
turn like granted keywords. Only one `Ability::Crew` is allowed.

## Hybrid, twobrid, colorless and Phyrexian costs

Cost strings accepted by `CardDef::runtime()` (printed costs, activated mana costs, and
equipment costs) may mix ordinary pips with:
- `{W/U}`, `{U/B}`, ... — two-color hybrid, payable with either color.
- `{2/W}`, `{2/U}`, ... — twobrid, payable with the color or two generic mana.
- `{C}` — colorless, payable only with colorless mana.
- `{W/P}`, `{U/P}`, ... — Phyrexian, payable with the color or 2 life.

The engine matches fixed colored pips first, then flexible symbols, then generic mana.
A Phyrexian symbol with no matching mana is paid with 2 life, and is rejected when the
caster has 2 life or less. The same plan drives legal-action enumeration and payment.

## Kicker and additional-cost spells

```rust
CardDef::spell("sf-id", "Name", "{1}{G}", Kind::Instant, &[
    Ability::SpellWithCosts {
        effect: &[Effect::Draw(1)],
        kicker: Some("{2}"),
        bonus: &[Effect::GainLife(3)],
        additional: Some(Additional::PayLife(2)),
    },
])
```
`effect` is the base effect, `kicker` the extra mana paid for a kicked cast, and `bonus`
the effect resolved after the base only when kicked. `kicker: None` and
`additional: None` are allowed, but a kicker requires a non-empty bonus. Additional
costs are `Additional::Discard`, `Additional::SacrificeCreature`, and
`Additional::PayLife(N)`; the caster chooses the discarded card or sacrificed creature
through the cast command. Base and bonus may target, but must want the same target kind.

## Modal spells ("Choose one —")

```rust
CardDef::spell("scryfall-id", "Name", "{2}{R}", Kind::Instant, &[
    Ability::Modal { modes: &[
        &[Effect::Destroy { target: TargetKind::Creature }],
        &[Effect::Draw(1)],
    ] },
])
```
Supported text: a `Choose one —` line followed by bullet modes (`• ...`), each mode being exactly one supported spell effect (damage, destroy creature, draw, gain life, pump creature, land search). No other text. `Choose one or more` is not supported.

## Land entries (nonbasic)

```rust
CardDef {
    rules_id: "scryfall-id",
    name: "Name",
    cost: "",
    kind: Kind::Land,
    keywords: &[],
    abilities: &[Ability::LandMana {
        colors: &[ManaColor::Blue, ManaColor::Black],
        enters_tapped: true,
    }],
}
```
Supported text: an optional first line `This land enters tapped.` then exactly one `{T}: Add {X}.` or `{T}: Add {X} or {Y}.` (X/Y in WUBRG, or `{C}` alone). No other text.

## Aura entries

```rust
CardDef {
    rules_id: "scryfall-id",
    name: "Name",
    cost: "{1}{G}",
    kind: Kind::Enchantment,
    keywords: &[],
    abilities: &[Ability::Aura {
        pump_power: 2,
        pump_toughness: 2,
        keywords: &[],
    }],
}
```
Supported text: an `Enchant creature` line, then exactly one of:
- `Enchanted creature gets +N/+M.`
- `Enchanted creature has <keyword>.`
- `Enchanted creature gets +N/+M and has <keyword>.`
No other text; the keyword must be enforceable. Set `keywords: &[]` at the card level even though the catalog lists `Enchant`.

## Land auras

```rust
CardDef {
    rules_id: "scryfall-id",
    name: "Name",
    cost: "{2}{G}",
    kind: Kind::Enchantment,
    keywords: &[],
    abilities: &[Ability::LandAura {
        effect: &[Effect::AddMana { amount: 2, color: None }],
        enters: &[Effect::GainLife(3)],
    }],
}
```
Supported text: exactly `Enchant land`, then exactly one `Enchanted land has "{T}: <effect>."` and at most one `When this Aura enters, you gain N life.` / `draw a card.` The granted effect may be `AddMana`, `Damage` with `TargetKind::Any`, `Tap`/`Untap` a creature, `Pump` a creature, `GrantKeyword` a creature, `CreateToken`, `Draw`, or `LifeToTarget`. No mana cost or life cost on the granted ability.

## Non-aura enchantments

```rust
CardDef {
    rules_id: "scryfall-id",
    name: "Name",
    cost: "{1}{W}{W}",
    kind: Kind::Enchantment,
    keywords: &[],
    abilities: &[Ability::Static {
        anthem: Some((1, 1)),
        keywords: &[],
        include_self: true,
    }],
}
```
Supported static text (one or both, no other text unless listed below):
- `Creatures you control get +N/+M.` → `include_self: true`
- `Other creatures you control get +N/+M.` → `include_self: false`
- `Creatures you control have <keyword>.` → `include_self: true`
- `Other creatures you control have <keyword>.` → `include_self: false`
An enchantment may instead (or also) have one supported `Ability::Triggered` using the triggers below, currently `EntersBattlefield`, `Upkeep`, `AnotherCreatureEnters`, `AnotherCreatureDies`, `SpellCast`, `Landfall`, `YouGainLife`, and the turn-structure triggers `AtBeginCombat`, `AtEndStep`, `EachUpkeep` and `EachEndStep`.

## Planeswalkers

```rust
CardDef::planeswalker("scryfall-id", "Name", "{2}{U}", 3, &[
    Ability::Loyalty {
        cost: 1,
        effect: &[Effect::Draw(1)],
    },
    Ability::Loyalty {
        cost: -2,
        effect: &[Effect::Damage { amount: 3, target: TargetKind::Any }],
    },
])
```

`Kind::Planeswalker { loyalty }` carries the printed starting loyalty (the third argument
of `CardDef::planeswalker`). Each `Ability::Loyalty { cost, effect }` is one loyalty
ability: `cost` is the printed symbol as an `i8` (`+1` → `1`, `-2` → `-2`, `0` → `0`) and
`effect` uses the same `Effect` list as an activated ability. The target (if any) is derived
from the effects, so `Effect::Damage { target: TargetKind::Any }` reaches creatures, players
and planeswalkers.

A loyalty ability may be activated only on its controller's main phase with an empty stack,
and only once per planeswalker per turn. A negative cost is rejected when it would take
loyalty below zero. The permanent enters with its printed loyalty, damage from an "any
target" source removes that much loyalty, and a planeswalker with zero loyalty is put into
the graveyard. Loyalty abilities still resolve from the stack if the source leaves the
battlefield; the effects are re-read from the source's definition at resolution, so a
planeswalker destroyed in response leaves a resolving ability with no effect.

## Optional "you may" triggers

```rust
CardDef::creature("scryfall-id", "Name", "{2}{G}", 2, 1, &[], &[
    Ability::Triggered {
        when: Trigger::EntersBattlefield,
        effect: &[Effect::May(SpellEffect::Destroy {
            target: TargetKind::ArtifactOrEnchantment,
        })],
    },
])
```
The controller chooses a target when the trigger goes on the stack, then answers yes/no when it resolves. Supported wrapped effects are the same as `SpellEffect`: `Damage`, `Destroy`, `Pump`, `Bounce`, `Tap`, `Untap`, `GrantKeyword`, `AddCounter`, `ReturnGraveyardToHand`, `DrawToTarget`, `LifeToTarget`, and `SearchLand`. Use `Effect::MayGainLife(N)` for "you may gain N life" and `Effect::MayDraw(N)` for "you may draw".

Graveyard target kinds for exact wording: `GraveyardCard`, `GraveyardCreatureCard`, `GraveyardPermanentCard`, `GraveyardArtifactCard`, `GraveyardInstantOrSorceryCard`, `GraveyardEnchantmentCard`, `GraveyardCreatureOrEnchantmentCard`.

## Lands with basic land types

```rust
CardDef {
    rules_id: "scryfall-id",
    name: "Idyllic Beachfront",
    cost: "",
    kind: Kind::Land,
    keywords: &[],
    abilities: &[Ability::LandMana {
        colors: &[ManaColor::White, ManaColor::Blue],
        enters_tapped: true,
    }],
}
```
Use this for a nonbasic land whose type line grants basic land types and whose only rules text is `This land enters tapped.` The colors follow the basic types in the type line.

## Dies triggers

`When this creature dies, ...` and `When this artifact/enchantment dies, ...` now run through the same destroy, sacrifice and combat paths. Use `Trigger::Dies` with any supported `TriggeredEffect`.

## Flash

Add `Keyword::Flash` to the card-level `keywords` list of a creature, artifact, equipment,
aura, or non-aura enchantment:

```rust
CardDef::creature("scryfall-id", "Name", "{1}{U}", 2, 2, &[Keyword::Flash], &[])
```

`runtime()` records flash on the printed cost (`Cost::cast_keywords = Keywords::FLASH`), so
the permanent may be cast any time its controller has priority: on either player's turn, in
the blockers phase, and while a spell is on the stack. Everything else about the card is
unchanged (an aura still needs a legal host; a creature still enters normally). `Flash` is
the only card-level keyword accepted on artifacts and enchantments; any other keyword there
keeps the card unsupported. Instants and sorceries keep their existing (sorcery-speed)
timing.

## Trigger events

`Trigger::` values currently executable:
`EntersBattlefield`, `Dies`, `Attacks`, `Upkeep`, `Landfall`, `SpellCast`,
`CombatDamage`, `AnotherCreatureEnters`, `AnotherCreatureDies`, `YouGainLife`,
`CreatureEntersAny`, `CreatureEntersAnyOther`, `ArtifactEnters`,
`EnchantmentEnters`, `CreatureAttacks`, `YouAttack`, `CreatureDiesAny`, `YouDraw`,
`CreatureSpellCast`, `InstantOrSorcerySpellCast`, `ArtifactSpellCast`,
`EnchantmentSpellCast`, `NoncreatureSpellCast`, `MulticoloredSpellCast`,
`AtUpkeep`, `AtBeginCombat`, `AtEndStep`, `EachUpkeep`, `EachEndStep`.
`YouLoseLife`, `OpponentLosesLife`, `OpponentGainsLife`, `YouDiscard`, `YouCycle`.

## Life-change watchers

`Trigger::YouLoseLife`, `Trigger::OpponentLosesLife` and `Trigger::OpponentGainsLife`
(plus the existing `Trigger::YouGainLife`) fire once per life-change event, not once
per point: a single "you gain 3 life" or "each opponent loses 2 life" produces one
trigger for each affected player. `Opponent*` triggers are owned by the player who did
not gain or lose the life; `You*` triggers fire for the losing or gaining player. All
life changes route through these watchers (damage to players, Drain,
`DamageEachOpponent`, `EachOpponentLoses`, `EachPlayerLoses`, activated life loss).
Matching text: `Whenever you gain life, ...`, `Whenever you lose life, ...`,
`Whenever an opponent loses life, ...`, `Whenever an opponent gains life, ...`.

## Decking out

Drawing from an empty library ends the game (`Game.finished`): a multi-card draw from a
short library still draws the available cards and then loses. Milling and other
library removal do not lose by themselves.

`CreatureEntersAny` includes the entering creature itself; use
`CreatureEntersAnyOther` for "Whenever another creature enters". For watcher
triggers, do not encode "it" as the source unless the Oracle says "this creature".

Common two-effect triggers are data effects: `Effect::GainLifeAndDraw { life, cards }`,
`Effect::AddCounterSelfAndDraw { count, cards }`,
`Effect::DamageEachOpponentAndGain { amount, gain }`, and
`Effect::CreateTokenAndGainLife { power, toughness, count, keywords, life }`.

## Turn-structure triggers

`Trigger::AtUpkeep`, `Trigger::AtBeginCombat` and `Trigger::AtEndStep` fire on the
active player's own turn, from permanents that player controls. `Trigger::EachUpkeep`
and `Trigger::EachEndStep` fire for every player's permanents on any player's turn.
Use `AtUpkeep` for "At the beginning of your upkeep" (the older `Upkeep` alias maps to
the same event) and `EachUpkeep` for "At the beginning of each upkeep".

The engine has no separate combat-phase command yet: beginning-of-combat triggers are
queued when the active player declares attackers and resolve before the attack triggers.
End-step triggers and delayed "at the beginning of the next end step" effects resolve
before the next turn begins. These are engine behaviors; no card needs to encode them
beyond the trigger value.
## Exile interactions

- `Effect::Flicker { target: TargetKind::Permanent }` → `SpellEffect::ExileThenReturn`:
  exile the target permanent, then return it to the battlefield under its owner's control
  as a new object. Enter triggers run again; counters, damage and attached auras reset.
- `Effect::ExileUntilLeaves { target: TargetKind::NonlandPermanentOpponentControls }` on a
  `Trigger::EntersBattlefield` ability → `TriggeredEffect::ExileTargetUntilLeaves`:
  O-Ring style. The exiled card is tagged with its source and returns under its owner's
  control when that source leaves the battlefield.
- `Effect::ReturnFromExile { target: TargetKind::ExileCard }` →
  `SpellEffect::ReturnExileToHand`: return one of the controller's own exiled cards to hand.
- `Effect::ExileGraveyard { scope }` → `SpellEffect::ExileGraveyard`: exile every card in
  the chosen graveyards. `scope` is `MillScope::{Controller, TargetPlayer, TargetOpponent,
  EachPlayer, EachOpponent}`; `TargetPlayer`/`TargetOpponent` require a player target.

Matching text:
`Exile target creature, then return it to the battlefield under its owner's control.`,
`When this permanent enters, exile target nonland permanent an opponent controls until this permanent leaves the battlefield.`,
`Return target card you own from exile to your hand.`,
`Exile target player's graveyard.` / `Exile each player's graveyard.`
## Protection and ward

Both are ordinary keywords on the card entry:

```rust
CardDef::creature("scryfall-id", "Name", "{1}{W}", 2, 2,
    &[Keyword::Protection(ProtectionFrom::Color(ManaColor::Red)), Keyword::Ward(2)], &[])
```

Protection is checked against the source of the spell/ability: that color cannot target,
damage from it is prevented, and creatures of it cannot block. The source's color is its
mana cost, so a colorless source ignores protection from a color. Protection from
creatures/artifacts uses the source's card type. Ward only supports a generic mana cost
(`Ward {2}`); the opponent pays it or the targeting spell is countered. Ward is enforced
for spells, not for triggered abilities or non-stack activated abilities, and an already
attached aura/equipment is not removed when protection later appears.

## Cycling (any card kind)

Cycling is an activated ability usable only while the card is in hand. It can appear on a
creature, artifact, enchantment, land or spell alongside that card's normal abilities:

```rust
CardDef::creature("scryfall-id", "Name", "{2}{G}", 3, 3, &[], &[
    Ability::Cycling { cost: "{2}" },
])
```

- `Ability::Cycling { cost }` — pay the mana cost, discard the card, then draw a card.
- `Ability::LandCycling { cost }` — basic landcycling: pay the mana cost, discard the card,
  then search the library for a basic land card and put it into your hand.
- Cycling does not replace the card's normal use: the card is still cast or played normally,
  but cycling is not available once it leaves the hand.
- `Keyword::Cycling` may stay in the `keywords` argument (the catalog lists it there); the
  cost comes from the ability.
- A card with cycling may trigger `Trigger::YouCycle` and `Trigger::YouDiscard` watchers,
  and any discard fires `Trigger::YouDiscard`.

## Dynamic amounts and conditions

Dynamic numbers use `Amount`, and state checks use `Condition`. Amounts resolve at
resolution time and saturate (negative life counts as 0, values above `u16::MAX` clamp).
`Amount::X` only has a value while a spell with an `{X}` cost is resolving.

```rust
// Deals damage equal to the number of creatures you control.
Ability::Spell { effect: &[Effect::DamageAmount {
    amount: Amount::CountControlled(Filter::Creature),
    target: TargetKind::Any,
}] }

// Draw a card for each artifact you control.
Ability::Spell { effect: &[Effect::DrawAmount(Amount::CountControlled(Filter::Artifact))] }

// "If you control a creature, draw a card" as a conditional spell or trigger.
Effect::Conditional {
    condition: Condition::YouControl(Filter::Creature, 1),
    then: &Effect::Draw(1),
}
```

Supported `Amount` values: `Fixed(N)`, `X`, `CountControlled(Filter)`,
`CountControlledOther(Filter)` (excludes the source, for "each other creature"),
`CountOpponentControlled(Filter)`, `YourLife`, `OpponentLife` (first opponent),
`CardsInYourHand`, `CardsInYourGraveyard`, `TargetPower`, `SourcePower`. `Filter` is
`Creature`, `Artifact`, `Enchantment`, `Land`, `Permanent` or `TappedCreature`.

`Condition` supports `YouControl(Filter, at_least)`, `OpponentControls(Filter, at_least)`,
`YourLifeAtLeast(N)`, `YourLifeAtMost(N)`, `CardsInYourGraveyardAtLeast(N)`,
`ItIsYourTurn`, `SourceTapped` and `SourceUntapped`.

Conditional triggers use `Ability::TriggeredIf`. The condition is checked when the trigger
would be put on the stack and again when it resolves; if either check fails nothing happens.

```rust
Ability::TriggeredIf {
    when: Trigger::EntersBattlefield,
    condition: Condition::YouControl(Filter::Creature, 1),
    effect: &[Effect::Draw(1)],
}
```

Conditional or scaled static bonuses use `Ability::StaticBonus`. `per_count` adds its
`(power, toughness)` once per counted permanent; `include_self` controls whether the source
receives its own bonus. The condition is evaluated continuously, so the bonus appears and
disappears as permanents enter and leave.

```rust
// "As long as you control an artifact, creatures you control get +1/+1."
Ability::StaticBonus {
    anthem: Some((1, 1)),
    per_count: None,
    keywords: &[],
    include_self: true,
    condition: Some(Condition::YouControl(Filter::Artifact, 1)),
}

// "Other creatures you control get +1/+1 for each creature you control."
Ability::StaticBonus {
    anthem: None,
    per_count: Some((1, 1, Amount::CountControlledOther(Filter::Creature))),
    keywords: &[],
    include_self: false,
    condition: None,
}
```

`Amount` also powers `Effect::GainLifeAmount`, `Effect::PumpAmount { power, toughness,
target }`, `Effect::DrainAmount` and `Effect::MillAmount { count, scope }`. These may be
used as spell effects, triggered effects (via `Ability::Triggered`/`Ability::TriggeredIf`)
or inside `Effect::Conditional`.

Limits: creature types are not modelled, so "for each Elf" cannot be expressed yet; power
amounts use printed power plus counters and temporary pumps, not static anthems; and
`OpponentLife` reads the first opponent in a multiplayer game. Conditional trigger effects
must convert to a spell effect (`SpellEffect`).


## Printed markers and keyword actions

- `This creature enters the battlefield tapped.` / `... enters tapped.` (creature text only,
  nothing else on that line) -> add `Keyword::EntersTapped` to the creature's keywords. Lands
  use `enters_tapped` instead. Token copies of such a creature do not enter tapped yet, so a
  card that copies creatures is still unsupported.
- `Investigate.` -> `Effect::CreateClue(1)` (`Investigate twice.` -> `Effect::CreateClue(2)`).
  The Clue is an ordinary artifact token and works in triggers and activated abilities.
- `Flashback {cost}` (reminder text stripped) on an instant or sorcery -> add
  `Ability::Flashback { cost: "{cost}" }` next to the spell's own ability. The card is still
  castable from hand for its normal cost; from its graveyard it is castable for the flashback
  cost, with targets chosen as usual, and it is exiled instead of going to the graveyard
  whether it resolves or is countered. Only single-effect or compound spells qualify. A
  creature or artifact with flashback stays unsupported.
- A creature with `{X}` in its cost is castable with any X the player can pay, and
  `Ability::EntersWithXCounters` makes it enter with X +1/+1 counters. Without that ability it
  still enters with no counters. The ability belongs on creatures only.
- A creature with a single `Kicker {cost}` line, and "If this creature was kicked, it enters
  with N +1/+1 counters on it", maps to `Ability::Kicker { cost: "{cost}", counters: N }`. The
  creature may be cast for its normal cost plus the kicker, and the kicked cast enters with N
  counters. "When this creature enters, if it was kicked, <effect>" maps to
  `Ability::KickedTriggered { when: Trigger::EntersBattlefield, effect: &[...] }` alongside the
  kicker; it fires only for the kicked cast. A kicked trigger without a kicker stays unsupported.
  Not supported yet: `Multikicker` and kicker lines with "and/or" (two kicker costs).
- "Target artifact or creature" maps to `TargetKind::ArtifactOrCreature`.
- "Target nonblack creature" maps to `TargetKind::NonblackCreature`. It is judged by the printed
  cost, so a creature with no black mana symbol in its cost is legal.
- "Put target <kind> on top of its owner's library" maps to `Effect::PutOnLibraryTop { target }`
  with the target kind (for example `TargetKind::Creature`). The permanent leaves the battlefield
  and becomes its owner's top card, so the next draw takes it. Only a single-effect spell with this
  text is covered here. "Target card from your graveyard" uses `TargetKind::GraveyardCard` and
  moves that card from the caster's graveyard to the top of the caster's library. Cards that
  target any player's graveyard stay unsupported, because only the caster's own graveyard is
  enumerated.
- A kicker spell whose kicked text replaces its normal effect ("If this spell was kicked, it deals
  4 damage instead") keeps its normal `Ability::SpellWithCosts { effect, kicker, bonus, .. }` and
  also lists `Ability::KickedInstead`. A kicked cast then resolves only the bonus. Without the
  marker, the bonus is added after the normal effect.
- "Put target <kind> on the bottom of its owner's library" maps to `Effect::PutOnLibraryBottom {
  target }`, the same as the top version but the card goes under the library. "Top or bottom" choices
  stay unsupported.
- "Look at the top N cards of your library. Put a <filter> card into your hand. Put the rest on the
  bottom" maps to `Effect::Dig { count: N, filter }`, with `DigFilter::Any`, `Creature`, or `Land`.
  Each looked-at card is decided in turn: accept puts it into hand (only when it passes the
  filter), decline puts it on the bottom. "In any order" and "reveal" wording change nothing here,
  but "put any number" (more than one card to hand) is not supported.
- "Target attacking creature" maps to `TargetKind::AttackingCreature` (a creature in combat's
  attackers). "Target creature or planeswalker" maps to `TargetKind::CreatureOrPlaneswalker`.
- "Target creature with mana value N or less" maps to `TargetKind::CreatureManaValueAtMost(N)`
  in the spell's effect. The mana value is the printed cost with X counted as 0.
- A saga's chapter "I — <effect>", "II — <effect>", and so on maps to one
  `Ability::Chapter { number, effect }` per chapter, numbered from 1 with no gaps. Chapter I
  triggers when the saga enters. Each later chapter triggers at the start of its controller's
  turn, which stands in for the precombat main phase. The saga is sacrificed once its last
  chapter has resolved. The lore counter is stored in the object's `plus_one` for sagas.
- A single-effect instant or sorcery with "up to one target" (targeted effect text) maps to
  `Ability::UpToOneTarget` beside its normal spell ability. It may be cast without a target, and
  then does nothing. Only single-effect spells qualify; a compound spell with "up to one" stays
  unsupported.
- "If this creature was kicked, it enters with <keywords>" (for example flying, haste, or first
  strike) maps to `Ability::KickedKeywords(&[Keyword::...])` alongside the kicker. The keywords
  are added to the creature only for the kicked cast, and they last as long as it does.
- "When this <permanent> leaves the battlefield, <effect>" maps to
  `Ability::Triggered { when: Trigger::LeavesBattlefield, effect }`. It fires however the permanent
  leaves (dies, destroy, sacrifice, exile, bounce, or a flicker that gives it a new id). Only the
  permanent's own leave is modelled; "whenever another creature leaves" is not.
- `Treasure` / `Food` creation text already maps to `Effect::CreateTreasure` and
  `Effect::CreateFood` (see the token entries above).

## Rules
- Exact ids/names/costs/P-T/colors from the catalog.
- Do not approximate, do not encode partial cards.
- Add entries to the matching card-type file under `src/game/cards/library/`:
  `creatures.rs`, `spells.rs`, `artifacts.rs`, `equipment.rs`, `auras.rs`,
  `enchantments.rs`, or `lands.rs`. Do not create new `wave_*.rs` files.
- Do not run cargo.
- Report count, ids/names added, and skipped reasons.
