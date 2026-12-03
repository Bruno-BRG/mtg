# Batch 007 — slice 05 (rows 641–650)

Read-only rules audit. No application code was changed and no coverage status was updated.

- Source rows: `database/card-rules/coverage.csv`, data rows 641–650 (1-based, header excluded).
- Catalog: `storage/app/database.sqlite` (`cards` table), read via `node:sqlite` in read-only mode.
- Card count: 10. All ten rows resolved to exactly one catalog row each.
- Oracle text below is copied verbatim from the catalog (including line breaks).
- Goal: every ability, trigger, static effect, choice and edge case needed for 100% rules
  support in both the human seat and the bot seat.

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this card needs.
- **MISSING** — no implementation exists.

Existing building blocks inspected: `resources/js/lib/mtgRules.ts`,
`resources/js/lib/botEngine.ts`, `resources/js/lib/cardRules/*` and the tabletop state in
`resources/js/pages/Tables/Show.tsx`. Primitive IDs that also appear in the sibling slice
audits keep the same name (`CONTINUOUS_LAYERS`, `DAMAGE_MARKED`, `SBA_ENGINE`,
`TARGET_SELECTOR`, `TRIGGER_ENGINE`, `ATTACH_AURA`, `ACTIVATION_COSTS_COMPOSITE`,
`HYBRID_MANA_PAYMENT`, `TYPED_COUNTERS`, `PROLIFERATE`, `ZONE_MOVE`, `UNTAP_STEP_MODIFIER`,
`KEYWORD_FLYING`, `KEYWORD_VIGILANCE`, `LIFELINK`, `SUBTYPE_QUERY`, `STACK_TARGETS`,
`COUNTER_SPELL`, `TOKEN_CREATE_TYPED`, `PLAYER_COUNTERS`).

Batch 7, slice 5 = rows 641–650:

| Row | Name | scryfall_id |
| --- | --- | --- |
| 641 | Drumbellower | `c19e0ebf-ca94-4684-8b2c-68e592b65a24` |
| 642 | Hero's Downfall | `ad2c01d9-8f54-46c0-9dc9-d4d4764ce1c9` |
| 643 | Vernadi Shieldmate | `9c6742b5-f951-47c2-b836-360626b80ab0` |
| 644 | Statute of Denial | `af13770d-dddb-4b78-9cd3-4a0dc50472f4` |
| 645 | Soratami Mirror-Mage | `215209b1-1a5d-48f4-9eca-19a9848b2fed` |
| 646 | Checkpoint Officer | `4a0e12f5-7b15-4a8c-b045-35bcbf1fbb90` |
| 647 | Tourach's Gate | `d77f6401-a9fb-449c-b511-6fb837055bb4` |
| 648 | Mind Spiral | `7e24fe6a-607b-49b8-9fca-cecb1e40de7f` |
| 649 | Vat Emergence | `3a2aeaeb-7853-4588-8a5e-cfd997ba8515` |
| 650 | Rune of Sustenance | `0e31b716-f325-445a-9098-9ca75d7b35a4` |

---

## Primitive catalog (shared across this slice)

| ID | Primitive | Status | Current state |
| --- | --- | --- | --- |
| `UNTAP_STEP_MODIFIER` | Static/replacement effects that untap permanents during *another* player's untap step, with the untap-step turn-based action and no priority window | MISSING | `startHumanTurn` calls `setBattlefield(tapped:false)` for the active human; `runBotStep('untap')` does the same for the active bot. No hook lets a non-active player's permanents untap. |
| `TURN_STRUCTURE_MULTIPLAYER` | Per-player turn/phase sequence with a distinct untap step for every seat and static effects evaluated in every seat's step | PARTIAL | `PHASES` drive one human turn; bot phases run through `runBotStep`. The untap step only ever touches the active seat. |
| `STATIC_ABILITY_ENGINE` | Continuous static abilities evaluated from permanents on the battlefield (no trigger, no priority) | MISSING | Keywords and a few named cards are read from the printed text; no general static-ability registration. |
| `CONTINUOUS_LAYERS` | Layer-aware continuous effects (4 type, 6 ability, 7b base P/T, 7c P/T modification) with timestamps, dependencies and duration | MISSING | P/T is computed inline as `printed + scalar counters`; keywords are read from the printed catalog string only. |
| `BATTLEFIELD_CENSUS` | Query permanents by controller, type, subtype, color, tapped/attacking state, with current (layer-modified) characteristics | PARTIAL | Mana modules and `defendAgainst` do small local loops; no shared general query and no current-characteristics evaluation. |
| `TYPE_LINE_QUERY` | Robust type/subtype/supertype parsing across zones and faces (`creature`, `land`, `equipment`, `planeswalker`, `thrull`, `fish`, `rune`) | PARTIAL | Ad-hoc `.includes(...)`/regex checks; `isPermanentCard`, `isPlaneswalker`, `isEquipment`, `isTreasure` exist but are not composable. |
| `KEYWORD_FLYING` / `FLYING_STATUS` | Current flying status (printed, granted, lost) for targeting, blocking and `without flying` filters | PARTIAL | `cardHasKeyword(card,'Flying')` reads the catalog string only; no granted/lost flying. |
| `KEYWORD_VIGILANCE` | Attacking does not tap the attacker | EXISTS | `doesAttackTapCard` returns `!cardHasKeyword(card,'Vigilance')`. |
| `LIFELINK` | Damage dealt by a permanent with lifelink causes its controller to gain that much life, for combat *and* noncombat damage, including granted/static lifelink | PARTIAL | `defendAgainst` adds `lifelinkGain` for combat using `cardHasKeyword`; no noncombat lifelink and no granted/static lifelink. |
| `TARGET_SELECTOR` | General target selection and legality (type filters, controller filters, graveyard cards, spells, players), shared by human UI and bot | PARTIAL | `getTargetingSpec` only handles instants/sorceries, one permanent target, and a static amount. No "creature or planeswalker", "creature an opponent controls", "spell", "creature card in a graveyard", "player" or "permanent" filters. |
| `STACK_TARGETS` | Targets chosen as a spell is cast, stored on the stack object, and rechecked on resolution (all-illegal ⇒ spell doesn't resolve) | MISSING | `resolveTopOfStack` moves the caster's card to the graveyard and applies effects generically; no per-stack targets. |
| `COUNTER_SPELL` | Counter a target spell: remove it from the stack to its owner's graveyard, legal only for spells, interacts with "can't be countered" and fizzles correctly | PARTIAL | `counterStackItem(uid)` exists as a manual button but is not driven by a card effect, has no target selection and no "can't be countered" handling. |
| `DESTROY_REPLACEMENT` | The destruction event with indestructible and regeneration replacement effects | MISSING | Destroy paths filter the battlefield and move to the graveyard unconditionally; no replacement layer. |
| `INDESTRUCTIBLE` | Static "can't be destroyed" replacement for the destroy event | MISSING | Not modeled; `Destroy` always succeeds. |
| `REPLACEMENT_REGENERATION` | Regeneration shields that replace destruction (tap, remove from combat, clear marked damage) | MISSING | `cardHasKeyword('Regenerate')` only reads the word; no shield. |
| `SBA_ENGINE` | State-based actions: lethal damage, toughness ≤ 0, legend rule, Aura legality, counter annihilation, token cease-to-exist | MISSING | Destructions are inlined per handler; no SBA pass. |
| `PLANESWALKER_SUPPORT` | Planeswalker permanents with loyalty, destruction by effects, loyalty abilities and damage | PARTIAL | Loyalty is stored as the scalar `counters`; `handleTargetOwnPermanent` subtracts damage from it. Bot battlefield has no planeswalker representation beyond a generic `BotPermanent`. |
| `HYBRID_MANA_PAYMENT` | Parse and pay a `{G/W}` symbol with either half, with the card's color membership and bot selection | PARTIAL | `parseManaCostDetailed` records `hybrid` pairs and `trySpendMana`/`solveHybridExact` do pay one half, but no explicit choice is surfaced and bot mana accounting does not model hybrid symbols. |
| `COLOR_QUERY` | A card/permanent's colors (hybrid cards are both colors; animated/changed colors) for "blue creature" and similar filters | PARTIAL | `card.colors` is read as a raw string; no layer-aware color and no shared membership helper. |
| `ACTIVATED_ABILITY_ENGINE` | General activated abilities with arbitrary costs (mana, `{T}`, tap another permanent, sacrifice, return permanents) and instant-speed priority | PARTIAL | Only named mana abilities exist (`fixed-mana`, `filtered-mana`, `chosen-mana`, `mana-activation`). No generic non-mana activation. |
| `ACTIVATION_COSTS_COMPOSITE` | A cost made of several parts paid simultaneously: mana + `{T}`, mana + return N lands, tap an attached permanent, sacrifice a subtype | MISSING | Costs are hard-coded per named module; no composable cost list. |
| `TAP_SICKNESS_ACTIVATED` | Summoning-sickness restriction for creatures' `{T}`/`{Q}` activated abilities (not only mana abilities) | PARTIAL | `hasSummoningSickness` and `canActivateTapAbility` exist, but only mana activations call them. |
| `TAP_EFFECT` | "Tap target creature" as a one-shot effect (tapping an already-tapped permanent is legal and does nothing) | MISSING | `toggleTap` is a manual UI toggle, not a targetable effect; no effect path taps another permanent. |
| `ATTACH_AURA` | Aura casting/targeting, attachment tracking, `enchanted` predicate, enchant-legality SBA, Aura leaving/dying | MISSING | Only an Equipment map (`equippedMap`) exists; Auras are cast onto the battlefield unattached. |
| `ENCHANT_RESTRICTION` | Continuous check of an Aura's "enchant …" legality, including "you control" | MISSING | No Aura system; no SBA that drops an Aura off an illegal permanent. |
| `TYPED_COUNTERS` / `COUNTER_TYPED` | Per-permanent counters stored by kind (+1/+1, −1/−1, loyalty, time, stun) with per-kind operations | MISSING | One scalar `counters` per permanent; `+1/+1` and loyalty share it, and noncreature permanents cannot hold counters. |
| `TIME_COUNTERS` | Add/remove time counters on the Aura itself and read "no time counters" | MISSING | Scalar counters only; Auras are not in the counter model. |
| `UPKEEP_TRIGGER` | "At the beginning of your upkeep" triggered abilities with a controller and a source, resolving after the trigger | PARTIAL | `parsePhaseTriggers` recognizes upkeep/end sentences only for `proliferate`/`draw`/`gain_life`/`lose_life`/`scry`, with no source identity and no targets. |
| `TRIGGER_ENGINE` | Triggered abilities on the stack with APNAP ordering, intervening-if, source-independence and last-known information | MISSING | Only `parsePhaseTriggers` display parsing and one-off helpers; no general dispatch. |
| `SACRIFICE_AS_COST` | Sacrifice a permanent matching a subtype as an activation cost (chosen, simultaneous, not destruction) | MISSING | Only fixed single-sacrifice costs in named modules. |
| `SUBTYPE_QUERY` | Subtype membership across zones/faces (`Thrull`, `Fish`, `Rune`, `Equipment`, `Human`, `Soldier`, `Moonfolk`, `Wizard`, `Spirit`) | PARTIAL | Ad-hoc `.includes(...)` checks; `equipment.ts` parses Equipment only. |
| `PT_MODIFY_EOT` | A resolved continuous P/T modification (layer 7c) with an end-of-turn duration over a set locked at resolution | MISSING | No layer effect; `counters` is the only P/T modifier. |
| `ATTACKING_STATE` | Which creatures are attacking and which controller owns each attacker | PARTIAL | Human uses `attackingUids`; bots resolve combat abstractly in `defendAgainst`; no shared attacking-creature query. |
| `GIFT_KEYWORD` | Gift: optional promise made as an additional cost, opponent chosen, gift created before the spell's other effects | MISSING | No gift model; the reminder text is inert. |
| `CAST_ADDITIONAL_CHOICE` | A cast-time yes/no choice (promise the gift, pay a kicker, choose a mode) surfaced to the human and decided by the bot | MISSING | No cast-time choice model. |
| `TOKEN_CREATE_TYPED` | Create a typed token (color, P/T, subtype, tapped state) such as a tapped 1/1 blue Fish | PARTIAL | `buildTokenCard` only builds generic Spirit creature and Treasure; no color/subtype/tapped parameter. |
| `STUN_COUNTER` | Stun counters: if the permanent would become untapped, remove one instead | MISSING | No stun counter kind and no untap replacement. |
| `UNTAP_REPLACEMENT` | Replacement effect on "would become untapped" (stun counters), applied in the untap step and to untap effects | MISSING | Untapping assigns `tapped:false` directly. |
| `TARGET_PLAYER` | "Target player" selection (any player, including self) for draw/discard/life | MISSING | Targeting only selects permanents; players are implicit opponents. |
| `PROLIFERATE` | Choose any number of permanents and/or players, then add one counter of each kind already present | PARTIAL | `parseCardEffects`/`phaseTriggers` auto-increment every permanent with `counters > 0`; no choice, no typed counters, no players. |
| `PLAYER_COUNTERS` | Player-owned counters (poison, experience, energy) that persist and can be proliferated | PARTIAL | `OpponentState.poison` exists as a scalar for the bot; no general player-counter map and no human player counters. |
| `TARGET_GRAVEYARD_CARD` | Query and target a card in any graveyard by card type/characteristics | MISSING | `land-search` filters a library; no graveyard query and no graveyard targeting across seats. |
| `ZONE_MOVE` | Effect-driven zone changes (graveyard→battlefield under your control, battlefield→hand to owner) with entry/exit events and replacement hooks | PARTIAL | `moveCard` and the page setters move objects manually; no single resolver with owner/control and duration. |
| `CONTROL_OVERRIDE` | "Under your control" entry while the card is owned by another player, with leave-battlefield owner destination | PARTIAL | Control is implicit in which `CardInstance[]` array holds the object; no ownership field on `CardInstance`. |
| `ETB_TRIGGER` | "When this permanent enters, …" as a triggered ability (source-independent once on the stack, including when put onto the battlefield without being cast) | MISSING | Permanent enters run `parseCardEffects` as cast-time effects in `castSpell`; no trigger object, so it cannot be responded to or applied to reanimated permanents. |
| `GRANT_ABILITY_STATIC` | Layer-6 grant of an ability to the enchanted/equipped object, including granting an ability that itself grants a keyword | MISSING | `equipment.ts` computes keyword grants for Equipment, but there is no generic ability-granting layer and no Aura path. |
| `CONDITIONAL_EFFECT` | "If [condition], [effect]" on resolution, evaluated at the correct time | MISSING | Effect parsing concatenates sentences and resolves each unconditionally. |
| `SPELL_RESOLUTION_ORDER` | Resolve a spell's parts in printed order with partial fizzle only for the affected part | PARTIAL | `applyEffectsBatch` walks a flat list in parse order; a conditional clause cannot be attached to a main effect. |

---

## 641. Drumbellower

- **scryfall_id:** `c19e0ebf-ca94-4684-8b2c-68e592b65a24`
- **Catalog:** `{2}{W}`, MV 3, Creature — Spirit, colors `W`, identity `W`, rare, SOC (Secrets of Strixhaven Commander), 2/1, keyword `Flying`.
- **Oracle text (verbatim):**

```text
Flying
Untap all creatures you control during each other player's untap step.
```

### Required behavior

1. **Flying.** The creature can only be blocked by creatures with flying or reach and can only
   block creatures with flying (unless the blocker has reach). Flying is current characteristics,
   so it is lost/gained through layer effects; the printed `keywords` field carries `Flying`.

2. **Static ability — untap in each other player's untap step.**
   - This is a static ability, not a triggered ability. It creates no trigger, uses no priority
     and cannot be responded to. It modifies the untap step turn-based action of every player
     other than Drumbellower's controller.
   - "Each other player's untap step" means every player except the ability's controller, in a
     multiplayer game each of them. In a two-player game it is the opponent's untap step.
   - During that untap step, the active player untaps their permanents as normal, and
     simultaneously all creatures controlled by Drumbellower's controller untap. Only creatures
     (current type) controlled by Drumbellower's controller are affected; noncreature permanents
     of that player (lands, artifacts, enchantments, planeswalkers) do not untap.
   - Already-untapped creatures are unaffected; tapped creatures become untapped. Tapped
     noncreature permanents stay tapped.
   - The ability does not untap creatures during the controller's own untap step (the normal
     untap does that), and does not untap creatures during the untap step of a player who is not
     "other" (there are none, but the controller's own step is excluded).
   - Because there is no priority in the untap step, this cannot be answered with an instant and
     does not use the stack.

3. **Dependency on the source.**
   - The ability functions only while Drumbellower is on the battlefield under that player's
     control. If it enters after the untap step of a given player, that player's creatures do not
     retroactively untap. If it leaves before an untap step, that step is unaffected.
   - "You" is the controller of Drumbellower at the time of the untap step. If control changes,
     the new controller's creatures untap during other players' untap steps.
   - Multiple Drumbellowers are redundant (each untaps the same set; no extra effect).

4. **Interaction with untap restrictions.**
   - A creature that "doesn't untap during its controller's untap step" still untaps during an
     *opponent's* untap step via Drumbellower, because this is not its controller's untap step.
   - A creature that "doesn't untap during your untap step" (where "you" is Drumbellower's
     controller) still untaps via Drumbellower during the opponent's untap step; the restriction
     names the controller's own step.
   - A blanket "permanents you control don't untap" effect that prevents all untapping is a
     separate restriction and must be modeled as a replacement/restriction, not as part of this
     static ability.

5. **Combat and summoning sickness.**
   - Untapping does not grant haste and does not remove summoning sickness. A creature that
     entered this turn still cannot attack or use `{T}` abilities (it can block).
   - Untapping during an opponent's turn makes the creature available to block and to activate
     abilities on that opponent's turn.

6. **No choices, no targets, no costs.**
   - The ability has no target, no cost and no decision. It is purely automatic. The only
     "choice" is deck construction.

### Human and bot requirements

- Human: during every bot/opponent untap step, untap all tapped creatures the human controls
  without touching the human's noncreature permanents. Do not present it as a trigger and do not
  prompt. Show the untap in the log. The human's own untap step must still untap everything
  normally. Drumbellower itself untaps (it is a creature the human controls) during opponent
  untap steps.
- Bot: the bot's untap step must also give the human's creatures the same treatment when a
  human-controlled Drumbellower exists, and the human's untap step must untap the bot's creatures
  when a bot-controlled Drumbellower exists. The bot's `OpponentState` battlefield and the
  human `battlefield` are separate arrays, so the hook must run in both directions, in `untap`
  before any later phase, with no mana/priority for the non-active seat.
- Both seats need the same static-ability evaluation on the untap step, not a per-card special
  case in `startHumanTurn`.

### Edge cases

- Two Drumbellowers: still one untap of each creature (redundant, no double untap trigger since
  there is no trigger).
- Drumbellower is itself tapped: it is a creature you control, so it untaps during the opponent's
  untap step.
- Drumbellower is destroyed before the opponent's untap step: no untap.
- An opponent controls Drumbellower: your creatures do not untap on that opponent's untap step
  unless you control a Drumbellower; the opponent's creatures untap on your untap step.
- A creature you control is also a land (animated land): it is a creature and untaps; a pure
  land does not.
- A creature is tapped by an opponent's effect during their turn: it untaps on the next other
  player's untap step (the opponent's own untap step if Drumbellower's controller is the
  opponent), not at the end of the current turn.
