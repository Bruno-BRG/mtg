# Batch 9 — Slice 04 audit (data rows 831–840)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human seat (**H**) and
the bot seat (**B**). An audit is not an implementation and must never be counted as
one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 831–840 excluding
  the header (batch 9, slice 4). Exactly these ten rows, no neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, CMC, type line, Oracle text, colors, color identity,
  P/T, rarity, set and keywords were read from that table by `scryfall_id`.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.

Rows covered:

| row | name | scryfall_id | printing |
| --- | --- | --- | --- |
| 831 | Fell the Profane // Fell Mire | `a3cb782d-c459-468d-9779-9b5669abc337` | MH3 244, uncommon |
| 832 | Repulsor Rays | `a47c9cb7-1b7d-4e89-8d4a-79dc515ac858` | MSC 854, common |
| 833 | Grey Host Reinforcements | `7d72498c-7ac0-41f7-8f8a-47fda31d99e5` | LTC 14, rare |
| 834 | Lich's Relic | `b105511d-5022-4a84-b6ce-4bb433e93a62` | FRA 57, rare |
| 835 | Soultether Golem | `6efa61f0-c7bd-49e2-9d66-bf15ad0e9d03` | FUT 164, uncommon |
| 836 | Mobile Fort | `5f642246-5b2a-46a6-9236-524a297d7608` | USG 303, uncommon |
| 837 | Kor Skyfisher | `d7501662-1216-4e08-bd2b-e0a459057942` | MM3 11, common |
| 838 | Alter Reality | `64cd68be-6e6a-4577-8465-a892463b6d6c` | TOR 22, rare |
| 839 | Power Plant Worker | `99965310-e4bd-40d9-80f5-3fd1754c61c5` | BRO 241, common |
| 840 | Crested Sunmare | `732fa4c9-11da-4bdb-96af-aa37c74be25f` | HOU 6, mythic |

## Shared primitive inventory (what exists today)

Observed in this tree; "Existing" is reusable, "Partial" is a card- or seat-specific
approximation, "Missing" must be built once and shared by both seats.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed`, `canPayMana`/`spendMana`, `getManaCostTotal` handle the
    printed fixed costs and spend colored/generic mana. They do not model arbitrary
    activated-ability costs or payments made during resolution.
  - `cardHasKeyword` is a text/keyword-column matcher (Flying, Deathtouch, Lifelink,
    Infect, Devoid). It detects strings but does not enforce keyword behavior.
  - `getEffectiveCreaturePower(card, counters)` adds a single numeric `counters` field.
    There is no typed counter store, so time, +1/+1, -1/-1, charge and poison counters
    cannot coexist on one object without ambiguity.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`, `isInstantSpeed`, `isPermanentCard`,
    `isEquipment`, `isPlaneswalker`, `isTokenCard`. `entersTappedInfo` is a text
    heuristic, not a replacement-effect pipeline; there is no entry-replacement
    pipeline at all.
  - `parsePhaseTriggers` (upkeep/end; draw/life/scry/etc. only) and `parseCardEffects`
    (text tagger, not a resolver). `getTargetingSpec` is destroy/exile/bounce/damage to
    permanents only; no graveyard targets, no player targets, no spell targets, no
    "attacking"/"creature-only" filter, no non-targeted choices.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`,
  `trigger-stack`. `equipment` has `parseEquipCost`, `getEquipmentProfile`,
  `getAttachedEquipment`, `getEquippedGrants`, `getGrantsForCreature`,
  `isEquipTimingLegal` (attach/grants/timing only). `trigger-stack` models APNAP
  ordering of pending triggers but not targeting, intervening-if rechecks or copies.
- Table layer `resources/js/pages/Tables/Show.tsx` — zones, `applyEffectsBatch`,
  `ScryModal` (reorder only), `LibrarySearchModal`, a combat resolver that reads
  `lifelink`/`deathtouch` textually. Counters are one numeric field per permanent reused
  as loyalty/+1/+1. There is a `poison` seat stat and 10-poison loss in `botEngine.ts`.
  No typed counters, no -1/-1 counters, no replacement-effect layer, no stack copy
  object, no "activated ability" event bus, no text-change layer, no zone-face model.
- `resources/js/lib/botEngine.ts` — per-opponent zones, colored pool, narrow custom
  events, keyword checks through `hasKeyword` heuristics, no ward, no vanishing, no
  time counters, no once-per-turn activation accounting, no "gained life this turn"
  tracker, no name-based creature conditions, no defender-override permission.

Cross-slice gaps that block most of these ten cards: modal double-faced cards; typed
counters; entry replacement effects; continuous-effect durations and timestamps;
activated-ability accounting and costs; reflexive triggers; spell/permanent
text-changing; flashback; ward; indestructible enforcement; token creation; and a
per-player life-gain event flag. None of these exist as shared resolvers today.

---

## 831. Fell the Profane // Fell Mire

- **scryfall_id:** `a3cb782d-c459-468d-9779-9b5669abc337`
- **Printing:** MH3 244, uncommon
- **Layout:** modal double-faced card (MDFC) — front **Fell the Profane** (Instant),
  back **Fell Mire** (Land). Not a split card and not an adventure.
- **Cost / CMC:** front `{2}{B}{B}` / 4; back none / 0
- **Type line:** Instant // Land
- **Colors / identity:** front black; back colorless (a land with no mana cost) /
  color identity `B`
- **Oracle text (front):**

> Destroy target creature or planeswalker.

- **Oracle text (back):**

> As this land enters, you may pay 3 life. If you don't, it enters tapped.
> {T}: Add {B}.

### Face and zone model (resolve before either face)

1. **MDFC, one physical card (CR 712).** It has two faces but is one object. It cannot
   be both faces at once, and it cannot be cast as one face and played as the other in
   the same action.
2. **Front face only outside the battlefield/stack (CR 712.4b).** In hand, library,
   graveyard, exile and command zone it has only Fell the Profane's characteristics: a
   black instant named Fell the Profane with mana cost `{2}{B}{B}`. The land face does
   not exist in those zones.
3. **On the stack:** only the front face (the instant). **On the battlefield:** only the
   face that is up (Fell Mire if it was played as a land).
4. **Playing the back face from hand.** The controller may either (a) cast the front
   face for `{2}{B}{B}`, or (b) play the back face as their land play for the turn. The
   back face is never "cast"; playing it is a special action that does not use the
   stack and cannot be responded to. This special permission exists because only the
   front face's characteristics exist in hand.
5. **Name/legality.** The card's deck and registration name is the combined
   `Fell the Profane // Fell Mire`; deck color identity is `B` (union of the faces).
   In-play name matching follows the face that exists in the current zone: on the
   stack/battlefield it is the face's name, elsewhere it is the front face's name/name
   the card is referred to by.
6. **Copy effects** copy the face that is up. A copy of the land face is a land with
   the same "as this land enters" replacement; a copy of the instant face is an
   instant.

### Front face — Fell the Profane

1. **Instant.** Cast any time the caster has priority, including in response to
   another spell or ability.
2. **One target: creature or planeswalker.** Not a battle, not a player, not a land,
   artifact, enchantment or other permanent that is not a creature/planeswalker. Any
   controller's permanent is a legal choice; the card has no "you don't control"
   restriction.
