# Batch 009 — slice 07 (rows 861–870)

Read-only rules audit. No application code was changed and no coverage status was updated.

- Source rows: `database/card-rules/coverage.csv`, data rows 861–870 (1-based, header excluded; parsed as CSV records so quoted commas/newlines cannot shift the selection; the file has one record per line, so these are also CSV lines 862–871), batch 9.
- Catalog: `storage/app/database.sqlite` (`cards` table), read via `node:sqlite` in read-only mode. Each of the ten `scryfall_id` values matched exactly one row.
- Oracle text below is copied verbatim from the catalog, including line breaks, em dashes, the macron in "Hamato Ninpō" and the catalog's own punctuation.
- Goal: every ability, trigger, static effect, choice and edge case needed for 100% rules support in both the human seat and the bot seat.

| Row | Name | scryfall_id |
| --- | --- | --- |
| 861 | Ambush | `b7dd8623-b64a-4b47-a69d-ed62d44596fb` |
| 862 | Pongify | `299aa687-97a4-4fdd-8e73-2069e20fae43` |
| 863 | Bristlepack Sentry | `6aea6702-16a8-4073-9c83-fbea20a5fd32` |
| 864 | Troll Ascetic | `430fa067-cecd-4958-851b-5908a0765063` |
| 865 | Justice | `bb11e16f-edf5-4e0e-862b-b055fd800682` |
| 866 | Chart a Course | `7599d459-fe71-48f4-8c65-0f519bb63a68` |
| 867 | Hamato Ninpō | `30f96e3b-fa3b-4737-ad66-1876a2482f14` |
| 868 | Diabolic Edict | `4eabbed2-1399-4cf1-9eba-b53c56caced4` |
| 869 | Witch's Clinic | `d2422e3e-a923-4516-b87c-cac748354dca` |
| 870 | Chekov and McCoy | `eb40c889-15e0-4a01-bec1-2148b17ad382` |

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this card needs.
- **MISSING** — no implementation exists.

Existing building blocks inspected for this slice: `resources/js/lib/mtgRules.ts`,
`resources/js/lib/botEngine.ts`, `resources/js/lib/cardRules/trigger-stack.ts`,
`resources/js/lib/cardRules/equipment.ts`, `resources/js/lib/cardRules/land-search.ts`,
`resources/js/lib/cardRules/recursion-power.ts`, `resources/js/lib/cardRules/rhonas.ts`,
`resources/js/lib/cardRules/battlefield-entries.ts`, and the tabletop state/actions in
`resources/js/pages/Tables/Show.tsx`.

Baseline facts that decide most of this slice (checked in the repository):

- `CardInstance` / `BotPermanent` store a single scalar `counters: number`. It is used
  interchangeably for +1/+1 counters, planeswalker loyalty and "any permanent with counters"
  in `proliferate`. There is no counter kind, no marked-damage marker and no −1/−1 counter.
  `getInitialBattlefieldCounters` only seeds planeswalker loyalty.
- `castSpell` (`Show.tsx`) handles non-permanents by pushing a stack entry carrying
  `parseCardEffects(card)`; `resolveTopOfStack` / `resolveAllStack` then run those effects
  through `applyEffectsBatch`. Permanents run `parseCardEffects` immediately on cast as if the
  whole Oracle text were one ETB. Lands take a separate `playFromHand` branch that calls no
  effects at all.
- `parseCardEffects` is a flat regex sweep over the entire Oracle text. It recognises draw,
  gain/lose life, scry, surveil, a generic tutor, generic token creation, proliferate,
  destroy/exile/bounce "target|all|up to", counter-spell, and damage. It has no notion of
  ability boundaries, costs, conditions, "unless", "as long as", "only once each turn",
  "can't be regenerated", sacrifice, discard, keyword grants, regeneration or commander.
- `getTargetingSpec` only runs for instant/sorcery cards and can return only
  destroy / exile / bounce / fixed damage. It never restricts to creatures, never checks
  attacking/blocking status, never targets players, never checks hexproof/shroud/protection,
  and returns `null` for "sacrifice" and for any card that is not an instant/sorcery.
- `applyEffectsBatch` applies draw/life/tokens/scry to the **human** state. Its
  `destroy_or_exile_target` and `damage` cases are skipped when `deferTargeting` is true; the
  real target application lives in `handleTargetOwnPermanent` /
  `handleTargetOpponentPermanent`, which identify the target only by permanent uid.
- `cardHasKeyword` reads the `keywords` column (substring match) or the Oracle text when the
  keyword starts a line, follows a newline, or follows a comma. Nothing grants, removes or
  re-evaluates keywords continuously. `Troll Ascetic`'s `keywords` column contains
  "Hexproof,Regenerate"; "Regenerate" there is a catalog artifact, not a keyword ability.
- No combat state exists beyond `attackingUids` (a transient array in `Show.tsx`). There is no
  declare-blockers step for the human, no blocking status, no first-strike/double-strike damage
  step, no marked damage, no regeneration and no damage-event bus. The bot's `defendAgainst`
  is a heuristic that only checks whether a blocker survives and whether it has deathtouch.
- The bot engine (`botEngine.ts`) recognises only the fixed `SPELLS` registry and a small card
  catalog. Any hand card with no `SPELLS` entry and no special-cased name is put directly onto
  the battlefield as a permanent by `tryMainAction` (the `if (!spell)` branch), which is wrong
  for instant/sorcery cards. Bots have no stack, no activated abilities, no targeting, no
  regeneration, no counter-placement events and no upkeep choices.
- "attacked this turn" is not tracked anywhere: `attackingUids` is cleared when combat ends and
  after `dealCombatDamage`, and the bot's `runCombat` keeps no record.
- Commander identity is seat-specific: the human uses `commanderUids` (uids copied from the
  command zone) and the bots use `commanderKey` (a name). There is no shared "is a commander"
  predicate and no lookup from a battlefield permanent to its commander status.

---

## Primitive catalog (shared across this slice)

The IDs below are referenced by each card's "Primitives needed" section. "Where" names the
file(s) that would own the general capability, not a speculative new folder.

