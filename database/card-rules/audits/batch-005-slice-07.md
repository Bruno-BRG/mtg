# Batch 005 — slice 07 (rows 461–470)

Read-only rules audit. No application code was changed and no coverage status was updated.

- Source rows: `database/card-rules/coverage.csv`, data rows 461–470 (1-based, header excluded).
- Catalog: `storage/app/database.sqlite` (`cards` table), read via `node:sqlite` in read-only mode.
- Card count: 10. All ten rows resolved to exactly one catalog row each.
- Oracle text below is copied verbatim from the catalog (including `\n` line breaks).
- Goal: every ability, trigger, static effect, choice and edge case needed for 100% rules
  support in both the human seat and the bot seat.

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this card needs.
- **MISSING** — no implementation exists.

Existing building blocks inspected: `resources/js/lib/mtgRules.ts`,
`resources/js/lib/botEngine.ts`, `resources/js/lib/cardRules/*` and the tabletop state in
`resources/js/pages/Tables/Show.tsx`.

---

## Primitive catalog (shared across this slice)

| ID | Primitive | Status | Current state |
| --- | --- | --- | --- |
| `COUNTER_TYPED` | Per-permanent counters stored by kind (+1/+1, −1/−1, −0/−2, flood, loyalty), with counts and P/T derivation | MISSING | State and bots store one scalar `counters: number`, treated as +1/+1 or loyalty (`getInitialBattlefieldCounters`). No counter kind. |
| `COUNTER_ANNIHILATE` | SBA annihilation: when a permanent has both +1/+1 and −1/−1 counters, remove N of each | MISSING | No SBA engine. Proliferate just increments the scalar. |
| `ETB_WITH_COUNTERS` | Replacement effect: "enters with N [kind] counters" (not a triggered ability) | MISSING | No replacement effects. |
| `REPLACEMENT_ENGINE` | Generic "instead"/"if … instead" replacement effects with ordering and self-replacement | MISSING | Only ad-hoc `entersTappedInfo` parsing; no event replacement pipeline. |
| `REPLACEMENT_REGENERATION` | Regeneration shields: would-be-destroyed replacement (tap, remove from combat, clear marked damage), end-of-turn expiry, one shield per destruction | MISSING | No regeneration keyword behavior; `keywords` string only. |
| `REPLACEMENT_ENTERS_TAPPED_CONDITIONAL` | "Enters tapped unless you control a [type/subtype]" evaluated pre-entry per entering controller | MISSING | `entersTappedInfo` handles unconditional taps and shocklands only. |
| `CONTINUOUS_LAYERS` | Continuous-effect engine with layers (4 type, 5 color, 6 ability, 7c P/T), timestamps, dependencies, duration | MISSING | P/T is computed inline from the scalar counter in the page/bot; no layer system. |
| `PT_CHARACTERISTIC_DEFINING` | CDA `*/*` P/T recomputed from board state | MISSING | `getEffectiveCreaturePower` only handles base + counters / greatest-power cost reduction. |
| `TYPES_CHANGE` | Continuous type/subtype change (add a land type) with duration linked to a condition ("for as long as it has a counter") | MISSING | Type line is static card data. |
| `TYPES_COUNT` | Count permanents by subtype and controller, including changed types ("number of Islands you control") | PARTIAL | Name/subtype string checks exist in mana modules; no general battlefield type census. |
| `TRIGGER_ENGINE` | Triggered abilities on the stack with APNAP ordering, intervening-if, trigger doubling/removal, and last-known information | MISSING | Only one-off trigger helpers (`battlefield-entries`, `recursion-power`) and `parsePhaseTriggers` display parsing. |
| `TRIGGER_UNION` | One ability with multiple trigger events ("enters or attacks") | MISSING | Helpers model one event each. |
| `EVENTS_ZONE_CHANGE` | Die / leaves-battlefield / sacrifice / discard event bus usable by triggers | PARTIAL | Page moves cards between zones; bot has `sendFromBattlefield`; no events or trigger subscription. |
| `COMBAT_BLOCKS` | Blocker declaration, attacker↔blocker pairs, "blocking/blocked by" relationships, end-of-combat step, remove-from-combat | MISSING | Human seat has no blocker assignment; `defendAgainst` is a bot-only heuristic that discards pairings. |
| `COMBAT_EVASION` | Blocker legality from evasion keywords: flying/reach, fear (artifact and/or black), and combinations | PARTIAL | `canCreatureAttack` and a bot heuristic know "flying"; no blocker legality. Fear is not implemented. |
| `COMBAT_BLOCKED_STATUS` | Persistent "is blocked" flag (stays true if blockers leave) plus "isn't blocked" intervening-if recheck at resolution | MISSING | No block state at all. |
| `DAMAGE_MARKED` | Marked damage on permanents, lethal-damage SBA, clearing at end of turn / regeneration | MISSING | Damage is applied directly to life; the page abuses `counters` as damage in one path (`Show.tsx` ~1452). |
| `ATTACH_AURA` | Aura attachment tracking (any controller), "enchanted" predicate, aura entry/leaves triggers | MISSING | Only an equipment map exists (`equippedMap`), not general attachments. |
| `GRANT_ABILITY_GROUP` | Continuous ability granting to all permanents of a subtype across all players, with "you" resolved per recipient/controller | MISSING | No ability-granting engine; only printed abilities are read. |
| `ANTHEM_SUBTYPE` | Continuous "+X/+Y to other [subtype] you control" static effects, stacking from multiple sources | MISSING | Only bot static data includes stat lines; no battlefield anthem. |
| `ACTIVATION_COSTS_COMPOSITE` | Atomic multi-part costs: mana + `{T}` + sacrifice, including "sacrifice a [subtype]" / "another creature", with player choice of the sacrificed permanent | PARTIAL | Mana activation and tap timing exist; sacrifice-as-cost and choice do not. |
| `LKI_TOUGHNESS` | Last-known information for a sacrificed permanent's toughness (base + counters + continuous modifiers at sacrifice time) | MISSING | No LKI; `sendFromBattlefield` drops the permanent. |
| `TARGET_GRAVEYARD_CARD` | Target a card in a graveyard with a composite type filter ("enchantment creature card"), legality at activation and resolution, fizzle if illegal | PARTIAL | `recursion-power` returns a graveyard card but has no composite filter, targeting or fizzle. |
| `MANA_CHOICE_OUTPUT` | A mana ability that produces one of two colors, with the choice made by the activating player | PARTIAL | `getTapAbilityMana` keeps the first option for "or" and never asks the player. |
| `COST_REDUCTION_FIRST_SPELL` | Per-turn "first instant or sorcery spell you cast" tracker plus reduction scaled by a board count | MISSING | Goreclaw/Henge reductions are unconditional, single-purpose, and creature-spell-only. |
| `COST_MODIFIER_PIPELINE` | Stackable increase/reduction modifiers with player ordering, colored-vs-generic application, floor at `{0}` | PARTIAL | `applyGoreclawCostReduction` / `applyGreatestPowerCostReduction` are standalone. |
| `LIFE_LOSS_GRAVEYARD_SCALED` | "Defending player loses N life for each card in their graveyard" with defending-player identity | MISSING | Life changes are fixed amounts; no defending-player reference or graveyard census. |
| `SBA_ENGINE` | State-based actions: toughness ≤ 0, lethal marked damage, legend rule, counter annihilation, attached-aura legality | MISSING | No SBA pass. |
| `TARGET_SELECTOR` | General target selection/legality for creatures, lands, artifacts and graveyard cards, shared by human UI and bot | PARTIAL | `TargetingSpec` supports destroy/exile/bounce/damage for spells only. |

---

## 1. Chainbreaker

- **scryfall_id:** `094b023e-d5a3-4a57-adf0-898f3dcc8de2`
- **Catalog:** `{2}`, MV 2, Artifact Creature — Scarecrow, 3/3, colors ``, identity ``, common, SHM.
- **Oracle text (verbatim):**

```text
This creature enters with two -1/-1 counters on it.
{3}, {T}: Remove a -1/-1 counter from target creature.
```

### Required behavior

1. **Entering with counters (replacement, not a trigger).**
   - As Chainbreaker enters the battlefield, it enters with two −1/−1 counters already on it.
   - This is not an enters-the-battlefield triggered ability: it cannot be responded to, it does not
     use the stack, and it applies to every battlefield-entry path (cast, reanimation, blink, copy
     of the card becoming a permanent, etc.).
   - It must interact correctly with other "enters with counters" replacement effects (replacement
     ordering) and with effects that would remove counters as it enters.
   - On the battlefield its effective P/T is 3/3 minus two −1/−1 = **1/1**. This must be derived from
     the typed counters, not from the scalar `counters` field.