3. **Targeting restrictions.** Hexproof/shroud and "can't be targeted" block it.
   Protection from black applies because the spell is black (a red/black/white
   source-quality clause): the creature cannot be targeted while it has protection from
   black, and if it gains protection after being targeted the target becomes illegal at
   resolution. Ward triggers (see the ward primitive).
4. **Resolution: destroy.** Destruction (CR 701.7), not sacrifice. Indestructible
   prevents it; regeneration replaces it; "can't be destroyed" prevents it. The
   creature need not take damage and toughness is irrelevant. Destroying may fire
   dies/leaves-the-battlefield triggers.
5. **Illegal target on resolution.** If the target has left the battlefield, stopped
   being a creature/planeswalker, or gained protection, the spell does nothing. With a
   single target, the spell does not resolve (it is countered by game rules / fizzles).
6. **Color/countering.** It is a black spell; effects that counter black spells or
   trigger on casting a black spell see it. No alternative or optional costs.
7. **No modal choice on the front.** There is no "choose one"; the only choice is the
   target.

### Back face — Fell Mire

1. **Land, no basic land types.** It is not a Swamp and has no land types, so effects
   that search for a "Swamp" or a basic land cannot find it. It is colorless.
2. **"As this land enters, you may pay 3 life. If you don't, it enters tapped."** This is
   a **replacement effect** (CR 614), not a triggered ability: it is applied as the
   permanent enters, uses no stack, cannot be responded to or Stifled, and applies on
   every entry path (land drop, put onto the battlefield from hand/library/graveyard/
   exile by an effect, and copies of the land face). The controller of the permanent
   makes the choice as it enters.
3. **Paying life.** It is a life payment, not life loss, so "whenever you lose life"
   does not trigger. A player cannot pay more life than their life total: at 2 life the
   player cannot pay 3 and the land must enter tapped. At exactly 3 life the payment is
   legal and the player goes to 0 and loses as a state-based action (unless something
   intervenes).
4. **If paid, it enters untapped; if not, tapped.** It composes with other entry
   replacement effects ("enters tapped"/"enters untapped") by timestamp/order chosen by
   the permanent's controller; it must not be hard-coded as "this name is tapped."
5. **`{T}: Add {B}`** is a mana ability: it uses no stack, resolves immediately, and
   adds one black mana. It is usable the turn the land enters if the land is untapped;
   lands have no summoning sickness.
6. **Color.** A land with no mana cost is colorless on the battlefield; color identity
   `B` matters only for deck construction.

### Edge cases

- Playing the back face as the land drop is legal even though the front face is an
  instant; the controller chooses which face to play.
- The card in a graveyard is the front face only; it cannot be played as a land from
  the graveyard and has no flashback.
- Paying 3 life at 2 life is illegal; the land enters tapped.
- Paying 3 life at 3 life is legal; the player loses at the next state-based check.
- Another effect puts the land onto the battlefield tapped: the "as enters" choice
  still happens; ordering with the other effect is chosen by the controller.
- It is put onto the battlefield untapped by an effect while the controller declines to
  pay: it still enters tapped (this replacement applies last if the controller orders
  it so; the engine must apply the card's own replacement, not assume the other
  effect wins).
- Mill/exile/counter: only the front face exists in those zones.
- A copy of the land face also asks to pay 3 life as it enters.
- Destroying Fell Mire: it is a land, so only land-capable destruction works. It is not
  a creature.
- No extra land plays unless another effect grants one; the back face still consumes
  the turn's land play.
- If the front face is cast and the spell is countered, the card goes to the graveyard
  as the front face.

### Shared primitives needed

- **[new]** MDFC model: per-face characteristics by zone, front-face-only outside the
  battlefield/stack, play-back-face-from-hand special action, single physical-card
  identity for deck/name checks.
