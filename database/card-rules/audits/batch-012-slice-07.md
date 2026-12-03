# Batch 12, slice 07 — rules audit (data rows 1161–1170)

Read-only audit. No application code, ledger row, parser or test was changed. The only
artifact produced is this file. Each section records what 100% rules support would
require for the human tabletop seat (**H**) and the bot seat (**B**). An audit is not an
implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1161–1170 excluding
  the header (batch 12, slice 7). Data row *N* is CSV line *N+1*, so these are CSV lines
  1162–1171. Exactly these ten rows, no neighbours: data row 1160 (Dream Spoilers) and
  data row 1171 (Avatar of Growth) are deliberately excluded.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, color
  identity, P/T, loyalty, rarity, set code/name, collector number and keywords were read
  from that table by `scryfall_id`. Every `scryfall_id` below is reproduced verbatim
  from the CSV/catalog row.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver for every ability, choice, target, prevention
  shield and timing gate. A divergence is a rules bug even when it produces plausible
  play.
- **Status note:** `pending` in the ledger only means no complete verification is
  recorded. It does not imply the card is unsupported, and `audited` does not imply it
  is supported. This audit does not promote any row.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 1161 | 12 | Circle of Protection: Shadow | `49f29a3b-7136-496c-bc29-8808bfff0f82` | TMP 12, common |
| 1162 | 12 | Custodi Squire | `1771d71b-18b1-44dd-b413-4319519b0778` | CMM 19, common |
| 1163 | 12 | Gaze of Justice | `24d565ec-541d-429e-ab45-58db16c2f41d` | TSP 20, common |
| 1164 | 12 | Muxus, Goblin Grandee | `2c716d10-2130-43b7-a939-349d437e1091` | JMP 24, rare |
| 1165 | 12 | Murasa | `46daa243-7c4e-4b0c-8ec2-e70cba8e72c3` | OPCA 53, common |
| 1166 | 12 | Teferi, Temporal Archmage | `368c6e60-804c-447c-bc2b-ac9dc4cab5e7` | CMM 125, rare |
| 1167 | 12 | Mercurial Pretender | `b3160d28-230d-4bce-9050-6ab5895302ee` | M15 68, rare |
| 1168 | 12 | Master of Waves | `14cd5387-c6aa-4430-8edb-05da6b4e2ff5` | DDT 1, mythic |
| 1169 | 12 | Recuperate | `a5945397-0906-48dd-80d1-c65bfa2b31a6` | SCG 21, common |
| 1170 | 12 | Nightdrinker Moroii | `ce043cba-aea4-4156-b1d0-545eda06c400` | MKM 96, uncommon |

## Catalog gaps and special-format caveats (recorded, not worked around)

- The `cards` table stores one row per printing with a single `oracle_text`,
  `type_line`, `power`, `toughness`, `loyalty`, `colors`, `color_identity` and
  `keywords`. It has **no** fields for layout, per-face data, face-down/morph/disguise
  state, loyalty-ability costs, modal structure, additional-cost metadata, alternative
  casting (flashback), prevention shields, votes, emblems, copy choices, devotion,
  protection qualities, shadow/ward, planar-deck state or chaos rolls.
- **Murasa** is a **Planechase plane card** (`Plane — Zendikar`), not a normal Magic
  card. The catalog gives it `mana_cost = ""` and `cmc = 0`. There is no planar deck,
  no current-plane state, and no "chaos ensues" event in this tree. If Planechase is out
  of scope it must be excluded by an explicit format flag; it may not be a silent no-op.
- **Teferi, Temporal Archmage** is a legendary planeswalker whose `+1` is a **"look at
  the top two cards"** action, not a draw, and whose `−10` creates an **emblem** that
  changes loyalty-activation timing. "Can be your commander" is deck/format metadata,
  not an in-game ability; it changes the command zone, commander tax and commander
  damage, not the rest of the rules.
- **Custodi Squire** uses **Will of the council**, a multiplayer voting procedure: every
  player (not only the controller) votes, in turn order starting with the controller.
  The catalog has no voting metadata.
- **Gaze of Justice** has an **additional cost** and **flashback**. The catalog has the
  Oracle text but no structured cost or alternative-cast data.
- **Circle of Protection: Shadow** and **Recuperate** build **prevention shields**, not
  flat damage reductions. The catalog has no replacement-effect or shield state.
- **Master of Waves** creates **1/0** tokens that survive only because its own anthem
  applies before state-based actions are checked. That ordering cannot be inferred from
  a flat token tag.
- **Mercurial Pretender** is a **copy effect** with an optional "enter as a copy"
  replacement and an added activated ability.
- **Nightdrinker Moroii** has **disguise**, which needs a face-down spell/permanent state,
  a ward {2} triggered ability, and a turn-face-up special action.
- The experimental Rust core `src/game/mod.rs` defines only `BasicLand`,
  `VanillaCreature` and `Unsupported`. All ten cards in this slice arrive there as
  `Unsupported` and are rejected; the core is not connected to persisted tables or the
  UI. No card here is implemented in Rust.