2. **Static P/T from counters.**
   - Each −1/−1 counter reduces power and toughness by 1. Two counters ⇒ 1/1.
   - If some effect adds +1/+1 counters, `COUNTER_ANNIHILATE` removes pairs as a state-based action,
     so the two −1/−1 and two +1/+1 would annihilate. The engine must keep the counter kinds
     separate until the SBA pass.

3. **Activated ability `{3}, {T}: Remove a -1/-1 counter from target creature.`**
   - Cost: `{3}` generic mana **and** `{T}`. The source must be untapped; because it is a creature
     without haste, `{T}` in the cost requires it to have been under its controller's control since
     the turn began (`canActivateTapAbility` / summoning sickness).
   - Target: **any creature** on the battlefield, controlled by any player, including Chainbreaker
     itself. A creature with no −1/−1 counters is still a legal target; the ability resolves and
     removes nothing (it is not "up to one", and not "target creature with a −1/−1 counter").
   - The counter removal happens on resolution, not as a cost. If the target leaves the battlefield
     before resolution the ability has no legal target and does nothing (fizzle).
   - Removing a −1/−1 counter is not damage and does not affect +1/+1 counters except via the
     annihilation SBA.
   - Ability can be activated repeatedly only if untapped again (e.g., untap effects).
   - If the creature is also a legal target for other effects, no interaction beyond normal priority.

### Human and bot requirements

- Human: prompt for a creature target (any side); enforce `{3}` plus untapped/not-summoning-sick;
  show counter kinds on creatures; allow targeting a creature with zero −1/−1 counters; update P/T
  and SBAs after removal.
- Bot: must evaluate the ability on its own and opposing creatures, pay `{3}`, tap Chainbreaker, and
  remove a counter if present. It must not treat the scalar counter model as enough: it needs to
  know whether the chosen target actually has a −1/−1 counter to decide value, while still being
  allowed to make the legal-but-empty activation.

### Edge cases

- Chainbreaker entering with zero toughness? Base 3/3, not relevant; but if an effect adds more
  −1/−1 counters than 3, toughness reaches ≤ 0 and SBA moves it to the graveyard (not destruction,
  so no regeneration).
- `{T}` ability on an artifact creature is still subject to summoning sickness (artifact type does
  not exempt creatures).
