# Batch 8, slice 2 — rules audit (data rows 711–720)

Read-only audit. No application code, ledger row or test was changed. Each section
records what 100% rules support would require for both the human tabletop seat and the
bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 711–720 excluding
  the header (batch 8, slice 2). Verified by parsing the CSV with a quote-aware parser
  (34,070 data rows total); rows 711–720 map to lines 712–721 of the file.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, type line, Oracle text, P/T, colors, keywords and
  printing were read from that table by `scryfall_id`.
- **Parser caveat:** the current line parser (`parseCardEffects` / `parsePhaseTriggers`
  in `resources/js/lib/mtgRules.ts`) is zone-, trigger-, target- and layer-blind and
  would mis-handle every card below. It is not evidence of support and must not be used
  as the implementation shortcut.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human
  and bot seats. "Seats" notes what each seat needs from the same resolver; no card may
  be implemented as a second, bot-only approximation (README parity rule).
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 711 | 8 | Mudbutton Torchrunner | 20c19ccf-999b-4c7d-ae5b-f93555d08a7a | MM3, common |
| 712 | 8 | Kargan Intimidator | abfedc47-6010-4c27-b9df-2df1689c3ccf | J25, rare |
| 713 | 8 | Thirst for Identity | c3949f8c-d1c5-45c2-80ed-a57f4f9af86e | ECL, uncommon |
| 714 | 8 | Captain Jean-Luc Picard | b7114271-eb05-41e2-ad96-a34f53492312 | TRK, mythic |
| 715 | 8 | Dragon Scales | 8e78b364-015d-4074-ad9e-55c973ce2f4b | SCG, common |
| 716 | 8 | Yamabushi's Flame | 1a9bacba-55c4-4b92-bdd9-01b6035ed1b2 | CHK, common |
| 717 | 8 | Rod of Spanking | cfe7ff52-aa0e-4a97-8a36-b67518a020d7 | UNH, uncommon |
| 718 | 8 | Macabre Reconstruction | abb6184c-e3d0-4275-b25b-95e4a64b26f3 | MKM, common |
| 719 | 8 | Rime Dryad | 7a93e6ce-1295-41f8-b454-2dfe321481a6 | ICE, common |
| 720 | 8 | Surging Might | aa51adee-b343-4a03-8fa0-0d86244db5b7 | CSP, common |

## Shared primitive inventory (what exists today)

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (hybrid solving included), `getManaCostTotal`, `canPayMana`,
    `spendMana` — mana parsing and payment.
  - `cardHasKeyword`, `isInstantSpeed`, `isPermanentCard`, `isEquipment`,
    `isPlaneswalker`, `isTreasure`.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`.
  - `canPlayCardNow` (sorcery/instant timing), `getTargetingSpec` (instant/sorcery
    destroy/exile/bounce/damage to **permanents** only — no players, no
    planeswalkers/battles, no graveyard/library targeting), `parsePhaseTriggers`
    (upkeep/end; draw/life/proliferate/scry), `parseCardEffects` (a text matcher, not a
    resolver).
  - `getEffectiveCreaturePower`, `getGreatestCreaturePower` and the Great Henge helpers.
- `resources/js/lib/cardRules/`
  - `trigger-stack.ts` — `apnapOrder`, `putTriggersOnStack`, `topOfStack`, `resolveTop`,
    `resolveAll`: a bare stack/trigger-order helper, no trigger collection or LKI.
  - `equipment.ts` — attach bookkeeping (`getAttachedEquipment`, `getEquippedGrants`,
    `isEquipTimingLegal`, `getTargetLegality`); not a general Aura/attachment engine.
  - `land-search.ts` — library search for **lands only**, with shuffle.
  - `fixed-mana.ts`, `filtered-mana.ts`, `mana-activation.ts`, `chosen-mana.ts`,
    `restricted-mana.ts` — mana abilities and color choice/spending.
  - `battlefield-entries.ts` — the single Great Henge entry helper.
  - `recursion-power.ts`, `rhonas.ts`, `xenagos.ts`, `bloom-tender.ts` — narrow
    card-specific helpers.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones (`library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`),
    `applyEffectsBatch`, `buildTokenCard` (Treasure and a white Spirit Soldier only;
    `counters` is a single numeric field treated as +1/+1), `equippedMap` +
    `handleEquipCreature`, `StackOverlay`, `ScryModal` (reorder only),
    `LibrarySearchModal`.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, fixed/colored mana payment by total, a combat model with
    power/toughness, hand-size discard at cleanup, and exactly two events
    (`damage_you`, `remove_your_permanent`). There is no stack, priority, cast trigger,
    graveyard-zone trigger, replacement effect or counter-type model in the bot engine
    today.

Nothing below may be implemented as a second, bot-only approximation. Both seats must
call the same resolver.

---

## 1. Mudbutton Torchrunner

- **Name / id:** Mudbutton Torchrunner — `20c19ccf-999b-4c7d-ae5b-f93555d08a7a` (MM3, common)
- **Cost / type:** `{2}{R}`; Creature — Goblin Warrior; 1/1; red; color identity R.
- **Keywords:** none.
- **Flavor:** "The oil sloshes against his skull as he nears his destination: the
  Frogtosser Games and the lighting of the Flaming Boggart."
- **Oracle text:**

  > When this creature dies, it deals 3 damage to any target.

### What must be implemented

Characteristics and combat:
- Red 1/1 Goblin Warrior. Normal creature combat, summoning sickness, tap/untap,
  +1/+1 counters and damage marked on the permanent.
- No printed keyword and no static ability. Nothing else modifies the board by itself.

The triggered ability ("dies → 3 damage to any target"):
- **Trigger event:** this creature is put into a graveyard from the battlefield. "Dies"
  is exactly that zone change; it includes destruction (lethal damage, deathtouch,
  destroy effects), sacrifice, the legend rule, 0-or-less toughness, and being put into
  the graveyard from the battlefield by any effect. It does **not** include exile,
  bounce, or being put into the command zone.
- **Trigger zone:** the ability functions from the battlefield and the trigger is
  collected after the permanent has already left (a leaves-the-battlefield trigger). The
  engine must fire it after state-based actions have moved the card to the graveyard,
  then put it on the stack. The trigger is not stopped by the card being in the
  graveyard.
- **Controller:** the player who controlled the creature at the moment it died controls
  the trigger, even if the card is owned by someone else. If the creature changed
  controllers in the same event, the last controller before the zone change is used.
- **Targets:** "any target" = one creature, player, planeswalker or battle. All four
  categories must be supported, in every zone-legal sense (players exist; permanents on
  the battlefield only). The target is chosen when the trigger is put on the stack. A
  trigger with no legal target is removed from the stack at that point (it never
  resolves). Hexproof/shroud/protection apply to the target choice.
- **Damage:** exactly 3 damage, dealt by the card (a red source) to the chosen target.
  Damage to a player reduces life; damage to a planeswalker removes loyalty; damage to a
  battle removes defense; damage to a creature is marked until end of turn and checked
  by state-based actions. The damage is dealt on resolution, not on trigger.
- **Source identity for the damage:** the source is the creature card as it last existed
  on the battlefield (last-known information). The engine must record the source's
  color (red) so protection-from-red can prevent the damage, and must record the source
  so "damage from a red source" / "whenever a source deals damage" triggers can name it.
  Static abilities of the source (deathtouch, lifelink, infect, wither) do **not**
  function from the graveyard; the resolver must explicitly decide that the 3 damage is
  plain damage with no deathtouch/lifelink rider, and test it. (If the product instead
  chooses the LKI-inherits-keywords reading, it must be a single documented rule, not a
  per-card accident.)
- **Resolution independence:** once on the stack, the trigger resolves even if the card
  leaves the graveyard (e.g., is exiled in response); the damage still happens. Only the
  target's legality at resolution matters.
- **Simultaneous deaths (board wipe):** if several creatures die at once, all "dies"
  triggers are put on the stack after state-based actions resolve, in APNAP order
  (active player's triggers first, then each opponent), with the controller choosing the
  order among their own. A trigger whose only target also died has no legal target and
  is removed. This needs the trigger collection + APNAP ordering, not just the stack
  helper.
- **Token copies:** a token copy of Mudbutton Torchrunner also triggers when it leaves
  the battlefield; fire the trigger, then remove the token. (The token dies for trigger
  purposes; it then ceases to exist.) The damage still has a source for triggers.
- **Copy effects:** a nontoken copy of the card copies the printed ability and triggers
  on death with the copy's controller.

Choices, seats and edge cases:
- **Human:** the game must prompt for the target when the trigger is put on the stack
  (creature/player/planeswalker/battle), show the damage, and resolve it. No optional
  choice exists (the trigger is mandatory).
- **Bot:** must recognize its own dying Torchrunner, choose a damage target from the same
  legal set (preferring lethal on a creature or face damage), and know it cannot target
  cards in graveyards. It must fire the same trigger path as the human seat, not apply
  damage directly.
- Edge: if the only legal target is the creature that is itself dying (already in the
  graveyard), it is not a legal target; no trigger.
- Edge: damage is dealt even if the target is a player who has already lost? A player who
  has left the game is not a legal target.
- Edge: if the trigger is countered (e.g., Stifle), no damage.
- Edge: if the damage is prevented (e.g., protection from red, damage prevention
  shield), no life loss / no marked damage, but the ability still resolved.
- Edge: the ability is not "may"; the controller cannot decline a legal target.

### Shared primitives needed

- **Existing to reuse:** mana parsing/payment, creature combat and damage-marked
  toughness, zones, `cardHasKeyword`, `putTriggersOnStack`/`apnapOrder` as a base.
- **Missing:**
  - A **dies/leaves-the-battlefield trigger system** that collects triggers from all
    dying permanents after SBAs, remembers the last controller and source
    characteristics, and orders them APNAP.
  - A **general damage resolver** for any target: creature, player, planeswalker, battle,
    with source color and source identity, damage prevention and replacement hooks.
  - **Any-target targeting** in `getTargetingSpec` (currently permanents only).
  - **Last-known-information** handling for a source that has left the battlefield.
  - **Trigger removal when no legal target exists** and per-trigger resolution
    independence.

---

## 2. Kargan Intimidator

- **Name / id:** Kargan Intimidator — `abfedc47-6010-4c27-b9df-2df1689c3ccf` (J25, rare)
- **Cost / type:** `{1}{R}`; Creature — Human Warrior; 3/1; red; color identity R.
- **Keywords:** none.
- **Oracle text:**

  > Cowards can't block Warriors.
  > `{1}`: Choose one that hasn't been chosen this turn —
  > • This creature gets +1/+1 until end of turn.
  > • Target creature becomes a Coward until end of turn.
  > • Target Warrior gains trample until end of turn.

### What must be implemented

The static blocking restriction ("Cowards can't block Warriors"):
- A static ability of Kargan that functions only while Kargan is on the battlefield. It
  imposes a **blocking restriction on every creature in the game**, not just the
  controller's: a creature with the type Coward cannot be declared as a blocker for an
  attacker with the type Warrior. It is not a triggered ability, not targeted, and not
  optional.
- The restriction is checked when blockers are declared, after all continuous effects /
  layers have been applied. It must use the **current** types: a creature that became a
  Coward this turn (mode 2) is restricted; a creature that became a Warrior via another
  effect is a Warrior attacker.
- A creature that is both a Coward and a Warrior cannot block a Warrior (type-based, no
  exception).
- It does not stop a Coward from blocking non-Warrior attackers, and it does not stop a
  non-Coward from blocking a Warrior.
- If Kargan leaves the battlefield, the restriction immediately stops applying. If
  Kargan is not a creature (e.g., a noncreature effect), the ability still functions
  while Kargan is on the battlefield; the restriction does not depend on Kargan's own
  types.
- The restriction must apply to all attacking Warriors (including opponents' attackers
  and tokens) and all blocking Cowards, in both seats. It is a global combat-legality
  predicate, not a per-Kargan aura.

The activated ability (`{1}: Choose one that hasn't been chosen this turn —`):
- An **activated ability**, not a mana ability: it uses the stack, can be responded to,
  and may be activated any time its controller has priority (instant speed). It has no
  tap or untap symbol, so summoning sickness does not restrict Kargan and it does not
  tap to activate.