- These cards may be excluded by a format-legality flag, but if they are dealt into a
  game they must behave as described here. A silent no-op is a rules bug.

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.
"Existing" means reusable, "Partial" means a card- or seat-specific approximation,
"Missing" must be built once and shared.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` parses generic, the five colors, `{C}`, hybrid pairs and
    phyrexian symbols. A hybrid pair is solved by `solveHybridExact`; phyrexian is parsed
    as its colored half (`{U/P}` becomes one `U` in `colored`) with no 2-life option.
    `getManaCostTotal` sums colored + generic + one per hybrid. It can read the printed
    costs of every card in this slice, but it does **not** count symbols for devotion and
    cannot charge an additional cost or a flashback cost.
  - `canPayMana` / `spendMana` / `trySpendMana` spend colorless `C` first for generic and
    require `pool[color]` for a colored pip. They cannot announce a life alternative, an
    additional cost, an X, or an alternative flashback cost.
  - `cardHasKeyword` is a text/`keywords`-column matcher. It can find `Flying`,
    `Protection`, `Disguise`, `Flash`, `Enchant`, etc., but it does not enforce them and
    does not understand "protection from red", "ward {2}", shadow, reach or changeling.
  - `isInstantSpeed` returns true for instants and for cards whose `keywords`/Oracle
    lines include Flash. It is a classifier, not a timing engine.
  - `getEffectiveCreaturePower(card, counters)` adds one numeric `counters` field. There
    is no typed counter store: +1/+1, −1/−1, loyalty, poison, charge and time counters
    cannot coexist unambiguously. The table layer likewise keeps one numeric `counters`
    per permanent and reuses it as loyalty for planeswalkers.
  - `getInitialBattlefieldCounters` seeds a planeswalker's numeric `counters` from its
    printed `loyalty`; `adjustLoyalty` is a manual sandbox helper that returns early in
    `strictRules`. There is no loyalty-ability timing, no once-per-turn gate and no
    planeswalker state-based action.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` (vigilance-aware) exist. Summoning
    sickness is applied to creatures only; `canActivateTapAbility` is not a general
    activated-ability gate.
  - `parsePhaseTriggers` handles only upkeep/end and only `proliferate`, `draw`,
    `gain_life`, `lose_life`, `scry`; it has no ETB, cast, attack, dies or combat-step
    trigger and no intervening-if.
  - `parseCardEffects` is a text tagger, not a resolver. It tags `draw`, `gain_life`,
    `lose_life`, `scry`, `surveil`, `tutor`, `create_token`, `proliferate`, a flat
    `damage`, a flat `destroy_or_exile_target`, and `counter_spell`. It is zone-,
    trigger-, target-, mode- and seat-blind. For this slice it would tag Gaze of
    Justice's `exile target creature`, Recuperate's `gain 6 life`, Nightdrinker
    Moroii's `lose 3 life` and (mis-)tag Master of Waves' `create a number of ... tokens`
    as one token; it tags none of the prevention, voting, copy, devotion, disguise,
    reveal, untap or teamwork text.
  - `getTargetingSpec(card)` returns a targeting spec only for instant/sorcery cards,
    and only destroy/exile/bounce/damage against **permanents**. It returns an exile spec
    for Gaze of Justice; it returns `null` for Recuperate because "prevent the next 6
    damage that would be dealt to target creature" does not match its
    `deals N damage to (any|target)` pattern. It has no modal, player, planeswalker or
    battle targets.
  - `isPermanentCard`, `isPlaneswalker`, `isEquipment`, `isTreasure`, `isTokenCard` are
    classifiers only. `isPermanentCard` does not recognise the `Plane` type, so Murasa
    would be mis-classified as a non-permanent spell. `isTreasure` checks type/name text,
    not a rules object.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`, `trigger-stack`.
  - `trigger-stack` orders pending triggers APNAP and resolves LIFO. It has no targets,
    no intervening-if rechecks, no ability/spell copies, no delayed triggers, no
    replacement effects and no mana-ability stack exemption. It is a useful ordering
    skeleton for the ETB/attack/cast triggers below, but not a trigger engine.
  - `battlefield-entries` is The Great Henge-specific (nontoken entry → +1/+1 counter and
    draw) with an explicit "no replacement effects" disclaimer. It is the closest thing
    to a general ETB collector, but only for one card.
  - `land-search` models a basic-land/forest search for Sakura-Tribe Elder and Wood
    Elves, including sacrifice/ETB activation and a put-onto-battlefield-tapped
    destination. It is not a generic "any player may search their library" primitive and
    does not model Murasa's optional search or a shuffle owned by an arbitrary seat.
  - `recursion-power` models Eternal Witness's ETB return and Goreclaw's cost reduction
    and attack pump. It is an attack-trigger and ETB-template precedent, but it is
    card-specific and not a generic pump/return resolver.
  - `equipment` prices Equip costs and models only "Equipped creature has <keyword>"
    grants (haste/shroud/hexproof). It has hexproof/shroud targeting checks and a
    summoning-sickness helper, but it deliberately does **not** model protection or ward,
    +N/+M modification, Auras, control changes while attached, or attaching through
    non-equip effects. Its `getTargetLegality` is the only reusable target-legality
    precedent, and it is hexproof/shroud only.
  - `xenagos` counts devotion to red/green (`countDevotionSymbols`,
    `devotionToRedAndGreen`) and models a beginning-of-combat pump. It is a
    card-specific devotion precedent, not a general devotion-to-blue primitive.
  - `rhonas` has an Eternalize copy helper (`applyEternalizeCopy`) for a token copy; it
    is a card-specific copy precedent, not a general copiable-values engine.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `castSpell` puts instants/sorceries on a stack overlay, but applies a permanent's
    `parseCardEffects` immediately as a synchronous "entry" effect rather than as a
    triggered ability. It seeds a planeswalker's `counters` from `loyalty` and applies
    The Great Henge's ETB through a card-specific collector. There is no generic ETB,
    cast, attack or dies trigger event.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (on the caster only),
    `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate` and targeted
    destroy/exile/bounce/damage. Damage in `applyEffectsBatch` hits the first opponent,
    not a player target. `proliferate` only increments the single numeric `counters`
    field on permanents where `counters > 0`; it cannot proliferate players, poison,
    loyalty or multiple counter kinds.
  - `buildTokenCard` builds only a Treasure and a white 1/1 Spirit Soldier. It cannot
    build a 1/0 blue Elemental, a face-down 2/2, or a copy.
  - `handleTargetOwnPermanent` / `handleTargetOpponentPermanent` apply a flat
    destroy/exile/bounce/damage from a `pendingTarget` spec. The planeswalker damage
    branch decrements `counters` and moves the permanent to the graveyard at 0; it does
    not model loyalty-ability timing, attacking a planeswalker, or an emblem.
  - `adjustCounter` and `adjustLoyalty` are manual sandbox helpers; both return early in
    `strictRules`. There is no generic permanent activated-ability resolver (only mana
    abilities, Equip, Treasure sacrifice and the land-search/equipment helpers).
  - Combat is attack-only: `attackingUids` plus one `selectedCombatTarget` opponent; a
    single `dealCombatDamage` call invokes `defendAgainst`. There is **no declared-blocker
    state**, no blocking-creature identity, no planeswalker/battle attack target, no
    attack-target reselection, no first-strike damage step and no trample enforcement.
    Flying, protection, ward, shadow and disguise are not checked.
  - No layer system, no continuous-effect object, no "until end of turn" duration, no
    Aura/attachment model, no prevention/replacement pipeline, no modal-spell selection,
    no copy engine, no voting, no devotion, no emblem store and no face-down state.
  - `sacrificeTreasureForMana` exists for Treasure tokens; it is a table-side helper,
    not a general mana-ability resolver.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, a fixed `SPELLS` table, and a
    simplified combat model with `lifelink` on `IncomingAttacker` and narrow custom
    events (`damage_you`, `remove_your_permanent`). It tracks per-opponent `poison` and a
    `commanderDamage` map. Blocking is a heuristic (`defendAgainst`) with no
    blocking-creature identity retained; flying is only an attack heuristic and is not
    checked when blocking.
  - Any card without an entry in `SPELLS` is cast by `tryMainAction` as a vanilla
    permanent body and its Oracle text is ignored. For this slice that means Custodi
    Squire, Muxus, Mercurial Pretender, Master of Waves, Nightdrinker Moroii and the
    non-permanents would become inert bodies (Murasa cannot be cast because it has no
    mana cost), and Circle of Protection: Shadow, Teferi and Recuperate would do nothing
    meaningful. There is no stack, no priority, no triggered-ability machinery, no typed
    counters, no additional/alternative costs, no X costs, no poison-counter gain, no
    loyalty abilities, no modal spells, no attack-target model, no Auras, no copies, no
    prevention, no protection/ward, no voting and no face-down state.
- `src/game/mod.rs` (experimental Rust core)
  - `Game` has players, hands, libraries, battlefields, a flat `mana` vector, a
    `stack: Vec<StackSpell>` of creature spells, priority/passing, and `Command` values
    for `PlayLand`, `TapLand`, `CastCreature`, `PassPriority`. `CardDefinition` supports
    only basic lands and vanilla creatures; everything else is `Unsupported` and is
    rejected with `GameError::UnsupportedCard`. There are no triggered abilities, no
    layers, no counters, no planeswalkers, no combat and no card definitions for this
    slice. It is not connected to the table UI or persistence.

## Slice-level missing primitives (shared by both seats)

- **Triggered-ability engine with targets and conditions.** ETB (enter from any zone),
  cast trigger on an opponent's turn, attack trigger, dies trigger, step/event
  conditions, optional resolution-time choices, target selection with per-target
  partial fizzle, intervening-if rechecks and a control snapshot. Needed by Custodi
  Squire, Muxus, Murasa, Teferi's loyalty abilities, Master of Waves and Nightdrinker
  Moroii. The existing `trigger-stack` only orders entries.
- **Continuous-effect / layer system.** Source, affected objects, layer (1 copy, 4 type
  change, 6 ability grant, 7b base P/T, 7c P/T modification), duration, timestamp and
  dependency handling, recomputed when control, types, attachments or the battlefield
  change. Needed by Muxus's pump, Murasa's 4/4 land, Master of Waves' anthem, Teferi's
  emblems and Mercurial Pretender's copy.
- **Replacement / prevention pipeline.** Ordered replacement effects, "the next time
  [source] would deal damage to you this turn, prevent that damage", a numeric prevention
  budget ("the next 6 damage"), damage-prevention ordering chosen by the affected
  permanent's controller, and interaction with "damage can't be prevented". Needed by
  Circle of Protection: Shadow and Recuperate.
- **Modal-spell engine.** "Choose one" (exactly one mode) and, from the wider ledger,
  "choose one or more"; mode selection at cast, per-mode targets, per-mode target
  legality, partial fizzle and all-targets-illegal fizzle. Needed by Recuperate.
- **Additional costs and alternative casting.** Tap-N-creatures-matching-a-quality as a
  cast-time cost, and flashback (cast from graveyard for an alternative cost plus
  additional costs, exile instead of graveyard when leaving the stack, no re-flashback).
  Needed by Gaze of Justice.
- **Copy engine.** Layer-1 copiable values, an optional self-replacement "enter as a
  copy of a creature you control", copied abilities (including ETB triggers), an added
  activated ability, non-copying of counters/damage/attachments, and legend-rule
  interaction. Needed by Mercurial Pretender.
- **Will of the council / voting.** Turn-order voting starting with the controller,
  mandatory vote, candidate set from one player's graveyard, duplicate votes,
  tally/tie handling and simultaneous return to hand. Needed by Custodi Squire.
- **Protection, ward, shadow and evasion.** Protection's four effects (block, target,
  attach, damage) with a quality; ward {2} as a triggered tax; shadow as a
  block/blocked restriction; flying/reach enforcement. Needed by Circle of Protection:
  Shadow, Master of Waves and Nightdrinker Moroii.
- **Planeswalker framework + emblems.** Loyalty counters, sorcery-only timing (with an
  instant-speed permission), one loyalty ability per turn per permanent, loyalty costs,
  0-loyalty SBA, damage to planeswalkers, attacking planeswalkers, legend rule, emblem
  objects and static permission effects. Needed by Teferi.
- **Planechase framework.** A planar deck, a current-plane object in the command zone,
  the planar die / "chaos ensues" event, plane-ability triggers for all seats, and
  duration of plane-generated continuous effects. Needed by Murasa.
- **Devotion.** Count colored mana symbols in the mana costs of permanents a player
  controls, including hybrid and phyrexian symbols, recomputed at resolution. Needed by
  Master of Waves.
- **Face-down / disguise.** Face-down spell (colorless, nameless, 2/2, MV 0, ward {2})
  and face-down permanent, the turn-face-up special action, and the rule that turning
  face up does not trigger "enters". Needed by Nightdrinker Moroii.
- **Typed counters, SBA and hidden information.** Loyalty and poison counters distinct
  from one numeric field; state-based actions (0 toughness, 0 loyalty, legend rule, aura
  attachment) checked as a batch after each resolution; reveal/look-at with proper
  visibility per seat. Needed across the slice.
- **Random ordering owned by the engine.** A shared seeded RNG for "bottom in a random
  order" and any hidden shuffle, so H and B cannot diverge. Needed by Muxus.
- **Commander designation.** A per-card "can be your commander" flag that feeds the
  command zone, commander tax and commander damage. Needed by Teferi.

---

## 1161. Circle of Protection: Shadow

- **scryfall_id:** `49f29a3b-7136-496c-bc29-8808bfff0f82`
- **Name:** Circle of Protection: Shadow (TMP 12, common; Tempest)
- **Cost / CMC:** `{1}{W}` / 2
- **Type line:** Enchantment
- **Colors / identity:** white / `W`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > {1}: The next time a creature of your choice with shadow would deal damage to you this turn, prevent that damage.

### What must be implemented

1. **Activated ability, not a mana ability.** `{1}` is the cost. The ability uses the
   stack, may be activated any time its controller has priority (any turn, with a
   nonempty stack), and can be responded to. It has no tap cost, so it can be activated
   more than once in a turn. It is not a mana ability and its cost cannot be paid with
   the mana-ability exemption.
2. **Resolution makes a choice, then a shield.** As the ability resolves, its controller
   chooses one **creature with shadow** (any controller's, including their own). The
   choice is not a target and is not made at activation. If no creature with shadow
   exists as the ability resolves, no shield is created; the ability still resolves.
   The choice is locked at resolution: the shield identifies that creature.
3. **The shield is a source-specific prevention effect.** It applies to the **next** time
   that chosen creature would deal damage to the ability's controller during the current
   turn. It prevents that entire damage event (not a fixed amount), then the shield is
   used up. If the chosen creature never deals damage to the controller this turn, the
   shield expires at end of turn. Multiple activations create separate shields; each
   prevents one future event from its chosen creature.
4. **"Damage to you" is player damage.** The shield applies only to damage dealt to the
   ability's controller, not to their permanents or planeswalkers. If one event would
   deal damage to several players/objects, only the controller's portion is prevented.
   Damage that would be dealt to a planeswalker they control is not damage to the
   player.
5. **Replacement semantics.** The shield is a replacement effect, not a trigger. It is
   not affected by hexproof/shroud (it does not target). It is applied with any other
   prevention effects in the order chosen by the affected player/controller. "Damage
   can't be prevented" makes it inapplicable. If the chosen creature leaves the
   battlefield, later damage from a new object with the same name is not that creature.
6. **Shadow itself.** The card only references shadow; it does not grant it. To play the
   card meaningfully the game must model shadow as a static keyword on other creatures:
   a creature with shadow can't be blocked by creatures without shadow and can't block
   creatures without shadow (and vice versa). The choice filter must use the creature's
   **current** keyword set. If the chosen creature later loses shadow, the already-made
   choice stays associated with that creature; the shield still applies to its next
   damage event (the "with shadow" gate is checked when the choice is made). This
   interaction should be pinned by a test.
7. **End-of-turn cleanup.** The shield's "this turn" duration ends in the cleanup step
   of the current turn. It does not carry over, even if the turn ends before the chosen
   creature deals damage.

### Choices the seats must expose (H / B)

- **H:** when to activate (usually in response to a damage spell/ability, before it
  resolves), how many times, and which shadow creature to name on each resolution.
- **B:** must use the same activation timing, the same resolution-time choice among
  current shadow creatures, and the same one-event shield. The bot must not name a
  non-shadow creature, must not create a "prevent all damage this turn" bot-only effect,
  and must not choose at activation instead of resolution.
- Neither seat may treat the shield as a trigger, prevent damage to a permanent, or
  reuse a shield after it has prevented one event.

### Edge cases

- No creature with shadow exists: the ability resolves and creates no shield.
- The chosen creature is destroyed in response: the shield remains, but if that
  creature never deals damage, it expires unused.
- The chosen creature loses shadow later: the shield still identifies the chosen object;
  the "with shadow" check happened at choice time.
- The chosen creature deals damage twice: only the first event is prevented; the second
  is dealt normally.
- The chosen creature deals damage to the controller and to another player in one
  event: only the controller's portion is prevented.
- The damage spell is responded to with the Circle: the Circle resolves first, the
  shield exists, then the damage is prevented.
- Damage can't be prevented: the shield does not apply.
- Two shields on the same creature: the first event is prevented by one shield; the
  second event by the other.
- The source is a noncreature source with shadow? Shadow is a creature keyword; the
  card only names creatures. A noncreature source is not a legal choice.
- The controller has hexproof/shroud: irrelevant; the ability does not target.
- The controller is attacked by a shadow creature with trample/lifelink: the damage to
  the controller is prevented; lifelink from that damage is not gained because the
  damage was prevented.
- The chosen creature dies and a token with the same name appears: the new object is not
  the chosen creature.
- End of turn arrives with the shield unused: it expires.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` handles `{1}{W}`; `cardHasKeyword` can match a
  `Shadow` keyword on other creatures.
