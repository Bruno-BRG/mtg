# Batch 12, slice 04 — rules audit (data rows 1131–1140)

Read-only audit. No application code, ledger row, parser or test was changed. The only
artifact produced is this file. Each section records what 100% rules support would
require for the human tabletop seat (**H**) and the bot seat (**B**). An audit is not an
implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1131–1140 excluding
  the header (batch 12, slice 4). Exactly these ten rows, no neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, color
  identity, P/T, loyalty, rarity, set and keywords were read from that table by
  `scryfall_id`; set name and collector number were read from the same row. Every
  `scryfall_id` below is reproduced verbatim from the CSV/catalog row.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver for every ability, choice, target and timing
  gate. A divergence is a rules bug even when it produces plausible play.
- **Status note:** all ten rows are `pending` in the ledger. `pending` only means no
  complete verification is recorded; it does not imply support, and this audit does not
  promote any row. None of these rows may be marked `verified` until the shared
  primitives exist and behavioural tests cover both seats.
- **Terminology:** "Existing" means a reusable capability was observed in this tree,
  "Partial" means a narrow or text-heuristic approximation, and "Missing" / `[new]`
  means it does not exist and must be built once for both seats.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 1131 | 12 | Demon Wall | `13abd96c-d1af-43d0-b3a4-ac3db20e3b51` | FIN 97, uncommon |
| 1132 | 12 | Nyssa of Traken | `bed41499-759d-4a3b-aabb-c462d5831956` | WHO 51, rare |
| 1133 | 12 | Colossus of the Blood Age | `bfa7f0a4-6b65-4e53-ba00-848df260d8e3` | SOS 181, uncommon |
| 1134 | 12 | Kolaghan Stormsinger | `8b6723f5-a7a9-425d-b4b0-f380da578ef8` | DTK 145, common |
| 1135 | 12 | War Elemental | `9cc32bfc-7d87-46d9-a424-eac64eefd7ea` | MRD 112, rare |
| 1136 | 12 | Trial of Zeal | `f4d27f47-6981-4c50-92c3-9712de727b46` | J25 604, uncommon |
| 1137 | 12 | Thunderous Debut | `d98f51ec-8eae-434a-ab62-85bdb6586fa2` | WOE 190, rare |
| 1138 | 12 | Fountain of Cho | `41f352c3-4b63-4174-b2b4-6c19fb8c06ff` | MMQ 317, uncommon |
| 1139 | 12 | Cosmotronic Wave | `ab898473-5e46-489c-97c7-94058f2f6b5d` | CLU 129, common |
| 1140 | 12 | Worldly Counsel | `b454cbdc-b2ff-4b6a-acaf-b7cf52359f0b` | CON 39, common |

## Catalog gaps and special-format caveats (recorded, not worked around)

- The `cards` table stores one row per printing with a single `oracle_text`,
  `type_line`, `power`, `toughness`, `loyalty`, `colors`, `color_identity`, `keywords`,
  `set_code`, `set_name` and `collector_number`. It has **no** fields for layout,
  per-face data, counter state, marked damage, damage history for the current turn,
  face-down status, attacked/attacking/blocking state, attachments, controller/owner
  history, commander or partner eligibility, turn/step, or continuous-effect duration.
  None of the rules below can be inferred from Oracle text alone; the engine must carry
  real state.
- **All ten rows are ordinary black-bordered, playable Magic cards.** Unlike some
  earlier slices, this slice has no silver-bordered, playtest, augment, host or
  non-playable front-card rows. The catalog gaps are state-model gaps, not special-card
  formatting gaps.
- **`src/game/mod.rs` is not a fallback.** The experimental Rust core defines only
  `BasicLand` and `VanillaCreature`, models mana as an untyped `Vec<ManaColor>`, and
  rejects every other card as `Unsupported`. All ten cards in this slice would arrive as
  `Unsupported`; the module is not connected to persisted tables or the UI. It is
  recorded here as existing code, not as support.
- **Nyssa of Traken — Doctor's companion.** The catalog records the keyword, but it has
  no commander/partner metadata, no command-zone legality flags and no second-commander
  bookkeeping. Doctor's companion is a deck-construction permission ("You can have two
  commanders if the other is the Doctor"), not an in-game ability. The engine must
  support two commanders and per-commander tax if Nyssa is built as a commander.
- **Kolaghan Stormsinger — megamorph.** The catalog records `Megamorph` in `keywords`
  and the reminder text in `oracle_text`, but has no face-down object, no morph/megamorph
  cost field and no turn-face-up event. The 2/2 face-down characteristics are
  rules-defined, not catalog data.
- **Thunderous Debut — bargain.** The catalog records `Bargain` and the reminder text;
  it does not record whether a spell was bargained. That is cast-time bookkeeping.
- **Worldly Counsel — domain.** `Domain` is an ability word with no rules meaning by
  itself. The count of basic land types among lands is live game state, not a catalog
  field.
- **Trial of Zeal — Cartouche.** Cartouche is an enchantment subtype printed on other
  cards. The catalog stores `type_line` per card, but Trial's second trigger needs an
  enter-the-battlefield event plus a subtype query against the entering permanent, not a
  text search for the word "Cartouche".
- **Demon Wall — "a counter".** The card says "has a counter on it", which means any
  counter type, not only +1/+1. The catalog and table layer have one numeric `counters`
  field with no type, so this condition cannot currently be evaluated correctly.
- **War Elemental — "was dealt damage this turn".** This requires a per-player,
  per-turn damage history. The table layer has no damage history and the bot engine has
  no general damage event stream.
- **Fountain of Cho — storage counters.** This requires a typed counter named "storage".
  The table's `proliferate` only increments the single numeric `counters` field on
  permanents where it is greater than zero; it cannot add a storage counter as a second
  kind beside another.
- **Cosmotronic Wave — "can't block this turn".** This is a turn-scoped continuous
  restriction. No such duration or blocking-restriction object exists in either seat.
- **Format legality.** If a format excludes any of these printings, that exclusion must
  be explicit. A silent no-op when the card is dealt into a game is a rules bug, not an
  exclusion.

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.
"Existing" means reusable, "Partial" means a card- or seat-specific approximation,
"Missing" must be built once and shared.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed`, `getManaCostTotal`, `formatManaCost`, `canPayMana`,
    `spendMana` / `trySpendMana`. They parse generic mana, the five colors, `{C}`,
    hybrid pairs (solved exactly by `solveHybridExact`) and phyrexian symbols (parsed as
    the colored half). They pay only from a colored pool; there is no alternative cost,
    no additional cost, no X and no life payment. Every printed cost in this slice is
    plain generic/colored and is parseable.
  - `cardHasKeyword` matches the `keywords` column and standalone Oracle keyword lines.
    It detects `Defender`, `Menace`, `Haste`, `Megamorph`, `Flash`, etc., but does not
    enforce any of them, does not query subtypes, and does not know that a face-down
    permanent has no abilities.
  - `isInstantSpeed` returns true for instants and for cards whose `keywords`/Oracle
    lines include Flash. It is a classifier, not a timing engine.
  - `isPermanentCard`, `isPlaneswalker`, `isEquipment`, `isTreasure`, `isTokenCard` are
    classifiers only. `isTokenCard` checks the type line for the word "token".
  - `getEffectiveCreaturePower(card, counters)` adds one numeric `counters` value to the
    printed power; `getGreatestCreaturePower` is built on it. There is no toughness
    helper in this module (the table layer recomputes toughness itself). A power of
    `"*"` parses to 0. There is no typed counter store, so +1/+1, −1/−1, storage and
    other counters cannot coexist unambiguously.
  - `entersTappedInfo` is a regex classifier for "enters tapped" and the shockland
    "pay 2 life" wording. It reports information; it does not install a replacement
    effect. `hasSummoningSickness`, `canCreatureAttack`, `doesAttackTapCard` and
    `canActivateTapAbility` are text/heuristic gates. `canCreatureAttack` refuses a
    tapped creature, a creature with `Defender`, and a summoning-sick creature without
    Haste. It has no notion of a permission such as "can attack as though it didn't have
    defender".
  - `canPlayCardNow` checks printed cost, timing class, land drops and format rules. It
    has no additional or alternative costs, no face-down `{3}` morph cast, no bargain
    sacrifice and no cast-time "as you cast" choice.
  - `getTargetingSpec(card)` returns a targeting spec only for instant/sorcery cards,
    and only a flat `destroy` / `exile` / `bounce` / `damage` against **permanents**. It
    has no player targets, no "any target" (player/planeswalker/battle), no
    triggered-ability targeting, no mass-damage selection and no per-target legality.
  - `parsePhaseTriggers` handles only upkeep/end and only `proliferate`, `draw`,
    `gain_life`, `lose_life`, `scry`; it has no combat-step trigger, attack trigger,
    dies trigger, turn-face-up trigger, subtype-entry trigger or damage trigger.
  - `parseCardEffects` is a text tagger, not a resolver. It tags `draw`, `gain_life`,
    `lose_life`, `scry`, `surveil`, `tutor`, `create_token`, `proliferate`, a flat
    `damage`, a flat `destroy_or_exile_target` and `counter_spell`. It has no discard,
    no sacrifice, no bargain, no look-at-top, no reveal, no bottom-of-library ordering,
    no counter placement, no "can't block", no face-down/morph, no domain count and no
    typed counters.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`, `trigger-stack`.
  - `fixed-mana` covers four free, fixed tap sources (Sol Ring, Llanowar Elves, Elvish
    Mystic, Fyndhorn Elves) and rejects every other card rather than guessing. It does
    not model land mana, costed abilities, choice abilities or scaling output.
  - `filtered-mana` covers Gruul Signet and Talisman of Impulse only; it prices a
    generic cost paid before production and models Talisman's self-damage. It does not
    model land mana.
  - `chosen-mana` covers Arcane Signet, Fellwar Stone and Birds of Paradise; it asks the
    caller for a commander identity or an opponent-land snapshot. `restricted-mana`
    covers Delighted Halfling's spend restriction. Neither covers a land.
  - `mana-activation` is a thin transaction layer over `filtered-mana`; it does not add
    new sources.
  - `land-search` covers Sakura-Tribe Elder and Wood Elves; it searches basic/Forest
    cards, leaves the shuffle to the caller, and does not model an arbitrary top-N look.
  - `battlefield-entries` is The Great Henge-specific (nontoken entry → +1/+1 counter
    and draw) with an explicit "no replacement effects" disclaimer. It is a template,
    not a general ETB resolver.
  - `recursion-power` covers Eternal Witness's ETB return and Goreclaw's cost reduction
    and attack pump. It is card-specific.
  - `equipment` prices an Equip cost and models only "Equipped creature has <keyword>"
    grants (haste/shroud/hexproof); it deliberately does not model +N/+M modification,
    Auras, control changes while attached, or attaching through non-equip effects.
  - `rhonas` covers Fanatic of Rhonas's mana and eternalize; `xenagos` covers Xenagos's
    devotion/combat trigger; `bloom-tender` covers Bloom Tender's color counting. They
    are card-specific helpers, not a general layer or mana engine.
  - `trigger-stack` orders pending triggers APNAP but has no targets, intervening-if
    rechecks, ability/spell copies, delayed triggers, reflexive triggers, replacement
    effects or mana-ability stack exemption.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - One numeric `counters` field per permanent, reused as loyalty for planeswalkers, and
    one boolean `summoningSick`. `getInitialBattlefieldCounters` only seeds a
    planeswalker's printed loyalty; it has no general "enters with counters" support.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (on the caster only),
    `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate` and targeted
    destroy/exile/bounce/damage. `create_token` builds only a Treasure or a white 1/1
    Spirit Soldier. `proliferate` only increments the single numeric `counters` field
    on permanents where `counters > 0`; it cannot proliferate players, poison, loyalty
    or multiple counter kinds. Damage in `applyEffectsBatch` hits the first opponent,
    not a chosen player or permanent.
  - Combat is attack-only: `attackingUids` plus one `selectedCombatTarget` opponent. The
    opponent's blocks are chosen by `defendAgainst` from `botEngine.ts`; there is no
    declared-blocker state on the human side, no blocking-creature identity retained, no
    attack-target model (player / planeswalker / battle), no first-strike damage step and
    no trample, menace, protection, flying/reach or "can't block" enforcement. Tapping
    on attack uses `doesAttackTapCard` (vigilance-aware).
  - There is no layer/continuous-effect object, no "until end of turn" duration, no
    replacement/prevention layer, no typed counter store, no face-down/morph state, no
    additional/alternative-cost pipeline, no cast-time "as you cast" bookkeeping, no
    look-at-top/reveal/bottom-ordering UI beyond scry and land search, and no
    per-player damage history or domain count.
  - `adjustCounter` and `adjustLoyalty` are manual sandbox helpers; both return early in
    `strictRules`. `sacrificeTreasureForMana` is a table-side Treasure helper, not a
    general sacrifice or mana-ability resolver.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones (`library`, `hand`, `battlefield`, `graveyard`), a fixed colored
    mana pool, one numeric `counters` per `BotPermanent`, and narrow custom events
    (`damage_you`, `remove_your_permanent`). `hasKeyword` is a bot-local lowercase
    `oracle_text.includes` helper, not the shared `cardHasKeyword`.
  - No stack, no priority, no triggered-ability machinery, no typed counters, no
    additional/alternative costs, no X costs, no poison, no loyalty, no modal spells, no
    attack-target model, no Auras, no copies, no face-down/morph, no domain, no
    storage counters, no look-at-top/reveal, no discard-as-effect and no sacrifice cost.
  - Combat is a heuristic: `defendAgainst` picks a "safe" blocker or a chump blocker,
    mutates life/commander damage, and never enforces menace, "can't block", protection,
    flying/reach, first strike or trample. It is not a rules resolver.
  - `runBotStep` discards down to seven at cleanup; there is no "no maximum hand size"
    static and no per-player damage history for the current turn.