- Annihilation with +1/+1 counters (e.g., The Great Henge's counter) must not silently leave a
  scalar count.
- Proliferate must add one counter of each kind that already exists; it must not add a generic
  counter or convert −1/−1 into +1/+1.
- Token copies of Chainbreaker also enter with the counters.

### Primitives

- **MISSING:** `COUNTER_TYPED`, `COUNTER_ANNIHILATE`, `ETB_WITH_COUNTERS`, `REPLACEMENT_ENGINE`,
  `SBA_ENGINE`, `TARGET_SELECTOR` (creature target on an activated ability).
- **EXISTS:** mana costs (`parseManaCostDetailed`/`canPayMana`), tap/summoning-sickness legality
  (`canActivateTapAbility`), keyword matching.

### Required tests

- Enters with exactly two −1/−1 (all entry paths), effective 1/1.
- Add +1/+1 counters ⇒ annihilation pairs removed; P/T correct.
- Empty-target activation allowed and removes nothing.
- Target with a counter loses exactly one −1/−1; P/T recalculated.
- Target leaves in response ⇒ fizzle; no counter removed from any other object.
- Summoning-sick and tapped source denied; untap source allowed.

---

## 2. Eluge, the Shoreless Sea

- **scryfall_id:** `1f2bf6ba-cd1a-4382-9572-6dfbcf6ed0c6`
- **Catalog:** `{1}{U}{U}{U}`, MV 4, Legendary Creature — Elemental Fish, `*`/`*`, colors `U`,
  identity `U`, mythic, BLB.
- **Oracle text (verbatim):**

```text
Eluge's power and toughness are each equal to the number of Islands you control.
Whenever Eluge enters or attacks, put a flood counter on target land. It's an Island in addition to its other types for as long as it has a flood counter on it.
The first instant or sorcery spell you cast each turn costs {U} (or {1}) less to cast for each land you control with a flood counter on it.
```

### Required behavior

1. **Characteristic-defining P/T (`*/*`).**
   - Power and toughness are each continuously equal to the number of **Islands you control**
     (the controller of Eluge), recomputed as the board changes.
   - "Islands you control" counts every permanent you control with the Island land subtype,
     including basic Islands, nonbasic lands with the Island subtype, lands that gained Island from
     a flood counter, and lands whose types were changed by other effects. It does not count Islands
     in other zones. It does not count Eluge itself.
   - The CDA exists in all zones for characteristic checks but only matters on the battlefield.
   - If you control zero Islands, Eluge is 0/0 and is put into the graveyard by the toughness SBA.
     Sequencing matters: it enters, its enters trigger triggers, then SBA is checked before a player
     receives priority; Eluge dies, but the already-triggered ability remains on the stack and still
     resolves.
   - If another player controls Eluge, "you" is that controller.

2. **Triggered ability: "Whenever Eluge enters or attacks, …"**
   - One ability with **two trigger events**: enters the battlefield, and declared as an attacker.
     It triggers separately for each event. The attack trigger triggers on declaration of attackers,
     before blockers are chosen.
   - On triggering, choose **target land** (any land on the battlefield, any controller). The target
     is chosen as the trigger is put on the stack. If there are no lands, the trigger is removed.
   - On resolution: put a **flood counter** on the target land, and the land becomes an Island
     **in addition to its other types** for as long as it has a flood counter on it.
     - Multiple flood counters are legal and redundant for the type change (the land still has at
       least one flood counter).
     - The type change is a continuous effect (layer 4), gated on the counter's presence. The
       counter itself is a typed counter and must be distinguishable from +1/+1, −1/−1, −0/−2,
       loyalty, etc.
     - Removing the last flood counter (counter removal effect) ends the type change immediately.
     - If the land leaves the battlefield, counters cease to exist and the effect ends; a land that
       later returns is a new object with no flood counter.
     - The effect adds only the **Island** subtype; it does not grant any mana ability. A land with
       no mana ability does not gain `{T}: Add {U}` merely by becoming an Island.
   - If the target is illegal/leaves before resolution, the whole trigger fizzles (no counter).
   - The ability resolves even if Eluge has left the battlefield after triggering (trigger already on
     the stack).
   - If Eluge enters and immediately dies to the 0/0 SBA, the trigger still resolves.

3. **Static cost-reduction ability.**
   - Applies to **the first instant or sorcery spell you cast each turn**. Track, per player per
     turn, whether an instant or sorcery has already been cast. The identity of that first spell is
     established when it is cast; the reduction applies only to that casting.
   - Reduction amount: for each land **you control with a flood counter on it**, reduce that spell's
     cost by `{U}` (or `{1}`). The count is taken at the moment the spell's cost is determined.
   - The catalog's literal wording is `{U}` (or `{1})`. Implement a cost modifier that can reduce a
     blue mana symbol and/or generic mana: apply `{U}` reductions to blue requirements first, then
     to generic, and reduce generic by the remainder for the `{1}` mode; never reduce below `{0}` and
     never remove non-blue colored requirements.
   - The ability is static and applies only while Eluge is on the battlefield. It stacks if you
     control multiple Eluges: each instance is a separate cost-modifying continuous effect (verify
     with two Eluges; do not deduplicate by card name).
   - If Eluge enters mid-turn after you already cast an instant/sorcery, the first-spell window is
     already spent; the ability does nothing that turn. If Eluge leaves, its modifier is gone.
   - Cost modifiers must be applied during casting alongside increases/reductions, with the caster
     choosing the order of their own applicable effects.
   - Does not apply to non-instant/non-sorcery spells (creatures, artifacts, etc.) or to activated
     abilities.

4. **Legendary supertype.**
   - The legend rule applies: if a player controls two or more legendary permanents named Eluge, the
     Shoreless Sea, that player chooses one and the rest are put into their graveyards as an SBA.

### Human and bot requirements

- Human: display dynamic `*/*`; target land selection for both trigger events; show flood counters;
  recompute the Island census when lands change type; enforce the first-spell-per-turn window; show
  the reduction in the cost preview; let the player order cost modifiers.
- Bot: compute its Island count for P/T and combat decisions; place flood counters on useful lands
  (including its own to grow Eluge and enable the reduction, or opposing lands for type interactions);
  track its own first instant/sorcery cast each turn and apply the reduction automatically when
  casting; understand that flood-countered nonbasic lands become Islands and count for Eluge.

### Edge cases

- Eluge at 0 Islands dies to the 0/0 SBA but its ETB trigger still resolves.
- Flood-counter type change in layer 4 must be applied before the Island count in the CDA P/T
  calculation (layer 7) and before subtype checks elsewhere.
- A land that already has flood counters and receives another: still only counts once as an Island;
  the counter count for the cost reduction is **lands**, not counters.
- Counter removal / land leaving ends the type change; the Island count and cost reduction must update.
- Multiple Eluges: separate static cost modifiers and separate CDA counts (each counts the same
  Islands unless the other Eluge is somehow an Island, which it is not).
- The attack trigger uses "attacks" (declaration), not "deals combat damage".
- If the target land changes controllers before resolution, the counter is still put on that land.
- The `{U}` reduction cannot remove a `{U}` requirement of a spell that costs only `{U}` below one
  blue mana; floor at `{0}` and apply generic reduction only where generic exists.

### Primitives

- **MISSING:** `PT_CHARACTERISTIC_DEFINING`, `CONTINUOUS_LAYERS`, `TYPES_CHANGE`, `TYPES_COUNT`,
  `TRIGGER_ENGINE`, `TRIGGER_UNION`, `COUNTER_TYPED`, `COST_REDUCTION_FIRST_SPELL`,
  `COST_MODIFIER_PIPELINE`, `SBA_ENGINE` (0/0 and legend rule), `TARGET_SELECTOR` (land target).
- **EXISTS:** mana cost parsing/spending, trigger helper patterns, `parsePhaseTriggers`-style text
  matching (display only).

### Required tests

- Island census: basic Islands, flood-countered nonbasic lands, other type-changed lands; P/T equals
  the count; updates on every board change.
- 0 Islands ⇒ 0/0 dies, ETB trigger still resolves.
- Enters trigger targets any land, adds flood counter, becomes Island; multiple counters redundant.
- Attack trigger fires on declaration; separate from ETB.
- Removing the last flood counter removes Island; land leaving/returning resets.
- Cost reduction: first instant/sorcery only; scaled by flood-counter land count; `{U}` vs `{1}`
  modes; generic/colored application; no reduction on the second spell; two Eluges stack; entering
  mid-turn after a cast does not grant a second window.

---

## 3. Sedge Sliver

- **scryfall_id:** `0af3c6b1-9139-46a3-ad41-91aabbdda55f`
- **Catalog:** `{2}{R}`, MV 3, Creature — Sliver, 2/2, colors `R`, identity `B,R`, rare, TSR.
- **Oracle text (verbatim):**

```text
All Sliver creatures have "This creature gets +1/+1 as long as you control a Swamp."
All Slivers have "{B}: Regenerate this permanent." (The next time it would be destroyed this turn, instead tap it, remove it from combat, and heal all damage on it.)
```

### Required behavior

1. **First static ability: group-granted conditional P/T.**
   - Grants an ability to **all Sliver creatures on the battlefield**, controlled by any player.
   - The granted ability is: "This creature gets +1/+1 as long as you control a Swamp."
   - The "you" in the granted ability is the **controller of the recipient Sliver**, not Sedge
     Sliver's controller. A Sliver controlled by an opponent gets +1/+1 only if that opponent
     controls a Swamp.
   - The bonus is continuous and conditional (layer 7c), evaluated continuously. It applies to Sedge
     Sliver itself when its controller controls a Swamp, because Sedge Sliver is a Sliver creature.
   - "A Swamp" is any land with the Swamp subtype under that player's control, including nonbasic
     lands and type-changed lands. It is a single OR existence check (any number still only +1/+1
     from one instance).
   - Multiple Sedge Slivers: each grants its own instance of the ability to each Sliver. A Sliver
     therefore has two granted instances and gets +2/+2 if its controller controls a Swamp. Do not
     deduplicate granted abilities by text.
   - If a permanent stops being a Sliver (type change), it stops receiving the grant; the layer 4
     type change is applied before the layer 6 grant.
   - The grant is to Sliver **creatures** for this line; non-creature Slivers are not affected by
     this line (the second line says "All Slivers", which is broader).

2. **Second static ability: group-granted activated regeneration.**
   - Grants `{B}: Regenerate this permanent.` to **all Slivers** (any permanent with the Sliver
     subtype, controlled by any player; in normal play, Sliver creatures).
   - The "this permanent" is the recipient Sliver, and the ability's controller is that Sliver's
     controller.
   - Cost: `{B}` only. No tap and no summoning-sickness restriction; it is an instant-speed activated
     ability usable whenever the controller has priority, including during combat and on another
     player's turn.
   - Resolution: create a regeneration shield on that permanent. It is a **replacement effect**:
     "the next time this permanent would be destroyed this turn, instead remove all damage marked on
     it, tap it, and remove it from combat."
     - One activation creates one shield; multiple activations create multiple shields. Each
       destruction event consumes one shield.
     - The shield expires at end of turn if unused.
     - Regeneration replaces destruction from lethal marked damage and from "destroy" effects. It does
       **not** replace: sacrifice, exile, or being put into the graveyard for toughness ≤ 0.
     - "Remove from combat" removes the permanent from combat, ending its attacking/blocking status
       and its combat damage assignment this combat (but other creatures' blocked status is handled
       by combat rules).
     - "Heal all damage" clears marked damage (not counters, not life loss).
     - Tapping an already tapped permanent is legal and changes nothing extra.
   - The shield persists even if Sedge Sliver leaves the battlefield after the activation (the shield
     was created on the recipient).
   - If the recipient leaves the battlefield, the shield ceases to exist.
   - Duplicate granted instances are redundant for activation legality (one ability), but each
     activation still creates a shield.

3. **Type and color facts.**
   - Sedge Sliver is red; the granted regeneration cost is black, which is why the card's color
     identity is `B,R`.
   - Sliver is a creature subtype; the grant lines must match subtype across all players.

### Human and bot requirements

- Human: show the +1/+1 on every Sliver based on each controller's Swamps; offer the `{B}`
  regeneration ability on every Sliver (including opponents' if the human controls them); represent
  regeneration shields visibly; handle "would be destroyed" replacement prompts automatically.
- Bot: apply the anthem to its own and opponents' Slivers per controller; use regeneration when
  profitable (lethal damage or known destroy effect) and keep `{B}` available; must not use
  regeneration against sacrifice/exile/toughness ≤ 0.

### Edge cases

- Opponent controls a Swamp but you do not: opponent's Slivers get +1/+1, yours do not.
- Two Sedge Slivers ⇒ +2/+2 per Sliver (separate granted instances).
- Sedge Sliver itself dies: its grants disappear immediately; existing regeneration shields persist.
- A Sliver with lethal damage is destroyed by SBA; a shield replaces that destruction, taps it,
  clears damage, and removes it from combat.
- A Sliver at toughness ≤ 0 is put into the graveyard, not destroyed; regeneration does not save it.
- Sacrifice (e.g., a future card) cannot be regenerated.
- Swamp count can change due to type-changing effects; recompute continuously.
- Non-creature Slivers receive the regeneration grant ("All Slivers") but not the +1/+1 line
  ("All Sliver creatures").

### Primitives

- **MISSING:** `GRANT_ABILITY_GROUP`, `CONTINUOUS_LAYERS`, `ANTHEM_SUBTYPE` (conditional, per
  recipient), `TYPES_COUNT` (Swamp census), `REPLACEMENT_REGENERATION`, `REPLACEMENT_ENGINE`,
  `DAMAGE_MARKED`, `COMBAT_BLOCKS` (remove from combat), `SBA_ENGINE`, `ACTIVATION_COSTS_COMPOSITE`
  (granted activated ability with mana cost).
- **EXISTS:** mana cost handling for `{B}`, keyword text parsing, basic type/subtype string checks.

### Required tests

- Grant applies to all Slivers on both sides with per-controller Swamp checks.
- Non-creature Sliver receives regeneration but not +1/+1.
- Two Sedges stack to +2/+2.
- `{B}` regeneration creates a shield; lethal damage is replaced (tapped, damage cleared, removed
  from combat); shield expires at end of turn; multiple shields each consume once.
- Toughness ≤ 0, sacrifice and exile are not replaced.
- Sedge dying removes grants but not existing shields.

---

## 4. Glacial Fortress

- **scryfall_id:** `d306154a-7adb-4b35-b0cf-9c8d2fc1f72f`
- **Catalog:** no mana cost, MV 0, Land, colors ``, identity `U,W`, rare, TRC.
- **Oracle text (verbatim):**

```text
This land enters tapped unless you control a Plains or an Island.
{T}: Add {W} or {U}.
```

### Required behavior

1. **Conditional enters-tapped replacement effect.**
   - As Glacial Fortress enters the battlefield, its controller checks whether they control a
     **Plains or an Island** (OR condition; either one suffices).
   - If yes, it enters untapped. If no, it enters tapped. This is a replacement effect that modifies
     how the land enters, not a triggered ability; it cannot be responded to.
   - The check uses the battlefield state **before** Glacial Fortress enters. If it enters
     simultaneously with a Plains/Island (e.g., a mass put-onto-battlefield effect), that other land
     is not yet on the battlefield for this check, so it does not satisfy the condition unless
     already controlled.
   - "You" is the controller of the land as it enters. If it enters under another player's control,
     check that player's Plains/Island.
   - Plains and Island are land subtypes; nonbasic lands with those subtypes count, as do lands
     whose types were changed by continuous effects. A "Plains or an Island" is any permanent with
     that subtype controlled by the entering player (normally lands).
   - If another effect also modifies how it enters (e.g., "lands you control enter untapped" or
     "enters tapped"), replacement-effect ordering applies; the controller of the affected object
     chooses the order of applicable replacements.
   - The land itself, once on the battlefield, does not satisfy its own condition for its own entry.

2. **Mana ability `{T}: Add {W} or {U}`.**
   - Mana ability: does not use the stack and cannot be responded to; resolves immediately.
   - Cost: `{T}` (tap this land). No summoning sickness for lands.
   - The activating player chooses **exactly one** of `{W}` or `{U}`; the ability adds one mana of
     that color to their mana pool.
   - It does not add both. An "or" choice must be an explicit player/bot decision, not a silently
     chosen first option.
   - Can be activated while paying costs, as normal for mana abilities, including on an opponent's
     turn.
   - If the land is tapped, it cannot be activated. Tapping for mana is the cost, so the mana is
     produced even if the land is later destroyed in the same instant (no response window).
   - Color identity `U,W` for deck construction; the land itself is colorless.

### Human and bot requirements

- Human: on entry, automatically determine tapped/untapped from the pre-entry board and log why;
  allow both `{W}` and `{U}` choices on the mana ability, with a visible choice prompt; update the
  pool correctly.
- Bot: perform the same pre-entry check on all entry paths (including tutoring a land onto the
  battlefield); choose the needed color based on the spell/ability being paid, not a hardcoded
  first option.

### Edge cases

- Enters with no Plains/Island ⇒ tapped; with either (or both) ⇒ untapped.
- The condition is an OR, not "a Plains and an Island".
- A nonbasic land with the Plains subtype counts; a land that became a Plains/Island via another
  effect counts.
- Simultaneous entry with a Plains/Island does not satisfy the check.
- Entering under an opponent's control checks that opponent's board.
- Both "enters tapped" replacements and this conditional replacement can apply; order matters and
  the controller of the land chooses.
- Tapping for either color must not auto-pick one color for the human.

### Primitives

- **MISSING:** `REPLACEMENT_ENTERS_TAPPED_CONDITIONAL`, `REPLACEMENT_ENGINE` (for ordering with
  other entry replacements), `TYPES_COUNT` (Plains/Island census pre-entry), `MANA_CHOICE_OUTPUT`.
- **PARTIAL:** `entersTappedInfo` recognizes only unconditional "enters tapped"/shocklands.
- **EXISTS:** mana pool and spend helpers, tap-ability legality for lands.

### Required tests

- Enters tapped with neither Plains nor Island on the pre-entry board.
- Enters untapped with a Plains, with an Island, and with both.
- Nonbasic Plains/Island and type-changed lands count.
- Simultaneous Plains entry does not count.
- Mana ability offers and produces exactly W or U; tapped land denied; mana usable before/while
  paying costs.

---

## 5. Odunos River Trawler

- **scryfall_id:** `a5d1eda4-ac34-4905-9022-59f91d38dbb3`
- **Catalog:** `{2}{B}`, MV 3, Creature — Zombie, 2/2, colors `B`, identity `B,W`, uncommon, BNG.
- **Oracle text (verbatim):**

```text
When this creature enters, return target enchantment creature card from your graveyard to your hand.
{W}, Sacrifice this creature: Return target enchantment creature card from your graveyard to your hand.
```

### Required behavior

1. **Enter-the-battlefield triggered ability.**
   - Triggers on entering the battlefield by any path (cast, reanimation, blink, token copy that
     becomes this creature, etc.). Uses the stack.
   - Target: a **card** in **your graveyard** that is both an **enchantment** and a **creature**
     (composite type intersection). Examples: enchantment creatures (e.g., Constellation creatures),
     artifact enchantment creatures, and cards with those types on their front face. Cards that are
     only enchantments or only creatures are illegal.
   - The target is chosen as the trigger is put on the stack. If there is no legal target, the
     trigger is removed and never goes on the stack.
   - On resolution: if the target is still in your graveyard and still an enchantment creature card,
     return it to its owner's hand (graveyard → hand). If it has left the graveyard or is no longer
     legal (e.g., a type-changing effect on the card in the graveyard), the ability fizzles.
   - "Your graveyard" is the controller's graveyard at the time the ability resolves (and the target
     is chosen from that graveyard).
   - The ability resolves even if Trawler has left the battlefield after triggering.
   - Multiple Trawlers entering simultaneously trigger separately; the controller orders their own
     simultaneous triggers (APNAP).

2. **Activated ability `{W}, Sacrifice this creature: …`**
   - Cost: `{W}` mana **and** sacrificing the source. This is an additional cost paid on activation,
     before the ability resolves. No `{T}`.
   - Instant-speed, usable whenever the controller has priority.
   - Sacrificing the source is a cost: it cannot be responded to, cannot be regenerated, moves
     Trawler to its owner's graveyard immediately, and triggers any "dies"/"leaves the battlefield"
     and "whenever you sacrifice" abilities.
   - Target: an **enchantment creature card in your graveyard**, chosen at activation. If there is no
     legal target, the ability cannot be activated.
   - On resolution: the source is already in the graveyard, but the ability still resolves (it does
     not need the source on the battlefield). Return the target card to its owner's hand if it is
     still legal; otherwise fizzle.
   - If the target is the same object only if that object is an enchantment creature card; Trawler is
     a Zombie, so it is never its own legal target.
   - Multiple activations are impossible without returning Trawler to the battlefield; the sacrifice
     cost prevents a second use.
   - The mana `{W}` is off-color for the card (black), hence color identity `B,W`.

### Human and bot requirements

- Human: graveyard UI must filter to enchantment creature cards, allow selecting one, show why the
  ability is unavailable when no legal target exists, and move the card to hand on resolution.
  Trawler must leave the battlefield when the ability is activated, before resolution.
- Bot: must evaluate the ETB target and the sacrifice activation separately; must not sacrifice
  Trawler when there is no legal graveyard target unless the sacrifice itself is strategically
  desired (rules allow no activation without a target, so it cannot be activated just to die); must
  pay `{W}` from the pool.

### Edge cases

- No enchantment creature card in the graveyard ⇒ ETB trigger does not go on the stack; activated
  ability cannot be activated.
- Target moved/exiled in response ⇒ fizzle, no card returned.
- Trawler itself destroyed/killed in response to the ETB trigger ⇒ trigger still resolves.
- Sacrifice is a cost: no regeneration, no "in response to sacrificing" window to keep Trawler.
- Trawler entering as a token copy still triggers; the returned card goes to the owner's hand.
- Graveyard card's type changes while in the graveyard (unusual but possible with effects that
  modify cards in zones) must be re-checked at resolution.