- **Cost:** one generic mana (`{1}`). Pay on activation; refund/counter handling must not
  restore the chosen mode (see below).
- **Mode restriction:** exactly one mode per activation, and **each mode may be chosen
  at most once per turn for this object**. The chose-this-turn memory is per permanent
  (per object), not per player:
  - A second Kargan under the same controller (Kargan is not legendary, so this is
    possible) has its own independent memory; each may choose each mode once.
  - If Kargan leaves the battlefield and returns (blink, reanimate, bounce and recast),
    it is a **new object** with no modes chosen this turn, so it can choose each mode
    again this turn.
  - A token/copy of Kargan is its own object with its own memory.
  - The mode is "chosen" at activation. If the ability is countered or its target
    becomes illegal, the mode is still spent for the turn; the player cannot re-choose
    it.
  - The "this turn" reset happens at the start of the next turn (cleanup clears it for
    every object).
- **Modes:**
  1. **This creature gets +1/+1 until end of turn.** Self-only, no target. The +1/+1 is
     a layer-7c continuous effect with an until-end-of-turn duration that survives
     Kargan leaving the battlefield (the effect is independent of the source once
     created; if Kargan is gone it has no object to affect, but if it returns as a new
     object the effect does not transfer). Multiple mode-1 activations across different
     objects stack.
  2. **Target creature becomes a Coward until end of turn.** A layer-4 type-changing
     effect that **adds** the Creature type Coward; it does not remove existing types or
     change the creature's other types, colors, or P/T. The target may be any creature
     on the battlefield (any controller), chosen on activation, subject to normal
     targeting (hexproof/shroud/protection-from-red do not apply for a colorless
     ability; hexproof does). On resolution the target must still be a creature; if it
     left or stopped being a creature, the effect does nothing. The change lasts until
     end of turn and interacts live with the static restriction and with any other
     Coward/Warrior type-matters effect. It also matters for the opponent's ability to
     block: their new Coward cannot block any Warrior.
  3. **Target Warrior gains trample until end of turn.** Target must be a permanent with
     the Warrior subtype at the time targets are chosen (any controller). At resolution
     the target must still be a legal target (a creature); the engine grants trample
     regardless of whether the target is still a Warrior at resolution (target legality
     is checked only on activation). A layer-6 keyword-granting effect with an
     until-end-of-turn duration. Trample must then work in combat damage assignment
     (excess damage to the defending player/planeswalker).
- **Ordering/layers:** mode 2 (type change) is layer 4; mode 3 (keyword) is layer 6;
  mode 1 (P/T) is layer 7c. They can be active simultaneously on different objects. The
  blocking restriction (static) re-evaluates after all layers.

Choices, seats and edge cases:
- **Human:** on activation, present only the modes not yet chosen this turn; grey out the
  spent ones. For mode 2/3, prompt for a legal target. Show the resulting type/keyword/
  P/T change live. The static restriction must be visible in the block-legality UI
  (a Coward cannot be offered as a blocker for a Warrior).
- **Bot:** must know which modes remain, must value them (e.g., mode 2 to turn off an
  opponent's blocker or to set up the static restriction, mode 3 for trample damage,
  mode 1 for a bigger attacker/blocker), must respect the "once per turn" memory across
  its own activations, and must not offer illegal blocks.
- Edge: activate mode 2 on a creature that is already a Coward — legal (redundant),
  still spends the mode.
- Edge: activate mode 3 on a creature that is not currently a Warrior — illegal target
  at activation; if it becomes a Warrior later, too late.
- Edge: a creature with protection from red is still a legal target for mode 2/3 (the
  ability is colorless); hexproof/shroud block targeting normally.
- Edge: mode 2 on an opponent's creature is a legal, common play; the new Coward cannot
  block your Warriors this combat even though it became a Coward after blockers were
  declared? No — if blockers are already declared, the restriction does not retroactively
  un-block; it applies to future block declarations. Document the timing.
- Edge: if the target of mode 2/3 leaves the battlefield before resolution, the ability
  does nothing (no new object is affected).
- Edge: if Kargan is destroyed in response to activation, the ability still resolves
  (it has no target for mode 1; modes 2/3 use their own targets) because the source
  leaving does not counter a non-targeted/independently targeted activated ability.
- Edge: "Cowards can't block Warriors" is not the same as "Warriors can't be blocked" —
  it only affects Coward blockers; a non-Coward can still block a Warrior.

### Shared primitives needed

- **Existing to reuse:** mana payment, creature combat/block-declaration model, keyword
  predicates, `canCreatureAttack`-style legality helpers, P/T effective values.
