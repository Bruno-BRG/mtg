# Batch 8, slice 10 — rules audit (data rows 791–800)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 791–800 excluding
  the header (batch 8, slice 10).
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
  bot seats must call the same resolver.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 791 | 8 | Deadly Cover-Up | 3876aa0f-b199-43f5-8a91-c2d620b8ef84 | MKM, rare |
| 792 | 8 | Blessed Defiance | 1555cdcb-3471-4ee7-99c3-d05311bf433c | MID, common |
| 793 | 8 | Spider-Woman, Secret Agent | a0325cb5-4c43-418a-8f1b-cf5bf29e74d7 | MSH, uncommon |
| 794 | 8 | Ozox, the Clattering King | 02cf5079-9da8-470d-8eea-00d6aac68d04 | J25, uncommon |
| 795 | 8 | Raucous Theater | b598c93e-dae1-4d71-a9e4-917abf76d2d0 | MKM, rare |
| 796 | 8 | Carrion Locust | 6759acb8-82c0-479f-86f3-f22ca7a2006c | BRO, common |
| 797 | 8 | Starry-Eyed Skyrider | 4b3cc15e-1c82-454e-b541-4ab47c44814e | TDM, uncommon |
| 798 | 8 | Eye of Duskmantle | 905fa4ed-e496-43d8-9c4a-38e85d9b7651 | MKC, rare |
| 799 | 8 | Traitor's Roar | 751e2700-6425-45b8-b026-8c78098f08b2 | SHM, common |
| 800 | 8 | Thrumming Hivepool | 85caf659-7b43-462e-a342-34703d46eb57 | EOE, rare |

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (with hybrid solving), `getManaCostTotal`, `canPayMana`,
    `spendMana` — mana parsing and payment from a colored pool. Hybrid mana is parsed,
    but the **card's resulting color identity and "shares a color"** are not modeled as a
    rules concept.
  - `cardHasKeyword` — matches the `keywords` column and standalone Oracle keyword
    lines. It is a text matcher, not an enforcement engine.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus a single numeric
    counter value. **Only +1/+1 counters are modeled**, and they are not typed.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`.
  - `isInstantSpeed`, `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `parsePhaseTriggers` (upkeep/end; draw/life/proliferate/scry only; no
    intervening-if, no optional/unless costs, no graveyard conditions).
  - `parseCardEffects` — text matcher producing `ParsedCardEffect[]`; **not a
    resolver.** It tags `surveil`, `create_token`, `proliferate`, `draw`, `gain_life`,
    `lose_life`, `scry`, `tutor`, `damage`, `destroy_or_exile_target`, `counter_spell`;
    it is zone-, trigger-, target- and condition-blind. It recognizes "destroy all
    creatures" as a generic `destroy_or_exile_target` description, but the table applies
    it through a single-target path.
  - `getTargetingSpec` — destroy/exile/bounce/damage to **permanents only**, hard-coded
    for a few names and generic patterns; no graveyard-card targeting, no "creature you
    control"/"opponent controls" filters, no "untapped" filter.
- `resources/js/lib/cardRules/`
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`,
    `mana-activation`, `land-search`, `battlefield-entries`, `recursion-power`,
    `equipment`, `rhonas`, `xenagos`, `bloom-tender`.
  - `trigger-stack.ts` — a real triggered-ability core: `PendingTrigger`, `StackEntry`,
    `apnapOrder`, `putTriggersOnStack`, `resolveTop`, `resolveAll`. It explicitly does
    **not** model targets, intervening-if rechecks, copies, delayed triggers, replacement
    effects, or the mana-ability stack exemption.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch`, `buildTokenCard` (Treasure and a white 1/1 Spirit Soldier
    only), one Scry/Surveil modal (top/bottom/graveyard reorder; it is a **scry** modal
    and allows bottom placement, which surveil must not).
  - Counters are **one numeric `counters` field per permanent**, reused as loyalty for
    planeswalkers and as +1/+1 for creatures. There is no typed counter store, no
    keyword-counter model, and no separate -1/-1 layer.
  - Combat exists (attack/block/damage/dies), but keyword enforcement is ad hoc:
    flying, first strike, reach, menace, lifelink are not centrally enforced and are not
    consulted by the combat resolver as a rules engine. There is no second
    (first-strike) combat damage step and no double-strike handling.
  - Mana pool is fractional/colored per player, with phase-end emptying; payment uses
    `parseManaCostDetailed`/`spendMana`.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, a simple combat model with `lifelink`
    on `IncomingAttacker`, and two narrow custom events (`damage_you`,
    `remove_your_permanent`). No stack, no priority, no triggered-ability machinery, no
    typed counters, no additional/alternative costs, no spell copies, no exile-as-cost,
    no graveyard permissions, no surveilled-card tracking.

Missing across both seats (required by at least one card in this slice):