- Experimental Rust engine `src/game/mod.rs`
  - `CardDefinition` has only `BasicLand`, `VanillaCreature` and `Unsupported`;
    unsupported cards are rejected with `GameError::UnsupportedCard`.
  - `Game` has players with hand/library/battlefield, untyped mana as
    `Vec<ManaColor>`, a priority/pass loop and a stack of `StackSpell` creature spells.
    Commands are `PlayLand`, `TapLand`, `CastCreature` and `PassPriority`.
  - It has no abilities, no counters, no damage, no combat, no triggers, no library
    manipulation, no sacrifice/discard and no continuous effects. It cannot represent
    any card in this slice.

## Slice-level missing primitives (shared by both seats)

- **Typed counter store and counter pipeline.** Per permanent and per player, with
  counter kinds (`+1/+1`, `−1/−1`, storage, loyalty, poison, etc.), counts, an
  "any counter" predicate, counter-placement replacement effects and counter-placement
  triggers. Needed by Demon Wall ("has a counter", two +1/+1), Kolaghan Stormsinger
  (megamorph +1/+1), War Elemental (+1/+1 per damage), Fountain of Cho (storage
  counters), and proliferate interactions. `[new]`
- **Triggered-ability engine with a zone/event bus.** Enters, attacks, dies, turned face
  up, "a Cartouche you control enters", "an opponent is dealt damage", "you sacrifice
  one or more artifacts this way", and reflexive triggers. Needs target selection at
  announcement, optional resolution-time choices, "unless" conditions checked at
  resolution, APNAP ordering, source-liveness checks, control snapshots, and per-target
  partial resolution. Needed by every non-vanilla card in this slice. `[new]`
- **Combat model with declaration and restrictions.** Declared attackers, declared
  blockers with identity, attack targets, menace (two or more blockers), defender
  waiver, "can't block this turn", protection, and a damage assignment step. The current
  bot heuristic and the table's attack-only model cannot be used as the shared resolver.
  Needed by Demon Wall, Nyssa, War Elemental, Cosmotronic Wave and any blocking decision.
  `[new]`