| ID | Primitive | Status | Where / note |
| --- | --- | --- | --- |
| P01 | Zone-change and game-event bus: `enters_battlefield`, `leaves_battlefield`, `dies`, `sacrificed`, `counter_placed`, `damage_dealt`, `life_changed`, with event identity and simultaneous-event batching ("one or more") | **MISSING** | All zone moves are direct `set*` calls in `Show.tsx`; bot moves are direct `sendFromBattlefield`/`drawCards`. No events exist. |
| P02 | Triggered-ability engine: trigger condition, trigger event, APNAP ordering, optional ("may"), "unless" payment, once-per-turn/per-ability-instance ledger, source-left independence, trigger-on-trigger | **PARTIAL** | `cardRules/trigger-stack.ts` has `putTriggersOnStack`/`resolveTop`/`resolveAll`, but nothing is wired to cards; `parsePhaseTriggers` handles only upkeep/end-step draw/life/scry/proliferate. |
| P03 | Continuous-effect/layer engine: layer 6 (add/remove abilities), layer 7c/7d (P/T, counters), durations ("until end of turn", indefinite), timestamps, dependency ordering | **MISSING** | No layers. P/T is `base + scalar counters`; no grant/remove of abilities; no expiry bookkeeping. |
| P04 | Shared effective-characteristics resolver: effective P/T, keyword set, color set, type/subtype set, controller, commander status — used by both seats | **MISSING** | `getEffectiveCreaturePower` (mtgRules), `botPower`/`botToughness` (botEngine) and `cardHasKeyword` are separate ad-hoc readers; none sees continuous modifiers. |
| P05 | Activated-ability framework: arbitrary costs (mana, tap, sacrifice, discard, life), cost payment, timing legality, activation-time targeting, stack use, fizzle | **PARTIAL** | `fixed-mana.ts`, `mana-activation.ts`, `filtered-mana.ts`, `chosen-mana.ts`, `land-search.ts` implement specific mana/tap/sacrifice activations. No general non-mana activated ability (e.g. "{1}{G}: Regenerate", "{2}, {T}: ..."). |
| P06 | Replacement-effect engine: regeneration shields, "can't be regenerated", indestructible, damage prevention/replacement, "instead" ordering and choice | **MISSING** | `entersTappedInfo` is a regex. No regeneration, prevention or replacement queue anywhere. |
| P07 | Combat engine: declare attackers, declare blockers, blocking status, first-strike and regular damage steps, damage assignment/order, marked damage, trample, deathtouch, lifelink, remove-from-combat | **MISSING** | `attackingUids` for the human; `defendAgainst` heuristic for the bot. No blockers for the human, no blocking status, no first strike, no marked damage. |
| P08 | Targeting legality: type/status filters, player and commander targets, hexproof/shroud/protection/ward, re-check at resolution/fizzle | **PARTIAL** | `getTargetingSpec` returns any-permanent destroy/exile/bounce/damage; `equipment.ts` has `TARGET_DENIAL_TEXT` and hexproof/shroud checks but they are not wired to spells. No player targets, no attacking/blocking filter, no creature-only filter. |
| P09 | Player targeting and forced-sacrifice choice: "target player", "sacrifices a creature of their choice", affected-player choice, empty-board no-op | **MISSING** | `TargetingSpec` has only permanent actions; no player targets and no sacrifice choice. |
| P10 | Sacrifice subsystem: sacrifice as cost and as effect, dies vs leaves-the-battlefield, bypasses indestructible/regeneration/protection, commander replacement to the command zone | **PARTIAL** | `moveCard`/`sacrificeForLandSearch`/`sacrificeTreasureForMana` move cards manually; `sendFromBattlefield` destroys. No sacrifice semantics and no dies triggers. |
| P11 | Damage-event system: source identity, source type and color, controller, amount actually dealt, recipient, one event per recipient, prevention/replacement, marked damage, lifelink bookkeeping | **MISSING** | Damage is applied ad hoc in `handleTargetOwnPermanent`/`handleTargetOpponentPermanent` and `defendAgainst`; no event, no source color, no marked damage, no trigger. |
| P12 | Discard subsystem: choose a card from hand, empty-hand no-op, discard triggers/replacements | **MISSING** | Only a cleanup heuristic exists (`runBotStep` discards down to 7). No player-chosen discard and no discard effect kind. |
| P13 | Per-player "attacked this turn" tracking: declared at least one attacker this turn, survives removal of attackers, resets each turn | **MISSING** | `attackingUids` is transient and cleared; `runCombat` records nothing. |
| P14 | Counter-placement events: kind-aware counters, number put in one event, actor ("you put"), doubling/replacement, entering-with-counters, proliferate as placement | **MISSING** | One scalar `counters`; `proliferate` increments any permanent with `counters > 0`; no event and no kind. |
| P15 | Lifelink implementation on any permanent and continuous keyword grants ("gains lifelink until end of turn") | **PARTIAL** | `cardHasKeyword(atk.card, 'Lifelink')` is consulted only for combat attackers in `Show.tsx`/`defendAgainst`; no grant/remove and no noncombat-damage lifelink. |
| P16 | Land mana abilities including `{C}` | **EXISTS** | `getTapAbilityMana` parses `{T}: Add {C}` and other single-symbol outputs. |
| P17 | Land play / land drop (one per turn, main phase, enters untapped/tapped) | **EXISTS** | `playFromHand` land branch + `entersTappedInfo`; note land ETB triggers are not run, which does not matter for these cards. |
| P18 | Token catalog with explicit characteristics and correct controller | **PARTIAL** | `buildTokenCard` supports only Treasure and a generic 1/1 white token; tokens are always created under the human caster, never under the target's controller. No Ape entry. |
| P19 | Bot rules parity: both seats use the same trigger/continuous/library/combat resolvers, with deterministic choices | **MISSING** | `botEngine.ts` re-implements simplified draw/ramp/burn/removal heuristics and has no stack, triggers, continuous effects or targeting. |
| P20 | Structured Oracle parser: ability boundaries, trigger/condition/effect structure, "unless", "as long as", "Do this only once each turn", "can't be regenerated", reminder-text exclusion | **MISSING** | `parseCardEffects` is a flat regex sweep with no sentence or ability boundaries. |
| P21 | Object identity / new-object tracking (blink resets once-per-turn and continuous effects; control change does not) | **MISSING** | Cards are plain objects; `moveCard` reuses the uid, so a blink is indistinguishable from the same object. |
| P22 | Commander registry and predicate (a battlefield permanent's commander status, both seats) | **PARTIAL** | Human `commanderUids` and bot `commanderKey`; no shared predicate and no noncreature-commander handling. |
| P23 | Life-change events (gain, loss, damage as life change) for "whenever you lose/gain life" triggers and prevention | **MISSING** | `applyEffectsBatch` mutates `curLife`; bots mutate `life` directly. |
| P24 | Priority/timing model: instant-speed windows, activated-ability responses, combat steps, end-of-combat | **PARTIAL** | A spell stack exists (`castSpell`/`resolveTopOfStack`); activated abilities and instant responses have no timing model, and combat is a single button. |

---

## 1. Ambush

- **Row:** 861
- **scryfall_id:** `b7dd8623-b64a-4b47-a69d-ed62d44596fb`
- **Name:** Ambush
- **Mana cost:** `{3}{R}` (MV 4)
- **Type line:** Instant
- **Colors / identity:** `R` / `R`; no P/T; keywords: none; common, set `HML`.
- **Oracle text (verbatim):**

```text
Blocking creatures gain first strike until end of turn.
```

### Required behavior

1. **Card body and casting.**
   - `{3}{R}`, MV 4, red instant. Cast at instant speed with priority, at any point in any
     player's turn when the caster has priority. It goes on the stack and can be countered.
   - It has no targets. It does not require a creature to exist and does not fizzle.

2. **Resolution: identify the affected set once.**
   - On resolution, create one continuous effect (duration "until end of turn", layer 6) that
     grants **first strike** to every creature that is a **blocking creature at the moment the
     effect is created**.
   - "Blocking creatures" is the combat status, not the keyword and not "creatures that could
     block": a creature is blocking only if it was declared as a blocker (or was put onto the
     battlefield blocking / entered combat blocking) and is still in combat as a blocker.
   - The set is locked in at resolution. A creature that blocks later (for example one put onto
     the battlefield blocking after Ambush resolves) is **not** affected. A creature that stops
     being a blocker (removed from combat, regenerated, or the combat ends) **keeps** the
     granted first strike until end of turn, because the continuous effect chose it at creation
     and does not re-evaluate blocking status.
   - All blocking creatures are affected regardless of controller. Casting Ambush can therefore
     give an opponent's blockers first strike as well; there is no "you control" restriction.
   - Attacking creatures are not affected unless they are also blocking (a creature cannot
     normally be both; do not include attackers merely because combat is happening).

3. **What first strike does in combat.**
   - The combat damage step splits into a first-strike damage step and a regular damage step.
   - In the first-strike step, creatures with first strike (including double strike) assign and
     deal combat damage; creatures without first strike or double strike do not.
   - In the regular step, creatures without first strike and creatures with double strike assign
     and deal combat damage; creatures that already dealt damage in the first-strike step and do
     not have double strike do not deal damage again.
   - Creatures that die from first-strike damage do not deal damage in the regular step.
   - Granting first strike to a creature that already has first strike or double strike is
     redundant (double strike is not downgraded).
   - A blocking creature with first strike deals its damage before a non-first-strike attacker;
     if it kills the attacker in the first-strike step, the attacker never deals damage back.

4. **Timing windows.**
   - It can be cast during the declare attackers step (after attackers are declared, before
     blockers): at that point no creature is blocking, so the spell resolves and does nothing.
     It does **not** wait for blockers.
   - It is normally cast after blockers are declared (declare blockers step or later). The
     "until end of turn" duration ends during cleanup, after combat.
   - It does not tap, untap, target, remove from combat or prevent damage.

### Human and bot requirements

- **Human seat.**
  - There is currently no declare-blockers step and no blocking status at all: the human only
    ever attacks (`attackingUids`), and the bot's `defendAgainst` is invoked for the human's
    attackers. Ambush cannot function until the human seat can declare blockers and a
    `blocking` status exists on `CardInstance`.
  - Once blockers exist, resolution must read the set of currently blocking creatures and add a
    continuous first-strike grant with an end-of-turn expiry. `parseCardEffects` returns `[]`
    for this card today, so the current cast resolves to an empty effect (correct only by
    accident: it does nothing at all).
  - The combat damage resolver must implement the two damage steps and must consult the
    effective keyword set (base keyword + grants) for both attackers and blockers.
- **Bot seat.**
  - `defendAgainst` must stop being a one-shot heuristic: it must expose which creatures it
    declared as blockers, run first-strike and regular damage steps, and remove dead creatures
    between the steps.
  - The bot must be able to cast Ambush at instant timing through the same stack/priority model
    as the human. It should evaluate whether granting first strike to the current blockers
    improves its combat, and it must consider that it also buffs opponent blockers.
  - `SPELLS` has no Ambush entry; a bot holding it would currently be treated as a permanent and
    put onto the battlefield by `tryMainAction`'s `if (!spell)` branch.

### Edge cases

- Cast before blockers are declared: resolves with no effect; the grant is not retroactive.
- Multiple blockers (gang block): every blocking creature gains first strike.
- Blocking creature already has first strike: no change; double strike unchanged.
- A blocking creature is removed from combat after the grant: it keeps first strike until end
  of turn.
- A creature put onto the battlefield blocking after resolution: not affected.
- A creature that changes controller after the grant: the continuous effect is tied to the
  object, not the controller, so it keeps first strike.
- A creature that leaves and returns: new object, not affected.
- First-strike damage kills a blocker before the regular step: the dead blocker deals no regular
  damage; the attacker may survive.
- Two Ambushes in one turn: redundant (granting first strike twice does not stack).
- Combat ends (all creatures removed): the ability grant still expires only at end of turn; it
  has no effect outside combat.
- Cast with an empty board / no blockers: legal, no effect.

### Primitives needed

- **P03 (MISSING)** — layer-6 continuous ability grant with an end-of-turn duration and
  ability-instance tracking.
- **P04 (MISSING)** — effective keyword set shared by both seats.
- **P07 (MISSING)** — blocking status, declare blockers, first-strike and regular damage steps,
  remove-from-combat.
- **P19 (MISSING)** — bot combat parity.
- **P20 (MISSING)** — parse "gain first strike until end of turn" as a continuous effect rather
  than a no-op.
- **P24 (PARTIAL)** — instant-speed casting window during combat.

---

## 2. Pongify

- **Row:** 862
- **scryfall_id:** `299aa687-97a4-4fdd-8e73-2069e20fae43`
- **Name:** Pongify
- **Mana cost:** `{U}` (MV 1)
- **Type line:** Instant
- **Colors / identity:** `U` / `U`; no P/T; keywords: none; uncommon, set `TRC`.
- **Oracle text (verbatim):**

```text
Destroy target creature. It can't be regenerated. Its controller creates a 3/3 green Ape creature token.
```

### Required behavior

1. **Casting and target.**
   - `{U}`, MV 1, blue instant. Requires exactly one target: a creature on the battlefield,
     under any player's control (including the caster's own). It cannot target a noncreature
     permanent, a player, a card in a graveyard, or a creature card not on the battlefield.
   - If there is no legal creature, it cannot be cast.
   - Target legality at resolution: if the target is no longer a creature or has left the
     battlefield, the whole spell does not resolve (fizzle): no destruction and **no token**.
   - Targeting restrictions apply: hexproof (if the target's controller is an opponent of the
     caster), shroud, protection from blue, and ward (if implemented) can make the target
     illegal. The caster may target their own hexproof creature (hexproof only stops opponents).
     Protection from blue also prevents the destruction only in the sense that the target is
     illegal; the "destroy" is not damage, so damage prevention is irrelevant.

2. **Instruction 1: "Destroy target creature."**
   - This is a destruction effect, not damage and not sacrifice. It destroys the creature and
     the creature is put into its owner's graveyard (subject to replacement effects such as the
     commander replacement to the command zone).
   - Dies/leaves-the-battlefield triggers of the destroyed creature fire.
   - If the creature is indestructible, the destroy instruction does nothing (the creature stays
     on the battlefield) but the spell still resolves and still creates the token (instruction 3
     is independent).
   - If a replacement effect would move the creature somewhere else instead of the graveyard
     (e.g. commander to the command zone), apply it; the creature still left the battlefield but
     does not "die" if it never reaches the graveyard.