- A **layer/continuous-effect system** with durations ("until end of turn", "as long as
  you control ~"), dependency on source existence/control, and layer 6/7 ordering.
- **Delayed triggered abilities** linked to a specific object and expiring this turn.
- **Static restrictions**: "can't block", "can't become untapped", "can't be cast/played
  unless permission", and simultaneous application.
- **Cost machinery**: optional additional costs (collect evidence, conspire), cost
  reduction (affinity), alternative costs (pay life instead of mana), and the "paid"
  flag retained by a spell object.
- **Graveyard as a resource**: targeting cards in graveyards, exiling cards from them,
  searching an opponent's graveyard/hand/library, and per-card "surveilled this turn"
  provenance.
- **Spell copying** on the stack with optional new targets and correct LIFO ordering.
- **Double strike / first-strike damage step** in combat.
- **Typed tokens** with arbitrary names, types, colors, P/T, static restrictions and
  triggered abilities.
- **Legend rule** for legendary creatures and legendary tokens.
- **Subtype-based static grants** ("Slivers you control") and subtype-based cost
  reduction ("Affinity for Slivers").
- **Keyword application from a damage source** (deathtouch/lifelink/infect on damage
  dealt by a creature outside combat) and damage-to-player semantics.

---

## 1. Deadly Cover-Up

- **Name / id:** Deadly Cover-Up — `3876aa0f-b199-43f5-8a91-c2d620b8ef84` (MKM, rare)
- **Cost / type:** `{3}{B}{B}`; Sorcery; black
- **Keywords:** Collect evidence
- **Oracle text:**

  > As an additional cost to cast this spell, you may collect evidence 6.
  > Destroy all creatures. If evidence was collected, exile a card from an opponent's
  > graveyard. Then search its owner's graveyard, hand, and library for any number of
  > cards with that name and exile them. That player shuffles, then draws a card for
  > each card exiled from their hand this way.

### What must be implemented

Characteristics:
- Black sorcery, mana value 5. Cast only during the controller's main phase while the
  stack is empty. It is never a permanent; after resolving it goes to its owner's
  graveyard.

Optional additional cost — collect evidence 6:
- "Collect evidence N" means: exile any number of cards from **your** graveyard whose
  total mana value is **N or greater**. It is an additional cost paid as part of casting
  the spell, before the spell is put on the stack.
- The cost is optional ("you may"). The caster chooses one of two cast modes:
  1. cast without collecting evidence, paying only `{3}{B}{B}`;
  2. cast with evidence, paying `{3}{B}{B}` **and** exiling a legal set of cards.
- Choosing the cards is a real decision: the total must be at least 6, and every chosen
  card is exiled. Overpaying is legal (total may exceed 6). Cards with `{X}` in their
  cost have mana value 0 while in the graveyard; split cards use the combined mana value
  of both halves; modal double-faced cards use the front face's mana value.
- If the graveyard cannot supply 6 total mana value, evidence cannot be collected and
  mode 2 is unavailable.
- The exile is a cost: it happens before the spell goes on the stack, cannot be
  responded to, cannot be prevented, and fires leaves-the-graveyard triggers (e.g.
  "whenever a card leaves your graveyard").
- The spell object must remember **whether evidence was collected**, not merely whether
  the caster's graveyard currently contains evidence. This is a cast-time flag attached
  to the spell on the stack.

Primary effect — destroy all creatures:
- Symmetric sweeper: every creature on the battlefield, controlled by every player, is
  destroyed simultaneously. Includes the caster's creatures, tokens, face-down
  creatures, and animated permanents that are creatures at resolution.
- Indestructible creatures, creatures with regeneration shields, and creatures protected
  by a "can't be destroyed" effect are not destroyed.
- The destruction is one event: all dies triggers see the same set (APNAP ordering for
  simultaneous triggers), and state-based actions are checked once after the batch.
- Commanders that would die may be put into the command zone instead (a replacement
  effect), in which case they did not die and their dies triggers do not fire.
- Tokens that die cease to exist after the event; their dies/leaves triggers still fire.
- The sweeper does not touch noncreature permanents, cards in graveyards, or players.

Conditional rider — "If evidence was collected":
- Evaluate the cast-time flag, not the current graveyard. A copy of this spell was not
  cast and paid no additional cost, so its flag is false: the copy destroys creatures but
  does not exile a graveyard card or search. (Spell copies are covered by the shared
  copy primitive.)
- If the flag is true, resolve the following sequence in order.

Rider step 1 — exile a card from an opponent's graveyard:
- This is **not** a target ("exile a card", not "exile target card"). Nothing can be
  responded to between the choice and the exile, and hexproof/shroud/protection are
  irrelevant. The caster chooses one card in any one opponent's graveyard. "An
  opponent's graveyard" means a single opponent's graveyard; the card's owner is "that
  player" for the rest of the spell.
- If **no** opponent has a card in their graveyard, this step and the rest of the rider
  do nothing. There is no "its owner" to search.
- If the card is a modal double-faced card, use the front-face name/characteristics in
  the graveyard and in exile.

Rider step 2 — search that player's graveyard, hand, and library:
- Search all three zones of the owner of the exiled card (an opponent). Searching a hand
  and a library is allowed here because the effect instructs it; the searcher looks at
  those hidden zones and must reveal the chosen cards to all players as they are exiled.
- Find **any number** of cards with **exactly that name** (English card name; front-face
  name for modal DFCs). "Any number" includes zero. All matching cards in the three
  zones may be exiled, including the card already exiled? No — that card is already in
  exile and is not in those zones; the search covers the graveyard, hand, and library.
- The search is not optional in the sense that the player must perform it; choosing zero
  is a legal choice.
- The exiled cards go to exile face up; they are not "targeted".
- That player shuffles their library (mandatory; only that player's library).
- That player then draws one card for each card exiled **from their hand** this way.
  Graveyard and library exiles do not count toward the draw. If zero were exiled from
  hand, no draw.

Choices the seats must expose:
- Human: decide whether to collect evidence; choose the exact set of graveyard cards
  (with a running mana-value total and legality guard); choose the opponent's graveyard
  card after the sweep; choose any number of same-named cards in the three zones.
- Bot: decide whether evidence is worth the graveyard cost; choose the evidence set
  (prefer redundant/low-value cards, avoid losing recursive pieces); choose the card
  whose name is most valuable to strip (combo piece, threat) and the same-named cards to
  exile; never assume a human-only shortcut.

Edge cases:
- Cast with evidence, but all opponents' graveyards are empty at resolution → sweep
  happens, no card is exiled, no search, no shuffle, no draw.
- The chosen graveyard card is exiled, then the same-named cards include cards in the
  owner's hand and library; the owner still draws for hand exiles even though the
  original card came from the graveyard.
- A same-named card that is also the commander can be exiled from the graveyard/hand/
  library (the command-zone replacement only applies to battlefield→graveyard/ exile
  moves; exiling from other zones is normal).
- If the spell is copied, the copy has no evidence flag; if the copy is somehow cast
  (it is not), this would differ.
- The sweeper kills the caster's own creatures too; dies triggers from both seats must
  fire before the rider resolves.

### Shared primitives needed

- **Existing to reuse:** mana payment, sorcery timing via `isInstantSpeed`/
  `canPlayCardNow`, zone structures, `parseCardEffects` tagging for a sweep (but not its
  resolution).
- **Missing:**
  - Cast-time **optional additional cost** pipeline with a cost-paid flag carried by the
    spell object.
  - **Collect evidence N** implementation: multi-select graveyard cards, mana-value
    summation, exile-as-cost, legality check.
  - A true **"destroy all creatures"** resolver (simultaneous, indestructible/
    regeneration aware, command-zone replacement, dies-trigger batch).
  - **Non-targeted choice** of a card in an opponent's graveyard.
  - **Search across graveyard + hand + library** for cards with a given name, with
    reveal and exile.
  - **Shuffle** and **draw-per-hand-exile** accounting tied to the search result.
  - A shared **cast/copy flag** model so copies correctly skip "if evidence was
    collected".

---

## 2. Blessed Defiance

- **Name / id:** Blessed Defiance — `1555cdcb-3471-4ee7-99c3-d05311bf433c` (MID, common)
- **Cost / type:** `{W}`; Instant; white
- **Keywords:** none
- **Oracle text:**

  > Target creature you control gets +2/+0 and gains lifelink until end of turn. When
  > that creature dies this turn, create a 1/1 white Spirit creature token with flying.

### What must be implemented

Characteristics:
- White instant, mana value 1. Cast at instant speed whenever the controller has
  priority. It resolves and goes to the graveyard.

Targeting:
- "Target creature you control": the target must be a creature controlled by the caster
  at the time targets are chosen. It can be a token, a face-down creature, a creature
  that is also another card type, and a creature that is already modified. It cannot be
  an opponent's creature.
- The target is chosen when the spell is cast. On resolution the target must still be a
  creature the caster controls; if it left the battlefield, changed controller, stopped
  being a creature, or became an illegal target (e.g. gained protection from white from
  the caster's perspective, or gained shroud), the **whole spell fizzles**: no pump, no
  lifelink, and no delayed trigger is created.
- Hexproof on the caster's own creature does not stop the caster (hexproof only stops
  opponents); shroud does.

Continuous effect:
- +2/+0 is a layer 7c (power/toughness modification) effect and lifelink is a layer 6
  (ability grant) effect, both with duration "until end of turn". They are applied at the
  same time as other continuous effects and stack additively with other pumps and
  keyword grants.
- The creature keeps +2/+0 and lifelink even if Blessed Defiance leaves the graveyard
  or the stack; only the cleanup step at end of turn removes them.
- Lifelink is not "gain life when it deals damage" as a trigger; it is a static ability
  that causes damage dealt by the creature to also cause its controller to gain that much
  life. It applies to combat and noncombat damage, and to each separate damage event.
  Multiple instances of lifelink are redundant.
- If the creature's power is 0 or negative, the +2/+0 can still make it positive; damage
  equal to the resulting power is what lifelink gains.

Delayed triggered ability:
- When the spell resolves, it creates a **delayed triggered ability** linked to that
  specific creature object: "When that creature dies this turn, create a 1/1 white Spirit
  creature token with flying." The ability exists independently of Blessed Defiance and
  expires at end of turn.
- "Dies" means the creature is put into a graveyard from the battlefield. It does not
  trigger for exile, bounce, tuck, phasing, or a replacement effect that sends it
  elsewhere. A commander sent to the command zone instead of the graveyard did not die.
- If the creature leaves the battlefield and later returns, the returning permanent is a
  **new object**; the delayed trigger is tied to the old object and does not fire for the
  new one.
- If the creature is a token, it still "dies" when put into the graveyard (then ceases to
  exist), and the delayed trigger fires.
- The delayed trigger is controlled by the player who controlled the spell when it
  resolved (the caster), not necessarily the creature's controller at the time of death.
  The token is created by that player. If the creature changed controllers before dying,
  the caster still gets the token. This must be an explicit controller field on the
  delayed trigger.
- The trigger goes on the stack after the death event and resolves normally; it can be
  countered by a Stifle effect, and the token is created only on resolution.
- Multiple Blessed Defiances on the same creature create multiple independent delayed
  triggers; if it dies once, each creates a token.
- The token is a 1/1 white Spirit creature token with flying: white, creature, Spirit
  subtype, power 1, toughness 1, flying, no mana cost. It enters the battlefield under
  the delayed trigger's controller's control, untapped, and is subject to summoning
  sickness (flying does not grant haste).

Choices the seats must expose:
- Human: choose a legal creature you control; confirm the pump/lifelink; later receive
  the dies trigger and place the token.
- Bot: choose the best creature (evasion race, lifelink block, sacrifice synergy), and
  correctly bank the delayed trigger rather than applying it immediately.

Edge cases:
- Target dies in response to the spell (before resolution): the spell fizzles and no
  delayed trigger exists; no token.
- Target is bounced in response, then recast later: no trigger (new object, and the
  spell fizzled).
- The creature dies to the same combat damage that its lifelink damage was dealt in:
  the lifelink life gain still happens, and the delayed trigger fires.
- The creature is sacrificed to pay a cost: it died, so the token is created.
- The creature is exiled instead of dying (e.g. "if it would die, exile it instead"):
  no token.
- A second Blessed Defiance cast on the same creature after the first resolved adds a
  second +2/+0 and a second delayed trigger; both are independent.

### Shared primitives needed

- **Existing to reuse:** instant timing, `getEffectiveCreaturePower`, keyword text
  matching, basic token creation (but this token is neither Treasure nor Spirit
  Soldier).
- **Missing:**
  - **Until-end-of-turn continuous effects** with layer-aware pump and keyword grant,
    including cleanup expiry.
  - **Granted lifelink** enforced by every damage event, not only combat.
  - **Delayed triggered abilities** linked to a specific object with a turn expiry and a
    separate controller.
  - **Dies event** detection that excludes non-graveyard zone changes and handles
    command-zone replacement.
  - **Arbitrary token construction**: 1/1 white Spirit with flying (the current
    `buildTokenCard` hardcodes Spirit Soldier/Treasure).
  - **Target legality re-check** at resolution for "creature you control".

---

## 3. Spider-Woman, Secret Agent

- **Name / id:** Spider-Woman, Secret Agent — `a0325cb5-4c43-418a-8f1b-cf5bf29e74d7` (MSH, uncommon)
- **Cost / type:** `{3}{W/U}`; Legendary Creature — Spider Human Spy Hero; 1/4
- **Keywords:** Flash
- **Oracle text:**

  > Flash
  > When Spider-Woman enters, tap target creature an opponent controls. That creature
  > can't become untapped for as long as you control Spider-Woman.

### What must be implemented

Characteristics:
- Legendary white-and-blue (hybrid) creature, 1/4. The `{W/U}` hybrid pip may be paid
  with one white **or** one blue mana; the card is both white and blue for color checks.
- Legendary: the legend rule applies as a state-based action whenever a player controls
  two or more legendary permanents with the same name. The player chooses one to keep;
  the others are put into their owners' graveyards. This can trigger leaves-the-
  battlefield/dies abilities.
- Flash: the spell may be cast any time its controller has priority, including during
  another player's turn, during combat, and in response to other spells/abilities. It
  still requires the normal timing permission for a creature spell (any time you could
  cast an instant), and it enters the battlefield as the spell resolves.

Enter-the-battlefield trigger:
- "When Spider-Woman enters" is a mandatory triggered ability. It triggers whenever the
  permanent enters the battlefield from any zone (cast, reanimate, blink, token copy of
  the card, etc.), not when it is cast.
- Target: "target creature an opponent controls". Choose one creature controlled by an
  opponent at the time the trigger is put on the stack. The target may be tapped or
  untapped. It may be a token, face-down, or any creature type.
- If no opponent controls a creature at that moment, the trigger has no legal target and
  is removed from the stack; it does nothing.
- If the target is illegal on resolution (left the battlefield, changed controller so the
  caster no longer opposes its controller, gained protection from the source's colors,
  gained shroud, etc.), the ability fizzles entirely.
- On resolution: tap the target. If it is already tapped, the tap instruction does
  nothing, but the following restriction still applies to it.
- Then create a continuous restriction on that creature: it "can't become untapped for
  as long as you control Spider-Woman."
  - This is a static continuous effect with a duration tied to the source. It is not a
    triggered ability and does not use the stack.
  - "You" is the controller of the resolving ability (the player who controlled
    Spider-Woman when the ability resolved). "For as long as you control Spider-Woman"
    is checked continuously: if that player loses control of Spider-Woman (it leaves the
    battlefield, is exiled, is bounced, changes controller, or is phased out in a way
    that removes control) the restriction ends immediately. The affected creature stays
    tapped until something untaps it, but it may then untap normally.
  - If Spider-Woman leaves and later returns, it is a new object; the old link is gone
    and does not reattach. Its new ETB creates a new link to a new target.
  - The restriction applies to the specific object. If the affected creature leaves the
    battlefield and returns, the returning permanent is a new object and is not
    restricted.
  - The restriction stops the untap step, untap effects ("untap target creature"), and
    untapping as a cost or part of a resolution. It does not stop the creature from being
    tapped again (tapping is fine) and does not remove an already-tapped state by itself.
  - If the creature is affected by multiple such restrictions from multiple Spider-Women,
    each is independent; the creature can untap only when none applies.
  - If Spider-Woman's controller changes, the restriction from the old controller ends
    (that player no longer controls it) and no new restriction is created for the new
    controller.

Choices the seats must expose:
- Human: flash timing decision; choose the opponent creature to lock; see and respect
  the "can't become untapped" lock in the untap step and in untap effects.
- Bot: evaluate flashing in at the right moment (e.g. before an opponent's untap step or
  to lock a key blocker/attacker), choose the target, and never attempt to untap a locked
  permanent. The bot's untap phase must consult the restriction.

Edge cases:
- Cast with flash during the opponent's untap step: the trigger taps a creature after
  that step's untap, and the lock prevents the next untap.
- The target is already tapped: the tap does nothing but the lock applies.
- Spider-Woman is destroyed before its ETB trigger resolves: the trigger still resolves
  and taps the target, but the "as long as you control" condition is false at that
  moment, so no lasting restriction is created (or it ends immediately).
- The target changes controller before resolution: it is no longer "a creature an
  opponent controls" relative to the caster, so the trigger fizzles; no tap and no lock.
- The target gains hexproof from the caster's perspective in response: the trigger
  fizzles. Protection from white or blue also stops targeting because the source is
  white and blue.
- Two Spider-Women (e.g. via a copy that is not legendary? copies are legendary too, so
  legend rule applies): the legend rule may put one into the graveyard; the surviving
  one's link remains only if its controller still controls it.
- Blinking Spider-Woman: the old lock ends on the zone change; the new ETB may lock a
  (possibly different) creature.
- If the target is a token, the lock works normally; if the token leaves, the lock ends.

### Shared primitives needed

- **Existing to reuse:** instant-speed casting, basic ETB trigger machinery
  (`trigger-stack.ts` core), tap state, `canActivateTapAbility`, hybrid mana parsing.
- **Missing:**
  - **Flash** as a cast-timing permission (currently `isInstantSpeed` only checks the
    card type).
  - **Continuous "can't become untapped" restriction** with an "as long as you control
    ~" source link, consulted by the untap step and every untap effect.
  - **Control-change and zone-change invalidation** of such links.
  - **Target filter** "creature an opponent controls" and correct re-check at
    resolution.
  - **Legend rule** state-based action for legendary permanents.
  - **Hybrid color identity** for color-based targeting/protection checks (the card is
    both white and blue).

---

## 4. Ozox, the Clattering King

- **Name / id:** Ozox, the Clattering King — `02cf5079-9da8-470d-8eea-00d6aac68d04` (J25, uncommon)
- **Cost / type:** `{2}{B}`; Legendary Creature — Skeleton Noble; 3/2
- **Keywords:** none
- **Oracle text:**

  > Ozox can't block.
  > When Ozox dies, create Jumblebones, a legendary 2/1 black Skeleton creature token
  > with "Jumblebones can't block" and "When Jumblebones leaves the battlefield, return
  > target card named Ozox, the Clattering King from your graveyard to your hand."

### What must be implemented

Characteristics:
- Legendary black creature, 3/2, Skeleton Noble. Cast at sorcery timing for `{2}{B}`.
  Enters untapped with summoning sickness unless something grants haste. The legend rule
  applies.
- Static restriction: **Ozox can't block.** This is a continuous "can't" effect. It
  prevents Ozox from being declared as a blocker in any circumstance (even if another
  effect says it can block additional creatures or "may block as though it had flying").
  It does not prevent attacking, being blocked, or being targeted. The human block UI
  must exclude it; the bot block selection must exclude it.

Dies trigger:
- "When Ozox dies, create Jumblebones..." is a mandatory triggered ability. "Dies" means
  battlefield→graveyard. It does not trigger if Ozox is exiled, bounced, tucked, phased
  out, or sent to the command zone by the commander replacement effect. It does trigger
  if Ozox is sacrificed or destroyed and actually reaches the graveyard.
- The trigger goes on the stack and resolves independently; it can be countered by a
  Stifle effect. If Ozox leaves the graveyard in response, the trigger still creates the
  token (the token creation does not depend on Ozox remaining in the graveyard).
- On resolution create **Jumblebones**, a token with these exact characteristics:
  - Name: Jumblebones
  - Legendary Creature — Skeleton
  - Color: black
  - Power/toughness: 2/1
  - Mana cost: none (mana value 0)
  - Token (not a card), enters under the controller of the trigger
  - Static ability: "Jumblebones can't block."
  - Triggered ability: "When Jumblebones leaves the battlefield, return target card
    named Ozox, the Clattering King from your graveyard to your hand."
- The token is **legendary**. If its controller already controls a permanent named
  Jumblebones (another copy), the legend rule applies as a state-based action: that
  player chooses one Jumblebones to keep and puts the others into their graveyards.
  The token that is put into the graveyard **left the battlefield**, so its leaves-the-
  battlefield ability triggers (it can return Ozox from that player's graveyard).
- The token's leaves trigger:
  - Triggers on any battlefield→any-other-zone move: dies, exile, bounce, sacrifice,
    tuck, and being put into the graveyard by the legend rule. It does not trigger for
    phasing (phasing does not leave the battlefield) and does not trigger if the token
    never entered.
  - Target: "target card named Ozox, the Clattering King from your graveyard." Choose a
    card with that exact name in the controller's graveyard when the trigger is put on
    the stack. If no such card is there, the trigger has no legal target and is removed.
  - If the targeted card leaves the graveyard before resolution (e.g. reanimated,
    exiled), the ability fizzles; nothing is returned.
  - The return is to the hand of the player who controlled the Jumblebones ability (the
    token's controller at the time it left, or the player who controlled the trigger).
    "Your graveyard" is that player's graveyard, not the graveyard of whoever owns the
    Ozox card.
  - The token's ability functions from the stack after the token has ceased to exist;
    killing/exiling the token does not stop its trigger.
- Multiple Jumblebones tokens can exist only briefly; the legend rule collapses them.
  Each leaves trigger is separate and can each target a different Ozox card (if multiple
  Ozox cards are in the graveyard).

Choices the seats must expose:
- Human: attack/block decisions respecting "can't block"; the dies trigger and token
  creation; the legend-rule choice when a second Jumblebones appears; the leaves trigger
  target selection.
- Bot: never blocks with Ozox; values the recursive token; chooses legend-rule keep;
  targets Ozox in the graveyard; handles the trigger even if the token is destroyed in
  response.

Edge cases:
- Ozox is a commander and is sent to the command zone instead of the graveyard: no dies
  trigger, no Jumblebones.
- Ozox is exiled instead of dying (replacement effect): no token.
- Ozox dies while its controller already controls Jumblebones: the new token is created,
  then the legend rule puts one into the graveyard, which triggers that token's leaves
  ability and can return Ozox.
- The Jumblebones token is exiled rather than destroyed: its leaves trigger still fires
  and can return Ozox.
- Jumblebones changes controller before leaving: the new controller controls the leaves
  trigger, searches their own graveyard, and returns Ozox to their hand.
- A copy effect copies Jumblebones: the copy is a token with the same name, types and
  abilities; the legend rule applies.
- If Ozox is in the graveyard and Jumblebones leaves, but Ozox left the graveyard in
  response, the trigger fizzles.

### Shared primitives needed

- **Existing to reuse:** basic creature/death handling, token creation skeleton,
  `cardHasKeyword` (not sufficient for restrictions), graveyard zone and move helpers.
- **Missing:**
  - **"Can't block" static restriction** enforced in block declaration and by the bot.
  - **Dies trigger** with command-zone/exile exclusion.
  - **Arbitrary legendary token construction** with a custom name, types, color, P/T,
    static restriction, and a leaves-the-battlefield trigger.
  - **Leaves-the-battlefield triggers** (not only dies) that survive the source ceasing
    to exist.
  - **Legend rule** state-based action for legendary tokens/creatures and its
    interaction with leaves triggers.
  - **Name-based graveyard targeting** and return-to-hand.

---

## 5. Raucous Theater

- **Name / id:** Raucous Theater — `b598c93e-dae1-4d71-a9e4-917abf76d2d0` (MKM, rare)
- **Cost / type:** Land — Swamp Mountain; no mana cost, mana value 0
- **Keywords:** Surveil
- **Oracle text:**

  > ({T}: Add {B} or {R}.)
  > This land enters tapped.
  > When this land enters, surveil 1. (Look at the top card of your library. You may put
  > it into your graveyard.)

### What must be implemented

Characteristics:
- Land with the **Swamp** and **Mountain** subtypes. It is not basic. Because it has the
  Swamp subtype it has the intrinsic mana ability "{T}: Add {B}", and because it has the
  Mountain subtype it has "{T}: Add {R}". The parenthetical is reminder text for those
  two intrinsic abilities. It can be found by effects that search for a Swamp or a
  Mountain (e.g. "search your library for a Swamp or Mountain card"), but not by effects
  that specifically require a basic land.
- It has no mana cost and is played as a land (one land play per turn during the
  controller's main phase with an empty stack), not cast.

Enters tapped:
- "This land enters tapped" is a **replacement effect** on entering the battlefield. It
  applies no matter how it enters: land play, "put onto the battlefield" effects,
  blinking, returning from the graveyard, etc.
- It is not optional. If another effect says "enters the battlefield untapped", the
  applicable replacement effects are ordered by the affected player's choice; the
  "enters tapped" effect can still apply unless the other effect explicitly says
  "instead" and wins the ordering. Implement a clear replacement-effect ordering rule.
- The land enters tapped and does not untap until its controller's next untap step
  (unless another effect untaps it).

Intrinsic mana abilities:
- Two separate activated mana abilities: `{T}: Add {B}` and `{T}: Add {R}`. The choice
  of which to activate is made when activating the ability; it is a mana ability, so it
  does not use the stack, cannot be responded to, and resolves immediately.
- The land must be untapped to activate. Summoning sickness does not apply to lands.
- Activating one ability taps the land; the other cannot then be activated until it
  untaps.
- The produced mana is black or red as chosen; it goes into the controller's mana pool
  and is subject to normal pool emptying.

Enter-the-battlefield trigger:
- "When this land enters, surveil 1" is a mandatory triggered ability that triggers each
  time the permanent enters the battlefield (including from a graveyard or exile, and
  each time it is blinked).
- The trigger goes on the stack and resolves after the land is on the battlefield. It
  can be countered by a Stifle effect.
- Surveil 1: look at the top card of your library. You may put it into your graveyard. If
  you do not, it stays on top of your library. Key differences from scry:
  - Only two outcomes: **graveyard** or **leave on top**. Surveil never puts a card on
    the bottom of the library.
  - The choice is made by the player who controls the surveil (the land's controller),
    and the card is hidden from opponents except as required.
  - If the library is empty, surveil 1 does nothing.
  - Putting the card into the graveyard is a real graveyard placement and marks it as
    surveilled this turn (relevant to Eye of Duskmantle); it is not a discard and does
    not trigger "whenever you discard".
  - The card is not revealed unless an effect requires it; the player looks at it.
- The current Scry/Surveil modal is a scry modal that offers bottom placement and does
  not distinguish surveil; it must be split or parameterized so surveil offers only
  top/graveyard.

Choices the seats must expose:
- Human: choose B or R when tapping; choose surveil outcome (top or graveyard); handle
  the tapped entry.
- Bot: tap for the needed color (including holding the land for a later response), and
  make a sensible surveil choice (keep a needed card, bin a useless one). The bot must
  not use the scry bottom option.

Edge cases:
- The land enters from the graveyard via a "play lands from graveyard" effect: it still
  enters tapped and still surveils.
- The land is blinked: it re-enters tapped and surveils again.
- The land enters while an effect says "lands you control enter untapped": the
  replacement ordering decides; implement both effects and let the affected player
  order them.
- Surveilling with an empty library does nothing; the trigger still resolves.
- If the surveilled card is put into the graveyard, it becomes a "surveilled this turn"
  card for Eye of Duskmantle. If it is left on top, it does not.
- The land's mana abilities can be activated in response to spells/abilities because
  they are mana abilities (they do not use the stack), but the land must be untapped.

### Shared primitives needed

- **Existing to reuse:** land play and land-drop counting, `entersTappedInfo`, mana pool
  and `spendMana`, the Scry/Surveil modal shell.
- **Missing:**
  - **Land subtypes granting intrinsic mana abilities** (Swamp/Mountain), including
    searchability by subtype.
  - **Replacement-effect ordering** for "enters tapped".
  - A correct **surveil** resolver (top or graveyard only, no bottom) and per-card
    "surveilled this turn" provenance.
  - **Multiple mana abilities** on one permanent with an activation-time color choice.
  - Triggered ETB resolution on a land (the trigger stack already exists but is not
    wired for lands).

---

## 6. Carrion Locust

- **Name / id:** Carrion Locust — `6759acb8-82c0-479f-86f3-f22ca7a2006c` (BRO, common)
- **Cost / type:** `{2}{B}`; Creature — Insect Horror; 2/1
- **Keywords:** Flying
- **Oracle text:**

  > Flying
  > When this creature enters, exile target card from an opponent's graveyard. If it was
  > a creature card, that player loses 1 life.

### What must be implemented

Characteristics:
- Black 2/1 Insect Horror, mana value 3. Cast at sorcery timing, enters untapped with
  summoning sickness unless haste is granted.
- **Flying** static: it can be blocked only by creatures with flying or reach, and it can
  block only creatures with flying or reach. The combat resolver must enforce this in
  both directions; it is not merely a keyword string.

Enter-the-battlefield trigger:
- "When this creature enters" is a mandatory triggered ability that triggers on any
  entry to the battlefield (cast, reanimate, blink, token copy), not on cast.
- Target: "target card from an opponent's graveyard." This is targeting a **card in a
  graveyard**, not a permanent. Choose one card in any opponent's graveyard when the
  trigger is put on the stack.
  - Any card type is legal: creature, land, instant, sorcery, artifact, enchantment,
    planeswalker, battle. Tokens are not cards and cannot be targeted (they are not in a
    graveyard).
  - Hexproof/shroud/protection on a permanent do not apply to a card in a graveyard;
    effects that say a card can't be targeted or can't be exiled do apply.
  - If no opponent's graveyard contains a card at that moment, the trigger has no legal
    target and is removed; nothing happens.
- If the target leaves the graveyard before resolution (e.g. it is returned to hand or
  reanimated in response), the ability fizzles entirely: no exile and no life loss.
- On resolution: exile the targeted card. Then check whether **it was a creature card**:
  - Use the card's characteristics as they are in the graveyard/exile (printed type
    line; for modal double-faced cards use the front face; for split cards use the whole
    card's types). A card whose type line includes "Creature" is a creature card.
  - A card that was only a creature on the battlefield because of a continuous effect
    (for example an animated artifact) is not a creature card in the graveyard.
  - A Vehicle card is not a creature card unless its type line says Creature.
  - If it was a creature card, **that player** (the card's owner, not necessarily the
    player whose graveyard it was — ordinarily the same, but control effects can matter
    for cards? In a graveyard the owner is the relevant player) loses 1 life.
- The life loss is not damage: it cannot be prevented by damage prevention, does not
  cause lifelink, does not trigger "whenever a source deals damage", and does not
  interact with deathtouch/infect. It is a life-total change.
- The owner loses the life even if the owner is not the player who controlled the
  creature that triggered the ability (the ability's controller can be any player; the
  life loss is always the exiled card's owner).
- The exile is one card; the life loss happens once.

Choices the seats must expose:
- Human: choose which opponent's graveyard card to exile (knowing whether it is a
  creature card), and see the owner's life total change.
- Bot: evaluate graveyard targets (deny recursion vs. chip life), never attempts the
  trigger when no graveyard card exists, and handles fizzling correctly.

Edge cases:
- No opponent has a card in a graveyard: the ETB trigger is removed; no choice and no
  life loss.
- The targeted card is a creature card and is exiled: its owner loses 1 life even if the
  owner is at 1 and the loss causes them to lose the game (state-based action after the
  ability resolves).
- The targeted card is a split card with a creature half: its type line is the combined
  type line; if it includes Creature, it counts. Modal DFC uses the front face.
- The target is exiled in response by another effect: the ability fizzles (the card is no
  longer in the graveyard), and no life is lost.
- The creature enters as a token copy: the copy has the same ETB ability and triggers.
- If the ability is copied (e.g. by a "copy target triggered ability" effect), each copy
  targets independently; the original target may already be exiled, causing the copy to
  have no legal target or fizzle.

### Shared primitives needed

- **Existing to reuse:** ETB trigger core, graveyard zone, exile zone, `cardHasKeyword`.
- **Missing:**
  - **Flying enforcement** in the combat resolver (attack/block legality), not just text.
  - **Targeting cards in a graveyard** (the current targeting is permanent-only).
  - **Card type inspection in a non-battlefield zone**, including modal/split handling.
  - **Owner-based life loss** and the damage-vs-life-loss distinction.
  - **Trigger removal when no legal target** and fizzle when the target becomes illegal.
  - Exile from graveyard as an effect (not as a cost).

---

## 7. Starry-Eyed Skyrider

- **Name / id:** Starry-Eyed Skyrider — `4b3cc15e-1c82-454e-b541-4ab47c44814e` (TDM, uncommon)
- **Cost / type:** `{2}{W}`; Creature — Human Scout; 1/3
- **Keywords:** Flying
- **Oracle text:**

  > Flying
  > Whenever this creature attacks, another target creature you control gains flying
  > until end of turn.
  > Attacking tokens you control have flying.

### What must be implemented

Characteristics:
- White 1/3 Human Scout, mana value 3. Cast at sorcery timing; enters untapped with
  summoning sickness unless haste is granted.
- **Flying** static, enforced as in the combat rules (blocked only by flying/reach; can
  block only flying/reach).

Attack trigger:
- "Whenever this creature attacks" is a mandatory triggered ability. It triggers when
  Starry-Eyed Skyrider is declared as an attacker, and also when it is put onto the
  battlefield attacking (a permanent that enters attacking is attacking and "attacks"
  triggers apply). It does not trigger when it blocks or when it enters the battlefield
  normally.
- The trigger goes on the stack after attackers are declared (and after any "when
  attacks" triggers are put on the stack). It can be responded to and can be countered.
- Target: "another target creature you control." The target must be a creature controlled
  by the attacker's controller other than Starry-Eyed Skyrider itself. It can be tapped
  or untapped, attacking or not, a token or not. It must be a creature at the time the
  trigger is put on the stack.
- If the controller controls no other creature at that moment, there is no legal target
  and the trigger is removed; nothing happens.
- If the target is illegal on resolution (left the battlefield, changed controller,
  stopped being a creature, gained shroud/protection), the ability fizzles; no flying is
  granted.
- On resolution, the target gains **flying until end of turn**. This is a layer 6
  continuous effect with a cleanup-step expiry. It stacks with any other flying grants
  and is redundant if the creature already has flying.
- The grant matters for blocking: it is applied after attackers are declared but before
  blockers are declared, so the target can block (or be blocked) as a flier for that
  combat. If the target was already attacking, flying does not change whether it can be
  blocked by a ground creature? It does: blocking restrictions are checked when blockers
  are declared, so a creature that gains flying before blockers are declared can be
  blocked only by flying/reach.
- If the target leaves and returns, it is a new object and loses the grant; the grant
  does not follow it.

Static ability — "Attacking tokens you control have flying":
- This is a continuous static ability (layer 6) of Starry-Eyed Skyrider. While Starry-Eyed
  Skyrider is on the battlefield, each **token** its controller controls that is
  **attacking** has flying.
- The set is dynamic: a token that starts attacking gains flying; a token that stops
  attacking (end of combat, removed from combat) loses it; a token created attacking
  gains it immediately; a token that enters after attackers are declared but is not
  attacking does not.
- Only tokens are affected; nontoken attackers do not get flying from this ability.
- Only creatures can attack; the ability practically means attacking creature tokens.
- If Starry-Eyed Skyrider leaves the battlefield (dies, is exiled, is bounced, changes
  controller), the grant ends immediately for all affected tokens.
- If Starry-Eyed Skyrider itself is a token (a copy), its own static ability applies to
  itself if it is attacking (it already has flying, so redundant) and to other attacking
  tokens.
- Flying from this ability is applied in the same layer as other flying grants; multiple
  instances are redundant.
- The bot and human must both use this when computing legal blockers and when displaying
  which tokens can block/be blocked.

Choices the seats must expose:
- Human: choose the other creature to grant flying (often the best ground attacker for
  an alpha strike, or a blocker for a surprise block), and see the token flying status in
  combat.
- Bot: choose the grant target, value attacking-token flying, and compute block legality
  from both the static grant and the temporary grant.

Edge cases:
- Starry-Eyed Skyrider attacks alone: the trigger has no legal target and is removed; no
  effect.
- The only other creature is also a token that is attacking: it already has flying from
  the static ability; the grant is redundant.
- The target leaves the battlefield before the trigger resolves: fizzle.
- The target changes controller before resolution: it is no longer "you control," so
  fizzle.
- Starry-Eyed Skyrider is destroyed during combat after attackers are declared: attacking
  tokens immediately lose flying from the static ability. Blockers declared afterward use
  the new state; already-declared blocks are not undone. The temporary grant to the
  chosen creature (until end of turn) is independent of Starry-Eyed Skyrider and
  remains.
- A token stops being a token? Tokens cannot stop being tokens; a token that becomes a
  copy of something is still a token.
- A token is attacking but is also a noncreature (impossible under normal rules); the
  ability only grants to attacking permanents, which are creatures.

### Shared primitives needed

- **Existing to reuse:** attack declaration, token detection, `cardHasKeyword` for
  flying, basic combat.
- **Missing:**
  - **Flying enforcement** in both attack and block directions.
  - **Attack triggers** in the shared trigger system.
  - **"Another target creature you control"** filter and resolution re-check.
  - **Until-end-of-turn keyword grant**.
  - A **dynamic static mass grant** conditioned on (a) subtype/token status, (b)
    controller, and (c) attacking state, re-evaluated continuously.
  - Token identification for the static ability and correct "attacking" state tracking.

---

## 8. Eye of Duskmantle

- **Name / id:** Eye of Duskmantle — `905fa4ed-e496-43d8-9c4a-38e85d9b7651` (MKC, rare)
- **Cost / type:** `{5}{B}{B}`; Creature — Eye; 3/8
- **Keywords:** Flying, Lifelink
- **Oracle text:**

  > Flying, lifelink
  > You may play lands and cast spells from among cards in your graveyard you've
  > surveilled this turn. If you cast a spell this way, you pay life equal to its mana
  > value rather than paying its mana cost.

### What must be implemented

Characteristics:
- Black 3/8 Eye, mana value 7. Cast at sorcery timing; enters untapped with summoning
  sickness unless haste is granted.
- **Flying** static: combat evasion, enforced in both directions.
- **Lifelink** static: all damage dealt by Eye causes its controller to gain that much
  life, in combat and outside it. Multiple instances are redundant.

Static permission ability:
- "You may play lands and cast spells from among cards in your graveyard you've
  surveilled this turn" is a static ability that grants a permission while Eye is on the
  battlefield (and functioning). It does not use the stack and cannot be responded to.
- "You" is Eye's current controller. If Eye changes controller, the new controller gets
  the permission and the old controller loses it.
- The permission is limited to cards in **your** graveyard that **you have surveilled
  this turn**:
  - Record, per card and per turn, that a surveil instruction controlled by that player
    put the card into that player's graveyard. The marker is created when surveil
    resolves and the player chooses "put it into the graveyard." Leaving the card on top
    of the library creates no marker.
  - The marker is tied to the card object that surveil put into the graveyard. If that
    card leaves the graveyard and later returns the same turn, it is a new object and is
    not "a card you've surveilled this turn" for the permission; it must be surveilled
    again. (Flag this for rules verification; the implementation should track zone-change
    identity, not just the card name/id.)
  - A card surveilled by another player (or by a surveil instruction controlled by
    another player) is not eligible, even if it ends up in your graveyard.
  - The marker expires at end of turn (cleanup), when the card leaves the graveyard, or
    when it is cast/played.
- Land permission:
  - You may **play** a land card from that set. Normal land-play rules still apply: it
    is your main phase, the stack is empty, you have not used your land drop this turn,
    and the card is a land card. Playing it does not use the stack; it enters the
    battlefield (subject to its own enters-tapped/enters triggers). It counts as your
    land play for the turn.
  - If the land is a modal double-faced card, you play the front face (the land face) if
    the front face is a land; the permission applies only if the card is a land card in
    the graveyard.
- Spell permission:
  - You may **cast** a spell card from that set, following all normal timing rules for
    that card: sorceries and creature/artifact/enchantment/planeswalker spells only
    during your main phase with an empty stack; instants any time you have priority.
    The permission does not grant flash.
  - Casting from the graveyard moves the card to the stack, then to its owner's
    graveyard (or exile/battlefield as the spell resolves). It leaves the graveyard as
    part of casting.
  - If another effect says you can't cast spells from graveyards, that restriction wins.
  - If the card has an additional cost, it must still be paid. If it has optional
    additional costs (kicker, etc.), they may be paid.
- Alternative cost:
  - "If you cast a spell this way, you pay life equal to its mana value rather than
    paying its mana cost." This is an **alternative cost** that replaces the mana cost.
  - The life payment is part of casting the spell (before it is put on the stack); it
    cannot be responded to, and it is not damage. It cannot be prevented by damage
    prevention or replaced by "instead of paying life" effects unless those effects
    explicitly apply to paying life as a cost.
  - Mana value is computed from the card's mana cost as it exists in the graveyard. For
    an `{X}` spell, X is 0 because you are not paying the mana cost (a spell cast without
    paying its mana cost has X = 0), so the life payment is the mana value with X = 0.
    For split cards, use the combined mana value; for modal DFCs, the front face.
  - You must be able to pay the life: the rules require a life total at least equal to
    the amount (a player cannot pay more life than they have). Paying to 0 or below
    causes a state-based loss after the cost is paid; the spell is still cast.
  - Colored mana requirements are irrelevant to this alternative cost; you pay only
    life, not mana.
  - If the spell is countered, the life is not refunded.
  - The alternative cost applies only to spells cast via this permission. A spell cast
    from hand or another zone pays its normal mana cost.
  - A spell **copy** is not cast and pays no life; copies use the original's
    characteristics.
- Eye must be on the battlefield and under your control at the moment you play the land
  or cast the spell. If Eye leaves after the spell is cast, the spell still resolves
  normally.
- The permission does not let you play a land or cast a spell that is in your graveyard
  but was not surveilled this turn, even if it was put there by another effect.

Choices the seats must expose:
- Human: see which graveyard cards are highlighted as surveilled this turn; choose to
  play a land (respecting the land drop) or cast a spell (respecting timing); confirm the
  life payment instead of mana; see the life total change.
- Bot: identify eligible surveilled cards, decide whether to deploy them, respect timing
  and the land drop, and pay life rather than mana. The bot must not treat the
  permission as "cast anything from the graveyard."

Edge cases:
- A card surveilled this turn but then returned to hand and discarded back to the
  graveyard: it is no longer the object that was surveilled; not eligible. (If the rules
  team determines the marker follows the card, invert this; the key is to track object
  identity consistently and document the choice.)
- A card surveilled this turn, then exiled and returned to the graveyard: same as above;
  new object, not eligible.
- A land surveilled this turn: playing it uses the land drop; if the land drop was
  already used, it can't be played.
- A spell with `{X}`: X = 0; life payment is the base mana value. If the card has an
  additional cost with `{X}`, X is chosen normally for that cost; the alternative cost
  replaces only the mana cost.
- A spell with no mana cost (e.g. a suspend card with no mana cost) cannot normally be
  cast; the permission does not create a mana cost, and the alternative cost is based on
  mana value 0. Verify: a card with no mana cost still cannot be cast unless another
  effect allows it; this permission allows casting it, and the life payment is 0. (Rules
  check required; implement the general alternative-cost rule and document the
  no-mana-cost case.)
- Eye is destroyed in response to you casting a spell from the graveyard: the spell
  still resolves; the permission was checked at cast time.
- Eye is blinked after you surveil: the surveilled markers are per player and per turn,
  not per Eye; the new Eye still grants the permission for those cards.
- Multiple Eyes: the permission is redundant; each grants it.
- You surveil a card and then Eye enters later the same turn: the card is eligible,
  because the marker is "you've surveilled this turn," not "while Eye was on the
  battlefield."
- The surveilled card is a creature with flash? It can be cast at instant timing via its
  own flash, not via the permission.

### Shared primitives needed

- **Existing to reuse:** flying/lifelink text matching, instant/sorcery timing checks,
  land-drop counter, graveyard zone, mana pool (but the alternative cost bypasses it).
- **Missing:**
  - **Per-card, per-turn surveil provenance** tied to the object and the surveilling
    player.
  - **Play/cast permission from graveyard** integrated with the normal legality checks
    (timing, land drop, restrictions).
  - **Alternative cost "pay life instead of mana cost"** with mana-value computation,
    life-total check, and no mana payment.
  - **Cast-from-graveyard zone movement** and its interaction with replacement effects.
  - **Continuous permission tied to a source permanent's presence/control**.
  - **Flying and lifelink enforcement** for the body.

---

## 9. Traitor's Roar

- **Name / id:** Traitor's Roar — `751e2700-6425-45b8-b026-8c78098f08b2` (SHM, common)
- **Cost / type:** `{4}{B/R}`; Sorcery; black and red (hybrid)
- **Keywords:** Conspire
- **Oracle text:**

  > Tap target untapped creature. It deals damage equal to its power to its controller.
  > Conspire (As you cast this spell, you may tap two untapped creatures you control
  > that share a color with it. When you do, copy it and you may choose a new target for
  > the copy.)

### What must be implemented

Characteristics:
- Sorcery, mana value 5, color black and red. The `{B/R}` hybrid pip may be paid with
  one black or one red mana; the card is both colors. Cast only during the controller's
  main phase with an empty stack.

Primary effect:
- Target: "target untapped creature." Choose one creature that is untapped at the time
  targets are chosen. It may be controlled by any player, including the caster; it may
  be a token.
- The target must still be an untapped creature on resolution. If it becomes tapped in
  response (including by the conspire cost, see below), or leaves the battlefield, or
  stops being a creature, the spell fizzles entirely: no tap and no damage.
- On resolution, in order:
  1. Tap the target. If it is somehow already tapped at resolution, the target is
     illegal and the spell fizzles (no damage). The tap is not a cost; it happens as the
     spell resolves. "When ~ becomes tapped" triggers fire and wait on the stack.
  2. The target deals damage equal to **its power** to **its controller**.
     - Determine power at resolution, including all continuous effects and counters. If
       power is negative, the damage amount is 0 (damage can't be negative).
     - "Its controller" is the controller of the creature at resolution, not the
       controller at cast time. If control changed, the new controller takes the damage.
     - The damage is dealt **by the creature**, so the creature's characteristics
       matter: deathtouch makes any amount lethal to creatures (not to players), lifelink
       causes its controller to gain that much life, infect causes poison counters to
       players / -1/-1 counters to creatures, wither causes -1/-1 counters to creatures,
       and "damage can't be prevented" effects apply. Damage to a player is life loss (or
       poison with infect), not a "lose life" effect.
     - If the creature's controller is also the damaged player, they lose the life and
       (with lifelink) gain it back; with infect they get poison counters instead.
     - The damage happens once, even if the creature has double strike (double strike
       only affects combat damage).
  3. If the creature dies from the damage it dealt to itself, that is a normal death:
     dies triggers fire, and the commander replacement effect applies if relevant.
- The spell does not target the player; the player is determined by the creature's
  controller.

Conspire:
- Conspire is a keyword ability with an optional additional cost and a linked copy
  effect. As the spell is cast, the caster may choose to pay the additional cost: tap two
  **untapped creatures they control that each share a color with the spell.**
  - Traitor's Roar is black and red. Each of the two creatures must share at least one
    color with it: a black creature, a red creature, or a black-and-red creature
    qualifies; a white, blue, or green creature does not. The two creatures need not
    share a color with each other.
  - The two creatures must be distinct, untapped, and controlled by the caster at the
    time the cost is paid. They may be summoning-sick (tapping as a cost is not a `{T}`
    activated ability, so summoning sickness does not prevent it). They may be tokens.
  - If the caster cannot choose two legal creatures, conspire cannot be used; the spell
    can still be cast normally.
  - The tap is a cost: it happens before the spell is put on the stack, cannot be
    responded to, and does not use the stack. The tapped creatures stay tapped even if
    the spell is countered.
  - The cost may tap the spell's own target. If it does, the target is tapped as the
    spell is cast; the spell will fizzle on resolution because the target is no longer an
    untapped creature. This is legal but usually a mistake, and the copy may choose a
    different target.
- If the cost is paid, the conspire ability creates a **copy of the spell** on the stack
  (above the original, so the copy resolves first). The copy:
  - Is not cast; it is a copy. "Whenever you cast" abilities do not trigger for it;
    "whenever you cast or copy" abilities do.
  - Has the same targets as the original unless the caster chooses new targets for the
    copy. New targets must be legal; the caster may leave some or all targets unchanged.
  - If a target of the copy is illegal on resolution, the copy fizzles.
  - Conspire does not trigger again for the copy (it was not cast and no cost was paid
    for it).
  - The copy's controller is the caster. The copy resolves and ceases to exist.
- If the original spell is countered, the copy still resolves (it is an independent
  object on the stack). If the copy is countered, the original still resolves.
- The copy is created by a triggered ability that triggers when the additional cost is
  paid; it goes on the stack above the original. In practice, model it as "on cast, if
  conspire cost paid, push a copy with optional new targets."

Choices the seats must expose:
- Human: choose the untapped creature to tap/damage (possibly your own, though usually
  an opponent's); choose whether to conspire and which two creatures to tap; choose new
  targets for the copy; see the copy on the stack and resolve it separately.
- Bot: evaluate the damage output and deathtouch/lifelink interactions; decide whether
  conspiring (tapping two creatures) is worth a second copy; choose targets that are
  untapped and legal, and a new target for the copy when the original target is tapped
  by the cost or becomes illegal.

Edge cases:
- The target becomes tapped in response to the spell: the spell fizzles; no damage.
- The target is tapped as part of the conspire cost: the original spell fizzles on
  resolution; the copy can target a different (still untapped) creature. If the copy
  keeps the same target, it also fizzles.
- The target is a 0-power creature: it deals 0 damage; no life change. The tap still
  happens.
- The target has negative power: it deals 0 damage.
- The target has deathtouch: the damage is lethal to the player only in the sense of
  life loss, not "destroy"; deathtouch does not make a player lose the game at 1 life
  beyond the damage.
- The target has infect: the damage to its controller is poison counters, not life loss.
- The target's controller is the caster: the caster takes their own creature's power as
  damage; lifelink on the creature gives life back to the same player.
- The creature's power changes after the tap but before damage (no player gets priority
  mid-resolution): use the power at the moment damage is dealt, which is the same
  resolution; no window for response between tap and damage.
- The creature dies from the damage (e.g. it has power greater than its toughness? Damage
  dealt to its controller does not damage the creature; it only dies if some other effect
  causes it to. Do not apply the damage to the creature.)
- Conspire with two creatures that share a color only with each other but not with the
  spell: illegal; the spell is black and red, so each must be black or red.
- Conspire after the spell's target is already illegal (e.g. cast targeting a tapped
  creature): the spell couldn't be cast legally in the first place; enforce target
  legality at cast.

### Shared primitives needed

- **Existing to reuse:** sorcery timing, `getEffectiveCreaturePower`, mana/hybrid
  payment, tap state, basic damage application (but not source-keyword application).
- **Missing:**
  - **"Target untapped creature"** filter and resolution re-check.
  - **Tap as an effect** distinct from tapping as a cost.
  - **Power-based damage to a player** dealt by the creature, with deathtouch/lifelink/
    infect/wither semantics and correct source/controller.
  - **Optional additional cost** with tapping two creatures (conspire), including color
    matching for a multicolor spell.
  - **Spell copying on the stack** with optional new targets, copy-not-cast semantics,
    and LIFO ordering.
  - **Color identity of hybrid cards** for "shares a color" checks.
  - **Damage-to-player vs. lose-life** distinction.

---

## 10. Thrumming Hivepool

- **Name / id:** Thrumming Hivepool — `85caf659-7b43-462e-a342-34703d46eb57` (EOE, rare)
- **Cost / type:** `{6}`; Artifact; colorless
- **Keywords:** Affinity
- **Oracle text:**

  > Affinity for Slivers (This spell costs {1} less to cast for each Sliver you control.)
  > Slivers you control have double strike and haste.
  > At the beginning of your upkeep, create two 1/1 colorless Sliver creature tokens.

### What must be implemented

Characteristics:
- Colorless artifact, mana value 6. Cast at sorcery timing for `{6}` (generic only). It is
  not a creature, does not attack or block, and has no P/T.

Affinity for Slivers:
- "Affinity for Slivers" is a static cost-reduction ability: "This spell costs {1} less
  to cast for each Sliver you control."
- Count all **permanents you control with the Sliver subtype** at the time the total cost
  is determined (while casting). This includes Sliver creatures, Sliver tokens, and any
  other permanent that happens to have the Sliver subtype. It does not include Slivers
  controlled by other players, and it does not include Thrumming Hivepool itself (it is
  an Artifact, not a Sliver).
- The reduction applies to the generic portion only. With `{6}`, the cost becomes
  `{6-N}` where N is the number of Slivers you control; if N ≥ 6, the cost is `{0}`. The
  cost cannot become negative and no mana is refunded.
- Apply affinity together with any other cost increases/reductions; reductions apply to
  the generic portion and the final total is floored at 0 per component.
- The count is locked when the spell is cast; Slivers that enter or leave after casting
  do not change the cost already paid.
- The human needs the reduced cost shown and payable; the bot must compute the same
  reduction from its own battlefield, not a fixed cost.

Static ability — Slivers you control have double strike and haste:
- Continuous static ability (layer 6, ability grant) applying to every permanent its
  controller controls with the **Sliver** subtype, including:
  - Sliver creatures already on the battlefield,
  - Sliver tokens created by this card or any other source,
  - Sliver creatures that enter later or come under that player's control later.
- The set is dynamic: it updates as Slivers enter/leave/change control. If Thrumming
  Hivepool leaves the battlefield (or stops being on the battlefield, e.g. is exiled or
  bounced), the grants end immediately. If it changes controller, the new controller's
  Slivers get the grants and the old controller's do not.
- **Double strike**: the Sliver deals combat damage in both the first-strike damage step
  and the regular combat damage step. It is not the same as first strike. The combat
  engine must:
  - run a first-strike damage step whenever any attacker/blocker has first strike or
    double strike;
  - let double-strike creatures deal damage in both steps;
  - apply state-based actions between the steps, so a creature killed in the
    first-strike step (and lacking double strike) does not deal regular damage, while a
    double-strike creature that survives deals again;
  - apply trample, deathtouch, lifelink, and damage prevention per step;
  - treat multiple instances of double strike as redundant.
- **Haste**: the Sliver can attack and use `{T}` activated abilities the turn it comes
  under its controller's control, ignoring summoning sickness. If it loses haste later
  while still summoning-sick, the restriction applies again.
- The abilities granted are copiable characteristics of the Sliver while the grant
  applies; a copy of a Sliver made while Hivepool is on the battlefield (and the copy is
  a Sliver) also gets them from the static ability independently.
- Thrumming Hivepool itself is not a Sliver and does not grant itself double strike or
  haste (it has no P/T and doesn't attack anyway).

Upkeep trigger:
- "At the beginning of your upkeep" is a triggered ability that triggers at the beginning
  of the upkeep of the player who controls Thrumming Hivepool at that time. "Your" refers
  to the controller; if control changed before upkeep, the new controller gets the
  trigger.
- It triggers once per Hivepool per upkeep; multiple Hivepools each trigger separately.
- If Hivepool entered after the beginning of the upkeep, it does not trigger that turn.
- The trigger goes on the stack at the beginning of upkeep and can be responded to or
  countered (e.g. Stifle). On resolution, create **two 1/1 colorless Sliver creature
  tokens**. Each token:
  - is colorless (no color),
  - is a creature with the Sliver subtype,
  - has power 1 and toughness 1,
  - has no mana cost, mana value 0,
  - has no printed abilities; it gains double strike and haste from Hivepool's static
    ability if Hivepool is still on the battlefield under that player's control at the
    time the tokens are on the battlefield.
- The two tokens enter simultaneously (one event). ETB triggers see both. They are
  separate objects.
- If Hivepool leaves the battlefield in response to the trigger, the trigger still
  resolves and creates the tokens (a triggered ability on the stack is independent of its
  source); the tokens will not have double strike/haste from Hivepool because Hivepool is
  gone. They have summoning sickness and no evergreen abilities.
- If Hivepool is phased out at the beginning of upkeep, it is treated as not on the
  battlefield and does not trigger.
- If the trigger is countered, no tokens.
- The tokens are Slivers, so they also increase the affinity count for any future
  Thrumming Hivepool cast (they are permanents you control with the Sliver subtype).

Choices the seats must expose:
- Human: see the reduced casting cost, cast it; see double strike/haste applied to
  Slivers; at upkeep, get the two tokens; use the tokens with the granted abilities.
- Bot: compute affinity from its own Sliver count, pay the reduced cost; evaluate
  double-strike combat (two damage steps, first-strike interactions); use haste for
  immediate attacks/activations; create and use the upkeep tokens.

Edge cases:
- Affinity count includes Sliver tokens and noncreature Slivers; it excludes Hivepool
  itself and opponent Slivers.
- Affinity reduces only generic mana; a hypothetical colored cost would still be
  required. With only `{6}`, enough Slivers make it free.
- A Sliver that enters after Hivepool with summoning sickness can attack immediately due
  to haste, and can use `{T}` abilities immediately.
- A Sliver that gains double strike and already has first strike: double strike is
  redundant with first strike; it still deals damage in both steps.
- A double-strike creature blocked by a creature without first strike: the blocker deals
  damage only in the regular step, while the double-striker deals in both; if the blocker
  dies in the first-strike step, it does not deal regular damage (unless it has double
  strike).
- Two Hivepools: each triggers at upkeep, creating four tokens total; the static grants
  are redundant; affinity counts all Slivers including the tokens.
- Hivepool is destroyed in response to its upkeep trigger: the tokens still appear, but
  without double strike/haste.
- Hivepool is a copy (e.g. a copy artifact that is a Sliver? if it copies Hivepool it is
  an artifact, not a Sliver): it still has the abilities if the copy has them; it is not
  a Sliver for its own affinity/static unless its type line says so.
- Token creation with Hivepool under a different controller than the one who cast it:
  the current controller gets the upkeep trigger and the tokens; the static ability
  applies to that controller's Slivers.

### Shared primitives needed

- **Existing to reuse:** mana payment, artifact/permanent handling, upkeep phase hooks
  (`parsePhaseTriggers` is text-based and insufficient), token creation skeleton, keyword
  text matching.
- **Missing:**
  - **Cost reduction / affinity** with a live subtype count and generic-only reduction.
  - **Double strike** and a real **first-strike combat damage step** with state-based
    actions between steps.
  - **Haste enforcement** (attack and `{T}` activation) and its loss.
  - **Subtype-based static grants** ("Slivers you control") that update dynamically with
    control/zone changes.
  - **Arbitrary colorless token construction** (1/1 colorless Sliver).
  - A **proper upkeep trigger** for permanents, independent of source after triggering.
  - **Sliver subtype counting** for both cost reduction and static grants.

---

## Slice summary

Ten cards, ten distinct gaps beyond the current table/bot approximations:

- Cast-time cost machinery: optional additional cost (Deadly Cover-Up), conspire
  (Traitor's Roar), affinity (Thrumming Hivepool), alternative life cost (Eye of
  Duskmantle).
- Continuous effects with durations and source links: Blessed Defiance, Spider-Woman,
  Starry-Eyed Skyrider, Thrumming Hivepool.
- Graveyard interactions: Deadly Cover-Up (exile/search), Carrion Locust (target/exile),
  Eye of Duskmantle (surveilled-this-turn permission).
- Tokens with real characteristics and abilities: Ozox (legendary recursive token),
  Blessed Defiance (Spirit), Thrumming Hivepool (colorless Slivers).
- Combat engine gaps: flying enforcement (Carrion Locust, Starry-Eyed Skyrider), double
  strike/first-strike step (Thrumming Hivepool).
- Spell copies on the stack (Traitor's Roar).
- Replacement effects (Raucous Theater enters tapped) and correct surveil (Raucous
  Theater, Eye of Duskmantle).

No implementation was written; this file is the audit only.