- No priority: the untap cannot be prevented by tapping/untapping tricks in response, because no
  player receives priority in the untap step.
- In multiplayer, "each other player's untap step" includes every non-controller seat, and the
  order follows turn order; the untap is simultaneous within each step.

### Parser hazard

`parseCardEffects` sees no draw/damage/destroy/token pattern and emits nothing. `parsePhaseTriggers`
matches "at the beginning of … upkeep/end step" only, so the "untap step" sentence is ignored.
`cardHasKeyword` finds `Flying`. `startHumanTurn` and `runBotStep('untap')` untap only the active
seat, so the card currently does nothing beyond being a 2/1 flier.

### Primitives

- **MISSING:** `UNTAP_STEP_MODIFIER`, `STATIC_ABILITY_ENGINE`, `CONTINUOUS_LAYERS` (current
  creature type / control), `BATTLEFIELD_CENSUS` (general), `FLYING_STATUS` (granted/lost).
- **PARTIAL:** `TURN_STRUCTURE_MULTIPLAYER`, `KEYWORD_FLYING`, `TYPE_LINE_QUERY`.
- **EXISTS:** battlefield arrays, tapped flag, bot phase loop, human phase loop.

### Required tests

- Human controls Drumbellower; bot untap step untaps only the human's tapped creatures, not the
  human's tapped lands/artifacts.
- Human's Drumbellower does not untap the human's creatures on the human's own untap step beyond
  the normal untap (and does untap noncreatures there normally).
- Bot controls Drumbellower; human untap step untaps only the bot's tapped creatures.
- Drumbellower is tapped and untaps itself during the opponent's untap step.
- Drumbellower is removed before the untap step: no untap.
- Multiple Drumbellowers: creatures untap exactly once.
- A creature with "doesn't untap during its controller's untap step" still untaps on the other
  player's untap step.
- A land animated into a creature untaps; a non-animated land does not.
- Untapping does not clear summoning sickness or grant haste.

---

## 642. Hero's Downfall

- **scryfall_id:** `ad2c01d9-8f54-46c0-9dc9-d4d4764ce1c9`
- **Catalog:** `{1}{B}{B}`, MV 3, Instant, colors `B`, identity `B`, uncommon, FDN (Foundations).
- **Oracle text (verbatim):**

```text
Destroy target creature or planeswalker.
```

### Required behavior

1. **Casting and timing.**
   - Instant: castable any time its controller has priority, including on an opponent's turn and
     in response to spells/abilities. Cost `{1}{B}{B}`, no X, no additional cost.
   - The target is chosen as part of casting and put on the stack with the spell.

2. **Target legality (at casting).**
   - Exactly one target: a permanent on the battlefield that is a creature, a planeswalker, or
     both. Any controller is legal, including the caster's own permanents.
   - Illegal: noncreature nonplaneswalker permanents (lands, artifacts, enchantments, battles),
     cards in graveyards/hands/libraries/exile/command, spells on the stack, players, emblems.
   - A permanent that is both a creature and a planeswalker (e.g., a Gideon that is a creature) is
     one legal target; destroying it destroys that one permanent.
   - A permanent that is a creature only because of a continuous effect (animated artifact/land)
     is legal while it is a creature; a Vehicle that is a creature is legal while animated.

3. **Resolution.**
   - Recheck the target: if it has left the battlefield, phased out, or is no longer a creature or
     planeswalker (and not both), the spell does nothing; if the spell's only target is illegal,
     it does not resolve (no other effect). The spell still goes to the graveyard.
   - Hexproof/shroud gained *after* targeting does not make the target illegal (they prevent
     targeting, not resolution); protection gained after targeting does not remove it.
   - "Destroy" is the destruction event, not damage and not sacrifice: it can be replaced by
     indestructible and by a regeneration shield. If the permanent is indestructible, nothing
     happens and it stays on the battlefield. If it has a regeneration shield, the shield is used
     (tap, remove from combat, remove all marked damage) and it stays.
   - A planeswalker is destroyed directly; loyalty counters are irrelevant and no damage is
     marked. A creature target with lethal damage already marked still just gets destroyed; SBA
     interaction is irrelevant because destroy happens first.
   - If the target is a commander, its owner may apply the commander replacement effect and put it
     into the command zone instead of the graveyard.

4. **Zone and stack handling.**
   - The spell itself moves from the stack to its owner's graveyard as it resolves, regardless of
     whether the target was destroyed.
   - No other effects, no draw, no life gain.

### Human and bot requirements

- Human: choose one legal creature/planeswalker permanent on any seat; the targeting UI must
  enforce the type filter and allow own permanents. The destroy path must run the replacement
  checks (indestructible, regeneration, commander) rather than moving unconditionally.
- Bot: the bot must be able to target the human's creatures (and planeswalkers if the human has
  any) and its own creatures if it wants; the bot's `OpponentState` has no planeswalker kind, so
  the bot side needs a planeswalker representation or the bot must be prevented from having
  planeswalker cards. The bot's target selector must apply the same legality filter.

### Edge cases

- Target is an indestructible creature ⇒ no destruction, spell goes to graveyard, no effect.
- Target has a regeneration shield ⇒ shield used, creature tapped, damage cleared, stays.
- Target is a creature that becomes a land-only permanent in response ⇒ illegal on resolution ⇒
  spell does nothing.
- Target is a planeswalker with loyalty 1 ⇒ destroyed, not damaged; no loyalty interaction.
- Target is a creature with a "when it dies" trigger ⇒ dies trigger fires (destruction puts it in
  the graveyard).
- Target is a commander ⇒ owner may redirect to command zone.
- No legal target ⇒ cannot be cast (needs at least one).
- Countered Hero's Downfall ⇒ no destruction.
- Two targets are never legal; the spell always has exactly one.

### Parser hazard

`getTargetingSpec` matches `\bdestroy\s+target\b` and returns `{action:'destroy'}` with a generic
"Destroy target permanent" prompt and no type filter, so a noncreature permanent can be selected.
`parseCardEffects` emits `destroy_or_exile_target`. `applyEffectsBatch` only logs the description
when targeting is deferred; the actual destroy is inlined in `handleTargetOwnPermanent` /
`handleTargetOpponentPermanent`, which move the permanent unconditionally (no indestructible,
no regeneration) and have no planeswalker branch for the bot. `getTargetingSpec` also only runs
for instants/sorceries, which is fine here.

### Primitives

- **MISSING:** `STACK_TARGETS`, `DESTROY_REPLACEMENT`, `INDESTRUCTIBLE`,
  `REPLACEMENT_REGENERATION`, `SBA_ENGINE` (for interactions), `PLANESWALKER_SUPPORT` (bot seat).
- **PARTIAL:** `TARGET_SELECTOR` (needs "creature or planeswalker"), `PLANESWALKER_SUPPORT`
  (human loyalty is a scalar; no bot planeswalker), `ZONE_MOVE`.
- **EXISTS:** instant timing (`canPlayCardNow`/`isInstantSpeed`), stack, graveyard move.

