# Batch 9, slice 6 — rules audit (data rows 851–860)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 851–860 excluding
  the header (batch 9, slice 6). Exactly those ten rows were read; the neighbouring rows
  850 (`Finest Hour`) and 861 (`Ambush`) are outside this slice and are not covered.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, type line, Oracle text, P/T, colors, keywords and
  printing were read from that table by `scryfall_id`.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human
  and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- Nothing below may be implemented as a second, bot-only approximation. The human and
  bot seats must call the same resolver. In particular, `botEngine.ts` currently owns a
  separate fixed-card model (`botCard`) and a separate combat resolver
  (`defendAgainst`); every primitive named below has to be shared by both paths.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 851 | 9 | Afiya Grove | c495e1f3-0845-4556-83e6-de8b9d518d1d | MIR, rare |
| 852 | 9 | Bounty Agent | 1542ad81-169e-4ac8-bd85-038494489594 | C20, rare |
| 853 | 9 | Stingcaster Mage | 2d8e8e5f-3bf5-490d-aa9c-9df2b26f1460 | FRA, mythic |
| 854 | 9 | Staggershock | 56976d52-053d-49e9-94c0-f21dc13029ac | 2X2, uncommon |
| 855 | 9 | Bursting Beebles | 1d7262a7-f48c-411b-8a0e-c5bd8f646145 | UNH, common |
| 856 | 9 | Snow Day | 2358a511-7d55-4a63-93ea-a895fe45c3f7 | CLU, uncommon |
| 857 | 9 | Carom | a65cd601-af87-4543-8e82-16156a74012d | RVR, common |
| 858 | 9 | Choke | e1ce4bab-6eb1-421f-b425-7bb0076defc7 | 8ED, uncommon |
| 859 | 9 | Minion of the Mighty | ffd0a827-778b-48c3-bb85-4b4acef351d6 | AFR, rare |
| 860 | 9 | Festering Evil | 2d688bda-fee2-496d-9793-794c2568b54e | WTH, uncommon |

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (with hybrid solving), `getManaCostTotal`, `canPayMana`,
    `spendMana` — mana parsing and payment from a colored pool. Cost modifiers,
    alternative costs and "without paying its mana cost" are not modeled.
  - `cardHasKeyword` — matches the `keywords` column and standalone Oracle keyword
    lines. It is a text matcher, not an enforcement engine; e.g. "Menace" and
    "Pack tactics" would match textually but have no behavior.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus a single numeric
    counter value. Only a single untyped counter number exists; +1/+1, -1/-1, loyalty
    and every other counter kind are conflated.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` (returns false for Vigilance).
  - `isInstantSpeed`, `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `parsePhaseTriggers` (upkeep/end; draw/life/proliferate/scry only; no intervening-if,
    no optional/unless costs, no graveyard conditions, no "move a counter", no damage).
  - `parseCardEffects` — text matcher producing `ParsedCardEffect[]`; **not a
    resolver.** It tags `surveil`, `create_token`, `proliferate`, `draw`, `gain_life`,
    `lose_life`, `scry`, `tutor`, `damage`, `destroy_or_exile_target`, `counter_spell`;
    it is zone-, trigger-, target- and condition-blind. "Deals N damage to each creature"
    is tagged only as a generic `damage` and the table applies it to one opponent.
  - `getTargetingSpec` — destroy/exile/bounce/damage to **permanents only**, hard-coded
    for a few names and generic patterns; no player/planeswalker/graveyard targeting, no
    "up to N", no "another target", no multi-target, no type/supertype filters.
- `resources/js/lib/cardRules/`
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`,
    `mana-activation`, `land-search`, `battlefield-entries`, `recursion-power`,
    `equipment`, `rhonas`, `xenagos`, `bloom-tender`.
  - `trigger-stack.ts` — a real triggered-ability core: `PendingTrigger`, `StackEntry`,
    `apnapOrder`, `putTriggersOnStack`, `resolveTop`, `resolveAll`. It does **not**
    model targets, intervening-if rechecks, copies, delayed triggers, replacement
    effects, state triggers, or the mana-ability stack exemption.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - Instant/sorcery spells become a minimal `StackItem` (`uid`, `item`, `source`,
    `effects`) and resolve by popping the top; there is no priority passing, no
    response window in the rules engine, and no triggered ability on the stack beyond
    `trigger-stack.ts` helpers. The target UI banner says "click any permanent on your
    or an opponent's board": there is no player, planeswalker-specific, or graveyard
    target selection.
  - Permanent spells apply their parsed ETB effects immediately on cast and on manual
    moves; there is no separated ETB trigger.
  - `applyEffectsBatch` handles draw/gain life/lose life/scry/surveil/tutor/token/
    proliferate/single-target destroy-exile-bounce/damage. It has no tap, untap
    restriction, discard, counter move, sacrifice, multi-target, or "each creature"
    branch.
  - Counters are **one numeric `counters` field per permanent**, reused as loyalty for
    planeswalkers and as +1/+1 for creatures. `getInitialBattlefieldCounters` only seeds
    planeswalker loyalty or a nonzero existing value; it does not read Oracle text such
    as "enters with three +1/+1 counters".
  - The untap step is unconditional: `startHumanTurn` maps every permanent to
    `tapped: false`. `untapAll` (manual) does the same when `strictRules` is off. There
    is no per-permanent "doesn't untap" flag and no subtype check.
  - Combat exists (declare attackers, `defendAgainst` for bots, damage/dies) but
    keyword enforcement is ad hoc: flying, first strike, reach, menace, lifelink are not
    centrally enforced. There is no second (first-strike) damage step, no blocking
    restrictions hook, and no record of the declared-attacker set or its total power.
  - Tokens are limited to `buildTokenCard` (Treasure and a white 1/1 Spirit Soldier).
    Tokens do not carry a real artist.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed mana pool, a simple combat model with `lifelink` on
    `IncomingAttacker`, and two narrow custom events (`damage_you`,
    `remove_your_permanent`). `botCard` constructs a fixed set of cards with
    `artist: ''`. No stack, no priority, no triggered-ability machinery, no typed
    counters, no graveyard casting, no replacement effects, no attack-event ledger,
    no menace handling in `defendAgainst` (it assigns at most one blocker per attacker).
  - `runBotStep`'s `untap` step maps every permanent to `tapped: false`, unconditionally.

Missing across both seats (required by at least one card in this slice):

- **Typed counters** (`{ type: '+1/+1' | '-1/-1' | 'loyalty' | ...; amount }`) with
  add/remove/move and a clear separation of loyalty from +1/+1 counters.
- **State-triggered abilities** checked whenever a player would receive priority, and a
  check after every counter change, zone change and SBA batch.
- **Counter-moving effects** and **enters-with-counters replacements**.
- **Continuous/static effect layer** with durations ("until end of turn", "during the
  next untap step") and a restriction registry consulted by the untap turn-based action
  and by blocking legality.
- **Untap-step engine** shared by both seats that applies "doesn't untap" restrictions
  per permanent and per land subtype, without priority.
- **Replacement/prevention engine** for one-shot damage shields, redirection, split
  damage events, and ordered application of competing replacement effects.
- **Graveyard-card targeting** and keyword grants to cards in a graveyard, plus
  alternative cast permission from a graveyard and an exile-instead-of-graveyard
  replacement for flashback.
- **Cast provenance on spells** (`from hand`, `from graveyard`, `from exile`), needed by
  rebound and by "if you cast it from your hand".
- **Delayed triggered abilities** tied to a player ("at the beginning of your next
  upkeep") that survive the source leaving and expire correctly.
- **Multi-target spells** ("up to two", "another target") with distinctness, target
  legality at announcement and the all-or-nothing fizzle rule.
- **Discard** as an effect and as a choice, after a draw.
- **Attack-event ledger**: declared attackers, effective power per declared attacker,
  last-known power for departed attackers, a per-combat total, and re-checkable
  intervening-if conditions.
- **Put onto the battlefield tapped and attacking** with an attack-target choice,
  distinct from a declared attacker, plus ETB processing and the legend rule.
- **Menace enforcement** in both combat paths (at least two blockers or none).
- **Artist metadata on every permanent** (including bot cards/tokens/copies) and an
  artist-grouping predicate for blocking restrictions.
- **Symmetric damage to each creature and each player** as simultaneous per-recipient
  damage events, followed by one SBA batch.
- **Player-level damage and protection** (protection from black/blue, damage prevention,
  "can't lose life") and last-known information for a departed damage source.
- **Activated abilities with combined costs** (tap + sacrifice; mana + sacrifice) that
  can be activated at instant speed and whose source leaving does not stop resolution.

---

## 1. Afiya Grove

- **Name / id:** Afiya Grove — `c495e1f3-0845-4556-83e6-de8b9d518d1d` (MIR, rare)
- **Cost / type:** `{1}{G}`; Enchantment; green
- **P/T:** none
- **Keywords:** none
- **Oracle text:**

  > This enchantment enters with three +1/+1 counters on it.
  > At the beginning of your upkeep, move a +1/+1 counter from this enchantment onto target creature.
  > When this enchantment has no +1/+1 counters on it, sacrifice it.

### Characteristics, zones and timing
- A noncreature enchantment. It is not a creature, so it cannot be a legal target for
  its own "target creature" upkeep ability unless another effect animates it or makes it
  a creature.
- It enters with three +1/+1 counters as a **replacement effect on entering the
  battlefield**, not a trigger. It does not use the stack, cannot be responded to, and
  applies no matter how it enters (cast, put, reanimated, copied? a copy enters with its
  own counters per the copy's Oracle text). If an effect says it enters with counters
  "instead", the two replacements compete and the affected permanent's controller
  chooses the order (and only one "enters with" replacement normally applies).
- The counters live on a noncreature permanent. The current single numeric `counters`
  field would technically display 3, but it cannot distinguish +1/+1 from loyalty or any
  other kind and it cannot be moved. A typed counter store is required.

### Ability 1 — enter with three +1/+1 counters (replacement)
- When Afiya Grove would enter the battlefield, it enters with exactly three +1/+1
  counters on it. This is not an ETB trigger; no player gets priority between entering
  and the counters being present.
- If another effect also modifies entering with counters, apply the replacement-effect
  ordering rules; the controller of the permanent chooses.
- If the permanent enters as a copy of something else, the copy's own Oracle text (not
  Afiya's) governs; if a copy of Afiya Grove enters, it gets three +1/+1 counters.
- The human UI must show them as +1/+1 counters, not loyalty, and must expose them to the
  move ability. The bot state must carry the counter type, not a naked number.

### Ability 2 — upkeep, move a +1/+1 counter (triggered, mandatory, targeted)
- Trigger condition: "At the beginning of your upkeep" — only its controller's upkeep,
  not each upkeep. It triggers once per upkeep of that player.
- It is mandatory; there is no "may". If it triggers and has at least one +1/+1 counter,
  the controller must choose a target creature. The target may be controlled by any
  player, including an opponent, and may be any creature on the battlefield (including a
  token, a face-down creature, or an animated permanent).
- Target legality uses normal targeting rules: shroud prevents targeting by anyone;
  hexproof prevents targeting by opponents of the ability's controller; protection
  applies. The ability is controlled by Afiya Grove's controller, so its controller's
  own hexproof creatures are legal targets, an opponent's hexproof creatures are not.
- On resolution:
  - If Afiya Grove no longer has a +1/+1 counter, the move instruction cannot be
    performed; the ability resolves and does nothing (it does not get countered).
  - If the target is illegal, the ability does not resolve at all (rule 608.2b); no
    counter moves and the counter stays on Afiya Grove.
  - Otherwise remove exactly one +1/+1 counter from Afiya Grove and put exactly one
    +1/+1 counter on the target. This is a counter move, not a destroy/create; it is a
    single event. It can be replaced by effects that modify counter placement.
  - The counter is +1/+1 even on a noncreature? The target must be a creature; +1/+1 on
    a creature is the normal case. If the target is a 0/0 creature that is only alive
    because of another effect, the counter is added while the spell/ability resolves and
    SBA are checked afterwards.
- If there are no creatures on the battlefield when the trigger would be put on the
  stack, the trigger has no legal target and is simply not put on the stack (or is
  removed); the counter stays. This is different from a trigger that resolves and does
  nothing.
- If the target leaves the battlefield in response, the ability fizzles and the counter
  remains, which delays the state trigger below.

### Ability 3 — state trigger when it has no +1/+1 counters
- "When this enchantment has no +1/+1 counters on it, sacrifice it." This is a
  **state-triggered ability** (rule 603.8), checked whenever a player would receive
  priority. It triggers when the condition becomes true, i.e. when the last +1/+1
  counter leaves it (normally via the upkeep move, but also via any counter-removal
  effect).
- It goes on the stack like any triggered ability and can be responded to. Its
  condition is **not** an intervening "if" that re-checks on resolution: if a counter is
  added in response (for example by a proliferate effect or another counter effect), the
  sacrifice still happens when the trigger resolves. This is a common misimplementation;
  the audit requires the trigger to be sacrificial once it has triggered.
- If Afiya Grove leaves the battlefield before the trigger resolves, the sacrifice does
  nothing (nothing to sacrifice).
- The sacrifice is a sacrifice, not a destroy: it cannot be regenerated or prevented by
  indestructible, it goes to the graveyard, it triggers dies/leaves-the-battlefield
  abilities, and a commander can be put into the command zone instead (which is a
  replacement on the zone change).
- Ordering: when the upkeep ability resolves and removes the last counter, the state
  trigger is checked at the next priority round and put on the stack. The player who
  controls Afiya Grove gets priority first (active player), so the opponent cannot
  "save" it by adding a counter unless they have an instant-speed effect and a reason.
  The engine must not sacrifice immediately inside the counter-removal mutation; it must
  schedule the trigger.
- The state trigger does not care how many counters it had before; it only checks zero.
- A fresh Afiya Grove with three counters never satisfies the condition, so it does not
  trigger on entry.

### Human seat requirements
- Display +1/+1 counters on a noncreature enchantment and include them in the counter
  panels and tooltips.
- On upkeep, prompt for a legal creature (own or opponent's) and perform the move
  atomically with logs.
- If no legal creature exists, resolve the trigger with a clear "no legal target" log
  and leave the counter.
- After every counter change, run the state-trigger check and surface the sacrifice
  trigger on the stack; do not auto-sacrifice without the stack.
- Provide an undo-safe snapshot around the move and the sacrifice.

### Bot seat requirements
- Must not skip the mandatory move. It should choose its own best creature (prefer a
  creature that attacks or blocks, or a creature that needs the toughness) or, only when
  strategically correct, an opponent's creature. It must not assume it can choose "no
  target".
- Must run the same typed-counter move and state-trigger machinery; no bot-only
  "sacrifice after three uses" shortcut.
- Must handle the case where the move has no legal target (e.g. its own board is empty
  and opponents have no creatures) and leave the counter.
- Must not treat the numeric counter as a +1/+1 bonus on the enchantment itself.

### Edge cases
- No creatures anywhere: upkeep trigger fizzles, counter stays, state trigger does not
  fire until a later counter removal.
- The target is removed in response: ability fizzles, counter stays, state trigger is
  delayed.
- The last counter is moved, then a counter is added in response to the state trigger:
  the sacrifice still happens.
- Afiya Grove is destroyed in response to the upkeep trigger: the trigger still resolves
  and can move a counter even though the source is gone? The source is no longer on the
  battlefield, so its last known information is used; the counter is on the permanent
  that left, so there is nothing to move. In practice the ability does nothing because
  the counter left with the card. Implement via last-known information and no
  counter source.
- Two Afiya Groves: each has its own upkeep trigger and its own state trigger; moving
  from one does not affect the other. Both triggers go on the stack and are ordered by
  the active player.
- Control change: "your upkeep" uses the current controller. Counters stay on the
  permanent across control changes. If the controller changes, the new controller
  controls the upkeep trigger and the state trigger.
- Animated Afiya Grove (it becomes a creature): it can target itself with the upkeep
  ability; the counter still moves onto itself (net zero counters changed? Removing one
  and adding one to itself results in the same count; it is legal).
- The state trigger and a "when a counter is removed" trigger both fire; ordering is by
  APNAP/controller choice.

### Shared primitives required
- Typed counter store and counter move (`moveCounter(source, '+1/+1', target, 1)`).
- Enter-with-counters replacement reading Oracle text (or a card implementation hook).
- Upkeep trigger with a target and a mandatory instruction.
- State-trigger registry checked after counter/zone/SBA changes.
- Sacrifice zone move and dies/leaves triggers.
- Counter-placement replacement hooks for future cards.
- Shared target selection for creatures controlled by either seat.

### Status
- `audited` only. Nothing on this card is implemented; existing counters are a single
  untyped number and cannot be moved.

---

## 2. Bounty Agent

- **Name / id:** Bounty Agent — `1542ad81-169e-4ac8-bd85-038494489594` (C20, rare)
- **Cost / type:** `{1}{W}`; Creature — Human Soldier; white
- **P/T:** 2/2
- **Keywords:** Vigilance
- **Oracle text:**

  > Vigilance
  > {T}, Sacrifice this creature: Destroy target legendary permanent that's an artifact, creature, or enchantment.

### Characteristics, zones and timing
- A white Human Soldier creature, 2/2, with Vigilance.
- Vigilance is a static ability: declaring it as an attacker does not cause it to tap.
  It still taps normally to pay a `{T}` cost. It still has summoning sickness for
  `{T}` costs unless it has Haste or has been under its controller's control
  continuously since that player's most recent turn began.
- The activated ability is not a mana ability; it uses the stack, can be responded to,
  and can be activated any time its controller has priority (including during combat,
  in response to spells, etc.).

### Ability 1 — Vigilance (static)
- Attacking does not tap it. The combat engine already has `doesAttackTapCard`
  consulting `cardHasKeyword(card, 'Vigilance')`; this must be the shared path for both
  seats. No other effect (it does not grant blocking anything).
- Vigilance does not let it attack while tapped or remove summoning sickness for the
  `{T}` cost of its activated ability.
- If it loses all abilities, it loses Vigilance and attacking taps it. Ability removal
  must be a real continuous-effect operation, not a text match.

### Ability 2 — `{T}, Sacrifice this creature: Destroy target legendary permanent that's an artifact, creature, or enchantment`
- **Cost:** tap this creature **and** sacrifice it. Both are costs paid on activation,
  before the ability is put on the stack.
  - It cannot be activated if Bounty Agent is already tapped.
  - It cannot be activated while Bounty Agent has summoning sickness unless it has
    Haste (it does not). Vigilance is irrelevant to this.
  - Sacrificing it is part of the cost: it leaves the battlefield immediately and cannot
    be the target of its own ability (it is no longer a permanent). The ability exists
    independently of its source; destroying or countering Bounty Agent after activation
    is too late (it is already gone) and does not stop resolution. The ability can be
    countered by a spell/ability that counters activated abilities.
  - Because the creature is sacrificed, an effect that says "if Bounty Agent would die,
    exile it instead" can replace the sacrifice's zone change if it applies to
    sacrifices; a token version would cease to exist. Either way it leaves the
    battlefield before the ability resolves.
  - The sacrifice is not a "dies" for indestructible/regeneration purposes; it triggers
    dies/leaves-the-battlefield triggers normally.