- **[new]** Generic activated-ability resolver with a mana cost and no tap, usable on
  any seat.
- **[new]** Source-specific, one-event prevention shield with a resolution-time source
  choice and an end-of-turn duration.
- **[new]** Shadow keyword and combat evasion (block/blocked restrictions).
- **[new]** Player damage event and "damage to you" identification.
- **[new]** Replacement-effect ordering (with other prevention effects) and the
  "damage can't be prevented" exclusion.

---

## 1162. Custodi Squire

- **scryfall_id:** `1771d71b-18b1-44dd-b413-4319519b0778`
- **Name:** Custodi Squire (CMM 19, common; Commander Masters)
- **Cost / CMC:** `{4}{W}` / 5
- **Type line:** Creature — Spirit Cleric
- **Colors / identity:** white / `W`
- **P/T:** 3/3
- **Keywords (catalog):** Flying, Will of the council
- **Oracle text:**

  > Flying
  > Will of the council — When this creature enters, starting with you, each player votes for an artifact, creature, or enchantment card in your graveyard. Return each card with the most votes or tied for most votes to your hand.

### What must be implemented

1. **Enter-the-battlefield trigger.** The ability triggers whenever Custodi Squire enters
   the battlefield from any zone (cast, reanimated, blinked, token copy, put onto the
   battlefield), not only when cast. It goes on the stack after entry and can be
   responded to or countered. It does not trigger when the card enters a non-battlefield
   zone.
2. **Will of the council voting.** On resolution, every player votes, **starting with the
   ability's controller**, then in turn order (APNAP order around the table). Each
   player must cast exactly one vote for a card in the **ability controller's**
   graveyard that is an **artifact, creature, or enchantment card**. A player may vote
   for the same card another player voted for. The vote is mandatory when at least one
   legal card exists; a player cannot abstain or vote for an instant, sorcery, land or a
   card in another graveyard.
3. **Candidate set.** The candidates are cards in the ability controller's graveyard
   whose card types include artifact, creature or enchantment. "Card" means the card's
   types, not its current battlefield characteristics. An artifact creature is one card
   and can receive votes once. If the graveyard has no legal card, there are no
   candidates and the trigger resolves doing nothing.
4. **Tally and return.** Count votes per card. Return **each card with the most votes or
   tied for the most votes** to the ability controller's hand, simultaneously. If every
   voted card has the same count, all of them are returned. If one card has the most,
   only that card returns. Returning to hand is not a draw and does not trigger draw
   effects. The cards are returned from the graveyard; they are not cast or put onto the
   battlefield.
5. **Control snapshot.** The trigger's controller is the player who controlled Custodi
   Squire when it entered. That player's graveyard is searched for candidates, and that
   player receives the returned cards, even if Custodi Squire has changed controller or
   left the battlefield before the trigger resolves. If the trigger is copied, the copy
   runs its own vote and returns its own cards (copy controlled by the copy's
   controller).
6. **Flying.** Custodi Squire has flying; the combat layer must enforce it (it can be
   blocked only by flying/reach and can block only flying/reach, absent other effects).

### Choices the seats must expose (H / B)

- **H:** which legal card to vote for on each vote; whether the vote helps or hurts the
  controller.
