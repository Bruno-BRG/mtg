# Batch 7, slice 2 — rules audit (data rows 611–620)

Read-only audit. No application code, ledger row or test was changed. Each section
records what 100% rules support would require for both the human tabletop seat and
the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 611–620 excluding
  the header (batch 7, slice 2).
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, type line, Oracle text, P/T, colors, keywords and
  printing were read from that table by `scryfall_id`.
- **Parser caveat:** the current line parser (`parseCardEffects` / `parsePhaseTriggers`
  in `resources/js/lib/mtgRules.ts`) is zone-, trigger- and target-blind and would
  mis-handle most cards below. It is not evidence of support and must not be used as
  the implementation shortcut.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in
  this tree). "Missing" means it does not exist and must be built once, shared by the
  human and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 611 | 7 | Polis the Planeshifter | 7e6e84d8-f40d-4e58-b795-818a69121d01 | UNK, mythic |
| 612 | 7 | Maelstrom Artisan // Rocket Volley | 5c88391d-271f-4021-a5d9-158ebc1e6357 | SOS, rare |
| 613 | 7 | Rover Blades | 8855a999-83f6-4c0d-9444-3ff292f77d58 | DFT, uncommon |
| 614 | 7 | The Duras Sisters | 7eb112eb-2abf-4ba3-b9bd-b45ffa80f7eb | TRK, uncommon |
| 615 | 7 | Flywheel Racer | c694485d-a753-4e55-929c-d8e4a53c7d08 | MOM, common |
| 616 | 7 | Disappear | bdf280f4-74a1-4e6f-aec6-1852f04204e4 | UDS, uncommon |
| 617 | 7 | Unwilling Recruit | b1cdd83c-50e2-4c04-a4fe-1fe2f545c7a2 | EVE, uncommon |
| 618 | 7 | Guardian Gladewalker | 587eed42-5111-4161-9af5-bf76556c542a | KHM, common |
| 619 | 7 | Rakdos, the Showstopper | 210d07ab-7608-4fda-adb6-562cf194192f | CLU, mythic |
| 620 | 7 | Anavolver | 5e685a8c-fba6-495f-ac0f-1ff5456b22d0 | APC, rare |