- **Target:** a single permanent on the battlefield satisfying the conjunction
  `legendary AND (artifact OR creature OR enchantment)`.
  - Legendary supertype is required. A legendary land, a legendary planeswalker, or a
    legendary battle is **not** a legal target by itself (it is not an artifact,
    creature, or enchantment).
  - A legendary artifact creature is legal; a legendary enchantment creature is legal;
    a legendary artifact that is not a creature is legal; a legendary enchantment that
    is not an artifact/creature is legal.
  - A nonlegendary artifact creature is not legal.
  - It may target a permanent controlled by any player, including the activator.
  - Normal targeting restrictions: hexproof (from an opponent's perspective), shroud,
    protection. The ability is controlled by the activator, so the activator's own
    hexproof permanent is a legal target, an opponent's is not.
  - The target is chosen on activation. Legality is checked again on resolution: if the
    permanent is no longer legendary, or no longer an artifact/creature/enchantment, the
    target is illegal and the ability does not resolve. A permanent that becomes
    legendary after being chosen is not retroactively made legal (it was illegal at
    announcement and could not have been chosen).
- **Resolution:** destroy the target.
  - Destroy, not exile and not sacrifice. Indestructible and regeneration shields apply.
  - A commander can be put into the command zone instead of the graveyard (replacement);
    if so it did not die.
  - Destroying is one event; dies/leaves triggers fire; tokens cease to exist after
    dying.
- **Timing and repeatability:** no tap/once-per-turn restriction beyond the cost; the
  creature sacrifices itself so it is normally a one-shot. If the ability is copied or
  the card is returned and reanimated, it can be activated again.

### Human seat requirements
- An "activate" affordance that is disabled with an explicit reason when the permanent
  is tapped or summoning-sick.
- Target selection filtered to `legendary AND (artifact OR creature OR enchantment)` on
  both boards, with the reason shown for illegal candidates.
- Pay tap + sacrifice atomically, put the ability on the stack (it is not a mana
  ability and can be responded to), then destroy on resolution.
- No target is required to be controlled by an opponent; show own permanents as legal.

### Bot seat requirements
- Evaluate the trade: a 2/2 for one key legendary permanent (commander, value engine,
  legendary artifact/enchantment). It must consider its own legal permanents only as
  targets in unusual cases (e.g. to trigger its own dies effects), not as a default.
- Must not attempt to activate when tapped or summoning-sick; must check the target
  pool for a legal legendary artifact/creature/enchantment.
- If the target is removed/ceases to qualify in response, the ability fizzles; the bot
  must not assume the destroy happened and must not retarget.
- Must route through the shared activated-ability and destroy resolvers; no special
  "kill one permanent" event.

### Edge cases
- Activation with only legendary lands available: illegal, no activation.
- Target is a legendary artifact creature with indestructible: destroyed? No,
  indestructible prevents; the ability resolves and does nothing.
- Target gains/loses hexproof or protection in response: if it becomes an illegal
  target, the ability fizzles.
- Bounty Agent is tapped by another effect before activation: cannot pay `{T}`.
- Bounty Agent is summoning-sick: cannot pay `{T}` even though it has Vigilance.
- Bounty Agent is sacrificed, then the ability is countered: it stays gone, no destroy.
- Two Bounty Agents: each independent; sacrificing one does not affect the other's
  ability.
- The target is a legendary permanent that is also a battle? A battle is not an
  artifact/creature/enchantment, so illegal.
- A permanent is both an artifact and an enchantment (e.g. legendary artifact
  enchantment): legal.
- Copy effects: if the target is a copy of a legendary permanent, it is legendary if the
  copy has the supertype; legality follows the current characteristics, not the printed
  card.

### Shared primitives required
- Activated-ability framework with multiple simultaneous costs (`{T}` + sacrifice).
- Cost payment with summoning-sickness gating for `{T}` (existing
  `canActivateTapAbility` must be wired to this path).
- Target filter DSL supporting a supertype conjunction with a type disjunction.
- Destroy resolver reused from the existing destroy path, including indestructible,
  regeneration, commander replacement, and dies triggers.
- Stack placement for non-mana activated abilities (human and bot), with response
  windows.

### Status
- `audited` only. No activated-ability cost machinery, no legendary/type filter, no
  shared destroy-from-ability path.

---

## 3. Stingcaster Mage

- **Name / id:** Stingcaster Mage — `2d8e8e5f-3bf5-490d-aa9c-9df2b26f1460` (FRA, mythic)
- **Cost / type:** `{1}{R}`; Creature — Human Wizard; red
- **P/T:** 2/1
- **Keywords:** Haste
- **Oracle text:**

  > Haste
  > When this creature enters, target instant or sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to its mana cost. (You may cast that card from your graveyard for its flashback cost. Then exile it.)

### Characteristics, zones and timing
- A red Human Wizard creature, 2/1, with Haste.
- Haste means it can attack and use `{T}` abilities immediately; the shared
  `hasSummoningSickness`/`canCreatureAttack` path already consults `cardHasKeyword`.
- The enters-the-battlefield ability is a **targeted triggered ability**. It triggers
  when the creature enters the battlefield, goes on the stack, and needs a legal target
  to be put on the stack at all. If no instant or sorcery card is in its controller's
  graveyard at that moment, the trigger is removed and nothing happens. If the only
  legal target is removed in response, the ability fizzles.
- The ability grants an ability to a **card in a graveyard**. This is a continuous effect
  on a non-permanent object. The engine must be able to attach a temporary keyword
  ability with a parameter (the flashback cost) to a specific card instance in the
  graveyard, and remove it when the duration ends or the card changes zones.

### Ability 1 — Haste (static)
- Attacking/activating does not care about summoning sickness. Both seats must use the
  same keyword check. If it loses all abilities, Haste is lost.

### Ability 2 — ETB: grant flashback to an instant/sorcery card in your graveyard
- **Trigger:** "When this creature enters" — a normal ETB trigger, not a replacement.
  It triggers once, on the battlefield entry. It is not optional.
- **Target:** one card in **your** graveyard whose front face is an instant or a
  sorcery. "Your graveyard" means the controller of Stingcaster Mage at the time the
  ability triggers. It cannot target an opponent's graveyard card. The target is a card,
  not a permanent; it has no controller, only an owner. Normal targeting restrictions
  that apply to cards in graveyards (e.g. hexproof/shroud do not apply in a graveyard;
  protection does not function there; effects that say "cards in graveyards can't be
  targeted" apply if present).
  - Split cards and modal double-faced cards: use the front-face characteristics while
    the card is in the graveyard, per the normal rules for those card types. A card
    whose front face is an instant/sorcery is a legal target even if its other face is
    not.
  - A card with no mana cost (e.g. a suspend-only card) still has a type line; whether
    it can be a legal target depends only on the instant/sorcery type. Its flashback
    cost would be "equal to its mana cost", which is nonexistent; this is an extreme
    edge case that must be handled per the official ruling rather than crashing.
- **Effect on resolution:** the target card gains the ability:
  - Name: flashback.
  - Cost: an alternative cost equal to that card's **mana cost** (the printed mana
    cost, not its mana value; `{X}` stays `{X}` and X is chosen when cast; hybrid and
    colored pips are preserved; additional costs are not part of the flashback cost
    unless the card itself has them, which is not the case for normal instants/sorceries
    — flashback replaces only the mana cost).
  - Duration: until end of turn. It expires in the cleanup step of the current turn.
  - If the target card leaves the graveyard before the ability resolves, the ability
    fizzles because its only target is illegal. No flashback is granted.
  - If the card leaves the graveyard after the grant, it becomes a new object in the new
    zone and loses the granted ability (the effect is tied to that object in that zone).
    If it later returns to the graveyard this turn, it is a new object without
    flashback.
  - If the card already has flashback, the grant adds another instance. Multiple
    instances of flashback are redundant in the sense that the card can be cast from
    the graveyard using any one of the applicable flashback costs; the caster chooses
    which instance's cost to use. The implementation must not sum or double the cost.
- **What flashback actually permits (the rules text inside the parentheses):**
  - The card's owner (not necessarily Stingcaster Mage's controller, if ownership
    differs — the card is in "your graveyard", so normally the same player) may cast it
    **from the graveyard** by paying its flashback cost instead of its mana cost.
  - It is a normal cast: it uses the stack, can be responded to, can be countered, and
    triggers "whenever you cast" abilities. It follows normal timing (sorcery-speed for
    a sorcery, instant timing for an instant) and normal targeting.
  - Because it is cast, not played from another zone by a special action, it needs
    priority and a legal target; its controller chooses targets on cast.
  - `{X}` in the flashback cost: X is chosen on cast and paid; the spell's mana value is
    based on the printed mana cost with the chosen X, not on what was paid (the
    alternative cost is still the card's mana cost).
  - If the spell resolves, its owner exiles it **instead of putting it anywhere else any
    time it would leave the stack** (the flashback replacement). If it is countered, it
    is exiled. If an effect would return it to hand from the stack, the flashback
    replacement exiles it instead. The card is exiled face up.
  - If the spell is a permanent card? It is an instant/sorcery, so this does not apply.
    The "then exile it" is the reminder for the leaving-the-stack replacement.
  - If the flashback cost is not paid (e.g. cast for free by another effect), that is a
    different alternative cost; the granted flashback is not used. The card's own
    flashback replacement applies only if the flashback cost was paid (see the exact
    comprehensive rule text). The implementation must track which alternative cost was
    used, not merely "cast from graveyard".
  - The permission is not a "you may play" static permission; it is a granted keyword
    ability on the card. It ends at end of turn even if the card stays in the graveyard.
  - If the card is cast and the spell is copied, the copy is not a card, is not cast,
    and ceases to exist; the flashback exile replacement applies to the card, not the
    copy.
  - If the card is cast from the graveyard and then the game ends? Not relevant.
- **Multiple Stingcaster Mages:** each ETB trigger can target the same or a different
  card; multiple grants are redundant per above. If the same card is targeted by two
  triggers, it gets two flashback instances; the player chooses one cost per cast.

### Human seat requirements
- When Stingcaster Mage enters, open a target picker over the owner's graveyard,
  filtered to instant/sorcery cards; if none, log that the trigger has no legal target.
- Show the granted flashback on the graveyard card until end of turn, with the computed
  cost (the mana cost string) and a legal-cast indicator (timing, mana, targets).
- Allow casting it from the graveyard as a normal spell: pay the flashback cost, choose
  targets, put it on the stack, and on leaving the stack exile it instead of the
  graveyard.
- Expire the grant in cleanup, and drop it if the card changes zones.
- If the granted card already has flashback, present the available flashback costs and
  let the player choose one.
- Handle counters: if the spell is countered, exile it, not the graveyard.

### Bot seat requirements
- Decide whether to grant flashback at all (the trigger is mandatory but the target
  choice is a real decision) and which card to target: prefer a card it can actually
  cast this turn with available mana; otherwise the highest-impact spell for a later
  opportunity this turn.
- Must track the expiry ("until end of turn") and the exact cost; must not invent a
  cost of 0 or its mana value.
- Must cast it at a legal time (sorcery only in its main phase with an empty stack for
  the sorcery case; instant any time it has priority) and with legal targets.
- Must exile it on leaving the stack whether it resolves or is countered.
- Must not grant flashback to a card it cannot ever cast and then value it as card
  advantage; and must not use the bot-only custom-event path.
- Because the bot engine has no general stack, this card cannot be bot-supported until
  the shared stack/cast-from-graveyard resolver exists.

### Edge cases
- Graveyard empty or contains only permanents: ETB trigger has no legal target and does
  nothing.
- Target card is exiled in response (e.g. graveyard hate): ability fizzles.
- Target card's owner is not the Stingcaster controller? It is in "your graveyard", so
  the controller owns the cards there in normal play; ownership and control of a
  graveyard coincide. A card owned by another player cannot be in your graveyard except
  by specific effects; if it is, "your graveyard" still refers to the zone, and the
  card's owner is the one who may cast it. Handle owner vs. controller explicitly.
- The granted card is a sorcery and it is currently the opponent's turn: it cannot be
  cast until its owner's main phase; the grant may expire first.
- The granted card has an additional cost (e.g. "as an additional cost to cast, ..."):
  flashback pays only the mana cost; the additional cost must still be paid. (Not a
  property of the cards in this slice, but the cost model must support it.)
- `{X}` spell: X is chosen and paid; the spell's mana value uses the printed cost.
- Flashback cost contains Phyrexian mana or hybrid: parse and pay normally.
- The card is cast from the graveyard, then an effect tries to return it to hand from
  the stack: the flashback replacement exiles it instead.
- The card is cast from the graveyard, countered: exile.
- The card is cast from the graveyard and resolves: exile.
- The card is not cast: stays in the graveyard, loses flashback at end of turn.
- Two grants with different costs (one from this card, one printed): choose one.

### Shared primitives required
- Graveyard-card target selection and legality (front-face type).
- Temporary keyword grant to a card in a graveyard, with a parameter (cost) and an
  end-of-turn expiry.
- Alternative-cost casting from a graveyard ("flashback cost = mana cost"), with normal
  timing, targets and stack use.
- Cast provenance and the flashback leaving-the-stack exile replacement.
- Cost model supporting printed mana cost, `{X}`, hybrid/Phyrexian, and additional
  costs.
- Shared stack/cast engine usable by both seats (the bot currently has none).
- Zone-change cleanup for granted abilities.

### Status
- `audited` only. Nothing implemented: no graveyard targeting, no keyword grants, no
  cast-from-graveyard, no flashback replacement.

---

## 4. Staggershock

- **Name / id:** Staggershock — `56976d52-053d-49e9-94c0-f21dc13029ac` (2X2, uncommon)
- **Cost / type:** `{2}{R}`; Instant; red
- **P/T:** none
- **Keywords:** Rebound
- **Oracle text:**

  > Staggershock deals 2 damage to any target.
  > Rebound (If you cast this spell from your hand, exile it as it resolves. At the beginning of your next upkeep, you may cast this card from exile without paying its mana cost.)

### Characteristics, zones and timing
- A red instant, mana value 3. It can be cast any time its controller has priority.
- "Any target" means one target chosen from: any player, any planeswalker, any creature,
  any battle, or any other legal permanent/object that can be dealt damage (in current
  rules: creatures, players, planeswalkers, battles). It cannot target a card in a
  graveyard (not a permanent) or a non-permanent spell (damage can target a spell?
  "any target" in current Oracle means any target that can be dealt damage; a spell on
  the stack is not a legal target for damage). It cannot target a land? Lands are
  permanents and can be dealt damage (damage to a land is allowed, though it usually
  has no effect). The target is chosen on cast.
- Damage is dealt on resolution. If the target is illegal at resolution, the spell does
  not resolve and none of its effects happen; in particular, rebound's "exile it as it
  resolves" does not apply because it did not resolve. It is put into its owner's
  graveyard.
- Rebound has two parts: a **replacement effect** on the spell's resolution/zone change
  and a **delayed triggered ability** created at resolution.

### Ability 1 — deal 2 damage to any target
- Resolve 2 damage from Staggershock to the chosen target.
  - Player: damage causes that player to lose 2 life. Effects that prevent damage,
    replace damage, or say "can't lose life" apply. Damage to a player at 2 or less life
    is lethal as a state-based action.
  - Planeswalker: remove 2 loyalty counters. If loyalty reaches 0, it is put into the
    graveyard as an SBA. A planeswalker with damage prevention? Planeswalkers take
    damage and lose loyalty; replacement/prevention apply.
  - Creature: mark 2 damage; SBA destroy if toughness ≤ damage marked (or 0). Deathtouch
    is irrelevant because the source is not a creature. Damage prevention/replacement
    apply. Indestructible prevents destruction but not the marked damage.
  - Battle: remove 2 defense counters; SBA if 0.
  - Land/artifact/enchantment: damage is marked but has no rules effect unless the
    permanent is also a creature.
  - Multiple damage events? This is one event from one source; "whenever a creature is
    dealt damage" triggers once for that creature. If the target has damage
    redirection/prevention shields (e.g. Carom), apply them with the normal ordering
    rules (the affected player/controller chooses the order).
- The damage source is Staggershock (a red instant) for effects that care about the
  source's color/type, protection, etc.
- If the target is a player with protection from red, the damage is prevented. If a
  creature has protection from red, the damage is prevented and it is not dealt.
- The target can be the caster or the caster's own permanent; "any target" is not
  restricted to opponents.

### Ability 2 — Rebound (static + replacement + delayed trigger)
- **Cast-from-hand condition:** Rebound applies only if Staggershock was **cast from its
  owner's hand** (the "from your hand" in the reminder; the actual rule is "if you cast
  it from your hand"). Cast provenance must be attached to the spell object at cast
  time. If it was cast from any other zone (graveyard via flashback, exile via another
  effect, library via a "cast from library" effect, command zone), rebound does nothing.
  A copy of the spell was not cast; rebound does nothing for the copy.
- **Replacement on resolution:** If cast from hand and the spell resolves, exile it as
  it resolves instead of putting it into its owner's graveyard. This is a replacement
  effect on the stack→graveyard zone change. If the spell is countered, it is put into
  the graveyard normally (rebound does not apply to a countered spell because it did
  not resolve; the replacement is tied to resolution). If the spell fails to resolve
  because all its targets are illegal, it goes to the graveyard; no rebound.
  - If another effect would move it from the stack to exile anyway, the replacements
    compete; the affected object's controller/owner chooses. The result is exile either
    way.
  - The card is exiled face up.
- **Delayed triggered ability:** When the spell resolves and is exiled this way, its
  controller creates a delayed trigger: "At the beginning of your next upkeep, you may
  cast this card from exile without paying its mana cost."
  - "Your next upkeep" belongs to the player who controlled the spell as it resolved
    (normally the caster). The delayed trigger is tied to that player. If that player
    leaves the game before that upkeep, the trigger never happens and the card stays in
    exile.
  - "Next upkeep" means the next upkeep step of that player after the current turn, not
    the same turn. If Staggershock is cast during that player's own upkeep (possible
    with an instant), the next upkeep is the following turn's upkeep, not the current
    one (the current upkeep is already in progress). Edge case to define precisely; use
    the standard "next" semantics: the next upkeep step that begins after the delayed
    ability is created.
  - The trigger is optional ("you may"). Declining leaves the card in exile
    permanently; no further trigger is created.
  - If the delayed trigger is somehow countered/removed, the card stays in exile.
  - If the card leaves exile before the trigger resolves (e.g. an effect moves it to
    hand), the trigger does nothing; a card that changed zones is a new object and can't
    be cast from exile. If it returns to exile this turn, it is a new object; the
    delayed trigger still refers to the original object and does nothing.
  - The delayed trigger resolves during the upkeep, after the untap step, with the
    normal priority sequence. The player may cast the card at that moment if it is legal
    to cast (instant timing is satisfied in the upkeep; a sorcery could not be cast
    then, but this card is an instant).