3. **Instruction 2: "It can't be regenerated."**
   - This modifies the destruction: no regeneration shield may replace the destruction. Existing
     regeneration shields are not consumed and simply do not apply.
   - It does not stop indestructible, and it does not stop any other replacement effect that is
     not regeneration.
   - It does not prevent the token from being created if the destroy instruction was replaced or
     did nothing.

4. **Instruction 3: "Its controller creates a 3/3 green Ape creature token."**
   - "Its controller" means the controller of the target creature at the time the spell resolves
     (last known information if the creature was destroyed by this same spell). If the target
     changed controller before resolution, the new controller gets the token. If the target is
     a token, that token's controller gets the Ape.
   - The token is a **green** creature with subtype **Ape**, **3/3**, no abilities, no mana cost,
     MV 0. It is not legendary and has no other types.
   - The token is created even if the creature was not actually destroyed (indestructible, or a
     replacement effect left it on the battlefield). The grammar is three independent
     instructions, not "if you do".
   - The token enters under the target's controller, untapped and not summoning sick for its
     controller only if that player has had it since their turn began (normal token rules).
   - If the target's controller is no longer in the game, no token is created (the player does
     not exist).

### Human and bot requirements

- **Human seat.**
  - `getTargetingSpec` currently matches `destroy target` and returns a destroy action for **any
    permanent**, so the human can target lands/artifacts and the handler will destroy them. It
    must restrict to creatures.
  - `parseCardEffects` also matches the token clause (`creates a 3/3 green Ape creature token`),
    and `applyEffectsBatch` executes `create_token` even when `deferTargeting` is true. Today
    casting Pongify creates a generic token for the **caster** immediately (and the generic
    builder makes it a 1/1 white token, not a 3/3 green Ape) and then opens a destroy prompt for
    any permanent. The token must instead be created for the target's controller as part of
    resolution, after the destroy, and only if the spell resolves.
  - The destroy handler must honour "can't be regenerated" (no regeneration exists yet) and
    indestructible, and must fire dies events.
- **Bot seat.**
  - Pongify is not in `SPELLS`; a bot holding it would be put onto the battlefield as a permanent
    by `tryMainAction`. It needs a real spell entry/effect and the same target validation and
    token resolution as the human.
  - The bot must not use Pongify on a creature it wants to keep; it must account for giving the
    target's controller a 3/3. If the bot targets the human's creature, the human gets the Ape.

### Edge cases

- Target becomes illegal before resolution (bounced, flickered, sacrificed, gained protection):
  the spell fizzles and **no** token is created.
- Target is indestructible: not destroyed, token still created.
- Target is a token: destroyed (ceases to exist), controller gets a 3/3 Ape.
- Target is a commander: apply the command-zone replacement; token still created. If the
  commander goes to the command zone it does not die, so dies triggers do not fire.
- Target changes controller before resolution: the new controller gets the token.
- Target is also an attacking/blocking creature: destruction removes it from combat.
- Two Pongifies on the same creature: the first resolves and creates a token; the second fizzles
  (illegal target) and creates nothing.
- Target has a regeneration shield: the shield does not apply and is not consumed.
- Target has "when this creature dies" triggers: they trigger.
- Cast with no creatures: illegal; cannot be cast.
- Target is a creature with protection from blue: cannot be targeted.
- The Ape token's controller is the target's controller even when that is an opponent of the
  caster.

### Primitives needed

- **P08 (PARTIAL)** — creature-only targeting, hexproof/shroud/protection and re-check/fizzle.
- **P06 (MISSING)** — destruction vs regeneration/"can't be regenerated" and indestructible.
- **P18 (PARTIAL)** — real token catalog (3/3 green Ape) and controller-correct token creation.
- **P01 (MISSING)** — dies/leaves events.
- **P02 (PARTIAL)** — dies triggers.
- **P10 (PARTIAL)** — commander replacement to the command zone on a graveyard-bound change.
- **P19 (MISSING)** — bot parity for spell resolution and token creation.
- **P20 (MISSING)** — parse three independent instructions and "can't be regenerated".
- **P24 (PARTIAL)** — instant stack resolution.

---

## 3. Bristlepack Sentry

- **Row:** 863
- **scryfall_id:** `6aea6702-16a8-4073-9c83-fbea20a5fd32`
- **Name:** Bristlepack Sentry
- **Mana cost:** `{1}{G}` (MV 2)
- **Type line:** Creature — Plant Wolf
- **Colors / identity:** `G` / `G`; P/T **3/3**; keywords: `Defender`; common, set `OTJ`.
- **Oracle text (verbatim):**

```text
Defender
As long as you control a creature with power 4 or greater, this creature can attack as though it didn't have defender.
```

### Required behavior

1. **Card body.**
   - `{1}{G}`, MV 2, green 3/3 Plant Wolf creature. It has the Defender keyword.
   - It is a normal creature for all other purposes: it can block (defender only restricts
     attacking), it can be targeted, it has summoning sickness, it taps when it attacks if
     allowed, and it can be sacrificed, destroyed, etc.

2. **Defender keyword.**
   - "This creature can't attack." It does not prevent blocking, and it does not remove the
     creature from combat or affect its other abilities.
   - Defender is a static ability (keyword). It can be removed by effects that remove abilities;
     nothing in this card removes it.

3. **Conditional static ability: "As long as you control a creature with power 4 or greater, this
   creature can attack as though it didn't have defender."**
   - This is a **static ability**, not a triggered ability and not an activated ability. It
     continuously grants a permission to attack while its condition is true. It does not remove
     the Defender keyword and does not create any trigger.
   - "you" is the controller of Bristlepack Sentry. If Bristlepack changes controller, evaluate
     the condition for the new controller.
   - "a creature with power 4 or greater" means any creature permanent that player controls —
     including Bristlepack Sentry itself if its effective power is 4 or greater (for example
     after a +1/+1 counter), and including tokens, animated permanents, and creatures that are
     otherwise unable to attack. It does not require the creature to be untapped, unsick, or
     able to attack. Power is the **effective** power after all continuous effects and counters
     (layer 7), not the printed power.
   - A noncreature permanent does not count even if it has high power in some other sense. A
     Vehicle that is not crewed is not a creature and does not count.
   - If the condition is true at the moment the creature would be declared as an attacker, it
     may be declared. It must still satisfy every other attacking requirement: untapped, not
     summoning sick (unless haste), not affected by another "can't attack" effect.
   - If the condition becomes false after declaration, the creature stays attacking; legality is
     checked only at declaration. If the condition is false at declaration, it cannot attack.
   - Granting the permission does not give haste, does not untap it, does not give vigilance,
     and does not change how it blocks.

4. **Resulting attack legality.**
   - With a 4+ power creature: Bristlepack can be declared as an attacker (subject to tapped and
     summoning-sickness checks) and behaves as a normal attacker (taps unless vigilance; can be
     blocked; deals combat damage).
   - Without one: it cannot be declared as an attacker.
   - It can always block, with or without the condition.

### Human and bot requirements

- **Human seat.**
  - `canCreatureAttack` currently returns `{canAttack:false}` whenever `cardHasKeyword(card,
    'Defender')`, unconditionally. It does not receive the battlefield or the controller's
    creatures, so it cannot evaluate the condition. The API must accept the controller's
    permanents (or an effective-power predicate) and the source's controller.
  - The effective-power check must include counters and continuous modifiers, not the printed
    `power` string; today `canCreatureAttack` has no access to counters.
  - `toggleAttacker` calls `canCreatureAttack` and must use the new condition-aware result; the
    UI reason text should say defender until the condition is met.
- **Bot seat.**
  - `runCombat`'s attacker filter does **not** check Defender at all, so the bot already attacks
    with Defender creatures even when the condition is false. It must use the shared
    attack-legality helper so Defender is enforced and the condition can permit attacking.
  - The bot must evaluate the condition from its own battlefield's effective powers, including
    its own counters, and must not attack with Bristlepack when no 4+ power creature is
    controlled.
  - Bots have no `SPELLS` entry for this card; if it is in a bot deck it is cast as a generic
    creature. That part is fine once keyword enforcement exists.

### Edge cases

- Condition true only because Bristlepack itself is 4/4 after a +1/+1 counter: it can attack
  (a creature can satisfy its own condition).
- Condition true at declaration, then the 4-power creature leaves: Bristlepack stays attacking.
- Condition false at declaration: it cannot attack even if a 4-power creature appears later in
  the same combat.
- A 4-power creature that is tapped, summoning sick, or otherwise unable to attack still
  satisfies the condition (it only needs to be a creature you control with power 4+).
- A 4-power creature that is also a token or animated artifact counts.
- The 4-power creature is a creature with negative power due to a continuous effect: does not
  count.
- Bristlepack is summoning sick: still cannot attack even with the condition true.
- Bristlepack is tapped: still cannot attack.
- The condition is checked continuously; a static "lose all abilities" effect would remove
  Defender and the permission ability entirely (exotic).
- Control change: if the new controller has no 4+ creature, it loses the permission.
- Multiple Bristlepacks: each checks its own controller's creatures independently.

### Primitives needed

- **P04 (MISSING)** — effective power including counters and continuous modifiers, shared by both
  seats.
- **P03 (MISSING)** — conditional static ability and attack-permission continuous effect.
- **P07 (MISSING)** — shared attack legality with Defender handling and declaration-time checks.
- **P19 (MISSING)** — bot parity (currently ignores Defender entirely).
- **P20 (MISSING)** — parse "As long as ... can attack as though it didn't have defender" as a
  static ability, not a no-op.
- **P24 (PARTIAL)** — combat declaration timing.

---

## 4. Troll Ascetic

- **Row:** 864
- **scryfall_id:** `430fa067-cecd-4958-851b-5908a0765063`
- **Name:** Troll Ascetic
- **Mana cost:** `{1}{G}{G}` (MV 3)
- **Type line:** Creature — Troll Shaman
- **Colors / identity:** `G` / `G`; P/T **3/2**; keywords column: `Hexproof,Regenerate`; rare, set `CM2`.
- **Oracle text (verbatim):**