## Shared primitive inventory (what exists today)

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (including hybrid solving via `solveHybridExact`),
    `getManaCostTotal`, `canPayMana`, `spendMana` — mana parsing and payment.
  - `cardHasKeyword`, `isInstantSpeed`, `isPermanentCard`, `isEquipment`,
    `isPlaneswalker`, `isTreasure`.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`.
  - `canPlayCardNow` (sorcery/instant timing), `getTargetingSpec` (instant/sorcery
    destroy/exile/bounce/damage to **permanents** only), `parsePhaseTriggers`
    (upkeep/end; draw/life/proliferate/scry), `parseCardEffects` (a text matcher, not
    a resolver).
  - `getEffectiveCreaturePower`, `getGreatestCreaturePower`, and the Great Henge
    helpers — power computation and one card-specific cost reduction.
- `resources/js/lib/cardRules/`
  - `fixed-mana.ts`, `filtered-mana.ts`, `mana-activation.ts`, `chosen-mana.ts`,
    `restricted-mana.ts` — mana abilities and color choice/spending.
  - `land-search.ts` — library search for lands only, with shuffle.
  - `battlefield-entries.ts` — a single card-specific ETB helper (The Great Henge).
  - `recursion-power.ts`, `equipment.ts` (attach bookkeeping, not a full attach
    rules engine), `rhonas.ts`, `xenagos.ts`, `bloom-tender.ts` — narrow
    card-specific helpers.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones (`library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`),
    `applyEffectsBatch`, `buildTokenCard` (Treasure and a white Spirit Soldier only),
    `equippedMap` + `handleEquipCreature`, `StackOverlay`, `ScryModal` (reorder only),
    `LibrarySearchModal`.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, fixed/colored mana payment, a combat model with power and
    toughness, and two narrow events (`damage_you`, `remove_your_permanent`). There is
    no stack or priority in the bot engine today.

Nothing below may be implemented as a second, bot-only approximation. The human and
bot seats must call the same resolver (the README's parity rule).

---

## 1. Polis the Planeshifter

- **Name / id:** Polis the Planeshifter — `7e6e84d8-f40d-4e58-b795-818a69121d01` (UNK, mythic)
- **Cost / type:** `{2}{R}`; Legendary Creature — Azra Wizard; 3/3; red; color
  identity WUBRG; flavor is the MagicCon Minneapolis prize card.
- **Keywords:** none
- **Oracle text:**

  > When Polis the Planeshifter enters the battlefield, choose a plane at random from
  > among all planechase planes. Polis the Planeshifter has all abilities of the last
  > chosen plane. (Rolls of the planar die don't affect Polis.)
  > `{W}{U}{B}{R}{G}`: Flip a coin. If you win the flip, do Polis the Planeshifter's
  > chaos ensues effect. If you lose the flip, choose a new plane for Polis the
  > Planeshifter.

### What must be implemented

Characteristics and combat:
- Red 3/3 Legendary Azra Wizard. Normal creature combat and the legend rule (only one
  Polis under a player's control; a second copy is put into its owner's graveyard as a
  state-based action, with the usual choice of which to keep).
- No printed keyword. The abilities it gains can change this continuously (see below).

ETB plane selection (a triggered ability, not an ETB replacement):
- When Polis enters the battlefield, its controller chooses **one plane at random from
  among all planechase planes**. The pool is the entire Planechase plane catalog (all
  planes from all Planechase sets and insert expansions), **not** the controller's
  planar deck and not only planes currently "active". The identity of the pool must be
  a real, complete catalog: name, type line ("Plane — <name>"), Oracle text, and the
  separate "chaos ensues" ability of each plane.
- The trigger is mandatory; it uses the stack after Polis is on the battlefield. The
  random choice is made when the trigger resolves (or at the choice point the engine
  defines; it must be deterministic-testable). This creates a per-object "last chosen
  plane" record.
- Randomness must be a seeded/injectable RNG for tests, not `Math.random()` hidden in a
  card.

"Has all abilities of the last chosen plane":
- This is a continuous effect on Polis that grants **all** abilities printed on the
  currently chosen plane: static abilities, triggered abilities, activated abilities,
  and the plane's chaos-ensues ability. It is not a copy effect and does not change
  Polis's name, types, colors, P/T or supertypes.
- The granted abilities must behave as Polis's own abilities — they trigger, activate
  and are controlled by Polis's controller. String substitution is required where the
  plane text names the plane ("<Plane> deals 2 damage…" must be read as "Polis deals 2
  damage…" or, where the wording refers to planar mechanics, interpreted per the plane
  card's actual rules).
- Plane abilities frequently reference planechase-only concepts (planeswalking, the
  planar die, "each player rolls", "the chaos symbol", face-up plane). Each such
  ability must be resolved through the planechase subsystem or explicitly be a no-op
  where the concept has no meaning on a non-plane permanent. This must be enumerated
  per plane, not hand-waved.
- The grant is continuous and updates whenever "last chosen plane" changes. It ends
  if Polis leaves the battlefield; a new object (blink, reanimate) re-triggers the ETB
  and picks a new random plane.

The parenthetical "(Rolls of the planar die don't affect Polis.)":
- Rolling the planar die must not cause Polis to planeswalk/leave the battlefield,
  must not change its chosen plane, and must not "chaos ensue" for Polis through the
  die. This only matters if the app supports planechase at all; the engine must model
  the planar die (blank / chaos / planeswalker symbols) with an explicit exemption for
  Polis, and the exemption must not leak into the granted chaos ability used by the
  activated ability.

Activated ability `{W}{U}{B}{R}{G}`:
- An activated ability (not a mana ability): uses the stack, can be responded to, may
  be activated any time its controller has priority (instant speed), any number of
  times while mana is available and while Polis is on the battlefield.
- Cost is one white, one blue, one black, one red and one green mana. Each pip needs
  its exact color (or a legal substitute; there is no generic component). It has no
  `{T}` cost, so being tapped or summoning-sick does not stop it.
- Resolution branches on a coin flip controlled by the ability's controller:
  - **Win:** "do Polis's chaos ensues effect." Execute the chaos-ensues effect of the
    currently chosen plane exactly as it would resolve. If the chosen plane has no
    chaos-ensues ability, nothing happens on a win (the flip was still made).
  - **Lose:** "choose a new plane for Polis." The controller **chooses** (this is not
    "at random") a plane from among all planechase planes; the chosen plane becomes the
    new "last chosen plane" and the continuous grant updates immediately. The choice is
    made during resolution, not at activation, and is not a target. Whether the same
    plane may be chosen again must be allowed unless the rules article says otherwise
    (a "new" plane should at least permit re-choosing the current one; record the
    ruling explicitly).
- The coin flip itself can be modified/replaced by other effects ("if you would flip a
  coin, …"); the result is one coin, win/lose.
- If Polis leaves the battlefield before resolution, the ability still resolves (no
  target); the flip still happens, but "Polis's chaos ensues effect" has no plane (the
  last-chosen record left with the object), and "choose a new plane for Polis" cannot
  apply to an object not on the battlefield. This last-known-information case must be
  defined, not crash.

Choices, seats and edge cases:
- Human: a visible random plane result on ETB; the gained abilities shown and usable on
  the Polis permanent; the `{W}{U}{B}{R}{G}` action offered whenever priority allows;
  a coin-flip result; on a loss, a plane chooser listing the whole plane catalog; the
  granted abilities updated live.
- Bot: must know the catalog, must be able to choose a useful plane on a loss (and be
  unable to see hidden information it should not have), must value activating the
  five-color ability, and must use the granted abilities it actually has.
- Two Polises controlled by different players each track their own plane; the legend
  rule applies per controller. A copy of Polis (token or copy effect) copies the
  printed text, and a copy that enters triggers its own ETB and random plane.
- If a granted plane ability requires a choice or target that cannot be made, the normal
  "no legal choice" handling applies.
- Color identity WUBRG matters for deck building only, not for play.
- Exotic/UN-set nature: some plane abilities reference "you may roll the planar die",
  "planeswalk", or the planar deck; those must be either implemented through the
  planechase subsystem or recorded as explicitly unsupported for this card. A blanket
  "not implemented" note is not 100% support.

### Shared primitives needed

- **Existing to reuse:** mana parsing/payment (`parseManaCostDetailed`, `canPayMana`,
  `spendMana`), zones, `cardHasKeyword`, creature combat, P/T handling.
- **Missing:**
  - A **plane catalog** (all Planechase planes with full Oracle text and chaos-ensues
    abilities), plus a planechase subsystem (planar deck, planar die symbols, chaos
    triggers, planeswalking) if the granted abilities are to mean anything.
  - A **"grant all abilities of an external card"** continuous effect with per-object
    source memory, live updates, text substitution and last-known-information rules.
  - A **plane-choice** primitive (random on ETB; controller choice on a lost flip) with
    an injectable RNG and a hidden-information-safe UI.
  - A **coin-flip** primitive with replacement/modification hooks and a deterministic
    test mode.
  - The generic activated-ability framework (colored cost, instant timing, stack,
    repeatable, source-leaves behavior).
  - Bot policy hooks for plane choice, coin-flip activation, and using granted
    abilities.

---

## 2. Maelstrom Artisan // Rocket Volley

- **Name / id:** Maelstrom Artisan // Rocket Volley —
  `5c88391d-271f-4021-a5d9-158ebc1e6357` (SOS, rare)
- **Cost / type:** `{1}{R}{R}` (front) // `{1}{R}` (back); Creature — Minotaur
  Sorcerer (3/2) // Sorcery; red; keywords Haste, Prepared.
- **Oracle text:**

  > Haste
  > This creature enters prepared. (While it's prepared, you may cast a copy of its
  > spell. Doing so unprepares it.)
  > —
  > Destroy target nonbasic land.

### What must be implemented

Two-faced card model:
- The catalog stores one row; the engine must model **two faces**: the front face
  (creature permanent characteristics, P/T 3/2, mana cost `{1}{R}{R}`, haste) and the
  back face ("Rocket Volley", a sorcery with mana cost `{1}{R}` and the text "Destroy
  target nonbasic land."). Only the front face is a permanent on the battlefield; the
  back face is a spell that can be copied via the prepared mechanic, never a permanent
  and never a separately castable card.
- The front face has haste: it can attack and use `{T}` abilities the turn it enters.

"Enters prepared":
- "Prepared" is an entering-state status on the permanent, applied by a replacement as
  it enters (like entering with counters). It is set on **every** entry path — cast,
  reanimate, blink, token copy of the front face, put onto the battlefield — not only
  when cast from hand.
- Prepared is a binary status on that object. A new object (leave and re-enter) starts
  prepared again because the printed ability applies to the new entry; the status does
  not persist in the graveyard/exile.
- If some effect would cause it to enter "unprepared" or a different entering state,
  that replaces this.

Prepared permission (the core mechanic):
- While the creature is prepared and on the battlefield, its controller **may cast a
  copy of its back-face spell**. This is a special action/permission tied to the
  prepared permanent, not a normal card in hand and not a cast of the card itself.
- Casting the copy follows the normal casting procedure for the back face: choose
  targets for "Destroy target nonbasic land", put the copy on the stack, allow
  responses, and resolve it. The correct timing restriction must be applied — Rocket
  Volley is a **sorcery**, so the copy is cast only during the controller's main phase
  with an empty stack, unless the prepared rules article grants otherwise (verify and
  record; do not silently allow instant timing).
- Cost handling must be pinned down against the printed reminder: "cast a copy of its
  spell" normally means the copy is cast with the spell's own mana cost `{1}{R}` paid
  (a copy is not a card, but the cast still pays costs unless the mechanic says
  otherwise). Record the exact ruling; either way the engine needs a copy-cast path
  with a mana cost and normal cost modification.
- **Casting the copy unprepares the creature.** This is a state change as part of the
  cast (not an additional cost and not a trigger unless the rules say so); it happens
  regardless of whether the copy later resolves or is countered. While unprepared the
  permission is gone. Only a new "prepared" event (re-entry or another prepare effect)
  restores it.
- The original card is not cast and is not exiled; a **copy** is created and ceases to
  exist after it leaves the stack/resolves. The back face remains on the card.

Rocket Volley resolution:
- "Destroy target nonbasic land." Target is a single **nonbasic land** on any player's
  battlefield. Basic lands are illegal; nonland permanents and lands that became
  creatures are still lands and legal (a nonbasic land creature is a legal land
  target). Choosing the target happens when the copy is cast; if the only lands are
  basic or there is no nonbasic land, the copy cannot legally be cast.
- Resolution uses the destruction pipeline: indestructible, "can't be destroyed",
  regeneration shields, protection, and dies triggers all apply. It is not exile or
  sacrifice.
- If the target became illegal/left before resolution, the spell does nothing (it is
  not "fizzled" in the sense of a counter, but the effect has no legal target).

Choices, seats and edge cases:
- Human: the prepared status must be visible; the action to cast the copy must appear
  only when it is prepared, the timing is legal, mana is available and a legal nonbasic
  land target exists; after casting, the status visibly clears.
- Bot: must be able to evaluate and cast the copy (pay `{1}{R}`, pick the best nonbasic
  land) and must not cast it when no legal target exists; must understand that the
  creature stays a 3/2 haste attacker afterwards.
- If the creature leaves the battlefield in response to the copy being cast, the copy
  is already on the stack and still resolves (it does not need the source).
- If an effect copies the creature (token copy), the copy is a token front face that
  enters prepared and can cast a copy of Rocket Volley (the token copy's back face).
- If a copy of the **spell** Rocket Volley is made, it is just a sorcery copy; that is
  unrelated to the prepared permission.
- Blink/reanimate: re-entry re-applies prepared. Exile then return: new object,
  prepared again.
- The card cannot be cast using the back face as a normal split/adventure card; the
  back face is not castable from hand. Only the front face is a spell you cast.

### Shared primitives needed

- **Existing to reuse:** mana parsing/payment, `canPlayCardNow` (sorcery timing),
  `getTargetingSpec` (needs landing-target extension), zones, `cardHasKeyword`,
  destruction scaffolding.
- **Missing:**
  - A **two-face card model** with front permanent / back spell characteristics and
    correct display, targeting, and copy interaction.
  - An **entering-state/prepared status** applied on every entry, with per-object
    memory and reset-on-new-object.
  - A **"cast a copy of the back face" permission** from a permanent, including timing,
    cost payment, target legality, and the unprepare side effect; shared by human and
    bot.
  - Copy-spell resolution and cease-to-exist handling.
  - **Nonbasic-land target predicate** and destruction pipeline.
  - Bot policy hooks for "should I cast the prepared copy" and land selection.

---

## 3. Rover Blades

- **Name / id:** Rover Blades — `8855a999-83f6-4c0d-9444-3ff292f77d58` (DFT, uncommon)
- **Cost / type:** `{3}`; Artifact — Equipment Vehicle; 2/2; colorless; keywords
  Crew, Equip, Double strike.
- **Oracle text:**

  > Double strike
  > Equipped creature has double strike.
  > Equip `{4}`
  > Crew 2 (Tap any number of creatures you control with total power 2 or more: This
  > Vehicle becomes an artifact creature until end of turn. Creatures can't be attached
  > to other permanents.)

### What must be implemented

Characteristics and dual type:
- A colorless artifact that is **both Equipment and Vehicle**. It is a permanent with
  the subtypes Equipment and Vehicle; while not crewed it is a **noncreature**
  artifact. It has no color, and it is not a creature unless crewed.
- It has **double strike** printed. When it is a creature (crewed), it has double
  strike in combat. When it is not a creature, the keyword is inert; it does not grant
  double strike to anything by itself.
- It is an artifact for artifact removal and a creature for creature removal while
  crewed.

Crew 2:
- An activated ability of the Vehicle: "Tap any number of creatures you control with
  total power 2 or more: This Vehicle becomes an artifact creature until end of turn."
  Instant-speed (any time the controller has priority), uses the stack and can be
  responded to; it is not a mana ability.
- The cost taps the chosen creatures as part of activation; total **effective** power
  of the chosen creatures must be at least 2. Overpaying and tapping more creatures than
  needed is legal; each creature is tapped once. Summoning-sick creatures may be tapped
  to crew (crew does not use a `{T}` ability of those creatures), and creatures with
  vigilance are still tapped by crew (vigilance only affects attacking).
- If the creature total-power calculation includes counters, pumps and lords, use
  effective power. If the Vehicle is already a creature it may tap itself as one of the
  creatures (it is a creature you control); tapping it this way is legal but leaves it
  tapped. It cannot be tapped twice in the same crew.
- On resolution the Vehicle becomes an artifact creature until end of turn. The
  creature type is added; it stays an artifact and keeps its Equipment subtype. Multiple
  crew activations are redundant (still a creature until end of turn).
- Crewing does not tap the Vehicle itself and does not give it summoning sickness.
  Whether a crewed Vehicle can attack the turn it enters depends on control since the
  turn began, not on the turn it became a creature; the engine must not reset summoning
  sickness when it gains creature status.

Equip `{4}`:
- An activated ability: "Attach to target creature you control." Cost `{4}`. It is
  **sorcery-speed** ("Equip only as a sorcery"): only during the controller's main
  phase with an empty stack. The target must be a creature the controller controls. A
  permanent cannot be attached to itself, so the Vehicle cannot equip itself even while
  crewed.
- On resolution the Equipment becomes attached to the target creature. If either the
  Equipment or the creature leaves the battlefield, the attachment ends; the Equipment
  stays on the battlefield unattached.
- Attaching is not targeting once it resolves; effects that prevent attaching,
  protection, or "can't be equipped" apply.

"Equipped creature has double strike":
- A continuous static ability of the Equipment: the creature it is attached to gains
  double strike while the attachment lasts. If the Equipment is unattached, nothing
  gains double strike. If the equipped creature already has double strike, redundant.
- While the Vehicle is itself a creature, it has its own printed double strike; if it
  is somehow equipped to another creature it also grants double strike to that creature
  (dual role).

Double strike in combat:
- A double-strike creature deals combat damage twice: once in the first-strike damage
  step and once in the regular combat damage step. It can be blocked and can block in
  either step per the normal rules; a creature without first strike/double strike that
  is dealt lethal first-strike damage does not deal regular damage. Trample assignment,
  deathtouch and damage triggers must interact correctly. The bot combat model must
  handle two damage steps, not one.

Equipment-Vehicle interaction (the exotic part):
- The crew reminder states "Creatures can't be attached to other permanents." A
  permanent that is both an Equipment and a creature cannot be attached to another
  permanent. Therefore:
  - While the Vehicle is **not** a creature it may be attached to a creature as an
    Equipment normally.
  - If it is attached and then becomes a creature via crew, the rules require it to
    become unattached (a permanent that is a creature cannot be attached to another
    permanent). The engine must enforce this at the moment it becomes a creature,
    including the state-based/attachment cleanup timing, and that transition must be
    visible to both seats.
  - Conversely, while it is a creature it cannot be equipped to anything (equip target
    cannot be itself, and attaching it to another creature is illegal).
- Confirm the precise rule (attachment becomes illegal vs. the crew being illegal while
  attached) against the Aetherdrift rules article and encode it once; do not leave the
  two states inconsistent between the human inspector and the bot.

Choices, seats and edge cases:
- Human: crew action offered only when the controller has creatures with total power
  ≥ 2; a tap-selection prompt that shows effective power; equip offered only at sorcery
  timing with a legal creature; double strike shown while equipped; the
  attached-while-becoming-a-creature transition handled.
- Bot: must be able to crew (choose which creatures to tap, avoid tapping key blockers
  when unfavorable), must value double strike, must attack/block correctly with double
  strike, and must respect the unattach rule.
- 0-power or negative-power creatures contribute 0 (they cannot contribute negative).
- Tapping a creature for crew does not "tap it for mana" and does not trigger attack
  triggers.
- If the Vehicle is destroyed while crewed, it is destroyed as a creature (and artifact);
  if it is no longer a creature (crew ended at end of turn), creature-only removal does
  not apply.
- Crew lasts until end of turn; at cleanup it stops being a creature (unless another
  effect makes it one), and any attachment state is re-evaluated.

### Shared primitives needed

- **Existing to reuse:** `isEquipment`, `equippedMap`/attach bookkeeping in
  `Show.tsx`, `cardHasKeyword` (double strike), mana payment for equip, `botPower`.
- **Missing:**
  - A **Vehicle/crew subsystem** (vehicle creature-type animation until end of turn,
    tapping any number of creatures as a cost, effective-power sum, stack timing,
    redundancy, summoning-sickness interaction).
  - A **full attachment rules engine** (equip at sorcery timing, self-attach
    prevention, unattach on zone change, protection/"can't be equipped", and the
    Equipment-creature "can't be attached" rule).
  - **Double strike** in both seats' combat (two damage steps, first-strike lethality,
    trample/deathtouch interaction).
  - A **continuous keyword-granting effect** for the equipped creature, with live update
    on attach/detach.
  - Bot policy for crew tap selection and equip decisions.

---

## 4. The Duras Sisters

- **Name / id:** The Duras Sisters — `7eb112eb-2abf-4ba3-b9bd-b45ffa80f7eb` (TRK, uncommon)
- **Cost / type:** `{B/R}{B/R}`; Legendary Creature — Klingon Warrior; 3/2; colors
  black and red (hybrid, color indicator); color identity B,R.
- **Keywords:** none
- **Oracle text:**

  > When The Duras Sisters die, create a 2/1 red Klingon Warrior creature token with
  > haste.

### What must be implemented

Characteristics and combat:
- A 3/2 Legendary Creature — Klingon Warrior. Hybrid cost `{B/R}{B/R}`: each pip can
  be paid with black or red; the card's colors are both black and red (it is
  multicolored). Color identity B,R matters for deck construction and color-matters
  effects during play (it counts as both a black and a red permanent).
- Legendary: only one under a player's control; the legend rule applies.
- Normal creature rules: summoning sickness, attack/block, targeting, damage, dies.

Death trigger:
- "When The Duras Sisters die, create a 2/1 red Klingon Warrior creature token with
  haste." A triggered ability.
- "Dies" means "is put into a graveyard from the battlefield." It triggers on
  destruction, lethal damage, sacrifice, 0-or-less toughness, being put into the
  graveyard by an effect, and the legend rule. It does **not** trigger if it is exiled,
  bounced, tucked, phased out, or otherwise leaves the battlefield without reaching the
  graveyard. If it dies from anywhere it is not on the battlefield, no trigger.
- The trigger uses last-known information: it is controlled by the player who controlled
  The Duras Sisters at the moment it died, and it resolves from the graveyard even after
  the card has changed zones. It triggers exactly once per death event.
- The token: 2/1, red, creature type Klingon Warrior, with **haste**. It is a token,
  owned and controlled by the dying creature's controller, enters with the normal token
  rules and is not a copy. Haste means it can attack and use `{T}` abilities the turn
  it is created; it still dies/exiles normally and ceases to exist when it leaves the
  battlefield.
- Token creation is replaceable/doubleable ("if you would create one or more tokens,
  create twice that many instead").
- If the trigger is copied, each copy makes a token.
- If the creature dies simultaneously with other creatures (e.g., a sweeper), all dies
  triggers are put on the stack in APNAP order after state-based actions; the token is
  created when this trigger resolves, not before.
- If a replacement effect would exile it instead of putting it into the graveyard, it
  did not die and does not trigger.
- If the creature is a token copy of The Duras Sisters (with the copied text), it has
  the same dies trigger and makes a token; the token copy is a token and its own death
  triggers apply.

Choices, seats and edge cases:
- Human: no choice on the trigger; the token appears in the controller's token area and
  is usable immediately (haste).
- Bot: must create and then use the 2/1 haste token (attack/trade) in the same turn;
  must not treat haste as vigilance or as a permanent keyword after the turn.
- If the controller of The Duras Sisters changes before it dies, the current controller
  gets the token.
- Multiple copies of the card dying in one turn each make their own token.
- The hybrid mana payment must be a real choice for both seats ({B} or {R} per pip),
  and the resulting permanent must be both colors for color-matters effects.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed` hybrid solving, `canPayMana`,
  `spendMana`, dies-event scaffolding, `buildTokenCard` shape.