- **Casting from exile for free:** If the player accepts:
  - It is a normal cast (uses the stack, can be responded to, can be countered, triggers
    cast triggers, requires a legal target chosen anew).
  - No mana cost is paid. This is an alternative cost of `{0}` for the mana cost, not an
    additional-cost waiver; additional costs (if any) still apply. Cost increases that
    apply to "spells you cast" can still apply unless the effect says otherwise. The
    spell's mana value is its printed mana value (3), not 0.
  - Because it is cast from exile, not from hand, rebound's first clause does not exile
    it again. When it resolves, it goes to its owner's graveyard. If it is countered, it
    goes to the graveyard. If it fails to resolve, it goes to the graveyard.
  - If the player declines or the cast is illegal (no legal target, etc.), the card
    stays in exile. The delayed trigger is consumed; there is no second chance.
  - A second rebound? It was not cast from hand, so no.
- **Multiple Staggershocks / multiple rebound cards:** each creates its own delayed
  trigger at the same upkeep; they go on the stack in APNAP order and, for one player,
  that player chooses the order. Each is independent.

### Human seat requirements
- Target selection that supports any target type: creature, player, planeswalker,
  battle, and (for completeness) any damageable permanent. The current target banner
  only supports permanents; player/planeswalker targeting must be added.
- Resolve 2 damage with prevention/replacement, SBA, and correct life/loyalty/defense
  updates.