- **B:** must vote through the same mandatory procedure, with the same candidate filter
  (`artifact, creature, or enchantment card` in the controller's graveyard) and the same
  tally/tie rule. The bot may use its own vote strategy but may not skip its vote, vote
  for an illegal card, or return cards by a bot-only heuristic.
- Neither seat may make the vote optional, let only the controller vote, use another
  player's graveyard, or return cards with fewer than the most votes.

### Edge cases

- Controller's graveyard has no artifact/creature/enchantment card: no candidates, no
  votes, nothing returns.
- Exactly one candidate: every player must vote for it; it returns.
- Three players, each votes for a different card: all three tie at one vote and all
  return.
- One card gets two votes, another gets one: only the two-vote card returns.
- A card is an artifact creature: one card, one vote slot.
- The controller votes first, then opponents in turn order: the outcome is tallied
  simultaneously.
- Custodi Squire is destroyed in response: the trigger still resolves and votes.
- Custodi Squire changes controller before resolution: the original controller's
  graveyard and hand are used.
- A returned card is owned by an opponent but is in the controller's graveyard: it
  returns to the controller's hand, not the owner's.
- The trigger is countered: no vote, no return.
- A copy of the trigger resolves: its own vote and returns.
- Flying attacker is blocked by a non-flying creature: illegal; the combat layer must
  reject it.
- A returned card has flashback or an alternative cast mode: it is now in hand; those
  modes are not usable from hand unless the card says so.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` handles `{4}{W}`; `cardHasKeyword` finds
  `Flying`.
- **[new]** ETB trigger from every entry path, with a control snapshot.
- **[new]** Will of the council voting: turn-order start, mandatory vote, candidate
  filter by card type in one graveyard, duplicate votes, tally, ties, simultaneous
  return to hand.
- **[new]** Graveyard card-type query and multi-card return-to-hand.
- **[new]** Flying/reach combat enforcement.
- **[new]** Seat-order/multiplayer primitives shared by both seats (the bot already has
  multiple opponent seats but no voting).

---

## 1163. Gaze of Justice

- **scryfall_id:** `24d565ec-541d-429e-ab45-58db16c2f41d`
- **Name:** Gaze of Justice (TSP 20, common; Time Spiral)
- **Cost / CMC:** `{W}` / 1
- **Type line:** Sorcery
- **Colors / identity:** white / `W`
- **P/T:** none
- **Keywords (catalog):** Flashback
- **Oracle text:**

  > As an additional cost to cast this spell, tap three untapped white creatures you control.
  > Exile target creature.
  > Flashback {5}{W} (You may cast this card from your graveyard for its flashback cost and any additional costs. Then exile it.)

### What must be implemented

1. **Additional cost paid while casting.** To cast Gaze of Justice, the caster must
   choose **exactly three untapped white creatures they control** and tap them. "White"
   is the creature's current color (layer 5), not color identity; a multicolor creature
   that includes white is white, a colorless creature is not. Tokens count. The creatures
   are chosen as part of paying the cost, not targeted. If the caster controls fewer than
   three untapped white creatures, or cannot legally tap three (for example, "can't
   become tapped"), the spell cannot be cast.
2. **Cost, not effect.** The tap happens at cast time. Countering the spell or fizzling
   it does not untap the creatures. The cost is paid again if the card is cast again
   (including via flashback). Summoning sickness is irrelevant; this is a cost, not a
   `{T}` activated ability. A creature that is also the spell's target can be one of the
   three; it is tapped as a cost and exiled on resolution.
3. **Target and resolution.** `Exile target creature` targets any creature (any
   controller). The target is chosen at cast and rechecked on resolution; if it is
   illegal then, the spell does not resolve and does nothing (the cost is still paid).
   Exile is not destroy: indestructible and regeneration do not stop it. A token exiled
   this way ceases to exist. A commander exiled this way may be moved to the command
   zone by its owner instead; if so it does not change zones to exile.
4. **Flashback.** The card may be cast from its owner's graveyard for `{5}{W}` **and any
   additional costs** — so the three-creature tap is still required. Flashback does not
   grant flash; it is still a sorcery-speed cast (main phase, own turn, empty stack)
   unless another effect grants flash. The card's mana value remains 1 during the
   flashback cast.
5. **Exile instead of graveyard.** When a spell cast via flashback leaves the stack, it
   is exiled instead of being put into its owner's graveyard: on resolution, on being
   countered, and on failing to resolve because its target became illegal. It is never
   returned to the graveyard and cannot be flashed back again. The exile replacement
   applies to the card, not to any copy.
6. **Copies.** A copy of Gaze of Justice is not cast, so it pays no additional cost and
   has no flashback history; if it resolves it exiles its target and then ceases to
   exist (a copy is not a card and is not exiled).
7. **Timing and the stack.** The spell uses the stack and can be countered. The
   additional cost is paid before the spell is on the stack; opponents respond after.
   The spell is a sorcery, so the default cast window is the caster's main phase with an
   empty stack.

### Choices the seats must expose (H / B)

- **H:** whether the caster has three untapped white creatures, which three to tap, the
  exile target, and whether to cast normally or via flashback later.
- **B:** must use the same additional-cost check (three untapped white creatures), the
  same tap selection, the same exile target legality, and the same flashback/exile
  replacement. The bot must not skip the additional cost, use non-white creatures, tap
  fewer than three, or return the card to the graveyard after a flashback cast.
- Neither seat may pay the additional cost with a colorless/non-white creature, treat
  the tap as a triggered/optional effect, or flashback from exile.

### Edge cases

- Fewer than three untapped white creatures: cannot cast, including via flashback.
- Exactly three: all three must be tapped.
- A chosen creature is already tapped: illegal choice; choose another or cannot cast.
- A chosen creature has "can't become tapped": it cannot be used to pay.
- The target becomes illegal in response: the spell fizzles; the three creatures stay
  tapped.
- The spell is countered: the three creatures stay tapped; the card goes to the
  graveyard if cast normally, to exile if cast via flashback.
- The target is indestructible: still exiled.
- The target regenerates: irrelevant; exile is not destroy.
- The target is a token: it is exiled, then ceases to exist.
- The target is a commander: its owner may move it to the command zone instead of exile.
- The target is one of the three tapped creatures: legal; it is tapped then exiled.
- Cast normally and later flashback: first cast goes to graveyard, second cast is
  exiled.
- Flashback cast is countered: the card is exiled, not returned to the graveyard.
- A copy resolves: it exiles its target and ceases to exist; no cost, no flashback
  exile.
- A cost reducer makes `{W}` free: the additional cost still applies.
- A creature changes color after being chosen but before the cost is paid: there is no
  priority window inside payment; the choices must be legal at payment time.

### Shared primitives needed

- **[existing/partial]** `parseManaCostDetailed` handles `{W}` and `{5}{W}`;
  `getTargetingSpec` returns a flat exile spec for the sorcery; `parseCardEffects` tags
  `exile target creature`; `applyEffectsBatch` has a destroy/exile branch.
- **[new]** Additional-cost payment at cast time: tap exactly N untapped creatures
  matching a quality, with a current-color query and a "can't become tapped" check.
- **[new]** Flashback: cast from graveyard for an alternative cost, re-apply additional
  costs, exile-instead-of-graveyard on leave-stack, no re-flashback, timing unchanged.
- **[new]** Exile resolver with token cease-to-exist and commander replacement.
- **[new]** Creature color query (white, multicolor, colorless) and token color.

---

## 1164. Muxus, Goblin Grandee

- **scryfall_id:** `2c716d10-2130-43b7-a939-349d437e1091`
- **Name:** Muxus, Goblin Grandee (JMP 24, rare; Jumpstart)
- **Cost / CMC:** `{4}{R}{R}` / 6
- **Type line:** Legendary Creature — Goblin Noble
- **Colors / identity:** red / `R`
- **P/T:** 4/4
- **Keywords (catalog):** none
- **Oracle text:**

  > When Muxus enters, reveal the top six cards of your library. Put all Goblin creature cards with mana value 5 or less from among them onto the battlefield and the rest on the bottom of your library in a random order.
  > Whenever Muxus attacks, it gets +1/+1 until end of turn for each other Goblin you control.

### What must be implemented

1. **ETB trigger.** "When Muxus enters" triggers on any entry path (cast, reanimation,
   blink, token copy, put onto the battlefield), not only when cast. It goes on the stack
   after entry and can be responded to or countered.
2. **Reveal the top six.** On resolution, reveal the top six cards of the ability
   controller's library simultaneously. If the library has fewer than six cards, reveal
   all of them. Revealed cards are public to all players. If the library is empty, reveal
   nothing and the ability does nothing.
3. **Put the matching cards onto the battlefield.** Put **all** revealed cards that are
   both **Goblin** cards and **creature** cards with **mana value 5 or less** onto the
   battlefield under the ability controller's control. This is mandatory, not a choice.
   - Mana value uses the card's mana cost; an `{X}` in a cost counts as 0 in the library.
   - The card must have the Goblin subtype and the creature card type. A Goblin
     noncreature card and a creature with mana value 6+ stay in "the rest".
   - The cards are put onto the battlefield, not cast. They do not trigger "when you
     cast"; they do trigger their own ETB abilities. They enter with summoning sickness
     unless they have haste.
   - If several enter at once, they enter simultaneously; their ETB triggers are put on
     the stack after Muxus's trigger finishes resolving.
4. **The rest go to the bottom at random.** All revealed cards not put onto the
   battlefield (non-Goblin, noncreature, or mana value 6+) are put on the bottom of the
   library in a **random order**. The player does not choose the order and no player may
   look at it. The random order must come from the engine's shared seeded RNG so H and B
   cannot diverge.
5. **Attack trigger and pump.** "Whenever Muxus attacks" triggers when Muxus is
   **declared as an attacker**. It does not trigger for being put onto the battlefield
   attacking, and it does not trigger when it blocks. On resolution, count **each other
   Goblin the trigger's controller controls** (any permanent with the Goblin subtype,
   excluding Muxus) and give Muxus `+1/+1` for each until end of turn.
   - The count is locked at resolution. Goblins that enter or leave later do not change
     the bonus.
   - The pump is a single continuous layer-7c modification, not counters; it cannot be
     proliferated and does not trigger counter-placement effects.
   - It ends at end of turn, not at end of combat. Multiple attack triggers (extra combat
     phases) stack.
   - If Muxus has left the battlefield before the trigger resolves, the trigger still
     resolves but the pump cannot apply to a permanent that is gone.
6. **Legend rule.** Muxus is legendary. If a player controls two legendary permanents
   named Muxus, that player chooses one to keep and the rest go to the graveyard as a
   state-based action. This matters if the ETB puts a second Muxus onto the battlefield
   (for example, a copy) or if a copy of Muxus is created.

### Choices the seats must expose (H / B)

- **H:** no choice in the reveal/filter (it is mandatory); the only choice is whether to
  attack and which legal attack target. The player does see the revealed cards.
- **B:** must use the same reveal, the same Goblin-creature/mana-value filter, the same
  mandatory put-onto-battlefield, the same engine-random bottom order and the same
  resolution-time Goblin count. The bot must not cherry-pick the bottom order, choose
  which Goblins to put, or count only its own creatures after blocks.
- Neither seat may treat the ETB as a "may", put a mana-value-6 Goblin onto the
  battlefield, or apply the pump as counters.

### Edge cases

- Library has fewer than six cards: reveal all; still apply the filter and random
  bottom.
- Library empty: reveal nothing, put nothing, nothing on the bottom.
- All six are Goblin creatures with mana value ≤ 5: all six enter; nothing goes to the
  bottom.
- None match: all six go to the bottom in a random order.
- A Goblin creature with mana value exactly 5: enters.
- A Goblin creature with mana value 6+: goes to the bottom.
- A Goblin noncreature card: goes to the bottom.
- A non-Goblin creature with mana value ≤ 5: goes to the bottom.
- An `{X}` spell in the revealed cards: its mana value counts `X = 0`, so it can be ≤ 5.
- A revealed Goblin has an ETB (for example, another Lord or a token maker): its ETB
  triggers after Muxus's trigger.
- A revealed legendary Goblin and another copy already controlled: legend rule SBA.
- Muxus's ETB puts a second Muxus onto the battlefield: legend rule; choose one.
- The ETB is countered: no reveal, no puts, no bottom.
- Muxus leaves in response to its ETB: the trigger still resolves; the cards are put
  onto the battlefield under the original controller.
- Muxus attacks alone with no other Goblins: +0/+0.
- Muxus attacks with one other Goblin: +1/+1.
- A Goblin token is also a Goblin permanent: it counts.
- A Goblin enters after the pump trigger resolves: no change.
- Muxus changes controller before the attack trigger resolves: the original controller
  counts their Goblins and the pump applies to Muxus (the same object).
- Extra combat: a second attack trigger adds another +N/+N; both end at end of turn.
- Muxus is destroyed in response to the attack trigger: the trigger resolves but the
  pump cannot apply.

### Shared primitives needed

- **[existing/partial]** `parseManaCostDetailed`/`getManaCostTotal` can compute a
  card's mana value; `isPermanentCard` and the card/type text can identify creatures;
  `trigger-stack` can order the triggers. `parseCardEffects` does not tag the reveal,
  the put-onto-battlefield or the pump.
- **[new]** Reveal top N with a per-seat visibility model.
- **[new]** Subtype query (Goblin) plus mana-value filter on cards in a hidden zone.
- **[new]** Put matching cards onto the battlefield simultaneously, with ETB triggers.
- **[new]** Engine-owned random bottom ordering.
- **[new]** Attack trigger with a resolution-time dynamic count and a layer-7c pump
  until end of turn.
- **[new]** Legend-rule state-based action.

---

## 1165. Murasa

- **scryfall_id:** `46daa243-7c4e-4b0c-8ec2-e70cba8e72c3`
- **Name:** Murasa (OPCA 53, common; Planechase Anthology Planes)
- **Cost / CMC:** none / 0 (plane card; it cannot be cast)
- **Type line:** Plane — Zendikar
- **Colors / identity:** colorless / none
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Whenever a nontoken creature enters, its controller may search their library for a basic land card, put it onto the battlefield tapped, then shuffle.
  > Whenever chaos ensues, target land becomes a 4/4 creature that's still a land.

### What must be implemented

1. **Plane card lifecycle.** Murasa is a Planechase plane, not a spell. It starts in the
   planar deck and is turned face up in the command zone as the current plane. It has no
   mana cost and is never cast. Its abilities function while it is the current plane. If
   Planechase is not in scope, the card must be excluded by an explicit format flag; it
   may not be silently ignored.
2. **Nontoken-creature trigger.** Trigger whenever a **nontoken creature enters** the
   battlefield under **any player's** control (independent of who controls the plane).
   Tokens do not trigger it. Entry can be from any zone and any path (cast, reanimation,
   blink, put onto the battlefield). The creature's controller is the player who may
   search; the trigger's source is the plane, not that player.
3. **Optional search and shuffle.** On resolution, the entering creature's controller
   may search **their** library for a **basic land card**, put it onto the battlefield
   **tapped** under their control, then shuffle their library.
   - Basic land cards include Plains, Island, Swamp, Mountain, Forest and Wastes.
   - The choice to search is optional; if they search and find nothing, they still
     shuffle. If they decline, nothing happens.
   - This is not a land drop; it is put onto the battlefield, not played, so the
     one-land-per-turn rule does not apply. It enters tapped regardless of its own
     abilities.
   - If the search or the shuffle is replaced/redirected, the replacement applies.
4. **Chaos trigger.** "Whenever chaos ensues" triggers when the planar die is rolled and
   the chaos symbol results. The chaos ability targets **one land** (any controller's,
   including the plane controller's). On resolution, if the target is still a land on the
   battlefield, it becomes a **4/4 creature that's still a land**.
   - Layer 4: add the creature card type; keep land and any other card types and
     subtypes.
   - Layer 7b: set base power and toughness to 4/4; counters and other layer-7c
     modifications apply afterward. It gains no creature subtypes and no colors.
   - The effect is a continuous effect. Under the Planechase variant its duration is
     tied to the plane's presence; it ends when the plane leaves the command zone, not
     at end of turn (this duration rule must be checked against the variant being
     supported and pinned by a test).
   - The land does not "enter" when it becomes a creature, so no ETB triggers. It can
     attack/block; summoning sickness is based on how long that permanent has been under
     its controller's control, not on when it became a creature.
5. **Target legality.** The chaos target is chosen when the trigger is put on the stack
   and must be a land at activation. If it leaves the battlefield or stops being a land
   before resolution, the ability does not resolve. If it is a land creature already, it
   still becomes 4/4 base (redundant if already 4/4).
6. **No mana cost / no cast.** Murasa cannot be cast, has no mana value in play, and is
   not a permanent on the battlefield; the stack and cast machinery must not accept it
   as a spell.

### Choices the seats must expose (H / B)

- **H:** whether to search on each nontoken entry, which basic land to find, and which
  land to target with a chaos trigger.
- **B:** must use the same optional search (with the same basic-land filter and tapped
  entry), the same shuffle, the same chaos event and the same layer-4/7b type change.
  The bot must not get an unconditional land, search for a nonbasic, put the land in
  untapped, or treat the 4/4 as a temporary pump.
- Neither seat may trigger on a token, search another player's library, or skip the
  shuffle.

### Edge cases

- A token creature enters: no trigger.
- A nontoken creature enters under an opponent's control: that opponent may search.
- A creature enters during another player's turn: the creature's controller searches.
- The controller declines the search: nothing happens.
- The controller searches and finds no basic land: they shuffle anyway.
- The found land is Wastes: legal (a basic land card).
- The found land enters tapped even if it has "enters untapped".
- A nontoken creature enters and immediately dies: it still entered; the trigger fires.
- Multiple nontoken creatures enter at once: one trigger per creature, each with its own
  search.
- The chaos trigger targets a land that is already a creature: it becomes 4/4 base.
- The target land is destroyed in response: the ability does not resolve.
- The target land stops being a land in response (for example, an effect removes its
  types): illegal target; the ability does not resolve.
- The land is a token: legal; it becomes a 4/4 creature that is still a land; if it
  leaves, it ceases to exist.
- The land has +1/+1 counters: they apply after the 4/4 base set.
- The land has an anthem: layer 7c applies after 7b.
- The land entered this turn and becomes a creature: it is summoning sick.
- The land has been controlled since a previous turn: it can attack immediately.
- The plane leaves the command zone: the 4/4 effect ends (per the Planechase variant).
- Murasa is somehow put onto the battlefield: it is not a permanent spell; it has no
  mana cost and no cast permission.

### Shared primitives needed

- **[partial]** `land-search` models a basic-land search and a put-onto-battlefield-tapped
  destination for two specific cards, but not "any player may search", not an optional
  search, and not a plane-source trigger.
- **[new]** Planechase framework: planar deck, current-plane command-zone object, planar
  die and "chaos ensues" event, plane-ability triggers that are not tied to a
  battlefield permanent.
- **[new]** Triggered ability whose source is a non-permanent card in the command zone.
- **[new]** Optional search owned by the entering creature's controller, with shuffle.
- **[new]** Continuous type-changing effect: layer 4 add creature, layer 7b set base
  P/T to 4/4, retain land and other types, duration tied to the plane.
- **[new]** Summoning-sickness tracking based on control history, not creature-entry
  history.
- **[new]** Land type query and "still a land" preservation.

---

## 1166. Teferi, Temporal Archmage

- **scryfall_id:** `368c6e60-804c-447c-bc2b-ac9dc4cab5e7`
- **Name:** Teferi, Temporal Archmage (CMM 125, rare; Commander Masters)
- **Cost / CMC:** `{4}{U}{U}` / 6
- **Type line:** Legendary Planeswalker — Teferi
- **Colors / identity:** blue / `U`
- **Loyalty:** 5
- **Keywords (catalog):** none (the Oracle text contains the commander permission)
- **Oracle text:**

  > +1: Look at the top two cards of your library. Put one of them into your hand and the other on the bottom of your library.
  > −1: Untap up to four target permanents.
  > −10: You get an emblem with "You may activate loyalty abilities of planeswalkers you control on any player's turn any time you could cast an instant."
  > Teferi, Temporal Archmage can be your commander.

### What must be implemented

1. **Planeswalker entry and loyalty.** Teferi enters the battlefield with five loyalty
   counters. He can be cast from hand for `{4}{U}{U}` (or from the command zone if he is
   the deck's commander, with commander tax). He is legendary: the legend rule applies.
   A copy or token copy enters with loyalty equal to its printed loyalty (or as modified
   by the copy effect).
2. **Loyalty-ability framework.**
   - Loyalty abilities are activated only as a sorcery by default: the controller's main
     phase, their turn, an empty stack, and priority.
   - Only **one loyalty ability of this permanent** may be activated per turn, regardless
     of which ability or how the permanent changed controller.
   - The loyalty cost is paid on activation: `+1` adds one, `−1` removes one, `−10`
     removes ten. The permanent must have at least that many loyalty counters to activate
     a negative ability. Reaching 0 puts it into its owner's graveyard as a state-based
     action **after** the ability is on the stack; the ability still resolves.
   - Damage to Teferi removes loyalty counters. At 0 he is put into the graveyard as a
     state-based action (indestructible does not stop this). Combat damage to a
     planeswalker is not life loss to its controller. He can be attacked; if he leaves
     before combat damage, the attacker was attacking him, not the player, and deals no
     damage to the player.
   - The ability is still paid if it is countered (for example, by Stifle).
3. **`+1`: look, choose, bottom.** The controller looks at the top two cards of their
   library (hidden from opponents). Put one of them into their hand and the other on the
   bottom of their library.
   - This is **not a draw**: it does not trigger "whenever you draw", is not stopped by
     "you can't draw cards", and is not replaced by draw replacements.
   - With exactly one card in the library, look at it and put it into hand; there is no
     "other". With zero cards, the ability does nothing.
   - The hand/bottom split is chosen at resolution. The bottom card is hidden.
4. **`−1`: untap up to four target permanents.** Choose 0–4 target permanents (distinct,
   any controller's, any permanent type, including Teferi himself) when the ability is
   put on the stack. On resolution, untap each still-legal target; an illegal target is
   skipped. Untapping is an effect, not a cost; untapping a tapped permanent is legal,
   and untapping a creature already in combat does not remove it from combat. With zero
   targets the ability still resolves.
5. **`−10`: emblem.** Create an emblem in the command zone controlled by the ability's
   controller. The emblem is not a permanent and cannot be destroyed or targeted. It
   grants its controller permission to activate loyalty abilities of planeswalkers they
   control on any player's turn any time they could cast an instant.
   - This replaces the default sorcery timing only; it does **not** lift the
     one-loyalty-ability-per-turn-per-permanent limit.
   - "Any time you could cast an instant" means the player needs priority; the stack may
     be nonempty and the turn may be anyone's.
   - The permission follows control: if the player loses control of a planeswalker, it
     no longer applies to it. It applies to planeswalkers that enter later.
   - The emblem persists after Teferi leaves. Multiple emblems are redundant.
   - If `−10` brings Teferi to 0, he is put into the graveyard as a state-based action
     after the emblem is created; the emblem remains.
6. **Commander designation.** "Can be your commander" is a deck-building permission. If
   used as a commander, Teferi starts in the command zone, is cast with commander tax,
   and commander damage is tracked. It changes nothing else in-game. A non-commander
   Teferi in a normal game simply follows the planeswalker rules.

### Choices the seats must expose (H / B)

- **H:** which loyalty ability to activate (only one per turn), the timing (sorcery by
  default; instant with the emblem), the `+1` hand/bottom split, the `−1` targets, and
  whether to use Teferi as the commander.
- **B:** must use the same loyalty timing and once-per-turn gate, the same loyalty costs
  and 0-loyalty SBA, the same `+1` non-draw choice, the same up-to-four target legality
  and the same emblem permission. The bot must not treat `+1` as a draw, ignore the
  once-per-turn limit, or activate at sorcery speed when the emblem is active (or vice
  versa).
- Neither seat may pay a loyalty cost it cannot afford, activate two loyalty abilities
  in one turn, or apply the emblem to planeswalkers it does not control.

### Edge cases

- Teferi enters with five loyalty; can activate the turn he enters (no summoning
  sickness).
- `+1` with two cards: one to hand, one to bottom, chosen by the controller.
- `+1` with one card: it goes to hand.
- `+1` with an empty library: nothing.
- `+1` is not a draw: "whenever you draw" does not trigger; "can't draw" does not stop
  it.
- `−1` with zero targets: legal.
- `−1` targets a permanent that leaves in response: skip it; other targets untap.
- `−1` targets a creature: untapping does not remove it from combat.
- `−1` targets the same permanent twice: illegal; targets must be distinct.
- `−10` at 10+ loyalty: create the emblem, then Teferi is put into the graveyard as an
  SBA if he reaches 0; the emblem stays.
- `−10` with the emblem already present: redundant.
- Emblem active: Teferi can activate a loyalty ability on an opponent's turn at instant
  speed, but only one per turn.
- Emblem active and Teferi is at 5: he can `+1` on an opponent's turn.
- The loyalty ability is countered (Stifle): the loyalty cost is still paid.
- Damage to Teferi removes loyalty; at 0 he is put into the graveyard, not destroyed.
- Teferi is attacked: if he leaves before combat damage, the attacker deals no damage to
  the player.
- Two Teferis: legend rule.
- Teferi as commander: command zone, commander tax, commander damage; no other change.
- A copy of Teferi: enters with loyalty, no commander designation unless the copy effect
  says so.
- An effect that says "you can't activate loyalty abilities": the emblem does not
  override that prohibition; it only changes timing.

### Shared primitives needed

- **[existing/partial]** `parseManaCostDetailed` handles `{4}{U}{U}`;
  `getInitialBattlefieldCounters` seeds a planeswalker's numeric `counters` from
  `loyalty`; the table's damage branch decrements loyalty on `counters`. There is no
  loyalty-ability timing, once-per-turn gate, emblem or attacking-planeswalker model.
- **[new]** Planeswalker framework: loyalty counters, sorcery timing, one ability per
  turn per permanent, loyalty costs, 0-loyalty SBA, damage/attack handling, legend rule.
- **[new]** "Look at the top N" hidden-information action that is not a draw, with a
  hand/bottom split.
- **[new]** Untap up to four target permanents, with per-target partial resolution.
- **[new]** Emblem object in the command zone and a static permission effect on
  loyalty-activation timing.
- **[new]** Commander designation and a planeswalker-legal commander.
- **[new]** Damage-to-planeswalker and attacking-a-planeswalker combat model.

---

## 1167. Mercurial Pretender

- **scryfall_id:** `b3160d28-230d-4bce-9050-6ab5895302ee`
- **Name:** Mercurial Pretender (M15 68, rare; Magic 2015)
- **Cost / CMC:** `{4}{U}` / 5
- **Type line:** Creature — Shapeshifter
- **Colors / identity:** blue / `U`
- **P/T:** 0/0
- **Keywords (catalog):** none
- **Oracle text:**

  > You may have this creature enter as a copy of a creature you control, except it has "{2}{U}{U}: Return this creature to its owner's hand."

### What must be implemented

1. **Optional "enter as a copy" replacement.** As Mercurial Pretender enters the
   battlefield, its controller may choose one **creature they control**. If they do, it
   enters as a copy of that creature, except it also has the printed activated ability
   `{2}{U}{U}: Return this creature to its owner's hand.` If they decline, or control no
   creature, it enters as a 0/0 blue Shapeshifter and is put into its owner's graveyard
   by the 0-toughness state-based action unless something else raises its toughness.
   The choice is a replacement effect made as it enters; it is not a target and cannot be
   responded to separately.
2. **Copiable values.** The copy uses the chosen creature's copiable values: name, mana
   cost, mana value, colors, card types, subtypes, supertypes, abilities (including
   keyword and triggered abilities), power/toughness, and loyalty if applicable. It does
   **not** copy counters, marked damage, attachments, tapped/untapped status, control, or
   temporary "until end of turn" effects. If the chosen creature is itself a copy, copy
   its current copiable values.
3. **Added ability.** The copy has all copied abilities **plus** the activated ability
   `{2}{U}{U}: Return this creature to its owner's hand.` The ability uses the stack, can
   be activated any time its controller has priority, and returns the card to its
   **owner's** hand (not its controller's). It does not target, so protection/shroud/
   hexproof are irrelevant to it. If the card is a copy of a token, it is still a card
   (a copy of a token is not a token) and returns to hand normally; if it is a token for
   another reason, it would cease to exist instead, but this card's own copy is a card.