- Both abilities can target cards owned by other players? The card must be in **your** graveyard;
  ownership is normally you, but a card owned by another player can be in your graveyard (e.g.,
  stolen-and-died); "return ... to your hand" would return a card you don't own to its owner's hand
  — the Oracle wording here says "your graveyard" but "return ... to your hand"; handle owner ≠
  controller correctly by using the owner for the destination hand. (Card ownership tracking.)
- If there are multiple legal targets, the player chooses; the bot needs a deterministic policy.

### Primitives

- **MISSING:** `TRIGGER_ENGINE` (ETB with target), `TARGET_GRAVEYARD_CARD` (composite
  enchantment+creature filter, fizzle), `ACTIVATION_COSTS_COMPOSITE` (sacrifice this permanent as
  cost), `EVENTS_ZONE_CHANGE` (dies/sacrifice events), `TARGET_SELECTOR`.
- **PARTIAL:** `recursion-power.ts` has a graveyard→hand return helper for one card but without
  composite filtering, targeting, or fizzle semantics.
- **EXISTS:** zone moves, mana payment, card type string fields.

### Required tests

- ETB filters only enchantment creature cards; no target ⇒ no trigger.
- ETB returns correct card; target removed in response ⇒ fizzle.
- Sacrifice activation removes Trawler as a cost and still resolves.
- No legal graveyard target ⇒ activation unavailable.
- Owner ≠ controller destination handling.
- Simultaneous multiple Trawlers and trigger ordering.