- **Missing:**
  - A **generic dies/leaves-the-battlefield trigger** filtered by destination
    (graveyard only), with last-known information and controller-at-death.
  - A **token-definition engine** for arbitrary P/T, colors, creature types and
    keywords (haste), with token status and immediate usability.
  - **Hybrid mana payment** end-to-end for both seats (existing hybrid solver is not
    wired to a shared payment UI/bot choice).
  - Haste enforcement in both seats' attack and `{T}` logic.
  - Token-replacement/doubling hooks and bot valuation for the token.

---

## 5. Flywheel Racer

- **Name / id:** Flywheel Racer — `c694485d-a753-4e55-929c-d8e4a53c7d08` (MOM, common)
- **Cost / type:** `{2}`; Artifact — Vehicle; 3/2; colorless; keywords Vigilance, Crew.
- **Oracle text:**

  > Vigilance
  > `{T}`: Add one mana of any color. Activate only if this permanent is a creature.
  > Crew 1 (Tap any number of creatures you control with total power 1 or more: This
  > Vehicle becomes an artifact creature until end of turn.)

### What must be implemented

Characteristics and Vehicle behavior:
- Colorless artifact, subtype Vehicle, 3/2. Not a creature unless crewed. As an
  artifact it can be destroyed by artifact removal; while crewed it is also a creature
  and vulnerable to creature removal.
