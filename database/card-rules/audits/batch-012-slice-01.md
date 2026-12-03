# Batch 12, slice 01 — rules audit (data rows 1101–1110)

Read-only audit. No application code, ledger row, parser or test was changed. The only
artifact produced is this file. Each section records what 100% rules support would
require for the human tabletop seat (**H**) and the bot seat (**B**). An audit is not an
implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1101–1110 excluding
  the header (batch 12, slice 1). Exactly these ten rows, no neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, color
  identity, P/T, loyalty, rarity, set and keywords were read from that table by
  `scryfall_id`. Every `scryfall_id` below is reproduced verbatim from the CSV/catalog
  row.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver for every ability, choice, target and timing
  gate. A divergence is a rules bug even when it produces plausible play.
- **Status note:** `pending` in the ledger only means no complete verification is
  recorded. It does not imply the card is unsupported, and `audited` does not imply it
  is supported.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 1101 | 12 | Interplanar Beacon | `bc1bed72-2440-4364-a69f-a9d7c4fe3fea` | CMM 1004, uncommon |
| 1102 | 12 | Aragorn, Hornburg Hero | `14c62aa6-2660-4a18-8f69-4088e18abb40` | LTC 492, mythic |
| 1103 | 12 | Kithkin Shielddare | `7e5102a7-2147-4e22-b683-c08b4a725617` | SHM 10, common |
| 1104 | 12 | Proper Laboratory Attire | `a18ab484-e12b-4e3f-9e72-16f9031f35f7` | UST 156, uncommon |
| 1105 | 12 | Gargantuan Leech | `94724efb-4785-4751-9fe1-07f243dd6008` | LCI 107, uncommon |
| 1106 | 12 | Flesh // Blood | `02b40fe4-901a-4832-8d52-a6bb5cc07b63` | DGM 128, rare |
| 1107 | 12 | The Master, Multiplied | `7f734ca0-91bc-4496-9bd7-2d09415e850f` | WHO 146, rare |
| 1108 | 12 | Pegasus Refuge | `a2bce334-0ae6-4a7d-85db-99ee205ce546` | TMP 35, rare |
| 1109 | 12 | Zarichi Tiger | `7bf5efe4-d9a0-4704-b5ba-3213c946df37` | GTC 28, common |
| 1110 | 12 | Sarkhan, Fireblood | `8818250f-a844-4430-853e-0a034aa97485` | J25 593, mythic |

## Catalog gaps and special-format caveats (recorded, not worked around)

- The `cards` table stores one row per printing with a single `oracle_text`,
  `type_line`, `power`, `toughness`, `loyalty`, `colors`, `color_identity` and
  `keywords`. It has **no** fields for layout, per-face data, ability objects, token
  definitions, type/subtype indexes, loyalty-ability structure, cost-modifier data,
  attack or blocking state, renown/renowned designation, attached permanents, or dice
  sources. Several rows below cannot be represented by the flat columns alone.
- **Flesh // Blood is a split card.** The catalog flattens both halves into one
  `oracle_text` with an em-dash separator, stores the cost as
  `{3}{B}{G} // {R}{G}` and the type line as `Sorcery // Sorcery`. There is no face
  identity, no per-face mana value, no fuse flag beyond the `keywords` string, and no
  per-face target list. `getTargetingSpec` takes the text before `//` only for the
  type check, then scans the whole flattened Oracle string; it would return the
  first `exile target` prompt, which is not Flesh's actual target (a creature card in a
  graveyard).
- **The `keywords` column is a Scryfall tag list, not a rules model.** Aragorn's row
  contains `Double` (derived from "double the number of +1/+1 counters"), not a granted
  `first strike`/`renown` ability. Gargantuan Leech has `Lifelink`, Flesh // Blood has
  `Fuse`, The Master has `Myriad`, Proper Laboratory Attire has `Equip`. None of these
  tags carries parameters, timing, restrictions or targets.
- **Proper Laboratory Attire is an Unstable (silver-bordered) card.** "Protection from
  die rolls" is not a Comprehensive Rules keyword; it is defined only by the printed
  reminder text. The engine must implement the four prohibitions in that reminder as
  card-specific rules, not map the phrase onto normal protection from a color.
- **The Master, Multiplied has two static rules modifications.** The legend-rule
  exemption and the triggered-ability sacrifice/exile prevention are not replacement
  effects that the catalog can infer; they must be explicit continuous effects with
  controller and token/creature filters.
- **Myriad is multiplayer-sensitive.** In a two-player game "each opponent other than
  the defending player" is empty. A modelled multiplayer game needs attack targets and
  a defending player; a one-opponent table cannot exercise Myriad at all.
- **Sarkhan, Fireblood is a planeswalker.** The catalog has a `loyalty` value but no
  loyalty-ability records, no loyalty-counter state, no sorcery-only timing gate and no
  one-ability-per-turn gate. Its +1 mana ability is a loyalty ability that adds
  restricted mana on resolution, not a mana ability.
- **Token characteristics are not in the catalog.** The table layer's token factory
  builds only a Treasure and a white 1/1 Spirit Soldier. Pegasus Refuge's 1/1 white
  Pegasus with flying and Sarkhan's four 5/5 red Dragon tokens with flying must come
  from explicit token blueprints; the flat Oracle text is not a safe source.
- **Cave counts are derivable only by scanning type lines.** Gargantuan Leech needs
  "Cave permanent you control" and "Cave card in your graveyard" counts, neither of
  which is indexed. The existing `hasGreatestPowerCostReduction` /
  `applyGreatestPowerCostReduction` pair only recognizes the "greatest power among
  creatures you control" wording and reduces generic only; it is a precedent, not a
  reusable Cave counter.
- **Dice-roll sources are not modelled.** `Show.tsx` has a sandbox d20 roller, but no
  card or ability carries a "this source lets a player roll a die" property. Protection
  from die rolls therefore has nothing to query today.