### Required tests

- Destroy a human creature and a bot creature; both go to their owner's graveyard.
- Destroy a planeswalker; loyalty is irrelevant and it leaves the battlefield.
- Target an indestructible creature ⇒ spell resolves, permanent remains.
- Target a regenerating creature ⇒ tap, damage cleared, remains.
- Target leaves the battlefield in response ⇒ spell does nothing (fizzle).
- Target stops being a creature/planeswalker in response ⇒ fizzle.
- Illegal target (land/artifact/enchantment) is rejected by the targeting UI and bot planner.
- Own creature is a legal target.
- Commander destroy ⇒ command-zone replacement offered.
- Spell countered ⇒ no destruction.

---

## 643. Vernadi Shieldmate

- **scryfall_id:** `9c6742b5-f951-47c2-b836-360626b80ab0`
- **Catalog:** `{1}{G/W}`, MV 2, Creature — Human Soldier, colors `G,W`, identity `G,W`, common, CLU (Ravnica: Clue Edition), 2/2, keyword `Vigilance`.
- **Oracle text (verbatim):**

```text
Vigilance
```

### Required behavior

1. **Hybrid mana cost.**
   - `{1}{G/W}`: pay one generic mana and either one green **or** one white mana. The caster
     chooses which half is paid; both are equally legal. It cannot be paid with one blue/black/
     red/colorless mana in place of the hybrid half.
   - The card is both green and white (a hybrid card's color is the union of its hybrid symbols).
     It is therefore a green creature and a white creature simultaneously for filters such as
     "green creature", "white creature", "creature that's one or more colors", and for devotion
     and color-based counts.
   - Mana value is 2. Color identity `{G}{W}` for Commander deck construction.
   - Paying `{1}{G}` vs `{1}{W}` matters only for effects that care about which mana was spent
     (e.g., "mana of any color spent to cast"); the cost engine must expose the chosen half if
     such tracking exists.

2. **Vigilance.**
   - Attacking does not cause the creature to tap. It can attack and still be available to
     block? No — a creature that attacks cannot block (it is attacking), but vigilance means it is
     not tapped, so it can still activate `{T}` abilities after attacking and is not removed from
     combat for being untapped.
   - Vigilance has no effect when blocking; blocking does not tap a creature anyway.
   - If the creature gains/loses vigilance, the attack-tap behavior changes at the time attackers
     are declared.
   - "Doesn't tap to attack" is a static ability; it does not prevent other effects from tapping
     the creature.

3. **Creature body.**
   - 2/2 Human Soldier. No enters-the-battlefield trigger, no activated ability, no other text.
   - It is a creature permanent; summoning sickness applies normally for attacking and `{T}`
     abilities (it has none).
   - It can be targeted by "Human", "Soldier", "creature", "green creature", "white creature",
     etc.

4. **Choices and costs.**
   - The only choice is which half of `{G/W}` to pay when casting. No other decisions.

### Human and bot requirements

- Human: the cast affordability check must accept a pool containing `{G}` or `{W}` for the hybrid
  half, and the payment path must deduct the chosen half. The UI may auto-pick the available half
  but must be able to pay either and must not require both.
- Bot: bot mana accounting (`availableMana`, `getBotLandManaColors`) must treat the hybrid symbol
  as one mana of either color, and the bot's deck/library construction must not reject the card
  for color identity in a G/W deck. The bot's attack step must not tap it (vigilance).
- Both seats read the card as both green and white for color filters, even though the physical
  card could be paid with only one color.

### Edge cases

- Pool has `{G}` but no `{W}` (or vice versa): castable.
- Pool has only `{C}` and no green/white: not castable (colorless cannot pay a hybrid colored
  symbol).
- Pool has two green and one white: either half may be spent; the engine should not silently
  require both.
- The creature is both colors for "target green or white creature" and for effects that count
  colors.
- Vigilance does not stop it from being tapped by an opponent's effect.
- If vigilance is removed by a continuous effect before attackers are declared, attacking taps it.
- Commander color identity `{G}{W}` lets it go in a deck whose commander is G, W, or G/W (but not
  a mono-red deck).

### Parser hazard

No effect sentence, so `parseCardEffects` returns nothing. `getTargetingSpec` returns null (not an
instant/sorcery). `cardHasKeyword(card,'Vigilance')` already works and `doesAttackTapCard` uses it.
`parseManaCostDetailed` records the hybrid pair and `trySpendMana`/`solveHybridExact` can pay one
half, but the bot's `availableMana`/colored-source accounting and any explicit "which half" choice
are not modeled, and `card.colors` is a raw string.

### Primitives

- **PARTIAL:** `HYBRID_MANA_PAYMENT` (parser/payment exist; no explicit choice, no mana-spent
  tracking, bot mana accounting incomplete), `COLOR_QUERY` (raw string only).
- **EXISTS:** `KEYWORD_VIGILANCE`, creature/type parsing, summoning sickness, mana payment core.
- **MISSING:** explicit hybrid half choice if any "mana spent" effect is implemented; a shared
  color-membership helper that returns both colors.

### Required tests

- Cast with `{1}{G}` and with `{1}{W}`; both succeed and deduct the correct half.
- Cast with `{1}{C}{C}` (no green/white) fails.
- Cast with `{1}{G}{W}` succeeds using either half (not both).
- The creature is matched by both "green creature" and "white creature" filters.
- Attacking does not tap it; after attacking it can still use a `{T}` ability (if granted).
- If vigilance is removed before attackers, attacking taps it.
- Bot does not tap it on attack and casts it in a G/W deck.

---

## 644. Statute of Denial

- **scryfall_id:** `af13770d-dddb-4b78-9cd3-4a0dc50472f4`
- **Catalog:** `{2}{U}{U}`, MV 4, Instant, colors `U`, identity `U`, common, M15 (Magic 2015).
- **Oracle text (verbatim):**

```text
Counter target spell. If you control a blue creature, draw a card, then discard a card.
```

### Required behavior

1. **Casting and timing.**
   - Instant. Cost `{2}{U}{U}`, no X, no additional cost.
   - Target is chosen as the spell is cast: exactly one spell on the stack, controlled by any
     player (including the caster's own spell). A spell is a card or copy on the stack, not a
     permanent, not an ability, not a card in another zone.

2. **Counter the target spell.**
   - On resolution, if the target spell is still on the stack, counter it: remove it from the
     stack and put it into its owner's graveyard. It does not resolve.
   - If the target has left the stack (already countered, resolved, or moved), it is illegal; if
     the spell has no other targets and its only target is illegal, Statute of Denial does not
     resolve at all (the conditional draw/discard is skipped). It still goes to the graveyard.
   - A spell with "can't be countered" is a legal target (it can be targeted by a counterspell),
     but the counter does nothing; the spell remains on the stack. Because the counter is a
     separate sentence from the conditional, the conditional "If you control a blue creature"
     still resolves and the draw/discard still happens. (If the engine instead treats
     "can't be countered" as an illegal target, that is a rules deviation and must be documented;
     the correct behavior is "legal target, counter fails, rest resolves".)
   - Countering a spell does not "destroy" it and cannot be regenerated; it goes to the owner's
     graveyard. If the countered spell is a commander, it is a card being put into a graveyard and
     its owner may redirect it to the command zone.
   - Copies of spells can be targeted and cease to exist when countered (they are not cards and do
     not go to a graveyard); the engine must distinguish a card spell from a copy.

3. **"If you control a blue creature".**
   - Checked at resolution, after the counter, using current characteristics of permanents the
     caster controls. A creature is blue if its current colors include blue; a multicolor creature
     that includes blue qualifies; a colorless creature does not; an animated permanent that is a
     blue creature qualifies while animated; a noncreature permanent that is blue (e.g., a blue
     enchantment) does not.
   - The check is a single yes/no at resolution. It does not target and does not depend on the
     countered spell. It is not an intervening-if trigger; the whole spell resolves and the
     conditional clause is evaluated once.
   - If the caster controls no blue creature, skip the draw and discard entirely.

4. **Draw, then discard.**
   - Draw one card, then discard one card. These are sequential, not simultaneous.
   - The discard is chosen by the caster ("you"), from their hand, after the draw. If the hand is
     empty after the draw (only possible if the library was empty, which loses the game), the
     discard cannot be performed.
   - Drawing from an empty library is a state-based loss for the drawing player; in this engine
     the draw is a no-op, but rules-correct behavior is to lose.
   - The discard can be any card in hand; it goes to the graveyard.
   - If the draw is replaced or prevented, the discard still happens (the instruction is "draw a
     card, then discard a card"; if the draw is replaced by another effect the discard is still
     performed). The engine has no draw replacement yet, but keep the order.

5. **Ordering.**
   - Counter first, then the conditional draw/discard. The counter's success or failure does not
     change whether the conditional clause is evaluated (except that the spell must still resolve,
     i.e. its target must be legal).

### Human and bot requirements

- Human: select a spell on the stack as the target (any seat). On resolution, counter it and move
  it to its owner's graveyard. Then evaluate "control a blue creature" over the human's current
  battlefield and, if true, draw one and open a discard chooser. The existing `counterStackItem`
  is a manual button; it must become effect-driven and target-selected.
- Bot: the bot must be able to cast this in response to the human's spells (bot currently has no
  stack interaction and no priority windows on the human's turn) and must choose a target spell.
  The bot must evaluate its own blue creatures and perform the draw/discard with its own hand. If
  the bot has no blue creature, it must not draw/discard. The bot's hand/draw/discard machinery
  exists (`drawCards`, end-step discard), but a chosen discard at instant speed does not.

### Edge cases

- Countering the caster's own spell is legal.
- Target spell is already countered/resolved when Statute resolves ⇒ fizzle; no draw/discard.
- Target has "can't be countered" ⇒ counter fails, spell stays; conditional still applies.
- Caster controls a blue creature that is also an artifact/enchantment ⇒ still blue, condition
  true.
- Caster controls a blue noncreature permanent but no blue creature ⇒ condition false.
- Caster controls a blue creature that leaves in response ⇒ condition checked at resolution,
  false.
- Caster controls a blue creature that enters after casting but before resolution ⇒ true at
  resolution.
- Hand has exactly one card after the draw ⇒ must discard that card.
- Empty library ⇒ rules-correct loss on the draw; engine must at least not crash and should apply
  the loss.
- The countered spell was a copy ⇒ copy ceases to exist, not a graveyard card.
- The countered spell is a commander ⇒ owner may redirect to command zone.

### Parser hazard

`parseCardEffects` matches `counter target spell` (emits `counter_spell`) and also matches
`draw a card` (emits `draw` with count 1) and resolves both unconditionally — so today the spell
would always draw and never actually counter. `getTargetingSpec` has no "spell" target and returns
null (the card is an instant, but none of the regexes match "counter target spell"), so no target
UI appears. `parseCardEffects` has no discard parser. Nothing evaluates "blue creature".

### Primitives

- **MISSING:** `STACK_TARGETS` (spell targets), `COUNTER_SPELL` (effect-driven target/legal/copy/
  can't-be-countered), `DISCARD_CHOICE`, `CONDITIONAL_EFFECT`, `TARGET_SPELL` (a spell target
  kind), `COLOR_QUERY` (blue-creature census).
- **PARTIAL:** `COUNTER_SPELL` (`counterStackItem` manual), `BATTLEFIELD_CENSUS` (blue creature),
  `TARGET_SELECTOR`, `SPELL_RESOLUTION_ORDER`.
- **EXISTS:** instant timing, stack, draw, graveyard movement.

### Required tests

- Counter a human instant; it goes to the graveyard and does not resolve.
- Counter a bot spell (requires bot stack interaction).
- Counter own spell: legal.
- Target resolved/countered in response ⇒ fizzle, no draw/discard.
- "Can't be countered" target ⇒ counter fails, conditional still resolves.
- Blue creature present ⇒ draw then discard exactly one.
- No blue creature ⇒ no draw, no discard.
- Blue creature leaves in response ⇒ no draw/discard.
- Blue noncreature only ⇒ no draw/discard.
- Multicolor blue creature ⇒ condition true.
- Empty hand after draw ⇒ discard is a no-op / loss handled.
- Copy target ⇒ ceases to exist, no graveyard card.

---

## 645. Soratami Mirror-Mage

- **scryfall_id:** `215209b1-1a5d-48f4-9eca-19a9848b2fed`
- **Catalog:** `{3}{U}`, MV 4, Creature — Moonfolk Wizard, colors `U`, identity `U`, uncommon, CHK (Champions of Kamigawa), 2/1, keyword `Flying`.
- **Oracle text (verbatim):**

```text
Flying
{3}, Return three lands you control to their owner's hand: Return target creature to its owner's hand.
```

### Required behavior

1. **Flying.** As in Drumbellower: printed flying, current characteristics, blocks/is blocked
   accordingly.

2. **Activated ability — cost.**
   - Cost: `{3}` mana **plus** "Return three lands you control to their owner's hand."
   - The ability has no `{T}` in its cost, so summoning sickness does not restrict it and the
     Mirror-Mage does not tap. It can be activated any time its controller has priority,
     including during combat and on an opponent's turn.
   - The land-return is a cost: the lands are chosen and returned **as the ability is activated**,
     before it resolves. The opponent cannot respond by removing the lands to prevent payment.
   - Exactly three lands you control must be chosen; controlling fewer than three lands makes the
     ability unactivatable. The same land cannot be chosen twice. The three lands are returned
     simultaneously.
   - "Lands you control" uses current type (a permanent that is a land, including an animated
     land that is also a creature); lands you control but do not own are still legal cost payments
     and go to their **owner's** hand.
   - Returning a land to hand is not a sacrifice and not a destruction; it is a zone change
     battlefield→hand. It can trigger "leaves the battlefield" abilities and does not trigger
     landfall (no land entered).
   - Mana `{3}` is paid from the pool as usual; the land return is in addition.

3. **Activated ability — effect.**
   - Target: exactly one creature on the battlefield, any controller, including your own. Chosen
     as the ability is put on the stack.
   - On resolution, return that creature to its **owner's** hand (not its controller's). If the
     creature has changed controllers, the owner still gets it.
   - Recheck on resolution: if the target is no longer a creature (stopped being a creature), has
     left the battlefield, or phased out, the ability does nothing. The cost is not refunded.
   - The ability is blue? No — an ability has no color, only its source; "target creature" has no
     color restriction, so protection from blue does not stop it. Protection from the source's
     color does not apply either, unless the effect says so.
   - Bouncing a token: the token ceases to exist when it leaves the battlefield and cannot be
     returned to a hand (tokens are not cards); the "return to hand" simply removes it.
   - Bouncing a commander: it goes to its owner's hand, not the command zone (unless the commander
     replacement only applies to graveyard/exile/library, so hand is allowed).
   - Bouncing an Aura/Equipment attached to the creature: the attachment stays on the battlefield
     and becomes unattached (Aura would then be put into the graveyard by SBA if it is an Aura and
     the enchanted permanent left; Equipment merely becomes unattached).