```text
Hexproof (This creature can't be the target of spells or abilities your opponents control.)
{1}{G}: Regenerate this creature.
```

### Required behavior

1. **Card body.**
   - `{1}{G}{G}`, MV 3, green 3/2 Troll Shaman creature. No enters-the-battlefield trigger.
   - The `keywords` column reads `Hexproof,Regenerate`. "Hexproof" is a real keyword; the second
     token is a catalog artifact and must **not** be treated as a keyword ability. The actual
     second ability is the activated regeneration ability in the Oracle text.

2. **Hexproof (static keyword).**
   - "This creature can't be the target of spells or abilities your opponents control."
   - It applies to every spell and every activated/triggered ability controlled by an opponent
     of the creature's current controller. It does not stop the controller's own spells and
     abilities from targeting it.
   - It does not stop effects that do not use the word "target": board wipes ("destroy all
     creatures"), forced sacrifice ("target player sacrifices a creature"), "choose a creature",
     combat, blocking, or attaching by non-targeting means.
   - It does not stop targeting by a player who is not an opponent of the controller (in a
     two-player game there is exactly one opponent; in multiplayer, teammates are not
     opponents).
   - If control of Troll Ascetic changes, the set of opponents changes with the controller, so
     the previous controller can no longer target it and the new controller's opponents cannot.
   - Hexproof does not make the creature untargetable by its own controller's Auras/Equipment.
   - Hexproof is not protection: it does not prevent damage, does not grant "can't be blocked",
     and does not stop non-targeted destruction.

3. **Activated ability `{1}{G}: Regenerate this creature.`**
   - Cost: `{1}{G}` mana. There is no tap symbol, so it can be activated whether tapped or
     untapped, and it can be activated on any player's turn.
   - Timing: any time the controller has priority (instant speed); it is not restricted to
     sorcery timing. It uses the stack (it is not a mana ability).
   - Effect: create a **regeneration shield** on this creature. The shield is a replacement
     effect with the standard regeneration result: the next time this creature would be
     destroyed **this turn** (by lethal damage or by a "destroy" effect), instead remove all
     damage from it, tap it if it is untapped, and remove it from combat if it is attacking or
     blocking. It does not die and dies triggers do not fire for that event.
   - The shield lasts until end of turn; an unused shield expires at cleanup. Multiple
     activations create multiple shields; each destruction consumes one shield. Activating more
     than once in a turn is legal but only matters if the creature would be destroyed more than
     once.
   - Regeneration does **not** save the creature from: sacrifice, exile, being put into the
     graveyard by an effect that does not destroy, toughness reduced to 0 or less, or "can't be
     regenerated" (e.g. Pongify). It only replaces destruction.
   - Regeneration does not prevent the damage that caused the destruction; that damage is
     removed as part of regenerating. It does not undo the source of the damage.
   - If the creature is destroyed and regenerates, it is tapped even if it was untapped, and it
     is removed from combat (so it deals no further combat damage that combat).
   - The shield can be used during the resolution of a spell/ability that destroys it, and can
     be used for lethal combat damage.
   - If the creature leaves the battlefield, the shields cease to exist with it (new object on
     return, no shields).

4. **Interaction between the two abilities.**
   - Hexproof prevents opponents from targeting it with removal; regeneration covers
     non-targeted destruction (board wipes, lethal damage, "destroy target" from a source the
     controller controls).
   - An opponent cannot target it with a destroy spell (hexproof), but a global "destroy all
     creatures" still destroys it unless a shield regenerates it.
   - "Can't be regenerated" (Pongify, etc.) overrides the shield.

### Human and bot requirements

- **Human seat.**
  - `cardHasKeyword(card, 'Hexproof')` reports true (from the `keywords` column), but no spell or
    ability targeting path consults it: `getTargetingSpec`/`handleTargetOwnPermanent`/
    `handleTargetOpponentPermanent` never check hexproof or shroud. Opponent removal must be
    denied when the caster is an opponent of the creature's controller; the controller's own
    targeting must remain legal. The unused `TargetDenial`/`TARGET_DENIAL_TEXT` helpers in
    `cardRules/equipment.ts` are the natural shared home.
  - The `{1}{G}: Regenerate this creature.` line is not parsed by `parseCardEffects`,
    `getTapAbilityMana` or `getTargetingSpec` (the tap parser only matches lines that begin
    `{T}:`, and this begins `{1}{G}:`). There is no activated-ability UI/engine, so the ability
    is completely dead. It needs an activated ability with a mana cost, instant timing, a
    regeneration-shield effect and a visible shield indicator.
  - The destroy paths in `handleTarget*` must consult regeneration shields before moving the
    card, and the combat `defendAgainst`/`dealCombatDamage` must consult them for lethal damage.
- **Bot seat.**
  - Bots have no activated abilities and no regeneration; a bot controlling Troll Ascetic cannot
    activate it and dies to lethal damage/removal.
  - Bots have no targeting checks at all. The bot's removal (when it casts removal) must respect
    hexproof of the human's creatures, and human removal must respect a bot's hexproof if the
    bot ever gains a hexproof creature.
  - `hasKeyword` scans Oracle text, so it may see "hexproof"/"regenerate" as substrings; that
    must not be used as a rules engine. Use the shared keyword/ability resolvers.

### Edge cases

- The controller can target their own Troll Ascetic with their own spells/abilities.
- An opponent cannot target it; a spell that says "destroy all creatures" still hits it.
- A "sacrifice a creature of their choice" effect (Diabolic Edict) is not targeting, so hexproof
  does not stop it and regeneration does not stop it.
- A destroy effect that says "can't be regenerated" consumes no shield and kills it.
- Multiple regeneration activations and multiple destroy effects in one turn: one shield per
  destruction.
- Lethal combat damage after regeneration: the creature taps, is removed from combat, and all
  marked damage is removed; it survives.
- Deathtouch damage is lethal, so the shield can regenerate it.
- Toughness 0 from −1/−1 counters or an effect: regeneration does not save it.
- The creature is already tapped when it regenerates: it stays tapped.
- The creature regenerates while attacking: it is removed from combat and deals no damage if the
  destruction happened before its damage step.
- If the shield is created and the creature leaves and returns in the same turn: the new object
  has no shield.
- Activating the ability from the graveyard/exile is impossible (must be on the battlefield).
- Activating it with an empty mana pool when unable to pay: illegal; the activation is not put
  on the stack.
- Hexproof and "target commander" (Witch's Clinic): an opponent's hexproof commander cannot be
  targeted by your Witch's Clinic.

### Primitives needed

- **P05 (PARTIAL)** — general activated ability with a mana cost, instant timing, stack use.
- **P06 (MISSING)** — regeneration shields and "can't be regenerated".
- **P08 (PARTIAL)** — hexproof/shroud/protection targeting checks wired into every target path.
- **P07 (MISSING)** — lethal damage destruction and the regeneration replacement in combat.
- **P04 (MISSING)** — keyword set/effective characteristics shared by both seats.
- **P20 (MISSING)** — parse the activated ability and not treat the `keywords` column token
  "Regenerate" as a keyword.
- **P19 (MISSING)** — bot parity for activated abilities and targeting.
- **P24 (PARTIAL)** — priority for activated abilities and responses.

---

## 5. Justice

- **Row:** 865
- **scryfall_id:** `bb11e16f-edf5-4e0e-862b-b055fd800682`
- **Name:** Justice
- **Mana cost:** `{2}{W}{W}` (MV 4)
- **Type line:** Enchantment
- **Colors / identity:** `W` / `W`; no P/T; keywords: none; uncommon, set `5ED`.
- **Oracle text (verbatim; two lines):**

```text
At the beginning of your upkeep, sacrifice this enchantment unless you pay {W}{W}.
Whenever a red creature or spell deals damage, this enchantment deals that much damage to that creature's or spell's controller.
```

### Required behavior

1. **Card body and casting.**
   - `{2}{W}{W}`, MV 4, white enchantment. Cast at sorcery speed (enchantment, no flash). It is
     a permanent; it stays on the battlefield and has no ETB trigger.
   - It is not a creature, has no P/T, and can be destroyed/exiled/sacrificed like any
     enchantment.

2. **Upkeep trigger: "At the beginning of your upkeep, sacrifice this enchantment unless you pay
   {W}{W}."**
   - Trigger: at the beginning of the upkeep of the player who controls Justice ("your upkeep").
     It does not trigger on other players' upkeeps.
   - The ability is a triggered ability and goes on the stack. Players can respond before it
     resolves (for example, destroy Justice, or add/remove mana).
   - On resolution the controller chooses one of:
     - pay `{W}{W}` (two white mana, from their mana pool; any source; not a spell cost and not
       restricted to lands); or
     - not pay, in which case they sacrifice Justice.
   - This is an "unless" payment, not a "may": the default outcome if the player does not pay is
     sacrifice. The player may choose not to pay even if able. If they are unable to pay (no
     white mana), they must sacrifice it.
   - The mana is paid on resolution, not when the trigger is put on the stack. Mana can be
     floated/activated in response; mana pools empty between steps, so this needs the normal
     upkeep priority windows.
   - If Justice has left the battlefield before the trigger resolves, the ability does nothing
     (nothing to pay for, nothing to sacrifice). It is not a "you may pay; if you don't,
     sacrifice" on a nonexistent permanent.
   - If control of Justice changes after the trigger is put on the stack: the controller of the
     ability is the player who controlled Justice when it triggered. That player makes the
     choice. If that player no longer controls Justice at resolution, they cannot sacrifice it;
     the "unless" clause then has no permanent to sacrifice and the ability does nothing further
     (but they could still pay, which is pointless). This edge should be defined and tested.
   - Multiple Justice enchantments each have their own upkeep trigger and each require their own
     `{W}{W}` payment or are sacrificed.
   - The ability triggers every upkeep, including the turn it enters (if it is already on the
     battlefield at the beginning of the upkeep).

3. **Damage-reflex trigger: "Whenever a red creature or spell deals damage, this enchantment deals
   that much damage to that creature's or spell's controller."**
   - Trigger condition: a source that is either (a) a **red creature** (a creature permanent whose
     color is red) or (b) a **red spell** (a spell on the stack whose color is red) deals damage
     to any recipient (player, planeswalker, battle, creature, or itself).
   - "Red" means the object's color, not its color identity and not the color of mana spent. A
     colorless/devoid spell is not red. A multicolor red creature/spell is red. A creature that
     has become red through a continuous effect is red.
   - Red permanents that are not creatures (red artifacts, enchantments, lands) dealing damage do
     **not** trigger. A nonred creature does not trigger. A nonred spell does not trigger.
   - The trigger fires for each damage event. If one source deals damage to multiple
     objects/players simultaneously, each recipient is a separate damage event and the ability
     triggers once per recipient (each for the amount dealt to that recipient). If a source deals
     damage multiple times in one turn, each event triggers separately.
   - The amount is the damage **actually dealt**, after prevention and replacement. If all damage
     is prevented, no damage is dealt and the ability does not trigger. Zero damage is not
     "damage dealt" and does not trigger.
   - Effect: Justice deals that much damage to the **controller of the red creature or red
     spell**. This damage is dealt by Justice, a white enchantment (and a triggered ability), so
     it is not itself a red creature/spell and does not retrigger Justice.
   - The controller is determined by the source at the time the damage is dealt; for a spell
     that is resolving, it is still on the stack, so its controller is known. If the source's
     controller has changed (creature) or the spell's controller left, use last-known
     information as appropriate.
   - If the red creature's/spell's controller is also Justice's controller, Justice damages its
     own controller. This is a real downside and must be modeled.
   - The damage goes to the player; it is not combat damage (unless Justice somehow deals combat
     damage, which it does not) and can be prevented. It causes loss of life and can trigger
     "whenever you're dealt damage"/"whenever a player loses life" abilities.
   - The trigger is mandatory, not optional.
   - The trigger goes on the stack after the damage event; if Justice leaves the battlefield
     before it resolves, the ability does nothing (no damage).
   - If multiple red sources deal damage at the same time (e.g. multiple attackers in combat
     damage), each red creature's damage is a separate event and each triggers separately;
     order them with APNAP.

### Human and bot requirements

- **Human seat.**
  - `parsePhaseTriggers` looks for "At the beginning of your upkeep" but only recognises
    draw/gain-life/lose-life/scry/proliferate clauses; "sacrifice ... unless you pay {W}{W}" is
    ignored, so nothing happens on upkeep. It needs a real upkeep trigger with a pay/sacrifice
    choice and a sacrifice path.
  - `parseCardEffects` returns `[]` for this card, and `getTargetingSpec` is null (not an
    instant/sorcery), so the enchantment is inert.
  - Damage dealt by the human's red creatures (combat via `dealCombatDamage`) and by red spells
    (via `handleTarget*`) must emit damage events carrying source type/color/controller, so the
    human's Justice (and an opponent's Justice) can trigger. Today damage is a direct life
    subtraction or a destroy, with no event and no source color.
  - The upkeep payment needs a mana-payment prompt with `{W}{W}`; if declined, sacrifice Justice.
- **Bot seat.**
  - Bots have no upkeep trigger system and no mana payment at upkeep (mana pools are rebuilt per
    main phase in `availableMana`). They cannot pay `{W}{W}` at upkeep and would always have to
    sacrifice Justice; the choice should be modeled rather than assumed.
  - The bot's `runCombat`/`defendAgainst` damage is not an event and carries no source color, so
    a bot-controlled Justice would never trigger from any red creature (human or bot) dealing
    damage. Conversely, the human's Justice must trigger when a bot's red creature deals damage
    to the human or to another bot.
  - Bots have no Justice card; if it were in a bot deck, `tryMainAction` would cast it as a
    permanent (fine) but no upkeep/damage logic would run.

### Edge cases

- Red creature deals combat damage to a player: trigger, controller of the creature takes that
  much damage.
- Red creature with trample deals damage to a blocker and excess to the player: each recipient is
  a separate damage event; the block damage and the player damage each trigger separately.
- Red spell deals damage to several creatures at once (e.g. "2 damage to each creature"): one
  trigger per creature, each dealing that creature's controller 2.
- Damage fully prevented: no trigger.
- Damage replaced ("instead ..."): trigger uses the damage actually dealt and the actual recipient
  if the source is still the red creature/spell.
- Red creature deals damage to itself: triggers; its controller takes the damage.
- Red creature's controller is Justice's controller: Justice damages that player.
- Nonred creature/spell deals damage: no trigger.
- Red noncreature permanent (artifact/enchantment/land) deals damage: no trigger.
- Devoid (colorless) red-mana spell deals damage: no trigger.
- A red creature that becomes nonred before damage: no trigger; if it becomes red during the
  damage event, it is red for the event.
- Justice is destroyed in response to the trigger: the trigger resolves with no effect.
- Justice is destroyed in response to the upkeep trigger: the upkeep ability resolves with no
  effect (nothing to pay/sacrifice).
- No white mana at upkeep: must sacrifice Justice.
- Control change between trigger and resolution: the player who controlled the trigger makes the
  choice; if they no longer control Justice they cannot sacrifice it.
- Multiple Justices: each triggers independently; each upkeep payment is separate; each damage
  event triggers each Justice once (two Justices deal the damage twice, once per enchantment).
- A red creature with lifelink: the damage still triggers; the life gain is separate.
- Damage to a planeswalker/battle: triggers (any recipient).
- Combat damage from several red attackers at once: one trigger per creature (and per recipient),
  ordered APNAP.

### Primitives needed

- **P02 (PARTIAL)** — upkeep trigger with recommendation/choice, "unless" payment and
  source-left independence.
- **P11 (MISSING)** — damage-event system with source type/color/controller, actual amount,
  recipient-per-event batching, prevention/replacement.
- **P23 (MISSING)** — life-change events for the reflex damage.
- **P05 (PARTIAL)** — paying `{W}{W}` on resolution (mana payment outside a spell cast).
- **P10 (PARTIAL)** — sacrifice as an effect.
- **P03 (MISSING)** — color and continuous-effect awareness (is the source red?).
- **P20 (MISSING)** — parse two separate abilities and "unless you pay".
- **P19 (MISSING)** — bot parity for upkeep choices and damage events.
- **P24 (PARTIAL)** — priority during upkeep and responses.

---

## 6. Chart a Course

- **Row:** 866
- **scryfall_id:** `7599d459-fe71-48f4-8c65-0f519bb63a68`
- **Name:** Chart a Course
- **Mana cost:** `{1}{U}` (MV 2)
- **Type line:** Sorcery
- **Colors / identity:** `U` / `U`; no P/T; keywords: none; uncommon, set `FDN`.
- **Oracle text (verbatim):**

```text
Draw two cards. Then discard a card unless you attacked this turn.
```

### Required behavior

1. **Card body and casting.**
   - `{1}{U}`, MV 2, blue sorcery. Cast only during the caster's main phase with an empty stack
     (sorcery speed), on their own turn under normal rules.
   - It has no targets and cannot fizzle for lack of targets.

2. **Instruction 1: "Draw two cards."**
   - The caster draws two cards, mandatory, one at a time or as a single draw-two event (rules
     treat "draw two cards" as two separate card draws; replacement effects apply per draw).
   - If the library has fewer than two cards, draw as many as possible. If the library is empty
     for the first draw, the caster loses the game as a state-based action; the rest of the
     spell does not meaningfully continue for a player who has lost.
   - Draw replacements ("if you would draw a card, ...") apply to each draw independently.

3. **Instruction 2: "Then discard a card unless you attacked this turn."**
   - Evaluate the condition at resolution, after the draws.
   - "You attacked this turn" means the caster declared one or more creatures as attackers during
     the current turn's declare attackers step (or during an extra combat phase of the current
     turn). It is true even if those attackers were later removed from combat, killed, or dealt
     no damage. It is false if the player only blocked, or if creatures were merely put onto the
     battlefield attacking without being declared (those creatures are attacking, but the player
     did not "attack").
   - If the condition is true: no discard.
   - If the condition is false: the caster discards one card of their choice from their hand. The
     discard is mandatory, but if the hand is empty at that point there is nothing to discard and
     the instruction does nothing (no penalty). The drawn cards are in hand and can be discarded.
   - The discard is part of the same resolution, after the draw; it is not an additional cost.
   - Discard triggers/replacements ("if you would discard, ...") apply.