- These cards may be excluded by a format-legality flag, but if they are dealt into a
  game they must behave as described here. A silent no-op is a rules bug.

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.
"Existing" means reusable, "Partial" means a card- or seat-specific approximation,
"Missing" must be built once and shared.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` parses generic, the five colors, `{C}`, hybrid pairs and
    phyrexian symbols. A hybrid pair is solved by `solveHybridExact`. Phyrexian is
    parsed as its colored half only. `getManaCostTotal` counts one per symbol. There is
    no alternative life payment and no X.
  - `canPayMana`/`spendMana` spend colorless `C` first for generic and require
    `pool[color]` for a colored pip. They cannot announce additional costs, pay life,
    pay a split card's two halves, or track restricted mana units.
  - `getGreatestCreaturePower`, `hasGreatestPowerCostReduction` and
    `applyGreatestPowerCostReduction` implement one cost-reduction shape: "costs {X}
    less, where X is the greatest power among creatures you control". The reduction is
    applied to `generic` with a floor of 0 and never to colored pips. This is a
    precedent for Gargantuan Leech's counting reduction, but its trigger text is
    different and it cannot count Caves.
  - `getTapAbilityMana` recognizes only a line that starts with `{T}:` and returns the
    literal fixed symbols on that line; an "or" choice collapses to the first symbol.
    It would read Interplanar Beacon's `{T}: Add {C}.` line but not its
    `{1}, {T}: Add two mana...` line.
  - `getTapAbilityLifeGain` recognizes only a line that starts with `{T}:` and matches
    "you gain N life". Zarichi Tiger's line starts with `{1}{W}, {T}:`, so this helper
    does not match it.
  - `cardHasKeyword` is a text/keyword-column matcher. It detects a keyword token in the
    `keywords` column or at the start of a line/after a comma in Oracle text. It does
    not enforce timing, does not parse granted abilities, and does not know renown,
    first strike or protection.
  - `getEffectiveCreaturePower` adds one numeric `counters` field to the printed power
    (power only, never toughness). There are no typed counters.
  - `isInstantSpeed`, `isPermanentCard`, `isPlaneswalker`, `isEquipment`, `isTreasure`,
    `isTokenCard`, `isTheGreatHenge` are classifiers only. `isPlaneswalker` does not
    create a loyalty framework.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` exist. Summoning sickness is applied
    to creatures only; `canActivateTapAbility` is not a general activated-ability gate.
  - `parsePhaseTriggers` handles only upkeep/end and only `proliferate`, `draw`,
    `gain_life`, `lose_life`, `scry`; it has no cast trigger, attack trigger, combat
    damage trigger, renown, delayed trigger or intervening-if.
  - `parseCardEffects` is a text tagger, not a resolver. It tags `draw`, `gain_life`,
    `lose_life`, `scry`, `surveil`, `tutor`, `create_token`, `proliferate`, a flat
    `damage` (numeric only), `destroy_or_exile_target` and `counter_spell`. It is zone-,
    trigger-, target- and mode-blind. Its token regex keeps a name but drops P/T,
    colors and keyword abilities; its damage regex does not match "damage equal to its
    power".
  - `getTargetingSpec` returns a targeting spec only for instant/sorcery cards and only
    for destroy/exile/bounce/damage against **permanents**. It has no player targets,
    no "any target", no graveyard-card targets and no activated/triggered-ability
    targeting.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`, `trigger-stack`.
  - `restricted-mana` is the closest existing model for Interplanar Beacon and Sarkhan:
    it carries `ManaUnit { color, restriction }`, a `ManaSpendContext`
    (`cast-spell` / `activated-ability` / `other`) and a payment check. It is
    Delighted Halfling-specific: one unit at a time, one restriction
    (`legendary-spell-only`), and no planeswalker/Dragon predicate. It cannot represent
    "two mana of different colors" or "two mana in any combination of colors".
  - `mana-activation` is a transaction layer over `filtered-mana`: it validates a
    named ability, then returns `tap` / `spend` / `add` / optional `lose-life` effects
    and a next state. It handles generic plus basic colored costs but not restricted
    mana, additional costs, loyalty costs or split-card costs.
  - `equipment` prices an Equip cost and models only "equipped creature has
    haste/shroud/hexproof" grants with sorcery timing and shroud/hexproof target checks.
    It deliberately does not model P/T bonuses, protection, Auras, attaching through
    non-equip effects or attachment state beyond `attachedTo`.
  - `trigger-stack` orders pending triggers APNAP but has no targets, intervening-if
    rechecks, delayed triggers, ability copies, replacement effects or mana-ability
    stack exemption.
  - `land-search`, `battlefield-entries` (The Great Henge only), `recursion-power`,
    `rhonas`, `xenagos`, `bloom-tender` are card-specific and do not cover this slice.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (on the human seat
    only), `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate`
    (increments the single numeric `counters` field on permanents where it is > 0),
    flat damage (first opponent), and targeted destroy/exile/bounce/damage against
    opponent permanents. It has no player targets, no graveyard-card targets and no
    partial resolution.
  - `buildTokenCard` builds only a Treasure and a white 1/1 Spirit Soldier (flying only
    for that exact name). Any other token name becomes a white 1/1 creature with no
    abilities, so Pegasus's flying and Sarkhan's 5/5 red Dragon body would be lost.
  - Combat is attack-only: `attackingUids` plus one `selectedCombatTarget` opponent.
    There is no declared-blocker state, no blocking identity, no planeswalker/battle
    attack target, no first-strike damage step, no double strike and no trample
    enforcement.
  - No layer system, no continuous-effect object, no "until end of turn" duration, no
    Aura/attachment model, no equipment P/T bonus, no modal or split-card selection.
  - `adjustCounter` and `adjustLoyalty` are manual sandbox helpers; both return early
    in `strictRules`. There is no loyalty-ability timing gate, no once-per-turn gate and
    no planeswalker SBA.
  - `sacrificeTreasureForMana` exists for Treasure tokens only. The d20 roller is a
    sandbox UI action with no rules object.
- `resources/js/lib/botEngine.ts`
  - Fixed blueprints containing named cards and a fixed `SpellEffect` set
    (`draw`/`ramp`/`removal`/`burn`). Per-opponent zones include graveyard, exile and
    command, plus `poison` and `commanderDamage`; permanents keep one numeric
    `counters` and a `sick` flag.
  - `tryMainAction` casts only blueprint cards and handles a few names with hard-coded
    riders (Crackling Drake, Eternal Witness, Night's Whisper, Anguished Unmaking).
    There is no generic Oracle resolution, no triggered-ability stack, no priority, no
    typed counters, no additional/alternative costs, no X costs, no cost reduction, no
    restricted mana, no modal/split cards, no planeswalker loyalty, no token creation
    (except what a seat's fixed blueprint already contains) and no token copies.
  - `defendAgainst` is a heuristic: it chooses a blocker that survives, or chumps at
    lethal, and applies `lifelink` and `deathtouch` from keyword checks. Blocking
    identity is not retained. `runCombat` attacks the lowest-life target; there is no
    planeswalker attack target.
- Rust engine `src/game/mod.rs`
  - An experimental, disconnected rules core: `CardDefinition` is only `BasicLand`,
    `VanillaCreature` or `Unsupported`; `CardObject` stores `id`, `definition` and
    `tapped`; `Player` stores hand/library/battlefield/mana/`land_played`; the stack is
    `StackSpell { controller, card }`.
  - `Game` supports `PlayLand`, `TapLand`, `CastCreature` and `PassPriority`, with
    `revision`, `priority`, `consecutive_passes`, `view_for`, `legal_actions`,
    `apply_at_revision` and `apply`. `Event` covers land played, mana added, spell cast,
    priority passed, creature entered and all passed.
  - It has no Oracle text, triggered abilities, counters, tokens, combat, planeswalkers,
    attachments, cost modifiers, restricted mana or split cards. Its own doc comment
    says it is an explicitly defined subset not connected to persisted tables or the
    user interface, so it cannot host any card in this slice without the same missing
    primitives.

## Slice-level missing primitives (shared by both seats)

- **Typed counter store and counter operations.** One counter collection per permanent
  and player with kinds and counts. Needed by Aragorn and Flesh // Blood (+1/+1),
  Sarkhan (loyalty), and by the "double the number of +1/+1 counters" operation. The
  existing single numeric `counters` field cannot distinguish +1/+1, −1/−1 or loyalty.
- **Key/value permanent and player state.** Attacking status, blocking status, attack
  target (player / planeswalker / battle), renowned designation, loyalty, controller,
  owner, attachments, counters, marked damage, face identity, token status, copy
  source, and "entered this turn". Needed by every card in the slice.
- **Triggered-ability engine with targets, conditions and delayed triggers.** Cast
  triggers (Interplanar Beacon), attack triggers (Myriad), "deals combat damage to a
  player" triggers with an intervening-if (renown and Aragorn's doubling), delayed
  end-step triggers (Myriad exile), optional resolution-time choices, per-target
  legality, source-liveness and last-known-information rules. Neither seat has this.
- **Continuous-effect / layer system.** Source, affected objects, layer (6 for granted
  abilities and protection, 7c for P/T), duration, timestamp and dependency handling.
  Needed by Aragorn (first strike, renown 1), Kithkin Shielddare (+2/+2 until end of
  turn), Proper Laboratory Attire (+2/+1 and protection), and by the static rules
  modifications of The Master.
- **Combat model with blocking and first strike.** Declared blockers, blocking
  identity, attack targets including planeswalkers, first-strike and regular damage
  steps, double strike, trample, and combat-damage events. Needed by Aragorn (first
  strike/renown), Kithkin Shielddare (targets blocking creatures), Sarkhan (attackable
  planeswalker) and The Master (tokens enter tapped and attacking).
- **Planeswalker framework.** Loyalty counters, sorcery-only timing, one loyalty
  ability per turn per permanent, loyalty costs, 0-loyalty SBA, damage to
  planeswalkers, attacking a planeswalker, and the legend rule. Needed by Sarkhan.
- **Mana engine with restricted units and predicates.** Multiple restricted mana units,
  a spell-subtype predicate (`planeswalker spell`, `Dragon spell`), duplicate color
  choices, and spend-time checks that allow only the permitted spell's total cost
  (including its additional costs). Needed by Interplanar Beacon and Sarkhan.
- **Cost-calculation engine.** Generic reductions from counted battlefield plus
  graveyard objects, floor at 0, color pips untouched, additional costs included in
  the total and the result locked at cast time. Needed by Gargantuan Leech.
- **Split-card / fuse model.** Per-face characteristics, choose one half or both from
  hand, combined cost and mana value, per-face targets, printed-order resolution and
  partial fizzle. Needed by Flesh // Blood.
- **Attachment model with equip timing and P/T plus custom protection.** Equip cost and
  sorcery timing, attach/unattach, attachment SBA, layer 6 protection and layer 7c
  P/T. Needed by Proper Laboratory Attire.
- **Token factory and token-copy model.** Explicit blueprints for a 1/1 white Pegasus
  with flying and a 5/5 red Dragon with flying, plus token copies of an existing
  creature with copiable values, tapped-and-attacking entry, delayed exile and
  token-cease-to-exist. Needed by Pegasus Refuge, Sarkhan and The Master.
- **Static rules modifications.** Legend-rule exemption for creature tokens you
  control, and prevention of sacrifice/exile of creature tokens you control by
  triggered abilities you control. Needed by The Master.
- **Targeting extensions.** "Any target" (player/planeswalker/battle/creature), "target
  creature card in a graveyard", "target blocking creature", "target creature you
  control" as a resolution-checked restriction, and per-target legality. Needed by
  Flesh // Blood, Kithkin Shielddare and Sarkhan.
- **Zone and event buses.** Battlefield→graveyard/exile, token cease-to-exist,
  cast events with spell characteristics, combat-damage events and counter-placement
  events. Needed by Interplanar Beacon, Aragorn, The Master and Flesh // Blood.
- **Discard/draw pipeline.** Optional discard at resolution with an "if you do" link,
  discard as an additional cost, and draw-after-discard. Needed by Sarkhan and Pegasus
  Refuge.

---

## 1101. Interplanar Beacon

- **scryfall_id:** `bc1bed72-2440-4364-a69f-a9d7c4fe3fea`
- **Name:** Interplanar Beacon (CMM 1004, uncommon; Commander Masters)
- **Cost / CMC:** none / 0 (land; no mana cost)
- **Type line:** Land
- **Colors / identity:** colorless / colorless
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Whenever you cast a planeswalker spell, you gain 1 life.
  > {T}: Add {C}.
  > {1}, {T}: Add two mana of different colors. Spend this mana only to cast planeswalker spells.

### What must be implemented

1. **It is a land and is never cast.** It is played as the land for the turn, enters
   untapped (its text has no enters-tapped clause), and has no enters-the-battlefield
   trigger. It is not a spell and cannot be countered as a spell.
2. **`{T}: Add {C}.` is a mana ability.** It uses no stack and can be activated while
   paying costs. The `{T}` is a tap cost; Interplanar Beacon is not a creature, so
   summoning sickness does not stop it (if it is animated into a creature, the usual
   creature rule applies). It produces one colorless mana.
3. **`{1}, {T}: Add two mana of different colors.` is also a mana ability.** The
   controller pays `{1}` from any legal mana source and taps the land, then chooses
   **two different colors** from white, blue, black, red and green. Colorless is not a
   legal choice. The two mana are added simultaneously as two separate units, each
   carrying the same spend restriction. The ability uses no stack and can be activated
   at any time the controller has priority, including during the casting of a spell or
   the activation of an ability.
4. **The mana restriction is a spend-time restriction, not a production-time
   restriction.** Each of the two mana may be spent only to cast a planeswalker spell.
   It may pay any part of that spell's total cost (generic, colored, hybrid, or an
   additional cost of that same cast). It may not pay:
   - a non-planeswalker spell, even if that spell has a planeswalker-related name;
   - an activated ability, including a planeswalker's own loyalty or mana ability;
   - a cost that is not part of casting a planeswalker spell.
   The units must remain identifiable in the pool until spent or until the pool empties
   at the end of the step/phase.
5. **Cast trigger.** "Whenever you cast a planeswalker spell, you gain 1 life" triggers
   when a planeswalker spell is put on the stack, including a spell cast without paying
   its mana cost and a spell cast with the Beacon's restricted mana. The trigger goes
   on the stack above the spell and resolves before it. It triggers once per spell
   cast, not per copy; a copy of a spell is not cast and does not trigger it. If the
   spell is later countered, the life is still gained because the trigger already
   resolved. In a multiplayer game the trigger's "you" is the Beacon's controller at
   the time the spell is cast; a control change changes who gains the life.
6. **Multiple Beacons and multiple spells.** Each Beacon has its own cast trigger, so
   two Beacons give 2 life per planeswalker spell. Two planeswalker spells in one turn
   each trigger once per Beacon. The two mana abilities are separate; using one does
   not tap or consume the other unless the land is already tapped.
7. **The restriction does not change the spell's identity.** A planeswalker spell cast
   with restricted mana is still a planeswalker spell for the trigger and for other
   effects. Paying with restricted mana does not make the spell uncounterable and does
   not add any other rider.
8. **No cost reduction or alternative-cost interaction is implied.** The Beacon only
   produces restricted mana; it does not reduce costs, change types, or let the
   controller cast a non-planeswalker spell.

### Choices the seats must expose (H / B)

- **H:** which of the two mana abilities to activate; when to activate them; the two
  different colors for the second ability; which planeswalker spell (if any) receives
  each restricted unit; whether to hold the mana for a later planeswalker spell in the
  same step/phase.
- **B:** must evaluate the same two-color choice (including which colors the deck's
  planeswalker spells need), use the same spend-time predicate, and never spend the
  restricted mana on an activated ability or a non-planeswalker spell. The bot may not
  collapse the two units into unrestricted generic mana or silently treat "different
  colors" as "any two colors".
- Neither seat may choose colorless for the two-mana ability, choose the same color
  twice, or gain the cast-trigger life without a planeswalker spell actually being
  cast.

### Edge cases

- No planeswalker spell in hand: the second ability can still be activated, but the
  produced mana cannot be spent on anything else and empties unused.
- The controller has only colorless mana available for the `{1}` cost: legal; the
  `{1}` may be paid with colorless or colored mana from any source whose own
  restrictions allow it.
- The Beacon is tapped before the second ability is activated: only the first `{T}`
  ability is unavailable; the second also needs `{T}`, so it is unavailable too.
- The controller activates the second ability and chooses white and blue, then casts a
  planeswalker spell with both units: legal; the spell is a planeswalker spell.
- The controller chooses white and blue and then tries to cast a Dragon creature
  spell: illegal; the restricted units cannot pay for it.
- The controller tries to spend a restricted unit on a planeswalker's `+1` loyalty
  ability: illegal; loyalty is not a mana cost, and the restriction is to casting a
  spell.
- The controller casts a planeswalker spell with an additional generic cost: the
  restricted mana may pay that additional cost as part of the same cast.
- The controller casts a planeswalker spell, the cast trigger goes on the stack, and
  the spell is countered: the controller still gains 1 life.
- The controller copies a planeswalker spell: the copy is not cast; no life is gained.
- The controller casts two planeswalker spells in one turn with two Beacons: four
  triggers, 4 life total (assuming both Beacons controlled throughout).
- The Beacon changes controller after the spell is cast but before the trigger
  resolves: the trigger's controller is the player who controlled the Beacon when it
  triggered; that player gains the life.
- The restricted mana is produced in the main phase and not spent: it empties at the
  end of the phase; it cannot be carried to the next turn.
- A planeswalker spell is cast without paying its mana cost: the cast trigger still
  happens; the restricted mana may be used for an additional cost if one exists.
- The controller has two Beacons and activates both second abilities choosing
  different color pairs: four restricted units exist; each keeps its own color and
  restriction.
- A spell that is both a planeswalker and another card type (e.g., an artifact
  planeswalker) is still a planeswalker spell; the restriction applies.
- An effect makes Interplanar Beacon a creature and it entered this turn: its `{T}`
  abilities are then subject to summoning sickness while it is a creature.
- The controller activates the second ability with an empty stack but no planeswalker
  spell and then attempts to pay for an opponent's spell: illegal; the restriction is
  tied to the controller casting their own planeswalker spell, not to any player's
  spell.

### Shared primitives needed

- **[partial]** `restricted-mana.ts` already models a `ManaUnit` with a restriction and
  a spend context, but only for Delighted Halfling's `legendary-spell-only` and one
  unit. It cannot represent two units, two different colors, or a planeswalker-spell
  predicate.
- **[new]** Restricted mana pool with multiple units, per-unit color and a
  spell-subtype predicate evaluated against the spell being cast.
- **[new]** Two-color choice that rejects colorless and duplicate colors.
- **[new]** Cast-trigger event for "a player casts a spell" with spell type/subtype
  characteristics, plus a life-gain effect.
- **[new]** Mana-ability activation path that coexists with the stack and with
  cost payment.
- **[partial]** `parseManaCostDetailed`/`canPayMana` handle the `{1}` cost and the
  produced symbols, but not unit restrictions.

---

## 1102. Aragorn, Hornburg Hero

- **scryfall_id:** `14c62aa6-2660-4a18-8f69-4088e18abb40`
- **Name:** Aragorn, Hornburg Hero (LTC 492, mythic; Tales of Middle-earth Commander)
- **Cost / CMC:** `{1}{R}{G}{W}` / 4
- **Type line:** Legendary Creature — Human Soldier
- **Colors / identity:** green, red, white / `G,R,W`
- **P/T:** 4/4
- **Keywords (catalog):** `Double` (a tag artifact; it does not encode the granted
  abilities)
- **Oracle text:**

  > Attacking creatures you control have first strike and renown 1. (When a creature with renown 1 deals combat damage to a player, if it isn't renowned, put a +1/+1 counter on it and it becomes renowned.)
  > Whenever a renowned creature you control deals combat damage to a player, double the number of +1/+1 counters on it.

### What must be implemented

1. **The first ability is a static, continuous ability in layer 6.** While Aragorn is on
   the battlefield, each creature its controller controls that is currently
   **attacking** has first strike and has renown 1. "Attacking" is the combat status
   (declared as an attacker or put onto the battlefield attacking), not "attacked this
   turn". The grant is recalculated as attackers are declared, as creatures leave
   combat, as control changes, and as Aragorn enters or leaves. If a creature stops
   being attacking, it loses the granted abilities; if it becomes attacking later in
   the same combat, it gains them then.
2. **First strike changes the combat damage step.** A creature with first strike deals
   combat damage in the first-strike combat damage step. If it also has double strike,
   it deals damage in both steps. If it loses first strike before the damage step, it
   deals damage in the regular step only. Multiple instances of first strike are
   redundant.
3. **Renown 1 is a granted triggered ability.** Its full rules text is: when the
   creature deals combat damage to a player, if it isn't renowned, put a +1/+1 counter
   on it and it becomes renowned. The trigger checks the intervening condition at
   trigger and again at resolution. Renowned is a designation on the permanent, not a
   counter; it persists for as long as that object remains the same permanent, and a
   permanent that leaves and returns is a new object that is not renowned. Renown
   triggers only on **combat damage to a player**; damage to a planeswalker, battle or
   creature, and noncombat damage, do not trigger it. Trample damage that spills over
   to a player is combat damage to a player and does trigger it.
4. **Multiple renown instances.** If a creature somehow has more than one instance of
   renown (for example, two Aragorns granting renown 1), each instance triggers
   separately. The first to resolve puts a counter and makes the creature renowned;
   a later trigger's intervening-if check at resolution then fails because the creature
   is already renowned. The engine must not put one counter per instance blindly.
5. **The second ability is a separate triggered ability of Aragorn.** "Whenever a
   renowned creature you control deals combat damage to a player, double the number of
   +1/+1 counters on it." It triggers for each renowned creature the controller
   controls that deals combat damage to a player, including Aragorn itself if it is
   renowned. "Double" means add a number of +1/+1 counters equal to the number already
   on that creature; the result is twice the old count. If the creature has zero +1/+1
   counters, it adds zero. Only +1/+1 counters are doubled; −1/−1 or other counter
   kinds are untouched.
6. **Ordering with renown on the same damage event.** The renown trigger and the
   doubling trigger both watch combat damage. A creature that is not renowned at the
   moment it deals combat damage triggers renown but does **not** trigger the doubling
   ability for that same damage, because it is not yet renowned when the condition is
   checked. After the renown trigger resolves and the creature becomes renowned, a
   later combat damage event in the same turn or a later turn can trigger the doubling
   ability. If the creature was already renowned before the damage, only the doubling
   ability triggers (renown's intervening-if fails).
7. **Control and source semantics.** Both "you control" clauses use the controller of
   Aragorn at the relevant time. If Aragorn changes controller, the set of creatures
   that receive the grant changes and the doubling trigger belongs to the new
   controller. If Aragorn leaves the battlefield before the doubling trigger resolves,
   the trigger still resolves (the source is not required) and doubles counters on the
   creature if that creature is still on the battlefield. If the creature leaves before
   resolution, there is no permanent to receive counters.
8. **Counter placement is an event.** The +1/+1 counter from renown and the doubled
   counters are counter-placement events; replacement effects that modify counters
   apply, and counter-placement triggers see them. The counters are not a pump and are
   not tied to Aragorn remaining on the battlefield.
9. **Aragorn itself is a legendary creature.** It is subject to the legend rule, and
   it can be a commander; those are ordinary creature rules, not special to this card.

### Choices the seats must expose (H / B)

- **H:** which creatures to attack with; whether to keep Aragorn back (losing the
  first-strike/renown grant to the attackers) or attack with it (gaining the grant and
  potentially triggering renown); whether to assign first-strike damage in a way that
  maximizes renown/doubling; whether to block or remove a renowned creature before it
  can trigger doubling.
- **B:** must use the same attacking-status grant, the same renown intervening-if, and
  the same doubling trigger. The bot may not apply a flat "+1/+1 once per combat" to
  every attacker, may not treat renown as a counter that exists before damage, and may
  not double counters on a creature that was not renowned at the damage event.
- Neither seat may grant first strike to a nonattacking creature, trigger renown on
  damage to a planeswalker, or resolve the doubling ability before the combat damage
  event that triggered it.

### Edge cases

- Aragorn attacks alone and is not renowned: it has first strike and renown 1; if it
  deals combat damage to a player, renown triggers, puts one +1/+1 counter and makes it
  renowned; the doubling trigger does not trigger for that same damage.
- The same Aragorn attacks in a later combat while renowned: combat damage to a player
  triggers the doubling ability and doubles its +1/+1 counters (from 1 to 2, then 3 to
  6, and so on).
- A renowned 2/2 token attacks and deals combat damage to a player: doubling doubles its
  +1/+1 counters; if it has zero, nothing is added.
- A renowned creature deals combat damage to a planeswalker: no renown (already
  renowned) and no doubling; the trigger requires a player.
- A non-renowned creature deals combat damage to a planeswalker: no renown trigger.
- A creature with first strike deals combat damage in the first-strike step and the
  blocker dies: it does not deal damage in the regular step, but renown has already
  triggered; doubling still depends on renowned status at the first-strike damage
  event.
- A creature gains first strike from another source and also from Aragorn: redundant;
  one first-strike damage step.
- A creature has double strike from another source: it deals damage in both steps; each
  combat damage event can trigger renown (the first one makes it renowned, so the
  second step can trigger doubling if it was renowned by then; ordering matters).
- Aragorn leaves the battlefield after attackers are declared but before the
  first-strike damage step: the grant ends; the attackers lose first strike and renown
  1 (unless another source grants them).
- Aragorn changes controller between declare attackers and damage: the new controller's
  creatures get the grant, and any doubling trigger belongs to the new controller.
- A renowned creature is dealt lethal damage in the first-strike step before it deals
  regular damage: it still dealt first-strike damage if it had first strike; if it had
  no first strike, it never deals damage and neither trigger happens.
- A renowned creature with 3 +1/+1 counters and a −1/−1 counter deals combat damage:
  doubling adds 3, so it has 6 +1/+1 and 1 −1/−1; the −1/−1 is untouched.
- A replacement effect doubles counters placed on a creature: the renown counter and
  the doubling counters are each replaced as they are placed; the final count follows
  the replacement, not a hard-coded 2x of the pre-event count.
- A counter-placement trigger (e.g., "whenever a +1/+1 counter is put on") sees both
  the renown counter and the doubling counters.
- A copy of Aragorn is on the battlefield under the same controller: each Aragorn
  grants renown 1, so an attacking creature has two renown instances. Each triggers on
  combat damage; the first to resolve makes it renowned, the second fizzles on its
  intervening-if. The doubling trigger is also duplicated, so two renowned creatures
  can each cause two doubling triggers (one from each Aragorn).
- Aragorn is a token copy: its static and triggered abilities work normally; the token
  is legendary and subject to the legend rule unless another effect exempts it.
- A creature is renowned but has lost all abilities (e.g., due to a type/ability
  change): it can still be renowned; the doubling trigger is Aragorn's ability and only
  requires the creature to be renowned, not to have any particular ability.
- A creature is renowned and deals combat damage to a player at the same time as
  another renowned creature: two separate doubling triggers, one per creature.
- The combat damage event is replaced or prevented: no combat damage, no renown and no
  doubling.
- A creature with trample deals lethal to a blocker and the rest to a player: the
  player damage is combat damage and triggers renown/doubling; the blocker damage is
  not to a player.
- Aragorn's own first strike means its combat damage happens before a non-first-strike
  blocker's damage; if the blocker dies, it never deals damage back.

### Shared primitives needed

- **[new]** Layer 6 continuous ability grant with an "attacking" filter and control
  recalculation.
- **[new]** First-strike/double-strike combat damage steps.
- **[new]** Renown as a parameterized triggered ability with an intervening-if and a
  renowned designation on the permanent.
- **[new]** Combat-damage-to-player event and a doubling counter operation that adds
  counters equal to the current +1/+1 count.
- **[new]** Typed +1/+1 counters and counter-placement replacement/trigger pipeline.
- **[partial]** `cardHasKeyword` can find the word "first strike" in text but does not
  grant it, and `getEffectiveCreaturePower` adds a single numeric counter to power.

---

## 1103. Kithkin Shielddare

- **scryfall_id:** `7e5102a7-2147-4e22-b683-c08b4a725617`
- **Name:** Kithkin Shielddare (SHM 10, common; Shadowmoor)
- **Cost / CMC:** `{1}{W}` / 2
- **Type line:** Creature — Kithkin Soldier
- **Colors / identity:** white / `W`
- **P/T:** 1/1
- **Keywords (catalog):** none
- **Oracle text:**

  > {W}, {T}: Target blocking creature gets +2/+2 until end of turn.

### What must be implemented

1. **It is a normal creature and an activated ability.** The ability is not a mana
   ability and not a triggered ability: it uses the stack, can be responded to, and can
   be activated at any time the controller has priority and can pay `{W}` and tap
   Kithkin Shielddare. The `{T}` is a tap cost, so summoning sickness applies (it
   cannot be activated the turn Kithkin enters unless it has haste).
2. **The target is "target blocking creature".** It can be any blocking creature on
   the battlefield, including a creature controlled by an opponent. It is not limited
   to creatures you control and not limited to creatures blocking your creatures. A
   creature has the blocking status from the moment it is declared as a blocker until
   the end of combat, even if the creature it blocked leaves combat or is removed. A
   creature that is put onto the battlefield blocking (by an effect) also has the
   status; a creature that has merely attacked or is untapped is not a legal target.
3. **Timing.** The ability cannot be activated before blockers are declared because
   there is no blocking creature yet. It can be activated during the declare blockers
   step after blockers are declared, during combat damage steps, and during the end of
   combat step while blocking status still exists. Once combat ends, no creature is
   blocking and the ability has no legal target.
4. **The pump is a continuous effect in layer 7c with the duration "until end of
   turn".** It adds +2/+2 to the creature's power and toughness, applied after
   base-P/T-setting effects. Multiple activations create multiple continuous effects,
   which stack. It is not a counter and is not removed by effects that remove counters.
   If the creature stops being a creature, the bonus is irrelevant while it is not a
   creature; if it becomes a creature again before end of turn, the effect still
   applies (the effect is on the permanent, not tied to its creature type).
5. **Target legality is checked at activation and at resolution.** If the target is no
   longer a blocking creature at resolution, or has left the battlefield, or has gained
   protection from white (the source is white), or is otherwise an illegal target, the
   ability does not resolve and no pump happens. The ability cannot retarget. If the
   ability is countered, no pump.
6. **Source independence.** If Kithkin Shielddare leaves the battlefield in response,
   the ability still resolves and pumps the target (the source is not needed after
   activation). If Kithkin becomes tapped in response, the cost was already paid; the
   ability still resolves.
7. **The ability can target a blocking creature that is also being pumped by another
   effect.** The effects are additive; there is no "instead" or replacement.

### Choices the seats must expose (H / B)

- **H:** whether to activate; which blocking creature to target (own or an opponent's);
  whether to hold mana for a different instant; whether to activate before or after
  combat damage; whether to use multiple activations on one creature or spread them.
- **B:** must use the same blocking-status definition and the same layer 7c pump. The
  bot may not treat "blocking" as "tapped", may not restrict the target to its own
  creatures, and may not apply a one-shot +2/+2 that disappears before end of turn.
- Neither seat may target a nonblocking creature, pump a creature that has left combat
  before resolution, or activate the ability without paying the tap cost.

### Edge cases

- No blockers have been declared: no legal target; the ability cannot be activated.
- A creature is declared as a blocker and then the attacker is destroyed before
  damage: the blocker remains a blocking creature until end of combat, so it is still
  a legal target.
- A blocking creature is returned to its owner's hand in response: the target is
  illegal at resolution; no pump.
- A blocking creature gains protection from white in response: the white source
  cannot target it; the target is illegal and the ability does not resolve.
- A blocking creature has hexproof and is controlled by an opponent: the ability is
  controlled by Kithkin's controller, so hexproof stops the targeting; if Kithkin's
  controller controls the hexproof creature, the targeting is legal.
- A blocking creature has shroud: it cannot be targeted by any player; illegal.
- Kithkin Shielddare is destroyed in response: the ability still resolves; the target
  gets +2/+2.
- Kithkin Shielddare is tapped in response by another effect: the cost was already
  paid; the ability still resolves.
- The ability is activated twice on the same blocking creature: +4/+4 until end of
  turn; both effects are separate.
- The ability is activated on a blocking creature with 0 toughness (e.g., a −2/−2
  effect): the pump can save it from the 0-toughness SBA if it resolves before the SBA
  is checked; timings follow priority and SBAs, not a shortcut.
- The blocking creature is also attacking (possible only through unusual effects):
  "blocking" is the relevant status; the ability can target it if it is blocking.
- The blocking creature stops being a creature (e.g., becomes an artifact) before
  resolution: it is still a permanent but no longer a creature; "target blocking
  creature" is illegal at resolution, so no pump. If it becomes a creature again later,
  it is too late.
- The pump lasts until end of turn, not until end of combat: after combat ends the
  creature keeps +2/+2 for the rest of the turn (including any later combat).
- A second combat phase in the same turn: a creature can be blocking again; the
  ability can be activated again if Kithkin is untapped; the earlier pump still
  applies.
- The target is a token: the pump applies; if the token leaves, the effect ends.
- The target is a commander: the pump applies; commander status is irrelevant.
- An effect doubles or prevents the pump: only actual continuous effects apply; the
  engine must not bake in a fixed +2/+2 when a replacement or prevention effect
  changes it.

### Shared primitives needed

- **[new]** Blocking status in the combat model, persisting until end of combat and
  independent of the blocked attacker.
- **[new]** Activated ability with a mana cost plus a tap cost, using the stack, with
  summoning-sickness enforcement.
- **[new]** Layer 7c continuous pump with an until-end-of-turn duration and multiple
  instances.
- **[new]** Target legality at resolution, including protection from the source's
  color.
- **[partial]** `canActivateTapAbility`/`hasSummoningSickness` cover the tap gate for
  creatures but not a general activated-ability resolver; `parseCardEffects` does not
  tag a pump at all.

---

## 1104. Proper Laboratory Attire

- **scryfall_id:** `a18ab484-e12b-4e3f-9e72-16f9031f35f7`
- **Name:** Proper Laboratory Attire (UST 156, uncommon; Unstable)
- **Cost / CMC:** `{1}` / 1
- **Type line:** Artifact — Equipment
- **Colors / identity:** colorless / colorless
- **P/T:** none
- **Keywords (catalog):** `Equip`
- **Oracle text:**

  > Equipped creature gets +2/+1 and has protection from die rolls. (Nothing that lets a player roll a die can block, target, deal damage to, or attach to equipped creature.)
  > Equip {2}

### What must be implemented

1. **It is an Equipment artifact.** It is cast for `{1}`, enters the battlefield
   unattached, and is not a creature. It can be destroyed, exiled, bounced or
   sacrificed like any artifact; when it leaves the battlefield, its bonuses end.
2. **Equip `{2}` is an activated ability.** It can be activated only as a sorcery: the
   controller's main phase, their turn, empty stack, with priority. It targets a
   creature the controller controls; on resolution the Equipment becomes attached to
   that creature. If the target is illegal at resolution, the Equipment does not
   attach. The equip cost is `{2}` generic. The Equipment's controller (not the
   creature's controller) is the one who activates equip, and the target must be a
   creature that player controls.
3. **The bonus is layer 7c and layer 6.** While attached to a creature, the creature
   gets +2/+1 (layer 7c) and has protection from die rolls (layer 6 ability grant).
   Multiple Equipment bonuses are additive. If the equipped permanent stops being a
   creature, the +2/+1 is irrelevant while it is not a creature; if it becomes a
   creature again while still attached, the bonus applies. If the Equipment becomes
   unattached (creature leaves, Equipment leaves, or an effect unattaches it), the
   bonus ends immediately.
4. **"Protection from die rolls" is a card-specific un-mechanic defined by the
   reminder text, not normal protection from a quality.** A source that "lets a player
   roll a die" cannot:
   - block the equipped creature;
   - target the equipped creature (with a spell or ability);
   - deal damage to the equipped creature (the damage is prevented);
   - attach to the equipped creature (as an Aura or Equipment).
   The engine needs a property on objects/abilities/spells: "this source lets a player
   roll a die". Any source with that property is subject to the four prohibitions.
   Sources without it are unaffected. The protection does not grant hexproof/shroud,
   does not stop non-die-roll destruction/exile, and does not prevent the equipped
   creature from being affected by a die-roll source in ways outside the four listed
   actions (for example, a die-roll source that says "each creature gets −1/−1" is not
   one of the four prohibitions unless it targets, deals damage, blocks or attaches;
   the reminder is the exact scope).
5. **Attachment legality and attachment SBA.** If an Aura or Equipment that lets a
   player roll a die is already attached to the equipped creature when the protection
   applies, it becomes an illegal attachment and is unattached (Aura to graveyard,
   Equipment remains unattached) as a state-based action. If it would attach later,
   the attach is prohibited. If the equipped creature gains protection from die rolls
   after a die-roll source is attached, the SBA applies at the next check.
6. **Damage prevention.** Damage from a die-roll source to the equipped creature is
   prevented. This includes combat damage from a creature with a die-rolling ability
   and noncombat damage from a spell/ability that lets a player roll a die. Prevention
   happens before damage is marked; effects that trigger on damage dealt do not trigger
   for prevented damage. Trample assignment still happens, but the prevented portion
   does not reduce the creature's toughness.
7. **The Equipment's own text does not make it a die-roll source.** Proper Laboratory
   Attire itself never tells a player to roll a die, so it is not blocked from
   attaching by its own protection. If another card grants the Equipment a die-roll
   ability, the engine must evaluate that source property dynamically.
8. **The die-roll sandbox is not a rules source.** The d20 roller in `Show.tsx` is a
   table action; it does not make a card a "source that lets a player roll a die"
   unless the card's own Oracle text instructs a roll. The protection must query card
   data, not the presence of the UI.

### Choices the seats must expose (H / B)

- **H:** whether to cast and equip; which creature to equip; whether to re-equip after
  the creature changes; whether to keep the Equipment back as a blocker deterrent;
  whether to attack/block into a die-roll source knowing damage will be prevented.
- **B:** must use the same equip timing, target restriction, layer 7c bonus and
  die-roll-source predicate. The bot may not treat the protection as hexproof, may not
  apply it against non-die-roll sources, and may not ignore the +2/+1 when computing
  combat.
- Neither seat may equip at instant speed, equip an opponent's creature, or apply the
  protection to a source that does not let a player roll a die.

### Edge cases

- Equip with an empty stack in the controller's main phase: legal; attaches.
- Equip during combat or on an opponent's turn: illegal (not sorcery timing).
- Equip targeting an opponent's creature: illegal (target must be a creature you
  control).
- Equip targeting a creature with shroud: illegal. Targeting your own creature with
  hexproof: legal. Targeting an opponent's creature with hexproof: also illegal for
  the control reason.
- The equipped creature leaves the battlefield: the Equipment remains, unattached; the
  bonus ends.
- The Equipment leaves the battlefield: the bonus ends immediately; the creature keeps
  any other bonuses.
- The equipped creature becomes a noncreature artifact: +2/+1 is irrelevant; protection
  from die rolls still applies while it is a permanent? The grant is to the equipped
  creature; if it is no longer a creature, the "equipped creature" clause no longer
  grants the abilities. Apply the type check; do not keep the protection on a
  noncreature permanent.
- The equipped creature becomes a creature again while the Equipment is still
  attached: the bonus and protection apply again.
- A die-roll creature tries to block the equipped creature: illegal; the block cannot
  be declared.
- A die-roll spell tries to target the equipped creature: illegal target.
- A die-roll source deals noncombat damage to the equipped creature: prevented.
- A die-roll Aura tries to enchant the equipped creature: cannot attach; if it was
  already attached, it is put into the graveyard as an SBA.
- A die-roll Equipment tries to equip the equipped creature: cannot attach; if it was
  already attached, it becomes unattached.
- A non-die-roll source targets, blocks, damages or attaches: normal rules; the
  protection does nothing.
- A source both rolls a die and does something else: the four prohibitions apply to
  the die-roll source; the engine must not require the source to be only a die roll.
- The equipped creature has protection from die rolls and is also given protection
  from a color: both apply independently.
- The equipped creature is dealt damage by a die-roll source with deathtouch: the
  damage is prevented, so deathtouch does not apply.
- The equipped creature is dealt damage by a die-roll source with trample: the damage
  to this creature is prevented; trample assignment to other recipients is handled by
  the combat model.
- The Equipment is attached to a token creature: the bonus applies; if the token
  leaves, the Equipment remains.
- The Equipment is attached to a commander: the bonus applies; commander status is
  irrelevant.
- The Equipment is copied: the copy is an Equipment with the same equip cost and
  bonuses; the original and copy attach independently.
- An effect attaches the Equipment to a creature without paying equip: the attach is
  allowed only if the source is not a die-roll source and the target is legal; the
  protection does not stop a non-die-roll attach.
- The d20 roller in the table UI is used: it does not create a die-roll source and does
  not interact with the protection.

### Shared primitives needed

- **[partial]** `equipment.ts` already models an Equipment permanent, `attachedTo`, an
  `EquipCost`, sorcery timing, and shroud/hexproof target checks. It does not model
  P/T bonuses or protection, and its `GrantedKeywords` is only haste/shroud/hexproof.
- **[new]** Layer 7c +P/+T from an attachment and layer 6 custom protection.
- **[new]** Die-roll-source property on cards, spells and abilities, plus the four
  protection prohibitions (block, target, damage, attach).
- **[new]** Attachment SBA when protection makes an Aura/Equipment illegal.
- **[new]** Dynamic re-evaluation when the equipped permanent changes type or when a
  source gains/loses a die-roll ability.
- **[partial]** `parseCardEffects` does not tag protection or P/T bonuses; the
  Equipment text would not be resolved by the table layer.

---

## 1105. Gargantuan Leech

- **scryfall_id:** `94724efb-4785-4751-9fe1-07f243dd6008`
- **Name:** Gargantuan Leech (LCI 107, uncommon; The Lost Caverns of Ixalan)
- **Cost / CMC:** `{7}{B}` / 8
- **Type line:** Creature — Leech
- **Colors / identity:** black / `B`
- **P/T:** 5/5
- **Keywords (catalog):** `Lifelink`
- **Oracle text:**

  > This spell costs {1} less to cast for each Cave you control and each Cave card in your graveyard.
  > Lifelink

### What must be implemented

1. **The cost reduction is a static ability that functions while casting the spell.**
   Count the number of Caves the caster controls on the battlefield plus the number of
   Cave cards in the caster's graveyard. The spell costs `{1}` less for each counted
   object. The reduction applies to the generic portion of `{7}{B}`; it can never
   reduce the `{B}` pip. With seven or more counted Caves the total cost is `{B}`;
   further reductions are lost because the generic portion is already 0.
2. **Counting rules.** "A Cave you control" means a permanent on the battlefield with
   the Cave subtype that is controlled by the caster. It does not matter whether the
   permanent is a land, a creature, an artifact or a token; the subtype is the test.
   "A Cave card in your graveyard" means a card with the Cave subtype in the caster's
   graveyard. A Cave card in an opponent's graveyard, in exile, in the library, in
   hand or on the battlefield does not count. A permanent is not a card, so a Cave
   permanent is counted once by the first clause and never by the second. A Cave card
   in the graveyard is counted once by the second clause.
3. **The cost is locked at casting.** The count is taken as the spell is cast (during
   cost calculation), and the reduction applies to the total cost at that moment. A
   Cave entering or leaving after the spell is on the stack does not change the cost.
   If the spell is copied, the copy is not cast and pays no cost. If the spell is cast
   without paying its mana cost, the cost-reduction ability is irrelevant to the
   alternative cost but may still matter for additional costs; the engine must follow
   the normal cost-calculation order.
4. **The reduction is generic-only and additive with other reductions.** Multiple
   cost-reduction effects apply in the cost-calculation order; each reduces only the
   generic portion. The total cost cannot go below zero, and excess reduction cannot
   reduce colored pips or create negative mana. Additional costs (if any) are added
   before reductions; the reduction applies to the total generic portion.
5. **Lifelink is a static damage-modifying ability, not a trigger.** Damage dealt by
   Gargantuan Leech causes its controller to gain that much life simultaneously with
   the damage. It applies to combat damage and noncombat damage, to damage dealt to
   players, planeswalkers, battles and creatures. It does not use the stack and cannot
   be responded to. If the damage is prevented, no life is gained. If the Leech has
   left the battlefield by the time the damage is dealt, last-known information still
   gives the controller the life (the damage source had lifelink when it dealt the
   damage). Multiple instances of lifelink are redundant.
6. **Power changes affect the life gained.** Lifelink gains life equal to the actual
   damage dealt, so a pumped Leech gains more and a weakened Leech gains less. If its
   power is 0 or negative, it deals no damage (or 0) and gains no life beyond the
   damage actually dealt.
7. **No other ability.** The card has no enters-the-battlefield trigger, no activated
   ability and no restriction on the Cave count.

### Choices the seats must expose (H / B)

- **H:** whether to cast the Leech now or wait for more Caves; which Caves to play or
  keep in the graveyard; whether to attack with it for lifelink; whether to block with
  it; whether to spend removal on it before damage.
- **B:** must compute the reduction from the same battlefield plus graveyard counts,
  apply it only to generic, and use the same lifelink damage event. The bot may not
  hard-code a discount, may not count its own Caves twice, and may not treat lifelink
  as a post-damage triggered ability.
- Neither seat may reduce the `{B}` pip, count an opponent's Caves, count a Cave
  permanent as a graveyard card, or gain life for prevented damage.

### Edge cases

- Zero Caves: costs `{7}{B}`.
- One Cave permanent you control: costs `{6}{B}`.
- One Cave card in your graveyard: costs `{6}{B}`.
- One Cave permanent and one Cave card: costs `{5}{B}`.
- Seven or more counted Caves: costs `{B}`; excess reduction is lost.
- The Leech is cast, then a Cave is destroyed in response: the cost does not change.
- The Leech is cast, then a Cave card is exiled from your graveyard in response: the
  cost does not change.
- A Cave permanent you control is also a creature (via an animation): it counts once.
- A Cave token you control: it counts (it is a permanent with the subtype), even though
  it is not a card.
- A Cave card in an opponent's graveyard: does not count.
- A Cave card in your graveyard that is also a land: counts once.
- A card with the Cave subtype in your hand or library: does not count.
- A Cave permanent is controlled by an opponent: does not count for you.
- A cost-reduction effect also applies (e.g., a generic reduction): both reductions
  are applied to the generic portion in the correct order; the total cannot be below
  zero.
- An additional cost with a generic component: the reduction applies to the total
  generic cost, not only the printed `{7}`.
- An alternative cost (e.g., cast without paying): follow the alternative cost's
  rules; the Leech's reduction may not apply unless the alternative cost is a total
  cost subject to reductions.
- The Leech is copied: the copy is not cast; no cost is paid; if it enters as a token,
  it has lifelink.
- The Leech deals 5 combat damage to a player: its controller gains 5 life
  simultaneously; the life gain is not a triggered ability.
- The Leech deals damage to a planeswalker: loyalty decreases by the damage; the
  controller still gains life.
- The Leech's damage is prevented (e.g., by protection): no life is gained.
- The Leech is destroyed in response to its own combat damage trigger? There is no
  trigger; if it leaves before damage, it deals no damage unless another effect still
  has it deal damage; last-known information applies to lifelink if damage is dealt.
- The Leech has 0 or negative power: it deals no positive damage; no life is gained
  beyond the damage actually dealt.
- The Leech gains deathtouch: the damage is lethal to creatures regardless of amount;
  lifelink still gains the damage actually dealt.
- Two Leech attackers with lifelink deal damage simultaneously: each causes its own
  life gain; the sum is gained.
- A replacement effect modifies the life gain: apply it to the lifelink life gain as
  usual.
- A player has an effect that says "you can't gain life": the lifelink life gain is
  prevented; damage still happens.

### Shared primitives needed

- **[partial]** `hasGreatestPowerCostReduction`/`applyGreatestPowerCostReduction`
  demonstrate generic-only reduction with a floor, but they recognize only the
  greatest-power wording; they cannot count Caves or read a graveyard.
- **[new]** Cost-calculation step that counts permanents by subtype on the battlefield
  under a controller and cards by subtype in a graveyard, sums them, reduces generic,
  and locks the result at cast time.
- **[new]** Cost-reduction composition with other reductions and additional costs.
- **[partial]** `cardHasKeyword` finds "Lifelink"; the table's combat pass applies
  lifelink for attackers, but there is no general damage/life engine for noncombat
  damage.
- **[new]** Damage event with lifelink as a static modifier, last-known information and
  prevention handling.

---

## 1106. Flesh // Blood

- **scryfall_id:** `02b40fe4-901a-4832-8d52-a6bb5cc07b63`
- **Name:** Flesh // Blood (DGM 128, rare; Dragon's Maze)
- **Cost / CMC:** `{3}{B}{G}` (Flesh) // `{R}{G}` (Blood) / 7 combined
- **Type line:** Sorcery // Sorcery
- **Colors / identity:** black, green, red / `B,G,R`
- **P/T:** none
- **Keywords (catalog):** `Fuse`
- **Oracle text:**

  > Exile target creature card from a graveyard. Put X +1/+1 counters on target creature, where X is the power of the card you exiled.
  > Fuse (You may cast one or both halves of this card from your hand.)
  > —
  > Target creature you control deals damage equal to its power to any target.
  > Fuse (You may cast one or both halves of this card from your hand.)

### What must be implemented

1. **It is a split card with two sorcery faces.** While it is not on the stack, it has
   both faces. To cast it, the controller chooses **one** half (Flesh or Blood) unless
   they use fuse. The chosen half supplies the name, mana cost, mana value, colors,
   types and rules text of the spell on the stack. The other half does not exist for
   that cast. The catalog's flattened text, combined cost string and combined type line
   cannot represent this choice.
2. **Flesh cast alone: `{3}{B}{G}`, mana value 5, colors black and green.** It is a
   sorcery and can be cast only in the controller's main phase, on their turn, with an
   empty stack. It has two targets chosen as it is cast:
   - target creature card in a graveyard (any player's graveyard);
   - target creature (any player's, any controller).
   On resolution, exile the targeted creature card, then put X +1/+1 counters on the
   targeted creature, where X is the power of the exiled card. The exile and the
   counter placement are sequential in the printed order.
3. **Flesh partial resolution.** If the graveyard-card target is illegal at resolution,
   no card is exiled and the "card you exiled" reference has no value; the creature
   gets no counters. If the creature target is illegal at resolution, the graveyard
   card is still exiled (that target was legal) but no counters are put. If both
   targets are illegal, the spell resolves with no effect (and is not a "countered"
   spell; it simply does nothing). If the graveyard card is exiled but has a power of
   `*` or an undefined power, use the card's power as it exists in the graveyard; a
   characteristic that is `*` outside the battlefield is 0 unless the card defines it
   otherwise.
4. **Blood cast alone: `{R}{G}`, mana value 2, colors red and green.** It is a sorcery
   with two targets chosen as it is cast:
   - target creature you control (the damage source);
   - any target for the damage (player, planeswalker, battle or creature).
   On resolution, the source creature deals damage equal to its power to the damage
   target. The source must still be a creature you control at resolution; if control
   changed or it left the battlefield, that target is illegal and no damage is dealt.
   If the damage target is illegal, no damage is dealt. Damage is dealt by the source
   creature, so that creature's lifelink, deathtouch, infect or other damage modifiers
   apply. The damage is not a fight: the damage target does not deal damage back.
5. **Fuse cast: both halves as one spell, only from hand.** Fuse allows casting one or
   both halves from the hand. To fuse, the controller casts both halves as a single
   spell and pays both costs: `{3}{B}{G}` plus `{R}{G}`, i.e. `{3}{B}{G}{R}{G}` (generic
   3, black 1, green 2, red 1). The fused spell's mana value is 7 and its colors are
   black, green and red. It has both halves' rules text and both halves' target lists;
   all targets are chosen as the fused spell is cast. It resolves as one spell, and the
   halves' instructions are followed in printed order: Flesh first, then Blood. If one
   half's targets are illegal, that half does nothing while the other half still
   resolves as much as possible; if all targets are illegal, the spell resolves with no
   effect.
6. **Fused ordering matters.** Flesh places +1/+1 counters before Blood deals damage.
   If Flesh puts counters on the same creature that Blood uses as its source, Blood
   uses that creature's power at Blood's resolution, including the new counters. If
   Flesh exiles a card with power X, the counters are on the battlefield before Blood's
   damage is calculated.
7. **Fuse is hand-only.** If an effect lets the controller cast the card from a
   graveyard, exile, library or command zone, fuse does not apply; the controller
   chooses one half. If the card is copied, the copy copies the spell as it is (a fused
   spell's copy has both halves), but a copy is not cast and pays no cost.
8. **The card can be countered as a spell.** If the spell is countered, neither half
   resolves. If the fused spell's targets all become illegal, it resolves with no
   effect rather than being "countered"; effects that care about a countered spell do
   not see it. If the controller's spell is copied, the copy resolves independently.

### Choices the seats must expose (H / B)

- **H:** whether to cast Flesh, Blood, or fuse; which graveyard creature card to exile;
  which creature receives the counters; which creature is Blood's source; which
  player/planeswalker/battle/creature receives Blood's damage; whether the fused
  ordering is worth the extra cost; whether to hold the card for a better target.
- **B:** must use the same face selection, the same per-face targets, the same
  generic-plus-colored cost sums, the same printed-order resolution and the same
  partial fizzle. The bot may not treat the card as a single flat "exile and damage"
  spell, may not choose both halves without paying the fused cost, and may not use
  Blood's damage when the source is no longer a legal creature you control.
- Neither seat may fuse from a non-hand zone, choose the same target list for both
  halves, or resolve Blood before Flesh in a fused cast.

### Edge cases

- Cast Flesh alone with both targets legal: exile the creature card, then put X
  counters equal to its power.
- Cast Flesh alone with the graveyard target illegal at resolution: no exile, no
  counters.
- Cast Flesh alone with the creature target illegal at resolution: the card is exiled,
  but no counters are placed.
- Cast Flesh alone with both targets illegal: no effect.
- Cast Flesh alone targeting a creature card with power 0: X is 0; no counters are put
  (zero counters is still a counter-placement event with 0 counters? It puts zero
  counters, so no counters exist).
- Cast Flesh alone targeting a `*`/`*` card in a graveyard: use the card's power as it
  exists in the graveyard; if it is `*` and undefined, it is 0.
- Cast Blood alone with a 5/5 source and a player target: the player loses 5 life (or
  the planeswalker loses 5 loyalty, or the creature is dealt 5 damage).
- Cast Blood alone with a source that has lifelink: the controller gains life equal to
  the damage dealt.
- Cast Blood alone with a source that has deathtouch: the damage is lethal to a
  creature regardless of the amount.
- Cast Blood alone with the source returned to hand in response: the source target is
  illegal; no damage.
- Cast Blood alone with the damage target gaining protection in response: if the
  damage would be from the source and the protection applies, the damage is prevented
  (or the target is illegal for a targeted spell; follow the protection rules).
- Fuse with both halves targeting the same creature for Flesh's counters and Blood's
  source: Flesh resolves first, the counters are placed, then Blood uses the increased
  power.
- Fuse with Flesh's creature target illegal: Flesh does nothing; Blood still resolves
  with its own targets.
- Fuse with Blood's source illegal: Blood does nothing; Flesh still resolves.
- Fuse with all targets illegal: the spell resolves with no effect; it is not
  "countered".
- Fuse with one half's graveyard card exiled and the other half's damage target a
  planeswalker: Flesh exiles and places counters, Blood damages the planeswalker.
- Fuse with the source creature having 0 power: Blood deals 0 damage; lifelink gains 0.
- Fuse with the source creature having negative power: treat the damage as 0; no
  negative damage.
- Fuse with the damage target being a battle: the battle loses that much defense;
  Blood can target a battle because "any target" includes it.
- Fuse with the source creature having trample: irrelevant; this is not combat damage.
- Fuse with the source creature having infect: the damage is dealt as −1/−1 counters or
  poison; apply the source's damage modifiers.
- Fuse with the source creature having wither: same as infect for creature damage.
- Fuse with the source creature having protection from the damage target: protection
  does not stop the source from dealing damage unless the target has protection from
  the source's quality; apply the target's protection.
- The card is cast from exile by an effect: fuse is unavailable; choose one half.
- The card is copied: the copy has the fused halves if the original was fused; the copy
  is not cast.
- The card is cast with an effect that lets the controller pay an alternative cost:
  fuse still requires casting both halves; the alternative cost replaces the total
  cost according to that effect; the engine must not sum the printed costs blindly.
- A cost increase applies: add it to the fused total; a cost reduction applies to the
  generic portion.
- The spell is countered: neither half resolves; the costs are spent.
- A fused spell's Flesh half exiles a card, then the Blood half's source is destroyed
  by the damage? The source deals damage before any state-based actions are checked;
  the damage is dealt.
- The fused spell's Flesh half puts counters on a creature that is also the Blood
  source, and a replacement effect doubles the counters: Blood uses the final power.
- The fused spell's Blood half targets the same creature that received the counters:
  the damage is dealt to it after the counters are placed; toughness is already
  increased.
- The fused spell's Flesh half exiles a card with power 4, and a replacement effect
  doubles the counters: 8 counters are placed; Blood's source power reflects 8 if it
  is the same creature.
- The fused spell's Flesh half exiles a card and the creature target is a token: the
  counters are placed; if the token leaves later, they cease with it.
- The fused spell's Blood half targets a player with protection from the source's
  color? Players do not have protection from colors in the same way; use the actual
  protection rules.
- The fused spell is cast with an empty library? Flesh exiles from a graveyard, not a
  library; no library interaction.
- The fused spell's Flesh half targets a creature card in a graveyard that is also a
  legal target for another effect: the exile happens on resolution; responses can
  remove it.

### Shared primitives needed

- **[new]** Split-card face model with per-face name, cost, mana value, colors, types,
  text and targets.
- **[new]** Fuse cast mode: both halves from hand, combined cost and mana value,
  combined colors, both target lists, printed-order resolution and partial fizzle.
- **[new]** Graveyard-card target ("target creature card in a graveyard") with power
  lookup and exile.
- **[new]** "Any target" targeting (player/planeswalker/battle/creature) and a
  source-creature target whose control is checked at resolution.
- **[new]** Damage event sourced by a creature, using its power and damage modifiers,
  including lifelink/deathtouch/infect.
- **[new]** +1/+1 counter placement from a computed X.
- **[partial]** `getTargetingSpec` would return an "exile target permanent" prompt for
  the front face and miss both actual targets; `parseCardEffects` tags the exile but
  not the power-based damage.

---

## 1107. The Master, Multiplied

- **scryfall_id:** `7f734ca0-91bc-4496-9bd7-2d09415e850f`
- **Name:** The Master, Multiplied (WHO 146, rare; Doctor Who)
- **Cost / CMC:** `{4}{B}{R}` / 6
- **Type line:** Legendary Creature — Time Lord Rogue
- **Colors / identity:** black, red / `B,R`
- **P/T:** 4/3
- **Keywords (catalog):** `Myriad`
- **Oracle text:**

  > Myriad
  > The "legend rule" doesn't apply to creature tokens you control.
  > Triggered abilities you control can't cause you to sacrifice or exile creature tokens you control.

### What must be implemented

1. **Myriad is a triggered ability that triggers when the creature is declared as an
   attacker.** In a game with more than two players, for each opponent other than the
   defending player, the controller may create one token that is a copy of The Master.
   Each token enters the battlefield tapped and attacking that opponent or a
   planeswalker that opponent controls. The choice is made separately for each such
   opponent and may be declined. In a two-player game the set of "opponents other than
   the defending player" is empty, so Myriad creates no tokens.
2. **Tokens are copies of the creature as it currently exists.** They copy the
   copiable characteristics (name, mana cost, colors, types, P/T, rules text, including
   Myriad and the two static abilities) plus any copy effects that apply to the
   original. They do not copy counters, damage, Auras, Equipment, or other continuous
   effects from outside the copy layer. A token copy of The Master is a legendary
   creature token with the same name.
3. **Tokens enter tapped and attacking, not declared as attackers.** Because they are
   put onto the battlefield attacking rather than declared, their own Myriad does not
   trigger; "when this attacks" triggers do not trigger for them. They are attacking
   for combat damage and blocking purposes. The attack target is the chosen opponent
   or a planeswalker that opponent controls; the target identity must be retained.
4. **Delayed exile.** If one or more tokens are created, a delayed triggered ability is
   created that exiles those tokens at the beginning of the next end step. If a token
   has already left the battlefield, it is not affected; if the original leaves, the
   tokens still exist and are still subject to the delayed trigger. The delayed trigger
   is controlled by the player who controlled the Myriad trigger (normally the
   attacker's controller).
5. **The legend-rule exemption is a static ability.** The legend rule (the state-based
   action that would put all but one legendary permanent with the same name controlled
   by the same player into the graveyard) does not apply to **creature tokens** that
   player controls. It does not exempt:
   - non-token legendary permanents (including The Master itself and non-token copies);
   - tokens that are not creatures (for example, a legendary artifact token);
   - tokens controlled by other players.
   A creature token that is legendary and shares a name with a non-token legendary
   permanent does not cause either to be put into the graveyard while it remains a
   creature token. If the token stops being a creature, the exemption no longer
   applies and the legend rule is checked normally.
6. **The sacrifice/exile prevention is a static ability.** Triggered abilities
   controlled by The Master's controller cannot cause that controller to sacrifice or
   exile creature tokens that controller controls. The scope is exact:
   - It applies only to **triggered abilities**, not to activated abilities, spells,
     replacement effects, state-based actions or costs.
   - It applies only when the controller of the triggered ability is The Master's
     controller ("you control").
   - It applies only to the portion of the effect that would cause **that controller**
     to sacrifice or exile **creature tokens that controller controls**.
   - It does not protect non-token creatures, noncreature tokens (such as Treasure),
     or another player's creature tokens.
   - It does not prevent an opponent's triggered ability from causing the sacrifice or
     exile.
   - It does not prevent a triggered ability from causing the controller to sacrifice
     or exile a nontoken creature; that still happens normally.
7. **The interaction with Myriad's own delayed exile.** The delayed trigger created by
   Myriad is a triggered ability controlled by the same player. While The Master is on
   the battlefield, the prevention ability stops that delayed trigger from exiling the
   creature tokens, so the tokens remain. If The Master leaves the battlefield before
   the end step, the prevention is no longer active and the delayed trigger exiles the
   tokens. If The Master leaves and returns before the end step, the prevention is
   active again at resolution and the tokens remain.
8. **Control changes.** If The Master changes controller, the "you" in both static
   abilities changes. The delayed Myriad trigger remains controlled by the player who
   created it. If that player no longer controls The Master, their delayed trigger is
   not protected by the new controller's static ability, so their tokens can be
   exiled. The legend-rule exemption applies to the new controller's creature tokens.
9. **Multiple Myriad instances.** If The Master gains Myriad from another effect (or a
   copy has its own Myriad), each instance triggers separately on the same attack
   declaration. Each instance creates its own set of tokens for each other opponent.
   Each set has its own delayed exile trigger.

### Choices the seats must expose (H / B)

- **H:** whether to attack with The Master; for each other opponent, whether to create
  the token; which opponent or planeswalker each token attacks; whether to rely on the
  exile prevention or expect the tokens to leave; whether to keep The Master back to
  preserve the prevention for other triggered effects.
- **B:** must use the same multiplayer attack-target model, the same per-opponent
  choice, the same token-copy characteristics and the same delayed-exile/prevention
  interaction. The bot may not create a fixed number of tokens regardless of opponent
  count, may not skip the tapped-and-attacking entry, may not apply the legend rule to
  its own creature tokens, and may not let a bot-only token shortcut ignore the
  sacrifice/exile prevention.
- Neither seat may create tokens in a two-player game, copy counters or attachments
  onto the tokens, or let an opponent's triggered ability be stopped by this card.

### Edge cases

- Two-player game: Myriad triggers but creates no tokens; no delayed exile trigger.
- Three-player game, attacking player A: one token is created for opponent B (and one
  for C if there are four players); no token for the defending player A.
- The controller declines the token for one opponent and accepts for another: only the
  accepted token exists; the delayed trigger applies to the created tokens.
- The chosen opponent has a planeswalker: the token may attack the planeswalker
  instead of the player; the choice is made as the token enters.
- The chosen planeswalker leaves before combat damage: the token remains attacking the
  planeswalker's former controller? The attack-target identity must be retained and
  the combat rules for an attacking creature whose target left must be applied; do not
  silently redirect damage to the player.
- The original The Master is destroyed in response to the attack trigger: the Myriad
  trigger still resolves and creates tokens (the source's last-known information is
  used for the copy); the tokens are copies of the creature as it last existed.
- The original leaves before the end step: the delayed trigger is no longer prevented
  by the static ability, so the tokens are exiled.
- The original leaves and returns before the end step: the static ability is active
  again at the delayed trigger's resolution, so the tokens are not exiled.
- The original changes controller before the end step: the original controller's
  delayed trigger is not protected by the new controller's ability, so the tokens are
  exiled (unless another effect protects them).
- Two The Master tokens are created for two opponents: both are legendary creature
  tokens with the same name; the legend-rule exemption lets both stay under the same
  controller. They are attacking different opponents, so they are controlled by the
  same player only if that player is the attacker; yes, the attacker controls all
  Myriad tokens.
- A token copy of The Master is created by another effect while the original is on the
  battlefield: the token is a legendary creature token; the exemption lets it stay.
- A legendary creature token is created that is a copy of a different legendary
  creature: the exemption applies to any creature token you control, not only The
  Master tokens; it stays alongside a non-token legendary with the same name.
- A legendary artifact token (noncreature) is created: the exemption does not apply;
  the legend rule is checked normally.
- A creature token stops being a creature (e.g., becomes an artifact): the exemption
  no longer applies; the legend rule is checked and may put it into the graveyard.
- A triggered ability you control says "sacrifice a creature": you cannot choose your
  creature tokens; you may choose a nontoken creature. If you control only creature
  tokens, the instruction cannot be performed and nothing is sacrificed.
- A triggered ability you control says "exile all creatures": your nontoken creatures
  and opponents' creatures are exiled; your creature tokens are not. The rest of the
  effect happens.
- A triggered ability you control says "each player sacrifices a creature": you cannot
  sacrifice your creature tokens; you sacrifice a nontoken if you have one; opponents
  sacrifice normally.
- An opponent's triggered ability says "you sacrifice a creature": the prevention does
  not apply (the ability is controlled by the opponent); you must sacrifice, including
  a creature token if it is the only legal choice.
- An activated ability you control says "sacrifice a creature": the prevention does
  not apply; you may sacrifice a creature token.
- A spell you control says "exile all creature tokens": the prevention does not apply
  to spells; your creature tokens are exiled.
- A replacement effect would exile a creature token you control: the prevention does
  not apply to replacement effects; the replacement happens.
- A state-based action would put a creature token into the graveyard (e.g., 0
  toughness): the prevention does not apply; the SBA happens.
- Myriad's delayed trigger resolves while The Master is on the battlefield: the trigger
  tries to exile the tokens but is prevented; the tokens remain. The trigger has still
  resolved; it does not wait.
- Myriad's delayed trigger resolves while The Master is phased out: the static ability
  is not active? Phasing out removes the permanent from the game temporarily; treat
  the static ability as not functioning while phased out; the tokens are exiled
  unless another effect protects them. The engine must define phasing; the catalog
  does not.
- A token copy of The Master has Myriad and attacks on a later turn? The token was
  created tapped and attacking; it was not declared as an attacker, so its Myriad did
  not trigger that combat. In a later combat, if it is declared as an attacker, its
  Myriad triggers normally.
- A token copy of The Master has the static abilities; it also exempts creature tokens
  you control from the legend rule and prevents your triggered abilities from
  sacrificing/exiling them. The abilities are redundant but each applies.
- The original The Master is a commander: commander damage is tracked for combat
  damage to a player; the token copies are not commanders (they are copies, not the
  commander card), so their damage is not commander damage unless an effect says
  otherwise. The engine must not mark token copies as commanders.
- A token copy is exiled by an opponent's spell: the prevention does not apply to
  spells; the token is exiled.
- A token copy is exiled by an opponent's triggered ability: the prevention does not
  apply because the ability is controlled by the opponent; the token is exiled.
- A token copy is sacrificed to pay a cost: the prevention does not apply to costs; the
  sacrifice happens.
- The Master is not on the battlefield when a triggered ability you control would
  exile your creature tokens: no prevention; the tokens are exiled.
- The Master is on the battlefield but the triggered ability is controlled by another
  player: no prevention; the tokens are exiled.
- The Master is on the battlefield and the triggered ability would exile a creature
  token you control and a nontoken creature you control: the token is protected, the
  nontoken is exiled.
- The Master is on the battlefield and the triggered ability would cause you to
  sacrifice a creature token you control and an opponent to sacrifice a creature: your
  token is protected; the opponent's sacrifice still happens.

### Shared primitives needed

- **[new]** Multiplayer opponent/attack-target model with a defending player and
  "each other opponent".
- **[new]** Myriad triggered ability: per-opponent optional token copies, tapped and
  attacking, with retained attack-target identity.
- **[new]** Token-copy semantics (copiable values, no counters/attachments) and token
  zone behavior.
- **[new]** Delayed triggered ability at the beginning of the next end step, with
  controller tracking and source-liveness rules.
- **[new]** Static legend-rule exemption filtered to "creature tokens you control".
- **[new]** Static prevention of sacrifice/exile by triggered abilities you control,
  scoped to creature tokens you control and to that controller.
- **[new]** Distinguish triggered abilities from activated abilities, spells,
  replacement effects, costs and SBAs.

---

## 1108. Pegasus Refuge

- **scryfall_id:** `a2bce334-0ae6-4a7d-85db-99ee205ce546`
- **Name:** Pegasus Refuge (TMP 35, rare; Tempest)
- **Cost / CMC:** `{3}{W}` / 4
- **Type line:** Enchantment
- **Colors / identity:** white / `W`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > {2}, Discard a card: Create a 1/1 white Pegasus creature token with flying.

### What must be implemented

1. **It is an enchantment and is cast normally.** It has no enters-the-battlefield
   trigger, no static ability and no other abilities. It can be destroyed, exiled or
   bounced like any enchantment.
2. **The activated ability has a mana cost plus an additional discard cost.** The full
   cost is `{2}` generic plus discarding one card from hand. The controller must have
   both the mana and at least one card in hand to activate. The discard is a cost paid
   as part of activation, before any player receives priority; it is not a target and
   not a resolution choice. The discarded card is chosen by the activating player and
   put into its owner's graveyard (subject to replacement effects).
3. **Timing.** The ability has no "only as a sorcery" restriction, so it can be
   activated at any time the controller has priority: on any turn, in any phase, with a
   nonempty or empty stack, as long as the cost can be paid. It uses the stack and can
   be responded to. It is not a mana ability.
4. **Resolution.** On resolution, create one 1/1 white Pegasus creature token with
   flying. The token is a creature token; it enters untapped and has summoning sickness
   (unless an effect gives it haste). It is white, has power 1, toughness 1, creature
   type Pegasus, and flying; it has no mana cost and mana value 0. If the source
   (Pegasus Refuge) has left the battlefield in response, the ability still resolves
   and the token is created (the source is not needed).
5. **Cost stays paid if the ability is countered or the source leaves.** If the ability
   is countered, or Pegasus Refuge is destroyed in response, the mana and discarded
   card remain spent and no token is created in the countered case; in the source-left
   case the token is still created.
6. **Token creation replacements.** If an effect replaces or doubles token creation,
   apply it; if token creation is prevented, no token. The token's characteristics are
   fixed by the effect, not by the catalog's `buildTokenCard`, which currently builds a
   white 1/1 Spirit Soldier without flying for any other name.
7. **Multiple activations.** The controller may activate the ability repeatedly if
   they have the mana and cards. Each activation discards one card and creates one
   token. The token is independent of the source.
8. **The discard can trigger other abilities.** If the discarded card has a madness or
   other discard trigger, those triggers go on the stack after the activation is
   complete. The token is created when the activated ability resolves, independent of
   the discard trigger's resolution. If a replacement effect changes the discard (for
   example, exile instead), the engine must apply the replacement to the cost and
   still treat the activation as paid (follow the cost-replacement rules); the token is
   created only if the activation was legal and the cost was paid.

### Choices the seats must expose (H / B)

- **H:** whether to activate; which card to discard; whether to hold mana or cards;
  whether to activate at instant speed in response to something; whether to make one
  token or several.
- **B:** must pay the same mana plus discard cost, choose a real card from hand, and
  create the same white 1/1 flying Pegasus token. The bot may not skip the discard,
  may not create the token for free, and may not use a generic 1/1 without flying.
- Neither seat may activate with an empty hand, discard a card from a non-hand zone,
  or create the token if the activation was not paid.

### Edge cases

- Empty hand: the ability cannot be activated (the discard cost cannot be paid).
- One card in hand and enough mana: legal; discard the card, create one token.
- No mana: cannot activate.
- Only `{2}` but the mana is restricted to a non-Pegasus spell: the restricted mana
  cannot pay for this activated ability; the activation is illegal unless unrestricted
  mana is available.
- The ability is activated with an empty stack on the controller's turn: legal.
- The ability is activated in response to a spell: legal; it uses the stack.
- Pegasus Refuge is destroyed in response: the ability still resolves; the token is
  created.
- The ability is countered: the cost is paid; no token.
- The discarded card is a land: legal; the token is created.
- The discarded card is a creature with madness: the madness trigger goes on the
  stack; the token is created when the activated ability resolves.
- A replacement effect exiles the discarded card instead: apply the replacement to the
  cost; the activation is still paid as modified; the token is created.
- A replacement effect prevents the discard: the engine must decide whether the cost
  can be paid; if the discard cannot happen, the activation is illegal. Do not create
  the token without a paid cost.
- A token-creation replacement creates two tokens instead of one: apply it.
- A token-creation prevention creates none: the cost is still paid.
- The token enters with summoning sickness: it cannot attack or use a `{T}` ability
  that turn unless it has haste.
- The token has flying: it can block/attack flying and can be blocked only by flying
  or reach.
- The token is a white creature: effects that care about color see white.
- The token is a Pegasus: effects that care about the Pegasus subtype see it.
- The token is not legendary and has no mana value: effects that care about mana value
  see 0.
- The token leaves the battlefield: it ceases to exist (it is a token).
- Multiple activations in one turn: each discards a card and creates one token.
- The same card cannot be discarded twice; each activation needs a distinct card.
- The ability is copied (e.g., by an effect that copies activated abilities): the copy
  creates a token but does not require the discard cost again (the copy was not
  activated); the engine must distinguish copying an ability from activating it.
- The controller changes after activation: the token is created under the controller
  of the ability at resolution? The ability's controller is the player who activated
  it; the token enters under that player's control. A control change of the source
  does not change the ability's controller.
- Pegasus Refuge is phased out in response: the ability still resolves; the token is
  created.
- The source is a copy of Pegasus Refuge: the copy has the same activated ability.

### Shared primitives needed

- **[new]** Activated ability with a mana cost plus an additional discard cost, using
  the stack and legal at instant speed.
- **[new]** Discard-as-cost handling with replacement effects and hand-zone checks.
- **[new]** Explicit token blueprint for a 1/1 white Pegasus creature with flying;
  `buildTokenCard` cannot produce it.
- **[new]** Token creation replacement/doubling and token-cease-to-exist.
- **[partial]** `parseCardEffects` recognizes "create ... token" and would extract the
  name "Pegasus", but it cannot attach flying or the correct P/T through the current
  token factory.

---

## 1109. Zarichi Tiger

- **scryfall_id:** `7bf5efe4-d9a0-4704-b5ba-3213c946df37`
- **Name:** Zarichi Tiger (GTC 28, common; Gatecrash)
- **Cost / CMC:** `{3}{W}` / 4
- **Type line:** Creature — Cat
- **Colors / identity:** white / `W`
- **P/T:** 2/3
- **Keywords (catalog):** none
- **Oracle text:**

  > {1}{W}, {T}: You gain 2 life.

### What must be implemented

1. **It is a normal creature with an activated ability.** The ability costs `{1}{W}`
   and `{T}`, uses the stack, and can be activated at any time the controller has
   priority and can pay the cost. It is not a mana ability and not a triggered ability.
2. **The tap cost is subject to summoning sickness.** Because the ability's cost
   includes `{T}`, Zarichi Tiger cannot activate it on the turn it enters unless it has
   haste or has been under its controller's control since the beginning of the turn.
   The mana cost `{1}{W}` must also be paid.
3. **Resolution.** On resolution the controller gains 2 life. The source is not needed
   after activation: if Zarichi Tiger leaves the battlefield in response, the ability
   still resolves and the controller gains 2 life. If the ability is countered, the
   cost is still paid and no life is gained.
4. **Life gain is not a cost.** The 2 life is gained on resolution, not paid. It
   triggers "whenever you gain life" abilities after the ability resolves, and it is
   subject to life-gain replacement/prevention effects. If a replacement effect changes
   the amount, the changed amount is gained; if life gain is prevented, no life is
   gained. The controller cannot gain life from this ability if an effect says they
   can't.
5. **Multiple activations.** Each activation requires the Tiger to be untapped and
   costs `{1}{W}`. It can be activated again after it untaps. If it is untapped in
   response to its own activation, the cost was already paid and it can be activated
   again only with another untap effect and another `{1}{W}`.
6. **The gain is to the ability's controller, not necessarily the Tiger's controller
   at resolution.** The ability's controller is the player who activated it. If the
   Tiger changes controller after activation, the original activator still gains the
   life. If the Tiger leaves and returns, the ability on the stack still resolves for
   its controller.

### Choices the seats must expose (H / B)

- **H:** whether to activate; when to activate (main phase, end step, in response);
  whether to hold mana; whether to block or attack with the Tiger instead of tapping
  it.
- **B:** must use the same mana-plus-tap cost, the same summoning-sickness gate and
  the same life-gain resolution. The bot may not gain life without tapping and paying,
  may not treat the ability as a mana ability, and may not gain the life before
  resolution.
- Neither seat may activate the ability with the Tiger tapped or summoning sick, or
  gain life if the ability was countered.

### Edge cases

- The Tiger entered this turn without haste: the `{T}` cost cannot be paid; the
  ability is illegal.
- The Tiger has haste: the ability is legal on the turn it enters.
- The Tiger is tapped: cannot activate.
- No `{1}{W}` available: cannot activate.
- The ability resolves: controller gains 2 life.
- The Tiger is destroyed in response: the ability still resolves; controller gains 2
  life.
- The ability is countered: the cost is paid; no life.
- The Tiger is tapped in response by another effect: the cost was already paid; the
  ability still resolves.
- The Tiger is untapped in response: the ability still resolves once; the untap does
  not create another activation.
- The Tiger changes controller in response: the original activator gains the life.
- A replacement effect doubles the life gain: controller gains 4.
- A replacement effect prevents the life gain: controller gains 0.
- An effect says the controller can't gain life: no life is gained.
- The controller is at 1 life and the ability resolves: they go to 3.
- The controller is at 0 life and has not lost yet (e.g., a replacement): they gain 2;
  state-based actions are checked after resolution.
- The Tiger is a token copy: its activated ability works; if it leaves, the ability
  still resolves.
- The Tiger stops being a creature before activation: the `{T}` cost may still be
  payable on a noncreature permanent (summoning sickness does not apply to
  noncreatures); follow the actual type. If it becomes a creature again, summoning
  sickness may apply.
- An effect gives the Tiger an additional cost: pay it as part of the activation.
- An effect increases the mana cost: pay the increased cost, including the colored
  pip if the increase specifies it.
- The ability is copied: the copy causes its controller to gain 2 life without paying
  the cost again; the engine must distinguish copying from activating.
- A "whenever you gain life" trigger: it goes on the stack after the ability resolves.
- A "whenever a creature becomes tapped" trigger from the tap cost: it goes on the
  stack after activation, before the ability resolves.
- The Tiger is tapped for mana by another effect in response: the cost was already
  paid; the ability still resolves.
- The Tiger is phased out in response: the ability still resolves; the controller
  gains 2 life.

### Shared primitives needed

- **[new]** General activated ability with a mana cost plus a tap cost, using the
  stack, with summoning-sickness enforcement and controller tracking.
- **[new]** Life-gain event with replacement/prevention and "whenever you gain life"
  triggers.
- **[partial]** `getTapAbilityLifeGain` exists but only matches a line that starts with
  `{T}:`; it does not match Zarichi's `{1}{W}, {T}:` line. `canActivateTapAbility`
  covers the tap gate for creatures only.

---

## 1110. Sarkhan, Fireblood

- **scryfall_id:** `8818250f-a844-4430-853e-0a034aa97485`
- **Name:** Sarkhan, Fireblood (J25 593, mythic; Foundations Jumpstart)
- **Cost / CMC:** `{1}{R}{R}` / 3
- **Type line:** Legendary Planeswalker — Sarkhan
- **Colors / identity:** red / `R`
- **P/T:** none
- **Loyalty:** 3
- **Keywords (catalog):** none
- **Oracle text:**

  > +1: You may discard a card. If you do, draw a card.
  > +1: Add two mana in any combination of colors. Spend this mana only to cast Dragon spells.
  > −7: Create four 5/5 red Dragon creature tokens with flying.

### What must be implemented

1. **Planeswalker entry and loyalty counters.** Sarkhan is cast for `{1}{R}{R}` and
   enters with three loyalty counters (the printed loyalty). It is not a creature and
   does not have summoning sickness. Its loyalty abilities may be activated the turn
   it enters.
2. **Planeswalker framework.**
   - Loyalty abilities are activated only as a sorcery: the controller's main phase, on
     their turn, with an empty stack and priority.
   - Only **one loyalty ability of this permanent** may be activated per turn,
     regardless of which one (CR 606.3). The restriction is per planeswalker permanent,
     not per ability.
   - The loyalty cost is paid on activation: `+1` adds one loyalty counter, `−7`
     removes seven. Sarkhan must have at least seven loyalty counters to activate
     `−7`. If a cost brings him to 0, he is put into his owner's graveyard as a
     state-based action after the ability is on the stack; the ability still resolves.
   - Damage dealt to Sarkhan removes loyalty counters. At 0 loyalty he is put into the
     graveyard as an SBA; indestructible does not prevent this. Combat damage to
     Sarkhan is not life loss to his controller.
   - Sarkhan can be attacked. The attacking player chooses Sarkhan or the player as
     the attack target; blockers can block; if unblocked, combat damage removes
     loyalty. If Sarkhan leaves before combat damage, the attacker was attacking him,
     not the player; damage is not redirected to the player.
   - Legend rule: if a player controls two legendary permanents named Sarkhan,
     Fireblood, that player chooses one to keep and the others go to the graveyard as
     an SBA.
3. **First `+1`: optional discard, then draw.** Pay `+1` (add one loyalty counter). On
   resolution, the controller may discard a card. If they discard a card, they draw a
   card. The discard is a resolution-time choice, not a cost and not a target. If the
   hand is empty, the controller cannot discard and does not draw. If they choose not
   to discard, they do not draw. The discard happens before the draw. Apply discard
   replacements; if a replacement means no card was discarded, the "if you do" draw
   does not happen. If the library is empty when drawing, the draw fails and the
   player loses as an SBA after the ability resolves.
4. **Second `+1`: two restricted mana of any combination of colors.** Pay `+1` (add one
   loyalty counter). On resolution, add two mana. Each unit is a color chosen from
   white, blue, black, red and green; "any combination" allows the same color twice
   (for example, `{R}{R}`) or two different colors. Colorless is not a legal choice.
   Each unit carries the restriction "spend this mana only to cast Dragon spells".
   This is a loyalty ability, not a mana ability: it uses the stack, cannot be
   activated while paying a cost, and cannot be activated with the mana it produces.
   The mana is added during resolution and empties at the end of the step/phase as
   usual. The restricted units may pay any part of a Dragon spell's total cost (generic,
   colored, hybrid, or an additional cost of that same cast), but not an activated
   ability, a non-Dragon spell, or a cost that is not part of casting a Dragon spell.
5. **"Dragon spells" means spells with the Dragon subtype.** A creature spell with the
   Dragon subtype qualifies. A changeling creature spell has every creature type and
   therefore is a Dragon spell. A spell with "Dragon" in its name but no Dragon subtype
   does not qualify. A copy of a spell is not cast, so the restriction's spend context
   (casting) does not apply to a copy; the copy pays no cost.
6. **`−7`: four 5/5 red Dragon creature tokens with flying.** Pay `−7` (remove seven
   loyalty counters; Sarkhan must have at least seven). On resolution, create four
   tokens. Each token is a red 5/5 Dragon creature with flying; it enters untapped and
   has summoning sickness. The tokens are not legendary and have no mana value. Token
   creation replacements/doubling apply. If Sarkhan is removed in response, the
   ability still resolves and the tokens are created. If the ability is countered
   (Stifle), the loyalty is still paid and no tokens are created. If the cost brings
   Sarkhan to 0, he is put into the graveyard as an SBA after the ability resolves, but
   the tokens still enter.
7. **Source independence and loyalty bookkeeping.** If Sarkhan leaves the battlefield
   before a loyalty ability resolves, the ability still resolves (the source is not
   needed): the discard/draw, the mana addition and the token creation all happen. If
   the ability is countered, the loyalty cost remains paid. If the ability is copied,
   the copy resolves without another loyalty payment.
8. **No other abilities.** Sarkhan has no static ability, no enters-the-battlefield
   trigger, and no passive restriction beyond the mana restriction on the second
   ability.

### Choices the seats must expose (H / B)

- **H:** which loyalty ability to activate (only one per turn); the discard choice and
  which card; the two colors for the mana ability; which Dragon spell receives the
  restricted mana; whether to use `−7` now or keep loyalty; whether to attack with
  Sarkhan's controller's creatures or attack Sarkhan; how to block attackers aimed at
  Sarkhan.
- **B:** must use the same sorcery-only timing, the same one-loyalty-ability-per-turn
  gate, the same optional discard/draw link, the same two-color choice with duplicate
  colors allowed, the same Dragon-spell predicate, and the same token blueprint. The
  bot may not add loyalty counters directly, may not activate two abilities in one
  turn, may not treat the mana ability as a mana ability, may not create a generic
  1/1 token, and may not skip the loyalty cost.
- Neither seat may activate a loyalty ability at instant speed, activate two loyalty
  abilities in one turn, choose colorless for the mana ability, or spend the restricted
  mana on a non-Dragon spell or an activated ability.

### Edge cases

- Sarkhan enters with 3 loyalty; the controller may activate a `+1` the turn he enters
  (to 4) or the `+1` mana ability (to 4), but not both.
- Sarkhan at 3 loyalty cannot activate `−7` (needs at least 7).
- Sarkhan at 7 loyalty activates `−7`: goes to 0, is put into the graveyard as an SBA
  after the ability resolves, but four Dragon tokens are created.
- Sarkhan at 8 loyalty activates `−7`: goes to 1; tokens are created.
- Sarkhan activates a `+1` with an empty hand: no discard, no draw.
- Sarkhan activates the first `+1` with one card in hand and chooses to discard it:
  discard, then draw one.
- Sarkhan activates the first `+1` with one card in hand and chooses not to discard:
  no discard, no draw.
- The discarded card has madness: the madness trigger goes on the stack; the draw
  happens when the loyalty ability resolves.
- A replacement effect exiles the discarded card instead: if no card was discarded, the
  "if you do" draw does not happen; follow the replacement's result.
- The library is empty when the draw happens: the draw fails; the player loses as an
  SBA after the ability resolves.
- The first `+1` is activated at 1 life with a card in hand: discard, draw, then state
  checks; the life total is unchanged.
- The second `+1` chooses red and red: legal; two red restricted units.
- The second `+1` chooses red and green: legal; one red and one green restricted unit.
- The second `+1` tries to choose colorless: illegal; colorless is not a color.
- The controller produces two restricted units and casts a Dragon creature spell: both
  units may pay its cost.
- The controller produces two restricted units and casts a non-Dragon spell: illegal;
  the units cannot pay.
- The controller produces two restricted units and activates a Dragon permanent's
  ability: illegal; the restriction is to casting a Dragon spell.
- The controller produces two restricted units and casts a changeling creature spell:
  legal; the changeling is all creature types, including Dragon.
- The controller produces the mana and does not spend it: it empties at the end of the
  step/phase.
- The controller casts a Dragon spell with an additional generic cost: the restricted
  units may pay that additional cost as part of the same cast.
- The ability is countered with Stifle: the loyalty cost is still paid; no mana or
  tokens.
- Sarkhan is destroyed in response to a loyalty ability: the ability still resolves
  (discard/draw, mana, or tokens).
- Sarkhan is destroyed in response to the `−7`: the tokens are still created.
- Sarkhan is attacked and dealt lethal combat damage: loyalty is reduced; at 0 he is
  put into the graveyard; this is not life loss.
- Sarkhan is attacked but the attacker is blocked: no damage to Sarkhan.
- Sarkhan is attacked and the attacker has trample: the combat damage assignment to
  Sarkhan removes loyalty; excess trample damage goes to the player only if the
  attacker is attacking the player, not if it is attacking Sarkhan (follow the attack
  target).
- Sarkhan is attacked and leaves before combat damage: the attacker remains attacking
  Sarkhan; no damage is redirected to the player.
- Damage to Sarkhan is prevented: no loyalty loss.
- Damage to Sarkhan from a source with deathtouch: deathtouch does not reduce loyalty
  beyond the damage; loyalty is not toughness.
- A proliferate effect chooses Sarkhan: add one loyalty counter of the kind already
  there (loyalty).
- Two Sarkhans under the same controller: legend rule; the controller chooses one to
  keep; the other goes to the graveyard as an SBA.
- A token copy of Sarkhan: it is a legendary planeswalker token? A copy of a
  planeswalker is a planeswalker permanent, not a creature; the legend rule applies
  unless another effect exempts it. Its loyalty abilities work.
- Sarkhan's controller has an effect that says "you can't activate loyalty abilities":
  no loyalty ability; follow the restriction.
- Sarkhan is phased out: he is treated as not on the battlefield for most purposes; his
  loyalty abilities cannot be activated while phased out.
- Sarkhan is a commander (if the format allows planeswalker commanders): commander
  damage is tracked for combat damage to a player, not for damage to the planeswalker;
  the engine must not apply commander damage to Sarkhan's loyalty.
- The second `+1` is activated with an empty stack and the controller then casts a
  Dragon spell in the same main phase: legal; the mana is available.
- The second `+1` is activated and the controller tries to use the mana to pay for the
  loyalty ability itself: impossible; loyalty is not a mana cost, and the ability is
  already resolving.
- The first `+1` is activated and the discarded card is the only card in hand; the draw
  happens after the discard, so the hand goes from 1 to 0 to 1.
- The first `+1` is activated and the draw is replaced ("draw two instead"): apply the
  replacement.

### Shared primitives needed

- **[new]** Planeswalker framework: loyalty counters, sorcery timing, one loyalty
  ability per turn per permanent, loyalty costs, 0-loyalty SBA, damage to
  planeswalkers, attacking a planeswalker and the legend rule.
- **[new]** Optional discard at resolution with an "if you do" linked draw and
  discard-replacement handling.
- **[new]** Restricted mana with a Dragon-spell predicate, two units, duplicate colors
  and spend-time checking as part of a non-mana loyalty ability.
- **[new]** Token blueprint for four 5/5 red Dragon creature tokens with flying; the
  current token factory would build a 1/1 white creature without flying.
- **[new]** Loyalty-ability source independence, countering and copy semantics.
- **[partial]** `isPlaneswalker` classifies the card and `parseManaCostDetailed` prices
  `{1}{R}{R}`, but there is no loyalty state, no loyalty timing gate and no
  planeswalker combat target.

---

## Cross-cutting notes for this slice

- **The human table cannot legally exercise most of this slice yet.** `Show.tsx` combat
  is attack-only with one opponent target and no declared blockers; there is no
  first-strike damage step and no planeswalker attack target. Aragorn needs first
  strike and renown combat-damage triggers, Kithkin Shielddare needs a real blocking
  status, Sarkhan needs to be attackable, and The Master needs multiplayer attack
  targets. The human seat must be extended before these cards can be considered
  playable, let alone verified.
- **The bot is less capable than the table.** It has a fixed blueprint and a fixed
  `SpellEffect` set, no stack, no triggered abilities and no generic Oracle resolution.
  Any bot implementation of Interplanar Beacon's cast trigger, Aragorn's renown,
  Kithkin's pump, Attire's protection, Leech's cost reduction, Flesh // Blood's split
  halves, The Master's Myriad, Pegasus Refuge's activated token, Zarichi's activated
  life gain or Sarkhan's loyalty abilities would today be a bot-only shortcut unless it
  calls the same shared resolver as the human seat. That is a parity bug by definition.
- **Restricted mana is the most reusable missing piece.** `restricted-mana.ts` proves
  the shape (a mana unit plus a spend context) but is hard-coded to Delighted Halfling.
  Interplanar Beacon and Sarkhan both need multiple units and a spell-subtype predicate;
  building them separately would create two divergent spend checkers.
- **Cost reduction is not a layer.** Gargantuan Leech needs a cast-time calculation
  from two zones. The existing greatest-power helpers are a useful template for
  generic-only reduction, but they must not be stretched to read Caves or to reduce
  colored pips.
- **Split cards and fuse cannot be expressed as text tags.** Flesh // Blood needs face
  selection, combined cost/mana value/colors, per-face targets and printed-order
  resolution. The current `getTargetingSpec` would offer an "exile target permanent"
  prompt for the front face and `parseCardEffects` would tag the exile but not the
  power-based damage.
- **Tokens need explicit blueprints.** `buildTokenCard` only knows Treasure and a white
  1/1 Spirit Soldier. Pegasus Refuge's flying Pegasus and Sarkhan's 5/5 red flying
  Dragons would both be built as wrong vanilla tokens today. The Master's token copies
  need a separate copy path, not a blueprint.
- **The two static rules modifications are easy to mis-implement as bot-only
  conveniences.** The legend-rule exemption must be filtered to creature tokens the
  controller controls, and the sacrifice/exile prevention must be filtered to triggered
  abilities that controller controls. Neither may become a global "tokens can't die or
  be exiled" shortcut.
- **Planeswalkers are absent from both seats.** Sarkhan needs the full loyalty
  framework, not a hard-coded "+1: draw, +1: mana, −7: tokens" bot action. The same
  resolver must handle loyalty costs, once-per-turn, sorcery timing and being attacked.
- **No row in this slice should be promoted.** The ledger status stays `pending`; this
  audit records requirements only. None of the ten cards should be marked `verified`
  until the shared primitives exist and behavioral tests cover both seats.