- Vigilance: while it is a creature, attacking does not tap it. Vigilance is a printed
  keyword that is inert while it is not a creature and applies while it is.
- Crew 1: activated ability, instant speed, uses the stack: tap any number of creatures
  you control with total (effective) power 1 or more; on resolution it becomes an
  artifact creature until end of turn. Summoning-sick creatures can be tapped for crew;
  overpaying is legal; multiple crews are redundant. Crewing does not tap the Vehicle
  and does not itself give it summoning sickness. Whether it may attack the turn it
  enters/crews depends on control since the turn began, not on creature status.
- 0-power creatures contribute 0; tapping a 0-power creature alone cannot pay Crew 1.

Mana ability `{T}: Add one mana of any color. Activate only if this permanent is a
creature.`:
- This is a **mana ability**: it does not use the stack, cannot be responded to,
  resolves immediately, and may be activated mid-way through casting a spell or
  activating another ability. The controller chooses one of the five colors (WUBRG) as
  it resolves; "any color" does not include colorless.
- The activation restriction "Activate only if this permanent is a creature" is a
  static legality check evaluated at activation. While the Vehicle is not crewed it
  cannot be activated at all; the mana is unavailable until it becomes a creature.
- Cost is `{T}` (tap this permanent). Because it has vigilance while it is a creature,
  it is untapped after attacking and can still be tapped for mana in the postcombat
  main phase — the engine must not auto-tap it on attack.
- Summoning sickness: a `{T}` ability of a creature cannot be activated unless that
  creature has been under its controller's control continuously since their most recent
  turn began. A Flywheel Racer that entered this turn and is crewed this turn is still
  summoning-sick for this ability, so it cannot tap for mana this turn even though it is
  a creature. One that entered on a previous turn and is crewed this turn can.
- If the Vehicle stops being a creature (crew expires at end of turn), the ability is no
  longer activatable; any mana already added stays in the pool until it empties normally.
- Mana pool and color-choice semantics must match the other mana sources (per-color
  storage until phase end).

Choices, seats and edge cases:
- Human: crew action, then a color choice for the mana ability; the mana ability must be
  offered only while it is a creature and only when `{T}` is legal (not summoning-sick,
  untapped); the produced mana must be usable to pay a cost in the same window.
- Bot: must value crewing to unlock mana, must choose a useful color, must respect the
  summoning-sickness restriction, and must not expect the Vehicle to be tapped after
  attacking.