4. **ETB abilities of the copy.** Because the copy enters with the chosen creature's
   abilities, any "when this creature enters" abilities it copied trigger. The copy
   enters as the chosen permanent's characteristics; it is one object.
5. **Legend rule.** If the chosen creature is legendary and its controller controls the
   original too, the controller controls two legendary permanents with the same name and
   chooses one to keep; the other goes to the graveyard as a state-based action. This is
   a common outcome when copying a legendary creature you control.
6. **Copy is a snapshot.** Once it has entered, later changes to the chosen creature do
   not change Mercurial Pretender. The copy's characteristics are fixed by the copy
   effect (subject to later continuous effects on the new object).
7. **Timing and countering.** Mercurial Pretender is a creature spell; it can be
   countered before it enters, in which case no copy choice is made. If it enters by a
   non-cast effect (reanimation, blink), the replacement still applies and a new copy
   choice is made.

### Choices the seats must expose (H / B)

- **H:** whether to copy, which creature they control to copy (including a legendary
  creature, accepting the legend rule), and when to activate the bounce ability.
- **B:** must use the same optional copy replacement, the same copiable-values function,
  the same added ability and the same legend-rule handling. The bot must not treat the
  card as a fixed 0/0, invent a stat line, or forget the added bounce ability.
- Neither seat may copy a creature it does not control, copy counters/damage/attachments,
  or apply the added ability as a keyword.