- **[new]** entry replacement pipeline with an optional life payment ("as enters, you
  may pay N life") that composes with other enters-tapped/untapped replacements.
- **[new]** destroy effect with regeneration/indestructible and targeting restrictions,
  including "creature or planeswalker" and protection/ward.
- **[partial]** fixed mana exists; needs a land `{T}: Add {B}` source wired for both
  seats and a land-play action that can select the back face.
- **[new]** shared H/B decision plumbing for "cast the instant vs. play the land" using
  the same legality and resource engine.

---

## 832. Repulsor Rays

- **scryfall_id:** `a47c9cb7-1b7d-4e89-8d4a-79dc515ac858`
- **Printing:** MSC 854, common
- **Cost / CMC:** `{R}` / 1
- **Type line:** Sorcery
- **Colors / identity:** red / `R`
- **Oracle text:**

> Repulsor Rays deals 3 damage to target creature.

### Abilities, triggers, statics and choices

1. **Sorcery timing.** It can be cast only during its controller's main phase while the
   stack is empty (or whenever an effect explicitly allows sorcery-speed casting). It
   cannot be cast in response, during combat, or on another player's turn without such
   an effect.
2. **One target: creature.** Any creature, including one the caster controls. It cannot
   target a planeswalker, battle, player or noncreature permanent.
3. **Targeting restrictions.** Hexproof/shroud and "can't be targeted" block it. Ward
   triggers (opponent's spell targeting their warded creature). Protection from red
   matters because the spell is red: it prevents targeting and, if gained later, makes
   the target illegal at resolution.
4. **Resolution: 3 damage.** The spell deals 3 damage to the creature as one damage
   event. Damage is marked on the creature and reduces its effective toughness for
   state-based actions; a creature with toughness 3 or less is put into its owner's
   graveyard (destroyed by lethal damage, not by a "destroy" effect) unless
   indestructible. Damage remains marked until the cleanup step.
5. **Prevention/replacement.** Damage prevention shields and "if a source would deal
   damage, it deals that much damage plus/minus" replacements apply to the 3. If all
   damage is prevented, the creature is not dealt damage and "when dealt damage"
   triggers do not fire.
6. **Indestructible.** Damage is still marked; the creature is not destroyed by lethal
   damage, but the damage stays and matters if indestructible is later lost before
   cleanup.
7. **No keyword granting.** The source is a sorcery, not a creature: it has no
   deathtouch, lifelink, infect or wither, so the damage is ordinary damage (not -1/-1
   counters) and the caster gains no life.
8. **Illegal target on resolution.** If the creature has left the battlefield or is
   otherwise an illegal target, the spell does nothing (single target → fizzles). If it
   gained protection after targeting, the target is illegal.
9. **Color triggers.** It is a red spell; effects that trigger on red spells or on
   casting a spell see it.
10. **No choices beyond the target.** No X, no modes, no kicker, no optional cost.

### Edge cases

- Targeting the caster's own creature is legal; it can be used to trigger enrage or
  "when dealt damage" abilities.
- A creature with 4+ toughness survives with 3 damage marked; if it later loses
  toughness before cleanup (e.g., -1/-1 counter), state-based actions can kill it.
- A regeneration shield replaces the lethal-damage destruction; the damage is still
  marked and the shield is used up.
- Indestructible: survives, damage marked, no regeneration needed.
- Damage prevention ("prevent the next 3 damage") makes the damage 0; no damage event
  for triggers that require damage.
- Damage doubling/tripling replacements apply before prevention ordering chosen by the
  affected player/controller as the rules require.
- A token creature that dies ceases to exist; it is not in the graveyard.
- The target can be a creature that is also a planeswalker (e.g., a battle? no — a
  permanent that is a creature is legal; if it is a planeswalker that became a
  creature, it is legal as a creature).
- The spell can be countered normally; if countered, no damage.
- If the creature is phased out or otherwise not a legal target, the spell fizzles.
- Excess damage is irrelevant; there is no trample and no player damage.

### Shared primitives needed

- **[partial]** `getTargetingSpec` handles damage to permanents; needs a creature-only
  filter, a source-color tag, and a resolution legality gate.
- **[new/partial]** a shared damage resolver with prevention/replacement, marked damage,
  and state-based destruction that both seats call; today combat reads keywords
  textually and there is no general damage pipeline for spells.
- **[new]** sorcery-speed casting enforcement in the shared cast parser (currently
  `isInstantSpeed` exists but timing is not centrally enforced for both seats).

---

## 833. Grey Host Reinforcements

- **scryfall_id:** `7d72498c-7ac0-41f7-8f8a-47fda31d99e5`
- **Printing:** LTC 14, rare
- **Cost / CMC:** `{3}{W}` / 4
- **Type line:** Creature — Spirit Soldier
- **Colors / identity:** white / `W`
- **P/T:** 1/1
- **Keywords:** Flying, Ward
- **Oracle text:**

> Flying, ward {3}
> When this creature enters, exile target player's graveyard. Put a number of +1/+1 counters on this creature equal to the number of creature cards exiled this way.

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** As an attacker it can be blocked only by creatures with flying
   and/or reach. As a blocker, flying does not restrict what it can block (it may block
   any attacker). Evasion must be rules-enforced, not a heuristic.
2. **Ward {3} (CR 702.21).** A triggered ability: whenever this creature becomes the
   target of a spell or ability **an opponent controls**, counter that spell or ability
   unless that player pays `{3}`. It triggers once per spell/ability that targets it
   (a spell targeting it twice still causes one ward trigger). It triggers only for
   opponents' spells/abilities, never the controller's own. If the spell can't be
   countered, the counter fails but the spell still resolves; the payment is still
   requested. Ward uses the stack and resolves before the targeting spell.
3. **Enter-the-battlefield trigger — mandatory, targets a player.** "When this creature
   enters, exile target player's graveyard." The trigger is put on the stack after the
   creature has entered and can be responded to. The target is a **player**, not the
   cards; any player (including the controller) is legal even if their graveyard is
   empty. If the player is an illegal target at resolution (left the game), the trigger
   does nothing.
4. **Exile the whole graveyard.** On resolution, exile all cards in the targeted
   player's graveyard. Tokens are not cards and cannot be in a graveyard, so nothing
   else is affected. This is a mass graveyard-to-exile zone change: it fires
   "leaves your graveyard"/"is exiled" abilities and changes graveyard counts
   immediately depth-first.
5. **Counter count is computed from the exiled set.** Put +1/+1 counters on **this
   creature** equal to the number of **creature cards** among the cards exiled this way.
   Count the actual cards exiled (not the graveyard size before exile). A card that is
   both an artifact and a creature counts; a noncreature card does not; a
   double-faced/modular card counts by the front face's types in the graveyard. If zero
   creature cards were exiled, zero counters are put (the instruction still happens and
   is a no-op).
6. **The counter placement is independent of the exile.** If the creature has left the
   battlefield by resolution, the graveyard is still exiled, but no counters can be put
   on it (the effect does nothing for that part). If the creature is still there, the
   counters are put.
7. **Timing interaction.** An opponent may respond to the ETB trigger by exiling creature
   cards from the targeted graveyard (reducing the count) or by destroying this
   creature (the exile still happens; no counters). Conversely, cards put into the
   graveyard in response are exiled and counted if they are creature cards.
8. **No optional choice.** There is no "may"; the trigger is mandatory. The only choice
   is the target player.
9. **Ward does not interact with the ETB trigger** because the ETB does not target this
   creature.

### Edge cases

- Targeted graveyard already empty: legal target; exiles nothing; zero counters.
- Targeted graveyard has only noncreature cards: all exiled; zero counters.
- The target player is the controller: the controller exiles their own graveyard.
- The creature is destroyed in response to its ETB: the graveyard is still exiled; no
  counters are placed (the creature is gone).
- The target player leaves the game in response: the trigger has an illegal target and
  does nothing.
- An opponent exiles creature cards from the graveyard in response: the count is lower.
- Cards with changeling in the graveyard: changeling grants creature types, not the
  creature card type, so a noncreature changeling card is not a "creature card."
- An MDFC with a creature front face counts; with a noncreature front face it does not
  (front face only in the graveyard).
- Ward payment: if the opponent has `{3}` available they may pay; otherwise the spell
  is countered. If the spell can't be countered, ward's counter does nothing.
- A spell that targets the creature and another warded creature triggers each ward
  separately.
- Ward triggers when the creature becomes the target, before the spell resolves; the
  controller cannot "decline" the ward trigger.
- Flying: blockers without flying/reach cannot block it; reach blocks it.
- If an effect prevents +1/+1 counters, none are placed; the count instruction is
  replaced.

### Shared primitives needed

- **[partial]** flying is textual/heuristic; needs shared combat evasion for both seats.
- **[new]** ward `{N}` trigger with optional payment, "counter unless pays", and
  cannot-be-countered handling.
- **[new]** player-targeting ("target player's graveyard") and a mass graveyard→exile
  effect returning the set of exiled cards to the resolver.
- **[new]** count-a-subset (creature cards among exiled) feeding a counter count.
- **[new]** typed +1/+1 counter placement; the single numeric `counters` field cannot
  distinguish counter types once time/-1/-1 counters exist.
- **[new]** ETB trigger that is put on the stack after entry and can be responded to,
  shared H/B.

---

## 834. Lich's Relic

- **scryfall_id:** `b105511d-5022-4a84-b6ce-4bb433e93a62`
- **Printing:** FRA 57, rare
- **Cost / CMC:** `{B}` / 1
- **Type line:** Artifact — Equipment
- **Colors / identity:** black / `B`
- **Keywords:** Equip
- **Oracle text:**

> When this Equipment enters, you may pay {2}. When you do, for each opponent, destroy up to one target creature or planeswalker that player controls.
> Equipped creature gets +2/+1.
> Equip {2}

### Abilities, triggers, statics and choices

1. **Enter trigger with an optional payment.** "When this Equipment enters, you may pay
   `{2}`." The trigger is mandatory and goes on the stack; on resolution the controller
   chooses whether to pay `{2}`. This is a payment made during resolution, not a cost of
   casting the Equipment: cost reducers/increasers do not apply, and it can be paid with
   any mana (generic). If the controller cannot or will not pay, the trigger ends.
2. **Reflexive trigger ("When you do").** Paying `{2}` creates a second triggered ability
   (CR 603.12) that is put on the stack immediately after the first trigger finishes
   resolving. It does not require the Relic to still be on the battlefield. **Targets
   are chosen when the reflexive ability is put on the stack**, after the payment is
   made.
3. **Targets: for each opponent, up to one creature or planeswalker that player
   controls.** This is a single ability with one optional target per opponent:
   - Two-player game: one opponent → up to one target.
   - Multiplayer: for each opponent (in APNAP/turn order as the ability is put on the
     stack), choose up to one creature or planeswalker that specific opponent controls.
   - "Up to one" allows zero for any or all opponents; a player with no legal permanent
     simply gets no target.
   - Each target must be controlled by that opponent (not by the controller or another
     opponent).
4. **Resolution.** Each chosen target is destroyed. Multiple targets resolve
   independently: if some targets are illegal, the ability still destroys the remaining
   legal ones (it does as much as possible); if every target is illegal or none were
   chosen, nothing happens. Destruction interacts with indestructible/regeneration;
   "destroy" is not sacrifice.
5. **Independence from the source.** If the Relic leaves the battlefield in response to
   its ETB trigger, the controller may still pay `{2}` (the trigger is already on the
   stack) and the reflexive ability still resolves. If the Relic leaves after the
   payment but before the reflexive ability resolves, the destroys still happen.
   Countering the reflexive ability (e.g., Stifle) stops all the destroys.
6. **"Equipped creature gets +2/+1."** A static continuous ability: the creature the
   Equipment is attached to gets +2 power and +1 toughness (power/toughness
   modification). It applies only while attached to a creature; if the Equipment is
   unattached there is no effect. If the equipped creature dies, stops being a creature
   or leaves the battlefield, the Equipment becomes unattached and the bonus ends.
7. **Equip {2} (CR 702.6).** Activated ability: pay `{2}`, target creature you control,
   attach this Equipment to it. Sorcery timing only (controller's main phase, stack
   empty). It cannot target a creature the controller does not control or a noncreature.
   If the target is illegal at resolution, the ability does not attach (the cost was
   paid). Equip can be activated any number of times; re-equipping to the same creature
   is legal. Equip is not a `{T}` ability, so summoning sickness does not matter. The
   Equipment enters unattached unless an effect says otherwise.
8. **Color/type.** It is a black artifact; it is not a creature, so it cannot attack or
   block and is not affected by creature-only removal.

### Edge cases

- Decline to pay `{2}`: no reflexive trigger, no destroys.
- Pay `{2}` but every opponent has no creature/planeswalker: the reflexive ability has no
  targets and does nothing.
- An opponent sacrifices/flashes out/removes the target in response: that target is
  illegal; the other opponents' targets are still destroyed.
- All targets become illegal: the reflexive ability resolves with no effect.
- Relic destroyed in response to its own ETB: may still pay and destroy.
- Relic destroyed after payment: destroys still happen.
- Stifle the reflexive trigger: no destroys.
- Indestructible target survives; regeneration saves; the destroy is not a sacrifice.
- The equipped creature is a token: it gets +2/+1; if it dies the Equipment unattaches.
- The equipped creature gains protection from artifacts: protection includes "can't be
  equipped," so the Equipment becomes unattached as a state-based action and the bonus
  ends.
- An animated Equipment that is a creature can target itself with equip (it is a
  creature you control); it then gets +2/+1.
- Equip at instant speed is illegal without an effect that allows it.
- If the Equipment is attached and then the creature is no longer a creature, the
  Equipment unattaches; the bonus stops.

### Shared primitives needed

- **[new]** reflexive triggered ability ("when you do") whose targets are chosen when the
  reflexive trigger is created, and which is independent of the source.
- **[new]** optional mana payment during resolution (not a cost), shared H/B.
- **[new]** multi-target destroy with per-opponent constraints and independent
  resolution.
- **[partial]** `equipment` module exists (equip cost, attach state, grants, timing); the
  `+2/+1` continuous grant must be wired into the shared power/toughness layer and used
  by both seats.
- **[new]** "for each opponent" multiplayer iteration and APNAP target ordering.
- **[new]** continuous attachment bonus that ends when the attachment/creature changes.

---

## 835. Soultether Golem

- **scryfall_id:** `6efa61f0-c7bd-49e2-9d66-bf15ad0e9d03`
- **Printing:** FUT 164, uncommon
- **Cost / CMC:** `{2}` / 2
- **Type line:** Artifact Creature — Golem
- **Colors / identity:** colorless / colorless
- **P/T:** 3/3
- **Keywords:** Vanishing
- **Oracle text:**

> Vanishing 1 (This creature enters with a time counter on it. At the beginning of your upkeep, remove a time counter from it. When the last is removed, sacrifice it.)
> Whenever another creature you control enters, put a time counter on this creature.

### Abilities, triggers, statics and choices

1. **Vanishing 1 (CR 702.62) is three linked abilities:**
   - **(a) Enters with a time counter.** A replacement effect: it enters the battlefield
     with one time counter on it from any zone and any entry path. It is not a trigger
     and can be modified by other counter replacements.
   - **(b) Upkeep removal.** "At the beginning of your upkeep, if this permanent has a
     time counter on it, remove a time counter from it." A triggered ability with an
     **intervening "if"**: it triggers only at the beginning of its controller's upkeep
     and only if the permanent currently has at least one time counter. It removes
     exactly one counter each upkeep.
   - **(c) Last-counter sacrifice.** "When the last time counter is removed from this
     permanent, sacrifice it." A triggered ability that fires whenever the **last** time
     counter is removed by **any** effect (not only the upkeep trigger). It goes on the
     stack; on resolution, sacrifice (not destroy): indestructible/regeneration are
     irrelevant, "can't be sacrificed" prevents it, and it can be responded to (e.g.,
     Stifle).
2. **The two Vanishing triggers are separate.** The upkeep removal trigger resolves,
   then the sacrifice trigger is put on the stack. Adding a counter in response to the
   sacrifice trigger does not stop it, because the "last counter was removed" event
   already happened; the sacrifice still resolves.
3. **Second ability: "Whenever another creature you control enters, put a time counter
   on this creature."** A mandatory triggered ability. "Another" excludes the Golem
   itself. It triggers for each other creature the controller has enter the battlefield,
   including tokens and copies. If multiple creatures enter simultaneously (one effect),
   each is a separate "another creature enters" event and produces a separate trigger for
   the Golem. A creature entering at the same time as the Golem still counts as
   "another" if both enter from one effect (the Golem is on the battlefield as the event
   happens).
4. **Counter type.** The counter is a **time counter**, distinct from +1/+1 and other
   counter types. The same object can hold time counters and +1/+1 counters
   simultaneously.
5. **Keeping it alive.** Each entering creature adds a time counter. If the controller
   adds a counter before the upkeep removal resolves (e.g., a creature entering at
   instant speed during upkeep), the removal removes one and leaves the added one, so
   the Golem survives. But if the removal already removed the last counter, the
   sacrifice trigger is on the stack and resolves regardless of new counters.
6. **No time counters.** If the Golem somehow has no time counters at the beginning of
   its controller's upkeep, the intervening "if" means the removal ability does not
   trigger. If it entered with zero counters because a replacement prevented the
   entering counter, no counter was ever removed, so the sacrifice trigger never fires
   and it stays indefinitely (it still has Vanishing but nothing to remove).
7. **Zone changes.** If the Golem leaves the battlefield it becomes a new object; its
   counters cease to exist and any pending sacrifice trigger referring to it resolves
   independently (it is already gone).

### Edge cases

- Beginning of your upkeep with exactly one time counter: remove it → sacrifice trigger
  on the stack. An instant-speed creature entering in response adds a counter, but the
  Golem is still sacrificed (the trigger is already on the stack).
- Another creature enters during your upkeep before the removal trigger resolves:
  counters become 2, removal leaves 1; no sacrifice.
- The last time counter is removed by another effect outside the upkeep (e.g., a
  "remove a counter" spell): the sacrifice trigger still fires.
- Stifle the sacrifice trigger: the Golem survives with no counters; Vanishing's upkeep
  ability no longer triggers (no counter), so it stays.
- Multiple Soultether Golems: each has its own counters; each other creature entering
  triggers each Golem; each Golem's upkeep removal is its own.
- A token copy of the Golem: tokens can have time counters; the copy has Vanishing.
- If the Golem is sacrificed, that is not destruction; indestructible and regeneration do
  not interact.
- An effect that grants "you can't sacrifice permanents" prevents the sacrifice; the
  sacrifice trigger resolves doing nothing.
- If a replacement effect removes the entering time counter (e.g., a "no counters"
  effect), it enters with zero and never sacrifices on its own.
- Time counters do not affect power/toughness unless an effect says so.
- If the Golem loses all abilities (e.g., a text-removing effect), Vanishing's abilities
  are gone; existing time counters remain but nothing removes them or sacrifices it.
- If it has vanishing 1 and also gains more time counters from another effect, they are
  all time counters and the same last-counter rule applies.

### Shared primitives needed

- **[new]** typed counter store per permanent (time, +1/+1, -1/-1, charge, …); the single
  numeric `counters` field cannot model this card even in isolation.
- **[new]** Vanishing keyword engine (enters-with-N-counters replacement + upkeep removal
  with intervening-if + last-removed sacrifice trigger), reusable for fading/vanishing
  cards.
- **[new]** "another creature you control enters" trigger event with per-creature
  grouping and simultaneous-entry handling.
- **[new]** sacrifice as a distinct effect from destroy, with "can't be sacrificed"
  handling.
- **[partial]** `trigger-stack` models APNAP ordering but not intervening-if rechecks or
  this three-ability linkage; needs to be extended.
- **[new]** explicit "counter removed" event so the sacrifice trigger can fire from any
  removal source.

---

## 836. Mobile Fort

- **scryfall_id:** `5f642246-5b2a-46a6-9236-524a297d7608`
- **Printing:** USG 303, uncommon
- **Cost / CMC:** `{4}` / 4
- **Type line:** Artifact Creature — Wall
- **Colors / identity:** colorless / colorless
- **P/T:** 0/6
- **Keywords:** Defender
- **Oracle text:**

> Defender (This creature can't attack.)
> {3}: This creature gets +3/-1 until end of turn and can attack this turn as though it didn't have defender. Activate only once each turn.

### Abilities, triggers, statics and choices

1. **Defender (CR 702.3).** A static ability: this creature can't attack. It can block
   normally. It is not the same as the Wall creature type; removing the Wall type does
   not remove Defender, and effects that remove Defender do not remove the Wall type.
2. **Activated ability, cost `{3}`, no tap.**
   - It uses the stack and resolves last-in, first-out.
   - It can be activated any time the controller has priority, at instant speed (there is
     no "activate only as a sorcery"), including during combat.
   - It does not require the creature to be untapped (no `{T}`/`{Q}` cost). Summoning
     sickness restricts only `{T}`/`{Q}` abilities and attacking, so the ability can be
     activated even on the turn it entered.
   - It can be activated once each turn (see below).
3. **Effect: two continuous effects until end of turn.**
   - **(a) `+3/-1`** — a power/toughness modification (layer 7c): +3 power, -1 toughness.
   - **(b) "can attack this turn as though it didn't have defender"** — a permission
     effect that removes the Defender restriction for attacking this turn. It does **not**
     remove the Defender ability itself: the permanent still "has defender" for effects
     that check the keyword, but the permission allows it to be declared as an attacker.
   - Both effects end at the same time (end of turn / cleanup).
4. **Summoning sickness still applies.** The permission removes only the Defender
   restriction. A Mobile Fort that entered this turn cannot attack unless it has haste or
   has been under its controller's control continuously since that player's most recent
   turn began. Activating the ability on the entry turn does not make it attackable.
5. **Other prohibitions still apply.** An effect that says "creatures can't attack" still
   prevents the attack; a permission does not override a prohibition. If the Fort loses
   Defender by another effect, the permission is redundant but harmless.
6. **Toughness risk.** The `-1` can reduce toughness to 0 or less, in which case the
   creature is put into its owner's graveyard as a state-based action (0 or less
   toughness is not destruction; indestructible does not save it). Base 0/6 is normally
   safe, but other toughness reduction can make the activation lethal.
7. **Once per turn.** "Activate only once each turn" is a restriction on the activated
   ability tracked per **permanent object** for the current turn. If the Fort leaves and
   returns it is a new object and may be activated again that turn. Copies have their own
   separate permission. Copies of the ability are not activations and are not counted.
8. **No choices.** The only choice is when to activate; there is no target, no X.

### Edge cases

- Activate on the turn it entered: still can't attack (summoning sickness) unless it has
  haste; this is a common H/B parity bug.
- Blink the Fort after activating: the new object can be activated again the same turn.
- Activate once; the +3/-1 and the permission last until end of turn even if the Fort is
  tapped, damaged or otherwise modified.
- If another effect removes Defender, it can attack without the activation; the
  activation's `+3/-1` still applies if used.
- If the Fort's toughness is reduced to 1 or less by other effects, activating kills it
  (toughness 0 or less as a state-based action). This is not destruction.
- If an effect says "can't attack," the permission is overridden and it cannot attack.
- If an effect grants haste after the activation, it can attack that turn.
- Activating during the end step: "until end of turn" still ends at that turn's cleanup,
  so the effect is very short-lived; the attack permission is moot after combat.
- Activating more than once in the same turn for the same permanent is illegal.
- If the ability is countered (e.g., Stifle), no effect, but the activation was still
  "used" (the once-per-turn limit is consumed? The restriction is on activating; the
  activation happened and was countered, so it counts as the one activation). Note: an
  ability that is countered was still activated, so the once-per-turn limit is spent.
- If the Fort is a copy token, the token has its own once-per-turn tracking.
- The Fort is an artifact creature; it is affected by both artifact and creature
  removal.
- Wall type does not matter for combat except as a creature type; Defender is the
  restriction.

### Shared primitives needed

- **[new]** activated ability with a mana cost, no tap, instant-speed timing, and a
  once-per-turn activation counter tracked per permanent object for both seats.
- **[new]** continuous power/toughness modification with an end-of-turn duration and a
  separate continuous attack-permission effect ending at cleanup.
- **[partial]** Defender and summoning sickness exist as helpers (`canCreatureAttack`,
  `hasSummoningSickness`); a real attack-declaration layer must compose permission vs.
  prohibition and summoning sickness for both seats.
- **[new]** end-of-turn duration/cleanup for continuous effects and timestamped layers.

---

## 837. Kor Skyfisher

- **scryfall_id:** `d7501662-1216-4e08-bd2b-e0a459057942`
- **Printing:** MM3 11, common
- **Cost / CMC:** `{1}{W}` / 2
- **Type line:** Creature — Kor Soldier
- **Colors / identity:** white / `W`
- **P/T:** 2/3
- **Keywords:** Flying
- **Oracle text:**

> Flying
> When this creature enters, return a permanent you control to its owner's hand.

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** As an attacker it can be blocked only by creatures with flying
   and/or reach; as a blocker it may block any attacker. Enforce in the shared combat
   resolver.
2. **Enter-the-battlefield trigger — mandatory, non-targeted.** "When this creature
   enters, return a permanent you control to its owner's hand." It does **not** say
   "target," so it does not target. No targeting restrictions apply (hexproof, shroud,
   protection and "can't be targeted" are irrelevant), and opponents cannot make it
   fizzle by removing a specific permanent in response: the choice is made on resolution
   with full knowledge of responses.
3. **The choice.** On resolution, the controller chooses **one permanent they control**
   (any permanent type: creature, artifact, enchantment, land, planeswalker, battle,
   token) and returns it to its owner's hand. The controller must choose a legal
   permanent if they control one; there is no "may."
4. **It can return itself.** The Skyfisher is a permanent its controller controls while
   the trigger is resolving, so it is a legal choice. Choosing it returns the Skyfisher
   to its owner's hand (common line to reuse its ETB). This is not an illegal
   self-reference.
5. **Ownership vs control.** A permanent the controller controls but does not own goes
   to its **owner's** hand. The "you control" requirement is checked at resolution.
6. **Tokens.** A token permanent chosen this way cannot go to a hand; it leaves the
   battlefield and ceases to exist. It is not "returned to hand."
7. **Zone change.** Battlefield→hand is not a death: it fires leaves-the-battlefield
   triggers but not dies triggers. Auras attached to the returned permanent fall off as
   a state-based action; Equipment attached to it becomes unattached.
8. **If the controller controls no permanents at resolution** (possible when the
   Skyfisher itself has left and nothing else remains), the ability does nothing.
9. **Source independence.** If the Skyfisher leaves the battlefield in response to its
   own ETB (e.g., destroyed), the trigger still resolves and the controller returns a
   permanent they control (if any).
10. **No other abilities.** No choices beyond the single permanent; no X, no modes.

### Edge cases

- Cast Skyfisher, return itself: the Skyfisher goes back to hand; the trigger otherwise
  does nothing. Replaying it re-triggers.
- Return a land: the land is bounced; it can be replayed as a land drop only if the
  controller has a land play available (bouncing does not refund the turn's land play).
- Return a token: the token ceases to exist; it does not go to hand.
- Return a stolen permanent: it goes to its owner's hand, not the controller's.
- Return an Aura: the Aura goes to hand and its host loses it (the Aura was a permanent
  the controller controlled).
- Return a planeswalker: it goes to hand with its loyalty counters removed (counters
  cease to exist off the battlefield).
- If the controller controls exactly one permanent (the Skyfisher) and it is destroyed in
  response, they control zero at resolution: nothing happens.
- If the trigger is copied, the copy also chooses a permanent on resolution (non-targeted).
- Hexproof/shroud/protection on a candidate permanent are irrelevant because the effect
  does not target.
- If the controller controls a permanent but it is phased out, a phased-out permanent is
  not a legal choice (it is treated as nonexistent); choose another.
- If an effect says "you can't return permanents to their owners' hands," the effect is
  replaced/prevented as applicable.
- The trigger waits if the Skyfisher enters during another spell/ability resolution.

### Shared primitives needed

- **[new]** non-targeted "choose a permanent you control" effect resolved with the
  current battlefield state (distinct from targeting).
- **[new]** bounce-to-owner's-hand effect with token-ceases-to-exist and proper
  zone-change trigger handling, shared H/B.
- **[partial]** `battlefield-entries` covers some entry handling but must be wired to
  both seats and support non-targeted choices.
- **[partial]** flying is textual/heuristic; needs shared evasion in combat.

---

## 838. Alter Reality

- **scryfall_id:** `64cd68be-6e6a-4577-8465-a892463b6d6c`
- **Printing:** TOR 22, rare
- **Cost / CMC:** `{1}{U}` / 2
- **Type line:** Instant
- **Colors / identity:** blue / `U`
- **Keywords:** Flashback
- **Oracle text:**

> Change the text of target spell or permanent by replacing all instances of one color word with another. (This effect lasts indefinitely.)
> Flashback {1}{U} (You may cast this card from your graveyard for its flashback cost. Then exile it.)

### Abilities, triggers, statics and choices

1. **Instant.** Cast any time the caster has priority, including in response to another
   spell or ability.
2. **Choices made on casting.** The caster chooses:
   - one **target spell or permanent** (a spell on the stack, or a permanent on the
     battlefield);
   - the **color word being replaced** and the **color word replacing it**. Color words
     are exactly white, blue, black, red and green. "Another" means a different word;
     choosing the same word produces no change (the engine should require two different
     color words).
   These choices are locked as the spell is cast; there is no "may" and no later mode
   choice.
3. **Resolution: text-changing continuous effect (CR 612).** Create an effect on the
   target that replaces **all instances** of the chosen color word with the other in the
   object's rules text. The effect lasts indefinitely (no end-of-turn/cleanup duration);
   it ends only when the object changes zones (it becomes a new object) or the game
   ends.
4. **Scope of "text."** Only rules text is changed. It does not change:
   - mana symbols (`{W}` etc.), mana cost, color or color identity;
   - the type line, supertypes, subtypes, basic land types, color indicator, power,
     toughness or loyalty;
   - flavor text, name, watermark or artist.
   It does change color words used as color words in rules text, including inside
   keyword abilities (e.g., "protection from white" → "protection from black") and
   ability text that refers to colors. Word-boundary matching is required: a color word
   must be used as a color word, so compound words such as "nonblack" or words such as
   "blacksmith" are not changed by replacing "black".
5. **Target is a spell.** The change applies to that spell object while it is on the
   stack. If it resolves, it resolves with the modified text; if it leaves the stack
   (resolves, is countered, fizzles), the object ceases to exist and the effect ends.
   The spell's controller/choices are otherwise unaffected.
6. **Target is a permanent.** The change applies while that permanent is on the
   battlefield, including a token permanent that has text (e.g., a copy token). If the
   permanent leaves the battlefield, it becomes a new object and the effect no longer
   applies. It applies to all rules queries about that object: characteristic-defining
   abilities, restrictions, continuous abilities, triggered abilities, activated
   abilities, etc.
7. **Target can be this spell.** Alter Reality is itself a spell on the stack, so it can
   target itself. Its text contains no standalone color word (it says "color word"), so
   the change is legal but inert.
8. **Multiple text-changing effects compose in timestamp order.** A later effect sees
   the text as changed by earlier effects. Example: changing white→black and then
   black→red yields red where white originally was, depending on order and overlap.
   The engine must timestamp and re-apply in order.
9. **Color word absent.** If the chosen word does not occur in the target's text, the
   effect applies but changes nothing.
10. **Flashback {1}{U} (CR 702.34).** A static ability functioning in the graveyard:
    "You may cast this card from your graveyard for its flashback cost" (instant timing,
    since the card is an instant). If the flashback cost was paid, the card is exiled
    instead of being put anywhere else when it leaves the stack (whether it resolves or
    is countered). If the card is put into a graveyard by other means, it is not exiled
    by flashback (it simply goes to the graveyard). Flashback can only be used from the
    graveyard; the card cannot be cast from exile, hand-as-graveyard, etc., by this
    ability.

### Edge cases

- Target a spell that is countered in response: if Alter Reality resolves first, the
  target's text is changed while it is on the stack; if the target is then countered, it
  is exiled/countered as normal and the effect ends with the object.
- Target a permanent that leaves in response: it becomes a new object; the text change
  does not apply to the card in its new zone.
- Change "white" to "black" on a permanent with "protection from white": it now has
  "protection from black" (and vice versa).
- Change a color word inside a static pump or restriction: the ability now refers to the
  new color for all purposes.
- Choose a color word not present: no change.
- Choose the same word twice: no change; treat as illegal/pointless input.
- Target a colorless permanent with no color words: no change.
- Target a face-down permanent: it has no text while face down, so the change does
  nothing; turning it face up does not change zones, so the effect's scope/visibility is
  a ruling edge the engine must handle explicitly (do not crash; apply the standard
  "new object only on zone change" rule).
- Target a token copy: it has the copied text; the change applies while the token is on
  the battlefield.
- Two Alter Realities in sequence: apply in timestamp order; the second sees the first's
  output.
- Target a spell with flashback? Any spell is legal; the text change applies normally.
- Cast Alter Reality with flashback, then it resolves: it is exiled (not put in the
  graveyard). If it is countered while cast with flashback: exile it.
- Cast it normally from hand: it goes to the graveyard as usual.
- If it is milled into the graveyard, it is not exiled by flashback; it can later be
  cast with flashback.
- If an effect grants flashback to another card or removes this card's abilities, the
  flashback permission changes accordingly.
- "Lasts indefinitely" means it does not end at cleanup; only zone change or game end
  ends it.
- If the text change removes an ability, the permanent loses that ability for the
  duration; if it changes a keyword's color word, the keyword's meaning changes.
- It cannot change the word "colorless" (not a color word) or "multicolor."

### Shared primitives needed

- **[new]** text-changing continuous-effect layer (CR 612): color-word selection,
  replace-all-instances with word-boundary matching, timestamp ordering, and re-parsing
  for every subsequent rules query on the object.
- **[new]** spell-or-permanent targeting (targets on the stack as well as the
  battlefield), with the target's current text exposed to the resolver.
- **[new]** alternative-cost casting from the graveyard (flashback) plus the
  self-exile-instead-of-graveyard replacement when it leaves the stack.
- **[new]** a text tokenizer that distinguishes color words from substrings and from
  mana symbols.
- **[partial]** `getTargetingSpec` handles permanents only; extend it to spells and to
  non-target choices.

---

## 839. Power Plant Worker

- **scryfall_id:** `99965310-e4bd-40d9-80f5-3fd1754c61c5`
- **Printing:** BRO 241, common
- **Cost / CMC:** `{5}` / 5
- **Type line:** Artifact Creature — Assembly-Worker
- **Colors / identity:** colorless / colorless
- **P/T:** 4/4
- **Oracle text:**

> {3}: This creature gets +2/+2 until end of turn. If you control creatures named Mine Worker and Tower Worker, put two +1/+1 counters on this creature instead. Activate only once each turn.

### Abilities, triggers, statics and choices

1. **Activated ability, cost `{3}`, no tap.** It uses the stack. It can be activated any
   time the controller has priority, at instant speed (no "activate only as a sorcery"),
   including during combat. Because it has no `{T}`/`{Q}` cost, it can be activated even
   if the Worker is tapped or summoning sick.
2. **"Activate only once each turn."** The ability may be activated once per turn per
   permanent object. If the Worker leaves and returns, it is a new object and may be
   activated again that turn. Copies have their own tracking; copied abilities are not
   activations. A countered activation still counts as the turn's activation.
3. **Resolution: check the condition, then apply one of two effects.**
   - Condition: "you control creatures named Mine Worker and Tower Worker." Check at
     **resolution**, not at activation. Requires at least one creature you control named
     exactly "Mine Worker" and at least one creature you control named exactly "Tower
     Worker". At least one of each; extras are irrelevant. A noncreature permanent with
     one of those names does not satisfy the condition (the text says "creatures").
     Token creatures and copies with those names count.
   - **If true:** put **two +1/+1 counters** on this creature **instead** of the +2/+2.
     You do not get both; "instead" replaces the first effect entirely.
   - **If false:** this creature gets **+2/+2 until end of turn**.
4. **Two different kinds of effect.** The +2/+2 is a continuous power/toughness
   modification that ends at cleanup. The two +1/+1 counters are permanent (typed)
   counters and persist after the turn. They are not interchangeable.
5. **Condition timing.** Because the condition is checked only on resolution, an instant-
   speed change between activation and resolution changes the result: if a Mine Worker
   dies before resolution, the Worker gets +2/+2; if a Tower Worker appears before
   resolution, it gets the counters. Activating at instant speed is therefore
   strategically relevant.
6. **Counter placement on the source.** The counters go on "this creature." If the
   Worker has left the battlefield by resolution, there is no creature to receive them
   (the effect does nothing for that part). If an effect replaces counter placement
   (e.g., "if you would put +1/+1 counters, put twice as many"), apply it.
7. **No target, no X, no modes.** The only choices are whether/when to activate.

### Edge cases

- Condition true at activation but false at resolution: +2/+2 (checked at resolution
  only).
- Condition false at activation but true at resolution: two +1/+1 counters.
- Both named creatures present: counters, not +2/+2.
- Only one of the two names: +2/+2.
- A Mine Worker or Tower Worker that is a token or copy counts (name is copied).
- A noncreature permanent named Mine Worker/Tower Worker does not count.
- One creature cannot be both names (a permanent has one name); two distinct creatures
  are required.
- Activate on the turn it entered: legal (no tap cost, summoning sickness irrelevant).
- Activate more than once in the same turn: illegal; the once-per-turn limit is spent
  even if the first activation was countered.
- Blink the Worker: new object, may activate again the same turn.
- Activate during the end step: the +2/+2 still ends at that turn's cleanup, so it is
  very short-lived; the counters version would persist.
- If the Worker is no longer a creature at resolution, the counters instruction refers to
  the same permanent; the engine should place the counters on that permanent and note
  that +1/+1 counters on a noncreature permanent have no gameplay effect but are still
  counters.
- If an effect prevents counters, the counters version places none (the +2/+2 is not a
  fallback; the "instead" choice is already made).
- The ability is colorless (the Worker is colorless); protection-from-color effects do
  not interact.

### Shared primitives needed

- **[new]** once-per-turn activation counter per permanent object, shared with Mobile
  Fort and used by both seats.
- **[new]** name-based battlefield condition check ("creatures named X and Y") evaluated
  at resolution, including token/copy names and the creature-only filter.
- **[new]** conditional effect with "instead" replacing the base effect (not adding to
  it).
- **[new]** typed +1/+1 counter placement (persistent) versus a +2/+2 continuous effect
  (until end of turn) selected by one resolution.
- **[new/partial]** end-of-turn continuous-effect duration layer.

---

## 840. Crested Sunmare

- **scryfall_id:** `732fa4c9-11da-4bdb-96af-aa37c74be25f`
- **Printing:** HOU 6, mythic
- **Cost / CMC:** `{3}{W}{W}` / 5
- **Type line:** Creature — Horse
- **Colors / identity:** white / `W`
- **P/T:** 5/5
- **Oracle text:**

> Other Horses you control have indestructible.
> At the beginning of each end step, if you gained life this turn, create a 5/5 white Horse creature token.

### Abilities, triggers, statics and choices

1. **Static ability: "Other Horses you control have indestructible."** A continuous
   ability that grants indestructible (CR 702.12) to each **other** Horse the controller
   controls.
   - "Other" excludes Crested Sunmare itself: it is a Horse but does not grant itself
     indestructible. A second Crested Sunmare grants the first indestructible (and vice
     versa).
   - It applies to all other Horses the controller controls, regardless of card type
     (creature, artifact creature, token, copy, etc.). Tokens and copies included.
   - The grant is dynamic: if a permanent stops being a Horse, changes controller, or
     leaves the battlefield, the grant changes immediately. If the Sunmare leaves, the
     grant ends.
2. **Indestructible (CR 702.12).** A permanent with indestructible can't be destroyed.
   - Lethal damage does not destroy it (damage is still marked and remains until
     cleanup); "destroy" effects do not destroy it.
   - It can still be sacrificed, exiled, returned to hand/library, put into the graveyard
     by having toughness 0 or less (a state-based action, not destruction), or removed by
     the legend rule (a state-based put-into-graveyard, not destruction). Indestructible
     does not prevent any of those.
   - If it loses indestructible while lethal damage is marked, state-based actions
     destroy it at the next check.
3. **Trigger: "At the beginning of each end step, if you gained life this turn, create a
   5/5 white Horse creature token."**
   - **"Each end step"** means the beginning of every end step of every turn, including
     opponents' turns. There is one end step per turn, so normally one trigger per turn
     per Sunmare; additional end steps (effects that add phases/steps) produce additional
     triggers.
   - **Intervening "if you gained life this turn"** is checked when the ability would
     trigger and again on resolution. If the Sunmare's controller has not gained life
     this turn at the moment the end step begins, the ability does not trigger at all,
     even if life is gained later in that end step (the trigger point has passed).
   - **"You"** is the controller of the ability. If control of the Sunmare changes, the
     trigger is controlled by the player who controlled it when it triggered; that
     player's life-gain history is what counts.
   - **"Gained life this turn"** is an event flag, not a life-total comparison: gaining
     life and later losing it still counts. Any life gain counts (lifelink, "gain N
     life," activated/triggered life gain, etc.). Paying life is not gaining life.
   - On resolution, recheck the flag (it cannot become false once true within the same
     turn, but the rules require the recheck); then create the token.
   - **Token:** a 5/5 white Horse creature token with no abilities. It enters the
     battlefield under the ability controller's control, triggers "creature enters"
     effects, and — because it is a Horse — other Sunmares grant it indestructible.
   - **Source independence:** if the Sunmare has left the battlefield by resolution, the
     trigger still resolves and creates the token (token creation does not need the
     source); the "you" remains the ability's controller. If the trigger is countered,
     no token.
4. **Multiple Sunmares.** Each triggers separately at each end step (if that controller
   gained life); each creates its own token, and each grants indestructible to the
   other(s) and to the Horse tokens.

### Edge cases

- Life gained at any earlier point in the turn (any step) → trigger at the end step.
- Life gained during the end step after the trigger check → no trigger that turn (the
  intervening-if was false at the trigger point).
- Gained life then lost it → still triggers (flag is true).
- Only lost life → no trigger.
- Lifelink damage in combat counts as gaining life.
- Multiple life-gain events in one turn → one token.
- In a two-player game, "each end step" means the controller can get a token at the end
  of their own turn (if they gained life during it) and at the end of the opponent's turn
  (if they gained life during that turn): potentially two per round.
- An effect adds an extra end step: an additional trigger at that end step (with the
  life-gain check for that turn).
- The Sunmare is destroyed before the trigger resolves: the token is still created.
- Control of the Sunmare changes before the end step: the new controller's life-gain
  history is checked at the trigger and resolution.
- The token is a 5/5 white Horse with no abilities; if another Sunmare is present it
  gains indestructible.
- If an effect prevents token creation, no token.
- If a replacement effect replaces the token creation, apply it.
- If the controller has "you can't gain life" (e.g., an effect), life gain is prevented,
  so the flag is false and no trigger.
- If life gain is replaced by another effect, no life is gained and the flag is false.
- Indestructible does not stop the legend rule; two legendary permanents with the same
  name would still be reduced to one (the Horse tokens are not legendary, so this does
  not apply to them).
- A Horse with lethal damage marked that later loses indestructible before cleanup is
  destroyed at the next state-based check.
- "Destroy all creatures" does not destroy the other Horses (indestructible); "exile all
  creatures" does remove them.
- A Horse with toughness 0 or less is put into the graveyard despite indestructible.

### Shared primitives needed

- **[new]** continuous keyword-granting static ability ("other [subtype] you control have
  [keyword]") that reacts dynamically to type/control changes, shared H/B.
- **[new]** indestructible enforcement in the shared destroy/damage/state-based-action
  layer, distinct from sacrifice, exile, toughness 0 and legend-rule handling.
- **[new]** per-player "gained life this turn" flag reset at turn start, shared by both
  seats.
- **[new]** "beginning of each end step" trigger with an intervening "if" and support for
  additional end steps.
- **[new]** token creation (5/5 white Horse) shared by both seats, including token
  subtype/Horse identity and entry triggers.
- **[partial]** `parsePhaseTriggers` recognizes end-step triggers, but it needs the
  life-gain condition and token effect; today it is a text tagger, not a resolver.

---

## Slice summary

Ten rows audited; none implemented or verified. Blocking shared primitives introduced by
this slice: MDFC face/zone model (831), a general damage resolver (832), ward and
player-graveyard exile (833), reflexive triggers with resolution-time payment (834),
typed counters and the Vanishing engine (835), once-per-turn activations with
end-of-turn continuous effects (836, 839), non-targeted bounce (837), a text-changing
layer plus flashback (838), and indestructible-granting statics plus a per-player
life-gain flag and token creation (840). The human and bot seats must share each of
these resolvers; no card above is verified until both seats run identical tests for the
listed abilities, choices and edge cases.