4. **Choices and timing.**
   - Human chooses: activate/not, which three lands, and the target creature. No X.
   - The ability is instant-speed and can be activated multiple times if mana and lands allow.
   - If the same ability is activated again, three more lands must be returned (the earlier ones
     are already in hand).

### Human and bot requirements

- Human: expose the ability at instant speed, require exactly three selected lands controlled by
  the human, return them to their owner's hands simultaneously, deduct `{3}`, then prompt for one
  creature on any battlefield and bounce it to its owner's hand. No tap, no summoning-sickness
  gate.
- Bot: the bot must evaluate the cost (does it have ≥3 lands and `{3}`?) and whether the bounce is
  worth it; the bot's battlefield has lands, so the cost engine needs a "return N lands" cost and
  a target selector for any creature. Bot creatures removed from the human's battlefield must go
  to the human's hand; bot return targets must go to the bot's hand.

### Edge cases

- Fewer than three lands ⇒ cannot activate.
- Lands owned by an opponent but controlled by you ⇒ they go to the opponent's hand.
- An animated land that is a creature ⇒ it is a land; can be returned as a cost. If it is also the
  target? It is a creature, so it can be the bounce target too, but it is already returned as a
  cost if chosen; you cannot target a land that left.
- Target stopped being a creature in response ⇒ fizzle, cost not refunded.
- Target gained protection from blue after targeting ⇒ no effect on resolution (protection does
  not remove a target after it is chosen).
- Token target ⇒ it leaves the battlefield and ceases to exist (no hand card).
- Commander target ⇒ owner's hand.
- Aura attached to the bounced creature ⇒ Aura is put into the graveyard by SBA; Equipment becomes
  unattached.
- The ability can be activated with the stack nonempty.
- Multiple activations require fresh sets of three lands.

### Parser hazard

`getTargetingSpec` only handles instants/sorceries, so this creature gets no targeting spec.
`parseCardEffects` ignores activated abilities (no pattern for "return three lands"). Nothing
models the land-return cost. `cardHasKeyword` finds `Flying`.

### Primitives