- After a from-hand resolution, move the card to exile with a persistent "rebound"
  marker and schedule a visible delayed trigger for the controller's next upkeep.
- At that upkeep, offer an optional "cast from exile without paying its mana cost"
  prompt with a legal-target check; if cast, re-target and resolve; if declined, leave
  it exiled.
- If the spell is countered or fizzles, do not exile it and do not schedule rebound.
- Show the difference in logs: "exiled with rebound" vs. "put into graveyard".

### Bot seat requirements
- Choose the best "any target": lethal damage to a creature, a planeswalker at low
  loyalty, a battle, or face damage to finish a player. It must evaluate the second
  rebound cast as well and hold the card for the next upkeep when that is better (but
  the choice is only whether to cast it; decline is legal).
- Track the cast-from-hand provenance so it does not fire rebound on a flashback cast,
  a copy, or a cast from exile.
- Schedule and remember the delayed trigger; at its next upkeep, either cast it for free
  with a legal target or decline. It must not pay mana.
- It must not re-exile the rebound cast (it goes to the graveyard).
- It must not create a bot-only "deal 2 twice" approximation.

### Edge cases
- Cast from hand, target becomes illegal in response: spell doesn't resolve, goes to
  graveyard, no exile, no rebound.
- Cast from hand, spell is countered: graveyard, no rebound.
- Cast from hand, resolves: exile, delayed trigger. If the player declines at upkeep,
  the card is stranded in exile.
- Cast from exile for free and it is countered: graveyard, no second rebound.
- Cast from exile for free and it resolves: graveyard.
- The delayed trigger resolves but the card left exile: nothing.
- The player who created the delayed trigger loses the game before the upkeep: the card
  stays exiled.
- Cast during your own upkeep: "next upkeep" is the following turn's upkeep.
- Copy of Staggershock: the copy is not cast, does not rebound, ceases to exist after
  resolution.
- Cast from graveyard via flashback (e.g. granted by Stingcaster Mage) or from exile by
  another effect: not from hand, no rebound.
- Damage to a player with protection from red: prevented; the spell still resolves and
  still rebounds (the damage was replaced/prevented, not the spell).
- Damage to a creature with a damage-prevention shield: prevented; the spell still
  rebounds.
- Damage to a planeswalker with 1 loyalty: it dies; the spell still rebounds.
- `{X}`? No X in the cost. Cost modifiers could change what is paid, but rebound is
  about casting from hand, not the amount paid.

### Shared primitives required
- "Any target" targeting (players, planeswalkers, battles, creatures, permanents).
- Damage event model with prevention/replacement, source characteristics, SBA.
- Cast provenance (`fromHand`).
- Resolution-to-exile replacement on the stack→graveyard move.
- Delayed triggered ability scheduler keyed to a player and an upkeep step, surviving
  the source's departure.
- Optional free cast from exile (alternative cost, no mana paid) with normal stack,
  targeting and counter behavior.
- Stack engine shared by both seats.

### Status
- `audited` only. `getTargetingSpec` can tag the damage, but there is no player target,
  no rebound, no delayed trigger, and no cast-from-exile.

---

## 5. Bursting Beebles

- **Name / id:** Bursting Beebles — `1d7262a7-f48c-411b-8a0e-c5bd8f646145` (UNH, common)
- **Cost / type:** `{2}{U}`; Creature — Beeble; blue
- **P/T:** 2/2
- **Keywords:** none
- **Oracle text:**

  > This creature can't be blocked as long as defending player controls two or more nonland permanents that share an artist.

### Characteristics, zones and timing
- A blue 2/2 creature with a single static evasion ability. It has no triggered or
  activated abilities.
- The ability is a **blocking restriction**, evaluated as blockers are declared (and
  whenever the game checks whether a block is legal). It is not a "can't be blocked
  by" keyword; it is a conditional static ability that can turn on and off as the
  defending player's board changes.
- "Defending player" is the player (or the controller of the planeswalker/battle) being
  attacked by this creature. In a multiplayer game with multiple defending players,
  evaluate the condition separately for each defending player. If Bursting Beebles is
  attacking a planeswalker, the defending player is that planeswalker's controller.
- The ability has no duration; it applies as long as the game state satisfies it. It
  works from the moment blockers would be declared. It does not need to be "turned on"
  by a trigger, and it does not use the stack.

### Ability 1 — conditional "can't be blocked" (static restriction)
- Condition: the defending player controls **two or more nonland permanents that share
  an artist**.
  - "Controls": the permanents must be on the battlefield under that player's control
    at the time block legality is checked.
  - "Nonland permanents": any permanent whose current type line includes `Land` is
    excluded. This includes basic lands, nonbasic lands, artifact lands (a card that is
    an artifact and a land is still a land and is excluded), creature lands that are
    currently lands (manlands that are not animated are lands; when animated they are
    creatures and not lands, so they may count), and land tokens. A permanent that is
    both a land and another type is excluded as long as it is a land.
  - "Share an artist": there must exist at least two of those nonland permanents whose
    artist value is the same. The two permanents do not need to share a card type,
    color, name, or anything else. They can be artifacts, creatures, enchantments,
    planeswalkers, battles, or any other nonland permanent type.
  - Only the existence of one pair is needed. Three permanents with artists A, A, B
    satisfy it; two with A and B do not. Lands with the same artist do not count at all.
- "Can't be blocked": while the condition is true, no creature can be declared as a
  blocker for Bursting Beebles. The block is illegal, not merely discouraged. If the
  condition is false at the moment blockers are declared, it can be blocked normally,
  even if the condition becomes true later in the turn or during combat.
  - If the condition is true, effects that say "must be blocked if able" cannot force a
    block; "can't be blocked" wins.
  - If the creature is also affected by "can't be blocked" from another source, the
    restriction is redundant.
  - If it gains/loses abilities, the static ability turns off/on accordingly. If it
    loses all abilities, it can be blocked.