- **Missing:**
  - A **layer-aware continuous-effect system** with durations (until end of turn) for
    P/T (7c), keyword grants (6) and type changes (4), applied consistently in both
    seats.
  - A **type-changing effect** that adds a creature type without removing others, and a
    dynamic type predicate used by targeting, combat legality and type-matters effects.
  - A **modal activated ability** framework with per-object, per-turn "chosen mode"
    memory that survives counters but resets on zone change; selectable remaining modes.
  - **Static blocking restrictions** as first-class combat-legality predicates (this is
    also the base the landwalk in #9 needs).
  - **Trample** damage assignment in combat for both seats.
  - **Any-creature targeting** for an activated ability (mode 2/3), with correct
    "target must still be legal at resolution" handling.

---

## 3. Thirst for Identity

- **Name / id:** Thirst for Identity — `c3949f8c-d1c5-45c2-80ed-a57f4f9af86e` (ECL, uncommon)
- **Cost / type:** `{2}{U}`; Instant; blue; color identity U.
- **Keywords:** none.
- **Oracle text:**

  > Draw three cards. Then discard two cards unless you discard a creature card.

### What must be implemented

Casting and timing:
- Blue instant, castable any time the controller has priority. It uses the stack and can
  be responded to or countered. Nothing else about the card is static.

Draw three cards:
- Three separate card draws (a single instruction "draw three cards" performs three draw
  events in sequence, or one event of 3 depending on the engine's event model; the
  engine must match real draw semantics: three individual draws, each subject to draw
  replacement effects and each firing "whenever you draw a card" triggers).
- Drawing from an empty library during any of the three draws causes that player to lose
  the game. The remaining draws/instruction stop at that point (the game ends after the
  current resolution). This must not crash or silently draw fewer.
- Replacement effects on draws (e.g., "If you would draw a card, instead …") must be
  applied per draw, in the correct order, before the card is moved.
- Draw triggers are put on the stack after the spell finishes resolving, not
  interleaved with the discard.

Then the discard choice:
- "Then discard two cards unless you discard a creature card." On resolution the spell's
  controller makes **one choice** between:
  - (a) discard exactly two cards (any cards, from hand), or
  - (b) discard exactly one creature card (from hand).
- The choice is made during resolution, after the draws are complete, using the hand as
  it stands at that moment. It is not a target, not a mode chosen at cast, and cannot be
  made before the draws.
- The player is never forced into (b) when they have a creature card: a player holding a
  creature may still choose (a) and discard two cards (including that creature).
- If the player has no creature card in hand, (b) is unavailable and they must choose
  (a); if they have fewer than two cards, they discard all the cards they have (a discard
  instruction discards as many as possible, not "exactly two or nothing").
- If the player has exactly one card and it is a creature, they may choose (b) and
  discard it; they may also choose (a) and discard it (the only card).
- If the hand is empty after drawing (e.g., the draws were replaced), they discard
  nothing; the spell still resolves.
- "Creature card" means a card with the creature card type in hand (front face for a DFC
  in hand; not a token, not a permanent, not a card in another zone).
- The discard is a **single discard instruction**. If two cards are discarded under (a),
  they are discarded simultaneously as one event (so "whenever you discard one or more
  cards" triggers once, while "whenever you discard a card" triggers once per card, in
  the correct APNAP/order handling). Under (b) it is one card, one event.
- The discard is an effect, not a cost: it cannot be responded to mid-resolution, and
  "can't discard" / replacement effects on discarding must be honored (if a replacement
  changes the discard, the spell does not re-choose; it resolves as modified).
- Discard triggers (madness, "when you discard", etc.) are put on the stack after the
  spell finishes resolving.
- If the spell is copied, the copy performs its own draw-three and its own choice for the
  copy's controller.

Choices, seats and edge cases:
- **Human:** after the three draws, show a prompt with the two legal alternatives and
  the current hand; the "discard one creature" option must be selectable and clearly
  distinct from "discard two". Prevent selecting a non-creature for option (b). Handle
  the short-hand / no-creature cases by only offering the legal option(s).
- **Bot:** must evaluate hand quality and choose between losing two cards and losing one
  creature; must not choose (b) when it has no creature card; must discard a legal
  creature when choosing (b); must handle an empty/short hand without looping.
- Edge: a hand with two creature cards — both (a) and (b) are legal; (b) discards one.
- Edge: a hand with one creature and one noncreature — (a) discards both, (b) discards
  the creature.
- Edge: a hand with only noncreature cards and exactly one card — (a) discards it
  (as many as possible).
- Edge: if a draw replacement causes the player to lose (empty library), the discard
  never happens.
- Edge: if a replacement effect replaces the discard (e.g., "If you would discard a
  card, exile it instead"), the exiled cards still count for the instruction; the engine
  must model the replacement, not re-ask.
- Edge: "unless you discard a creature card" is an alternative, not a cost; the spell
  does not fizzle if neither option can be fully performed.

### Shared primitives needed

- **Existing to reuse:** mana payment, stack, instant timing (`canPlayCardNow`), zones,
  hand.
- **Missing:**
  - A **draw pipeline** with per-draw replacement effects, draw triggers, and the
    empty-library loss condition (the current engine has no draw resolver).
  - A **discard resolver** that supports "discard N" with as-many-as-possible semantics,
    single-event grouping, and discard replacement/triggers.
  - An **"unless" resolution primitive** that offers mutually exclusive alternatives and
    validates each against the current hand.
  - A **creature-card-in-hand predicate** (front-face-aware) shared by both seats.
  - A choice UI/policy hook that does not leak hidden information and handles the
    short-hand / no-creature cases.

---

## 4. Captain Jean-Luc Picard

- **Name / id:** Captain Jean-Luc Picard — `b7114271-eb05-41e2-ad96-a34f53492312` (TRK, mythic)
- **Cost / type:** `{2}{W}`; Legendary Creature — Human Officer; 2/3; white; color
  identity W.
- **Keywords:** none.
- **Flavor:** "Engage!"
- **Oracle text:**

  > Other creatures you control get +1/+1.
  > Whenever you cast a creature or Spacecraft spell, create a 1/1 red Officer creature
  > token.
  > Tap seven untapped Officers you control: Search your library for a Spacecraft card,
  > put it onto the battlefield with seven charge counters on it, then shuffle.

### What must be implemented

Characteristics and combat:
- White 2/3 Legendary Human Officer. Normal combat. **Legend rule** applies (only one
  Picard under a given controller; a second is put into its owner's graveyard as a
  state-based action, with the controller choosing which to keep). No printed keyword.

Static lord ("Other creatures you control get +1/+1"):
- A layer-7c continuous effect that gives +1/+1 to every **other** creature its
  controller controls. It excludes Picard itself. It includes:
  - tokens and nontoken creatures, animated lands/artifacts, Vehicles that are currently
    creatures, and creatures that enter after Picard;
  - creatures controlled by that player only (not opponents', not teammates' unless the
    team rule is modeled).
- "Other" is evaluated continuously: if another Picard (a copy) is controlled, each lord
  buffs the other (a copy is "other" to the original) but not itself. Two copies each
  get +1/+1 from the other. Document whether multiple Picards can coexist (legend rule
  prevents two under one controller; an opponent's Picard is not "you control").
- The ability functions while Picard is on the battlefield, regardless of whether Picard
  is currently a creature (type-changing effects do not turn the lord off; only leaving
  the battlefield does).
- The bonus is applied in layer 7c and must be visible to combat math, toughness checks
  and the bot's evaluation.

Cast trigger ("Whenever you cast a creature or Spacecraft spell, create a 1/1 red
Officer creature token"):
- A **cast trigger** (not an enters-the-battlefield trigger). It triggers when
  Picard's controller casts a spell that is either (i) a creature spell or (ii) a spell
  whose card has the **Spacecraft** subtype. "Spacecraft" is an artifact subtype in this
  catalog (`Artifact — Spacecraft`, `Legendary Artifact — Spacecraft`), not a card type;
  the predicate must check the card's subtypes, not its card type, and must handle a
  card that is both a creature and a Spacecraft (one trigger, not two).
- The trigger goes on the stack **above the cast spell** and resolves before it. It
  triggers even if the spell is later countered. It triggers only for the controller of
  Picard ("you cast"), not for opponents' casts.
- It triggers for spells cast from any zone (hand, graveyard, exile, library via an
  effect, command zone) and for spells cast without paying their mana cost (cascade,
  ripple, etc.), because "cast" is the event.
- It does **not** trigger for copies of spells (a copy is not cast) and does not trigger
  for permanents put onto the battlefield without being cast.
- The token: a **1/1 red Officer creature token** with the Officer subtype, red, 1/1,
  no abilities and no other types (it is not Human). It is a creature token, so it
  enters the battlefield (enters triggers apply) and is affected by the lord above
  (it is "other" to Picard). It is a token, not a card; it ceases to exist when it
  leaves the battlefield.
- If the trigger is copied or doubled, create that many tokens.
- If Picard has left the battlefield by the time the trigger resolves, the token is still
  created (the ability already triggered; the source's departure does not stop it).

Activated ability ("Tap seven untapped Officers you control: Search your library for a
Spacecraft card, put it onto the battlefield with seven charge counters on it, then
shuffle."):
- An **activated ability**, not a mana ability: uses the stack, can be responded to,
  instant speed, any time its controller has priority.
- **Cost:** tap seven untapped permanents you control with the Officer subtype. Details:
  - The seven must be distinct; one permanent cannot be tapped twice.
  - Each must be untapped at activation. If fewer than seven untapped Officers are
    controlled, the ability cannot be activated.
  - "Officers" is a subtype predicate on permanents, not "creature with the subtype"; a
    noncreature permanent with the Officer subtype would count if one exists.
  - Picard itself is a Human Officer and may be one of the seven (it is untapped and
    controlled).
  - The tap is a **cost without the tap symbol**, so summoning sickness does **not**
    prevent tapping an Officer that entered this turn. (Only a `{T}`/`{Q}` symbol in the
    cost would invoke summoning sickness.) This is an important bot/human edge case.
  - The seven taps happen on activation, before the ability goes on the stack. If the
    ability is countered, the Officers stay tapped.
  - If a cost-payment replacement or "you can't tap" effect applies, honor it.
- **Effect (resolution):** search your library for a card with the Spacecraft subtype.
  - "Search … for a [quality] card" in a hidden zone: the player may **fail to find**
    even if a legal card exists (per the hidden-zone search rule); the search is not
    mandatory to succeed. If no legal card exists, the search simply finds nothing.
  - The search is private (the searcher looks); the found card becomes public when it is
    put onto the battlefield.
  - Put the found card **onto the battlefield** (not cast; no cast triggers; enters
    triggers apply). It enters under the ability controller's control.
  - It enters **with seven charge counters on it**. This is an "enters with counters"
    replacement effect applied as it enters; it is in addition to any counters the card
    would otherwise enter with. Counter-doubling effects (e.g., Doubling Season, if
    modeled) apply to the charge counters if the permanent is one they affect; the
    engine must decide and test the interaction. Charge counters are a distinct counter
    type, not +1/+1.
  - Then **shuffle** the library, always, even if nothing was found. Shuffle triggers
    ("whenever you shuffle your library") fire.
  - If the found permanent would enter with a replacement (tapped, etc.), apply normally.
  - The ability does not target; the spell/permanent is found, not targeted.
- **Search triggers:** "Whenever you search your library" effects must fire.
- **If the ability is activated and Picard leaves in response:** the ability still
  resolves (it has no target). The search/put/shuffle still happen.
- **If the found card is a Spacecraft that is also a creature/Vehicle:** it enters as its
  card's default characteristics (not crewed/activated), with seven charge counters.

Choices, seats and edge cases:
- **Human:** show the lord; offer the cast trigger token creation automatically; for the
  activated ability, a tap-seven selection UI that enforces "untapped Officer", distinct
  permanents, and allows summoning-sick Officers; then a library search modal (reuse the
  existing `LibrarySearchModal`, generalized beyond lands) with the option to find
  nothing; show the permanent entering with seven charge counters.
- **Bot:** evaluate the lord for combat; create the token on its own creature/Spacecraft
  casts; decide when tapping seven Officers is worth it (assess board cost vs a
  Spacecraft); choose which Spacecraft to find; handle the "fail to find" option; never
  tap a tapped/non-Officer permanent; must not assume summoning sickness blocks the tap
  cost.
- Edge: a Spacecraft spell that is also a creature triggers once.
- Edge: casting a creature spell with Picard absent (e.g., Picard was destroyed before
  the cast) does not trigger.
- Edge: two Picards cannot be under one controller (legend rule); a copy under an
  opponent does not trigger on your casts.
- Edge: if the search finds a Spacecraft that is a legendary permanent already on the
  battlefield, it enters and the legend rule applies as an SBA (controller chooses).
- Edge: charge counters must persist and be distinct from +1/+1; the current single
  numeric `counters` field would conflate them.
- Edge: if the ability's cost is paid but the ability is countered, no search, Officers
  stay tapped.
- Edge: token Officers count as Officers for the tap cost; they can be tapped even if
  they entered this turn.

### Shared primitives needed

- **Existing to reuse:** mana payment, creature combat, legend-rule handling (if
  present), zones, `buildTokenCard` as a base, `LibrarySearchModal`, `StackOverlay`.
- **Missing:**
  - A **lord/anthem continuous effect** in layer 7c with "other" semantics and live
    updates.
  - A **cast-trigger system** keyed on card type and subtypes (creature / Spacecraft),
    including cast-from-any-zone and cast-without-paying.
  - **Token creation** with arbitrary P/T, colors and subtypes (the current builder only
    knows Treasure and Spirit Soldier); token identity and enters triggers.
  - An **"tap N permanents with subtype you control" cost** (distinct permanents,
    untapped, no summoning-sickness gate, paid on activation).
  - A **general library search** beyond lands (any card quality), with fail-to-find,
    private search, put-onto-battlefield and mandatory shuffle.
  - **Typed counters** (charge counters) separate from +1/+1, plus "enters with N
    counters" as a replacement effect and counter-doubler interaction.
  - **Subtype predicates** for Spacecraft and Officer used by cast triggers, costs and
    targeting.
  - Bot policy hooks for the tap-seven decision, search choice and lord evaluation.

---

## 5. Dragon Scales

- **Name / id:** Dragon Scales — `8e78b364-015d-4074-ad9e-55c973ce2f4b` (SCG, common)
- **Cost / type:** `{1}{W}`; Enchantment — Aura; white; color identity W.
- **Keywords:** Enchant (the Aura keyword).
- **Oracle text:**

  > Enchant creature
  > Enchanted creature gets +1/+2 and has vigilance.
  > When a creature with mana value 6 or greater enters, you may return this card from
  > your graveyard to the battlefield attached to that creature.

### What must be implemented

Aura characteristics and casting:
- An Aura with "enchant creature". It can be cast only targeting a creature on the
  battlefield. If the target leaves or becomes an illegal object while the Aura is on the
  stack, the Aura is countered by the game rules (fizzle) and put into its owner's
  graveyard.
- It enters the battlefield attached to the chosen creature. Attaching/aura rules:
  an Aura attached to an illegal object (or unattached) is put into its owner's graveyard
  as a state-based action. Attaching is not targeting.
- The Aura's controller is its owner (for a normal cast); if it is returned by the trigger
  below, it enters under its owner's control (the trigger's controller).
- Auras can be destroyed/exiled like any enchantment; when the Aura leaves, the bonus
  ends immediately.
- Protection matters for attachment: an Aura with "enchant creature" cannot be attached
  to a creature with protection from the Aura's color (white), and an Aura already
  attached to a creature that gains protection from white falls off (SBA). This applies
  to the graveyard-return trigger too.

Static bonus ("Enchanted creature gets +1/+2 and has vigilance"):
- A layer-7c +1/+2 to the enchanted creature and a layer-6 grant of vigilance. The
  effect applies only while the Aura is attached to that creature; if the Aura moves or
  leaves, the bonus ends. It applies to the creature as long as it is a creature; if the
  enchanted permanent stops being a creature, the Aura's "enchant creature" is no longer
  satisfied and the Aura is put into the graveyard (SBA), ending the bonus.
- Vigilance: attacking does not cause the creature to tap (and it can still block).
  Must be wired into combat in both seats.

Graveyard trigger ("When a creature with mana value 6 or greater enters, you may return
this card from your graveyard to the battlefield attached to that creature"):
- A **triggered ability that functions from the graveyard**. The engine must collect
  triggers from Aura cards in graveyards, not only from battlefield permanents.
- **Trigger event:** a creature enters the battlefield (any player's, including the
  trigger controller's own creatures and tokens). The condition is the entering
  permanent's mana value ≥ 6. Mana value rules that must be handled:
  - a normal card: its printed mana value;
  - a token: mana value 0 (so tokens never satisfy it);
  - a copy: the copy's mana value (copiable values), not the original's;
  - a double-faced card on the battlefield: the front face's mana value (as it enters);
  - a split card / adventure: the appropriate combined/front-face value per the engine's
    MV rule;
  - +1/+1 counters, cost reductions and alternative costs do not change mana value.
  The engine must use one shared mana-value function for the entering permanent.
- **Controller:** the owner of the Dragon Scales card in the graveyard controls the
  trigger, regardless of who controls the entering creature.
- **Optional:** "you may" — on resolution the owner chooses to return or not.
- **Resolution:**
  - If the card is no longer in the graveyard (moved/exiled), nothing happens.
  - If "that creature" is no longer on the battlefield, nothing happens (the card stays
    in the graveyard; the effect cannot return it attached to a gone object).
  - If "that creature" is on the battlefield but is not a legal object to enchant (e.g.,
    it has protection from white, or it is no longer a creature), the return cannot be
    completed; the card stays in the graveyard. Document this as the rule and test it.
  - Otherwise, return the card to the battlefield attached to that creature. It is **not
    cast** (no cast triggers); it enters (enters triggers for enchantments apply). Its
    controller is its owner. It does not target.
  - The return is a zone change; "leaves the graveyard" triggers fire.
- **Multiple triggers:** each Dragon Scales in any graveyard triggers separately on the
  same entering creature. If two copies exist, both trigger; the first to resolve returns
  its card; the second resolves with its card still in the graveyard and can also return
  (they are different cards) — both can end up attached to the same creature. If the
  same card somehow has two triggers, the second does nothing.
- **Simultaneous enters:** if two MV≥6 creatures enter at once, the trigger fires for
  each; the owner chooses targets? No — the trigger is not targeted; each trigger's
  "that creature" is fixed. The owner may return one Aura to one creature per trigger,
  resolving them one at a time; the Aura can only be in one place, so only the first
  return of a given card succeeds.
- **Aura state-based actions:** after the return, if the attachment is illegal for any
  reason, the Aura is put into the graveyard immediately (SBA).
- **Copies/tokens:** a token copy of Dragon Scales is not a card; if it would be in a
  graveyard it ceases to exist, so it cannot be returned by this ability. Only real cards
  in a graveyard can be returned.

Choices, seats and edge cases:
- **Human:** a may-prompt when the trigger resolves ("return Dragon Scales attached to
  <creature>?"); if declined, it stays in the graveyard. The Aura's bonus/vigilance must
  be shown on the enchanted creature. The trigger must be visible even while the Aura is
  in the graveyard.
- **Bot:** must track its own Dragon Scales in the graveyard, evaluate whether the
  entering MV≥6 creature is worth re-attaching to, and use the vigilance bonus in combat
  evaluation. It must not forget the trigger when the Aura is in the graveyard.
- Edge: a creature with mana value exactly 6 triggers; 5 does not.
- Edge: a token with a high mana value still has mana value 0 and does not trigger.
- Edge: the trigger fires for an opponent's MV≥6 creature too; the Aura's owner may
  return it attached to the opponent's creature (a real, legal play).
- Edge: if the creature leaves before resolution, no return.
- Edge: if the Aura is exiled in response, no return.
- Edge: if the creature has protection from white, the return fails (protection prevents
  enchanting).
- Edge: if Dragon Scales is returned and then the creature is destroyed, the Aura is put
  into the graveyard by the SBA and can trigger again on a later MV≥6 creature.
- Edge: an Aura returned to the battlefield attached is not "cast", so "when you cast an
  Aura" triggers do not fire; "when an enchantment enters" do.
- Edge: multiple Auras attached to the same creature are allowed.

### Shared primitives needed

- **Existing to reuse:** `equipment.ts` attach bookkeeping as a starting point, zones,
  keyword granting (vigilance) — but vigilance combat behavior is missing, P/T effects.
- **Missing:**
  - A **general Aura engine**: enchant restriction, attach/detach, SBA for illegal
    attachments, protection interaction, and "enters attached" from a non-cast effect.
  - **Graveyard-zone triggered abilities** (trigger collection from graveyards), with the
    trigger's controller = card owner.
  - A shared **mana-value function** for entering permanents (tokens 0, copies use
    copiable MV, DFC front face, etc.).
  - An **"enters with mana value ≥ N" trigger filter** and an **optional return**
    resolution.
  - **Vigilance** in the combat engine for both seats.
  - **Return-from-graveyard-to-battlefield-attached** as a zone-change primitive with
    the failure cases above.
  - Layer-6 keyword grant with an attachment-dependent duration.

---

## 6. Yamabushi's Flame

- **Name / id:** Yamabushi's Flame — `1a9bacba-55c4-4b92-bdd9-01b6035ed1b2` (CHK, common)
- **Cost / type:** `{2}{R}`; Instant; red; color identity R.
- **Keywords:** none.
- **Oracle text:**

  > Yamabushi's Flame deals 3 damage to any target. If a creature dealt damage this way
  > would die this turn, exile it instead.

### What must be implemented

Casting and damage:
- Red instant, instant timing, uses the stack, can be responded to/countered.
- "Deals 3 damage to any target": the target may be a creature, player, planeswalker or
  battle (the same any-target model as #1). Target chosen on cast; if the target becomes
  illegal before resolution, the spell does not resolve (it has a single target; all
  targets illegal → fizzle). Damage is dealt on resolution by the spell (source is the
  spell, a red source). Damage to a player/planeswalker/battle is handled normally.
- Damage prevention/replacement applies. If the damage is prevented or replaced, the
  creature was not "dealt damage this way" and the exile rider does not apply to it.

The exile replacement ("If a creature dealt damage this way would die this turn, exile it
instead"):
- This is a **replacement effect**, not a triggered ability. It is created as the spell
  resolves, for the specific creature(s) actually dealt damage by this spell, and lasts
  **until end of turn** (it is a delayed continuous effect with a turn duration).
- It replaces the event "this creature would be put into a graveyard from the
  battlefield" with "exile this creature instead". It applies to **any** death of that
  creature this turn, not only death from this damage: destruction, lethal damage,
  sacrifice, 0 toughness, legend rule, etc. If the creature would die, exile instead.
- It does **not** apply to:
  - exile, bounce, or other zone changes that are not "dying";
  - a creature that was not actually dealt damage by this spell (prevented/replaced
    damage, or a different target);
  - a player/planeswalker/battle (only creatures are covered);
  - a new object — if the creature leaves and returns, the returned object is a new
    object with no memory of the damage, so the rider does not apply to it.
- Timing of application: the rider is in place from the moment the damage is dealt
  (during the spell's resolution). If the damage is lethal, the creature is exiled by the
  state-based-action/destruction replacement instead of going to the graveyard — the
  damage and the exile are one resolution.
- If the creature is indestructible when dealt lethal damage, it does not die now; the
  rider remains for the rest of the turn and will exile it if it would die later this
  turn (e.g., after losing indestructible).
- If the creature stops being a creature after being dealt damage, "would die" only
  applies while it is a creature; a noncreature permanent that would be put into a
  graveyard is not "dying", so the rider would not apply. Document and test this
  characteristic check.
- **Multiple sources/copies:** if the spell is copied, each copy creates its own rider
  for the creatures it damages; if a creature is dealt damage by both, both replacements
  apply to the same "would die" event and the first applicable replacement (exile) wins;
  the others are redundant (no double exile).
- **Tokens:** a token dealt damage that would leave the battlefield ceases to exist
  either way; the visible result is the same, but the engine must not crash on a token in
  the exile path.
- **Cleanup:** the rider expires at end of turn (cleanup step). It must be removed from
  the effect list then.

Choices, seats and edge cases:
- **Human:** target prompt (any target), damage display, and a clear "will be exiled
  instead of dying this turn" marker on the damaged creature so the player can plan
  around it.
- **Bot:** must use the same any-target and rider logic; must understand that a creature
  it damages is exiled if it dies this turn (affects whether to target a recursive
  creature, and graveyard-matters decisions). It must not treat the rider as a triggered
  ability or as "only lethal damage".
- Edge: damage to a player does not create a rider.
- Edge: damage to a planeswalker that dies does not exile (not a creature).
- Edge: if the damage is fully prevented, no rider.
- Edge: if the creature is dealt 3 nonlethal damage and later destroyed this turn, it is
  exiled instead of dying.
- Edge: if the creature is sacrificed this turn after being damaged, it is exiled instead
  (sacrifice is "would die").
- Edge: if the creature is returned to hand this turn, it is not exiled (not dying).
- Edge: if the creature is dealt damage and then a different effect exiles it, normal
  exile.
- Edge: if the creature leaves and returns this turn, the new object is not covered.

### Shared primitives needed

- **Existing to reuse:** stack, instant timing, mana payment, creature damage marking.
- **Missing:**
  - An **any-target damage resolver** with source identity and prevention/replacement
    hooks (shared with #1 and #7).
  - A **replacement-effect framework** with:
    - "would be put into a graveyard from the battlefield → exile instead",
    - per-object provenance (which spell/instance dealt the damage),
    - a duration (until end of turn) and cleanup.
  - **Per-object damage provenance** ("dealt damage by this source this turn") tracked
    across the turn.
  - Correct **fizzle** handling for a single-target spell whose target is illegal.
  - A visible "will be exiled" status for the human seat and an equivalent bot predicate.

---

## 7. Rod of Spanking

- **Name / id:** Rod of Spanking — `cfe7ff52-aa0e-4a97-8a36-b67518a020d7` (UNH, uncommon;
  silver-bordered / acorn).
- **Cost / type:** `{1}`; Artifact; colorless; color identity none.
- **Keywords:** none.
- **Flavor:** "Minutes before the campus watch busted pledge week at the Alpha Beta
  Unlimited house . . ."
- **Oracle text:**

  > `{2}`, `{T}`: This artifact deals 1 damage to target player. Then untap this artifact
  > unless that player says "Thank you, sir. May I have another?"

### What must be implemented

Characteristics:
- Colorless artifact, mana value 1. Normal artifact permanence; it can be tapped,
  untapped, destroyed, etc. It has no static ability.
- Silver-bordered (Unhinged) / acorn card: not legal in sanctioned constructed. If the
  app supports it at all, it must still resolve its rules text; the legality marker is a
  deck-building/format concern, not a play concern.

Activated ability (`{2}`, `{T}:`):
- An **activated ability**, not a mana ability: uses the stack, can be responded to,
  instant speed.
- **Cost:** `{2}` generic mana and the tap symbol `{T}`. The artifact must be untapped to
  activate. Tapping is a cost; if the ability is countered, the artifact stays tapped.
  Summoning sickness does not apply (artifacts are not creatures and the cost is on the
  artifact itself; if the artifact became a creature, the `{T}` cost would then be gated
  by summoning sickness — handle via the general `{T}` rule).
- **Target:** "target player" — exactly one player, any player including the controller.
  Not a creature, planeswalker or battle. Target chosen on activation; if the player
  leaves the game before resolution, the ability has no legal target and is removed.
- **Damage:** 1 damage to that player on resolution, dealt by the artifact (a colorless
  source). Damage triggers ("whenever a source deals damage to you", "whenever you're
  dealt damage") fire; life loss may cause a loss after resolution via SBAs.

The Un-set "say" clause ("Then untap this artifact unless that player says '…'"):
- This is a real game action for the Un-set: the **targeted player** (not the
  controller) decides whether to say the phrase while the ability resolves. It does not
  use the stack, does not require priority, and cannot be responded to.
- Wording logic: by default the artifact **untaps**; if the targeted player says the
  exact phrase, the artifact **does not untap**. So "saying it" is the way the targeted
  player *prevents* the untap (the flavor joke is that they ask for another hit, so the
  Rod stays tapped).
- The phrase is exact: `Thank you, sir. May I have another?` (including the period and
  question mark). The implementation should present it as a one-click/prompt choice to
  the targeted player; it must not silently default or leak another player's choice.
- The targeted player may be the controller; then the controller makes the choice.
- If the artifact has left the battlefield before resolution, the untap does nothing (and
  the damage still happens if the target is legal). If the artifact is already untapped
  (e.g., untapped by another effect), the conditional untap is a no-op.
- If the targeted player has a restriction ("can't say" — not a real rule; no such
  effects), ignore; no other card interacts with the saying.
- The damage and the conditional untap happen in the same resolution, in order (damage
  first, then the untap check). The untap happens even if the damage reduced the player
  to 0 or less; the game loss is checked after the ability finishes.

Choices, seats and edge cases:
- **Human:** activation prompt (cost, target player), then a prompt to the targeted
  player to say the phrase or not. If the targeted player is the local human, show the
  choice; if it is a remote/other human, route the prompt to them.
- **Bot:** as the targeted player, the bot must choose whether to say the phrase
  (preventing the untap) based on whether the Rod untapping is dangerous; as the
  controller, it must evaluate repeated activations (the Rod can untap itself if the
  opponent declines). The bot must use the same "say" choice hook.
- Edge: targeting yourself and declining to say it untaps the Rod, enabling loops with
  enough mana.
- Edge: targeting an opponent who says the phrase leaves the Rod tapped.
- Edge: if the artifact is destroyed in response, the damage still resolves but the
  untap does nothing.
- Edge: if the target player is eliminated in response (leaves the game), the ability has
  no legal target and is removed; no damage, no untap.
- Edge: the exact phrase is subtitle/flavor-sensitive; a digital prompt should show the
  phrase verbatim so the player can choose knowingly.
- Edge: the artifact is colorless; protection from artifacts/colorless applies to the
  damage only if the player has such protection (rare), and must be honored.

### Shared primitives needed

- **Existing to reuse:** mana payment, activated-ability timing, tap/untap state,
  artifact permanence, `canActivateTapAbility` as a base.
- **Missing:**
  - A **damage-to-player** resolver with source identity and damage triggers (shared with
    #1/#6).
  - An **"untap this artifact" effect** conditioned on a player choice, ordered after the
    damage in the same resolution.
  - A **"say" / Un-set player action** prompt primitive: a targeted-player choice that
    does not use the stack, routed to the correct seat, with a deterministic bot policy
    hook.
  - Proper **target-player legality** including "player has left the game" removal.
  - The general `{T}` cost / summoning-sickness rule for artifacts that become creatures
    (for completeness).

---

## 8. Macabre Reconstruction

- **Name / id:** Macabre Reconstruction — `abb6184c-e3d0-4275-b25b-95e4a64b26f3` (MKM, common)
- **Cost / type:** `{3}{B}`; Sorcery; black; color identity B.
- **Keywords:** none.
- **Flavor:** "Eyewitness testimony, coming right up! Just let me finish regenerating
  their eyes." — Nelo, Agency coroner
- **Oracle text:**

  > This spell costs `{2}` less to cast if a creature card was put into your graveyard
  > from anywhere this turn.
  > Return up to two target creature cards from your graveyard to your hand.

### What must be implemented

Casting and timing:
- Black sorcery: cast only during the controller's main phase, with priority, while the
  stack is empty. Uses the stack; can be countered.
- The cost-modification ability is a static ability on the card that is evaluated when
  determining the spell's total cost, from the zone it is cast from (normally hand).

Cost reduction ("This spell costs {2} less to cast if a creature card was put into your
graveyard from anywhere this turn"):
- Static self-cost-modifier. Condition: at least one **creature card** was put into the
  controller's graveyard **from anywhere** at any point **this turn** (since the turn
  began), before the cost is determined.
  - "Creature card": a card whose card type includes creature in the zone it was put
    into / as it moved. Front face for a DFC in the graveyard. Tokens are not cards and
    do not count (they cease to exist). A card put into the graveyard face down is turned
    face up in the graveyard; use its front face.
  - "From anywhere": battlefield (dies), hand (discard), library (mill), exile, stack (a
    countered creature spell goes to the graveyard and is a creature card), command zone
    (a commander put into the graveyard), etc.
  - It does **not** matter who caused the move: an opponent's effect that puts a creature
    card into your graveyard counts ("was put into your graveyard", not "you put").
  - The event tracker must log **events**, not inspect the current graveyard: a creature
    card put in and then removed still counts for the turn.
- If the condition is true at cost-determination time, reduce the total cost by `{2}`.
  {3}{B} → {1}{B}. Only the generic portion is reduced; the colored `{B}` remains. The
  total can't go below {0} (not an issue here). Other cost increases/reductions stack in
  the normal order; the engine must apply reductions after increases and clamp at 0.
- The condition is checked once, at casting. It cannot become true later for this cast.
- If the condition is false, the full `{3}{B}` is charged.
- If the spell is cast without paying its mana cost, the reduction is irrelevant but the
  ability is still consistent.

Targeted return ("Return up to two target creature cards from your graveyard to your
hand"):
- "Up to two" means **0, 1 or 2** targets, chosen on cast. Each target must be a creature
  card in the caster's graveyard at the time targets are chosen.
- The spell can legally be cast with zero targets (then it resolves and does nothing).
- Per-target resolution: if a chosen target is no longer in the graveyard (or is no
  longer a creature card there) at resolution, that target is illegal and is skipped.
  The other legal targets are returned.
- If the spell has targets and **all** of them are illegal at resolution, the spell does
  not resolve (fizzle) and is removed from the stack; nothing is returned. (If it was
  cast with zero targets, this rule does not apply — it resolves doing nothing.)
- Returned cards go to the caster's hand. "Leaves the graveyard" triggers fire; "card put
  into your hand" triggers fire if any exist.
- The return is one instruction; the cards are returned simultaneously.

Choices, seats and edge cases:
- **Human:** show the reduced cost when the condition is met (and why); prompt for 0–2
  creature cards in the graveyard as targets; prevent selecting non-creature cards;
  handle the "target left the graveyard" case at resolution.
- **Bot:** must know whether a creature card entered its graveyard this turn (to value
  the card at {1}{B} vs {3}{B}); must choose up to two creature cards worth returning;
  must handle the zero-target cast and the fizzle case.
- Edge: a creature card put into the graveyard by an opponent's mill/discard counts.
- Edge: a creature token that dies does not count (not a card).
- Edge: a creature card put into the graveyard and then returned to hand still counts
  for the turn.
- Edge: exactly two copies of a creature card — both are separate targets.
- Edge: if one target is exiled in response, the other is still returned.
- Edge: if both targets are exiled in response, the spell fizzles (all targets illegal).
- Edge: if the spell is copied, the copy copies the targets as it was cast (targets are
  copied, not re-chosen).
- Edge: cost reduction is evaluated before the spell is put on the stack; a creature card
  put into the graveyard in response to the cast does not reduce the already-paid cost.

### Shared primitives needed

- **Existing to reuse:** mana parsing/payment, cost-reduction hooks
  (`applyGreatestPowerCostReduction` as a model), stack, sorcery timing, zones, graveyard.
- **Missing:**
  - A **per-turn zone-change event log** for "creature card put into your graveyard this
    turn", with card-type-at-the-time and token exclusion; queryable at cost time.
  - A **general cost-modifier pipeline** (self cost reduction, increases + reductions,
    generic-only floor at 0) applied before payment.
  - **Multi-target "up to N" targeting** with per-target legality and the
    all-targets-illegal fizzle rule.
  - **Graveyard-to-hand return** for multiple cards simultaneously.
  - A **creature-card-in-graveyard predicate** (front-face-aware) shared by both seats.
  - A cost-display UI and a bot valuation hook for the reduced cost.

---

## 9. Rime Dryad

- **Name / id:** Rime Dryad — `7a93e6ce-1295-41f8-b454-2dfe321481a6` (ICE, common)
- **Cost / type:** `{G}`; Creature — Dryad; 1/2; green; color identity G.
- **Keywords:** Snow forestwalk (a variant of landwalk; the card's `keywords` column is
  empty because the printed keyword is the composite "snow forestwalk").
- **Oracle text:**

  > Snow forestwalk (This creature can't be blocked as long as defending player controls
  > a snow Forest.)

### What must be implemented

Characteristics and combat:
- Green 1/2 Dryad. Normal creature combat, summoning sickness, damage, etc. No static
  ability other than the evasion keyword.

Snow forestwalk (evasion / blocking restriction):
- A **static evasion ability** that functions only while Rime Dryad is on the battlefield.
  It is a blocking restriction: as long as the defending player controls a **snow
  Forest**, Rime Dryad can't be blocked (by any creature).
- "Defending player" is the player being attacked. In a multiplayer game with multiple
  attackers/defenders, evaluate per defending player: Rime Dryad is unblockable by a
  given defender iff that defender controls a snow Forest. When attacking a planeswalker
  or battle, the defending player is its controller.
- "Snow Forest" = a permanent (normally a land) with the **snow supertype** and the
  **Forest land subtype**. Both are required:
  - a basic Snow-Covered Forest counts;
  - a nonbasic snow land with Forest (e.g., "Snow Land — Forest Plains",
    "Snow Land — Forest Island", "Snow Land — Mountain Forest", "Snow Land — Swamp
    Forest") counts;
  - a non-snow Forest does **not** count;
  - a snow land without the Forest subtype (e.g., Snow-Covered Island) does **not**
    count.
- The supertype/type check must survive type-changing effects: if the land loses the
  Forest subtype it stops counting; if another permanent is made a snow Forest it counts.
  Phased-out permanents are not controlled and do not count. Tapped/untapped is
  irrelevant.
- The condition is evaluated when blockers are declared (and continuously for effects
  that ask about the ability). If the defending player gains a snow Forest after blockers
  are declared, it does not retroactively un-block; if they lose it before blockers are
  declared, Rime Dryad can be blocked.
- The evasion is not the same as "Forestwalk": a defending player controlling a non-snow
  Forest does not make Rime Dryad unblockable; only a snow Forest does.
- It does not prevent the creature from being targeted, dealt damage, or killed; it only
  stops blocking.
- Effects that let a creature block "as though it had no abilities" or "as though it had
  flying" do not let it block a landwalk creature; only removing the landwalk ability or
  an effect that specifically allows blocking them ("can block creatures with landwalk
  as though they didn't have landwalk") does. Document the exact bypass set the engine
  supports.
- If Rime Dryad is not on the battlefield (hand, graveyard, library, exile, command), the
  ability does not function.

Choices, seats and edge cases:
- **Human:** the block-legality UI must grey out/forbid blocking Rime Dryad when the
  defending player controls a snow Forest, and show why. The evasion status must be
  visible on the creature.
- **Bot:** as the attacker, must know which defenders it can safely attack (or which
  blockers can't block it); as the defender, must not offer illegal blocks and must
  value a snow Forest for defense. Same predicate as the human seat.
- Edge: a snow Forest that is a creature (animated) still counts (it is a land with the
  type while it remains one).
- Edge: a Forest that is also a Plains and snow counts.
- Edge: two defending players — one controls a snow Forest, the other does not; evaluate
  separately.
- Edge: a token copy of a snow Forest counts if it has the snow supertype and Forest
  subtype.
- Edge: the defending player controls a snow Forest but it is phased out — does not
  count.
- Edge: the defending player controls the land but it is not a land (impossible under
  normal rules) — use the type predicate, not the card's printed type.
- Edge: Rime Dryad with multiple landwalk abilities (if granted) — unblockable if any one
  condition is met.

### Shared primitives needed

- **Existing to reuse:** creature combat, block-declaration model, keyword predicates,
  `cardHasKeyword` (needs to recognize the composite landwalk keyword).
- **Missing:**
  - A **landwalk evasion family** (forestwalk, islandwalk, swampwalk, mountainwalk,
    plainswalk, and their snow variants) as blocking restrictions, evaluated per
    defending player.
  - **Snow supertype** tracking and **land subtype** predicates that survive type
    changes.
  - A **blocking-restriction engine** that combines multiple restrictions (this and #2's
    Coward/Warrior rule) and reports legal blockers with reasons.
  - **Per-defending-player combat legality** for multiplayer/planeswalker attacks.
  - Keyword parsing that recognizes "snow forestwalk" and maps it to the correct
    predicate rather than treating it as an unknown string.

---

## 10. Surging Might

- **Name / id:** Surging Might — `aa51adee-b343-4a03-8fa0-0d86244db5b7` (CSP, common)
- **Cost / type:** `{2}{G}`; Enchantment — Aura; green; color identity G.
- **Keywords:** Enchant, Ripple.
- **Oracle text:**

  > Enchant creature
  > Enchanted creature gets +2/+2.
  > Ripple 4 (When you cast this spell, you may reveal the top four cards of your
  > library. You may cast spells with the same name as this spell from among those
  > cards without paying their mana costs. Put the rest on the bottom of your library.)

### What must be implemented

Aura and static bonus:
- "Enchant creature": cast only targeting a creature; if the target is illegal at
  resolution, the Aura is countered by game rules (fizzle) and goes to the graveyard.
  Attached Aura with an illegal host is put into the graveyard by SBA.
- "Enchanted creature gets +2/+2": a layer-7c continuous effect while attached. Ends
  when the Aura leaves or moves; applies only while the permanent is a creature (if it
  stops being a creature, the Aura's enchant restriction fails and it is put into the
  graveyard).
- Protection-from-green prevents enchanting and knocks the Aura off if gained later, per
  the Aura rules.

Ripple 4:
- **Ripple is a triggered ability** (keyword). "Ripple 4" = "When you cast this spell, you
  may reveal the top four cards of your library. You may cast any number of spells with
  the same name as this spell from among those cards without paying their mana costs. Put
  the rest on the bottom of your library in any order." (The card's reminder text omits
  the ordering clause; the keyword's rules text controls — confirm against the installed
  rules reference and record the chosen order rule.)
- **Trigger event:** the spell is **cast**. It is a cast trigger, put on the stack above
  the Surging Might spell; it resolves before the spell. It triggers for casts from any
  zone and for casts without paying (cascade, ripple itself, etc.). It does **not**
  trigger for copies (a copy is not cast).
- **Controller:** the caster controls the trigger.
- **Optional reveal:** "you may" — the caster chooses whether to reveal. If they decline,
  nothing else happens (no reveal, no bottom placement). Declining does not affect the
  spell.
- **Reveal:** reveal the top four cards of the library (or all remaining cards if fewer
  than four). The reveal is public. The revealed cards stay revealed while the trigger
  resolves.
- **Cast from the reveal:** the caster may cast **any number** of the revealed cards whose
  **name is exactly this spell's name** ("Surging Might"), without paying their mana
  costs. Details:
  - Each is cast one at a time, during the resolution of the trigger. Casting during a
    resolution ignores normal timing restrictions (like cascade), so the Aura can be cast
    even outside the controller's main phase.
  - Each cast still requires a legal target for "enchant creature" (a creature on the
    battlefield) and any other casting requirements; if there is no legal target for a
    particular revealed copy, that copy cannot be cast.
  - "Without paying their mana costs" is an alternative cost; additional costs (none on
    this card) would still be paid. Mana value is unchanged.
  - Each cast copy goes on the stack above the resolving trigger. After the current
    trigger finishes, the stack resolves newest-first; each such Surging Might has its
    own Ripple 4 trigger, which goes above it and can chain.
  - The copies' own Ripple triggers reveal from the library **after** the current
    trigger's "put the rest on the bottom" has been performed (the rest are placed as
    part of the current trigger's resolution), so the chain sees the cards below the
    original top four. Document and test this sequencing.
  - If a revealed card is a Surging Might but is not cast, it is part of "the rest".
- **Bottom placement:** after the cast choices, put the remaining revealed cards (those
  not cast) on the **bottom of the library in any order**, chosen by the controller. This
  is mandatory once the reveal happened. The order is chosen by that player; the
  information is hidden from opponents after placement (they saw the cards, but not the
  chosen order).
  - If no cards were cast, all revealed cards go to the bottom.
  - The library bottom order must be deterministic/testable; the chooser is the caster.
- **Chaining:** a revealed Surging Might that is cast triggers Ripple 4 again; this can
  continue until no more copies are revealed/cast. Each trigger is independent.
- **If the original spell is countered** after the trigger is on the stack: the trigger is
  above it and resolves first (the ripple happens); the spell may then be countered. If
  the trigger is countered (e.g., Stifle), no reveal/cast/bottom happens; the spell still
  resolves normally.
- **If the spell is copied** (e.g., Fork), the copy is not cast, so no Ripple trigger for
  the copy.
- **Library short:** if the library has fewer than four cards, reveal all (then bottom
  them if not cast). If the library is empty, reveal nothing, and the "rest" is empty.

Choices, seats and edge cases:
- **Human:** a reveal UI showing the top four; per-card "cast" toggles with target
  selection for each Aura; an ordering UI for the bottom placement; a may-prompt to
  reveal at all. Show the chained triggers.
- **Bot:** must decide whether to reveal (nearly always yes for value), which copies to
  cast (evaluate targets/board), and the bottom order (a real hidden-information choice);
  must respect "same name", legal targets and the timing override; must handle chained
  triggers without infinite loops.
- Edge: a revealed card with the same name but not castable for lack of a creature target
  stays in the rest.
- Edge: the original Surging Might resolves after the ripple chain, enchanting its own
  target (chosen on cast); if that target is gone, it fizzles.
- Edge: if the caster declines the reveal, no cards are moved.
- Edge: exactly four cards revealed and all cast → nothing goes to the bottom.
- Edge: a cast copy's own Ripple reveals the next four (the previous rest already on the
  bottom).
- Edge: the Aura is green; protection from green prevents enchanting.
- Edge: the "same name" test is the English card name; a copy with a different name does
  not qualify.
- Edge: if the trigger is countered, the revealed cards were never revealed (counter the
  trigger before it resolves) — no bottom placement.

### Shared primitives needed

- **Existing to reuse:** mana payment, stack, Aura attach framing (`equipment.ts` as a
  model), `LibrarySearchModal`/`ScryModal` as UI starting points, P/T effects.
- **Missing:**
  - A **on-cast triggered ability** system keyed to the cast event (shared with #4).
  - A **reveal-top-N** primitive with public reveal state.
  - **Cast-from-reveal without paying** during resolution, including:
    - the timing override (cast during resolution),
    - per-card legal-target checks (Aura targets),
    - alternative-cost handling,
    - chained triggers from the newly cast spells.
  - **Library bottom placement in a player-chosen order**, with hidden-information
    discipline and deterministic test support.
  - **Ripple keyword** implementation (parameterized N) and its chain sequencing.
  - A **may-reveal** prompt and a bot policy hook for reveal/cast/order.
  - Aura enchant/target legality shared with #5.

---

## Slice-wide missing primitives (consolidated)

These are the reusable pieces this slice needs; build once and share between the human
and bot seats.

1. **General damage resolver** — any target (creature, player, planeswalker, battle),
   source identity/color, prevention and replacement hooks, per-turn damage provenance.
2. **Trigger engine extensions** — dies/leaves-the-battlefield triggers with
   last-known-information and APNAP ordering; graveyard-zone triggers; cast triggers;
   optional ("you may") triggers; trigger removal when no legal target exists.
3. **Replacement-effect framework** — "would die → exile", "enters with N counters",
   duration until end of turn, and replacement ordering.
4. **Layer-aware continuous effects** — layer 4 type changes, layer 6 keyword grants,
   layer 7c P/T, with until-end-of-turn durations and attachment dependence.
5. **Combat legality predicates** — static blocking restrictions (Coward can't block
   Warrior; landwalk/snow forestwalk), trample, vigilance, summoning-sickness rules for
   `{T}` costs.
6. **Modal activated abilities** — per-object, per-turn chosen-mode memory; selectable
   remaining modes; correct reset on zone change and retention on counters.
7. **Costs** — "tap N permanents with subtype you control" (no tap symbol, no summoning
   sickness); `{T}` cost; cost-modifier pipeline with reductions and a 0 floor.
8. **Draw/discard** — multi-draw with replacements and empty-library loss; "discard N"
   with as-many-as-possible and event grouping; "unless" alternative resolution.
9. **Token creation** — arbitrary P/T, colors and subtypes beyond Treasure/Spirit
   Soldier.
10. **Library** — general search by card quality (not just lands), fail-to-find, reveal
    top N, cast-from-reveal without paying, bottom placement in a chosen order.
11. **Counters** — typed counters (charge counters) distinct from +1/+1, plus "enters with
    N counters" and doubler interaction.
12. **Aura engine** — enchant restriction, attach/detach, SBA, protection interaction,
    return-from-graveyard attached, and non-cast "enters attached".
13. **Zone-change event log** — per-turn queryable log for cost conditions (creature card
    put into your graveyard) and similar "this turn" checks.
14. **Targeting** — any target, target player, any creature, "up to N" multi-target with
    per-target legality and the all-targets-illegal fizzle rule.
15. **Type system** — snow supertype, land subtypes, artifact subtype Spacecraft and
    creature subtype Officer, dynamic type predicates that survive type changes.
16. **Mana value** — one shared function for tokens (0), copies (copiable MV), DFCs and
    split cards, used by Dragon Scales and any other MV check.
17. **Un-set "say" action** — a targeted-player, non-stack prompt with a bot policy hook.
18. **Bot parity hooks** — for every choice above (targets, modes, discard alternative,
    search, reveal/cast/order, say, tap-seven, damage targets), the bot must call the same
    resolver and receive the same legal-action list as the human, with hidden-information
    discipline.

## Coverage of this slice

| # | Name | scryfall_id | Audit result |
|---|------|-------------|--------------|
| 1 | Mudbutton Torchrunner | `20c19ccf-999b-4c7d-ae5b-f93555d08a7a` | audited (not implemented) |
| 2 | Kargan Intimidator | `abfedc47-6010-4c27-b9df-2df1689c3ccf` | audited (not implemented) |
| 3 | Thirst for Identity | `c3949f8c-d1c5-45c2-80ed-a57f4f9af86e` | audited (not implemented) |
| 4 | Captain Jean-Luc Picard | `b7114271-eb05-41e2-ad96-a34f53492312` | audited (not implemented) |
| 5 | Dragon Scales | `8e78b364-015d-4074-ad9e-55c973ce2f4b` | audited (not implemented) |
| 6 | Yamabushi's Flame | `1a9bacba-55c4-4b92-bdd9-01b6035ed1b2` | audited (not implemented) |
| 7 | Rod of Spanking | `cfe7ff52-aa0e-4a97-8a36-b67518a020d7` | audited (not implemented) |
| 8 | Macabre Reconstruction | `abb6184c-e3d0-4275-b25b-95e4a64b26f3` | audited (not implemented) |
| 9 | Rime Dryad | `7a93e6ce-1295-41f8-b454-2dfe321481a6` | audited (not implemented) |
| 10 | Surging Might | `aa51adee-b343-4a03-8fa0-0d86244db5b7` | audited (not implemented) |