### Edge cases

- No creature controlled: it enters as a 0/0 and dies as an SBA.
- Declines to copy while controlling creatures: same 0/0 death unless buffed.
- Copies a 3/3: enters as a 3/3 with the copied abilities plus the bounce ability.
- Copies a legendary creature already controlled: legend rule; choose one to keep.
- Copies a creature with an ETB: the ETB triggers.
- Copies a creature with a characteristic-defining P/T (`*/*`): the copy's P/T uses the
  CDA.
- Copies a token creature: the copy is a card, not a token; it returns to hand normally.
- Copies a creature that is also a planeswalker: it copies the planeswalker types and
  loyalty; it enters with loyalty counters, and the bounce ability still applies.
- Copies a creature with "can't be returned to its owner's hand" or "can't leave the
  battlefield": the bounce ability may be prevented.
- Copies a creature with shroud/hexproof: the copy has it; the bounce ability does not
  target, so it still works.
- The chosen creature is removed in response to the entry: there is no window between the
  choice and entry; the copy uses the values it had.
- The spell is countered: no entry, no copy.
- It is blinked: it re-enters and makes a new copy choice.
- The bounce ability is activated: the card returns to its owner's hand; if it changed
  controller, it still goes to the owner.
- The bounce ability is countered: it stays on the battlefield.
- A copy of Mercurial Pretender copies one of your creatures: the new copy is a separate
  object with its own bounce ability.

### Shared primitives needed

- **[existing/partial]** `parseManaCostDetailed` handles `{4}{U}`; `isPermanentCard` and
  the type text identify creatures; `isPlaneswalker` classifies. `parseCardEffects` does
  not tag the copy or the bounce ability.
- **[new]** Copy engine: layer-1 copiable values, optional self-replacement "enter as a
  copy", copied abilities (including ETB), added activated ability, non-copying of
  counters/damage/attachments, and snapshot semantics.
- **[new]** Legend-rule state-based action.
- **[new]** 0-toughness state-based action and buff ordering.
- **[new]** Generic activated ability with a mana cost that returns its own card to its
  owner's hand.
- **[new]** Copy-of-a-token-is-not-a-token handling and zone behavior.

---

## 1168. Master of Waves

- **scryfall_id:** `14cd5387-c6aa-4430-8edb-05da6b4e2ff5`
- **Name:** Master of Waves (DDT 1, mythic; Duel Decks: Merfolk vs. Goblins)
- **Cost / CMC:** `{3}{U}` / 4
- **Type line:** Creature — Merfolk Wizard
- **Colors / identity:** blue / `U`
- **P/T:** 2/1
- **Keywords (catalog):** Protection
- **Oracle text:**

  > Protection from red
  > Elemental creatures you control get +1/+1.
  > When this creature enters, create a number of 1/0 blue Elemental creature tokens equal to your devotion to blue. (Each {U} in the mana costs of permanents you control counts toward your devotion to blue.)

### What must be implemented

1. **Protection from red (full DEBT).** Master of Waves has protection from red, which
   means four separate things and must be enforced in one shared resolver:
   - **D**amage: all damage that would be dealt to it by red sources is prevented.
   - **E**nchant/equip: red Auras can't enchant it and red Equipment can't be attached to
     it; an already-attached red Aura is put into the graveyard as a state-based action,
     and an already-attached red Equipment becomes unattached.
   - **B**lock: red creatures can't block it; it can still block red creatures.
   - **T**arget: it can't be targeted by red spells or abilities.
   Protection is not hexproof: it applies regardless of who controls the source. It does
   not stop non-targeting, non-damage effects such as "destroy all creatures" or
   "all creatures get −1/−1". It uses the source's current color.