- **Continuous-effect and layer system with durations.** Source, affected objects,
  layer (4 types/subtypes, 6 abilities, 7c P/T), timestamp, duration ("until end of
  turn", "this turn", "as long as ..."), and recomputation on control/type/zone change.
  Needed by the defender-waiver permission, haste grants, "no maximum hand size",
  "can't block this turn", face-down characteristics and any Cartouche/Doctor subtype
  query. `[new]`
- **Damage, life and life-history engine.** Damage to players, creatures, planeswalkers
  and battles; mass damage to "each creature your opponents control"; prevention and
  protection; lifelink/infect; damage triggers; life gain/loss as separate events; and a
  per-player "was dealt damage this turn" flag. Needed by Colossus of the Blood Age,
  War Elemental, Trial of Zeal and Cosmotronic Wave. `[new]`
- **Zone-change / death / sacrifice / discard bus.** Battlefield→graveyard ("dies"),
  sacrifice as a cost or effect (including "any number"), token cease-to-exist,
  commander replacement, discard events and their replacements. Needed by Nyssa,
  Colossus, Thunderous Debut, War Elemental and any dies/attack trigger interaction.
  `[new]`
- **Library-manipulation primitives.** Look at the top X (not draw), reveal up to N
  qualifying cards, choose one and put it into hand, put the chosen cards onto the
  battlefield or into hand, put the rest on the bottom in a chosen order, and shuffle.
  Looking at an empty library must not cause a loss. Needed by Thunderous Debut and
  Worldly Counsel. `[new]`
- **Additional and alternative cost bookkeeping.** Bargain (optional sacrifice as the
  spell is cast, with a bargained flag carried to resolution) and megamorph (face-down
  cast for `{3}`, then a turn-face-up special action for the megamorph cost). Costs are
  paid even if the spell is countered. Needed by Thunderous Debut and Kolaghan
  Stormsinger. `[new]`
- **Face-down / morph framework.** A face-down permanent/spell is a colorless 2/2
  creature with no name, no types or subtypes, no text and mana value 0; turning face up
  is a special action usable any time its controller has priority; megamorph adds a
  +1/+1 counter as part of that action; a "turned face up" trigger goes on the stack.
  Manifest/cloak are distinct turn-up permissions and must not be conflated with
  megamorph. Needed by Kolaghan Stormsinger. `[new]`
- **Domain / basic-land-type count.** Count the distinct basic land types (Plains,
  Island, Swamp, Mountain, Forest) among lands the resolving player controls, after
  layer-4 type changes, at resolution time. A land with two basic types contributes two;
  multiple lands with the same type contribute once. Needed by Worldly Counsel. `[new]`
- **Multiplayer opponent sets and per-opponent tracking.** "each opponent", "an
  opponent" and "your opponents" relative to the resolving ability's controller, with
  separate damage, life and counter records per player. The current table resolves mass
  effects against one opponent and the bot tracks only a single human seat. `[new]`
- **Commander/deck-construction metadata.** Two-commander decks (Doctor's companion:
  the other commander must be the Doctor), per-commander tax and command-zone
  replacement. The catalog has no commander flag and the table layer has only a generic
  `commandZone`. Needed by Nyssa if she is a commander. `[new]`
- **Legend rule.** If a player controls two legendary permanents with the same name,
  that player keeps one and the others go to the graveyard as a state-based action.
  Needed by Nyssa. `[new]`
- **One shared resolver.** All of the above must be callable by H and B through the same
  functions. A bot-only `hasKeyword`, a heuristic block, a direct life subtraction, a
  direct counter increment or a direct draw is a parity bug.

---

## 1131. Demon Wall

- **scryfall_id:** `13abd96c-d1af-43d0-b3a4-ac3db20e3b51`
- **Name:** Demon Wall (FIN 97, uncommon; Final Fantasy)
- **Cost / CMC:** `{1}{B}` / 2
- **Type line:** Artifact Creature — Demon Wall
- **Colors / identity:** black / `B`
- **P/T:** 3/3
- **Keywords (catalog):** Menace, Defender
- **Oracle text:**

  > Defender
  > Menace (This creature can't be blocked except by two or more creatures.)
  > As long as this creature has a counter on it, it can attack as though it didn't have defender.
  > {5}{B}: Put two +1/+1 counters on this creature.

### What must be implemented

1. **Artifact creature.** Demon Wall is both an artifact and a creature. It is affected
   by artifact removal and creature removal, can be sacrificed as an artifact, and is a
   creature for blocking, summoning sickness, damage and combat. Its color is black; its
   color identity is black.
2. **Defender.** A creature with defender can't attack. This is a static restriction,
   not a triggered ability. It does not prevent blocking, activating abilities or being
   targeted. It applies in the declare attackers step; if Demon Wall is not a legal
   attacker at that moment, it cannot be declared.
3. **"As long as this creature has a counter on it, it can attack as though it didn't
   have defender."** This is a conditional continuous permission.
   - The condition is **any counter on this permanent**, of any kind: `+1/+1`, `−1/−1`,
     storage, charge, etc. It is not limited to `+1/+1` counters and is not limited to
     counters placed by Demon Wall's own ability.
   - The permission is evaluated when attackers are declared. If the condition is true
     at that moment, Demon Wall may be declared as an attacker even though it still has
     defender. If the condition is false, it cannot.
   - The permission does **not** remove defender. Demon Wall still "has defender" for
     effects that check for it, and a second restriction ("can't attack", "can't attack
     alone", etc.) still applies. The permission only waives the defender restriction.
   - The permission does not waive summoning sickness. Demon Wall must still have been
     under its controller's control since that player's most recent turn began, or have
     haste, to attack.
   - If the counter is removed after attackers are declared, Demon Wall remains
     attacking; attack legality is checked at declaration. If the counter is added after
     the declare attackers step, it cannot retroactively attack in that combat.
4. **Menace.** A creature with menace can't be blocked except by two or more creatures.
   - The restriction applies when blockers are declared. A single blocking creature is
     not a legal block; two or more creatures may block it.
   - The two or more blockers need not be controlled by the same player if the combat
     permits multiple defending players, but only creatures allowed to block that
     attacker can be declared.
   - The restriction is checked at declaration. If two creatures are declared as
     blockers and one later leaves the battlefield, the remaining creature is still
     blocking; the "two or more" requirement is not rechecked after declaration.
   - Menace does not affect Demon Wall when it blocks; it only restricts being blocked.
5. **Activated ability `{5}{B}: Put two +1/+1 counters on this creature.`**
   - It is an activated ability of the permanent, controlled by its controller, with no
     targets and no tap symbol. It may be activated any time that player has priority,
     including during combat, and it uses the stack. It is not a mana ability.
   - The cost is `{5}{B}`; it must be paid from the player's mana pool using the normal
     cost rules (five generic, one black).
   - On resolution, put two `+1/+1` counters on Demon Wall as one counter-placement
     event. Counter-placement replacements apply (for example, a doubling effect). If
     Demon Wall is no longer on the battlefield, no counters are put on it.
   - Because it has no tap symbol, summoning sickness does not prevent activation on the
     turn Demon Wall enters. It can be activated before combat to satisfy the
     counter condition and enable an attack, but it cannot remove summoning sickness.
   - A single activation is enough to satisfy "has a counter on it"; the second counter
     is extra size. One counter of any other kind would also satisfy the condition.
6. **Counter semantics.** `+1/+1` counters modify power and toughness in layer 7c and
   are not a pump. They persist across turns, can be proliferated, and trigger
   counter-placement triggers. They do not themselves grant the attack permission; the
   permission cares about the existence of any counter.

### Choices the seats must expose (H / B)

- **H:** whether to spend `{5}{B}` to add counters before combat (enabling an attack and
  growing the body); whether to attack once enabled and which opponent/planeswalker to
  attack; whether to hold the activation for after blockers or in response to removal;
  which creature to block with Demon Wall on defense.
- **B:** must use the same "any counter" predicate, the same defender waiver, the same
  menace block legality and the same activated-ability cost/timing. The bot must not
  treat only `+1/+1` counters as enabling, must not let Demon Wall attack with no
  counter, and must not bypass the mana cost.
- Neither seat may treat the permission as removing defender permanently, apply
  summoning-sickness immunity, or let a single creature block a menacing Demon Wall.

### Edge cases

- No counter and no haste: Demon Wall cannot attack, even if it has been on the
  battlefield since a previous turn.
- Entered this turn with a counter: it still cannot attack unless it has haste; the
  permission does not remove summoning sickness.
- One `+1/+1` counter from its own ability: it can attack. The second counter is not
  required for the permission.
- A `−1/−1` counter (assuming Demon Wall survives) satisfies "has a counter"; so does a
  storage, charge or other counter.
- The counter is removed after attackers are declared: Demon Wall keeps attacking.
- The counter is added after the declare attackers step: no retroactive attack.
- The `{5}{B}` ability is activated in response to removal: the counters resolve first
  only if the ability resolves first; the ability does not make Demon Wall indestructible.
- The ability is countered (e.g., Stifle): no counters; mana is still spent.
- Demon Wall dies before the ability resolves: no counters.
- Menace, one declared blocker: illegal block; the attacker is unblocked if no other
  legal block is declared.
- Menace, two declared blockers, one later destroyed: the other remains blocking.
- Menace, two blockers declared but one is illegal at declaration (e.g., tapped or
  unable to block): only the legal blocker counts, so a single legal blocker is not
  enough.
- Menace and "can't be blocked" effects: the more restrictive applicable rule wins.
- Demon Wall blocks normally; menace is irrelevant on defense.
- Demon Wall is an artifact creature: artifact removal and creature removal both apply;
  sacrificing it as an artifact is legal.
- Demon Wall changes controller after attackers are declared: it remains attacking; the
  new controller does not get a new attack declaration.
- Demon Wall is a token copy: the same rules apply; if it leaves, it ceases to exist.

### Shared primitives needed

- **[partial]** `parseManaCostDetailed` / `canPayMana` / `spendMana` handle `{5}{B}`;
  `cardHasKeyword` detects Defender and Menace; `canCreatureAttack` already refuses a
  defender and a summoning-sick creature.
- **[new]** Typed counter store with an "any counter" predicate and the two-counter
  placement event.
- **[new]** Conditional continuous permission "can attack as though it didn't have
  defender" with a live condition and no permanent removal of defender.
- **[new]** Menace enforcement in a real declare-blockers step, with blocker identity
  retained after declaration.
- **[new]** Activated-ability resolver with cost payment, stack use, priority and
  source-liveness checks.
- **[new]** Layer 7c counter modification shared with combat power/toughness.

---

## 1132. Nyssa of Traken

- **scryfall_id:** `bed41499-759d-4a3b-aabb-c462d5831956`
- **Name:** Nyssa of Traken (WHO 51, rare; Doctor Who)
- **Cost / CMC:** `{3}{U}` / 4
- **Type line:** Legendary Creature — Human Scientist
- **Colors / identity:** blue / `U`
- **P/T:** 3/4
- **Keywords (catalog):** Sonic Booster, Doctor's companion
- **Oracle text:**

  > You have no maximum hand size.
  > Sonic Booster — Whenever Nyssa of Traken attacks, sacrifice any number of artifacts. When you sacrifice one or more artifacts this way, tap up to that many target creatures and draw that many cards.
  > Doctor's companion (You can have two commanders if the other is the Doctor.)

### What must be implemented

1. **"You have no maximum hand size."** A static ability of the permanent affecting its
   controller.
   - While Nyssa is on the battlefield under a player's control and has not lost all
     abilities, that player has no maximum hand size (normally seven). The cleanup step
     does not require a discard for that player.
   - If Nyssa leaves the battlefield, changes controller or loses all abilities, the
     effect ends immediately and the normal maximum hand size applies again at the next
     cleanup step.
   - Multiple copies are redundant. Other "no maximum hand size" effects are redundant
     with it.
   - This is not a triggered ability and makes no choices.
2. **Attack trigger: "Whenever Nyssa of Traken attacks, sacrifice any number of
   artifacts."**
   - Triggers when Nyssa is **declared as an attacker** during the declare attackers
     step. It does not trigger when she is put onto the battlefield attacking, when she
     blocks, or when an effect merely causes her to be attacking. Extra combat phases
     produce extra attack declarations and extra triggers.
   - The trigger goes on the stack after attackers are declared and can be responded to.
     It has no targets.
   - On resolution, its controller chooses any number of artifacts they control (zero or
     more) and sacrifices them simultaneously. "Any number" includes zero.
   - The sacrifice is an effect, not a cost and not a target. Hexproof, shroud,
     protection and ward are irrelevant. "Can't be sacrificed" effects prevent a
     permanent from being chosen. Sacrificing an artifact creature causes it to die;
     dies triggers apply. A token artifact is sacrificed and then ceases to exist.
   - If Nyssa leaves the battlefield before this trigger resolves, the trigger still
     resolves; the controller still sacrifices artifacts. The ability does not reference
     Nyssa after triggering. If Nyssa changes controller, the trigger's controller is
     the player who controlled her when she attacked, and that player chooses and
     sacrifices their own artifacts.
3. **Reflexive trigger: "When you sacrifice one or more artifacts this way, tap up to
   that many target creatures and draw that many cards."**
   - This is a separate triggered ability that triggers only if at least one artifact was
     sacrificed to the first trigger. It goes on the stack after the first trigger
     resolves; players can respond to it.
   - Let N be the number of artifacts sacrificed this way. On announcement, choose up to
     N target creatures (any controller, including the sacrificing player's own and
     opponents' creatures). Targets must be distinct. Choosing zero targets is legal.
   - On resolution, tap each still-legal target and draw N cards. The draw count is N,
     not the number of targets actually tapped.
   - Target legality uses the normal rules. Shroud makes a creature illegal for any
     player; hexproof makes it illegal for opponents of its controller; protection from
     blue makes it illegal for this blue source's ability; ward triggers on targeting
     and, if unpaid, counters the reflexive trigger.
   - Tapping is an effect, not a cost. Tapping an already-tapped creature is legal and
     does nothing. "Can't become tapped" effects prevent the tap but do not reduce the
     draw. Tapping an attacking creature does not remove it from combat.
   - If all of the reflexive trigger's targets are illegal on resolution, the ability
     does not resolve and no cards are drawn (CR 608.2b). If at least one target remains
     legal, it resolves, taps the remaining legal targets and draws N. If the ability
     was announced with zero targets, it resolves and draws N.
   - The draw is a normal draw: draw replacements apply, and drawing from an empty
     library causes the player to lose as a state-based action after the ability
     finishes resolving. Drawing N cards is one instruction but N individual draws;
     draw triggers see the appropriate events.
   - If Nyssa leaves the battlefield before the reflexive trigger resolves, it still
     resolves. If Nyssa changes controller, the original trigger's controller still
     controls the reflexive trigger and draws.
4. **Sonic Booster.** Sonic Booster is an ability word with no rules meaning; only the
   printed rules text matters. It does not create a separate keyword ability, counter or
   marker.
5. **Doctor's companion.** A deck-construction permission: Nyssa may be one of two
   commanders if the other commander is the Doctor. It has no in-game triggered or
   activated ability. If Nyssa is a commander, she uses the command zone, commander tax
   and commander replacement rules; the second commander has its own tax and command-zone
   identity. If Nyssa is not a commander, the keyword does nothing in play.
6. **Legendary.** If a player controls two legendary permanents named Nyssa of Traken,
   that player chooses one to keep and the others are put into the graveyard as a
   state-based action. The legend rule is not a sacrifice and does not trigger
   "sacrifice" abilities; it does cause a death if the permanent was a creature.

### Choices the seats must expose (H / B)

- **H:** whether to attack with Nyssa (enabling the sacrifice and draw); on the first
  trigger, how many and which artifacts to sacrifice (including zero); on the reflexive
  trigger, which up to N creatures to tap and whether to decline targets; how to value
  sacrificing artifact creatures or mana rocks against cards and tempo.
- **B:** must use the same attack trigger, the same "any number" sacrifice choice, the
  same reflexive trigger (not an immediate tap/draw), the same distinct-target legality
  and the same draw count. The bot must not automatically sacrifice every artifact, must
  not draw without a sacrifice, and must not tap more creatures than artifacts
  sacrificed.
- Neither seat may sacrifice a non-artifact, treat the sacrifice as a cost paid at
  trigger time, draw cards when zero artifacts were sacrificed, or skip the "no maximum
  hand size" static.

### Edge cases

- Nyssa attacks with no artifacts available: choose zero; no reflexive trigger; no draw.
- Sacrifice one artifact: reflexive trigger with "up to one target creature"; may tap
  zero or one and draws one.
- Sacrifice three artifacts: tap up to three distinct creatures and draw three. A
  creature may not be chosen twice.
- One of the reflexive targets leaves, gains shroud or gains protection from blue before
  resolution: that target is illegal; the ability still resolves, taps the remaining
  legal targets and draws N.
- All reflexive targets become illegal: the reflexive ability does not resolve; no draw.
- Zero targets were chosen: the reflexive ability resolves and draws N.
- Nyssa is destroyed in response to her attack trigger: the first trigger still
  resolves, artifacts are still sacrificed, and the reflexive trigger still triggers.
- Nyssa leaves the battlefield before the reflexive trigger resolves: it still resolves.
- Nyssa changes controller after attacking: the original controller sacrifices and
  draws; the new controller does not.
- A sacrificed artifact creature dies: its dies triggers apply. A sacrificed artifact
  token ceases to exist after being sacrificed.
- An artifact has "can't be sacrificed": it cannot be chosen.
- A replacement effect changes a sacrifice to exile: the artifact is still sacrificed
  for the cost/effect? The engine must record the sacrifice event; a replacement that
  exiles instead changes the destination but the permanent left the battlefield and the
  "sacrifice one or more artifacts this way" event occurred. The audit records this as
  an engine bookkeeping decision to make explicitly.
- Nyssa is a commander and dies: her owner may move her to the command zone instead of
  the graveyard; this is a replacement, not a death if chosen.
- Two Nyssas are on the battlefield under one player: legend rule; one goes to the
  graveyard.
- Nyssa is not a creature (e.g., loses all abilities or becomes another type) but is
  still a permanent: the attack trigger cannot trigger (she cannot attack as a
  noncreature), and the no-maximum-hand-size ability may have been removed.
- Nyssa is put onto the battlefield attacking by an effect: no attack trigger, because
  she was not declared as an attacker.
- Extra combat phase: each declaration of Nyssa as an attacker triggers again.
- Nyssa is face down (if a manifest effect applies): a face-down permanent has no
  abilities, so no Sonic Booster trigger and no no-maximum-hand-size static until turned
  face up.
- The reflexive trigger is countered (e.g., Stifle): no tap and no draw; the artifacts
  remain sacrificed.
- The reflexive trigger's controller has an empty library: the draw fails; the player
  loses as a state-based action after the ability finishes; the taps still happen first
  during resolution.

### Shared primitives needed

- **[partial]** `parseManaCostDetailed` / `canPayMana` handle `{3}{U}`; `cardHasKeyword`
  detects the keywords but cannot enforce or interpret them; the table's zones include a
  library and hand.
- **[new]** Attack-declaration event and attack trigger with a resolution-time "any
  number" sacrifice choice.
- **[new]** Artifact filter and sacrifice-as-effect resolution, including simultaneous
  sacrifices, "can't be sacrificed" and token cease-to-exist.
- **[new]** Reflexive triggered ability ("when you sacrifice ... this way") with its own
  stack object and its own targets.
- **[new]** Up-to-N distinct target selection with per-target legality and partial
  fizzle.
- **[new]** Tap-as-effect and a draw engine that counts actual draws.
- **[new]** Static "no maximum hand size" and its removal when the source leaves.
- **[new]** Legend rule and Doctor's companion two-commander deck-construction support.

---

## 1133. Colossus of the Blood Age

- **scryfall_id:** `bfa7f0a4-6b65-4e53-ba00-848df260d8e3`
- **Name:** Colossus of the Blood Age (SOS 181, uncommon; Secrets of Strixhaven)
- **Cost / CMC:** `{4}{R}{W}` / 6
- **Type line:** Artifact Creature — Construct
- **Colors / identity:** red and white / `R,W`
- **P/T:** 6/6
- **Keywords (catalog):** none
- **Oracle text:**

  > When this creature enters, it deals 3 damage to each opponent and you gain 3 life.
  > When this creature dies, discard any number of cards, then draw that many cards plus one.

### What must be implemented

1. **Artifact creature.** It is both an artifact and a creature, multicolor red and
   white. It is affected by artifact removal and creature removal, can be sacrificed as
   an artifact, and participates in combat normally. It has no printed keyword abilities.
2. **ETB trigger: "When this creature enters, it deals 3 damage to each opponent and you
   gain 3 life."**
   - Triggers whenever Colossus enters the battlefield from any zone (cast, reanimated,
     blinked, put onto the battlefield, token copy), not when it is cast. It goes on the
     stack after it is on the battlefield and can be responded to or countered.
   - "Each opponent" is evaluated relative to the controller of the trigger, which is
     the player who controlled Colossus when it entered. In a two-player game that is
     the single other player; in multiplayer it is every opponent, not teammates and not
     the controller.
   - On resolution, Colossus deals 3 damage to each opponent simultaneously. It is a red
     source. Damage to a player causes that player to lose 3 life unless prevented.
     Prevention, protection from red, "can't lose life" and replacement effects apply.
     Damage triggers and life-loss triggers fire as appropriate. A player at 3 or less
     life loses as a state-based action after the trigger resolves.
   - The controller then gains 3 life as a separate life-gain event. "Can't gain life"
     and life-gain replacement effects apply. Life-gain triggers fire once for the
     single 3-life event.
   - The damage and the life gain are printed in that order. If Colossus leaves the
     battlefield before the trigger resolves, the trigger still resolves and still deals
     the damage and gains the life.
   - If Colossus is a token copy, the token's controller is the controller of the
     trigger and gains the life.
3. **Dies trigger: "When this creature dies, discard any number of cards, then draw that
   many cards plus one."**
   - "Dies" means put into a graveyard from the battlefield. It is not any graveyard
     entry: discarding, milling or exiling is not dying. A commander moved to the command
     zone instead of the graveyard did not die and does not trigger this. A token that
     goes to the graveyard and then ceases to exist did die.
   - The trigger goes on the stack after the death event. It resolves even though its
     source is no longer on the battlefield. Its controller is the player who controlled
     Colossus when it died (its last known controller).
   - On resolution, its controller chooses any number of cards in their hand (zero or
     more) and discards them simultaneously. Then they draw that many cards plus one.
   - The discard is an effect, not a cost. Discard replacements apply; the count of
     cards actually discarded is what "that many" uses. Discard triggers (madness,
     "whenever you discard") fire.
   - The draw is N + 1 separate draws, where N is the number actually discarded. Draw
     replacements apply. Drawing from an empty library causes a loss as a state-based
     action after the trigger finishes resolving, but the trigger still resolves as far
     as possible.
   - If the player has no cards in hand, discard zero and draw one.
   - If Colossus changes controller before the dies trigger resolves, the trigger's
     controller is still the player who controlled it when it died; that player
     discards and draws.
4. **No other abilities.** Colossus has no activated abilities, no alternative or
   additional costs, no targets on either trigger and no modes.

### Choices the seats must expose (H / B)

- **H:** the ETB has no choices (it automatically hits every opponent and gains 3 life).
  The dies trigger's only choice is how many cards to discard (zero through hand size)
  and which ones, balancing cards in hand against drawing that many plus one.
- **B:** must use the same "each opponent" set, the same damage/life event pipeline, the
  same discard count and the same draw count. The bot must not damage only one opponent,
  gain life per opponent, discard as a cost, or draw one card regardless of the number
  discarded.
- Neither seat may target a single opponent, prevent the life gain by skipping it, or
  draw N + 1 without discarding N.

### Edge cases

- Two-player game: one opponent takes 3 damage; the controller gains 3 life.
- Multiplayer: every opponent takes 3 damage; the controller gains 3 life once, not once
  per opponent.
- An opponent has protection from red or a damage-prevention shield: that opponent takes
  0 damage (or less), but the controller still gains 3 life.
- An opponent has "can't lose life": the damage is still dealt; the life loss is
  prevented; damage triggers still see the damage.
- The controller has "can't gain life": no life is gained; the damage is still dealt.
- Colossus has lifelink from another effect: the controller gains additional life equal
  to the damage dealt to opponents.
- Colossus has infect from another effect: damage dealt to an opponent is dealt as
  poison counters instead of life loss. The damage was still dealt for triggers.
- The ETB trigger is countered: no damage and no life gain.
- Colossus is destroyed in response to its ETB trigger: the trigger still resolves and
  deals the damage and gains the life.
- Colossus dies with an empty hand: discard zero, draw one.
- Colossus dies with two cards discarded: draw three.
- Colossus dies with an empty library: the draw fails; the player loses as a state-based
  action after the trigger resolves.
- A discard replacement exiles a card instead of discarding it: the engine must count
  cards actually discarded for "that many". If the replacement means no card was
  discarded, N decreases; if the card is still discarded to another zone (madness), it
  counts.
- A draw replacement changes the draw: apply it to all N + 1 draws.
- Colossus is a token: it dies, the dies trigger fires, and the token ceases to exist
  after leaving the battlefield.
- Colossus is a commander and its owner moves it to the command zone instead of the
  graveyard: it did not die; no dies trigger.
- Colossus dies simultaneously with other creatures: the dies trigger is put on the
  stack with the other triggers in APNAP order.
- The dies trigger is copied: each copy makes its own discard/draw choice and resolves
  separately.
- Colossus changes controller before the dies trigger resolves: the player who
  controlled it at death discards and draws.
- Colossus loses all abilities before dying: no dies trigger.

### Shared primitives needed

- **[partial]** `parseCardEffects` tags `gain_life` and a flat `damage` amount, and the
  table has an `opponents` list and a graveyard zone; none of that is a resolver.
- **[new]** ETB and dies triggers that fire from every entry/death path, with control
  snapshots and source-liveness checks.
- **[new]** Multiplayer "each opponent" damage set, with per-opponent damage routing,
  prevention, protection from red and lifelink/infect.
- **[new]** Life-gain event with "can't gain life" and replacement handling.
- **[new]** Discard-any-number primitive that counts actual discarded cards and applies
  discard replacement effects.
- **[new]** Draw-N event pipeline that handles an empty library and draw replacements.
- **[new]** Zone-change/death event bus with token and commander handling.

---

## 1134. Kolaghan Stormsinger

- **scryfall_id:** `8b6723f5-a7a9-425d-b4b0-f380da578ef8`
- **Name:** Kolaghan Stormsinger (DTK 145, common; Dragons of Tarkir)
- **Cost / CMC:** `{R}` / 1
- **Type line:** Creature — Human Shaman
- **Colors / identity:** red / `R`
- **P/T:** 1/1
- **Keywords (catalog):** Haste, Megamorph
- **Oracle text:**

  > Haste
  > Megamorph {R} (You may cast this card face down as a 2/2 creature for {3}. Turn it face up any time for its megamorph cost and put a +1/+1 counter on it.)
  > When this creature is turned face up, target creature gains haste until end of turn.

### What must be implemented

1. **Haste.** The front-face creature has haste. It may attack and activate its own
   `{T}`/`{Q}` abilities despite summoning sickness, from the moment it is face up and
   under its controller's control. Haste does not affect blocking and does not grant an
   extra combat. Multiple instances are redundant. A face-down permanent has no
   abilities, so it does **not** have haste while face down.
2. **Megamorph, face-down cast.** The card may be cast face down as a 2/2 creature for
   `{3}` instead of its printed `{R}`.
   - Casting face down is an alternative cost. It is cast as a creature spell at the
     normal timing for a creature spell (main phase, the caster's turn, empty stack,
     priority) unless another effect grants flash. It uses the stack and can be
     countered.
   - A face-down spell/permanent is a colorless 2/2 creature with no name, no types or
     subtypes (it is not a Human Shaman), no Oracle text, no abilities and mana value 0.
     It has no printed P/T named on the card; its characteristics are exactly 2/2.
   - If the face-down spell is countered, the card goes to the graveyard face down (its
     owner reveals it); it never enters the battlefield.
   - If the face-down permanent leaves the battlefield, its owner reveals it and it goes
     to the appropriate zone as its front face. It is still the same card.
   - Face-down permanents can be targeted and affected by effects that don't require a
     particular name, type or ability. Type-based effects (Human, Shaman, red) do not
     see the front face while it is face down.
3. **Turning face up with megamorph.** Any time its controller has priority, that player
   may turn the face-down permanent face up by paying its megamorph cost `{R}`. This is a
   special action; it does not use the stack and cannot be responded to before the
   permanent is face up. After it is face up, the "turned face up" trigger goes on the
   stack.
   - The megamorph cost is paid; if it cannot be paid, the permanent cannot be turned
     face up.
   - Turning face up does not use the stack, but it can be done at any time the
     controller has priority, including during combat, after blockers are declared, or
     in response to a spell or ability. It cannot be done while a spell or ability is
     resolving.
   - When the permanent turns face up, it becomes its front face: red, Human Shaman,
   1/1, haste, mana value 1, with its abilities.
   - Because it has megamorph (not ordinary morph), put a `+1/+1` counter on it as part
     of turning face up. This is not a triggered ability; it happens with the turn-up
     special action. Counter-placement replacements apply.
   - The `+1/+1` counter makes the face-up creature 2/2 (plus any other counters). The
     counter is not a pump and can be proliferated.
   - Turning face up does not remove summoning sickness. However, the front face has
     haste, so it may attack or use `{T}` abilities the turn it entered if it is turned
     face up before it needs to do so. A face-down permanent that remains face down has
     no haste and is summoning sick if it entered this turn.
4. **Turn-face-up trigger: "When this creature is turned face up, target creature gains
   haste until end of turn."**
   - Triggers when this specific permanent is turned face up, including through
     megamorph or any other turn-face-up effect. It goes on the stack after the special
     action.
   - On announcement, choose one target creature (any controller, including the
     controller's own). The trigger has a single target; if there is no legal target at
     the time it would be put on the stack, it is not put on the stack. If the target
     becomes illegal on resolution, the ability does not resolve.
   - Target legality applies: shroud makes it illegal for any player; hexproof makes it
     illegal for the controller's opponents; protection from red makes it illegal for
     this red source's ability; ward triggers on targeting and, if unpaid, counters the
     trigger.
   - On resolution, the target gains haste until end of turn. This is a layer 6
     continuous effect with a duration. It is redundant if the creature already has
     haste. It allows the creature to attack and use `{T}` abilities despite summoning
     sickness for the rest of the turn.
   - The trigger resolves even if Kolaghan Stormsinger leaves the battlefield before
     resolution; the target still gains haste.
   - If the creature is turned face up multiple times in a turn (for example, it is
     turned face down again by another effect and then turned face up again), each
     turn-up event triggers the ability separately.
5. **Identity and zones.** While face down, the permanent is not a Human, not a Shaman,
   not red, has no name, no abilities and mana value 0. While face up, it is all of
   those. Counters remain on the permanent across the turn-up (the megamorph counter is
   added, not a new object). If the card is a commander, it remains a commander while
   face down; casting it face down still counts as casting the commander and commander
   tax applies. If it dies face down, commander replacement still applies.
6. **Manifest/cloak distinction.** Manifest and cloak are separate face-down mechanisms
   with their own turn-up permissions. The engine must not assume that any face-down
   card with megamorph can be turned up for `{R}`; only the megamorph permission grants
   that. Do not conflate morph, megamorph, manifest and cloak.

### Choices the seats must expose (H / B)

- **H:** whether to cast it face up for `{R}` (haste, 1/1) or face down for `{3}` (a
  colorless 2/2 with no abilities); when to turn it face up and pay `{R}`; which creature
  gets haste from the trigger; whether to hold the turn-up for combat, for a `{T}`
  activation, or in response to removal.
- **B:** must use the same face-down characteristics, the same alternative cost, the same
  turn-up timing and cost, the same megamorph counter, and the same single-target haste
  grant. The bot must not treat the face-down card as the front-face creature, must not
  grant itself haste while face down, and must not forget the +1/+1 counter.
- Neither seat may cast it face down for `{R}`, turn it face up at sorcery timing only,
  skip the counter, or target a creature that cannot be targeted.

### Edge cases

- Cast face up for `{R}`: it is a 1/1 red Human Shaman with haste; it can attack
  immediately.
- Cast face down for `{3}`: it enters as a colorless 2/2 with no name/types/text/abilities
  and mana value 0. It has summoning sickness and no haste, so it cannot attack that
  turn unless another effect gives it haste.
- Turn face up before declare attackers and pay `{R}`: it becomes a 2/2 red Human Shaman
  with haste (1/1 plus the megamorph +1/+1 counter) and can attack that turn.
- Turn face up after attackers are declared: it cannot retroactively become an attacker
  in that combat.
- Turn face up after blockers are declared: the turn-up trigger can still grant haste
  to a creature, but it does not change this creature's attacking/blocking status.
- Turn face up in response to a removal spell on the stack: the removal spell keeps its
  target (the same object); the permanent's characteristics change to the front face
  before the removal resolves.
- Turn face up with no other creature available: target Kolaghan Stormsinger itself;
  haste is redundant but legal.
- No legal target for the turn-up trigger: the trigger is not put on the stack.
- The target gains protection from red in response: it becomes illegal; the ability does
  not resolve.
- The target is destroyed in response: the ability does not resolve.
- The turn-up trigger is countered: no haste is granted; the +1/+1 counter from
  megamorph was still put on as part of turning face up.
- The face-down permanent is destroyed: its owner reveals it; it goes to the graveyard
  as its front face; no turn-up trigger.
- The face-down permanent is exiled: same; no turn-up trigger.
- The face-down permanent is bounced to hand: it is revealed as its front face; no
  turn-up trigger.
- A second turn-face-down effect (e.g., Ixidron) turns it face down again; turning it
  face up later triggers the ability again and adds another megamorph counter (if turned
  up with megamorph). The old counters remain.
- It is a token copy: the token has the same face-down/front-face rules; if it leaves,
  it ceases to exist.
- It is a commander and is cast face down: commander tax applies; if it dies face down,
  its owner may move it to the command zone.
- A manifested card that is not being turned up with megamorph follows manifest's own
  permission; do not apply the `{R}` megamorph cost.
- The turn-up trigger grants haste to a creature that is already attacking: the grant
  does not create a new attack and does not untap it.
- The haste grant ends at end of turn, not at end of combat.

### Shared primitives needed

- **[partial]** `parseManaCostDetailed` / `canPayMana` handle `{R}` and `{3}`;
  `cardHasKeyword` detects Haste and Megamorph; `isInstantSpeed` is only a timing
  classifier.
- **[new]** Face-down/morph object model: colorless 2/2, no name/types/text/abilities,
  mana value 0, hidden front face, reveal on zone change.
- **[new]** Alternative face-down cast for `{3}` and the turn-face-up special action for
  `{R}`, with cost payment and "any time you have priority" timing.
- **[new]** Megamorph counter placement as part of the turn-up action.
- **[new]** Turn-face-up event and triggered ability with a single target.
- **[new]** Layer 6 haste grant with an "until end of turn" duration.
- **[new]** Separate manifest/cloak handling so turn-up permissions are not conflated.

---

## 1135. War Elemental

- **scryfall_id:** `9cc32bfc-7d87-46d9-a424-eac64eefd7ea`
- **Name:** War Elemental (MRD 112, rare; Mirrodin)
- **Cost / CMC:** `{R}{R}{R}` / 3
- **Type line:** Creature — Elemental
- **Colors / identity:** red / `R`
- **P/T:** 1/1
- **Keywords (catalog):** none
- **Oracle text:**

  > When this creature enters, sacrifice it unless an opponent was dealt damage this turn.
  > Whenever an opponent is dealt damage, put that many +1/+1 counters on this creature.

### What must be implemented

1. **ETB trigger: "When this creature enters, sacrifice it unless an opponent was dealt
   damage this turn."**
   - Triggers whenever War Elemental enters the battlefield from any zone (cast,
     reanimated, blinked, put onto the battlefield, token copy). It goes on the stack
     after entry and can be responded to or countered.
   - The "unless" condition is checked **at resolution**, not as an intervening-if at
     trigger time. The trigger is put on the stack even if no opponent has been dealt
     damage; if an opponent is dealt damage in response, the condition is satisfied when
     the trigger resolves.
   - "An opponent was dealt damage this turn" means the player (not a planeswalker,
     creature or battle) was actually dealt damage at any point in the current turn, by
     any source, before the trigger resolves. Damage dealt before War Elemental entered
     counts. Damage dealt to an opponent by any player's source counts.
   - The set "opponent" is relative to the controller of the trigger (the player who
     controlled War Elemental when it entered). If War Elemental changed controller
     before the trigger resolves, the trigger's controller is still the original player,
     and the condition is evaluated against that player's opponents.
   - If the condition is false, the trigger's controller sacrifices War Elemental. If
     War Elemental is no longer on the battlefield, is not controlled by that player, or
     has changed zones, the sacrifice does nothing. If it is still on the battlefield
     under that player's control, it is put into its owner's graveyard (it dies).
   - If the condition is true, nothing happens; War Elemental stays.
   - Damage that was prevented was not dealt and does not satisfy the condition. Life
     loss without damage does not satisfy it. Damage to a planeswalker, creature or
     battle does not satisfy it.
   - If the trigger is countered (e.g., Stifle), it does not resolve and War Elemental
     is not sacrificed.
2. **Damage trigger: "Whenever an opponent is dealt damage, put that many +1/+1 counters
   on this creature."**
   - Triggers whenever an opponent of War Elemental's controller is dealt damage while
     War Elemental is on the battlefield. It does not trigger for damage dealt to the
     controller, to a teammate, or to a nonplayer permanent.
   - The trigger fires once per damage event. Damage dealt simultaneously by multiple
     sources produces one trigger per source, each with that source's damage amount.
     Damage dealt by one source to multiple opponents simultaneously produces one
     trigger per opponent. Damage dealt in separate events (for example, first-strike
     and regular combat damage, or two separate spells) produces separate triggers.
   - "That many" is the amount of damage actually dealt to that opponent in that event,
     after prevention. If 3 damage is dealt, the trigger puts three `+1/+1` counters on
     War Elemental when it resolves. If damage is dealt as poison counters by an infect
     source, it is still damage dealt; the trigger fires and uses that amount.
   - The trigger goes on the stack after the damage event. Its controller is the player
     who controlled War Elemental at the time the damage was dealt. If War Elemental
     changes controller before the trigger resolves, the original controller still
     controls the trigger, and the counters are put on the same War Elemental object
     (now controlled by the other player).
   - On resolution, put that many `+1/+1` counters on War Elemental as one
     counter-placement event. Counter-placement replacements apply. If War Elemental is
     no longer on the battlefield (or has left and returned as a new object), no
     counters are put on it.
   - The ability does not trigger if War Elemental is not on the battlefield when the
     damage is dealt, and it does not trigger retroactively when War Elemental enters
     after the damage.
   - If War Elemental loses all abilities, it has no damage trigger while it has no
     abilities.
   - If War Elemental is not a creature but remains on the battlefield with its
     abilities, the trigger still works and counters can be put on it.
3. **Per-turn damage history.** The engine must track, per player and per turn, whether
   that player was dealt damage and how much. The ETB uses a boolean "was dealt damage
   this turn"; the damage trigger uses live damage events. The history resets when the
   turn changes; damage dealt on a previous turn does not count.
4. **No other abilities.** War Elemental has no activated abilities, no alternative or
   additional costs, no evasion and no other keywords.

### Choices the seats must expose (H / B)

- **H:** whether to cast War Elemental at all, and when. Casting it with no prior damage
  to an opponent makes it a three-mana 1/1 that will be sacrificed. The player may deal
  damage to an opponent first (combat, burn) or cast it after damage has been dealt.
  There are no choices on either trigger itself.
- **B:** must use the same per-turn damage history, the same "opponent" set, the same
  damage-event granularity and the same counter placement. The bot must not use a
  bot-only "keep it if any player was damaged" rule, must not treat life loss as damage,
  must not treat damage to a planeswalker as damage to its controller, and must not
  increment `counters` directly without a damage event.
- Neither seat may sacrifice it when an opponent was dealt damage, keep it when none
  was, or put counters for prevented damage.

### Edge cases

- Cast with no opponent damaged this turn: the ETB trigger resolves, the condition is
  false, War Elemental is sacrificed.
- Cast after an opponent was dealt damage earlier in the turn: it survives.
- An opponent is dealt damage in response to the ETB trigger: the condition is checked
  at resolution, so War Elemental survives.
- The ETB trigger is countered: War Elemental stays.
- The controller has no opponents (not a normal game): the condition can never be true;
  it is sacrificed.
- Damage was prevented: it was not dealt; the ETB condition is false and the damage
  trigger does not fire.
- Damage was dealt to an opponent's planeswalker: the opponent was not dealt damage; no
  ETB satisfaction and no damage trigger.
- An opponent loses life without damage (e.g., "you lose 2 life"): no damage; no trigger
  and no ETB satisfaction.
- An opponent is dealt damage by a source with infect: damage was dealt to the opponent
  (as poison counters), so the ETB condition is satisfied and the damage trigger fires.
- One opponent is dealt 3 damage: one trigger for 3; three `+1/+1` counters.
- Two opponents are each dealt 3 damage simultaneously by one source: two triggers, one
  per opponent; six counters total when both resolve.
- One opponent is dealt damage by two sources simultaneously: one trigger per source,
  each using that source's amount.
- One opponent is dealt combat damage by two creatures simultaneously: one trigger per
  creature, not one combined trigger.
- War Elemental itself deals damage to an opponent (for example, it has haste and
  connects): its own damage triggers its ability after the damage event.
- War Elemental changes controller after damage is dealt but before the trigger resolves:
  the player who controlled it at the damage event controls the trigger and puts the
  counters on the same permanent.
- War Elemental leaves the battlefield before the damage trigger resolves: no counters.
- War Elemental leaves and returns before the trigger resolves: the returned permanent is
  a new object; no counters.
- War Elemental is not a creature but is still a permanent with its abilities: the
  damage trigger still works; counters can be put on a noncreature permanent (they do
  nothing until it becomes a creature).
- War Elemental loses all abilities: no damage trigger.
- A damage trigger is countered: no counters; other damage triggers still resolve.
- Counter-placement replacements double the counters: apply them to each trigger.
- War Elemental is a token copy: the token's ETB and damage triggers work; if it is
  sacrificed, it ceases to exist.
- War Elemental is a commander: commander replacement applies if it would die; the ETB
  sacrifice is not a destruction and the owner may still choose the command zone.
- Damage dealt during the previous turn does not count for the ETB and does not trigger
  the damage ability on this turn.
- Damage dealt to an opponent after War Elemental has left the battlefield does not
  trigger it.

### Shared primitives needed

- **[partial]** `parseManaCostDetailed` / `canPayMana` handle `{R}{R}{R}`; the table has
  an `opponents` list and a numeric `counters` field; neither is a damage or trigger
  engine.
- **[new]** Per-player, per-turn damage history with "was dealt damage this turn" and
  damage-amount events.
- **[new]** Damage-event bus with per-source/per-recipient granularity and prevention
  awareness.
- **[new]** ETB trigger with an "unless" condition checked at resolution and a
  resolution-time sacrifice.
- **[new]** Damage-triggered ability with source-liveness and control snapshots.
- **[new]** Typed `+1/+1` counter placement with replacements.
- **[new]** Multiplayer opponent set relative to the trigger's controller.

---

## 1136. Trial of Zeal

- **scryfall_id:** `f4d27f47-6981-4c50-92c3-9712de727b46`
- **Name:** Trial of Zeal (J25 604, uncommon; Foundations Jumpstart)
- **Cost / CMC:** `{2}{R}` / 3
- **Type line:** Enchantment
- **Colors / identity:** red / `R`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > When this enchantment enters, it deals 3 damage to any target.
  > When a Cartouche you control enters, return this enchantment to its owner's hand.

### What must be implemented

1. **Enchantment spell.** Trial of Zeal is a non-Aura enchantment. It is cast at
   sorcery speed (main phase, its controller's turn, empty stack, priority) unless
   another effect grants flash. It uses the stack and can be countered. It stays on the
   battlefield after resolving.
2. **ETB trigger: "When this enchantment enters, it deals 3 damage to any target."**
   - Triggers whenever Trial enters the battlefield from any zone (cast, reanimated,
     blinked, put onto the battlefield, token copy). It goes on the stack after entry
     and can be responded to or countered.
   - "Any target" means any player, any creature, any planeswalker or any battle. It
     does **not** mean any permanent: a noncreature artifact, enchantment or land that
     is not a creature/planeswalker/battle is not a legal target, and a spell is not a
     legal target. The controller may target themselves or their own permanent.
   - The target is chosen when the trigger is put on the stack. If there is no legal
     target at that time, the trigger is not put on the stack. If the target becomes
     illegal on resolution, the ability does not resolve.
   - Target legality applies: shroud makes the target illegal for any player; hexproof
     makes it illegal for the controller's opponents; protection from red makes it
     illegal for this red source's ability; ward triggers on targeting and, if unpaid,
     counters the trigger.
   - On resolution, Trial deals 3 damage to the target:
     - to a player: that player loses 3 life unless prevented; damage triggers and
       life-loss triggers apply; the player loses at 0 or less life as a state-based
       action after resolution;
     - to a creature: 3 damage is marked; lethal damage or deathtouch (if the source
       has it) destroys it; indestructible survives with damage marked;
     - to a planeswalker: remove three loyalty counters; at 0 loyalty it is put into its
       owner's graveyard as a state-based action;
     - to a battle: remove three defense counters; battle defeat rules apply.
   - Damage prevention, protection from red, "damage can't be prevented", lifelink and
     infect (if the source has them) apply. The damage is dealt by the enchantment; if
     Trial has left the battlefield before the trigger resolves, the trigger still deals
     the damage using the source's last known information.
   - If the trigger is countered, no damage.
3. **Cartouche trigger: "When a Cartouche you control enters, return this enchantment to
   its owner's hand."**
   - Triggers whenever a permanent with the **Cartouche** subtype enters the battlefield
     under the controller of Trial (the player who controls Trial at the time the
     Cartouche enters). It is a subtype query, not a name search and not a text search
     for the word "Cartouche" in Oracle text. Type-changing effects that apply as the
     permanent enters (layer 4) determine whether it has the subtype.
   - Trial of Zeal is an Enchantment, not a Cartouche, so it does not trigger on its own
     entry.
   - The trigger goes on the stack and can be responded to. On resolution, return Trial
     to its **owner's** hand. It does not matter who controls Trial, and the controller
     of the trigger does not choose a different destination.
   - If Trial has left the battlefield, changed zones, or is phased out when the trigger
     resolves, nothing is returned. If Trial is a token, it cannot go to a hand; it
     ceases to exist instead of being returned.
   - If Trial changed controller before the trigger resolves, the trigger's controller
     is the player who controlled Trial when the Cartouche entered; the return still
     goes to the owner's hand.
   - The trigger is mandatory. It is not a "may" ability. If a Cartouche enters and
     Trial is still on the battlefield, Trial is returned.
   - If multiple Cartouches enter simultaneously, one trigger per Cartouche. The first
     trigger to resolve returns Trial; the later triggers resolve but can no longer find
     Trial on the battlefield, so they do nothing.
   - While Trial is in hand, it has no abilities, so further Cartouche entries do not
     trigger it.
4. **No other abilities.** Trial has no activated abilities, no additional costs and no
   other static abilities.

### Choices the seats must expose (H / B)

- **H:** the ETB's "any target" choice (player, creature, planeswalker or battle; own or
  opponent's); whether to cast Trial when the damage is useful and accept that a later
  Cartouche will bounce it; whether to hold a Cartouche to reuse Trial.
- **B:** must use the same any-target set, the same damage routing and the same
  Cartouche subtype trigger and self-bounce. The bot must not restrict the ETB to
  creatures, must not skip it when only a player is a legal target, and must not ignore
  the bounce or return Trial to the wrong zone.
- Neither seat may target a noncreature permanent or a spell, resolve the damage with no
  legal target, or return Trial to the battlefield/graveyard instead of its owner's hand.

### Edge cases

- ETB with a legal player target: 3 damage to that player; life loss and triggers.
- ETB with a creature target: 3 marked damage; a 1- or 2-toughness creature dies; a
  3-toughness creature survives with lethal damage marked only if it has 3 or more
  toughness after the damage; an indestructible creature survives.
- ETB with a planeswalker target: remove three loyalty; at 0, put it into the graveyard.
- ETB with a battle target: remove three defense counters; apply battle defeat rules.
- ETB with no legal target (for example, every player has hexproof and there are no
  legal permanents): the trigger is not put on the stack.
- The target gains protection from red in response: it becomes illegal; the ability does
  not resolve.
- The target has ward and the controller does not pay: the trigger is countered; no
  damage.
- The target is sacrificed or leaves in response: it is an illegal target; the ability
  does not resolve.
- Damage is prevented: no life loss or marked damage; the ability still resolved.
- Trial is destroyed in response to its ETB trigger: the trigger still resolves and
  deals the damage.
- Trial's ETB trigger is countered: no damage.
- A Cartouche enters under Trial's controller: Trial returns to its owner's hand.
- A Cartouche enters under a different player's control: no trigger, because it is not
  "a Cartouche you control" relative to Trial's controller.
- A Cartouche enters while Trial is controlled by another player: the trigger is
  controlled by that other player, and Trial returns to its owner's hand.
- Trial is controlled by player A but owned by player B: the Cartouche return puts Trial
  into B's hand.
- Trial is a token copy: it has the abilities; when the Cartouche trigger resolves, the
  token cannot go to a hand and ceases to exist.
- Trial is phased out when the Cartouche enters: it is treated as not existing; no
  trigger. If it is phased out when the trigger resolves, nothing is returned.
- Two Cartouches enter simultaneously: two triggers; the first returns Trial; the second
  does nothing.
- A Cartouche enters and Trial is returned, then a second Cartouche enters later in the
  same turn: Trial is in hand and has no abilities; no trigger.
- Trial is exiled rather than destroyed in response: the ETB still resolves; the
  Cartouche trigger later cannot find it on the battlefield.
- A type-changing effect makes a non-Cartouche permanent a Cartouche as it enters: the
  trigger checks the subtype after entry and fires.
- A face-down permanent enters (manifest): it has no subtypes while face down, so it is
  not a Cartouche for this trigger.
- Trial changes controller: the ETB trigger's controller is the player who controlled it
  when it entered; the Cartouche trigger's controller is the player who controls it when
  the Cartouche enters; the return destination is always the owner's hand.
- Trial is a commander (not normally possible): command-zone replacement does not apply
  to returning to hand.

### Shared primitives needed

- **[partial]** `parseManaCostDetailed` / `canPayMana` handle `{2}{R}`;
  `getTargetingSpec` recognizes a flat damage effect for instant/sorcery cards, but Trial
  is an enchantment and the spec has no any-target/player/planeswalker/battle routing.
- **[new]** ETB trigger on an enchantment with "any target" selection and full damage
  routing.
- **[new]** Damage from a triggered ability with prevention/protection/ward/lifelink/
  infect awareness and last-known-information source handling.
- **[new]** Enter-the-battlefield event bus with subtype (Cartouche) queries and control
  snapshots.
- **[new]** Mandatory self-return-to-owner's-hand effect, with source-liveness and
  token/phase handling.
- **[new]** Layer 4 type/subtype awareness for subtype-entry triggers.

---

## 1137. Thunderous Debut

- **scryfall_id:** `d98f51ec-8eae-434a-ab62-85bdb6586fa2`
- **Name:** Thunderous Debut (WOE 190, rare; Wilds of Eldraine)
- **Cost / CMC:** `{6}{G}{G}` / 8
- **Type line:** Sorcery
- **Colors / identity:** green / `G`
- **P/T:** none
- **Keywords (catalog):** Bargain
- **Oracle text:**

  > Bargain (You may sacrifice an artifact, enchantment, or token as you cast this spell.)
  > Look at the top twenty cards of your library. You may reveal up to two creature cards from among them. If this spell was bargained, put the revealed cards onto the battlefield. Otherwise, put the revealed cards into your hand. Then shuffle.

### What must be implemented

1. **Sorcery timing.** Cast at sorcery speed (main phase, its controller's turn, empty
   stack, priority) unless another effect grants flash. It uses the stack and can be
   countered. It has no targets.
2. **Bargain as an optional additional cost paid as the spell is cast.**
   - As part of casting, the controller may sacrifice one permanent they control that is
     an artifact, an enchantment, or a token. "Or token" means any token permanent,
     including a token creature, token land, token artifact or token enchantment. A
     nontoken creature that is neither an artifact nor an enchantment does not qualify.
   - The choice is made during casting, before the spell is on the stack. The sacrifice
     is not a target; hexproof, shroud, protection and ward are irrelevant. "Can't be
     sacrificed" effects prevent the choice.
   - If the controller chooses not to sacrifice, the spell is cast unbargained.
   - If the controller sacrifices, the permanent is put into its owner's graveyard (or
     ceases to exist if it is a token) and the spell is bargained. The bargained status
     must be recorded on the spell and carried to resolution.
   - If the spell is countered or otherwise fails to resolve, the sacrificed permanent is
     still gone; costs are not refunded.
   - The engine must record that the cost was paid, not infer it later from the
     graveyard. A replacement effect that changes the sacrifice's destination (for
     example, exile instead) does not change the fact that the bargain cost was paid.
   - Bargain does not change the spell's mana value (still 8) and does not reduce or
     increase its mana cost.
3. **Resolution: look at the top twenty.**
   - Look at the top twenty cards of the controller's library. This is a private look,
     not a draw and not a reveal to opponents. If the library has fewer than twenty
     cards, look at all of them. If the library is empty, look at zero; this does not
     cause a loss.
   - From among the looked-at cards, the controller may reveal up to two **creature
     cards**. "Up to two" includes zero, one or two. The choice is made at resolution;
     there are no targets.
   - A card is a creature card based on its front face/card characteristics. A modal
     double-faced card is a creature card only if its front face is a creature. A token
     is not a card and cannot be revealed this way. A land, instant, sorcery, artifact,
     enchantment, planeswalker or battle card is not a creature card.
   - The cards that are looked at but not revealed remain in the library and are shuffled
     in later; they are not put on the bottom individually.
4. **Destination.**
   - If the spell was bargained: put each revealed card onto the battlefield under the
     controller's control. This is not a cast. Enter-the-battlefield triggers apply.
     Auras and other permanents that cannot legally enter without a choice need their
     normal entry handling; a creature card with "enters tapped" enters tapped. A
     creature card that is also a commander keeps its commander status.
   - If the spell was not bargained: put each revealed card into the controller's hand.
   - Once a card is revealed, it must be put in the appropriate destination; the
     controller cannot reveal it and then decline to move it.
   - If zero cards are revealed, nothing is put anywhere.
5. **Then shuffle.** Shuffle the controller's library after the cards are moved. The
   shuffle happens even if zero cards were revealed and even if the library was empty.
   The looked-at, non-revealed cards are shuffled back in. No card is put on the bottom
   in a chosen order by this spell.
6. **Copies.** A copy of the spell is not cast, so it was not bargained; its resolution
   puts any revealed cards into its controller's hand. A copy looks at the top twenty of
   its own controller's library and shuffles that library.
7. **No other abilities.** The spell has no targets, no modes and no X.

### Choices the seats must expose (H / B)

- **H:** whether to cast Thunderous Debut; whether to bargain and which artifact,
  enchantment or token to sacrifice; which up to two creature cards to reveal from the
  top twenty; whether the value of putting them directly onto the battlefield justifies
  the sacrificed permanent.
- **B:** must use the same bargain cost eligibility, the same "bargained" flag, the same
  top-twenty look, the same creature-card filter and the same destination. The bot must
  not always bargain, must not put revealed cards onto the battlefield without paying the
  sacrifice, must not reveal noncreature cards, and must not skip the shuffle.
- Neither seat may sacrifice a permanent that is not an artifact, enchantment or token,
  sacrifice more than one permanent for bargain, put a revealed card into hand when
  bargained, or put it onto the battlefield when not bargained.

### Edge cases

- No legal bargain permanent: cast unbargained; revealed cards go to hand.
- Bargain with an artifact: bargained; revealed cards go to the battlefield.
- Bargain with an enchantment: bargained.
- Bargain with a token creature: legal (it is a token); bargained; the token ceases to
  exist after being sacrificed.
- Bargain with a nontoken creature that is not an artifact or enchantment: illegal.
- Bargain with an artifact creature or enchantment creature: legal (either quality).
- Bargain with a token land: legal (it is a token).
- The spell is countered: the sacrificed permanent is still gone; no look, no reveal, no
  shuffle.
- The spell is cast with an empty library: look at zero, reveal zero, shuffle; no loss.
- The library has fewer than twenty cards: look at all of them.
- Reveal zero cards: no cards moved; shuffle.
- Reveal one creature: put it onto the battlefield (bargained) or into hand (not
  bargained).
- Reveal two creatures: put both in the same destination.
- A revealed card is a creature with an ETB: its trigger fires when it is put onto the
  battlefield.
- A revealed card has "enters tapped": it enters tapped.
- A revealed card is a modal double-faced card whose front face is not a creature: it
  cannot be revealed as a creature card.
- A revealed card is a creature card with an "as it enters" choice: make that choice
  during entry.
- A copy of the spell resolves: it is not bargained; revealed cards go to hand; it looks
  at its own controller's library.
- A copy of a bargained spell resolves: still not bargained; cards go to hand.
- The sacrificed permanent is also a creature: it dies; dies triggers apply.
- The sacrificed permanent is an artifact with a "when this is sacrificed" trigger: the
  trigger fires.
- A replacement effect exiles the sacrificed permanent instead: the bargain cost was
  still paid; the spell is bargained. The engine must record the payment, not check the
  graveyard.
- A replacement effect prevents the sacrifice entirely: the cost cannot be paid; the
  spell cannot be cast bargained (cast unbargained or not at all, as the player
  chooses).
- The spell is cast with an empty library but a valid bargain: the permanent is
  sacrificed, look at zero, shuffle; no cards are put anywhere.
- The revealed cards include a card that cannot enter the battlefield (for example, an
  Aura with no legal target—though an Aura is not a creature card, so this normally does
  not arise): apply the normal entry rules for that permanent.
- The controller's library is shuffled by another effect in response: the look happens at
  resolution after that; the top twenty are the current top twenty.
- The spell is copied with new targets? It has no targets; the copy resolves as above.
- The controller has "you can't put cards from your library onto the battlefield": the
  bargained entry is prevented; the cards remain in the library and are shuffled.

### Shared primitives needed

- **[partial]** `parseManaCostDetailed` / `canPayMana` handle `{6}{G}{G}` and
  `canPlayCardNow` handles sorcery timing; `parseCardEffects` has a flat `tutor` flag,
  not a top-N look/reveal.
- **[new]** Additional-cost pipeline with an "as you cast" optional sacrifice, a
  bargained flag carried to resolution, and cost payment that survives a counter.
- **[new]** Permanent qualifier (artifact / enchantment / token) for the sacrifice
  choice.
- **[new]** Look-at-top-N primitive (private, not draw), reveal-up-to-N with a
  creature-card filter, and front-face card-type evaluation.
- **[new]** Put-onto-battlefield and put-into-hand destinations with entry replacements
  and ETB triggers.
- **[new]** Shuffle after a library look, including empty-library handling.
- **[new]** Copy handling that does not inherit a cast-time bargained status.

---

## 1138. Fountain of Cho

- **scryfall_id:** `41f352c3-4b63-4174-b2b4-6c19fb8c06ff`
- **Name:** Fountain of Cho (MMQ 317, uncommon; Mercadian Masques)
- **Cost / CMC:** none / 0
- **Type line:** Land
- **Colors / identity:** colorless / `W`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > This land enters tapped.
  > {T}: Put a storage counter on this land.
  > {T}, Remove any number of storage counters from this land: Add {W} for each storage counter removed this way.

### What must be implemented

1. **Land, no mana cost.** Fountain of Cho is a land with no mana cost and mana value 0.
   It is not a basic land and has no basic land type (it is not a Plains), so it does not
   count toward domain. It is colorless; its color identity is white. It can be played
   as a land drop (one per turn, from hand), not cast.
2. **"This land enters tapped."** This is a replacement effect on entering the
   battlefield, not a triggered ability.
   - It enters tapped whether it is played as a land drop, put onto the battlefield from
     a library search, reanimated from a graveyard, or put onto the battlefield by any
     other effect, and whether it enters under its owner's control or another player's
     control.
   - If another effect says it enters untapped (or "lands you control enter untapped"),
     the replacement effects are applied in the appropriate order; the land may enter
     untapped if the other effect wins. The engine must not hard-code "always tapped"
     without replacement ordering.
   - The land does not untap itself. It untaps in its controller's untap step.
3. **First activated ability: `{T}: Put a storage counter on this land.`**
   - This is a non-mana activated ability: it does not add mana. It uses the stack and
     can be responded to. It has no targets.
   - It may be activated any time its controller has priority, provided the land is
     untapped and its controller can pay the `{T}` cost. It is not restricted to
     sorcery timing. It is not a mana ability, so it cannot be activated while paying a
     cost and cannot be used to pay for a spell.
   - On resolution, put one storage counter on this land. The counter is a typed counter
     named "storage". Counter-placement replacements apply.
   - If the land has left the battlefield or changed zones before resolution, no counter
     is put on it.
   - Being a land, it has no summoning sickness. If it later becomes a creature, the
     normal summoning-sickness rules for creature `{T}` abilities may apply.
4. **Second activated ability: `{T}, Remove any number of storage counters from this
   land: Add {W} for each storage counter removed this way.`**
   - This is a mana ability: it adds mana, has no targets and does not use the stack. It
     can be activated any time its controller has priority and can be used while paying
     a cost. Opponents cannot respond to it.
   - The cost is `{T}` plus removing any number of storage counters from this land,
     from zero up to the number currently on it. The player chooses the number on
     activation. Removing zero is legal; it adds zero mana (the engine may treat this as
     a legal no-op, but it must not add mana for counters that were not removed).
   - On activation, add one `{W}` to the player's mana pool for each storage counter
     actually removed. The mana is white. Mana-production replacements apply.
   - The land must be untapped to pay `{T}`. If it is tapped, the ability cannot be
     activated. If the counters are removed by another effect first, the available number
     is reduced.
   - Storage counters removed this way cease to exist; they are not moved to another
     permanent. If the land leaves the battlefield, all storage counters on it cease to
     exist.
5. **Storage counter semantics.** A storage counter is a counter of its own kind. It does
   not modify power/toughness, does not act as loyalty, and is not a `+1/+1` counter.
   Proliferate can add another storage counter to this land (it has a counter of a kind
   already there). A "doubling" counter replacement applies to the first ability's
   placement. The numeric `counters` field in the table layer cannot distinguish storage
   from `+1/+1`, so it cannot be used for this card.
6. **No other abilities.** The land has no other activated or triggered abilities and no
   alternative costs.

### Choices the seats must expose (H / B)

- **H:** whether to use the land's `{T}` for a storage counter (building up over turns)
  or hold it untapped for the white mana ability; how many storage counters to remove
  when producing mana (including zero); whether to play it at all given it enters
  tapped.
- **B:** must use the same storage counter store, the same non-mana versus mana ability
  distinction, the same activation timing, the same `{T}` cost and the same
  one-white-per-counter conversion. The bot must not treat storage counters as `+1/+1`,
  must not add white mana without removing counters, and must not use the first ability
  as a mana ability.
- Neither seat may activate either ability while the land is tapped, remove counters it
  does not have, add mana for counters not removed, or ignore the enters-tapped
  replacement.

### Edge cases

- Played as a land drop: it enters tapped; it cannot be used until it untaps.
- Put onto the battlefield by a search or reanimation effect: it enters tapped.
- An effect says "lands you control enter untapped": apply replacement order; it may
  enter untapped.
- First activation on a later turn: tap it, put one storage counter on it. It is now
  tapped, so the second ability cannot be used until it untaps.
- Next turn: tap it, remove one storage counter, add `{W}`. One storage counter remains
  if it had two.
- Activate the mana ability with zero storage counters: legal; remove zero, add zero.
- Remove all storage counters: add that many white mana.
- Remove some: add that many; the rest remain.
- The land is destroyed in response to the first ability (a non-mana ability on the
  stack): the ability resolves but the land is gone; no counter.
- The land is destroyed after the mana ability's activation: the mana is already in the
  pool; the counters are gone with the land.
- The land is tapped by another effect before activation: neither ability can be
  activated.
- The land is untapped by another effect: it can be used again in the same turn.
- Proliferate chooses this land: add one storage counter.
- A counter-doubling replacement applies to the first ability: put two storage counters
  instead of one.
- The land becomes a creature (animated): if it entered this turn, summoning sickness
  may prevent its `{T}` abilities; if it has been on the battlefield since a previous
  turn, it is not summoning sick.
- The land loses all abilities: neither ability is available.
- A copy of Fountain of Cho enters: it has the abilities and enters tapped, but it does
  not copy storage counters from the original (counters are not copiable values).
- The land is a token copy: same rules; if it leaves, it ceases to exist and its
  counters cease.
- The land is phased out: it is treated as not existing; its counters remain on it but
  it cannot be used until it phases in.
- A spell or ability tries to remove storage counters: the number available decreases
  accordingly.
- An effect adds a different kind of counter to the land: it does not satisfy or
  interfere with the storage-counter cost; only storage counters can be removed.
- The land's controller has no white mana outlet: the mana can still be added and may
  empty from the pool at step/phase end.

### Shared primitives needed

- **[partial]** `entersTappedInfo` detects "enters tapped"; `canActivateTapAbility` is
  a text/heuristic gate; `parseManaCostDetailed` handles `{W}`; none of these install a
  replacement or a storage counter.
- **[new]** Typed counter store with a `storage` kind, separate from `+1/+1`, plus
  counter-placement replacements.
- **[new]** Enter-the-battlefield replacement effect for "enters tapped", with
  replacement ordering against "enters untapped" effects.
- **[new]** Non-mana activated ability on the stack (`{T}` → counter) with priority
  timing and source-liveness checks.
- **[new]** Mana ability with a `{T}` plus variable counter-removal cost, producing
  one white mana per counter removed, without using the stack.
- **[new]** Mana pool with white mana and mana-production replacements.

---

## 1139. Cosmotronic Wave

- **scryfall_id:** `ab898473-5e46-489c-97c7-94058f2f6b5d`
- **Name:** Cosmotronic Wave (CLU 129, common; Ravnica: Clue Edition)
- **Cost / CMC:** `{3}{R}` / 4
- **Type line:** Sorcery
- **Colors / identity:** red / `R`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Cosmotronic Wave deals 1 damage to each creature your opponents control. Creatures your opponents control can't block this turn.

### What must be implemented

1. **Sorcery timing.** Cast at sorcery speed (main phase, its controller's turn, empty
   stack, priority) unless another effect grants flash. It uses the stack and can be
   countered. It has no targets and no modes.
2. **Mass damage: "deals 1 damage to each creature your opponents control."**
   - At resolution, identify every creature controlled by each opponent of the spell's
     controller, using current control. "Your opponents" is relative to the spell's
     controller; in multiplayer it is all opponents, not teammates and not the
     controller.
   - Deal 1 damage to each such creature simultaneously. The damage is dealt by the
     spell, which is red. It is not combat damage.
   - No target is chosen; hexproof, shroud and ward are irrelevant. Protection from red
     prevents the damage to a protected creature. Damage prevention effects and "can't
     be dealt damage" apply. Indestructible creatures still have the damage marked and
     survive; creatures with 1 toughness die as a state-based action after resolution.
   - Damage triggers (for example, "whenever this creature is dealt damage") fire for
     each creature actually dealt damage. Deathtouch/lifelink/infect apply only if the
     spell has those qualities from another effect.
   - Creatures controlled by the caster, by a teammate, or by a player who is not an
     opponent are not affected.
3. **"Creatures your opponents control can't block this turn."**
   - This creates a continuous restriction with the duration "this turn". It applies to
     creatures controlled by the spell's opponents for the rest of the current turn.
   - The restriction is evaluated continuously and by current control. A creature that
     enters the battlefield later this turn under an opponent's control is also unable
     to block. A creature that changes controller to an opponent is affected; one that
     changes to the caster or a non-opponent is not.
   - It prevents those creatures from being declared as blockers. It does not remove a
     creature that is already blocking from combat if the spell somehow resolves after
     blockers are declared (for example, with flash). It does not affect attacking.
   - Protection from red does not stop this restriction; protection prevents damage and
     targeting, not a continuous "can't block" effect.
   - The effect lasts until the end of the current turn, not until end of combat. Extra
     combat phases later in the turn are still affected.
   - Multiple copies of the effect are redundant.
4. **Resolution order.** The damage is dealt first, then the can't-block effect is
   created. Both happen during the same resolution. State-based actions (creatures with
   lethal damage dying) are checked after the spell finishes resolving.
5. **Copy behavior.** A copy of the spell is controlled by the copy's controller; its
   "your opponents" and "creatures your opponents control" refer to that controller's
   opponents, and it creates its own turn-long restriction for that controller.
6. **No other abilities.** The spell has no targets, no modes, no X and no alternative
   or additional costs.

### Choices the seats must expose (H / B)

- **H:** when to cast it, and whether the 1 damage plus the turn-long block restriction
  is worth the mana. There are no in-resolution choices.
- **B:** must use the same opponent set, the same simultaneous mass damage, the same
  prevention/protection handling and the same turn-long can't-block effect, including
  creatures that enter later. The bot must not damage only one opponent, must not skip
  the block restriction, and must not model it as a one-shot flag that ends at end of
  combat.
- Neither seat may damage its own creatures or teammates' creatures, target a creature,
  or remove already-declared blockers.

### Edge cases

- One opponent with no creatures: no damage; the can't-block effect still applies to any
  creature that opponent controls later this turn.
- One opponent with a 1-toughness creature: it takes 1 damage and dies as a state-based
  action after resolution.
- A 2-toughness creature: survives with 1 damage marked.
- An indestructible creature: survives with 1 damage marked.
- A creature with protection from red: damage is prevented; the creature still can't
  block.
- A damage-prevention shield: no damage; the creature still can't block.
- A creature enters after the spell resolves under an opponent's control: it can't
  block this turn.
- A creature enters after the spell resolves under the caster's control: it can block
  normally (the restriction does not apply to it).
- A creature changes controller to an opponent later in the turn: it can't block.
- A creature changes controller to the caster later in the turn: it can block.
- The spell is cast with flash after blockers are declared: already-declared blockers
  remain blocking; the restriction does not undo the declaration.
- The spell is cast in the second main phase: the can't-block effect applies to any
  extra combat later in the turn.
- The spell is cast in the first main phase: opponents' creatures can't block in the
  upcoming combat.
- A creature with "can block any number of creatures": still can't block.
- A creature with "must block if able": can't block, so it doesn't.
- A creature that is also a land and is animated: it is a creature; damaged and unable
  to block.
- Token creatures: damaged and unable to block.
- The spell is countered: no damage and no restriction.
- The spell is copied: the copy's controller's opponents are affected; the original
  controller's opponents are affected by the original.
- A creature has "can't be dealt damage": no damage; still can't block.
- A creature has 0 toughness: it dies as a state-based action regardless of the 1
  damage; the damage is still dealt/marked for triggers.
- An opponent controls a creature with protection from red and another with no
  protection: only the unprotected one takes damage; both can't block.
- The controller is eliminated before the spell resolves: the spell is removed from the
  stack and does nothing (unless it is a copy controlled by someone else).

### Shared primitives needed

- **[partial]** `parseManaCostDetailed` / `canPayMana` handle `{3}{R}`; `isInstantSpeed`
  is a timing classifier; `parseCardEffects` tags a flat `damage` amount but has no mass
  damage or turn-long restriction.
- **[new]** Multiplayer "your opponents" set and simultaneous mass-damage resolver.
- **[new]** Damage engine with prevention/protection/indestructible and damage triggers.
- **[new]** Turn-scoped continuous restriction "creatures your opponents control can't
  block", evaluated by current control and applied to later entrants.
- **[new]** Declare-blockers step that consumes the restriction without undoing
  already-declared blocks.
- **[new]** Copy handling that re-evaluates "your opponents" for the copy's controller.

---

## 1140. Worldly Counsel

- **scryfall_id:** `b454cbdc-b2ff-4b6a-acaf-b7cf52359f0b`
- **Name:** Worldly Counsel (CON 39, common; Conflux)
- **Cost / CMC:** `{1}{U}` / 2
- **Type line:** Instant
- **Colors / identity:** blue / `U`
- **P/T:** none
- **Keywords (catalog):** Domain
- **Oracle text:**

  > Domain — Look at the top X cards of your library, where X is the number of basic land types among lands you control. Put one of those cards into your hand and the rest on the bottom of your library in any order.

### What must be implemented

1. **Instant.** Can be cast any time its controller has priority, on any turn, including
   during combat, unless another effect restricts it. It uses the stack and can be
   countered. It has no targets.
2. **Domain count.** "X is the number of basic land types among lands you control."
   - Compute X at resolution, not at cast. The five basic land types are Plains, Island,
     Swamp, Mountain and Forest. Count the number of **distinct** basic land types among
     all lands the resolving player controls.
   - A land with two basic land types (for example, `Land — Plains Island`) contributes
     two. A land with all five contributes five. Multiple lands with the same basic land
     type contribute it only once. A land with no basic land type contributes zero.
   - "Basic land types", not "basic lands": a nonbasic land that has a basic land type
     (a dual land, a typed nonbasic) counts. A basic land that has lost its type due to
     a type-changing effect does not count. A land that has gained basic land types due
     to a continuous effect (for example, "lands you control are every basic land type")
     counts those types. Apply layer-4 type changes before counting.
   - Count only lands the player controls. Lands controlled by opponents, teammates or
     other players do not count. Phased-out lands are treated as not existing and do not
     count. An animated land that is still a land counts. A token land with a basic land
     type counts.
   - If the player controls no lands, or only lands with no basic land type, X is 0.
3. **Look at the top X.**
   - Look at the top X cards of the controller's library. This is a private look, not a
     draw and not a reveal. If the library has fewer than X cards, look at all of them.
     If X is 0, look at zero. Looking at an empty library does not cause a loss.
   - X is fixed at resolution. If the number of basic land types changes after the look,
     it does not change how many cards were looked at.
4. **"Put one of those cards into your hand."**
   - If at least one card was looked at, the player must put exactly one of those cards
     into their hand. This is not a "may" ability; there is no option to put zero if a
     card was looked at.
   - If X is 0, or the library was empty, there is no card to put into hand; nothing
     happens.
   - Putting the card into hand is not a draw. Draw replacements that specifically
     apply to drawing do not apply; effects that replace "put a card into your hand"
     apply. Draw triggers do not fire.
5. **"The rest on the bottom of your library in any order."**
   - The remaining looked-at cards (X minus one, or all looked-at cards if none was put
     into hand because there was no card) are put on the bottom of the library in any
     order chosen by the player.
   - If X is 1, the single card goes to hand and there is no rest. If X is 0, there is
     no rest. If the library had fewer than X cards, all looked-at cards are handled:
     one to hand, the rest to the bottom.
   - The cards that were below the looked-at portion stay in the library; after the rest
     are put on the bottom, those cards are above them (unless the entire library was
     looked at).
   - No shuffle. The bottom order is chosen, not randomized. The rest go to the bottom
     as a group in the chosen order.
6. **Domain is an ability word.** It has no rules meaning by itself and creates no
   trigger. Only the printed effect matters.
7. **Copies.** A copy of the spell is controlled by the copy's controller; it counts that
   player's basic land types and looks at that player's library.

### Choices the seats must expose (H / B)

- **H:** when to cast it (instant timing, holding up `{1}{U}`); at resolution, which one
  of the looked-at cards to put into hand (mandatory if at least one was looked at); the
  order of the rest on the bottom.
- **B:** must use the same domain count (distinct basic land types among controlled
  lands, at resolution, after type changes), the same top-X look, the same mandatory
  one-card-to-hand rule, the same bottom ordering and the same no-shuffle rule. The bot
  must not count lands, count only basic lands, count duplicate types, use a fixed X, or
  draw a card instead of putting one into hand.
- Neither seat may shuffle, put more than one card into hand, put zero when a card was
  looked at, or put the rest anywhere other than the bottom.

### Edge cases

- X = 0: look at zero, put nothing into hand, no rest, no loss.
- X = 1: look at one, put it into hand (mandatory), no rest.
- X = 5: look at five, put one into hand, put four on the bottom in a chosen order.
- Fewer than X cards in the library: look at all, put one into hand, put the rest on the
  bottom.
- Empty library with X > 0: look at zero, no card to put into hand, no loss.
- Domain count changes in response: use the count at resolution.
- A land with two basic land types: contributes two.
- Two lands with the same basic land type: contributes one type, not two.
- A nonbasic land with a basic land type: counts.
- A basic land that lost its type: does not count.
- An animated land that is still a land: counts.
- A token land with a basic land type: counts.
- A phased-out land: does not count.
- A land controlled by an opponent: does not count.
- A "lands you control are every basic land type" effect: X = 5.
- A copy of the spell: the copy's controller's domain and library.
- The spell is countered: no look, no hand change.
- The spell has flash from another effect and is cast during combat: legal; the look
  happens at resolution.
- The player has no library but X = 0: nothing happens.
- The player has an effect that replaces putting cards into hand (for example, exile
  instead): apply it to the one card put into hand.
- The player has a "you may look at the top card" effect: irrelevant; this spell looks
  at X regardless.
- The looked-at cards include a card with madness or a replacement on leaving the
  library: apply the appropriate replacement to the destination.
- One of the looked-at cards is the player's commander: it is a card in the library;
  putting it into hand is normal.
- The rest are put on the bottom in any order; if the player has no preference, the
  engine must still let them choose an order (or use a deterministic default that does
  not reveal hidden information to the opponent).
- Two Worldly Counsels in one turn: each counts domain and looks separately.
- If X is greater than the library size, the "rest" is all but the one put into hand;
  the entire library is reordered with one card in hand and the rest on the bottom.

### Shared primitives needed

- **[partial]** `parseManaCostDetailed` / `canPayMana` handle `{1}{U}`;
  `isInstantSpeed` identifies the instant; `parseCardEffects` has `draw` and a flat
  `tutor` flag, neither of which is a look-at-top/bottom effect.
- **[new]** Domain counter: distinct basic land types among controlled lands, after
  layer-4 type changes, at resolution.
- **[new]** Look-at-top-X primitive (private, not draw, empty-library safe).
- **[new]** Mandatory choose-one-to-hand and choose-bottom-order operations.
- **[new]** Put-on-bottom-of-library in a chosen order, with no shuffle.
- **[new]** Copy handling that re-evaluates domain and library for the copy's
  controller.
- **[new]** Hidden-information UI/policy so H can see the looked-at cards and B chooses
  only from information its seat is allowed to use.

---

## Cross-cutting notes for this slice

- **The Rust engine cannot represent any of these cards.** `src/game/mod.rs` only knows
  basic lands and vanilla creatures; all ten rows would be `Unsupported`. It is not a
  second implementation to extend card-by-card in isolation; the shared primitives in
  `resources/js/lib` and the rules core must be the single source of truth for both
  seats.
- **The bot's `hasKeyword` and `defendAgainst` are parity hazards.** The bot uses a
  lowercase `oracle_text.includes` helper and a heuristic block resolver, while the
  human table uses `cardHasKeyword` and the same heuristic for the opponent's blocks.
  Demon Wall's menace/defender, Cosmotronic Wave's can't-block and Nyssa's attack
  trigger cannot be implemented on top of those shortcuts. Both seats must call one
  declare-blockers resolver.
- **Counters are one number today.** Demon Wall (any counter; two +1/+1), War Elemental
  (+1/+1 per damage), Kolaghan Stormsinger (megamorph +1/+1) and Fountain of Cho
  (storage) all need typed counters. The table's `proliferate` only increments
  `counters > 0` on permanents and cannot add a second counter kind; it must be replaced
  by a typed counter store before any of these cards can be considered playable.
- **Triggered abilities do not exist for the bot.** Nyssa, Colossus, War Elemental,
  Trial of Zeal, Thunderous Debut and the megamorph turn-up trigger all require the same
  trigger resolver for H and B. A bot-only direct draw, direct life change, direct
  counter increment or direct "sacrifice" is a parity bug.
- **Library manipulation is missing.** Thunderous Debut's look at twenty and Worldly
  Counsel's look at X, with reveal/choose/bottom/shuffle, are not expressible through the
  current `tutor` flag or `ScryModal`. The engine must separate "look" from "draw" so an
  empty library does not cause an unintended loss.
- **Combat restrictions and durations are missing.** Cosmotronic Wave needs a
  turn-scoped "can't block" effect that applies to creatures entering later; Demon Wall
  needs menace and a condition-based defender waiver; War Elemental needs per-turn
  damage history. None of these can be a per-card boolean flag.
- **Cost bookkeeping is missing.** Thunderous Debut's bargain and Kolaghan
  Stormsinger's megamorph are cast-time additional/alternative costs with state carried
  to resolution (bargained) or to the permanent (face down). A card that silently ignores
  the cost or always treats the spell as bargained is wrong.
- **No row in this slice is promoted.** All ten rows remain `pending`. Behavioural tests
  for both seats, against the shared resolver, are required before any status change.