- **MISSING:** `ACTIVATED_ABILITY_ENGINE` (generic), `ACTIVATION_COSTS_COMPOSITE` (mana + return
  3 lands), `TARGET_SELECTOR` (any creature), `ZONE_MOVE` (battlefield→owner's hand),
  `TOKEN_CEASE` (token leaving the battlefield).
- **PARTIAL:** `TARGET_SELECTOR`, `ZONE_MOVE`, `BATTLEFIELD_CENSUS`/land count, `SUBTYPE_QUERY`.
- **EXISTS:** mana payment, battlefield arrays, `cardHasKeyword('Flying')`.

### Required tests

- Activate with exactly three lands and `{3}`: three lands go to owner's hands, target creature
  bounces.
- Activate with two lands: rejected.
- Activate with no `{3}`: rejected.
- Bounce own creature: goes to owner's hand.
- Bounce opponent creature: goes to its owner's hand, not the bot's.
- Target stops being a creature ⇒ fizzle, lands stay in hand, mana spent.
- Bounce a token ⇒ token ceases to exist.
- Bounce a commander ⇒ owner's hand.
- Bounce a creature with an attached Aura ⇒ Aura dies; with Equipment ⇒ Equipment unattached.
- Activate on an opponent's turn and during combat.
- Activate twice, returning six distinct lands across the two activations.

---

## 646. Checkpoint Officer

- **scryfall_id:** `4a0e12f5-7b15-4a8c-b045-35bcbf1fbb90`
- **Catalog:** `{1}{W}`, MV 2, Creature — Human Soldier, colors `W`, identity `W`, common, IKO (Ikoria: Lair of Behemoths), 1/2.
- **Oracle text (verbatim):**

```text
{1}{W}, {T}: Tap target creature.
```

### Required behavior

1. **Activated ability — cost.**
   - Cost: `{1}{W}` mana and the `{T}` symbol (tap the Officer itself).
   - Because the cost contains `{T}`, the Officer must be untapped and must not have summoning
     sickness: a creature's activated ability with `{T}` in its cost cannot be activated unless
     the creature has been under its controller's control continuously since their most recent
     turn began (haste bypasses summoning sickness). The Officer does not need to be a creature
     to use it? It is a creature; if it stopped being a creature but the ability still exists, the
     `{T}` restriction is tied to the permanent being a creature with the ability; model the
     standard rule.
   - The ability is instant-speed: usable any time the controller has priority, including on an
     opponent's turn, in combat and in response to spells/abilities.
   - Tapping the Officer is part of the cost; it happens on activation and cannot be responded to.
   - Mana `{1}{W}` must be paid; the Officer does not tap for mana.

2. **Target.**
   - Exactly one target creature on the battlefield, any controller, including the Officer itself
     or another own creature. Not a planeswalker, player, spell, or noncreature permanent.
   - Target is chosen as the ability goes on the stack.

3. **Effect.**
   - Tap the target creature. If it is already tapped, tapping it does nothing (legal target, no
     effect). If it is untapped, it becomes tapped.
   - Recheck on resolution: if the target is no longer a creature or has left the battlefield, the
     ability does nothing (but the Officer remains tapped and the mana is spent).
   - Tapping does not stop the creature from blocking? A creature that is declared as a blocker
     and then tapped is still blocking (tapping a blocking creature does not remove it from
     combat). Tapping an attacking creature does not remove it from combat either (only
     regeneration/effects that say "remove from combat" do). This engine's combat is abstract, so
     the tap only affects the tapped flag and future `{T}` costs / blocking eligibility.
   - The ability can tap a creature that is already untapped and later untaps normally.
   - Tapping a creature with a stun counter: the stun counter only matters when it would untap;
     tapping it now is unaffected.

4. **Choices.**
   - Activate/not and the target. No X, no modes.

### Human and bot requirements

- Human: expose the ability only when the Officer is untapped, not summoning sick, and `{1}{W}`
  is payable; tapping the Officer pays the `{T}` cost. Target selector allows any creature on any
  seat, including the human's own. Apply the tap and show it.
- Bot: the bot needs a generic non-mana activated ability with a `{T}` cost and a creature target.
  The bot's combat is abstract (`defendAgainst`), so the practical use is tapping a potential
  blocker before combat or tapping a creature with an activated ability; the bot must at least be
  able to select and tap the human's creatures. The bot's `BotPermanent` has `tapped`/`sick`.

### Edge cases

- Officer is tapped ⇒ cannot activate.
- Officer entered this turn (no haste) ⇒ cannot activate.
- Officer gained haste ⇒ can activate despite entering this turn.
- Target is already tapped ⇒ legal, no change.
- Target is the Officer itself ⇒ taps itself (it is already tapped from the cost, so no extra
  effect); legal.
- Target leaves the battlefield in response ⇒ fizzle; Officer stays tapped.
- Target stops being a creature in response ⇒ fizzle.
- Target has hexproof/shroud? The ability does not say "you control", so hexproof/shroud are not
  relevant; the source does not target based on control. (Hexproof only stops opponents'
  targeting; this is a targeted ability from an opponent, so hexproof would stop it if the target
  has hexproof and is controlled by an opponent. Shroud stops all targeting. The targeting UI
  must respect these.)
- Tapping a creature that is attacking or blocking does not remove it from combat.
- Multiple activations need the Officer to untap between them.

### Parser hazard

`getTargetingSpec` returns null for creatures, so no target prompt. `parseCardEffects` ignores
activated abilities. `canActivateTapAbility` exists but is only called from mana activation
paths (`toggleTap`, `activateFilteredSource`), not for generic non-mana abilities. No effect path
taps another permanent.

### Primitives

- **MISSING:** `ACTIVATED_ABILITY_ENGINE` (non-mana), `ACTIVATION_COSTS_COMPOSITE` (mana + `{T}`),
  `TAP_EFFECT` (targeted tap), `TARGET_SELECTOR` (any creature).
- **PARTIAL:** `TAP_SICKNESS_ACTIVATED`, `canActivateTapAbility`, `BATTLEFIELD_CENSUS`.
- **EXISTS:** mana payment, tapped flag, instant-speed priority check, stack.

### Required tests

- Activate with `{1}{W}`, untapped non-sick Officer: target taps.
- Already-tapped Officer ⇒ rejected.
- Officer entered this turn without haste ⇒ rejected; with haste ⇒ allowed.
- Target already tapped ⇒ legal, no change, Officer still taps and mana is spent.
- Target another creature/opponent creature/own creature.
- Target leaves in response ⇒ fizzle; Officer tapped, mana spent.
- Target stops being a creature ⇒ fizzle.
- Hexproof/shroud target rejected by UI (if the ability is controlled by the opponent).
- Tapping an attacking/blocking creature does not remove it from combat.
- Activate during the opponent's turn.

---

## 647. Tourach's Gate

- **scryfall_id:** `d77f6401-a9fb-449c-b511-6fb837055bb4`
- **Catalog:** `{1}{B}{B}`, MV 3, Enchantment — Aura, colors `B`, identity `B`, rare, FEM (Fallen Empires), keyword `Enchant`.
- **Oracle text (verbatim):**

```text
Enchant land you control
Sacrifice a Thrull: Put three time counters on this Aura.
At the beginning of your upkeep, remove a time counter from this Aura. If there are no time counters on this Aura, sacrifice it.
Tap enchanted land: Attacking creatures you control get +2/-1 until end of turn. Activate only if enchanted land is untapped.
```

### Required behavior

1. **Aura casting and attachment.**
   - Aura spell, `{1}{B}{B}`. Cast targeting a **land you control** (any land permanent controlled
     by the caster; not a land controlled by an opponent). Target chosen as cast.
   - On resolution it enters attached to that land. There is no separate "becomes attached"
     trigger here.
   - Enchant restriction is continuous: if the caster loses control of the enchanted land (or it
     stops being a land), the Aura's "enchant land you control" is no longer satisfied and the
     Aura is put into its owner's graveyard by state-based actions. If the land leaves the
     battlefield or phases out, the Aura is likewise put into the graveyard (or phases out with
     it).
   - If the target land is illegal on resolution (left, control changed, stopped being a land),
     the Aura spell fizzles and goes to the graveyard.
   - Aura can enchant a land that is also a creature (animated land) as long as it is a land you
     control.
   - The Aura itself is a noncreature enchantment permanent and can hold counters.

2. **Ability A — "Sacrifice a Thrull: Put three time counters on this Aura."**
   - Activated ability, instant speed, no mana, no tap. Cost: sacrifice a Thrull you control (a
     creature with the Thrull subtype; chosen as part of the cost, not targeted). Requires at
     least one Thrull you control; if none, cannot activate.
   - The sacrificed Thrull is put into its owner's graveyard; this is a sacrifice, not
     destruction, and cannot be regenerated.
   - Effect: put three time counters on this Aura itself. Multiple activations accumulate (3, 6,
     9 …). Counters are a typed kind ("time") on a noncreature permanent.
   - Time counters do nothing by themselves except feed the upkeep trigger and proliferate.
   - If the Aura leaves the battlefield, its counters cease to exist (they are not tracked).
   - Using the cost/effect does not depend on the enchanted land.

3. **Trigger B — upkeep time-counter removal and self-sacrifice.**
   - Triggered ability: "At the beginning of your upkeep, remove a time counter from this Aura.
     If there are no time counters on this Aura, sacrifice it."
   - "Your upkeep" is the upkeep of the Aura's current controller. If control changes, the new
     controller's upkeep triggers it.
   - The trigger is put on the stack at the beginning of the upkeep and resolves normally. It
     triggers even if the Aura currently has no time counters.
   - Resolution in order: remove one time counter (if any); then, if the Aura now has no time
     counters, sacrifice it. With N counters when the trigger resolves: N>0 ⇒ remove one, and if
     that was the last one, sacrifice immediately; N=0 ⇒ the remove does nothing and the Aura is
     sacrificed.
   - The sacrifice is a sacrifice (not destruction), cannot be regenerated, and the Aura goes to
     its owner's graveyard. Sacrificing it does not trigger the "sacrifice a Thrull" ability.
   - If the Aura has left the battlefield before the trigger resolves, the trigger does nothing
     (no counter to remove, no sacrifice).
   - The ability does not make the Aura an artifact or creature; time counters are just counters.
   - Proliferate can add a time counter to the Aura (it has a counter kind), delaying the
     self-sacrifice; the existing proliferate model must include Aura counters to support this.

4. **Ability C — "Tap enchanted land: Attacking creatures you control get +2/-1 until end of
   turn. Activate only if enchanted land is untapped."**
   - Activated ability of the Aura, instant speed, no mana. Cost: tap the enchanted land. The
     restriction "Activate only if enchanted land is untapped" means the land must be untapped at
     the moment of activation; tapping it is the cost, so a tapped land cannot pay and the ability
     cannot be activated.
   - The ability can be activated even if no creatures are attacking; it is legal but the pump
     then affects no creatures (the set is empty at resolution). It is normally activated after
     attackers are declared.
   - Effect: a continuous P/T modification (+2 power, −1 toughness) lasting until end of turn,
     applied to "attacking creatures you control". The affected set is the set of creatures you
     control that are attacking **at the time the ability resolves** (resolution-locked set, the
     same rule as Overrun-style pumps). Those creatures keep +2/−1 until end of turn even after
     combat ends; creatures that begin attacking later (additional combat phase, or creatures put
     onto the battlefield attacking) are not included, and creatures that stop attacking are
     still modified.
   - Layer 7c modification: it combines with counters and other pumps; it is not a base-P/T set.
     A creature whose toughness drops to 0 or less as a result is put into the graveyard by
     state-based actions (this is not destruction and cannot be regenerated).
   - The +2/−1 is a single continuous effect; multiple activations in the same turn create
     multiple separate effects and stack (e.g., two activations give +4/−2 if both resolve while
     the creature is attacking). Each activation requires tapping the enchanted land, so the land
     must be untapped for each activation (it can't be tapped twice in a row without untapping).
   - The ability does not target the creatures; it affects them by description. It cannot be
     "countered by hexproof".
   - The Aura's activated abilities function only while the Aura is on the battlefield and
     attached; if the enchanted land is gone, the Aura is gone by SBA, so Ability C is gone.

5. **Choices.**
   - Casting: target land you control.
   - Ability A: which Thrull to sacrifice, and when to activate.
   - Trigger B: none (automatic; the controller doesn't choose).
   - Ability C: activate/not and when; no target.
   - Proliferate (external): whether to include the Aura.

### Human and bot requirements

- Human: real Aura casting/attachment to a controlled land; visible time-counter count on the
  Aura; a Thrull sacrifice button that is enabled only with a Thrull; an upkeep trigger that
  removes one counter then sacrifices at zero; a "tap enchanted land" button that is enabled only
  while the enchanted land is untapped and applies the +2/−1 pump to the resolution-time attacking
  set. Show the pump duration and expiry at end of turn.
- Bot: the bot needs Aura attachment, typed counters on a noncreature permanent, an upkeep trigger
  with self-sacrifice, a sacrifice-a-subtype cost, and the tap-attached-permanent cost. The bot's
  combat is abstract, so it can only make meaningful use of Ability C if it has attacking
  creatures represented; at minimum the bot must model the permanent and not crash, and the human
  must be able to use it against the bot. The bot's `OpponentState` has no Aura/attachment or
  typed counter, so it needs those fields.

### Edge cases

- Cast targeting an opponent's land ⇒ illegal; targeting your own land is required.
- Lose control of the enchanted land ⇒ Aura is put into the graveyard by SBA (enchant "you
  control" fails). Control of the Aura itself changing does not by itself detach it; the new
  controller's upkeep applies.
- Enchanted land destroyed ⇒ Aura dies; any time counters cease.
- Upkeep with 3 counters: remove one (2); next upkeep (1); next upkeep (0 ⇒ sacrifice).
- Upkeep with 0 counters: trigger resolves, removes nothing, sacrifices immediately.
- Activate Ability A with no Thrull ⇒ rejected.
- Sacrificing the only Thrull and then the Aura: both go to graveyards; no interaction.
- Proliferate the Aura's time counters ⇒ one more, delaying self-sacrifice.
- Ability C with enchanted land already tapped ⇒ rejected.
- Ability C with no attackers ⇒ legal, no effect.
- Ability C resolves, then a creature stops attacking ⇒ it keeps +2/−1 until end of turn.
- Ability C resolves, then a new creature attacks in an extra combat ⇒ the new attacker is not
  pumped.
- Two Ability C activations across two untaps of the land ⇒ both effects stack on the same
  attackers.
- A creature pumped to toughness 0 or less dies to SBA (not destruction).
- The Aura itself is not a creature, so it is not affected by the pump.

### Parser hazard

`parsePhaseTriggers` sees "at the beginning of your upkeep" but the sentence has no
proliferate/draw/gain/lose/scry pattern, so it emits nothing; the time-counter removal and
self-sacrifice are completely unmodeled. `parseCardEffects` has no activated-ability or Aura
parser. `isPermanentCard` classifies the Aura as a permanent, so `castSpell` puts it on the
battlefield **unattached**, and `parseCardEffects` finds nothing to apply. `cardHasKeyword`
finds `Enchant` only as a word. There is no Thrull subtype query, no typed counters, and no
"tap attached permanent" cost.

### Primitives

- **MISSING:** `ATTACH_AURA`, `ENCHANT_RESTRICTION`, `TYPED_COUNTERS`/`TIME_COUNTERS`,
  `UPKEEP_TRIGGER` (source-identified), `TRIGGER_ENGINE`, `SACRIFICE_AS_COST`,
  `ACTIVATED_ABILITY_ENGINE`, `ACTIVATION_COSTS_COMPOSITE` (tap attached permanent),
  `PT_MODIFY_EOT` (resolution-locked set), `CONTINUOUS_LAYERS` (7c), `SBA_ENGINE` (enchant
  legality, toughness ≤ 0), `SACRIFICE_SELF`, `SUBTYPE_QUERY` (Thrull).
- **PARTIAL:** `PROLIFERATE` (must include Aura counters and respect typed counters),
  `ATTACKING_STATE`, `BATTLEFIELD_CENSUS`, `ZONE_MOVE`.
- **EXISTS:** battlefield/graveyard arrays, tapped flag, instant-speed priority, mana payment
  (Ability A/C need no mana).

### Required tests

- Cast on own land: attaches; on opponent's land: illegal.
- Lose control of the land ⇒ Aura dies.
- Land destroyed ⇒ Aura dies.
- Sacrifice a Thrull ⇒ three time counters on the Aura; no Thrull ⇒ cannot activate.
- Two Thrull sacrifices ⇒ six counters.
- Upkeep with 6, 3, 1, 0 counters: removal then sacrifice at zero.
- Upkeep with 0 counters at trigger ⇒ immediate sacrifice.
- Proliferate the Aura ⇒ +1 time counter, one extra upkeep.
- Tap enchanted land with attackers ⇒ +2/−1 on the resolution-time attackers; land tapped.
- Tap enchanted land already tapped ⇒ rejected.
- Pump with no attackers ⇒ legal, no effect.
- Pump resolves, combat ends ⇒ bonus persists until end of turn.
- Two pumps stack +4/−2.
- Pumped creature at 0 toughness dies to SBA.
- Aura control changes ⇒ new controller's upkeep triggers.

---

## 648. Mind Spiral

- **scryfall_id:** `7e24fe6a-607b-49b8-9fca-cecb1e40de7f`
- **Catalog:** `{4}{U}`, MV 5, Sorcery, colors `U`, identity `U`, common, BLB (Bloomburrow), keyword `Gift`.
- **Oracle text (verbatim):**

```text
Gift a tapped Fish (You may promise an opponent a gift as you cast this spell. If you do, they create a tapped 1/1 blue Fish creature token before its other effects.)
Target player draws three cards. If the gift was promised, tap target creature an opponent controls and put a stun counter on it. (If a permanent with a stun counter would become untapped, remove one from it instead.)
```

### Required behavior

1. **Casting, timing and targets.**
   - Sorcery: only in the caster's main phase, on their turn, with an empty stack. Cost `{4}{U}`,
     no X.
   - Targets are chosen as the spell is cast:
     - "Target player" — any player, including the caster (and in multiplayer any opponent). One
       player target.
     - If the gift is promised, a second target: "target creature an opponent controls" (any
       creature controlled by an opponent; not the caster's own). This target is required when
       the gift is promised; if no legal creature an opponent controls exists, the caster cannot
       promise the gift (the engine must reject the promise / resolve the conditional part with no
       target consistently).
   - The gift decision is made as the spell is cast (it is an additional cost-style promise), so
     the mode/target count is locked before resolution.

2. **Gift keyword.**
   - "Gift a tapped Fish" is the keyword, with the reminder text giving the rules: the caster may
     promise a gift to an opponent as they cast the spell. If they do, that opponent (the promised
     player; in two-player, the only opponent) creates a tapped 1/1 blue Fish creature token
     **before the spell's other effects**, during resolution.
   - The gift is not optional at resolution: once promised, it happens as part of resolution. If
     the spell is countered or otherwise doesn't resolve, the gift is not created.
   - The gift token is created by the promised opponent, controlled by that opponent; it is a
     creature token with color blue, base P/T 1/1, subtype Fish, and it enters tapped. It is not
     created by the caster.
   - In multiplayer the caster chooses which opponent receives the gift at cast time.
   - The gift token is created first, then "Target player draws three cards", then the conditional
     tap/stun. The reminder's "before its other effects" only moves the token creation ahead of
     the rest.

3. **Main effect — draw three.**
   - The target player draws three cards, one at a time (three separate card-draw events for
     draw triggers). The caster may target themselves or an opponent.
   - If the target player's library has fewer than three cards, they draw what is available and
     then lose for drawing from an empty library as state-based actions (rules-correct). The
     engine's current draw is a no-op on an empty library and must apply the loss.

4. **Conditional effect — if the gift was promised.**
   - Checked at resolution based on the cast-time promise (not re-decided).
   - Tap target creature an opponent controls, then put a stun counter on it. The tap and the
     counter are sequential; both happen. If the creature is already tapped, the tap does nothing,
     but the stun counter is still placed. If the creature can't be tapped (an effect says it
     can't be tapped), the tap does nothing and the stun counter is still placed.
   - The target is chosen at cast time (when the gift is promised) and rechecked on resolution; if
     it is no longer a creature an opponent controls (left the battlefield, control changed to the
     caster, stopped being a creature), that part does nothing. The draw still happened, because
     it is a separate instruction and its target (the player) is separate. Note: with two targets
     (player and conditional creature), if the player target is legal but the creature target is
     illegal, only the illegal part does nothing; the spell still resolves (partial fizzle is only
     when *all* targets are illegal).
   - Stun counter rules: a permanent with a stun counter, if it would become untapped, removes a
     stun counter instead of untapping. This is a replacement effect on untapping, applied in its
     controller's untap step and to any untap effect (including Drumbellower, though Drumbellower
     untaps "creatures you control" for its controller — a stun counter on the opponent's creature
     will consume the untap attempt). Multiple stun counters each prevent one untap. Stun counters
     do not stop the permanent from being tapped, attacking, or using abilities; they only affect
     untapping.
   - The stun counter is put on the same creature that was tapped, after the tap.

5. **Choices.**
   - Human: whether to promise the gift; which opponent receives the gift (multiplayer); target
     player for the draw; and, if promised, the creature an opponent controls to tap/stun.
   - Bot: whether to promise (evaluate), the promised opponent, the draw target, and the
     conditional target. In two-player the opponent choice is forced.

### Human and bot requirements

- Human: cast-time dialog for the gift promise plus target player and (if promised) the opponent
  creature; on resolution create the tapped 1/1 blue Fish token for the chosen opponent, then draw
  three for the player target, then tap+stun the conditional target. The token must have the
  correct color/subtype/P-T/tapped state. The stun counter must be a real typed counter that
  replaces an untap.
- Bot: the bot must be able to promise or decline (a policy decision), choose the human as the
  gift recipient in two-player, create the token for the human, draw three for its chosen target,
  and tap+stun a human creature. The bot has no gift/token/stun model; `buildTokenCard` supports
  only generic Spirit/Treasure and the bot's `OpponentState` has no typed counters beyond the
  scalar `counters`.

### Edge cases

- Gift not promised ⇒ no token, no tap/stun; just the draw three.
- Gift promised ⇒ token created first (tapped, blue, Fish, 1/1), then draw, then tap/stun.
- Spell countered ⇒ no token, no draw, no tap/stun (gift not created).
- Gift promised but conditional target illegal on resolution ⇒ token and draw happen, tap/stun
  does nothing (partial fizzle).
- Target player is the caster ⇒ caster draws three.
- Target player's library has 0 cards ⇒ they lose (rules-correct); engine must not silently no-op.
- Target player's library has 1–2 cards ⇒ draw all, then lose.
- Conditional target already tapped ⇒ stun counter still placed.
- Conditional target gains "can't be tapped" ⇒ tap no-op, stun counter still placed.
- Conditional target leaves in response ⇒ tap/stun part does nothing; draw still happens.
- Conditional target changes controller to the caster in response ⇒ no longer "an opponent
  controls", illegal on resolution.
- Stunned creature is untapped by Drumbellower or an untap effect ⇒ remove the stun counter
  instead; it stays tapped.
- Multiple stun counters on the same creature ⇒ each prevents one untap.
- Token created by the opponent is that opponent's permanent; if it later leaves, it ceases to
  exist.
- No legal creature an opponent controls ⇒ the gift cannot be promised (or the conditional target
  is impossible; document the chosen engine behavior and keep it consistent).

### Parser hazard

`parseCardEffects` will match "draws three cards" and emit `draw` (3), unconditionally and for the
caster — it never targets the player, never handles the gift and never taps/stuns. The token
regex does not match "create a tapped 1/1 blue Fish creature token" (the quantity pattern does not
consume "tapped"), so no token. "Put a stun counter" is not parsed. `getTargetingSpec` only
handles instants/sorceries and has no "player" or "creature an opponent controls" target. The
reminder text is inert.

### Primitives

- **MISSING:** `GIFT_KEYWORD`, `CAST_ADDITIONAL_CHOICE`, `TARGET_PLAYER`, `TARGET_SELECTOR`
  (creature an opponent controls), `TOKEN_CREATE_TYPED` (blue Fish, tapped), `STUN_COUNTER`,
  `UNTAP_REPLACEMENT`, `TYPED_COUNTERS`, `CONDITIONAL_EFFECT`, `SPELL_RESOLUTION_ORDER` (gift
  before other effects), `MULTIPLAYER_OPPONENT_CHOICE` (only trivial in two-player).
- **PARTIAL:** `TARGET_SELECTOR`, `TOKEN_CREATE_TYPED` (generic builder only),
  `BATTLEFIELD_CENSUS` (opponent-controlled creature scan), `ZONE_MOVE` (token creation).
- **EXISTS:** sorcery timing, stack, draw, battlefield arrays.

### Required tests

- Cast without promising: target player draws three; no token, no tap/stun.
- Cast promising: tapped 1/1 blue Fish token for the opponent first, then the draw, then tap+stun.
- Gift token has blue color, Fish subtype, 1/1, tapped.
- Countered with the gift promised ⇒ no token, no draw, no stun.
- Target player is the caster and is an opponent: both work.
- Conditional target already tapped ⇒ stun counter still added.
- Conditional target gains "can't be tapped" ⇒ stun counter still added.
- Conditional target leaves in response ⇒ draw happens, tap/stun does nothing.
- Stun counter prevents one untap, including via Drumbellower; two counters prevent two untaps.
- Empty library for the target player ⇒ loss; 1–2 cards ⇒ draw then loss.
- No legal opponent creature ⇒ gift promise rejected (or documented behavior).

---

## 649. Vat Emergence

- **scryfall_id:** `3a2aeaeb-7853-4588-8a5e-cfd997ba8515`
- **Catalog:** `{4}{B}`, MV 5, Sorcery, colors `B`, identity `B`, uncommon, ONE (Phyrexia: All Will Be One), keyword `Proliferate`.
- **Oracle text (verbatim):**

```text
Put target creature card from a graveyard onto the battlefield under your control. Proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)
```

### Required behavior

1. **Casting and target.**
   - Sorcery: main phase, own turn, empty stack. Cost `{4}{B}`, no X.
   - Exactly one target: a **creature card** in **a graveyard** (any player's graveyard, including
     the caster's and opponents'). Chosen as the spell is cast.
   - Legal only if the card is a creature card in the graveyard by its current graveyard
     characteristics: creature, artifact creature, enchantment creature, land creature, etc. A
     noncreature card (instant, sorcery, land, noncreature artifact/enchantment, Vehicle,
     planeswalker, battle) is illegal. A double-faced card uses its **front face** in the
     graveyard; a modal double-faced card is legal only if the front face is a creature. Tokens
     are never cards and are never in a graveyard. A card that changed zones (exiled, shuffled,
     returned to hand) is no longer in the graveyard and is illegal on resolution.
   - If no creature card exists in any graveyard, the spell cannot be cast.

2. **Reanimation effect.**
   - On resolution, if the target card is still in the graveyard, put it onto the battlefield
     **under your control**. It becomes a new object on the battlefield; it is not "cast", so no
     cast triggers and no cast cost. It enters untapped, face up, front face up, with its own
     printed characteristics and no counters (unless it has an enters-with-counters ability, which
     this card does not grant).
   - The permanent is controlled by the caster but owned by the original owner. If it later
     leaves the battlefield, it goes to its **owner's** zone (graveyard/hand/exile), not the
     caster's. If it is a commander owned by an opponent, the command-zone replacement applies to
     that owner.
   - Summoning sickness applies: it entered this turn, so it cannot attack or use `{T}` abilities
     (unless it has haste). It can block.
   - Entering the battlefield triggers any "when this enters" abilities of the reanimated creature
     and any other "whenever a creature enters" triggers. The engine must raise real ETB events,
     not apply them as cast-time effects.
   - If the target is a double-faced/split card, it enters front face up. If it has an "as it
     enters" choice, that choice is made.
   - If the target has an Aura/Equipment attached? Cards in a graveyard have no attachments.
   - If the target is a card with a static "enters with a counter" ability, apply it.
   - If the card is also a land (Dryad Arbor), it enters as a land and a creature; this is not an
     extra land drop.
   - If the card is a token? impossible in a graveyard.

3. **Target recheck / fizzle.**
   - If the target card leaves the graveyard in response (exiled, returned to hand, shuffled), the
     spell's only target is illegal and the spell **does not resolve at all** — no reanimation and
     **no proliferate**. The spell goes to the graveyard.
   - If the target remains, reanimate, then proliferate.

4. **Proliferate.**
   - "Choose any number of permanents and/or players, then give each another counter of each kind
     already there." This is a choice made at resolution by the spell's controller: any subset
     (including zero) of all permanents on the battlefield and all players who have at least one
     counter of some kind.
   - For each chosen object, look at each kind of counter it currently has and add one more of
     that kind. An object with no counters is unaffected; choosing it is legal but does nothing.
   - Kinds include +1/+1, −1/−1, loyalty, time, stun, poison (players), experience (players),
     energy (players, if modeled), etc. Different kinds on the same object all increment once.
   - Players with poison/experience counters can be chosen; the human seat currently has no player
     counters, the bot seat has `poison`.
   - Proliferate does not target, so hexproof/shroud/protection do not matter.
   - Proliferate can put a counter on the just-reanimated creature only if it already has a counter
     (it normally enters with none, so it does nothing there unless an ETB/counter ability applied
     a counter).
   - Proliferate cannot remove counters and does not trigger "when a counter is put" for the
     original counters, but it does trigger "whenever a counter is put on" for the new ones.
   - The choice is optional for each object and is made by the spell's controller (the human or
     the bot), not by each object's controller.

5. **Choices.**
   - Target creature card in a graveyard (any seat).
   - Proliferate subset (at resolution).

### Human and bot requirements

- Human: a graveyard browser across all seats filtered to creature cards, with front-face
  characteristics; reanimate under the human's control with owner tracking and ETB events; a
  proliferate chooser over all permanents and players with counters, allowing any subset including
  none, and incrementing each counter kind.
- Bot: the bot needs to target a creature card in any graveyard (human's, its own, other bots'),
  reanimate it under its control, and choose a proliferate subset. The bot's `OpponentState` has
  `graveyard: BotCardRef[]`, and the human has a `graveyard: CardInstance[]`; both must be
  searchable. The human graveyard currently has no owner/control distinction on `CardInstance`,
  which matters when the reanimated card later leaves.

### Edge cases

- Target is a noncreature card ⇒ illegal.
- Target is a Vehicle (artifact, not a creature card) ⇒ illegal.
- Target is a land creature (Dryad Arbor) ⇒ legal; enters as land+creature; not a land drop.
- Target is a double-faced card whose front is a creature ⇒ legal, enters front face up.
- Target is an MDFC with a creature back and noncreature front ⇒ illegal (front face is used in
  the graveyard).
- Target leaves the graveyard in response ⇒ spell fizzles; no reanimation and **no proliferate**.
- Target is a commander ⇒ enters under the caster's control; if it leaves later it goes to the
  owner's zone and the command-zone replacement applies to the owner.
- Reanimated creature enters and triggers ETB abilities; those triggers go on the stack after the
  spell finishes resolving (after proliferate).
- Reanimated creature enters with summoning sickness.
- Proliferate choosing zero objects is legal.
- Proliferate increments each kind on each chosen object exactly once.
- Proliferate includes the bot's poison counter if the bot is chosen.
- Proliferate on a permanent with no counters does nothing.
- Proliferate cannot be used to remove a −1/−1 counter.
- If the reanimated creature has a counter from an ETB (e.g., a "enters with a +1/+1 counter"
  ability), proliferate can increment it.

### Parser hazard

`parseCardEffects` sees `proliferate` and emits it, but there is no parser for "put target creature
card from a graveyard onto the battlefield under your control" — the tutor parser only matches
"search your library", and the bounce/destroy parsers don't match. So the engine would proliferate
(every permanent with `counters > 0`, no choice, no players, scalar only) and ignore the
reanimation entirely. The target is not represented. `parsePhaseTriggers` is irrelevant. No
graveyard-target model.

### Primitives

- **MISSING:** `TARGET_GRAVEYARD_CARD` (any seat, creature-card filter), `ZONE_MOVE`
  (graveyard→battlefield under your control), `CONTROL_OVERRIDE`, `ETB_TRIGGER`,
  `PLAYER_COUNTERS`, `TYPED_COUNTERS`, `PROLIFERATE` (choice/subset/typed/players),
  `SUMMONING_SICKNESS` for reanimated permanents, `OWNER_TRACKING` on `CardInstance`.
- **PARTIAL:** `PROLIFERATE` (scalar, auto-all), `BATTLEFIELD_CENSUS`, `ZONE_MOVE`, `SBA_ENGINE`
  (entering triggers), `PLAYER_COUNTERS` (bot poison only), `GRAVEYARD_CARD_FILTER`.
- **EXISTS:** sorcery timing, stack, graveyard arrays (human and bot), battlefield arrays,
  proliferate button/effect, draw.

### Required tests

- Reanimate a creature card from the human graveyard under the human's control.
- Reanimate a creature card from the bot graveyard under the human's control; it is owned by the
  bot and returns to the bot's zone when it leaves.
- Noncreature card is rejected; Vehicle rejected; land creature accepted; MDFC front face rules.
- Target exiled in response ⇒ fizzle, no reanimation and no proliferate.
- Proliferate with zero chosen objects ⇒ legal, no change.
- Proliferate increments +1/+1, −1/−1, loyalty, time and stun counters on chosen permanents, and
  poison/experience on chosen players.
- Proliferate on a counterless permanent does nothing.
- ETB abilities of the reanimated creature trigger after the spell resolves.
- Reanimated creature has summoning sickness.
- Commander reanimation and later zone change follows owner/command-zone rules.

---

## 650. Rune of Sustenance

- **scryfall_id:** `0e31b716-f325-445a-9098-9ca75d7b35a4`
- **Catalog:** `{1}{W}`, MV 2, Enchantment — Aura Rune, colors `W`, identity `W`, uncommon, KHM (Kaldheim), keyword `Enchant`.
- **Oracle text (verbatim):**

```text
Enchant permanent
When this Aura enters, draw a card.
As long as enchanted permanent is a creature, it has lifelink.
As long as enchanted permanent is an Equipment, it has "Equipped creature has lifelink."
```

### Required behavior

1. **Aura casting and attachment.**
   - Aura spell, `{1}{W}`. "Enchant permanent": cast targeting **any permanent** on the
     battlefield, controlled by any player (creature, artifact, enchantment, land, planeswalker,
     battle). It cannot target a player. Target chosen as cast.
   - On resolution it enters attached to that permanent. The Aura's enchant restriction is
     continuously checked: if the attached permanent leaves the battlefield or phases out, the
     Aura is put into its owner's graveyard (or phases out with it). There is no narrower
     restriction ("permanent" is the broadest), so control changes never make it illegal.
   - An Aura attached to a permanent is not itself a creature (unless another effect animates it).
   - If the target is illegal on resolution (left the battlefield), the spell fizzles.
   - Aura entering while another Aura with the same name is on the battlefield: the legend rule
     does not apply (Auras are not legendary unless printed); multiple Runes can be attached to
     different or the same permanents.

2. **ETB trigger — draw a card.**
   - "When this Aura enters, draw a card." A real triggered ability of the Aura, controlled by the
     Aura's controller at the time it entered. It triggers whenever the Aura enters the
     battlefield, whether cast or put onto the battlefield by another effect.
   - The trigger goes on the stack and resolves independently: if the Aura leaves the battlefield
     before the trigger resolves, the draw still happens (the ability does not depend on the
     source remaining).
   - If the Aura's controller changes before the trigger resolves, the player who controlled the
     Aura when it triggered controls the trigger (the draw goes to that player).
   - Drawing from an empty library is a loss (rules-correct).
   - If the Aura is countered, it never enters, so no trigger and no draw.

3. **Static ability 1 — "As long as enchanted permanent is a creature, it has lifelink."**
   - A layer-6 ability-granting continuous effect, conditional on the enchanted permanent being a
     creature. While the enchanted permanent is a creature, it has lifelink; if it stops being a
     creature, the grant ends. It is a granted ability, not a printed one.
   - The condition uses current type (layer 4), so an animated artifact/land that is a creature
     gains lifelink while animated; a Vehicle that is a creature gains it while crewed.
   - Lifelink is static: damage dealt by the creature causes its controller to gain that much
     life, for combat and noncombat damage, and it stacks with other lifelink (it is a static
     ability, not a triggered one). Multiple instances of lifelink are redundant.
   - If the enchanted permanent already has lifelink, the grant is redundant, not additive.
   - If the Aura is unattached/dies, the grant ends immediately.

4. **Static ability 2 — Equipment clause.**
   - "As long as enchanted permanent is an Equipment, it has 'Equipped creature has lifelink.'"
   - A layer-6 grant to the enchanted permanent (the Equipment) of the *ability text* "Equipped
     creature has lifelink." That granted ability is itself a static ability that grants lifelink
     (layer 6) to the creature equipped with that Equipment.
   - So the chain is: Rune attached to an Equipment → the Equipment has "Equipped creature has
     lifelink" → the creature equipped with that Equipment has lifelink.
   - This is **not** a direct grant to the equipped creature by the Rune: the Rune grants the
     Equipment the ability, and the Equipment's own equip relationship applies it to its equipped
     creature. If the Equipment is not attached to any creature, no creature gets lifelink. If the
     Equipment later becomes unattached, the equipped creature loses lifelink.
   - If the enchanted permanent is both a creature and an Equipment (e.g., an artifact creature
     Equipment), both statics apply: it has lifelink itself (static 1) and it grants "Equipped
     creature has lifelink" to whatever it equips (static 2). If it equips itself (e.g., an
     Equipment that can equip itself), the two are redundant.
   - "Equipment" is a subtype; the condition uses current subtype.
   - The granted ability is not a keyword-only grant; it is an ability-grant, which then grants a
     keyword. Both layers are layer 6 and must be applied in timestamp/dependency order.
   - If the Equipment is also a creature and is equipped to another creature, that other creature
     gains lifelink.
   - If the Equipment is attached to a creature that is also the enchanted permanent? Edge: an
     Equipment cannot normally equip itself unless it is also a creature and the equip ability
     allows it; if it does, the grant is redundant.

5. **Choices.**
   - Casting: target permanent (any).
   - No activated abilities, no upkeep triggers, no other choices.
   - Attaching/equipping is handled by the Equipment's own equip ability (not this card), but the
     resulting lifelink depends on the Rune.

### Human and bot requirements

- Human: real Aura casting/attachment to any permanent (including noncreatures), a real ETB
  trigger that draws, and a layer-6 static grant. The human's Equipment map (`equippedMap`) can
  supply the equipped-creature relationship, but the Rune must grant the Equipment the ability,
  not write lifelink directly onto the creature; the grant must be recomputed when the Equipment
  attaches/detaches or the enchanted permanent changes type.
- Bot: the bot needs Aura attachment, ETB draw, and layer-6 granted lifelink, including the
  Equipment chain. The bot's `BotPermanent` has no attachment map; `equipment.ts` computes grants
  for the human's Equipment only. The bot's combat lifelink accounting uses printed keywords, so
  granted lifelink must be included.

### Edge cases

- Enchant a creature ⇒ it has lifelink; combat and noncombat damage gain life.
- Enchant a noncreature permanent ⇒ no lifelink to it; the Aura just sits there (and its ETB draw
  happened).
- Enchant a Vehicle that is not currently a creature ⇒ no lifelink; after crew, it is a creature
  and gains lifelink.
- Enchant a permanent that later becomes a creature ⇒ gains lifelink from then on.
- Enchant a permanent that stops being a creature (e.g., animated land ends) ⇒ loses the granted
  lifelink (if no other source).
- Enchant an Equipment with no equipped creature ⇒ no creature has lifelink; equip a creature ⇒
  that creature gains lifelink; unequip ⇒ loses it.
- Enchant an Equipment already equipping a creature ⇒ the equipped creature has lifelink
  immediately.
- Enchant a non-Equipment artifact ⇒ static 2 does not apply.
- Enchant an artifact creature that is also an Equipment ⇒ both statics.
- Aura leaves the battlefield ⇒ ETB trigger already resolved; the lifelink grants end; if the
  attached permanent was the Aura's host, the Aura dies by SBA.
- Aura is destroyed in response to its ETB trigger ⇒ the trigger still draws.
- Aura is countered ⇒ no ETB trigger, no draw.
- Attached permanent leaves ⇒ Aura is put into the graveyard; the granted lifelink ends
  immediately (no damage can be dealt by a creature that is gone).
- Multiple Runes on the same creature ⇒ lifelink is redundant (not life-gain doubling).
- Multiple Runes on the same Equipment ⇒ the Equipment has the granted ability multiple times,
  but "Equipped creature has lifelink" is redundant.
- Lifelink from the Rune plus printed lifelink ⇒ redundant, not doubled.
- Damage to a planeswalker/player with lifelink ⇒ controller gains life.
- If the creature with granted lifelink deals 0 damage, no life gain.
- If the enchanted permanent is a creature with deathtouch and lifelink, both apply.

### Parser hazard

`isPermanentCard` classifies the Aura as a permanent, so `castSpell` puts it on the battlefield
unattached. `parseCardEffects` matches "draw a card" and draws as part of the cast/ETB batch —
close to the real trigger, but with no trigger object, no controller identity and no
source-independence. `parseCardEffects` does not parse lifelink grants, and `cardHasKeyword`
reads only the printed card, so the host never gains lifelink. There is no Aura attachment, no
"enchanted" predicate, and no layer-6 generic ability grant; `equipment.ts` only handles the
human Equipment keyword grants, not an Aura granting an ability to an Equipment.

### Primitives

- **MISSING:** `ATTACH_AURA`, `ENCHANT_RESTRICTION` (enchant permanent / SBA), `ETB_TRIGGER`,
  `CONTINUOUS_LAYERS` (layer 6, timestamp/dependency), `GRANT_ABILITY_STATIC`
  (ability-granting, incl. the Equipment chain), `LIFELINK` (noncombat and granted),
  `TOKEN/PERMANENT TYPE_QUERY` for the Equipment condition.
- **PARTIAL:** `LIFELINK` (combat/printed only), `equipment.ts` `getGrantsForCreature` (keyword
  grants for the human's Equipment), `SUBTYPE_QUERY` (Equipment), `TRIGGER_ENGINE`.
- **EXISTS:** Aura classified as a permanent, draw, battlefield arrays, `equippedMap`.

### Required tests

- Cast on a creature ⇒ ETB draw; creature has lifelink and gains life on combat and noncombat
  damage.
- Cast on a noncreature permanent ⇒ ETB draw; no lifelink.
- Enchant a Vehicle ⇒ no lifelink until crewed, then lifelink.
- Enchant a permanent then animate it ⇒ gains lifelink; de-animate ⇒ loses it.
- Enchant an Equipment with no creature ⇒ no lifelink; equip a creature ⇒ lifelink; unequip ⇒
  loses it.
- Enchant an Equipment attached to a creature at cast ⇒ equipped creature has lifelink.
- Enchant a non-Equipment artifact ⇒ no Equipment clause.
- Enchant an artifact creature Equipment ⇒ both clauses.
- Aura destroyed in response to the ETB ⇒ draw still happens.
- Aura countered ⇒ no draw.
- Attached permanent leaves ⇒ Aura dies and grants end.
- Two Runes on one creature ⇒ single lifelink (not doubled).
- Granted lifelink plus printed lifelink ⇒ redundant.
- Lifelink damage to a player and to a planeswalker gains life.

---

## Slice summary

| Row | Card | Rules surface | Hardest missing primitives |
| --- | --- | --- | --- |
| 641 | Drumbellower | Static untap-step modifier in every non-controller untap step, flying | `UNTAP_STEP_MODIFIER`, `STATIC_ABILITY_ENGINE`, `TURN_STRUCTURE_MULTIPLAYER` |
| 642 | Hero's Downfall | Instant destroy with a creature-or-planeswalker type filter and replacement interactions | `TARGET_SELECTOR` type filter, `STACK_TARGETS`, `DESTROY_REPLACEMENT`, `INDESTRUCTIBLE` |
| 643 | Vernadi Shieldmate | Hybrid mana, two-color card, vigilance | `HYBRID_MANA_PAYMENT` completion, `COLOR_QUERY` |
| 644 | Statute of Denial | Spell counter, blue-creature condition, draw-then-discard | `STACK_TARGETS`, `COUNTER_SPELL`, `DISCARD_CHOICE`, `CONDITIONAL_EFFECT` |
| 645 | Soratami Mirror-Mage | Composite activation cost (mana + return three lands), creature bounce, flying | `ACTIVATED_ABILITY_ENGINE`, `ACTIVATION_COSTS_COMPOSITE`, `ZONE_MOVE` |
| 646 | Checkpoint Officer | `{T}` + mana activated tap, summoning sickness for tap abilities | `ACTIVATED_ABILITY_ENGINE`, `TAP_EFFECT`, `TAP_SICKNESS_ACTIVATED` |
| 647 | Tourach's Gate | Aura on a land, typed time counters, upkeep removal + self-sacrifice, tap-enchanted-land team pump | `ATTACH_AURA`, `TYPED_COUNTERS`, `UPKEEP_TRIGGER`, `PT_MODIFY_EOT` |
| 648 | Mind Spiral | Gift promise, opponent token, player draw, conditional tap + stun counter | `GIFT_KEYWORD`, `TARGET_PLAYER`, `STUN_COUNTER`, `TOKEN_CREATE_TYPED` |
| 649 | Vat Emergence | Graveyard creature reanimation under your control, any-number proliferate | `TARGET_GRAVEYARD_CARD`, `ZONE_MOVE`, `PROLIFERATE`, `PLAYER_COUNTERS` |
| 650 | Rune of Sustenance | Aura on any permanent, ETB draw, conditional lifelink grant, Equipment-granted ability chain | `ATTACH_AURA`, `ETB_TRIGGER`, `GRANT_ABILITY_STATIC`, `LIFELINK` |

No application code was edited; no `coverage.csv` status was changed.

---

## 651. Venom Connoisseur

- **scryfall_id:** `90f8d876-3697-4359-9f2b-6053682b556c`
- **Mana cost / CMC:** `{1}{G}` / 2
- **Type line:** Creature — Human Druid
- **Power/toughness:** 2/2
- **Oracle text:**

> Alliance — Whenever another creature you control enters, this creature gains deathtouch until end of turn. If this is the second time this ability has resolved this turn, all creatures you control gain deathtouch until end of turn.

### Abilities, triggers, statics and choices

1. **Characteristics and static content** — A 2/2 green Human Druid with mana cost
   `{1}{G}` and mana value 2. It has no activated ability, no alternative or
   additional cost, and no static ability. It has one triggered ability, marked
   with the ability word "Alliance". The `keywords` column contains `Alliance`;
   that is an **ability word**, not a keyword ability, and has no rules meaning
   of its own. It must not be grantable/removable as a keyword, must not be
   searched for as a keyword, and must never be parsed as a standalone effect.
   The only rules text is the triggered ability that follows the dash. Its
   creature types (Human, Druid), color (green) and P/T (2/2) matter for
   tribal/type/color/power filters and for the layer engine when counters,
   auras, Equipment, anthems, set-P/T and type changes apply.
2. **Trigger event — "Whenever another creature you control enters"** — "enters"
   means enters the battlefield (any zone → battlefield), including resolving a
   creature spell, reanimation, blink, token creation, and putting a creature
   onto the battlefield from any zone. It is a leaves-the-battlefield-style
   event only in the sense of entering; it never triggers on leaving, dying,
   changing control, or becoming a creature. Conditions are checked at the
   moment the event occurs:
   - **"another"** excludes Venom Connoisseur itself. If Venom Connoisseur
     enters, its own ability does not trigger for itself. A second copy of Venom
     Connoisseur entering is "another creature" and does trigger the first one.
   - **"creature"** requires the entering permanent to be a creature permanent
     after entering, applying entering continuous effects. A token creature
     counts. A face-down 2/2 (morph/manifest) is a creature and counts even
     though it has no creature types; a permanent that enters as a noncreature
     (artifact, enchantment, land) does not count even if it later becomes a
     creature, and a permanent that enters as a creature but is made
     noncreature by an entering replacement/continuous effect does not count.
     A permanent that enters as a copy of a creature counts.
   - **"you control"** means controlled by the player who controls Venom
     Connoisseur when the event happens. Ownership is irrelevant. A creature
     entering under an opponent's control does not trigger, even if it is owned
     by Venom Connoisseur's controller; a creature entering under Venom
     Connoisseur's controller due to an opponent's effect does trigger. If
     control of Venom Connoisseur changes, later enters are judged against the
     new controller ("you" updates with the source's controller), but a trigger
     already on the stack keeps the player who controlled the source when it
     triggered as its controller.
   - **Simultaneous entries** — If several creatures enter at once, the ability
     triggers once per entering creature (not once per event). All those
     triggers are put on the stack and resolve one at a time; the second clause
     is evaluated on each resolution in order. If multiple players' permanents
     enter simultaneously, the active player's triggers are put on the stack
     first, then the nonactive player's (APNAP), and each player orders their
     own.
   - The ability is **not optional** (no "may") and has **no targets**. It is
     mandatory and cannot be declined; the only choices are ordering when
     multiple triggers are controlled by the same player and responses.
3. **First resolution clause — "this creature gains deathtouch until end of
   turn"** — On every resolution, Venom Connoisseur itself gains deathtouch
   until end of turn. This is a continuous effect with an until-end-of-turn
   duration that adds an ability (layer 6). Multiple resolutions are redundant;
   it never has more than one instance of deathtouch. If Venom Connoisseur is no
   longer on the battlefield as a permanent when the ability resolves, the
   clause does nothing (a card in a graveyard/exile/hand cannot gain the
   ability), but the ability still resolves and still counts for the second
   clause. If Venom Connoisseur is phased out, it is still on the battlefield
   and gains deathtouch; phasing does not create a new object or remove the
   effect. If it leaves and returns in the same turn, it is a new object; the
   old object's granted deathtouch does not carry to the new object, and the
   new object's ability counter starts over.
4. **Second resolution clause — "If this is the second time this ability has
   resolved this turn, all creatures you control gain deathtouch until end of
   turn"** — The card counts how many times **this ability** has resolved during
   the current turn. This is a self-referential per-source, per-turn counter,
   not a per-game or global statistic:
   - It increments only when this triggered ability actually **resolves**. If
     the trigger is countered, stifled or otherwise removed from the stack, it
     does not resolve and does not increment the count.
   - On the resolution that is the **second** resolution this turn, in addition
     to the first clause, all creatures controlled by the ability's controller
     at that moment gain deathtouch until end of turn. The set is locked at
     resolution: creatures that enter later that turn do not gain deathtouch
     from this effect. Creatures that were controlled at resolution keep the
     granted ability even if Venom Connoisseur later leaves the battlefield,
     because the effect does not depend on the source remaining.
   - On the **third and later** resolutions this turn the condition "second
     time" is false, so only the first clause applies; the "all creatures"
     clause does not repeat. It is exactly the second resolution, not "second or
     later".
   - The counter belongs to the source object. If Venom Connoisseur changes
     zones (dies, is exiled, is bounced, is blinked, returns to the command
     zone, etc.), the new object has a fresh counter of 0; the old object's
     resolutions spent in that turn do not transfer. A token copy or a copied
     permanent is a separate object with its own counter. If control of the same
     object changes, the counter remains with the object, but "you control" for
     the all-creatures clause uses the controller of the ability at resolution
     (the player who controlled the source when it triggered, per triggered-
     ability control rules).
   - The counter resets every turn ("this turn"). The ability does not count
     resolutions from previous turns.
   - If the second resolution happens while Venom Connoisseur is no longer a
     permanent, the first clause does nothing but the second clause can still
     grant deathtouch to the ability controller's creatures (the ability
     resolves independently of the source's presence).
   - If another effect copies this triggered ability, the copy is a separate
     ability, not "this ability" for the source's counter; conservatively it
     should not increment the source's own count, though the copy performs its
     own first/second-clause effect. This is an area to verify against the
     engine's trigger-copy support; the card must at minimum not crash or
     double-count.
5. **Deathtouch rules (granted ability)** — Deathtouch is a static ability: any
   nonzero damage dealt by a source with deathtouch to a **creature** is lethal
   damage, regardless of the creature's toughness. It applies to combat damage
   and to noncombat damage dealt by that creature (fight, ping, "deals damage
   equal to its power", etc.). It changes damage assignment: when assigning
   combat damage among multiple blockers (or to a player/planeswalker with
   trample), only 1 damage needs to be assigned to each creature to be lethal;
   with trample, only 1 damage per blocker is required before the excess can
   trample over. It does **not** destroy indestructible creatures (lethal damage
   does not destroy indestructible permanents), does not bypass damage
   prevention or protection, does not apply to damage dealt to players or
   planeswalkers (deathtouch has no effect on life totals or loyalty), and does
   not make a creature able to block or attack differently. Multiple instances
   are redundant. Deathtouch is not a triggered ability and does not use the
   stack. A creature with deathtouch that deals 0 damage (e.g., 0 power after
   -X/-X) deals no damage and does not destroy anything.
6. **Duration and layering** — Both grants last "until end of turn" and expire
   during the cleanup step of the current turn (the turn in which the ability
   resolved). They are layer 6 ability-adding continuous effects. If a creature
   stops being a creature (type change) it loses nothing permanently, but
   deathtouch only functions while it is a creature; if it becomes a creature
   again within the same turn, the still-applied effect grants deathtouch again.
   If the creature leaves and returns, it is a new object with no memory of the
   grant. If it phases out, it keeps the grant (same object). The engine must
   track granted keywords separately from printed `cardHasKeyword` text, because
   the current `cardHasKeyword` only scans `keywords`/`oracle_text` and cannot
   see a dynamic grant.
7. **Choices and seat parity** — There are no player choices in the ability
   itself (mandatory, no targets, no "may"): the only decisions are response
   timing and trigger ordering when several triggers are controlled by the same
   player. **H** needs the shared trigger engine to fire on the human's own
   creature entries (including tokens and blink/reanimation), visibly show the
   granted deathtouch, and apply it to the human's combat/damage calculations.
   **B** currently has `BotPermanent { uid, key, tapped, sick, counters }` with
   no keyword or duration state and no ETB-trigger pipeline; it must detect its
   own creature entries, run the same resolution counter, mark its permanents
   with deathtouch for its attack/block heuristics, and display the grant so the
   human can see it. The human's creatures are not affected by the bot's
   Venom Connoisseur (the clause is "you control"), and vice versa. Both seats
   must use one shared trigger counter and keyword-grant resolver so the same
   board state resolves identically.

### Edge cases

- Venom Connoisseur entering: its own ability does not trigger ("another"),
  so a lone copy entering does nothing.
- A second Venom Connoisseur entering: triggers the first (and the first
  entering does not trigger the second for its own entry); their counters are
  separate.
- Two creatures enter simultaneously (e.g., two tokens): two triggers; first
  resolution grants only itself deathtouch, second resolution grants all
  creatures (including both tokens) deathtouch.
- Three creatures enter simultaneously: three triggers; only the second
  resolution grants to all; the third only grants itself again (redundant).
- A creature enters, then a second later in the turn: the second resolution is
  the second time, so all creatures gain deathtouch even though the entries
  were not simultaneous.
- A trigger is countered/stifled: that resolution does not count; two actual
  resolutions are still required for the all-creatures clause, so a countered
  first trigger followed by one resolution means only the first *resolved*
  time and no board-wide grant.
- If two triggers resolve and then a third creature enters: the third ability
  resolves as the third resolution and only grants itself deathtouch; the
  board-wide grant from the second resolution is unaffected and still lasts
  until end of turn.
- A creature entering under an opponent's control does not trigger, even if it
  is a token the opponent created and even if Venom Connoisseur's controller
  also owns it.
- A creature entering under Venom Connoisseur's controller due to an opponent's
  spell/ability does trigger.
- A noncreature permanent entering does not trigger; a creature that becomes a
  noncreature after entering already triggered if it was a creature on entry.
- A permanent that enters as a noncreature and later becomes a creature does
  not trigger (no "enters as a creature" event).
- A face-down 2/2 enters as a creature and triggers; it gains deathtouch only if
  it is targeted by the second clause's all-creatures grant (it is a creature),
  and the grant applies to the face-down permanent; it does not reveal it.
- A token creature entering triggers; tokens are creatures even though they
  cease to exist when leaving.
- Venom Connoisseur is blinked in response to its own trigger: the trigger is
  tied to the old object and resolves (granting to the old object which no
  longer exists does nothing); the new object's counter is 0, so its next
  creature entry is the first resolution for the new object, not the second.
- Venom Connoisseur dies before its trigger resolves: the ability still resolves
  and counts; the first clause no-ops; if it is the second resolution, all
  creatures the ability's controller controls still gain deathtouch.
- Venom Connoisseur changes controller mid-turn: the resolution counter stays
  with the object; "you control" in the all-creatures clause uses the ability
  controller at resolution (the player who controlled it when it triggered).
- Venom Connoisseur is copied (token or copy effect): the copy has its own
  counter and triggers independently; two copies each need their own second
  resolution.
- A creature with deathtouch already (printed or granted earlier) gains it
  again: redundant; the effect does not stack or multiply.
- A creature granted deathtouch loses it at end of turn even if Venom
  Connoisseur remains; the grant is until end of turn, not permanent.
- A creature granted deathtouch leaves and returns in the same turn: the new
  object does not have deathtouch unless it is granted again (the effect applied
  to the old object).
- A creature granted deathtouch phases out: it keeps it (same object) and keeps
  it after phasing in until end of turn.
- A creature granted deathtouch is turned face down: it loses all abilities
  including deathtouch (face-down characteristics), even though the effect is
  still applied; turning face up restores it if the effect is still active.
- A creature granted deathtouch also has trample: only 1 damage per blocker is
  needed for lethal, excess tramples over; with multiple blockers allocate at
  least 1 to each before trampling.
- A creature granted deathtouch deals 0 damage: no creature is destroyed.
- Deathtouch damage to a player/planeswalker: no effect on life/loyalty beyond
  the damage itself.
- An indestructible creature dealt lethal deathtouch damage survives (lethal
  damage does not destroy indestructible).
- Damage prevention/protection: deathtouch does not bypass prevention; if the
  damage is prevented, no lethal damage was dealt and nothing is destroyed.
- An effect removes all abilities from creatures (e.g., "creatures lose all
  abilities"): deathtouch is removed while that effect applies, even though the
  until-end-of-turn grant is still on the object.
- An effect grants "creatures you control have deathtouch" as a static anthem:
  redundant with the granted instances; when either expires, check the other.
- The second resolution's "all creatures you control" includes Venom
  Connoisseur itself (it is a creature you control), so it gains deathtouch
  twice-over in that resolution (redundant).
- A creature that entered earlier but is now controlled by another player is
  not affected; a creature that entered earlier and is now controlled by the
  ability's controller is affected (control at resolution, locked set).
- A creature that enters after the second resolution does not gain deathtouch
  (set locked at resolution), even in the same turn.
- Multiple Alliance creatures or other "second time" self-referential cards:
  each tracks its own resolutions; do not share counters across cards.
- If the game ends before end of turn (e.g., a player loses), the duration is
  irrelevant.
- If Venom Connoisseur is a commander and returns to the command zone, the new
  object's counter is fresh; command-zone cast tax is unrelated to this ability.

### Shared primitives needed

- **[new]** a general enters-the-battlefield trigger system with an "another
  creature you control enters" filter, evaluated after entering continuous
  effects, including tokens, blink/reanimation, copies and face-down creatures;
  simultaneous entries must produce one trigger per creature and be ordered
  APNAP, then by each controller.
- **[new]** a per-object, per-turn **resolution counter** for self-referential
  "if this is the second time this ability has resolved this turn": increments
  only on resolution (not trigger/counter), resets on zone change (new object)
  and on turn change, persists across control changes, and is per source
  instance (copies have their own).
- **[new]** continuous effects with an until-end-of-turn duration that grant a
  keyword ability to (a) a single object and (b) a **locked set** of all
  creatures a player controls at resolution; must live in a layer-6 ability-
  adding effect list, not in printed text, and expire in cleanup.
- **[new/partial]** deathtouch in the shared combat/damage engine: lethal
  damage from any nonzero amount, damage assignment across multiple blockers,
  trample interaction, and no effect on players/planeswalkers; today deathtouch
  exists only as a bot attack heuristic reading the printed keyword.
- **[new]** ability-word handling: "Alliance" is not a keyword ability, must be
  excluded from `cardHasKeyword`/keyword-grant logic, and must not be parsed as
  a standalone effect.
- **[new]** control-change and new-object identity semantics so grants and
  counters follow the object correctly (zone changes create fresh objects;
  phasing does not).
- **[partial]** creature permanents for both seats; the human `TabletopCardItem`
  has no keyword state and `BotPermanent` has only `counters`, so neither can
  represent a dynamically granted deathtouch.
- **[new]** a shared event log/UI indicator so the human can see deathtouch
  granted on the bot's permanents and on the human's own board, and bot combat
  heuristics consume the same granted-keyword state.
- **[new]** bot parity for its own ETB triggers (the bot currently resolves
  spells as abstract draw/ramp/removal/burn and does not run a trigger pipeline
  for its battlefield), plus shared legality/counter logic so both seats agree.
- No card-specific rules module is strictly required; the card should be
  handled by the shared trigger + continuous-effect engine, with only a thin
  parsing hook for the Alliance trigger if the generic parser cannot match it.