2. **Static anthem.** `Elemental creatures you control get +1/+1` is a continuous
   layer-7c effect from Master of Waves that applies to all Elemental creatures its
   controller controls, including the tokens it creates. It is recomputed when control,
   types or the battlefield change; it ends immediately if Master of Waves leaves the
   battlefield or changes controller (then it buffs the new controller's Elementals).
   It is not a counter and cannot be proliferated.
3. **ETB: devotion to blue tokens.** On entry, the trigger creates a number of **1/0
   blue Elemental creature tokens** equal to the controller's **devotion to blue** at
   resolution.
   - Devotion to blue counts each blue mana symbol in the mana costs of **permanents you
     control**. Master of Waves itself contributes one `{U}`. Hybrid and phyrexian
     symbols that contain blue count as one blue symbol. Tokens usually have no mana
     cost and contribute nothing. It is not color identity.
   - The count is evaluated at resolution. If Master of Waves leaves before the trigger
     resolves, it no longer contributes; the trigger still resolves and creates tokens
     under the original controller.
   - The tokens are created simultaneously, under the trigger controller's control.
4. **1/0 tokens and the anthem.** The tokens have base toughness 0. The anthem applies
   immediately as a continuous effect, so at the next state-based-action check the tokens
   are 2/1 (or larger with more anthems) and survive. If Master of Waves is gone by the
   time the tokens are created (or its anthem is removed), the tokens are 1/0 and are put
   into the graveyard as a 0-toughness SBA immediately. The engine must apply layer 7c
   before checking 0 toughness; it may not simply create "2/1 tokens" or skip the
   anthem.
   - Multiple Masters: each anthem stacks and each ETB creates its own token count.
   - The tokens are Elementals, so each Master's anthem also buffs the other Master's
     tokens.
5. **Token characteristics.** The tokens are blue, Elemental, creature, 1/0, with no
   abilities and no mana cost. They are tokens (not cards), so leaving the battlefield
   makes them cease to exist. They can attack/block and are summoning sick unless they
   have haste (they do not).
6. **Trigger and stack.** The ETB is a triggered ability, not a synchronous entry
   effect. It goes on the stack after Master of Waves enters and can be responded to or
   countered. If it is countered, no tokens. If Master of Waves leaves in response, the
   trigger still resolves.

### Choices the seats must expose (H / B)

- **H:** whether to cast, how to attack/block with protection, and how to use the
  tokens.
- **B:** must use the same protection DEBT, the same anthem recomputation, the same
  devotion count and the same 1/0-base token creation. The bot must not create a fixed
  number of tokens, create "2/1" tokens directly, skip the 0-toughness check, or let red
  damage/targets/blockers through.
- Neither seat may treat protection as hexproof only, apply the anthem only to tokens
  (it applies to all Elemental creatures), or count color identity instead of mana
  symbols.

### Edge cases

- Devotion to blue is 1 (Master alone): one token.
- Devotion to blue is 3: three tokens.
- A hybrid `{U/R}` permanent counts one toward blue devotion.
- A phyrexian `{U/P}` permanent counts one toward blue devotion.
- A token permanent with no mana cost adds 0 to devotion.
- A permanent with `{U}` in its cost but no blue color? Mana symbols determine color, so
  it is blue; it counts.
- The ETB resolves with the anthem active: tokens are 2/1 and survive.
- Master leaves before the ETB resolves: tokens are created (devotion recalculated
  without Master) and die as 1/0.
- Another Master is on the battlefield: its anthem still saves the tokens.
- Two Masters: +2/+2 and two token batches.
- The ETB trigger is countered: no tokens.
- The tokens are created and then an anthem is removed: they become 1/0 and die as an
  SBA.
- A red removal spell targets Master: illegal (protection from red).
- A red creature blocks Master: illegal (can't be blocked by red).
- Master blocks a red creature: legal; damage from the red creature to Master is
  prevented.
- A red source deals noncombat damage to Master: prevented.
- "Destroy all creatures": Master is destroyed (no target, no damage); protection does
  not help.
- "All creatures get −2/−2": applies; protection does not stop it.
- A red Aura is already attached when protection is gained: the Aura is put into the
  graveyard as an SBA.
- A red Equipment is already attached: it becomes unattached.
- A colorless Equipment: still legal.
- The tokens are Elementals, so they get the anthem; a non-Elemental creature does not.
- The tokens leave the battlefield: they cease to exist.
- The devotion count is locked when the trigger resolves; later permanents do not add
  tokens.

### Shared primitives needed

- **[existing/partial]** `parseManaCostDetailed` handles `{3}{U}`; `cardHasKeyword`
  finds `Protection` in the keywords field but does not parse "from red";
  `getEffectiveCreaturePower` uses one numeric counter; `buildTokenCard` only builds a
  Treasure and a white 1/1 Spirit Soldier; `parseCardEffects` would mis-tag the token
  text as one token.
- **[new]** Full protection (DEBT) with a quality and source-color checks, including
  attachment SBA and damage prevention.
- **[new]** Static anthem (layer 7c) with dynamic "you control" recomputation and
  stacking from multiple sources.
- **[new]** Devotion counting from mana symbols of permanents, including hybrid and
  phyrexian symbols.
- **[new]** Token creation with base P/T, colors, types and no abilities, plus layer
  application before the 0-toughness SBA.
- **[new]** State-based-action batch ordering (0 toughness vs. anthem).
- **[new]** ETB trigger with resolution-time count.

---

## 1169. Recuperate

- **scryfall_id:** `a5945397-0906-48dd-80d1-c65bfa2b31a6`
- **Name:** Recuperate (SCG 21, common; Scourge)
- **Cost / CMC:** `{3}{W}` / 4
- **Type line:** Instant
- **Colors / identity:** white / `W`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Choose one —
  > • You gain 6 life.
  > • Prevent the next 6 damage that would be dealt to target creature this turn.

### What must be implemented

1. **Modal spell, exactly one mode.** As part of casting, the controller chooses
   **exactly one** of the two modes. The spell cannot choose zero modes and cannot choose
   both. Mode 2 requires a legal creature target at cast time; if none exists, mode 2
   cannot be chosen and mode 1 is the only option. Mode 1 has no target.
2. **Mode 1: gain 6 life.** On resolution, the spell's controller gains 6 life.
   - This is one life-gain event. It is not damage and not lifelink.
   - "You can't gain life" prevents it; life-gain replacements apply ("if you would gain
     life, gain twice that much" → 12; "instead draw that many" → draw 6, no life).
   - "Whenever you gain life" triggers once for the six-life event and sees the amount
     after replacements.
3. **Mode 2: prevention shield.** On resolution, create a prevention effect on the
   target creature that prevents the **next 6 damage** that would be dealt to it this
   turn.
   - It is a numeric budget, not "prevent the next damage event" and not a flat
     toughness boost. It can apply across multiple damage events: 4 damage → 4 prevented
     (2 left); 4 more → 2 prevented (budget exhausted), 2 dealt; further damage is dealt
     normally.
   - If one event deals more than the remaining budget (for example, 10 damage with 6
     left), 6 is prevented and the excess is dealt, which can kill the creature.
   - It lasts until end of turn (cleanup) and applies only to damage dealt to that
     creature. If the creature leaves the battlefield, the shield has no subject; a new
     object with the same name is not affected.
   - It is a replacement effect, not a trigger. It does not target after resolution.
     The affected creature's controller chooses the order of competing prevention
     effects. "Damage can't be prevented" makes it inapplicable.
   - If the target becomes illegal on resolution, mode 2 does nothing (the spell does
     not resolve). Because the other mode was not chosen, nothing happens.
4. **Timing.** Recuperate is an instant and can be cast any time the caster has priority.
   The shield must exist before the damage event; casting it in response to a damage
   spell/ability and letting it resolve first is the normal use.
5. **Target legality and color.** The target may be any creature, any controller. The
   spell is white, so a creature with protection from white is an illegal target for
   mode 2 (protection is not controller-relative), and hexproof/shroud apply as usual.
   The prevention itself does not target.
6. **Mode copy behavior.** If the spell is copied, the copy has the chosen mode; a copy
   is not cast, so the mode is fixed by the copy effect. The copy's target is chosen as
   the copy is put on the stack (unless the copy effect says otherwise).

### Choices the seats must expose (H / B)

- **H:** which mode to choose, the creature target for mode 2, and when to cast (before
  the damage event).
- **B:** must use the same exactly-one mode chooser, the same target legality, the same
  six-life event and the same six-damage prevention budget. The bot must not always
  choose life, apply a flat "prevent all damage", or prevent damage already dealt.
- Neither seat may choose both modes, choose mode 2 without a legal target, or treat the
  prevention as a toughness boost.

### Edge cases

- Only mode 1 chosen: gain 6 life; no target.
- Only mode 2 chosen with a legal creature: shield 6.
- Mode 2 target becomes illegal in response: the spell does not resolve; no shield.
- The target is a creature with protection from white: illegal target.
- The target has hexproof and the caster is an opponent: illegal target.
- The target is already untapped/tapped: irrelevant.
- The creature takes 4 damage: 4 prevented, 2 left.
- The creature takes 6 damage: all 6 prevented, budget exhausted.
- The creature takes 10 damage: 6 prevented, 4 dealt.
- Two Recuperates on the same creature: two separate 6-damage budgets; order chosen by
  the creature's controller.
- The creature leaves the battlefield: the shield no longer applies.
- The creature is blinked and returns: new object; the shield does not apply.
- "Damage can't be prevented": the shield does not apply.
- The damage is from a source with protection from white: protection is about the target,
  not the shield; the shield applies to damage to the creature.
- The caster has "can't gain life": mode 1 gains nothing; mode 2 is unaffected.
- A life-gain replacement doubles the gain: gain 12.
- A life-gain replacement replaces the gain with a draw: no life, draw 6.
- The spell is countered: no mode effect.
- A copy with mode 2: its own target and its own 6-damage budget.
- A copy of mode 1: gain 6 for the copy's controller (the copy's controller is the
  player who put the copy on the stack, per the copy effect).
- The shield is created after damage was already dealt this turn: it only affects future
  damage.
- End of turn arrives with budget left: it expires.

### Shared primitives needed

- **[existing/partial]** `parseManaCostDetailed` handles `{3}{W}`; `parseCardEffects`
  tags `gain 6 life`; `getTargetingSpec` returns `null` for this card because the
  prevention wording does not match its damage pattern; `applyEffectsBatch` has a flat
  `gain_life` branch but no prevention.
- **[new]** Modal-spell engine with exactly-one semantics and per-mode targets.
- **[new]** Numeric prevention shield ("the next N damage this turn") as a replacement
  effect, with a multi-event budget, end-of-turn cleanup, ordering with other prevention
  effects and a "damage can't be prevented" exclusion.
- **[new]** Life-gain event with "can't gain life" and replacement handling.
- **[new]** Target legality by spell color (protection from white) and hexproof/shroud.

---

## 1170. Nightdrinker Moroii

- **scryfall_id:** `ce043cba-aea4-4156-b1d0-545eda06c400`
- **Name:** Nightdrinker Moroii (MKM 96, uncommon; Murders at Karlov Manor)
- **Cost / CMC:** `{3}{B}` / 4
- **Type line:** Creature — Vampire
- **Colors / identity:** black / `B`
- **P/T:** 4/2
- **Keywords (catalog):** Flying, Disguise
- **Oracle text:**

  > Flying
  > When this creature enters, you lose 3 life.
  > Disguise {B}{B} (You may cast this card face down for {3} as a 2/2 creature with ward {2}. Turn it face up any time for its disguise cost.)

### What must be implemented

1. **Two casting modes.** Nightdrinker Moroii may be cast:
   - **face up** for its mana cost `{3}{B}`, entering face up as a 4/2 black Vampire
     with flying; or
   - **face down** for `{3}` as a face-down spell/permanent: a colorless 2/2 creature
     with no name, no other card types, no abilities and **mana value 0**, plus **ward
     {2}**.
   Both are normal spell casts: they use the stack and can be countered.
2. **Face-down characteristics.** While face down, the permanent is a 2/2 colorless
   creature with no name, no types other than creature, no colors, no mana cost and no
   abilities except ward {2}. It does not have flying, and its ETB ability is not active.
   It can attack/block as a 2/2, is subject to summoning sickness normally, and can be
   targeted by anything that can target a colorless creature.
3. **Turn face up (disguise special action).** Its controller may turn it face up any
   time they have priority by paying the disguise cost `{B}{B}`. This is a special
   action, not an activated ability: it does not use the stack and cannot be responded
   to (players get priority afterward). It can be done on any player's turn. When it
   turns face up it becomes a 4/2 black Vampire with flying (and loses ward {2} unless
   another effect grants it).
   - Paying the disguise cost is a cost; it cannot be paid with life or an alternative
     unless another effect allows it.
   - Turning face up does **not** cause the creature to "enter", so the ETB does not
     trigger.
   - If the card is in a face-down state from another source (for example, manifest),
     the turn-up rules are that source's, and the permanent may not have ward {2}; the
     engine must track why it is face down.
4. **Ward {2}.** While face down (disguise), the permanent has ward {2}: whenever it
   becomes the target of a spell or ability an **opponent** controls, that spell/ability
   is countered unless that player pays `{2}`. Ward is a triggered ability and uses the
   stack; the payer chooses on resolution of the ward trigger. If the permanent turns
   face up before the ward trigger resolves, the trigger still resolves and the payment
   is still required (the trigger was created when the permanent had ward); this edge
   should be pinned by a test.
5. **ETB: lose 3 life (face up only).** When Nightdrinker Moroii enters the battlefield
   **face up**, its controller loses 3 life.
   - It triggers on any face-up entry path: cast face up, reanimated face up, blinked,
     token copy, put onto the battlefield face up.
   - It does **not** trigger when the card is cast face down and enters face down, and
     it does **not** trigger when the face-down permanent is turned face up later.
   - Life loss is not damage: damage prevention does not stop it, "can't lose life"
     does, and "whenever you lose life" triggers fire. It is one three-life event.
   - If the controller is at 3 or less life, they lose the life, the trigger finishes
     resolving, and then state-based actions end the game.
6. **Flying.** Once face up, it has flying; the combat layer must enforce it. While face
   down it does not fly.
7. **Zone changes and reveal.** When a face-down permanent leaves the battlefield, its
   card is revealed and goes to its owner's graveyard/exile face up. A countered
   face-down spell is revealed and goes to its owner's graveyard face up. The face-down
   status never persists in a non-battlefield zone.
8. **Mana value 0.** A face-down spell and a face-down permanent have mana value 0.
   Counter/removal effects that check mana value see 0, not 4. A copy of the face-down
   permanent is a 2/2 colorless creature with ward {2}, not a copy of the face-up card
   (unless the copy effect says otherwise).

### Choices the seats must expose (H / B)

- **H:** whether to cast face up or face down, when to pay `{B}{B}` to turn it face up,
  what to target/attack/block with it, and how to use ward {2}.
- **B:** must use the same two casting modes, the same face-down 2/2/w-
   ward {2}/mana-value-0 characteristics, the same turn-face-up special action and cost,
  and the same face-up-only ETB. The bot must not treat it as a vanilla 4/2, skip the
  disguise branch, or trigger the ETB on turn-up.
- Neither seat may cast it face down for its normal cost, apply flying while face down,
  or keep ward {2} after turning face up (absent another grant).

### Edge cases

- Cast face up for `{3}{B}`: enters 4/2, ETB loses 3 life.
- Cast face down for `{3}`: enters 2/2 face down, no ETB.
- Turn face up later: 4/2, no ETB.
- Turn face up on an opponent's turn: legal, any time the controller has priority.
- Turn face up while a spell targeting it is on the stack: the spell's target is the
  same object; ward {2} may already have triggered.
- Ward trigger and turn-up in response: the ward trigger still resolves; pay `{2}` or
  the spell is countered (pin with a test).
- A face-down spell is countered: reveal the card; it goes to the graveyard face up.
- A face-down permanent leaves the battlefield: reveal; graveyard/exile face up.
- A face-down permanent is copied: the copy is a 2/2 colorless creature with ward {2}.
- Mana-value-based removal sees 0 while face down.
- The creature with flying is blocked by a non-flying creature: illegal.
- The controller has 3 life and the ETB resolves: lose 3, then lose the game as an SBA.
- The controller has "can't lose life": no life lost; the trigger still resolves.
- The controller has a "whenever you lose life" trigger: it triggers once for 3.
- Reanimate it face up: ETB triggers.
- Reanimate it face down (if an effect can): ETB does not trigger; the face-down source's
  ward rules apply.
- Blink it: it re-enters face up (blink puts it onto the battlefield face up), so the ETB
  triggers.
- A second copy of the card: legend? No, it is not legendary; no legend rule.
- The disguise cost can't be paid: it stays face down.
- The face-down creature has no flying: a flier can block it normally; it can block only
  ground creatures as usual.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` handles `{3}{B}` and `{B}{B}`; `cardHasKeyword`
  finds `Flying` and `Disguise`; `parseCardEffects` tags the `lose 3 life` text (it would
  apply it as a synchronous entry effect rather than a face-up-only trigger);
  `applyEffectsBatch` has a flat `lose_life` branch.
- **[new]** Face-down spell and permanent state (colorless, nameless, 2/2, no abilities
  except ward {2}, mana value 0), with the reason it is face down tracked.
- **[new]** Turn-face-up special action with the disguise cost, no stack use, any-turn
  timing, and "does not trigger enters".
- **[new]** Ward {2} triggered tax/ability with opponent-only triggering and payment.
- **[new]** Face-up-only ETB and reveal-on-leaving-zone behavior.
- **[new]** Flying/reach combat enforcement.
- **[new]** Life-loss event with "can't lose life" and life-loss triggers.

---

## Cross-cutting notes for this slice

- **The human table cannot legally exercise most of this slice yet.** `Show.tsx` has no
  generic triggered-ability event, no layer system, no prevention/replacement pipeline,
  no modal chooser, no voting, no copy engine, no planeswalker timing, no face-down
  state and no protection/ward/shadow. Its combat is attack-only against one opponent
  seat, with no declared blockers, no flying/shadow/protection enforcement and no
  attack-target model. Custodi Squire, Muxus, Murasa, Teferi, Mercurial Pretender,
  Master of Waves and Nightdrinker Moroii all need those shared pieces before they can
  be considered playable, let alone verified.
- **The bot is not a second resolver.** `botEngine.ts` casts any card without a fixed
  `SPELLS` entry as a vanilla permanent body and ignores its Oracle text; it has no
  stack, no priority, no triggered abilities, no layers, no modal spells, no copy, no
  voting, no protection/ward/shadow and no loyalty abilities. It does track poison and
  commander damage as numbers. Every card in this slice would be a no-op or an inert
  body in the bot today. A bot-only shortcut for any of these cards (fixed token count,
  deterministic bottom order, "prevent all damage", "copy is a stat buff", vote skipped)
  is a parity bug, not an implementation.
- **The Rust core does not support any of these cards.** `src/game/mod.rs` accepts only
  basic lands and vanilla creatures; every card here is `Unsupported` and is rejected.
  The core is not wired to the table UI or persistence, so it cannot be used as a
  reference for these rules.
- **Triggered ability machinery is the single largest gap.** This slice needs ETB
  (Custodi Squire, Muxus, Murasa's nontoken trigger, Master of Waves, Nightdrinker
  Moroii), attack (Muxus), chaos (Murasa) and cast-on-an-opponent's-turn (the neighbouring
  Dream Spoilers, out of this slice) triggers, all with target selection, per-target
  partial resolution, control snapshots and optional resolution-time choices. The
  existing `trigger-stack` only orders entries.
- **Layers and durations are missing.** Muxus's pump (7c until end of turn), Murasa's
  4/4 land (4 and 7b), Master of Waves' anthem (7c), Mercurial Pretender's copy (1),
  Teferi's emblems (static permission) and Nightdrinker Moroii's face-down characteristics
  all require one continuous-effect system with timestamps, durations and control
  recomputation. A card-specific `counters + N` shortcut is not acceptable.
- **Prevention and replacement are missing.** Circle of Protection: Shadow (one-event,
  source-specific) and Recuperate (a six-damage budget) need a shared replacement
  pipeline with ordering, an end-of-turn duration, and the "damage can't be prevented"
  exclusion. The table's flat `gain_life`/`lose_life`/`damage` switches are not a
  replacement pipeline.
- **Modal, additional-cost, flashback, copy, vote, devotion, disguise, protection/ward
  and Planechase are all absent.** Each needs a shared primitive used by both seats:
  Recuperate (modal), Gaze of Justice (additional cost + flashback), Mercurial Pretender
  (copy), Custodi Squire (voting), Master of Waves (devotion + protection + anthem),
  Nightdrinker Moroii (disguise + ward) and Murasa (Planechase).
- **Hidden information and randomness must be engine-owned.** Muxus's random bottom,
  Teferi's look-at-top-two, Master of Waves' token count and Murasa's optional search all
  depend on hidden zones. H and B must share the same seeded RNG and the same visibility
  rules; neither seat may see or reorder the other's hidden cards.
- **Special-format cards must be explicit.** Murasa is Planechase-only; Teferi's
  "can be your commander" is format/deck metadata; Nightdrinker Moroii's disguise is a
  MKM mechanic. A format-legality flag may keep them out of ordinary games, but if they
  are dealt in they must behave as described here. A silent no-op is a rules bug.
- **No row is promoted by this audit.** No behavior in this slice is implemented or
  verified by writing this file, and none of these rows should be marked verified until
  the shared primitives exist and behavioral tests cover both seats.