- **Artist data model:** artist is a printing characteristic stored on the card row and
  carried on `Card` (`artist: string`). The engine needs the artist on every battlefield
  permanent, including:
  - cards cast from the catalog (real artist);
  - tokens: `buildTokenCard` currently sets `artist: 'ManaForge'` for tokens, which
    would make tokens share an artist with each other and potentially satisfy the
    condition incorrectly. Tokens have no printed artist; they must be given a
    non-matching sentinel (e.g. no artist / unique value), not a shared string, unless a
    copy effect gives them the copied card's artist.
  - bot cards: `botEngine.botCard` sets `artist: ''`. Two bot cards with `''` would
    "share an artist" and make Bursting Beebles unblockable against bots for the wrong
    reason. Empty artist must never count as sharing; either populate real artists for
    bot cards or use an explicit "no artist" marker excluded from the grouping.
  - copies: define the policy explicitly from the official Unhinged rulings (artist is
    not a normal copiable characteristic; a token copy of a card should use the source
    card's artist if the official ruling says so). Do not infer; encode the ruling once
    and share it.
  - The comparison should be exact after trimming; do not case-fold unless the official
    ruling says so. Two cards printed with the same artist name must match; different
    printings by different artists must not.
- The condition is evaluated only for the defending player, not for Bursting Beebles'
  controller. The controller's own nonland permanents are irrelevant.

### Human seat requirements
- When attacking with Bursting Beebles, compute the defending player's nonland permanent
  artist groups at the moment blockers are declared. If a pair exists, block declaration
  must be disallowed with a reason ("Bursting Beebles can't be blocked: defending
  player controls two nonland permanents by the same artist").
- If the human is the defending player (future blocking UI), the same predicate must
  disable blocking.
- Show the artist grouping or at least the reason in the combat log; do not fake it with
  a hard-coded "unblockable" flag.
- Re-evaluate dynamically: adding/removing a nonland permanent before blockers are
  declared changes legality.

### Bot seat requirements
- `defendAgainst` must consult the shared block-legality predicate before assigning a
  blocker. If the condition holds, it must assign no blocker to Bursting Beebles and
  take the damage.
- The bot's attack decision should treat Bursting Beebles as evasive when the target
  player's board has a matching artist pair, and as blockable otherwise.
- Bot cards must carry real artist data (or a non-matching sentinel) so the predicate
  does not produce false positives.
- The bot must use the same predicate as the human seat; no separate "silver-bordered
  card = unblockable" shortcut.

### Edge cases
- Defending player has exactly two nonland permanents with the same artist: unblockable.
- Two nonland permanents with different artists: blockable.
- Two lands with the same artist and no nonland pair: blockable.
- Two nonland permanents with empty artist (`''`) in bot data: must be treated as not
  sharing; otherwise every bot deck becomes unblockable against this card.
- One nonland permanent and one land with the same artist: blockable.
- Three nonland permanents by A, A, B: unblockable.
- A nonland permanent changes type to a land before blockers: it no longer counts.
- A land becomes a creature but is still a land (e.g. an unanimated manland): still a
  land, excluded. If it ceases to be a land when animated, it counts.
- The defending player's artist pair leaves the battlefield after blockers are declared:
  the block is already legal; the restriction does not retroactively unblock.
- Bursting Beebles loses all abilities before blockers: blockable.
- The defending player is at 0 life? Not a legal defending player; game over.
- Multiplayer: evaluate per defending player; attacking a planeswalker uses its
  controller.
- Two Bursting Beebles attacking different players: each evaluated separately.

### Shared primitives required
- Artist metadata on every permanent, with explicit token/copy policy and an
  "unknown artist" sentinel that never groups.
- Nonland-permanent filter based on the current type line (layer-aware).
- Group-by-artist existence query for a player's nonland permanents.
- Block-legality hook consulted at blocker declaration by both seats.
- Dynamic evasion recalculation and a combat log reason.
- Shared combat resolver (the bot's `defendAgainst` is currently one-blocker-per-attacker
  and does not consult restrictions).

### Status
- `audited` only. No artist grouping, no block-legality hook, and artist data is absent
  for bot cards and synthetic for tokens.

---

## 6. Snow Day

- **Name / id:** Snow Day — `2358a511-7d55-4a63-93ea-a895fe45c3f7` (CLU, uncommon)
- **Cost / type:** `{4}{U}{U}`; Instant; blue
- **P/T:** none
- **Keywords:** none
- **Oracle text:**

  > Tap up to two target creatures. Those creatures don't untap during their controller's next untap step.
  > Draw two cards, then discard a card.

### Characteristics, zones and timing
- A blue instant, mana value 6. It can be cast any time its controller has priority.
- It has two effects that resolve in order: a multi-target tap plus a one-shot untap
  restriction, then a draw-then-discard. There is no "may" and no additional cost.
- The spell has **two optional targets** ("up to two"). It can be cast with zero, one or
  two targets. The targets are chosen on cast and must be distinct creatures (you cannot
  choose the same creature twice for "up to two target creatures"). Each target may be
  controlled by any player, including the caster.
- Resolution is all-or-nothing for the whole spell: if **any** chosen target is illegal
  at resolution, the spell does not resolve at all. That means no tapping, no no-untap
  effect, no draw and no discard. This is the standard multi-target fizzle rule (rule
  608.2b) and is a common bug; it must be implemented once and shared.

### Ability 1 — tap up to two target creatures
- Choose 0, 1 or 2 target creatures on cast. They must be distinct.
- On resolution (if all targets are still legal):
  - Tap each target that is untapped. Tapping an already-tapped creature is legal and
    does nothing. Tapping a creature that "can't become tapped" (e.g. an effect says it
    can't be tapped) does nothing for that creature; the spell still resolves.
  - Tapping is not a cost and does not target beyond the spell's targets.
  - Tapping a creature does not remove it from combat if it is already attacking
    (tapping an attacking creature after attackers are declared does not remove it from
    combat; it stays attacking). Tapping a blocking creature after blockers are declared
    does not remove it from blocking. The engine must not use "tapped" as a proxy for
    "not in combat".
- Target legality: creatures only (not planeswalkers, not players, not battles). Normal
  targeting rules: hexproof (opponents' hexproof illegal; own hexproof legal), shroud,
  protection from blue (illegal), ward? Ward is a triggered ability that taxes
  targeting, not a legality restriction; it must be handled if the catalog supports it.
- "Up to two" means the human can choose fewer even if more are available; the bot must
  consider 0/1/2.

### Ability 2 — those creatures don't untap during their controller's next untap step
- This is a continuous effect created on resolution, applying to each targeted creature
  that is still a legal target. It is not a triggered ability.
- Duration semantics:
  - It prevents the creature from untapping during the next untap step of its
    controller. "Its controller" is evaluated when that untap step occurs; if the
    creature changes controllers before then, the new controller's next untap step is
    the one during which it doesn't untap.
  - The effect expires after that untap step (whether or not the creature untapped for
    another reason). It does not skip multiple untap steps.
  - If the creature leaves the battlefield and returns, it is a new object and the
    effect no longer applies.
  - If the creature is already untapped at the start of that untap step, the effect
    simply stops it from untapping (it is already untapped; no change).
  - If the untap step is skipped entirely (e.g. "skip your next untap step"), the effect
    still expires at the end of that skipped step? The standard behavior is that the
    "next untap step" is the step that is skipped; the effect is tied to that step and
    does not carry to a later one. Define this explicitly and test it.
  - Multiple instances of the same effect on one creature are redundant: it only skips
    one untap step. They do not stack to skip two.
  - The effect does not prevent untapping by other effects (e.g. "untap target
    creature" during the untap step? Players don't get priority during the untap step;
    but an untap effect during another step still works). It only changes what happens
    in the untap step.
  - If the creature is also affected by a static "doesn't untap" effect (e.g. Choke for
    Islands), the restrictions are redundant for that step.
- The duration model must be object-tracking and per-controller, not a global "skip next
  untap" flag.

### Ability 3 — draw two cards, then discard a card
- After the tap effect is applied, draw two cards, then discard one card.
- Draw two: if the library has fewer than two cards, draw all remaining cards. Drawing
  from an empty library causes the player to lose the game as a state-based action when
  they would draw with an empty library; the implementation must handle this, not crash
  or silently do nothing. If the first draw empties the library, the second draw loses
  the game.
- Discard a card: the player chooses one card from their hand and puts it into their
  graveyard. This is mandatory if the hand is non-empty; if the hand is empty after the
  draws (possible only if the library was empty and the hand was empty), nothing
  happens. The player may discard one of the two cards just drawn.
- The discard is not a cost; it happens after the draw. Discard triggers fire, and the
  card goes to the graveyard (not exile).
- If the spell fizzles because a target became illegal, none of this happens: no draw,
  no discard. This ordering is important.
- If the spell is countered, none of this happens.
- The draw and discard are not targeted and cannot be responded to separately within the
  same resolution (players get priority only after the whole spell resolves).

### Human seat requirements
- Multi-target selection UI: choose 0, 1 or 2 distinct creatures across both boards,
  with a "confirm with N targets" flow and a clear indication that choosing a target
  that later becomes illegal will fizzle the whole spell.
- Tap the chosen creatures, attach a visible "doesn't untap next untap step" marker,
  and keep it through the next untap step for the correct controller.
- Draw two, then open a discard chooser (must discard if hand non-empty); handle an
  empty library loss.
- Implement the all-or-nothing fizzle: if a target is removed in response, resolve the
  spell as doing nothing and log it.

### Bot seat requirements
- Decide how many targets (0/1/2) and which: tapping attackers before combat, tapping
  blockers, or tapping a key creature; it must value the no-untap rider and the
  card-draw. It may cast with zero targets when only the draw matters, but then it
  cannot get the untap rider.
- After drawing, choose the worst card to discard with a real policy (excess lands,
  redundant expensive cards), including possibly one of the drawn cards.
- Must use the shared multi-target fizzle and duration model; no bot-only "tap one
  creature and draw".
- Must not skip the mandatory discard when its hand is non-empty.

### Edge cases
- Cast with zero targets: legal; draw two, discard one.
- Cast with two targets, one dies in response: the whole spell fizzles (no draw, no
  discard, no tap on the surviving target).
- One target already tapped: legal; still gets the no-untap rider (it is already
  untapped? No, it is tapped; the rider matters if something untaps it or next turn).
- Target has shroud/hexproof (opponent's)/protection from blue: illegal.
- Target is a creature with "can't become tapped": tap does nothing; the no-untap rider
  still applies (though the creature is untapped).
- The targeted creature changes controllers before the untap step: the new controller's
  next untap step is skipped for it.
- The targeted creature leaves and returns before the untap step: new object, rider
  gone.
- Two Snow Days target the same creature: two redundant riders, only one untap step
  skipped.
- The creature is untapped by another effect during the turn: it untaps; the rider only
  governs the untap step.
- The untap step is skipped by another effect: the rider should expire with that step;
  verify the exact rules with the official ruling and test.
- The spell is cast during the caster's own upkeep/main phase; the next untap step is
  the caster's next turn (for a creature they control), not the current turn.
- Empty library on the draw: loss. If the first draw empties it, the second draw loses.
- Hand empty after draw: discard does nothing (but drawing with an empty library is the
  more likely loss).
- The discarded card is a card with a "when discarded" trigger: it fires.
- The spell's targets include a planeswalker? Not a creature; illegal.
- The spell's targets include a token creature: legal; token tap/rider works, and if it
  ceases to exist the rider is gone.

### Shared primitives required
- Multi-target spell targeting with "up to N", distinctness and 0..N targets.
- All-or-nothing resolution when any target is illegal.
- Tap effect (layer-aware, not a combat proxy).
- "Doesn't untap during controller's next untap step" duration/restriction tracked per
  object and per controller, integrated with the untap-step engine.
- Draw and mandatory discard effect with empty-library loss handling.
- Shared stack resolution order for multiple effects in one spell.

### Status
- `audited` only. `parseCardEffects` would tag only the draw (and only as "draw 2");
  there is no multi-target, tap, no-untap rider, or discard.

---

## 7. Carom

- **Name / id:** Carom — `a65cd601-af87-4543-8e82-16156a74012d` (RVR, common)
- **Cost / type:** `{1}{W}`; Instant; white
- **P/T:** none
- **Keywords:** none
- **Oracle text:**

  > The next 1 damage that would be dealt to target creature this turn is dealt to another target creature instead.
  > Draw a card.

### Characteristics, zones and timing
- A white instant, mana value 2. It can be cast any time its controller has priority.
- It has two targets and creates a **one-shot damage-replacement shield**, then draws a
  card. It does not deal damage itself.
- Both targets are creatures, and the second must be "another target creature" — a
  different object from the first target. They may be controlled by any players
  (including different players), and they may be the same controller. The same creature
  cannot be both targets.
- If either target is illegal at resolution, the spell does not resolve at all: no
  shield and no draw. Standard multi-target fizzle.
- Target legality: creatures only; normal hexproof/shroud/protection rules from the
  caster's perspective. The shield can later redirect damage from a source that has
  protection from the recipient? The recipient legality is only about the spell's
  targeting; the later damage event has its own prevention/redirection rules.

### Ability 1 — create the "next 1 damage" redirection shield
- On resolution, create a replacement effect with these parameters:
  - Protected creature: target A.
  - Recipient: target B (a different creature).
  - Amount: the next 1 damage that would be dealt to A.
  - Duration: until end of turn (this turn). It expires in cleanup even if unused.
  - Single use: once it replaces 1 damage, it is used up and no longer applies.
- Semantics of the replacement:
  - When a damage event would deal N ≥ 1 damage to A, apply the shield to 1 of that
    damage: 1 damage is dealt to B instead, and the remaining N−1 damage is dealt to A.
    The event is a single modified event; the damage to B is dealt by the same source
    (color, type, deathtouch, lifelink, infect, etc. follow the source).
  - If N = 1, A takes 0 and B takes 1.
  - If N = 0 (no damage), the shield does not apply and is not used.
  - The shield applies to the next damage event to A. If A would be dealt damage by
    multiple sources simultaneously (e.g. combat damage from several creatures), the
    damage is dealt simultaneously, but each source's damage is a separate event for
    replacement purposes. The affected player (A's controller) chooses the order in
    which replacement effects apply; the shield applies to the first 1 damage from one
    of those events. Implement a deterministic, rules-correct ordering with player
    choice, not an arbitrary order.
  - If the damage is prevented entirely before the shield (e.g. by a prevention shield),
    the shield does not apply and is not used (there is no damage to redirect). The
    order of prevention vs. redirection is chosen by the affected player/controller
    among applicable replacement/prevention effects.
  - If damage to A is unpreventable, redirection is still a replacement and applies
    unless the effect says damage can't be redirected.
  - Deathtouch: if the redirected 1 damage is dealt by a source with deathtouch, it is
    lethal to B (any amount of damage from a deathtouch source is lethal). A takes the
    remaining damage; deathtouch applies to its damage as well.
  - Lifelink: the source's controller gains life for all damage dealt (both to A and
    B), because the source's lifelink applies to damage it deals.
  - Infect: the redirected damage to B is in the form of -1/-1 counters / poison, per the
    source.
  - Trample: irrelevant to this redirection; trample assignment is made before damage,
    and the shield modifies what is dealt to A. If A is a blocking creature? Carom can
    protect any creature, including a blocker. Trample damage to A beyond lethal could
    be redirected in part; the shield applies to 1 damage of the event.
  - If B leaves the battlefield before the damage is dealt, the shield cannot redirect
    to it. The replacement effect does not apply; the damage is dealt to A normally. The
    shield has not redirected anything; define whether it remains for a later event this
    turn. Rules-correct behavior must be taken from the official ruling; the safe
    implementation is to keep the shield until end of turn but it can never apply while
    B is gone (B's zone is tracked by object identity; if B returns it is a new object
    and the shield does not refer to it). If B is gone and a later damage event occurs,
    the shield still cannot apply. Ensure no crash.
  - If A leaves the battlefield before the damage, the shield no longer applies (A is
    gone; there is no "next damage to A").
  - If A and B are the same object at resolution (illegal targeting prevented this at
    cast; if an effect somehow retargets? no), the shield would have no valid
    application; target legality already forbids it.
  - If the damage event would be dealt to A but A has protection from the source, the
    damage is prevented; if the prevention applies before the redirection (player
    choice), the shield is not used. If redirection applies first, 1 damage goes to B
    (if B has protection from the source, that 1 is prevented) and the rest to A (then
    prevented by A's protection). Ordering matters and must be player-chosen.
  - If A is a player? Not a creature; illegal target.
  - If A is a planeswalker? Not a creature; illegal target.
  - If A is an animated permanent that is currently a creature: legal; the shield tracks
    it. If it stops being a creature later, the shield still applies to damage dealt to
    that permanent? The effect says "damage that would be dealt to target creature" —
    the shield applies to the permanent that was targeted; if it later isn't a creature,
    damage to it is still damage to that object, and the shield's wording refers to the
    creature as it was targeted. Edge case: define by object identity, not by re-checking
    the creature type on resolution of the damage.
  - If A is a token that ceases to exist: shield gone.
  - If the damage is dealt to A by a source that is also B? B is a creature, not a
    source unless it deals damage; self-damage effects exist ("deals damage to itself").
    If A and B are distinct, a source can be B; then B deals damage to A, 1 is redirected
    to B itself, i.e. B deals 1 to itself. The shield still applies.
- Multiple Carom shields on A: each shield redirects 1 damage of the next applicable
  events; the controller chooses the order of application, and they can redirect to
  different recipients. Once each is used, it is gone.
- A shield on A plus a "prevent all damage" effect: the affected player chooses the
  order; the outcome depends on that choice.
- The shield is not a triggered ability; it does not use the stack when it applies. It
  is a replacement effect applied at the damage event.

### Ability 2 — draw a card
- After creating the shield (same resolution), draw one card. If the library is empty,
  the player loses as a state-based action for drawing from an empty library. This
  happens after the shield is created; if the loss is immediate, the shield is
  irrelevant.
- If the spell fizzles (either target illegal), no shield and no draw.
- The draw is not targeted and cannot be responded to before the spell finishes
  resolving.

### Human seat requirements
- Two-step target selection: first the creature to protect, then "another" creature to
  receive the damage, with distinctness enforced and a clear error if only one creature
  exists.
- Show the shield on the protected creature (and its recipient) until end of turn.
- When a damage event would hit a shielded creature, apply the redirection with a clear
  log: "Carom: 1 of N damage to A is dealt to B instead." If multiple replacement/
  prevention effects are applicable, prompt the affected player for the order.
- Draw the card after the shield is created; handle the empty-library loss.

### Bot seat requirements
- Decide whether the 1-damage redirection is worth a card (it also draws, so usually
  yes) and choose targets: protect a key creature, and send the 1 damage to an
  expendable creature — ideally an opponent's creature that dies to 1 or one of its own
  that benefits. It must not target the same creature twice.
- Must implement the shield as a real replacement in its combat damage calculations
  (including the bot's own attacks and blocks), not as a one-time "reduce damage by 1".
- Must handle multiple shields and prevention ordering, and must not crash if the
  recipient is gone.
- Must draw the card and handle library-empty loss.

### Edge cases
- Only one creature on the battlefield: cannot cast (needs two distinct targets).
- Second target is removed in response: spell fizzles entirely (no shield, no draw).
- First target is removed in response: same fizzle.
- A 3-damage event hits the protected creature: 1 to the recipient, 2 to the protected
  creature.
- A 1-damage event: 0 to the protected, 1 to the recipient.
- The shield is unused all turn: expires at end of turn.
- The protected creature leaves: shield does nothing.
- The recipient leaves: the shield cannot apply; no crash, and the damage goes to the
  protected creature normally. Define the remaining shield lifetime per the official
  ruling and test.
- Two shields on the same creature: each redirects 1; order chosen by the affected
  player.
- Deathtouch source: the redirected 1 is lethal to the recipient if it is a creature.
- Lifelink source: the controller gains life for both parts.
- Protection/indestructible: indestructible does not prevent damage; protection can
  prevent the redirected or original damage depending on ordering.
- Combat damage from multiple attackers/blockers: ordering of simultaneous events and
  the shield's single use.
- The damage is dealt to the protected creature by a source with "damage can't be
  prevented": redirection still applies unless it also says "can't be redirected".
- The protected creature is also the recipient of another effect that changes damage;
  ordering.
- The spell is cast with only the draw as the goal and no creatures? It cannot be cast
  without two legal targets; the draw is not optional separate from the shield.
- A copy of Carom (spell copy) creates a second shield; the copy's targets can be new.

### Shared primitives required
- Replacement/prevention engine with ordered application, one-shot shields, and object
  tracking by identity.
- Damage event model (source, recipients, amount, simultaneity, deathtouch/lifelink/
  infect, prevention).
- Two-target "another" selection with distinctness.
- All-or-nothing fizzle for multi-target spells.
- End-of-turn duration cleanup.
- Draw and empty-library loss.
- Integration with both combat paths (human attackers vs. bots, bot attackers vs.
  human/other bots) and noncombat damage.

### Status
- `audited` only. There is no replacement-effect engine, no damage shield, and no
  two-target selection. `parseCardEffects` does not recognize this wording at all.

---

## 8. Choke

- **Name / id:** Choke — `e1ce4bab-6eb1-421f-b425-7bb0076defc7` (8ED, uncommon)
- **Cost / type:** `{2}{G}`; Enchantment; green
- **P/T:** none
- **Keywords:** none
- **Oracle text:**

  > Islands don't untap during their controllers' untap steps.

### Characteristics, zones and timing
- A green enchantment with one static ability. When it enters, it starts applying
  immediately; when it leaves, it stops. It does not use the stack and has no trigger.
- The ability affects **all Islands controlled by all players**, including the
  controller's own Islands. It is not symmetrical in the "each opponent" sense; it is
  global.
- "Islands" means lands with the **Island land subtype** in their current type line,
  not lands that produce blue mana and not cards named "Island" that are not lands
  (impossible) and not nonland permanents with "Island" in their name. Examples:
  - Basic Island: affected.
  - Steam Vents (`Land — Island Mountain`): affected because it has the Island subtype.
  - A land that becomes an Island via a type-changing effect: affected while it has the
    subtype.
  - A land that loses the Island subtype: no longer affected.
  - A nonland permanent that becomes a land with the Island subtype: affected while it
    is a land with the subtype.
- The restriction applies during each player's **untap step**. The untap step is a
  turn-based action during which no player receives priority; the untapping happens
  simultaneously. Choke's effect is applied as part of that turn-based action. If Choke
  is not on the battlefield at the moment the untap step begins, it does not apply. If
  it enters later in the turn, it doesn't retroactively keep anything tapped.
- "Don't untap" is a restriction on the untap action, not a replacement that can be
  responded to. There is no priority to cast spells or activate abilities during the
  untap step.
- The restriction is not a "can't become untapped" lock; a separate effect that untaps
  an Island (during a step where a player has priority) still untaps it. Choke only
  changes what happens in the untap step.
- Multiple Chokes are redundant (the same Islands don't untap; no additional effect).
- If a player's untap step is skipped by another effect (e.g. "skip your next untap
  step"), Choke applies to the next actual untap step; the skipped step is not a step
  during which untapping would occur. The Islands remain tapped through the skipped
  step. This must be handled by the untap-step engine, not by Choke itself.

### Ability 1 — static untap restriction (continuous)
- Apply at the untap step of every player:
  - For each permanent that player controls and that is currently a land with the
    Island subtype, do not untap it. Leave it tapped.
  - Permanents that are already untapped stay untapped (nothing to do).
  - All other permanents untap normally.
  - Simultaneous: the set of permanents checked is the set at the start of the untap
    step. If an Island also has "doesn't untap" from another effect, the result is the
    same.
  - If an Island's controller changes before the untap step, it is the new controller's
    untap step that is affected (the restriction is tied to the land, evaluated for its
    controller's step).
  - If an Island is phased out, it doesn't untap anyway; phasing is a separate mechanic.
  - If a land is both an Island and has an "untap during your untap step" ability (e.g.
    "you may untap it"), the two effects interact: Choke says it doesn't untap as part
    of the step; the other ability may untap it separately if it is an additional
    untap. Define per the specific card; Choke alone only blocks the normal untap.
- Because this is a static ability with no duration, the implementation must consult the
  current battlefield in the untap step. It must not be cached at the start of the turn.
- The type line parsing must be robust: subtype list is after the em dash and separated
  by spaces; "Island" is a land subtype, and the permanent must also be a land. Do not
  match "Island" in a card name or in rules text.
- Layer interactions: type-changing effects (layer 4) and ability-adding/removing
  (layer 6) must be resolved before the untap step's check. If Choke itself loses its
  ability (e.g. an effect removes all abilities from enchantments), it stops applying.

### Human seat requirements
- In strict rules mode, the human untap step must skip Islands (both the human's and,
  in bot mode, the bots' Islands when their turns start). The current
  `startHumanTurn` maps all permanents to `tapped: false`; it must be replaced by the
  shared untap-step engine.
- The manual "Untap all" button is a sandbox shortcut; in rules mode it must respect
  Choke (or be disabled/clearly non-rules). If it remains, it must not silently violate
  the static effect.
- Show a log line for each Island that stayed tapped ("Choke: Island doesn't untap").
- If the human controls Choke, their own Islands also stay tapped; make that clear.

### Bot seat requirements
- `runBotStep`'s `untap` case maps every permanent to `tapped: false`; it must be
  replaced by the shared untap-step engine so a bot's Islands stay tapped.
- When the human's turn starts, the human's Islands must stay tapped as well; the bot
  engine must not assume the human board fully untaps.
- The bot's mana availability calculation must use the post-untap tapped state, so a
  Choke-locked Island is not counted as available.
- The bot should value Choke (it hurts blue opponents) but that is strategy, not rules
  support.

### Edge cases
- Choke and a basic Island: stays tapped during every player's untap step.
- Choke and Steam Vents: affected (Island subtype).
- Choke and a blue-producing land without the Island subtype (e.g. a land that taps for
  blue but is not an Island): not affected.
- Choke and a land that is an Island only while animated/type-changed: affected only
  while it has the subtype at the untap step.
- Choke enters after the untap step: no effect that turn; it applies from the next
  untap step.
- Choke leaves before the untap step: no effect.
- Choke is destroyed during the untap step? No player gets priority; it can't be
  destroyed then. If an effect would destroy it as part of the untap step, resolve the
  layer/state first.
- Multiple Chokes: redundant.
- An Island is untapped by an effect outside the untap step: it untaps; Choke doesn't
  prevent that.
- An Island enters tapped after the untap step: it stays tapped until a later untap
  step, then Choke keeps it tapped.
- A player's untap step is skipped: the Islands stay tapped; Choke's restriction simply
  never gets a chance to untap them. Do not "catch up" on a later step.
- Control change of an Island: the new controller's untap step is the relevant one.
- The card is a land with the Island subtype and also has "doesn't untap during your
  untap step" printed (e.g. some lands): redundant.
- A land is an Island and is also affected by a "doesn't untap during its controller's
  next untap step" effect (Snow Day): redundant for that step.
- Phasing: a phased-out Island doesn't untap; when it phases in, it is the same object
  and Choke applies at the next untap step.
- A land that is also a creature (animated) and has the Island subtype: it is a land
  with Island; it doesn't untap (creature status is irrelevant).
- A nonland permanent with the text "Island" in its name: not affected.

### Shared primitives required
- Land subtype parsing from the current type line.
- Static restriction registry consulted by a shared untap-step engine.
- Untap-step turn-based action for both seats (human and bot), with no priority.
- Type-changing layer awareness (layer 4) for "is it an Island?" at the untap step.
- Mana availability model based on the actual tapped state.
- A rules-mode policy for the manual untap-all sandbox action.

### Status
- `audited` only. Both seats currently untap unconditionally; there is no subtype
  check and no static restriction registry.

---

## 9. Minion of the Mighty

- **Name / id:** Minion of the Mighty — `ffd0a827-778b-48c3-bb85-4b4acef351d6` (AFR, rare)
- **Cost / type:** `{R}`; Creature — Kobold; red
- **P/T:** 0/1
- **Keywords:** Menace, Pack tactics
- **Oracle text:**

  > Menace
  > Pack tactics — Whenever this creature attacks, if you attacked with creatures with total power 6 or greater this combat, you may put a Dragon creature card from your hand onto the battlefield tapped and attacking.

### Characteristics, zones and timing
- A red Kobold creature, 0/1, with Menace and Pack tactics. It is a 0-power attacker; it
  contributes 0 to the pack-tactics total but can still attack and must be blocked by
  two or more creatures because of Menace.
- Menace is a static blocking restriction. Pack tactics is a triggered ability with an
  intervening "if" and an optional effect.
- The trigger happens when Minion of the Mighty is **declared as an attacker** (the
  declare-attackers step). It does not trigger when it is put onto the battlefield
  attacking by another effect (that is not "attacks"). It does not trigger on entering.
  It triggers once per combat, even if it somehow attacks more than once? A creature can
  be declared as an attacker only once per combat in normal play; extra combat phases
  create new attack events and can trigger again.

### Ability 1 — Menace (static)
- "Menace" means "This creature can't be blocked except by two or more creatures."
- At blocker declaration, a single creature cannot block it. Two or more creatures can
  block it (each must be able to block it, and each must be a legal blocker; they do not
  need to be different types). If only one creature is available to block, it cannot
  block.
- Menace does not require two blockers if the attacker is also unblockable by another
  effect ("can't be blocked" wins); it does not force two blockers to be assigned if the
  defending player declines to block.
- The current `defendAgainst` assigns at most one blocker per attacker and knows nothing
  about menace; it must be extended to either assign 0 or ≥2 blockers for a menace
  attacker, and to account for the two blockers' damage. The human blocking UI (if/when
  added) must enforce the same.
- If Minion gains/loses abilities, Menace turns on/off. If it loses all abilities,
  Menace is gone.
- Menace does not prevent it from being blocked by two creatures; it does not make it
  unblockable.

### Ability 2 — Pack tactics triggered ability
- **Trigger event:** Minion of the Mighty attacks (is declared as an attacker). The
  ability triggers and is put on the stack after attackers are declared, before blockers.
- **Intervening "if":** "if you attacked with creatures with total power 6 or greater
  this combat". This condition is checked:
  1. when the trigger would be put on the stack (if false, the ability does not trigger
     and never goes on the stack); and
  2. again when the ability resolves (if false then, the ability does nothing).
  Both checks are required; this is an intervening-if, not a one-time check.
- "You attacked with creatures" means the player who controlled Minion of the Mighty at
  the time it was declared as an attacker. The set is the creatures that player declared
  as attackers in this combat. It does not include creatures put onto the battlefield
  attacking by an effect (they were never declared), and it does not include creatures
  that entered after the declare-attackers step.
- "Total power": sum the effective power of all declared attackers. The implementation
  must define the evaluation time and use the correct information:
  - Track the declared-attacker set for the combat.
  - Evaluate the total using each declared attacker's current power if it is still on the
    battlefield, and its last known power if it has left the battlefield (the official
    pack-tactics ruling should be confirmed; the engine must support last-known
    information rather than only current battlefield objects).
  - Power can be modified by counters and continuous effects. A 0-power creature adds 0;
    a creature with negative power reduces the total. Use the actual power, not the
    printed number.
  - If a declared attacker was removed before the trigger check, its last-known power
    still counts per the ruling; do not silently drop it.
  - Total ≥ 6 triggers; total ≤ 5 does not. Exactly 6 triggers.
- **Effect (optional):** "you may put a Dragon creature card from your hand onto the
  battlefield tapped and attacking."
  - The player may decline. If they accept, they choose a card in their hand that is a
    **creature card with the Dragon subtype** (type line contains `Creature` and
    `Dragon`). A noncreature card with the Dragon subtype (if any) is not legal; a
    creature without the Dragon subtype is not legal; a card in another zone is not
    legal.
  - The card is not targeted. The choice is made on resolution, after the may. If no
    legal card exists, the action cannot be performed; the may does nothing.
  - "Put onto the battlefield tapped and attacking":
    - It enters the battlefield tapped.
    - It is attacking. The controller chooses which player, planeswalker, or battle it
      is attacking (per the rules for putting a creature onto the battlefield
      attacking). In a two-player game this is normally the same opponent Minion is
      attacking; in multiplayer or when attacking a planeswalker, the controller must
      choose a legal attack target. It does not need to be the same target as Minion, but
      it must be a legal one for the attacking player.
    - It was **not declared as an attacker**, so:
      - attack triggers that say "whenever a creature attacks" do not trigger for it;
      - it is an attacking creature for blocking, combat damage, and "attacking
        creatures" counts;
      - it is not subject to "can't attack" as a declaration restriction? The rules for
        putting a creature onto the battlefield attacking: the creature is attacking,
        but if an effect says it can't attack, the instruction may still put it in
        attacking? This is an edge case; use the official ruling and do not silently
        treat it as a declared attacker.
    - It enters with any "enters with" replacements (counters, tapped/untapped
      modifications) applied; "tapped and attacking" is part of the instruction, but
      other entering effects still apply. If another effect says it enters untapped,
      the replacement order matters. Define and test.
    - ETB triggers of the Dragon trigger normally. If the Dragon has an ability that
      triggers "when this creature enters and is attacking", handle it.
    - The legend rule applies after it enters (if the player controls another legendary
      with the same name, choose one to keep as an SBA).
    - Summoning sickness is irrelevant while it is attacking; if it survives, it will be
      summoning-sick on later turns unless it has Haste, because it entered this turn.
    - If the Dragon has a "can't attack" restriction, the put-into-attacking instruction
      may still be legal per the rules; do not add an extra restriction without the
      official ruling.
  - The ability does not target the Dragon card and does not target a player. It is a
    "put" instruction, not a cast; no mana is paid.
  - If the source (Minion) leaves the battlefield after triggering, the ability still
    resolves; the effect does not depend on the source.
  - If the condition was true at trigger but becomes false at resolution (e.g. a
    declared attacker's power is reduced or an attacker left and its last-known power
    matters), the ability does nothing. If the condition was false at trigger, it never
    triggers even if it becomes true later (the total is checked at trigger time).
  - The new Dragon is not part of the "attacked with" set for this combat (it was not
    declared), so it does not help satisfy other pack-tactics triggers in the same
    combat, and it does not retroactively make this ability's condition true (the
    condition was already checked).
  - If the trigger is copied, the copy resolves and can put a second Dragon; the copy's
    controller is the copy's controller (the player who controlled the original
    trigger). Handle if the copy engine exists.
- **Keyword "Pack tactics"** is in the `keywords` column. `cardHasKeyword` can match it
  textually but there is no engine behavior. The implementation should be an ability
  object, not a text check.

### Human seat requirements
- When declaring Minion as an attacker, after all attackers are chosen, compute the
  declared-attacker total power and check ≥ 6. If true, put the trigger on the stack
  and, on resolution, offer "may put a Dragon creature card from your hand onto the
  battlefield tapped and attacking"; show only legal Dragon creature cards.
- If the player accepts, choose the attack target for the new Dragon (same as Minion by
  default, but allow a legal choice), put it tapped and attacking, process its ETB
  triggers, and apply the legend rule.
- Make clear that the new Dragon was not declared as an attacker (no attack triggers)
  and that it will be summoning-sick next turn.
- If the total is < 6, do not offer the trigger at all (and log nothing or a rules-mode
  note).
- Enforce Menace in blocking: a single blocker must be rejected; two or more legal
  blockers must be accepted.

### Bot seat requirements
- When attacking, compute the total power of its declared attackers (including Minion's
  0) and decide whether to attack to enable pack tactics. If it attacks with ≥ 6 total,
  it should usually take the free Dragon; if the Dragon is better held, it may decline
  (the may is a real choice).
- Choose the best Dragon creature card in hand, then choose the attack target for it.
  Handle its ETB and legend rule.
- Must not count the new Dragon toward the same combat's pack-tactics total (it was not
  declared), and must not let it trigger "whenever a creature attacks" abilities.
- Enforce Menace when assigning blockers: for a menace attacker, assign 0 or ≥ 2
  blockers; if it cannot spare two, take the damage.
- Use the shared attack-event ledger and trigger engine; no bot-only "if total >= 6 add
  a Dragon" shortcut.
- When the human attacks a bot with Minion, the bot must require two blockers (or none)
  and must use the human's declared-attacker total for any pack-tactics trigger? The
  trigger is the human's; the bot only needs to handle blocking and the resulting
  Dragon in combat.

### Edge cases
- Total power exactly 6: triggers.
- Total power 5: no trigger.
- Minion attacks alone: total 0 (Minion is 0 power), no trigger.
- A declared attacker dies after the trigger but before resolution: use last-known
  power for the condition; if the total is still ≥ 6, the ability resolves (the dead
  attacker still counts per the ruling).
- A declared attacker's power is reduced below the threshold at resolution: the
  intervening-if fails; no Dragon.
- A declared attacker's power is increased at resolution: the condition can become true
  for the recheck? The condition was checked at trigger time; if it was false then, the
  ability never triggered. If it was true then and remains true, fine. Do not trigger a
  new ability from a power change.
- No Dragon creature card in hand: the may does nothing.
- Only a noncreature Dragon or a non-Dragon creature in hand: illegal; nothing.
- The Dragon has an ETB that targets: choose targets as it enters.
- The Dragon is legendary and another copy is controlled: legend rule.
- The Dragon has "enters tapped" or "enters with counters": apply both the instruction
  (tapped and attacking) and the card's own replacement; order matters.
- The Dragon has "can't attack": resolve per the official ruling; do not assume.
- The Dragon is put in attacking a planeswalker/battle: choose a legal target.
- The Dragon is blocked and dies: normal combat.
- Menace plus another "can't be blocked" effect: unblockable; no two blockers needed.
- Menace plus "must be blocked if able": if it can be blocked, two blockers are
  required; if only one is available, the "must block" requirement can't be satisfied.
- Menace attacker with trample? Menace does not interact; blockers as normal.
- Two Minions attack: each triggers independently; each checks the total (the same
  total) and each may put a Dragon (two Dragons if two legal cards).
- Minion is put onto the battlefield attacking by another effect: its attack trigger
  does not fire (it wasn't declared).
- Minion attacks in an extra combat: a new declare-attackers step, a new trigger.
- The trigger is countered: no Dragon.
- The trigger's controller changes (control of Minion changes after it attacks): the
  ability is controlled by the player who controlled Minion when it triggered; "you"
  refers to that player. The new controller does not get the Dragon. Define and test.

### Shared primitives required
- Declared-attacker ledger with effective power and last-known information.
- Intervening-if trigger support (checked on trigger and on resolution).
- Optional "may" choice and hand-card filtering by creature + subtype.
- Put onto the battlefield tapped and attacking, with an attack-target choice, ETB
  processing, legend rule, and a "not declared" flag.
- Menace block-legality enforcement in both combat paths (0 or ≥2 blockers).
- Shared trigger stack and post-combat state handling.
- Summoning-sickness tracking for the new permanent on later turns.

### Status
- `audited` only. There is no attack-event ledger, no pack-tactics trigger, no
  put-onto-battlefield-attacking path, and no menace enforcement.

---

## 10. Festering Evil

- **Name / id:** Festering Evil — `2d688bda-fee2-496d-9793-794c2568b54e` (WTH, uncommon)
- **Cost / type:** `{3}{B}{B}`; Enchantment; black
- **P/T:** none
- **Keywords:** none
- **Oracle text:**

  > At the beginning of your upkeep, this enchantment deals 1 damage to each creature and each player.
  > {B}{B}, Sacrifice this enchantment: It deals 3 damage to each creature and each player.

### Characteristics, zones and timing
- A black enchantment with an upkeep triggered ability and an activated ability. It is
  not a creature; it is not a damage source with a creature's characteristics. The
  damage source is the enchantment, which is black.
- Both abilities deal damage to **each creature and each player** — a symmetric,
  global effect that includes the controller and the controller's own creatures.
- There are no targets. Hexproof, shroud and protection do not affect targeting (there
  is none), but protection from black does prevent the damage, and damage
  prevention/replacement effects apply.
- The damage is dealt simultaneously to all recipients as part of one resolution.

### Ability 1 — upkeep: 1 damage to each creature and each player (triggered, mandatory)
- Trigger: "At the beginning of your upkeep" — only its controller's upkeep. It is
  mandatory and has no targets and no may.
- It goes on the stack; players can respond. If Festering Evil leaves the battlefield in
  response, the ability still resolves and deals damage. The source is no longer on the
  battlefield, so use its last known information (black enchantment) for protection and
  damage-source checks. The ability is independent of the source.
- On resolution:
  - Deal 1 damage simultaneously to each creature on the battlefield (all players'
    creatures, tokens, face-down creatures, animated permanents that are creatures at
    resolution) and to each player still in the game (including the controller; not
    eliminated players).
  - Each recipient is a separate damage event for replacement/prevention and for
    triggers ("whenever a creature is dealt damage", "whenever you're dealt damage").
    The events are simultaneous; replacements are applied per recipient, and the
    affected player/controller chooses the order of competing effects for their
    permanent/self.
  - Creatures: mark 1 damage; destroy as an SBA if the damage is lethal or toughness is
    0. Indestructible creatures keep the damage and survive; regeneration shields work
    only if the destruction is from damage? Regeneration replaces "destroy" from lethal
    damage and removes the damage; handle. Protection from black prevents the damage to
    that creature. Deathtouch is irrelevant (source is not a creature). Lifelink is
    irrelevant (source is not a creature). Infect? If the source had infect, it would
    give -1/-1 counters; it does not.
  - Players: 1 damage causes 1 life loss. Effects that prevent damage or say the player
    can't lose life apply. A player at 1 or less life loses as an SBA. The controller
    can lose to their own trigger.
  - Planeswalkers are not creatures and are not players; they are not dealt damage by
    "each creature and each player". Battle permanents are not creatures or players
    (unless a battle is also a creature? battles are not creatures); not affected.
  - Noncreature permanents are not affected.
- If there are no creatures, only players are dealt damage. There is always at least the
  controller (unless the game is over).
- The damage is dealt once; it is not "1 damage to each creature" as separate sequential
  events. Do not kill creatures one at a time with intermediate SBA and trigger
  ordering that differs from simultaneous damage followed by one SBA batch. Triggers
  from the damage are put on the stack after the SBA batch, in APNAP order.

### Ability 2 — `{B}{B}, Sacrifice this enchantment: 3 damage to each creature and each player` (activated)
- **Cost:** pay `{B}{B}` and sacrifice Festering Evil. Both are costs paid on
  activation, before the ability goes on the stack.
  - Mana is paid from the controller's pool; the sacrifice is part of the cost. The
    enchantment leaves the battlefield before the ability goes on the stack.
  - The ability can be activated any time the controller has priority (instant speed),
    including in response to something, during combat, etc. It is not a mana ability.
  - Because the source is sacrificed, the ability resolves independently. The damage
    source is Festering Evil as it last existed (black enchantment) for protection and
    source checks. Countering the ability (e.g. Stifle-like effect) does not return the
    enchantment; the damage does not happen.
  - The sacrifice triggers dies/leaves-the-battlefield triggers; it is not a destroy
    and cannot be prevented by indestructible/regeneration.
- **Resolution:** deal 3 damage simultaneously to each creature and each player, with the
  same semantics as ability 1 but 3 damage:
  - Creatures with toughness ≤ 3 (after counters/continuous effects) are destroyed by
    SBA; creatures with protection from black are not dealt the damage; prevention and
    replacement apply per recipient.
  - Players lose 3 life; protection from black on a player prevents the damage; "can't
    lose life" applies; a player at ≤ 3 life loses.
  - No targets; hexproof/shroud irrelevant.
- The ability can be activated even if the controller has no creatures and even if it
  would kill the controller; the controller must be able to pay the cost and choose to
  activate.
- If the controller has exactly 3 life and activates it, they lose as an SBA (unless
  something prevents the damage or the life loss). This is legal; players may make
  self-destructive plays.

### Human seat requirements
- On the controller's upkeep, put the mandatory 1-damage trigger on the stack and
  resolve it against all creatures and all players, with logs per recipient and a single
  SBA pass.
- Provide an activate button for `{B}{B}` + sacrifice, enabled when the mana is
  available and the enchantment is on the battlefield; pay the cost atomically, put the
  ability on the stack, and resolve the 3 damage globally.
- Show damage prevention/replacement prompts if applicable (protection from black,
  shields), and handle the controller losing to their own trigger/ability.
- Do not let the controller target; there are no targets. Do not let hexproof block it.

### Bot seat requirements
- Fire the upkeep trigger every turn, damaging its own creatures and itself as well as
  the human/other players. It must not treat the effect as one-sided.
- Decide when to activate the sacrifice ability: it is a symmetric sweeper that also
  hits its own board and life. The bot should evaluate the board and life totals (e.g.
  use it when ahead on toughness/creatures, or to finish a low-life opponent, and avoid
  it when it would kill its own key creatures or itself).
- Use the shared global damage resolver; no bot-only "damage the human" event.
- Handle its own death and the death of its creatures; update its life and board.
- Account for protection from black and damage prevention in its evaluation if the
  shared engine supports them.

### Edge cases
- Festering Evil's controller at 1 life during upkeep: loses to their own trigger
  (unless prevented).
- The controller sacrifices it at 2 life: loses to their own ability (3 damage).
- An opponent's creature has protection from black: it is not dealt damage; it survives
  even with 1 toughness.
- A creature with 1 toughness and no protection: dies from the 1-damage trigger.
- A creature with 3 toughness: dies from the 3-damage ability; with 4 toughness survives
  with 3 damage.
- Indestructible creature: takes the damage but is not destroyed.
- Regeneration: a regeneration shield can replace the lethal damage destruction and
  remove the damage; the creature survives (if the regeneration resolves).
- The enchantment is destroyed in response to its upkeep trigger: the trigger still
  deals 1 damage (last known information for the source).
- The enchantment is sacrificed for its own ability: the ability still deals 3 damage;
  the upkeep trigger (if already on the stack) also still resolves.
- The ability is countered: the enchantment is already sacrificed; no damage.
- Multiple Festering Evils: each upkeep trigger and each activated ability is separate;
  the triggers all go on the stack and each deals damage (2 total from two upkeep
  triggers, etc.).
- Damage to players is simultaneous with damage to creatures; a creature that dies does
  not stop damage to players, and vice versa.
- A player who has already lost is not a player and is not dealt damage.
- A player with protection from black (if such an effect exists) is not dealt damage.
- "Damage can't be prevented" effects: they allow the damage through prevention but do
  not affect protection? Protection is a prevention effect; "damage can't be prevented"
  can override prevention, but protection's damage prevention is also prevention and is
  affected by such effects. Handle per the layered rules.
- The controller has no creatures and an opponent has a creature: the opponent's
  creature still takes damage; the controller is not spared.
- The source has left the battlefield: use last known information for its color (black)
  for protection.
- The trigger resolves during the upkeep before the draw step; the damage happens before
  the draw.
- If the enchantment enters during the upkeep after the trigger point, it does not
  trigger that turn (the "at the beginning" moment has passed). If it enters before the
  upkeep (e.g. end of previous turn), it triggers.

### Shared primitives required
- Upkeep trigger with a global, targetless effect.
- Symmetric "damage to each creature and each player" resolver, simultaneous per
  recipient, with one SBA batch and correct trigger ordering.
- Player damage/life model with protection, prevention, "can't lose life", and loss.
- Creature damage/SBA/indestructible/regeneration model shared with combat.
- Last-known-information source handling for a departed enchantment.
- Activated ability with mana + sacrifice cost, instant-speed, stack-based.
- Bot risk evaluation for symmetric effects (not a rules primitive, but required for a
  useful bot seat).

### Status
- `audited` only. `parsePhaseTriggers` cannot express this trigger and
  `parseCardEffects` would apply a generic damage to one opponent; there is no global
  damage, no sacrifice-cost activated ability, and no last-known-information path.

---

## Slice primitive matrix

| Card | Counters | Static/continuous | Replacement | Triggered | Activated costs | Graveyard | Multi-target | Combat |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Afiya Grove | typed counters, move, enter-with | — | enter-with-counters | upkeep target, state trigger | — | — | — | — |
| Bounty Agent | — | vigilance | — | — | tap + sacrifice | — | — | — |
| Stingcaster Mage | — | temporary keyword grant | flashback exile | ETB target | — | graveyard target, cast from graveyard | — | — |
| Staggershock | — | — | resolve-to-exile | delayed upkeep trigger | — | — | — | — |
| Bursting Beebles | — | can't-be-blocked condition | — | — | — | — | — | block legality, artist grouping |
| Snow Day | — | no-untap duration | — | — | — | — | up to two, distinct, fizzle | tap |
| Carom | — | — | damage shield, redirection | — | — | — | two, "another" | damage events |
| Choke | — | untap restriction | — | — | — | — | — | — |
| Minion of the Mighty | — | menace | — | attack trigger, intervening-if, may | — | — | hand filter | put-attacking, total power, block legality |
| Festering Evil | — | — | — | upkeep global damage | mana + sacrifice | — | — | — |

## Cross-cutting implementation order implied by this slice

1. Shared typed-counter store + enter-with-counters + counter move + state-trigger
   checks (Afiya Grove).
2. Shared replacement/prevention engine with one-shot shields and damage events (Carom,
   Staggershock, Festering Evil).
3. Shared untap-step engine + static restriction registry + land subtypes (Choke,
   Snow Day).
4. Shared attack-event ledger + combat block-legality hooks (Menace, artist grouping,
   Bursting Beebles, Minion).
5. Shared stack/cast engine with cast provenance, graveyard/exile casting, delayed
   triggers (Stingcaster Mage, Staggershock).
6. Shared multi-target spell resolution and discard (Snow Day, Carom).
7. Shared global "each creature and each player" damage and life/SBA model (Festering
   Evil).
8. Shared activated-ability cost machinery (tap+sacrifice, mana+sacrifice) (Bounty
   Agent, Festering Evil).

None of this is implemented by this audit. The rows remain `pending` in
`coverage.csv`; this document only records what 100% rules support requires for the
human and bot seats.