4. **Copies.**
   - A copy of Chart a Course resolves with its own controller, own draws and own
     "attacked this turn" check for that player. Each copy is independent.

### Human and bot requirements

- **Human seat.**
  - `parseCardEffects` finds `draw two cards` and `applyEffectsBatch` draws 2 into the human hand,
    which is correct. It has no `discard` effect kind and no parser for "discard a card unless",
    so the discard is silently ignored today.
  - The human needs a discard-choice modal (choose one card from hand), a "no cards in hand"
    no-op, and discard events for future triggers.
  - The human needs a per-turn `attackedThisTurn` flag that is set when attackers are declared
    and is not cleared by combat ending or by `setAttackingUids([])`. The current code only has
    transient `attackingUids`, cleared after combat.
  - The engine must run the discard after the draws in the same resolution, not at cast time.
- **Bot seat.**
  - Chart a Course is not in `SPELLS`. `tryMainAction`'s `if (!spell)` branch would put it onto
    the battlefield as a permanent, which is wrong for a sorcery. It needs a spell entry with
    draw 2 + conditional discard.
  - The bot needs an `attackedThisTurn` flag updated in `runCombat` and a discard choice that
    discards its worst card (deterministic), using the shared discard resolver.
  - The bot's only discard logic is the cleanup-to-seven heuristic; it must be reused/extended
    rather than duplicated.

### Edge cases

- Attacked this turn with a creature that later died: no discard.
- Attacked with a token or a commander: no discard.
- Attacked in an extra combat phase: no discard.
- Creature put onto the battlefield attacking without being declared: does **not** count as
  "attacked"; the caster discards if nothing was declared.
- Only blocked, never attacked: discard.
- Attacked on a previous turn but not this turn: discard (the condition is per turn).
- Cast on an opponent's turn (via an effect that removes sorcery timing): "this turn" is that
  opponent's turn; whether the caster attacked in it is what matters.
- Hand empty after draws (e.g. draws replaced with 0 and hand empty): no discard.
- Draw replacement produces fewer cards: still must discard if the caster did not attack and has
  a card.