---

## 6. Freewind Equenaut

- **scryfall_id:** `28fd10fc-11de-4fd9-a8af-855f116d71d0`
- **Catalog:** `{2}{W}`, MV 3, Creature — Human Archer, 2/2, colors `W`, identity `W`, common, DDL,
  keywords `Flying`.
- **Oracle text (verbatim):**

```text
Flying
As long as this creature is enchanted, it has "{T}: This creature deals 2 damage to target attacking or blocking creature."
```

### Required behavior

1. **Flying (static evasion keyword).**
   - Attack restriction: none (flying only affects blocking).
   - Blocking restriction: Freewind Equenaut can be blocked only by creatures with Flying or Reach;
     as a blocker it can block any attacker (flying does not restrict what it can block, unless the
     attacker has flying and Equenaut does, so it can).
   - Blocking legality must be enforced for the defender, including combined evasion with other
     abilities.
   - The current engine's use of "Flying" is a bot attack heuristic (`runCombat`), not blocker
     legality; this must become a real rule.

2. **Conditional static ability grant: "As long as this creature is enchanted, it has …"**
   - "Enchanted" means **at least one Aura is attached to Freewind Equenaut**. Any Aura controlled by
     any player counts (e.g., an opponent's Pacifism also makes it enchanted). A non-Aura enchantment
     attached in some other way does not count.
   - While the condition is true, Equenaut has the granted activated ability. The ability is granted
     continuously (layer 6); when the last Aura leaves, the ability is removed. If the ability is
     already on the stack when the condition ends, it still resolves (abilities on the stack are
     independent once activated).
   - If the Aura leaves the battlefield or becomes attached elsewhere, recompute immediately.
   - Aura attachment must be tracked as a real attachment relationship; the current `equippedMap` is
     equipment-only.

3. **Granted activated ability `{T}: This creature deals 2 damage to target attacking or blocking creature.`**
   - Cost: `{T}` only. Requires Equenaut to be untapped and not summoning sick (creature without
     haste).
   - Target: a creature that is **currently attacking or currently blocking**, controlled by any
     player. It may target itself only if Equenaut is currently attacking or blocking (and it must be
     untapped to activate; in the real rules attacking does not tap a creature).
   - Legality is checked both at activation and at resolution: if the target is no longer an
     attacking or blocking creature when the ability resolves (combat ended, or it was removed from
     combat), the ability does not resolve (no damage).
   - On resolution: Equenaut deals 2 damage to the target. Damage is dealt by Equenaut (source
     matters for future effects such as deathtouch/lifelink if granted; Equenaut has neither).
     Marked damage is placed and SBAs apply (lethal damage destroys; regeneration can replace).
   - Uses the stack; opponents can respond.
   - The ability cannot be activated if Equenaut is not enchanted, even if the printed text is
     visible in the catalog; the grant condition gates legality.
   - The source need not remain on the battlefield after activation for the ability to resolve; the
     damage is dealt using the source's last-known information if it left (source identity and
     color, though color is not relevant here).

4. **Combat timing / tapping correctness.**
   - In the real rules, declaring a creature as an attacker does **not** tap it. The current page
     taps attackers when combat damage is dealt (`doesAttackTapCard`), which would wrongly prevent
     Equenaut from activating its `{T}` ability during combat after attacking. The audit requires
     separating "attacking" state from "tapped" state (or only using tap as a UI indicator).
   - Summoning-sickness restriction applies to the `{T}` cost.

### Human and bot requirements

- Human: identify the attached Aura(s), show the granted ability only while enchanted, allow
  attacking/blocking target selection, enforce `{T}`/summoning sickness, and apply damage with SBAs.
  Must be able to activate after being declared as an attacker (since attacking does not tap).
- Bot: must know when it is enchanted and use the ping ability on profitable attacking/blocking
  creatures; must factor flying evasion when assigning blockers and when attacking; must not tap
  attackers as a side effect of attacking.

### Edge cases

- No Aura attached ⇒ ability not available (even though the text is printed).
- Opponent's Aura attached ⇒ still enchanted; ability available to Equenaut's controller.
- Aura removed in response to activation ⇒ ability still on the stack and resolves.
- Target stops attacking/blocking before resolution ⇒ no damage.
- Target leaves the battlefield before resolution ⇒ illegal target, fizzle.
- Equenaut attacking (untapped in real rules) can tap for the ability during combat; if the engine
  taps attackers, this becomes impossible — this must be corrected.
- Flying + Reach: a Reach creature can block Equenaut; a non-flying/non-reach creature cannot.
- Flying is only blocking evasion; it does not stop the creature from being targeted by the ping.

### Primitives

- **MISSING:** `ATTACH_AURA` + "enchanted" predicate, `CONTINUOUS_LAYERS` (layer 6 grant with
  condition), `COMBAT_EVASION` (flying/reach blocker legality), `COMBAT_BLOCKS` (attacking/blocking
  state and end-of-combat clearing), `DAMAGE_MARKED`, `SBA_ENGINE`, `TRIGGER_ENGINE` is not needed
  for this card, `TARGET_SELECTOR` (attacking/blocking creature filter).
- **PARTIAL:** `cardHasKeyword` parses "Flying"; `canActivateTapAbility` handles tap timing; the bot
  uses flying only as an attack heuristic.
- **EXISTS:** mana costs (none beyond `{2}{W}` cast), keyword text matching.

### Required tests

- Not enchanted ⇒ no granted ability.
- Enchanted by own Aura and by opponent's Aura ⇒ ability available; last Aura leaving removes it.
- Target only attacking/blocking creatures; legality rechecked at resolution (combat ended ⇒ fizzle).
- 2 damage, marked damage, lethal SBA, regeneration replacement.
- `{T}`/summoning sickness enforcement; activation while attacking (attacking must not tap).
- Flying blocker legality with flying/reach.

---

## 7. Goblin Trashmaster

- **scryfall_id:** `2bc69988-3c2d-4b76-a8c0-05926b9bbd08`
- **Catalog:** `{2}{R}{R}`, MV 4, Creature — Goblin Warrior, 3/3, colors `R`, identity `R`, rare,
  M19.
- **Oracle text (verbatim):**

```text
Other Goblins you control get +1/+1.
Sacrifice a Goblin: Destroy target artifact.
```

### Required behavior

1. **Static anthem: "Other Goblins you control get +1/+1."**
   - Continuous +1/+1 (layer 7c) to every **other** Goblin creature its controller controls. It
     excludes the source itself.
   - Applies to Goblin tokens and to creatures that are Goblins due to type-changing effects.
   - With two Goblin Trashmasters, each grants +1/+1 to the other: both are 4/4 (each gets the other's
     bonus, neither gets its own). Anthems stack.
   - Multiple instances and other anthems add together.
   - If Trashmaster loses the Goblin type, the "other" exclusion still refers to the source; all
     Goblins it controls other than the (now non-Goblin) source get the bonus. If Trashmaster leaves
     the battlefield, the bonus disappears.
   - P/T used by combat, damage, toughness SBA and sacrifice-value calculations must include the
     anthem.