- If the Vehicle is tapped by some other effect, it cannot use the mana ability.
- If an effect makes it a creature outside crew (e.g., a "Vehicles you control are
  creatures" effect), the mana ability is activatable under the same conditions.
- Multiple Vehicles and mana-pool color accounting.
- If it is crewed only to produce mana, the creature status still lasts until end of
  turn (so it is a creature during the opponent's turn too, with vigilance).

### Shared primitives needed

- **Existing to reuse:** `isTreasure`/mana pool primitives, `fixed-mana.ts`,
  `mana-activation.ts`, `canActivateTapAbility`, `hasSummoningSickness`,
  `entersTappedInfo`, `getTapAbilityMana` shape.
- **Missing:**
  - A **Vehicle/crew subsystem** (as in Rover Blades) including the "becomes a
    creature until end of turn" continuous effect.
  - A **conditional mana ability** framework ("activate only if this permanent is a
    creature") with legality re-check and no-stack resolution.
  - **Vigilance** enforcement in both seats' attack logic (attack without tapping, and
    not blocking the postcombat mana tap).
  - A shared **color-choice** prompt for the human and a color-valuation hook for the
    bot.
  - Correct interaction ordering between summoning sickness, creature status and `{T}`
    mana abilities.

---

## 6. Disappear

- **Name / id:** Disappear — `bdf280f4-74a1-4e6f-aec6-1852f04204e4` (UDS, uncommon)
- **Cost / type:** `{2}{U}{U}`; Enchantment — Aura; blue; keyword Enchant.
- **Oracle text:**

  > Enchant creature
  > `{U}`: Return enchanted creature and this Aura to their owners' hands.

### What must be implemented

Casting and Aura rules:
- A blue Aura with "Enchant creature." When cast it targets a creature (any creature,
  including an opponent's; there is no "you control" restriction) and, on resolution,
  enters the battlefield attached to that creature. If the target is illegal by
  resolution, the Aura spell is countered by the game rules and put into its owner's
  graveyard.
- An Aura on the battlefield must be attached to a legal object; if the enchanted
  creature leaves the battlefield (or stops being a creature where the enchant
  restriction is "creature"), the Aura is put into its owner's graveyard as a
  state-based action.
- The Aura's controller is the player who cast it, which may differ from the enchanted
  creature's controller.

Activated ability `{U}`:
- Activated ability (not a mana ability), no `{T}` cost, instant speed, any time its
  controller has priority, any number of times while `{U}` is available and the Aura is
  on the battlefield. It uses the stack and can be responded to.
- Mana cost is a single blue pip.
- It has **no target**. It affects "enchanted creature" (the creature it is attached to)
  and "this Aura" (itself), resolved by the attachment relationship at resolution, not
  by a chosen target.
- Resolution: return the enchanted creature to **its owner's hand** and return this Aura
  to **its owner's hand**. Note the plural "their owners'": ownership, not control,
  determines the destination, and the two objects may have different owners. Both moves
  happen as one effect (simultaneous as far as the game is concerned).
- "Return to hand" is a zone change from the battlefield to hand. It is not a
  destruction, sacrifice, exile, or death; dies triggers do not fire, and "leaves the
  battlefield" triggers do fire (with the correct controller).
- If the enchanted creature is a **token**, it cannot exist in a hand: the token ceases
  to exist instead of moving. If this Aura is a token copy, the same applies to it.
- If the creature is controlled by a different player than its owner (e.g., a stolen
  creature), it still goes to its owner's hand, and control-change/duration effects end
  as it leaves.
- If the creature is a double-faced/transforming permanent, returning it to hand gives
  its front face (a card in hand has only front-face characteristics).
- If an effect says the creature "can't leave the battlefield," returning it is
  prevented; the Aura still returns to hand. If the Aura itself can't leave, it stays
  (and the creature return still happens if legal). Handle each independently.
- If the Aura has left the battlefield before the ability resolves (e.g., destroyed in
  response), the ability still resolves because it has no targets, but there is no
  "enchanted creature" and the Aura is no longer on the battlefield. The effect must be
  defined against last-known information and must not crash: the correct result is that
  nothing is returned from the battlefield (the Aura is already in the graveyard and the
  attachment is gone). Encode and test this explicitly rather than assuming it cannot
  happen.
- If the enchanted creature left before resolution, the Aura is already put into the
  graveyard by the state-based action before the ability resolves, collapsing to the
  same no-op case.

Choices, seats and edge cases:
- Human: the Aura shows its enchanted creature; the `{U}` action is offered at instant
  speed; resolution returns both cards visibly to the correct owners' hands.
- Bot: must be able to activate the ability (pay `{U}`, evaluate bouncing the creature)
  and must correctly return a stolen creature to its owner, not its controller.
- The ability can be used on your own creature as a "save" from removal, or on an
  opponent's creature as a bounce; both seats must value it.
- Multiple Auras/enchantments on the same creature and "enchanted creature" references
  must not cross-contaminate.
- If the creature is returned and the Aura returned simultaneously, no "Aura leaves the
  battlefield because its creature left" double-processing may occur (the Aura moving
  to hand is not the state-based graveyard action).
- Control-change effects ("gain control until end of turn") and the return destination
  must be consistent.

### Shared primitives needed

- **Existing to reuse:** `getTargetingSpec` (instant/sorcery bounce to **permanents**
  only; needs an Aura-specific variant), mana payment, zones, `isEquipment`-style type
  checks.
- **Missing:**
  - A **full Aura/attachment model**: enchant restriction, target-on-cast, attach on
    entry, state-based graveyard when the enchanted object is illegal, and controller
    vs. owner tracking.
  - An **untargeted activated ability** that resolves relative to the source's
    attachment ("enchanted creature"), including the source-left-before-resolution
    no-op case.
  - **Return-to-owner's-hand** semantics distinct from controller, with token
    cease-to-exist, front-face restoration and "can't leave" replacement.
  - Simultaneous multi-object zone changes with correct trigger generation.
  - Bot valuation for the bounce (save vs. disrupt).

---

## 7. Unwilling Recruit

- **Name / id:** Unwilling Recruit — `b1cdd83c-50e2-4c04-a4fe-1fe2f545c7a2` (EVE, uncommon)
- **Cost / type:** `{X}{R}{R}{R}`; Sorcery; red; no keywords.
- **Oracle text:**

  > Gain control of target creature until end of turn. Untap that creature. It gets
  > +X/+0 and gains haste until end of turn.

### What must be implemented

Casting:
- Red sorcery: cast only during the caster's main phase with an empty stack.
- Cost `{X}{R}{R}{R}`: X is chosen by the caster as part of casting and may be 0. The
  three red pips need red mana (or legal substitutes). X is the value announced for the
  spell, distinct from the total mana paid; cost reductions/increases affect the total,
  not the announced X, except where a rule says otherwise. X is remembered on the spell
  for resolution.
- One target: "target creature" on any battlefield (any controller). If the target is
  illegal at resolution, the spell does nothing (the whole effect is skipped).

Resolution (in order):
1. **Gain control of target creature until end of turn.** Apply a control-change
   continuous effect with an end-of-turn duration, controlled by the spell's controller,
   effective immediately. The creature's controller becomes the caster; control-change
   triggers fire ("whenever you gain control of…"). If the caster already controls it,
   the effect still exists (no visible change) but the untap/pump still apply. If another
   control effect later in the turn applies, timestamps and durations determine the
   current controller; when this effect ends at cleanup, control reverts to the previous
   controller (or to whichever earlier effect applies).
2. **Untap that creature.** If it is tapped, untap it. Untapping is not an "untap step"
   and does not trigger "at the beginning of your untap step" abilities; it can trigger
   "whenever a permanent becomes untapped" if such effects exist.
3. **It gets +X/+0 and gains haste until end of turn.** Apply a continuous power bonus
   of +X (X = the announced value) and grant haste, both until end of turn. These are
   layer effects; the power bonus interacts with counters, other pumps, and power-based
   effects. Haste lets it attack and use `{T}` abilities despite summoning sickness —
   which matters because a creature that just came under the caster's control is
   summoning-sick under that player even if it was on the battlefield before.

End-of-turn cleanup:
- At the beginning of the cleanup step (or the engine's defined end-of-turn point), the
  control-change effect ends, control reverts, and the +X/+0 and haste expire
  simultaneously. If the creature has left the battlefield or changed zones, the effect
  ends with it (a new object is unaffected). If the creature changed controllers again
  in between, resolve the control-effect stack by timestamp/duration.

Choices, seats and edge cases:
- Human: choose X while casting, choose any creature as target, see the control change,
  untap, pump and haste, and see control revert at end of turn.
- Bot: must choose X by value (pump vs. mana), choose the best creature (including a
  blocker to steal, a lethal attacker, or a creature with a useful `{T}` ability), and
  must use the haste/unsummoning-sick window correctly. It must not see hidden
  information.
- Stealing an opponent's creature and attacking with it; the creature returns to the
  opponent at end of turn even if it is damaged/tapped; if it dies while controlled by
  the caster it stays in the graveyard and control does not revert.
- If the creature is a token, control change applies normally (tokens can be
  controlled); when it leaves the battlefield it ceases to exist.
- Multiple "gain control until end of turn" effects on the same creature in one turn:
  last-applied wins and earlier ones resume when the later ends; X pumps stack.
- X = 0: the creature still untaps and gains haste; +0/+0 is a no-op bonus but the
  haste grant is real.
- If the target has protection from red or "can't be the target of red spells," the
  spell cannot target it.
- If the target is already untapped and controlled by the caster, the spell still
  resolves (no change, still gains haste and +X/+0).
- The +X/+0 is a power increase, not a base-P/T set; if the creature's power is later
  set, layer ordering applies.

### Shared primitives needed

- **Existing to reuse:** mana parsing with X, `canPlayCardNow` (sorcery timing),
  `getTargetingSpec` (creature targeting), `getEffectiveCreaturePower`, zones.
- **Missing:**
  - A **control-change continuous effect** with until-end-of-turn duration, timestamps,
    multiple-effect resolution, and revert-on-expiry (human and bot).
  - An **untap primitive** separated from the untap step.
  - A **temporary pump + keyword-grant until end of turn** in the layer engine,
    including haste and summoning-sickness override.
  - Correct **X announcement** stored on the spell and used at resolution, independent
    of cost modification.
  - Hidden-information discipline and bot valuation for steal/pump.
  - The bot combat model must allow a stolen, hasted creature to attack the same turn.

---

## 8. Guardian Gladewalker

- **Name / id:** Guardian Gladewalker — `587eed42-5111-4161-9af5-bf76556c542a` (KHM, common)
- **Cost / type:** `{1}{G}`; Creature — Shapeshifter; 1/1; green; keyword Changeling.
- **Oracle text:**

  > Changeling (This card is every creature type.)
  > When this creature enters, put a +1/+1 counter on target creature.

### What must be implemented

Characteristics and Changeling:
- Green 1/1 Shapeshifter. Changeling is a characteristic-defining ability: the card is
  **every creature type** in every zone (library, hand, graveyard, exile, stack,
  battlefield). Its type line effectively includes every creature type in addition to
  Shapeshifter; it is not an artifact, enchantment, etc.
- Every type-based rule must consult this: "target <creature type>" targeting, "creatures
  you control that are <type>", tribal lords, "choose a creature type", count/sacrifice
  by type, and restrictions like "target non-Elf creature" (it is an Elf, so illegal).
  Changelings also satisfy "is a <type>" checks for every type simultaneously and are not
  affected by "non-<type>" filters.
- The type identity is dynamic/layer-based; it is not a fixed list that can drift out of
  sync with the engine's type vocabulary.
- Normal creature combat: summoning sickness, attack/block, dies.

ETB trigger:
- "When this creature enters, put a +1/+1 counter on target creature." A mandatory
  triggered ability that targets exactly one creature. The target is chosen when the
  trigger is put on the stack, after the Gladewalker is already on the battlefield, so
  it may target **itself** or any other creature (including an opponent's). If there is
  no legal creature (practically impossible because it is itself a creature, unless a
  replacement makes it enter as a noncreature — handle defensively), the trigger is
  removed.
- On resolution, put one +1/+1 counter on the target. Counter placement triggers fire
  ("whenever a +1/+1 counter is put on a creature"); +1/+1 and -1/+1 counters annihilate
  as usual; the counter is a real counter, not a pump, and interacts with
  counter-removal and proliferate.
- If the target is no longer legal at resolution, the trigger does nothing (no counter).
- If the Gladewalker enters and the trigger targets itself, it becomes a 2/2 (plus any
  other counters).
- If multiple creatures enter simultaneously (e.g., a mass reanimation), each ETB
  trigger is separate, targets are chosen per trigger, and APNAP ordering applies.
- If the creature is a token copy of the Gladewalker, the token is every creature type
  and has the ETB trigger.
- Changeling and "is a Demon, Devil, or Imp" style checks: it is all of those types, so
  it counts as excluded by "isn't a Demon, Devil, or Imp" (relevant to card 9 in this
  slice).

Choices, seats and edge cases:
- Human: a target prompt for the counter (itself or another creature), then a visible
  +1/+1 counter.
- Bot: must choose the best target by value (often itself or a key creature), must not
  leak hidden information, and must treat the Gladewalker's types correctly for tribal
  synergies.
- If the only creature is itself, the trigger must still be resolved (targeting itself).
- Multiple counter-placement replacement effects ("if you would put a counter, put twice
  that many") apply.
- Type-changing effects that set a creature's types interact with changeling per layers;
  changeling is not "all types plus whatever an effect sets" if an effect removes
  abilities — if Changeling is removed, the creature has only its printed types
  (Shapeshifter) plus any other effects.
- Tribal/type-matters effects across both seats must see the full type set.

### Shared primitives needed

- **Existing to reuse:** `isPermanentCard`, creature combat, counter scaffolding,
  `getTargetingSpec` (creature target), zones.
- **Missing:**
  - A **characteristic-defining "all creature types"** implementation, dynamic across
    zones, shared by all type predicates, targeting filters, and tribal/type-matters
    checks in both seats.
  - A **generic ETB triggered ability with a mandatory creature target**, including
    self-targeting and no-legal-target removal.
  - A **counter-placement engine** (+1/+1, annihilation, triggers, replacement/doubling)
    usable by both seats.
  - Bot target-selection policy for the counter.

---

## 9. Rakdos, the Showstopper

- **Name / id:** Rakdos, the Showstopper — `210d07ab-7608-4fda-adb6-562cf194192f` (CLU, mythic)
- **Cost / type:** `{4}{B}{R}`; Legendary Creature — Demon; 6/6; colors black and red;
  keywords Flying, Trample.
- **Oracle text:**

  > Flying, trample
  > When Rakdos enters, flip a coin for each creature that isn't a Demon, Devil, or Imp.
  > Destroy each creature whose coin comes up tails.

### What must be implemented

Characteristics and combat:
- Black/red Legendary 6/6 Demon. Legendary: one per controller; legend rule applies.
- Flying: while attacking it can be blocked only by creatures with flying or reach; as a
  blocker it may block any attacker. Flying restriction enforced, not just displayed.
- Trample: excess combat damage over the blocker's toughness (after lethal assignment)
  is dealt to the defending player/planeswalker. Interacts with first strike/double
  strike, deathtouch, and multiple blockers; the bot combat model must handle damage
  assignment.
- Normal creature rules: summoning sickness, targeting, damage, dies.

ETB trigger:
- "When Rakdos enters, flip a coin for each creature that isn't a Demon, Devil, or Imp.
  Destroy each creature whose coin comes up tails." A mandatory triggered ability that
  triggers on entering the battlefield (any entry path: cast, reanimate, blink, token
  copy of the card — a token copy has the copied text and triggers).
- The trigger uses the stack. When it resolves:
  1. Determine the set of creatures currently on the battlefield that **are not** a
     Demon, Devil, or Imp. Evaluate types at resolution, using effective characteristics
     and layers (type-changing effects, Changeling, animated permanents). A creature is
     excluded if it has **any** of the types Demon, Devil, or Imp. Because Changeling
     grants every creature type, a Changeling creature is a Demon/Devil/Imp and is
     excluded. Rakdos itself is a Demon and is excluded.
  2. For each such creature, flip one coin independently. The flips are controlled by
     Rakdos's controller; effects that replace/modify coin flips apply.
  3. Destroy each creature whose coin came up tails, **simultaneously**. Heads creatures
     are unaffected.
- Destruction uses the full destruction pipeline: indestructible, "can't be destroyed",
  regeneration shields (a shield replaces the destruction), protection, and any
  destruction-replacement effects. It is not sacrifice or exile. Dies triggers fire for
  each destroyed creature; "leaves the battlefield" triggers fire; multiple simultaneous
  deaths are handled with APNAP ordering.
- The trigger does not target, so hexproof/shroud/protection do not stop it; it affects
  all matching creatures regardless of protection (protection does not prevent
  "destroy all/each" non-targeted destruction, though it can prevent damage; destroy
  is not damage).
- Token creatures are included and can be destroyed (then cease to exist). Creatures
  with "indestructible" survive; a regeneration shield saves the creature, taps it,
  removes it from combat and removes damage.
- If the number of creatures is large, flip exactly one coin per qualifying creature;
  the RNG must be injectable/deterministic for tests.
- If Rakdos leaves the battlefield before the trigger resolves, the trigger still
  resolves (it does not need the source); the set is still computed at resolution.
- If all creatures are Demons/Devils/Imps, no coins are flipped and nothing happens.
- If a creature becomes a Demon/Devil/Imp or stops being one after the trigger is put on
  the stack but before resolution, the type is checked at resolution.
- If a creature enters after the trigger resolves, it is unaffected (the effect already
  happened).

Choices, seats and edge cases:
- Human: sees each coin flip and which creatures are destroyed; no targeting; the
  legendary rule handled.
- Bot: must run the flips, apply destruction with the destruction pipeline, and then
  attack/block with flying and trample correctly. It must not treat the effect as
  targeted or as "destroy all."
- A creature with Changeling (e.g., Guardian Gladewalker from card 8) is excluded — an
  intentional cross-card check.
- Creatures that are Demons *and* Devils/Imps are excluded once, not multiple times;
  every non-excluded creature gets exactly one coin.
- Regeneration and indestructible are the main non-obvious outcomes; the engine must not
  hard-remove the creature before those replacements run.
- If a coin flip is replaced ("if you would flip a coin, instead…"), resolve per that
  effect; if a flip is "ignored," treat per the effect's rules.
- The trigger is not optional; the controller cannot decline.
- If Rakdos enters and immediately dies from a state-based action before the trigger
  resolves, the trigger still resolves (it was already on the stack).

### Shared primitives needed

- **Existing to reuse:** `cardHasKeyword` (flying, trample), creature combat, mana
  payment, zones, destruction scaffolding.
- **Missing:**
  - A **coin-flip primitive** (one flip per affected object, injectable RNG,
    replacement/modification hooks, win/loss or heads/tails representation).
  - A **non-targeted mass destruction effect** driven by a per-object predicate,
    resolved simultaneously, through the full destruction pipeline (indestructible,
    regeneration, "can't be destroyed", protection non-interaction, dies triggers).
  - A **type-membership predicate** ("is a Demon, Devil, or Imp") that consults
    effective/dynamic types including Changeling and type-changing effects.
  - **Flying** and **trample** enforcement in both seats' combat (block legality,
    damage assignment to blockers and player, first strike/double strike interaction).
  - Legend-rule state-based handling and bot valuation for the flip effect.

---

## 10. Anavolver

- **Name / id:** Anavolver — `5e685a8c-fba6-495f-ac0f-1ff5456b22d0` (APC, rare)
- **Cost / type:** `{3}{G}`; Creature — Volver; 3/3; green; keywords Regenerate,
  Kicker; color identity B,G,U.
- **Oracle text:**

  > Kicker `{1}{U}` and/or `{B}` (You may pay an additional `{1}{U}` and/or `{B}` as you
  > cast this spell.)
  > If this creature was kicked with its `{1}{U}` kicker, it enters with two +1/+1
  > counters on it and with flying.
  > If this creature was kicked with its `{B}` kicker, it enters with a +1/+1 counter on
  > it and with "Pay 3 life: Regenerate this creature."

### What must be implemented

Casting and the two kickers:
- Base cost `{3}{G}`. "Kicker `{1}{U}` and/or `{B}`" defines **two independent optional
  additional costs**: the caster may pay neither, only `{1}{U}`, only `{B}`, or both
  `{1}{U}` and `{B}`. This is not ordinary single-cost kicker and not multikicker; the
  engine must store **which** kicker(s) were paid, not just "was kicked."
- The additional cost is announced and paid as part of casting; you may not pay a kicker
  you cannot afford. Cost increases/reductions apply to the total; the kicked flags are
  per cast. If the spell is cast without paying its mana cost, additional costs such as
  these can still be paid if the effect allows it (define the rule and test it).
- If the cast is countered or the spell never resolves, the kicked flags are irrelevant;
  the permanent never enters.
- The spell's color identity is B,G,U (for deck building), but its colored pips on the
  card are `{G}` only plus the optional `{U}`/`{B}` kickers.

Entering-state replacement effects (not triggered abilities):
- "If this creature was kicked with its `{1}{U}` kicker, it enters with two +1/+1
  counters on it and with flying."
- "If this creature was kicked with its `{B}` kicker, it enters with a +1/+1 counter on
  it and with 'Pay 3 life: Regenerate this creature.'"
- These are **replacement effects that modify how the permanent enters**, keyed to the
  kicked flags of the cast that created this object. They are not ETB triggers; they
  apply before the permanent is on the battlefield. The entered permanent has:
  - neither: 3/3, no counters, no flying, no granted ability.
  - `{1}{U}` only: 3/3 plus two +1/+1 counters = 5/5, with flying.
  - `{B}` only: 3/3 plus one +1/+1 counter = 4/4, with the granted regenerate ability.
  - both: 3/3 plus three +1/+1 counters = 6/6, with flying **and** the granted
    regenerate ability.
- "Enters with … counters" means the counters are put on as it enters; counter-placement
  triggers still apply (per the rules for entering with counters), and +1/+1/-1/-1
  annihilation applies. If a replacement would double counters, it applies.
- "With flying" is a static ability the permanent has from the moment it is on the
  battlefield; it must be enforced in combat as an intrinsic ability of that object (not
  a temporary grant that expires). It lasts as long as the object does.
- "With 'Pay 3 life: Regenerate this creature.'" grants the permanent an activated
  ability: `{3}` life (i.e., pay 3 life) — **not** mana — to regenerate this creature.
  The granted ability is part of the object's characteristics and lasts as long as the
  object does. Activate as an instant, any time priority is held, any number of times
  (each activation creates a regeneration shield).
- Kicked status is remembered **on the permanent object**; it is not a property of the
  card. A new object (blink, reanimate, bounce-and-recast) is a new entry: re-casting it
  without kicker gives no counters/flying/regenerate, while re-casting it with kickers
  gives them again. A token copy of Anavolver is not kicked (unless it copies a kicked
  spell on the stack), so it enters with no counters and no granted abilities.

Regenerate (the granted ability):
- "Regenerate this creature" is a replacement shield: the next time the creature would
  be **destroyed** this turn, instead remove all damage marked on it, tap it, and remove
  it from combat. Regeneration does not save it from: 0-or-less toughness (state-based
  action, not destruction), sacrifice, exile, being put into the graveyard by a rule
  that is not destruction, or toughness reduction. It does save it from lethal damage
  and "destroy" effects, including deathtouch damage and mass destruction.
- Cost is 3 life (life payment, not damage); paying life can be responded to/triggers
  life-loss effects. The creature's controller pays.
- Multiple activations create multiple shields; shields are used one at a time and last
  until used or until end of turn (regen shields expire at end of turn).
- If the creature is indestructible, regeneration is redundant but legal.
- If the creature has already left the battlefield, the ability can't be activated (no
  source) and an existing shield does nothing after it leaves.
- The granted ability's source is Anavolver; if Anavolver's controller changes, the new
  controller activates it.
- The bot must be able to pay life and decide whether to regenerate (life total vs.
  board value), and must not regenerate against effects that are not destruction.

Choices, seats and edge cases:
- Human: a kicker chooser with two independent toggles and mana validation; the resulting
  counters, flying and granted ability visible on the permanent; the 3-life regenerate
  action offered whenever legal.
- Bot: must choose which kicker(s) to pay by value and mana; must use flying and the
  regenerate ability correctly; must not assume kicked properties on re-entry.
- Casting with both kickers requires `{3}{G}{1}{U}{B}` total and one blue and one black
  pip.
- If a cost increase makes the kicked cast unaffordable, the choice must fail before
  payment.
- If an effect causes the creature to enter "with a counter" independently (e.g., a
  "enters with an additional +1/+1 counter" effect), it stacks with the kicker counters;
  the sources must be tracked separately.
- If the `{1}{U}` kicked entry is replaced by an effect that makes it enter without
  counters, the flying is a separate clause; the engine must apply each clause
  independently as printed.
- If Anavolver is cast from a non-hand zone and is then kicked, the kicked flags still
  apply to the entry.
- A copy of the kicked spell on the stack copies the kicked status (for spells); a token
  copy of the permanent does not.

### Shared primitives needed

- **Existing to reuse:** mana payment (`parseManaCostDetailed`, `canPayMana`,
  `spendMana`), `cardHasKeyword` (flying, kicker), creature combat, counters
  scaffolding.
- **Missing:**
  - A **multi-kicker cost model**: two independent optional additional costs with
    per-kicker flags stored through casting and resolution (not a single "kicked"
    boolean), plus affordability checks and cost-modification ordering.
  - **Entering-state replacement effects** keyed to per-object cast data (counters,
    intrinsic keywords, granted activated abilities) applied before the permanent is on
    the battlefield, with counter-placement triggers.
  - A **granted activated ability** attached to a permanent ("Pay 3 life: Regenerate
    this creature") that is usable by both seats.
  - A **regeneration shield** system integrated with the destruction pipeline (shields,
    tap, remove from combat, damage removal, expiry, non-destruction exclusions).
  - **Flying** enforcement in both seats' combat.
  - **Life payment** as an activated-ability cost, with trigger/response handling.
  - Per-object cast memory so blink/reanimate/new-object behavior is correct; bot
    valuation for kicker choice and regenerate decisions.

---

## Consolidated list of missing shared primitives

One implementation, used by both the human seat and the bot seat:

1. **Generic triggered-ability framework** — event registration, APNAP/controller
   ordering, trigger-to-stack, resolution, last-known information, mandatory and
   optional triggers, dying/leaves-the-battlefield filtered by destination.
2. **Generic activated-ability framework** — mana, `{T}`, life and "tap any number of
   creatures" costs; artifact/creature/instant timing; stack and priority; repeatable
   activation; source-leaves behavior.
3. **Continuous-effect / layer engine** — type changes and added types (Vehicle
   animation, all-creature-types), P/T setting and +/- modifiers, keyword granting
   (flying, haste, vigilance, double strike, trample, regeneration), controlled
   durations (until end of turn, as-long-as), timestamps/dependencies, effective
   characteristics.
4. **Control-change effect model** — until-end-of-turn control with timestamps,
   stacking, revert on expiry, owner vs. controller tracking.
5. **Attachment / Aura / Equipment engine** — enchant restriction, attach/detach on
   zone change, self-attach prevention, protection/"can't be equipped", state-based
   Aura graveyard, the Equipment-creature "can't be attached" rule, and equipped-creature
   keyword grants.
6. **Vehicle / crew subsystem** — becomes-an-artifact-creature until end of turn,
   tapping any number of creatures with an effective-power threshold, stack timing,
   summoning-sickness interaction, and redundant crew.
7. **Token-definition engine** — arbitrary P/T, colors, creature types, keywords,
   token status, owner/controller, haste, ETB, cease-to-exist, replacement/doubling.
8. **Two-face / prepared card model** — front permanent and back spell faces,
   entering-state "prepared" status, cast-a-copy-of-the-back-face permission, unprepare,
   copy-spell resolution.
9. **Planechase subsystem** — complete plane catalog, planar deck, planar die, chaos
   triggers, planeswalking, random/controller plane choice, and "grant all abilities of
   a plane" continuous effect with text substitution.
10. **Coin-flip primitive** — injectable RNG, per-object flips, replacement/modification
    hooks, no hidden-information leakage, deterministic test mode.
11. **Destruction pipeline** — indestructible, regeneration shields, "can't be
    destroyed", protection non-interaction for non-targeted destroy, dies triggers,
    simultaneous multi-object destruction, separate from sacrifice/exile.
12. **Regeneration system** — shields as replacement effects (damage removal, tap,
    remove from combat), expiry, and exclusion of non-destruction events.
13. **Counter subsystem** — +1/+1 and -1/-1 counters, annihilation, entering-with-counters
    replacement, counter-placement triggers, doubling/replacement.
14. **Multi-kicker cost model** — independent optional additional costs with per-kicker
    flags, affordability, and cost-modification ordering.
15. **Entering-state replacement effects keyed to per-object cast data** — counters,
    intrinsic keywords, granted activated abilities, and per-object memory across zone
    changes.
16. **Hybrid mana payment** — full end-to-end choice for both seats (existing solver is
    not wired to a shared payment path).
17. **Mana-ability framework** — no-stack resolution, conditional activation ("only if
    this permanent is a creature"), `{T}`/summoning-sickness gating, color choice, mana
    pool accounting.
18. **Zone-change primitives** — return-to-owner's-hand (token cease-to-exist,
    front-face restoration, "can't leave" replacement), untap separate from the untap
    step, last-known information.
19. **Combat engine extensions** — flying/reach block legality, trample damage
    assignment, double strike (two damage steps), vigilance (no tap on attack), and
    haste/summoning-sickness override, in both seats.
20. **Changeling / dynamic-type predicate** — every creature type in all zones, shared by
    targeting filters, type-matters effects and "isn't a Demon, Devil, or Imp" checks.
21. **Nonbasic-land target predicate** and land-targeting for the destruction pipeline.
22. **State-based actions** — legend rule, Aura attachment legality, 0-or-less
    toughness, token cease-to-exist, attachment cleanup when a Vehicle becomes a
    creature.
23. **Bot policy hooks** — plane choice, coin-flip effects, prepared-copy cast, crew tap
    selection, equip, prepared/kicker choices, control-change target and X selection,
    counter target, regenerate life payment, and hidden-information discipline.
24. **Human UI primitives** — prepared/vehicle/aura status display, kicker toggles,
    crew tap-selection with effective power, coin-flip and plane-choice prompts, and
    choice prompts that do not leak hidden information.

## Coverage of this slice

| # | Name | scryfall_id | Audit result |
|---|------|-------------|--------------|
| 1 | Polis the Planeshifter | `7e6e84d8-f40d-4e58-b795-818a69121d01` | audited (not implemented) |
| 2 | Maelstrom Artisan // Rocket Volley | `5c88391d-271f-4021-a5d9-158ebc1e6357` | audited (not implemented) |
| 3 | Rover Blades | `8855a999-83f6-4c0d-9444-3ff292f77d58` | audited (not implemented) |
| 4 | The Duras Sisters | `7eb112eb-2abf-4ba3-b9bd-b45ffa80f7eb` | audited (not implemented) |
| 5 | Flywheel Racer | `c694485d-a753-4e55-929c-d8e4a53c7d08` | audited (not implemented) |
| 6 | Disappear | `bdf280f4-74a1-4e6f-aec6-1852f04204e4` | audited (not implemented) |
| 7 | Unwilling Recruit | `b1cdd83c-50e2-4c04-a4fe-1fe2f545c7a2` | audited (not implemented) |
| 8 | Guardian Gladewalker | `587eed42-5111-4161-9af5-bf76556c542a` | audited (not implemented) |
| 9 | Rakdos, the Showstopper | `210d07ab-7608-4fda-adb6-562cf194192f` | audited (not implemented) |
| 10 | Anavolver | `5e685a8c-fba6-495f-ac0f-1ff5456b22d0` | audited (not implemented) |