- Library empty: lose the game on the draw attempt; the discard does not rescue the player.
- Copy of the spell: each copy checks its own controller's attack history.
- Discarding a card with madness/discard triggers: apply those (future).

### Primitives needed

- **P12 (MISSING)** — discard choice and empty-hand no-op.
- **P13 (MISSING)** — per-player "attacked this turn" tracking that survives combat cleanup.
- **P02 (PARTIAL)** — resolution-time conditional instruction ("unless").
- **P20 (MISSING)** — parse "Then discard ... unless ..." as a conditional effect, not a no-op.
- **P19 (MISSING)** — bot parity, including not treating the sorcery as a permanent.
- **P24 (PARTIAL)** — sorcery-speed timing and stack resolution.

---

## 7. Hamato Ninpō

- **Row:** 867
- **scryfall_id:** `30f96e3b-fa3b-4737-ad66-1876a2482f14`
- **Name:** Hamato Ninpō
- **Mana cost:** `{1}{W}` (MV 2)
- **Type line:** Instant
- **Colors / identity:** `W` / `W`; no P/T; keywords: none; common, set `TMC`.
- **Oracle text (verbatim; note the macron in the name):**

```text
Hamato Ninpō deals 4 damage to target attacking or blocking creature.
```

### Required behavior

1. **Card body and casting.**
   - `{1}{W}`, MV 2, white instant. Requires exactly one target: a creature that is currently
     **attacking or blocking**. The target may be controlled by any player, including the caster.
   - If no creature is currently attacking or blocking, the spell cannot be cast (no legal
     target).
   - Target legality is checked again at resolution: if the target is no longer an attacking or
     blocking creature, the spell does not resolve (fizzle) and deals no damage. Ways this
     happens: the creature left the battlefield, was removed from combat, regenerated (removed
     from combat), the combat phase ended, or it otherwise stopped being an attacker/blocker.
   - Targeting restrictions apply: hexproof (opponent-controlled target), shroud, protection
     from white, ward. Protection from white also prevents the damage if the target somehow
     remains legal (protection prevents damage from white sources as well as targeting).

2. **"Attacking or blocking creature" status.**
   - Attacking: a creature declared as an attacker (or put onto the battlefield attacking) in the
     current combat and still in combat. It is attacking from the declare attackers step through
     the end of combat (and remains attacking after damage is dealt, until combat ends or it
     leaves combat).
   - Blocking: a creature declared as a blocker (or put onto the battlefield blocking) and still
     in combat as a blocker.
   - A creature that is neither (e.g. a normal creature during main phase, or a creature whose
     combat was ended) is not a legal target.
   - A creature can be both? Normally not; treat the union.

3. **Damage.**
   - The spell deals 4 damage to the target as a single damage event from a white spell.
   - Apply prevention/replacement effects. If the damage is prevented, nothing happens.
   - Mark 4 damage on the creature. If the creature has toughness 4 or less (after continuous
     modifiers and existing marked damage), it is destroyed as a state-based action; dies
     triggers fire. If it has indestructible, it is not destroyed even with lethal damage.
   - The damage is not combat damage; it does not trigger combat-damage-only abilities.
   - If the creature is a planeswalker? It cannot be: the target must be a creature. Planeswalker
     targets are illegal.
   - Lifelink on the creature is irrelevant (the spell deals the damage, not the creature). The
     spell has no lifelink.
   - Damage is dealt even if the creature is blocking/attacking and has damage already; marked
     damage accumulates (this app currently has no marked damage).

### Human and bot requirements

- **Human seat.**
  - `getTargetingSpec` matches `deals 4 damage to target` and returns a generic damage spec for
    **any permanent**, with no creature, attacking or blocking restriction. The human can target
    lands, artifacts and non-attacking creatures.
  - `handleTargetOpponentPermanent` and `handleTargetOwnPermanent` apply the damage with an
    ad-hoc check (`toughness <= dmg`), do not track marked damage, do not check hexproof, and do
    not re-check attacking/blocking at resolution. A 5/5 with 1 existing damage would survive
    incorrectly, and a non-attacking creature is a legal target.
  - The spell's own effect list includes a `damage` entry, but `resolveTopOfStack` passes
    `deferTargeting` true, so the effect is not applied twice; the target handler is the only
    applier. That is fine only if the target handler is corrected.
  - The target prompt must filter to currently attacking/blocking creatures, must be recomputed
    if combat state changes before resolution, and must fizzle if the target is no longer legal.
- **Bot seat.**
  - The bot cannot cast instants or respond; it will never use Hamato Ninpō. If a bot deck
    contains it, `tryMainAction` would put it onto the battlefield as a permanent (no `SPELLS`
    entry).
  - Bots must, however, be legal targets and must be able to have their attacking/blocking
    creatures targeted by the human; the human's spell resolution must use the same state as the
    bot combat engine.

### Edge cases

- Cast during declare attackers before blockers: target an attacking creature (legal).
- Cast after blockers are declared: target an attacker or a blocker.
- Target is removed from combat (regeneration, effect) before resolution: fizzle, no damage.
- Target dies before resolution: fizzle.
- Combat ends before resolution (e.g. priority passes to end of combat): target is no longer
  attacking/blocking → fizzle.
- Target is indestructible: 4 damage marked, survives.
- Target has 4 toughness and 1 existing marked damage: lethal, destroyed.
- Target has toughness boosted above 4 by a continuous effect: survives.
- Target has protection from white: cannot be targeted; if it gains protection after targeting,
  the damage is prevented (or target illegal depending on timing).
- Target has hexproof and its controller is an opponent: cannot be targeted.
- Target is a token: destroyed normally (token ceases to exist).
- Target is a commander: dies/replacement to command zone applies.
- Target is an attacking creature that already dealt damage this combat: still legal, still takes
  4.
- Target is the caster's own attacking/blocking creature: legal.
- Two copies of the spell: resolve separately; the second may fizzle if the first killed the
  target.

### Primitives needed

- **P08 (PARTIAL)** — target filters for "attacking or blocking creature", creature-only,
  hexproof/protection, resolution-time re-check/fizzle.
- **P11 (MISSING)** — damage event with marked damage and prevention/replacement.
- **P07 (MISSING)** — attacking/blocking status shared with combat and end-of-combat.
- **P06 (MISSING)** — indestructible and damage prevention.
- **P04 (MISSING)** — effective toughness for lethal checks.
- **P20 (MISSING)** — parse the restricted target clause.
- **P19 (MISSING)** — bot parity for targets and combat state.
- **P24 (PARTIAL)** — instant stack timing.

---

## 8. Diabolic Edict

- **Row:** 868
- **scryfall_id:** `4eabbed2-1399-4cf1-9eba-b53c56caced4`
- **Name:** Diabolic Edict
- **Mana cost:** `{1}{B}` (MV 2)
- **Type line:** Instant
- **Colors / identity:** `B` / `B`; no P/T; keywords: none; common, set `MH1`.
- **Oracle text (verbatim):**

```text
Target player sacrifices a creature of their choice.
```

### Required behavior

1. **Card body and casting.**
   - `{1}{B}`, MV 2, black instant. Requires exactly one target: a player (any player,
     including the caster). It does not target a creature, so creatures' hexproof/shroud do not
     apply and the caster cannot choose the creature at cast time.
   - If there is no legal player target (e.g. the only other player has left), it cannot be
     cast/keeps its target illegal; a player target that leaves the game before resolution makes
     the spell fizzle.
   - It goes on the stack and can be countered.