2. **Activated ability: "Sacrifice a Goblin: Destroy target artifact."**
   - Cost: sacrifice a Goblin you control. No mana, no tap. It is an instant-speed activated ability
     usable whenever the controller has priority.
   - The sacrificed Goblin may be Goblin Trashmaster itself (the cost says "a Goblin", not "another
     Goblin"). If it sacrifices itself, the source leaves the battlefield as a cost and the ability
     still resolves.
   - If you control no Goblin, you cannot activate the ability. Choosing which Goblin to sacrifice
     is a player choice (with duplicates/tokens it matters for triggers and for the anthem).
   - Targeting: target **artifact permanent** on the battlefield, any controller. This includes
     artifact creatures, Equipment (which becomes unattached as it leaves), Treasures, tokens and
     artifact lands. It cannot target artifact cards in graveyards.
   - If there is no legal artifact target, the ability cannot be activated.
   - Target is chosen at activation and re-checked at resolution; if the target leaves the
     battlefield or stops being an artifact, the ability does nothing.
   - On resolution: destroy the target. Destruction is a "destroy" event: indestructible prevents it,
     regeneration shields can replace it, and the permanent is put into its owner's graveyard
     (triggering dies/leaves-battlefield events). It is not exile or sacrifice.
   - Sacrifice as a cost happens immediately and cannot be responded to; it is not destruction and
     cannot be regenerated.
   - The ability resolves even if Trashmaster left the battlefield as the cost.

3. **Type facts.**
   - Trashmaster is itself a Goblin (so it can be sacrificed to its own ability).
   - "Other Goblins you control" excludes itself; opponent Goblins are unaffected.

### Human and bot requirements

- Human: include the anthem in displayed P/T; when activating, offer each controlled Goblin as the
  sacrifice (including Trashmaster), then an artifact target on any side; handle target legality and
  destruction replacements.
- Bot: compute its Goblin board with the anthem; choose which Goblin to sacrifice (prefer tokens or
  expendable creatures, but a legal self-sacrifice is allowed); pick valuable artifacts to destroy;
  do not attempt activation without both a Goblin and an artifact target.

### Edge cases

- Only Trashmaster on board and target artifact exists ⇒ it may sacrifice itself and still destroy
  the artifact (target is not the source).
- Sacrificing a Goblin that is itself an artifact (e.g., an artifact Goblin) cannot be the target of
  the same activation (the target must be an artifact permanent, but the sacrificed Goblin is gone
  before resolution; it could have been chosen only if it was on the battlefield at activation, but
  it is sacrificed as a cost, so the target would be gone at resolution).
- Two Trashmasters are 4/4 each.
- A creature that becomes a Goblin gets the bonus; a Goblin that stops being a Goblin loses it.
- Equipment destroyed while attached becomes unattached.
- Destruction of an artifact creature causes a dies trigger; regeneration can replace.
- Sacrifice triggers (e.g., "whenever you sacrifice") fire before the destroy ability resolves.

### Primitives

- **MISSING:** `ANTHEM_SUBTYPE` (source-excluding, controller-filtered, stacking), `CONTINUOUS_LAYERS`,
  `ACTIVATION_COSTS_COMPOSITE` ("sacrifice a [subtype]" with choice, including self), `EVENTS_ZONE_CHANGE`,
  `TARGET_SELECTOR` (artifact target), `SBA_ENGINE`/regeneration compatibility for destroy.
- **PARTIAL:** `parseCardEffects` can parse "destroy target …" for spells, but not activated
  abilities with arbitrary targets; `equipment.ts` understands attached Equipment but not general
  artifact destruction.
- **EXISTS:** type/subtype string parsing, P/T base+counters math (needs anthem added), mana
  (ability costs none).

### Required tests

- Anthem excludes source, includes other Goblins, stacks with a second Trashmaster, updates on type
  changes.
- Sacrifice cost: own Goblin eligible; self-sacrifice allowed; no Goblin ⇒ no activation.
- Target artifact on either side; no target ⇒ no activation; target removed/type-changed ⇒ fizzle.
- Destroy vs indestructible/regeneration; Equipment detaches.
- Sacrifice cannot be regenerated and fires zone-change triggers.

---

## 8. Greater Werewolf

- **scryfall_id:** `34b77373-6066-436b-aa60-4cb0f8077599`
- **Catalog:** `{4}{B}`, MV 5, Creature — Werewolf, 2/4, colors `B`, identity `B`, uncommon, 5ED.
- **Oracle text (verbatim):**

```text
At end of combat, put a -0/-2 counter on each creature blocking or blocked by this creature.
```

### Required behavior

1. **Triggered ability at end of combat.**
   - Trigger event: the beginning of the **end of combat step** ("at end of combat"), i.e. after
     combat damage has been dealt.
   - The ability triggers if Greater Werewolf is on the battlefield at that time. It triggers once
     per combat regardless of how many creatures it blocked/was blocked by.
   - If Greater Werewolf left the battlefield before end of combat, it does not trigger. If it left
     and returned, the new object did not participate in this combat, so the set is empty/not
     applicable.
   - The controller puts the trigger on the stack; all players may respond.

2. **Set of affected creatures: "each creature blocking or blocked by this creature."**
   - Includes:
     - each creature that was declared as a **blocker of** Greater Werewolf;
     - each creature that Greater Werewolf **blocked** (if Greater Werewolf was itself a blocker).
   - It is the union of the two directions; a creature that both blocks and is blocked by Greater
     Werewolf (edge case with unusual combat) appears once.
   - The set is determined from this combat's **blocking relationships**, not from damage.
   - A creature that was removed from combat (regeneration, "remove from combat" effects) is no
     longer blocking/blocked and should not receive a counter at resolution.
   - A creature that has left the battlefield before resolution is not a permanent and receives
     nothing (a new object with the same card does not receive counters).
   - The ability has no targets, so it cannot be countered for lack of targets; it resolves and
     affects the currently valid creatures in the set.

3. **Effect: put a −0/−2 counter on each such creature.**
   - Each affected creature gets exactly one −0/−2 counter per instance of this trigger.
   - −0/−2 is a **typed counter** distinct from −1/−1 and +1/+1: it modifies toughness only by −2
     and never power, and it does **not** annihilate with +1/+1 counters (only +1/+1 vs −1/−1 do).
   - Counters are permanent (no expiry).
   - Multiple Greater Werewolves: each triggers separately; a creature blocking both receives one
     counter from each.
   - Counter placement is simultaneous across the set.
   - SBA after resolution: any creature with toughness ≤ 0 (base + counters + continuous modifiers)
     is put into its owner's graveyard. This is **not destruction**, so regeneration does not save
     it and no regeneration shield is consumed. (Creatures that merely have lethal marked damage are
     destroyed, which regeneration can replace.)
   - If Greater Werewolf is removed from combat by regeneration before end of combat, its blocking/
     blocked relationships are gone; the trigger can still fire (it is on the battlefield) but the
     set is empty.

4. **Combat state requirements.**
   - The engine must record, for each combat: attacker→blocker pairs, "is blocked" status, and
     "blocking/blocked by" relations, and preserve them through the end of combat step.
   - Human seat currently has no blocker assignment at all; bot `defendAgainst` discards the pairing.
     Both need real block declarations to support this card.
   - Attacking/blocking must be cleared at the end of combat, after the end-of-combat trigger
     resolves.

### Human and bot requirements

- Human: assign blockers (currently not implemented), show which creatures block/are blocked by
  Greater Werewolf, fire the end-of-combat trigger automatically, place counters, and run SBAs.
  Regeneration/removal-from-combat must update the set.
- Bot: declare blockers against Greater Werewolf and remember pairings; value a block knowing the
  −0/−2 counter will likely kill a 2-toughness blocker; use its own Greater Werewolf as a blocker to
  shrink attackers; account for the counter in later combat math.

### Edge cases

- Greater Werewolf dies during combat ⇒ no end-of-combat trigger.
- Greater Werewolf regenerates (removed from combat) but is still on the battlefield ⇒ trigger fires
  with an empty set.
- Blocker removed from combat but still on battlefield ⇒ excluded from the set.
- Blocker leaves the battlefield ⇒ no counter (no new object).
- A creature with 2 toughness gets −0/−2 ⇒ toughness 0 ⇒ put into graveyard, not destroyed;
  regeneration does not help.
- A creature with damage marked and toughness reduced to exactly the marked damage ⇒ destroyed by
  lethal damage (regeneration can replace).
- `+1/+1` counters on the affected creature do not annihilate −0/−2 counters; only +1/+1 and −1/−1
  annihilate.
- Multiple Greater Werewolves produce multiple counters on shared blockers.
- The trigger is at end of combat, not at end of turn; it fires even if combat had no damage.

### Primitives

- **MISSING:** `COMBAT_BLOCKS` (pairings and end-of-combat step), `TRIGGER_ENGINE` (end-of-combat
  event), `COUNTER_TYPED` (−0/−2), `CONTINUOUS_LAYERS`/P-T math for typed counters, `SBA_ENGINE`
  (toughness ≤ 0 distinct from destruction), `EVENTS_ZONE_CHANGE`/last-known information for
  creatures that left.
- **PARTIAL:** the bot's `defendAgainst` knows blocks transiently but keeps no pairings; P/T math
  treats `counters` as +1/+1.
- **EXISTS:** attack declaration and combat phase skeleton in the page, keyword/type parsing.

### Required tests

- End-of-combat trigger fires once with blocking and blocked-by relationships on both sides.
- No trigger if Greater Werewolf left the battlefield; empty set if removed from combat.
- Each related creature gets exactly one −0/−2; power unchanged, toughness −2.
- Toughness ≤ 0 ⇒ graveyard (not destruction; regeneration not applicable).
- Multiple Greater Werewolves stack counters.
- −0/−2 does not annihilate with +1/+1; only +1/+1 vs −1/−1 does.
- Creatures that left the battlefield receive nothing.

---

## 9. Guiltfeeder

- **scryfall_id:** `8276b064-60ba-4079-b790-e2eea831e35e`
- **Catalog:** `{3}{B}{B}`, MV 5, Creature — Horror, 0/4, colors `B`, identity `B`, rare, CLB,
  keywords `Fear`.
- **Oracle text (verbatim):**

```text
Fear (This creature can't be blocked except by artifact creatures and/or black creatures.)
Whenever this creature attacks and isn't blocked, defending player loses 1 life for each card in their graveyard.
```

### Required behavior

1. **Fear (static evasion).**
   - Guiltfeeder can be blocked only by a creature that is an **artifact creature** OR a **black
     creature** (inclusive OR: either quality suffices; a colorless artifact creature is legal, a
     nonartifact black creature is legal, a black artifact creature is legal).
   - A creature that is neither an artifact nor black cannot block it, even if it has other
     abilities. Color and type changes (layers 3/4/5) are applied before this legality check.
   - Fear combines with other evasion abilities if the creature gains them; a blocker must satisfy
     all applicable restrictions.
   - If the defending player controls no legal blocker, Guiltfeeder cannot be blocked.
   - When Guiltfeeder is itself a blocker, Fear does not restrict it (it is an evasion ability for
     attacks).
   - Enforcement is needed in the human blocker-assignment UI and in the bot's block selection.

2. **Attack trigger: "Whenever this creature attacks and isn't blocked, …"**
   - Trigger event: Guiltfeeder is declared as an attacker. Uses the stack.
   - **Intervening-if** condition "isn't blocked": checked when the trigger would trigger and again
     when it resolves.
     - At declaration of attackers it has not been blocked yet, so the trigger normally goes on the
       stack; the real check happens at resolution.
     - If Guiltfeeder is blocked by then (normal block declaration), the ability is removed at
       resolution and does nothing.
     - If it becomes blocked after being unblocked (a blocking creature put onto the battlefield
       blocking it), the resolution check fails.
   - Blocked status is **persistent** for the combat: once a creature is blocked, it remains blocked
     even if all its blockers leave the battlefield or are removed from combat. It does not become
     "unblocked" again. So a Guiltfeeder that was blocked does not deal this life loss even if the
     blocker dies before the trigger resolves.
   - If Guiltfeeder is removed from combat but was never blocked, the "isn't blocked" condition is
     still true (removal from combat is not the same as being blocked).
   - If Guiltfeeder leaves the battlefield after attacking, the already-triggered ability still
     resolves (life loss happens); the defending player identity was fixed at attack declaration.

3. **Effect: "defending player loses 1 life for each card in their graveyard."**
   - Defending player = the player Guiltfeeder is attacking (in this engine, the attacked player;
     if the engine later supports attacking planeswalkers/battles, the defending player is that
     permanent's controller).
   - At resolution, count the number of **cards** in that player's graveyard (all card types; tokens
     are not cards, so token cards never count). Multiply by 1 life lost.
   - Life loss is not damage: it cannot be prevented by damage prevention, does not trigger "damage"
     effects, and is a single life-loss event (or N life loss; 0 cards = no life change).
   - If the defending player is no longer in the game, the effect does nothing.
   - If Guiltfeeder attacked multiple players/planeswalkers (melee/multiplayer), each attack is a
     separate attack event and each defending player is checked for their own graveyard.
   - Multiple Guiltfeeders each trigger independently.
   - The ability resolves even if Guiltfeeder has left the battlefield; the graveyard count is taken
     at resolution.

4. **Combat facts.**
   - Power 0: Guiltfeeder deals no combat damage but can still attack and can still be unblocked;
     the trigger causes life loss regardless of combat damage.
   - Fear does not prevent it from being blocked by legal blockers; if blocked, no trigger effect.
   - Attacking does not tap in the real rules; the engine's attack-tap behavior must not interfere.

### Human and bot requirements

- Human: blocker selection must enforce fear (only artifact/black creatures offered as legal
  blockers); attack trigger should show the graveyard count and the resulting life loss; blocked
  status must persist even if blockers die; the trigger must re-check at resolution.
- Bot: when blocking, only assign artifact/black creatures (or none) to Guiltfeeder; when attacking
  with it, account for unblocked value based on the defending player's graveyard size; life loss is
  not damage.

### Edge cases

- Unblocked with a large defending graveyard ⇒ lose that many life; 0 cards ⇒ lose 0.
- Blocked, then all blockers die/leave ⇒ still blocked ⇒ no life loss.
- Blocker added after the trigger is on the stack (flash/put-blocking) ⇒ resolution check fails ⇒ no
  life loss.
- Guiltfeeder killed in response to its attack trigger ⇒ trigger still resolves and life is lost
  (unless another effect prevents it).
- Removed from combat while unblocked ⇒ not blocked ⇒ trigger resolves.
- Guiltfeeder is blocked by a nonartifact black creature (legal) or a colorless artifact creature
  (legal); a green nonartifact creature is not a legal blocker.
- A creature that becomes black/artifact through continuous effects qualifies.
- Power 0: combat damage is 0 but the trigger still applies.
- Graveyard count uses cards, not cards plus tokens or other non-card objects.

### Primitives

- **MISSING:** `COMBAT_EVASION` (Fear as artifact-or-black), `COMBAT_BLOCKS` (blocker assignment),
  `COMBAT_BLOCKED_STATUS` (persistent blocked flag + intervening-if recheck), `TRIGGER_ENGINE`
  (attack trigger), `LIFE_LOSS_GRAVEYARD_SCALED` (defending player, card census), `EVENTS_ZONE_CHANGE`
  for blockers leaving.
- **PARTIAL:** flying heuristic only; no real block legality. `defendAgainst` assigns blockers but
  only by P/T.
- **EXISTS:** keyword text parsing (`Fear` appears in `keywords`), life total state.

### Required tests

- Fear blocker legality: artifact creature yes, black creature yes, both yes, neither no; color/type
  changes respected.
- Trigger goes on the stack on attack; blocked at resolution ⇒ no life loss; unblocked ⇒ life loss
  equal to defending graveyard cards.
- Blocked status persists after blockers die; blocker added late ⇒ fails resolution check.
- Source dies in response ⇒ trigger still resolves.
- 0-card graveyard ⇒ 0 life lost; tokens in graveyard don't exist as cards.
- Power 0 still triggers.
- Multiple defenders/Guiltfeeders.

---

## 10. Bushmeat Poacher

- **scryfall_id:** `cc01faf4-fabb-40c9-a1d6-359280535f91`
- **Catalog:** `{3}{B}`, MV 4, Creature — Human Soldier, 2/4, colors `B`, identity `B`, common, IKO.
- **Oracle text (verbatim):**

```text
{1}, {T}, Sacrifice another creature: You gain life equal to the sacrificed creature's toughness. Draw a card.
```

### Required behavior

1. **Activated ability with a three-part cost.**
   - Cost: `{1}` generic mana **and** `{T}` **and** sacrifice **another creature**.
   - `{T}`: Bushmeat Poacher must be untapped and not summoning sick (creature without haste).
   - "Another creature": a creature other than Bushmeat Poacher, controlled by the activating player.
     It cannot sacrifice itself. If the player controls no other creature, the ability cannot be
     activated.
   - All costs are paid **atomically on activation**, before the ability resolves:
     - pay `{1}` from the mana pool;
     - tap Bushmeat Poacher;
     - choose and sacrifice the other creature (moves it to its owner's graveyard; cannot be
       regenerated; triggers sacrifice/dies events immediately).
   - The choice of which other creature to sacrifice is a player decision and is made as part of
     paying the cost; the bot needs a deterministic policy.
   - Instant-speed; usable whenever the controller has priority. If the source becomes tapped or the
     only other creature leaves before activation completes, activation is illegal.

2. **Effect on resolution.**
   - You (the ability's controller) gain life equal to **the sacrificed creature's toughness**.
   - The sacrificed creature is already in the graveyard; use its **last-known information** from the
     moment it was sacrificed: printed toughness plus +1/+1 counters, minus −1/−1/−0−2 counters,
     plus continuous modifiers (anthems, etc.) that applied while it was on the battlefield.
     Marked damage does **not** reduce toughness for this purpose; a 4-toughness creature with 3
     damage still gains 4 life.
   - Then draw a card. The draw happens after the life gain; both are part of the same resolution.
   - The ability has no targets, so it cannot fizzle for target legality. It resolves even if
     Bushmeat Poacher has left the battlefield after activation (the cost already sacrificed the other
     creature and tapped the source; if the source is destroyed in response, the ability still
     resolves).
   - If the library is empty when drawing, the normal draw-from-empty rule applies (the player loses
     the game in real rules); the engine must handle this consistently.
   - Life gain is not damage prevention; it is a life-gain event.

3. **P/T and state interactions.**
   - The Poacher is 2/4; the `{T}` cost and the "another creature" exclusion are the key state
     checks.
   - The sacrificed creature can be a token (tokens are creatures; use its toughness at sacrifice
     time).
   - The sacrificed creature can be an artifact creature, enchanted, equipped, etc.; its toughness
     includes all applicable continuous effects.
   - The sacrificed creature's controller must be the activating player (you can only sacrifice your
     own permanents). If control of the creature changed, use current control.
   - If the sacrificed creature's toughness is negative, the life gain amount is the actual toughness
     (could be ≤ 0; gaining negative life does nothing / no gain; define as max(0, toughness)? Rules:
     "gain life equal to its toughness" with a negative toughness creature would be a negative
     number; a negative life gain is not a life gain—no life is gained. Implement gain max(0, value)
     or a no-op for negative).

### Human and bot requirements

- Human: require selecting another creature (exclude Poacher), pay `{1}`, tap Poacher, sacrifice the
  chosen creature, compute its last-known toughness with counters/anthems, gain that life, draw a
  card. Show why the ability is unavailable with no other creature, insufficient mana, tapped or
  summoning-sick source.
- Bot: evaluate which other creature to sacrifice (avoid sacrificing key creatures; value life gain
  + card draw), pay `{1}`, tap, resolve; account for the card draw in hand size/library state.

### Edge cases

- Only Bushmeat Poacher on the battlefield ⇒ cannot activate ("another creature").
- Source tapped or summoning sick ⇒ cannot activate.
- Insufficient `{1}` ⇒ cannot activate.
- Sacrificed creature has +1/+1 counters or an anthem ⇒ life gain uses boosted toughness.
- Sacrificed creature has −1/−1/−0−2 counters ⇒ life gain uses reduced toughness; if it would be ≤ 0
  it would already have died, so normally positive.
- Marked damage does not reduce the life gained.
- Source destroyed in response ⇒ ability still resolves: gain life and draw.
- The sacrificed creature's death triggers fire before the ability resolves.
- Discard/draw replacement effects on the draw (none in this slice, but the draw event must be a
  normal draw).
- Drawing from an empty library must follow the engine's game-loss policy.

### Primitives

- **MISSING:** `ACTIVATION_COSTS_COMPOSITE` (mana + tap + sacrifice another creature, atomic, with
  choice), `LKI_TOUGHNESS` (toughness at sacrifice time including continuous modifiers), `EVENTS_ZONE_CHANGE`
  (sacrifice/dies triggers), `COST_MODIFIER`-independent P/T computation with anthems/counters,
  `DRAW` as an activated-resolution effect (currently draw is an ETB/spell parser effect).
- **PARTIAL:** mana payment and tap timing exist; `parseCardEffects` can express draw and life gain,
  but not as an activated ability cost/resolution pair.
- **EXISTS:** `canActivateTapAbility`, `parseManaCostDetailed`/`spendMana`, zone moves.

### Required tests

- Cost components: `{1}` + tap + another creature; each missing component denies activation.
- Cannot sacrifice self; can sacrifice a token and another creature.
- Life gain equals LKI toughness (printed + counters + anthem; not reduced by marked damage).
- Draw happens after life gain; source destroyed in response still resolves.
- Death/sacrifice triggers fire.
- Negative/zero toughness edge case; empty-library draw policy.

---

## Cross-card summary of missing primitives

The following capabilities do **not** exist yet and are required by this slice (some cards need
several at once). Names match the catalog above.

1. `COUNTER_TYPED` — typed counter storage and count per permanent.
2. `COUNTER_ANNIHILATE` — +1/+1 vs −1/−1 annihilation SBA.
3. `ETB_WITH_COUNTERS` — "enters with N counters" replacement.
4. `REPLACEMENT_ENGINE` — generic event replacement pipeline.
5. `REPLACEMENT_REGENERATION` — regeneration shields.
6. `REPLACEMENT_ENTERS_TAPPED_CONDITIONAL` — "enters tapped unless you control …".
7. `CONTINUOUS_LAYERS` — layered continuous effects with duration/dependency.
8. `PT_CHARACTERISTIC_DEFINING` — `*/*` board-derived P/T.
9. `TYPES_CHANGE` — continuous type/subtype changes with counter-gated duration.
10. `TYPES_COUNT` — subtype census across controllers/type changes (PARTIAL today).
11. `TRIGGER_ENGINE` — real triggered-ability stack, APNAP, intervening-if, LKI.
12. `TRIGGER_UNION` — "enters or attacks" multi-event triggers.
13. `EVENTS_ZONE_CHANGE` — zone-change/dies/sacrifice event bus (PARTIAL today).
14. `COMBAT_BLOCKS` — blocker declaration, pairings, end-of-combat step, remove-from-combat.
15. `COMBAT_EVASION` — flying/reach and fear blocker legality (only a heuristic exists).
16. `COMBAT_BLOCKED_STATUS` — persistent blocked flag and "isn't blocked" recheck.
17. `DAMAGE_MARKED` — marked damage and damage-based SBA/regeneration.
18. `ATTACH_AURA` — Aura attachment and "enchanted" predicate.
19. `GRANT_ABILITY_GROUP` — cross-player subtype ability granting with recipient-relative "you".
20. `ANTHEM_SUBTYPE` — "other [subtype] you control get +X/+Y".
21. `ACTIVATION_COSTS_COMPOSITE` — mana + tap + sacrifice costs with candidate choice.
22. `LKI_TOUGHNESS` — last-known toughness for sacrificed permanents.
23. `TARGET_GRAVEYARD_CARD` — graveyard card targeting with composite type filter and fizzle.
24. `MANA_CHOICE_OUTPUT` — dual-color mana choice (currently first option silently chosen).
25. `COST_REDUCTION_FIRST_SPELL` — per-turn first instant/sorcery scaling reduction.
26. `COST_MODIFIER_PIPELINE` — stackable modifier ordering with colored/generic application.
27. `LIFE_LOSS_GRAVEYARD_SCALED` — defending-player identity and graveyard-card life loss.
28. `SBA_ENGINE` — toughness ≤ 0, lethal damage, legend rule, counter annihilation, aura legality.
29. `TARGET_SELECTOR` — general target selection/legality (creature/land/artifact/graveyard card),
    shared by human UI and bot.

Implementation order suggested by dependencies: SBA/counters → replacement/regeneration → layers →
trigger engine and zone-change events → combat blocks/evasion → targeting/activation costs →
cost-modifier pipeline and per-turn trackers.