2. **Resolution: the targeted player's choice.**
   - On resolution, the **targeted player** chooses a creature they control and sacrifices it.
     The chooser is the affected player, not the caster, even when the caster targets an opponent
     or themselves. The caster cannot influence the choice.
   - If the targeted player controls no creatures, nothing happens. The spell still resolves
     (the player target is legal); it does not fizzle and there is no penalty.
   - If the targeted player controls at least one creature, they must sacrifice one; they cannot
     decline. If some of their creatures cannot be sacrificed (an effect says "can't be
     sacrificed"), they must choose one that can; if none can, nothing happens.
   - Sacrifice is not destruction: indestructible, regeneration, protection, hexproof, shroud and
     "can't be destroyed" do not stop it. It is not damage. Regeneration shields do not apply.
   - Sacrificing causes the permanent to leave the battlefield and be put into its owner's
     graveyard, so "dies"/"leaves the battlefield"/"whenever you sacrifice" triggers fire. A
     commander that is sacrificed uses the command-zone replacement, so it may not actually
     reach the graveyard and may not "die"; leaves-the-battlefield triggers still fire.
   - If the sacrificed creature is a token, the token ceases to exist (and its controller still
     performed a sacrifice).
   - If the targeted player is the caster, the caster chooses and sacrifices their own creature.

3. **Targeting.**
   - "Target player" includes any player in the game, including yourself, and in multiplayer any
     opponent. It is not "target opponent".
   - The player is targeted at cast; the creature is chosen only on resolution. Effects that
     prevent targeting players (e.g. "you can't be targeted") apply to the player target.

### Human and bot requirements

- **Human seat.**
  - `getTargetingSpec` returns `null` for this card: it has no destroy/exile/bounce/damage
    pattern, and there is no player-target concept. The spell would go on the stack with no
    effect and no prompt.
  - There is no player-targeting UI (the `PendingTargetState` only models permanents) and no
    forced-sacrifice choice. The human needs to choose a player on cast, and, when the human is
    the affected player, choose which of their own creatures to sacrifice.
  - Sacrifice must be a distinct action from destroy (no regeneration/indestructible checks),
    must fire dies/leaves events, and must support the commander replacement.
- **Bot seat.**
  - No `SPELLS` entry; the bot would put the card onto the battlefield as a permanent.
  - The bot needs to target a player and, when it is the affected player, choose its own
    creature deterministically (e.g. the least valuable creature). When the human is affected,
    the human chooses.
  - The bot's removal helpers all use destroy/exile; it must not treat a sacrifice as destructive
    removal.

### Edge cases

- Target player controls no creatures at resolution: nothing happens, no fizzle.
- Target player sacrifices their only creature: mandatory.
- Target player has a creature with hexproof/shroud/indestructible: can still be sacrificed.
- Target player has a creature with a regeneration shield: the shield does not apply (sacrifice is
  not destruction) and is not consumed.
- The affected player chooses, even if the caster is an opponent.
- Target player changes (impossible; the player is fixed) or leaves the game: fizzle.
- Sacrificed creature is a commander: apply the command-zone replacement; leaves-the-battlefield
  triggers fire, dies triggers likely do not.
- Sacrificed creature is a token: ceases to exist.
- "When this creature dies" and "whenever you sacrifice a creature" triggers fire.
- If every creature the player controls "can't be sacrificed", nothing happens.
- Two Diabolic Edicts: each forces a separate sacrifice (the second may find fewer creatures).
- Cast targeting yourself: you choose and sacrifice your own creature.
- The spell does not target the creature, so effects that give a creature hexproof do not protect
  it from being chosen/sacrificed.

### Primitives needed

- **P09 (MISSING)** — player targeting and forced-sacrifice choice.
- **P10 (PARTIAL)** — sacrifice as an effect with dies/leaves semantics and commander replacement.
- **P01 (MISSING)** — leaves/dies/sacrificed events.
- **P02 (PARTIAL)** — triggered abilities from the sacrifice.
- **P08 (PARTIAL)** — player target legality/fizzle (creature targeting is explicitly not
  involved).
- **P20 (MISSING)** — parse the player target and the sacrifice instruction.
- **P19 (MISSING)** — bot parity for player targeting and forced choices.
- **P24 (PARTIAL)** — instant stack timing.

---

## 9. Witch's Clinic

- **Row:** 869
- **scryfall_id:** `d2422e3e-a923-4516-b87c-cac748354dca`
- **Name:** Witch's Clinic
- **Mana cost:** none (`""`); MV 0
- **Type line:** Land
- **Colors / identity:** colorless / colorless (empty `colors` and `color_identity`); no P/T; keywords: none; rare, set `DSC`.
- **Oracle text (verbatim; two lines):**

```text
{T}: Add {C}.
{2}, {T}: Target commander gains lifelink until end of turn.
```

### Required behavior

1. **Card body and zones.**
   - It is a **Land** with no basic land type, no mana cost and MV 0. It is played as a land drop
     (one per turn, main phase, empty stack); it is not cast, cannot be countered, and is
     colorless.
   - It enters untapped (no "enters tapped" clause).
   - It has no ETB trigger and no other static ability.

2. **Mana ability `{T}: Add {C}.`**
   - A mana ability: it does not use the stack, cannot be responded to, and can be activated
     while paying costs. Tap cost. Produces one colorless mana (`{C}`).
   - `{C}` can pay generic costs and colorless requirements; it cannot pay a colored cost.
   - The land has no summoning-sickness restriction (it is not a creature). If it becomes a
     creature (animation), the {T} ability would be subject to summoning sickness unless haste;
     not normally relevant.
   - It can be activated once per untap unless untapped by another effect.

3. **Activated ability `{2}, {T}: Target commander gains lifelink until end of turn.`**
   - Cost: `{2}` generic mana plus tap. This is an activated ability, not a mana ability: it uses
     the stack, can be responded to, and is activated at instant timing (any time the controller
     has priority, on any player's turn). It is not restricted to sorcery timing and is not
     restricted to the controller's turn.
   - Target: a **commander** permanent on the battlefield. "Target commander" is not restricted
     to commanders you control: you may give an opponent's commander lifelink (a real downside).
   - "Commander" means a permanent that is a commander (the card designated as the deck's
     commander, currently on the battlefield). It does not have to be a creature. In this app the
     human identifies commanders by `commanderUids` and bots by `commanderKey`; a shared
     predicate is needed. A commander in the command zone, graveyard, hand, library or exile is
     not a legal target (not a permanent on the battlefield).
   - If no commander permanent is on the battlefield, the ability cannot be activated (no legal
     target).
   - Targeting restrictions: if the target commander has hexproof and its controller is an
     opponent of the ability's controller, it is an illegal target; shroud stops all; protection
     from the ability's source (a colorless land ability) generally does not exist, but ward
     would trigger if implemented.
   - Effect: the target commander **gains lifelink until end of turn** (a layer-6 continuous
     ability grant with an end-of-turn duration).
   - If the commander already has lifelink, granting it again is redundant (lifelink does not
     stack; it is not cumulative).
   - If the commander leaves the battlefield before end of turn, the continuous effect ends with
     it; a new object that returns is not affected.
   - If the commander changes controller after the grant, the controller at the time damage is
     dealt gains the life (lifelink follows the permanent's controller at damage time).

4. **What lifelink does.**
   - Damage dealt by the permanent causes its controller to gain that much life as part of the
     damage event (not a triggered ability; simultaneous with the damage).
   - It applies to combat damage and noncombat damage (e.g. an activated ability of a commander
     that deals damage). It applies to damage dealt to any recipient (player, planeswalker,
     battle, creature).
   - If the permanent deals damage to multiple recipients simultaneously, its controller gains
     life equal to the total damage dealt.
   - Multiple instances of lifelink are redundant; only one life gain per damage event.
   - Lifelink does not prevent damage and does not change who takes it.
   - Granting lifelink to a noncreature commander matters only if that permanent deals damage
     (e.g. an artifact commander with a damage ability); otherwise it has no practical effect.

### Human and bot requirements

- **Human seat.**
  - The land can be played through `playFromHand` (enters untapped). `getTapAbilityMana` parses
    `{T}: Add {C}` and returns `{C: 1}`, so the mana ability works in the existing tap path.
  - `{2}, {T}: ...` is **not** parsed: `TAP_ABILITY_LINE` requires the line to start with `{T}:`,
    and there is no general activated-ability framework or UI. The second ability is therefore
    completely dead for the human.
  - The human needs an activated ability with a `{2}` + tap cost, a commander-target filter
    (`commanderUids`, but also for opponents' commanders — there is currently no shared lookup
    for a bot's commander once it is on the battlefield, only `commanderKey`), and a continuous
    lifelink grant until end of turn.
  - The human's attack/damage code must consume the granted lifelink in `dealCombatDamage` (it
    currently checks only `cardHasKeyword(atk.card, 'Lifelink')` on the printed card) and in any
    noncombat damage path.
- **Bot seat.**
  - Bots can play lands (`tryMainAction` land branch) and use `{T}: Add {C}` only if the land is
    in the bot's catalog and the mana model reads it; the bot's `productionOptions` reads
    `getTapAbilityMana`, so `{C}` should be handled, but colorless mana is not useful to bots
    that pay colored costs by total mana anyway.
  - Bots have no activated abilities, no commander target, no lifelink grant and no
    noncombat-damage lifelink. A bot cannot activate the second ability.
  - If a bot is the target of the human's ability (an opponent's commander), the bot must gain
    life when its commander deals damage; this requires shared lifelink handling.
  - Bots' commanders are identified by name (`commanderKey`); a shared predicate must map a
    battlefield permanent to commander status for both seats.

### Edge cases

- Activating the ability when no commander is on the battlefield: illegal (no target).
- Targeting an opponent's commander: legal and gives that opponent life when it deals damage.
- Commander that is not a creature: legal target; lifelink only matters if it deals damage.
- Commander with hexproof controlled by an opponent: illegal target.
- Commander with shroud: illegal target.
- The commander already has lifelink: redundant, no extra life.
- Activating twice in a turn: requires untapping the land; redundant lifelink; each activation
  costs `{2}` and taps.
- The land is tapped for mana in the same turn: cannot also pay the ability's tap cost unless
  untapped.
- The commander leaves and returns before end of turn: new object, no lifelink (unless granted
  again).
- The commander deals no damage before end of turn: no life gained.
- Damage fully prevented: no life gained (lifelink is based on damage dealt).
- The commander deals damage to multiple recipients at once: total life gained.
- The granted lifelink ends at cleanup even if the commander is still on the battlefield.
- The mana ability's `{C}` cannot pay a colored cost; it can pay generic `{2}`.
- If the land is animated and has summoning sickness, the `{T}` abilities are restricted unless
  it has haste (edge).

### Primitives needed

- **P16 (EXISTS)** — `{T}: Add {C}` via `getTapAbilityMana`.
- **P17 (EXISTS)** — land play/land drop.
- **P05 (PARTIAL)** — general activated ability with `{2}` + tap cost, instant timing, stack,
  targeting.
- **P15 (PARTIAL)** — continuous lifelink grant and noncombat/combat lifelink on any permanent.
- **P04 (MISSING)** — effective keyword set shared by both seats.
- **P22 (PARTIAL)** — shared commander predicate for both seats and both controllers.
- **P08 (PARTIAL)** — target legality for a commander permanent, including hexproof/shroud.
- **P03 (MISSING)** — layer-6 grant with "until end of turn".
- **P19 (MISSING)** — bot parity.
- **P24 (PARTIAL)** — instant-speed activation timing.

---

## 10. Chekov and McCoy

- **Row:** 870
- **scryfall_id:** `eb40c889-15e0-4a01-bec1-2148b17ad382`
- **Name:** Chekov and McCoy
- **Mana cost:** `{3}{G}{U}` (MV 5)
- **Type line:** Legendary Creature — Human Pilot Doctor
- **Colors / identity:** `G,U` / `G,U`; P/T **3/3**; keywords: none; rare, set `TRC`.
- **Oracle text (verbatim):**

```text
Whenever you put one or more +1/+1 counters on Chekov and McCoy, you may draw that many cards. Do this only once each turn.
```

### Required behavior

1. **Card body and casting.**
   - `{3}{G}{U}`, MV 5, green-blue legendary 3/3 Human Pilot Doctor. It is a single permanent
     (the name contains "and" but it is one card, not two).
   - No ETB trigger unless a counter is put on it as it enters (see edge cases). No activated or
     static ability beyond the trigger.
   - It is legendary: normal legend rule applies.

2. **Trigger event: "Whenever you put one or more +1/+1 counters on Chekov and McCoy".**
   - The trigger fires when the controller of Chekov and McCoy ("you") puts one or more
     **+1/+1 counters** on it. It does not fire for −1/−1 counters, charge counters, loyalty,
     keyword counters (e.g. flying counters), or any other counter kind.
   - "one or more" means a single event that puts any positive number of +1/+1 counters on it
     triggers once, not once per counter. The number of counters put in that event is "that many".
   - Separate events (separate instructions or separate resolutions) each trigger separately,
     subject to the once-per-turn restriction below.
   - "you put" is attribution: the player performing the counter placement must be the controller
     of Chekov and McCoy. If an opponent's spell or ability puts +1/+1 counters on it (e.g.
     "target creature" controlled by the opponent's effect), the opponent is the one putting and
     the ability does **not** trigger. If the player controls the effect that puts the counters
     (even if the counters are put on a creature another player controls), the controller of
     Chekov and McCoy is the one who puts them only if that player controls the counter-placement
     effect.
   - The trigger functions only while Chekov and McCoy is on the battlefield. If it is in any
     other zone, it does not observe counter placement (except its own entering-with-counters
     event, discussed below).
   - If it changes controller, "you" follows the new controller for later events; the ability's
     controller for an already-triggered event is the player who controlled it when it triggered.

3. **Effect: "you may draw that many cards."**
   - Optional ("may"). On resolution, choose draw N or not, where N is the number of +1/+1
     counters put on it by the triggering event (not the number currently on it, and not the
     total counters of all kinds).
   - If you decline, no cards are drawn. The trigger has still happened (relevant to the
     once-per-turn restriction).
   - If you accept, draw N cards, one at a time; library shortage and draw replacements apply.
     If the library is empty for a draw, you lose as a state-based action.
   - The trigger resolves independently of the source: if Chekov and McCoy leaves the battlefield
     after triggering, the ability still resolves and you may still draw.
   - If it changes controller before the trigger resolves, the player who controlled the trigger
     (the controller when it triggered) still draws.

4. **Restriction: "Do this only once each turn."**
   - This is the modern templating for a triggered-ability trigger restriction. The ability
     triggers at most once each turn: once it has triggered in a turn, later qualifying
     counter-placement events in the same turn do not trigger it, even if the first trigger was
     countered, stifled, or its draw was declined. ("Do this" refers to the ability's action, and
     the accepted templating is that the ability triggers only once per turn.)
   - The allowance resets at the beginning of each new turn (any player's turn; "each turn", not
     "your turn"). The ability can trigger on an opponent's turn if you put counters on it then.
   - The restriction is per ability instance. Two Chekov and McCoy permanents (e.g. a
     nonlegendary copy or a "legend rule doesn't apply" situation) each have their own allowance.
   - If Chekov and McCoy leaves and returns in the same turn, it is a **new object** with a new
     ability instance, so the new instance has a fresh allowance and can trigger again that turn.
     This must be tested; a naive per-name/per-turn ledger would wrongly suppress it.
   - A copy effect copies the ability and its restriction; the copy is independent.

5. **Counter-count semantics.**
   - "That many" is the number of +1/+1 counters actually put on it by the single event, after
     replacement/doubling effects. If a replacement would put more (e.g. "that many plus one" or
     "twice that many"), count the actual number. If some are prevented/replaced away, count what
     was actually put.
   - If the event puts +1/+1 counters on it and other creatures at the same time, only the number
     put on Chekov and McCoy counts.
   - If the same event puts +1/+1 counters and other counter kinds on it, only +1/+1 counters
     count.
   - If counters are put on it as part of it entering the battlefield (including "enters with N
     +1/+1 counters" from its own or another effect), the counters are put on it as it enters.
     The ability should trigger if the player controlling the counter source is the controller of
     Chekov and McCoy and the ability is active as it enters. This interaction (self-trigger on
     entering with counters from a replacement effect) must be implemented and tested; it is easy
     to lose by resolving the entry before the ability exists.
   - Proliferate: proliferating a permanent chooses a kind of counter already on it and puts one
     more of that kind on it. If Chekov and McCoy has a +1/+1 counter and you proliferate, that
     puts a +1/+1 counter on it and triggers (subject to once-per-turn and "you put").

### Human and bot requirements

- **Human seat.**
  - The tabletop has one scalar `counters` and no counter kind, no counter-placement event and no
    attribution. `proliferate` blindly increments every permanent with `counters > 0` with no
    trigger, so proliferating Chekov and McCoy would not draw. The +1/+1 counter placed by
    `The Great Henge` entry trigger (and by any future effect) also does not trigger it.
  - There is no optional-draw prompt with a variable count, no once-per-turn trigger ledger, and
    no new-object identity (a blink reuses the uid and cannot reset the allowance).
  - The human needs a counter KIND on `CardInstance` (+1/+1 separate from loyalty/other), a
    counter-placement event carrying the actor and the number, the trigger with "may draw N",
    a per-ability-instance once-per-turn ledger, and object identity for blink resets.
- **Bot seat.**
  - Bots store counters as a scalar too and have no counter-placement events. A bot controlling
    Chekov and McCoy cannot draw from counters.
  - If a bot's effect (or the human's effect) puts counters on a bot's Chekov and McCoy, the same
    trigger must fire for the bot; parity requires the shared counter event bus.
  - If a bot causes counters to be put on the human's Chekov and McCoy, the bot is not "you" for
    the human's ability, so the human's ability does not trigger; conversely the human's effect
    putting counters on a bot's Chekov does not trigger the bot's ability. Attribution must be
    shared, not per-seat guessing.

### Edge cases

- One event puts 2 +1/+1 counters on it: trigger, draw 2 (if accepted).
- Two separate events put 1 counter each in one turn: the first triggers; the second does not
  (once-per-turn allowance used). If the first trigger was countered, the second still does not
  trigger.
- The player declines the draw: the allowance is still used; later events do not trigger.
- A replacement doubles the counters (Doubling Season, Hardened Scales-style): "that many" is the
  doubled/raised actual number.
- A counter is put by an opponent's effect: does not trigger.
- A counter is put during an opponent's turn by the controller's own effect: triggers; the
  once-per-turn allowance is that turn's.
- Blink/leave-and-return in one turn: new object, new allowance, can trigger again.
- Control change: the new controller is "you" for later events; the old controller's already-on-
  stack trigger still draws for the old controller.
- Source leaves before resolution: trigger still resolves and draws.
- It enters with +1/+1 counters from another effect: test whether the ability triggers; it should
  when the counter source is controlled by Chekov's controller and the ability is active.
- Proliferate: triggers if it targets Chekov and Chekov has a +1/+1 counter (assuming "you" are
  the proliferating player).
- -1/-1 counters, charge counters, loyalty: do not trigger.
- Zero counters: no trigger.
- Multiple copies/instances: independent allowances.
- Trigger-copying effects (Strionic Resonator-style): the copy resolves and can draw even though
  the original's allowance was used; the copy is not a new trigger for the restriction.
- If the draw is replaced (e.g. "draw cards equal to ..." replaced), apply the replacement per
  card.
- Library shorter than N: draw as many as possible; if empty at any draw, lose.
- Commander: if it is a commander and put into the command zone from the battlefield, no counters
  carry over; a re-cast is a new object with a fresh allowance.

### Primitives needed

- **P14 (MISSING)** — kind-aware counter model and counter-placement events carrying count and
  actor.
- **P02 (PARTIAL)** — triggered ability with optional "may", variable draw and per-ability-
  instance once-per-turn restriction.
- **P21 (MISSING)** — object identity/new-object tracking for blink reset.
- **P01 (MISSING)** — event bus for counter placement (and entering-with-counters).
- **P04 (MISSING)** — no effective-characteristics need here, but shared attribution and
  controller tracking are required.
- **P20 (MISSING)** — parse "Whenever you put one or more +1/+1 counters ... you may draw that
  many cards. Do this only once each turn."
- **P19 (MISSING)** — bot parity for counter events and optional draws.
- **P12 (MISSING)** — draw is already handled, but the variable optional draw needs a prompt;
  no discard here.
- **P24 (PARTIAL)** — triggered ability timing/stack.

---

## Cross-card implementation notes

- **Combat status is the gating fact for this slice.** Ambush, Bristlepack Sentry and Hamato
  Ninpō all need real combat state: declared blockers, attacking/blocking status, a two-step
  first-strike damage procedure, marked damage and remove-from-combat. The current human seat has
  no blockers at all, so these three cannot be certified until the combat engine exists for both
  seats.
- **Two event buses unlock most of the slice.** A damage-event bus (source type, source color,
  controller, amount, recipient) plus a counter-placement bus (kind, count, actor) are needed by
  Justice and Chekov and McCoy respectively, and a die/leaves bus is needed by Pongify, Diabolic
  Edict, Troll Ascetic and Justice. Implement these once and route both seats through them.
- **Targeting must become a first-class datatype.** `getTargetingSpec` only knows
  any-permanent destroy/exile/bounce/damage. This slice needs: creature-only (Pongify), attacking
  or blocking creature (Hamato Ninpō), player (Diabolic Edict), commander (Witch's Clinic), no
  target (Ambush, Chart a Course), and re-check/fizzle at resolution.
- **Sacrifice and destruction must be separated.** Diabolic Edict and Pongify look similar but
  differ on targeting, regeneration, indestructible and who chooses. Do not reuse `sendFromBattlefield`
  for sacrifice.
- **"Do this only once each turn" and "unless" are parser features, not card special cases.**
  Chekov and McCoy and Justice both fail silently under the flat regex sweep; a structured
  ability parser is required before either can be certified.
- **Bot parity is not optional.** In this slice the bot is wrong in both directions: it ignores
  Defender (Bristlepack Sentry) and treats unsupported instants/sorceries as permanents
  (Pongify, Chart a Course, Hamato Ninpō, Diabolic Edict). Both must be fixed with shared
  resolvers rather than new heuristics.

## Verification checklist for this slice

For each card, promote to `verified` only after behavior tests cover, for both seats:

1. The card's cost, type, color and timing.
2. Every branch of every ability (including decline/no-op branches).
3. The exact choice owner (caster, affected player, controller at trigger time).
4. The duration/expiry of every continuous effect.
5. Target legality at cast and at resolution (fizzle cases).
6. Replacement effects (indestructible, regeneration/"can't be regenerated", damage prevention,
   counter doubling, commander replacement).
7. Event-bus interactions (damage, dies, sacrifice, counter placement, life change).
8. Bot behavior: the bot must be legal, deterministic and use the same resolver as the human.
