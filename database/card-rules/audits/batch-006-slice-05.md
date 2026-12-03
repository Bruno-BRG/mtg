# Batch 006 — slice 05 (rows 541–550)

Read-only rules audit. No application code was changed and no coverage status was updated.

- Source rows: `database/card-rules/coverage.csv`, data rows 541–550 (1-based, header excluded).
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
`TARGET_SELECTOR`, `TRIGGER_ENGINE`, `ATTACH_AURA`, `COST_MODIFIER_PIPELINE`,
`LAND_SEARCH`, `MANA_CHOICE_OUTPUT`, `TYPES_COUNT`, `TYPES_CHANGE`, `COUNTER_TYPED`,
`VARIABLE_X`, `DYNAMIC_AMOUNT`, `LOOK_TOP_N`, `DISCARD_CHOICE`, `SUBTYPE_QUERY`,
`CAST_FROM_GRAVEYARD_ALT`).

Batch 6, slice 5 = rows 541–550:

| Row | Name |
| --- | --- |
| 541 | Matopi Golem |
| 542 | Wail of the Forgotten |
| 543 | Boggart Birth Rite |
| 544 | Meren of Clan Nel Toth |
| 545 | Coalition Corps |
| 546 | Storage Matrix |
| 547 | Pizza Parlor |
| 548 | Lydia Frye |
| 549 | Commanding Presence |
| 550 | Jiwari, the Earth Aflame |

---

## Primitive catalog (shared across this slice)

| ID | Primitive | Status | Current state |
| --- | --- | --- | --- |
| `TARGET_SELECTOR` | General target selection and legality (creatures, nonland permanents, graveyard cards, opponents, power/flying filters), shared by human UI and bot | PARTIAL | `getTargetingSpec` only handles instants/sorceries, a single permanent target, and a static numeric amount. No filters for nonland, power threshold, flying, graveyard cards, or players. |
| `ZONE_MOVE` | Effect-driven zone changes (graveyard→hand, graveyard→battlefield, hand discard, battlefield→exile) with owner/controller and replacement hooks | PARTIAL | `moveCard` and the page setters move objects manually; no single resolver with entry replacement/duration. |
| `DAMAGE_MARKED` | Marked damage on permanents, lethal-damage SBA, end-of-turn damage clearing, interaction with indestructible/deathtouch/prevention | MISSING | Damage in `Show.tsx` is compared directly against effective toughness and the permanent is immediately moved to the graveyard; no accumulated marked damage. Planeswalker loyalty is used as if it were damage. |
| `SBA_ENGINE` | State-based actions: toughness ≤ 0, lethal marked damage, legend rule, Aura legality, counter annihilation, token cease-to-exist | MISSING | No SBA pass. Destructions are inlined in each handler. |
| `CONTINUOUS_LAYERS` | Continuous-effect engine with layers (4 type, 6 ability, 7b base P/T setting, 7c P/T modification), timestamps, dependencies and duration | MISSING | P/T is computed inline as `printed + scalar counters`; keywords/types are read from the printed catalog string only. No layer-aware power for blocking or damage. |
| `COUNTER_TYPED` | Per-permanent counters stored by kind (+1/+1, −1/−1, loyalty, etc.) with P/T derivation | PARTIAL | One scalar `counters: number` is shared for +1/+1 and loyalty; power uses `Math.max(0, counters)`, toughness adds `counters`, so −1/−1 counters cannot be represented faithfully. |
| `COUNTER_PLAYER` | Player-owned counters (experience, poison) that persist independently of permanents and can be proliferated | MISSING | All counters are on permanents (`CardInstance.counters`). No per-player counter map. |
| `TRIGGER_ENGINE` | Triggered abilities on the stack with APNAP ordering, intervening-if, target requirement at trigger time, source-independence and last-known information | MISSING | Only `parsePhaseTriggers` display parsing and one-off helpers; no general trigger dispatch. |
| `DEATH_TRIGGER` | "Whenever [a creature] dies" detection (battlefield→graveyard only, not exile/bounce/sacrifice-to-command), per-permanent trigger, `another` and controller filters | MISSING | Zone moves do not raise a dies event; the page moves cards to `graveyard` directly. |
| `END_STEP_TRIGGER` | "At the beginning of your end step" trigger with a target chosen when put on the stack and "no legal target ⇒ not put on the stack" | PARTIAL | `parsePhaseTriggers` recognizes upkeep/end sentences only for enumerable kinds with no targets and no source identity. |
| `REGENERATION_SHIELD` | Replacement "if this permanent would be destroyed this turn, instead tap it, remove it from combat and remove all marked damage"; multiple shields; shield is not used by sacrifice/exile/toughness ≤ 0; triggers "when it regenerates" | MISSING | No replacement effects; every destroy path destroys unconditionally; `cardHasKeyword('Regenerate')` only reads the word. |
| `ACTIVATED_ABILITY_ENGINE` | General activated abilities with arbitrary costs (mana, `{T}`, discard) and instant-speed priority windows | PARTIAL | Only tap-mana and a few named mana abilities exist (`cardRules/fixed-mana`, `filtered-mana`, `chosen-mana`, `mana-activation`). No generic non-mana activation. |
| `CHANNEL_ABILITY` | Activated ability that functions only while the card is in hand, with "discard this card" as a cost and the card remaining in the graveyard after resolution | MISSING | No hand-zone activated abilities. |
| `VARIABLE_X` | Choose and announce X, pay X as generic mana, reuse the same X throughout the effect; X=0 legal where printed | MISSING | `parseManaCostDetailed` records `hasX` but drops the symbol; `canPayMana` treats X as 0, so X is never chosen or priced. |
| `MODAL_SPELL` | Choose one mode, or "choose one or more" when a cast-time condition is met; each mode at most once; modes resolve in printed order; per-mode targets; partial fizzle only when all targets are illegal | MISSING | No modal model; `parseCardEffects` concatenates every sentence into effects. |
| `DESCEND_COUNT` | Count permanent cards in a player's graveyard at cast time (across card types, front face, excluding tokens and non-permanent cards) | MISSING | No graveyard census by card category. |
| `DISCARD_CHOICE` | A player discards a card chosen by that player; empty hand and "target opponent" handling | MISSING | Only end-of-turn cleanup discards, auto-chosen. |
| `LOOK_TOP_N` | Look privately at the top N, partition into hand/graveyard/bottom, partial libraries, deterministic reorder | MISSING | Scry/surveil exist only as fixed-count effects; no look-and-partition primitive. |
| `GRAVEYARD_CARD_FILTER` | Query own/opponent graveyard by card type, subtype and mana value, with changeling handling | PARTIAL | `land-search` filters a library; no graveyard subtype query and no changeling handling. |
| `SUBTYPE_QUERY` | Robust type/subtype/supertype parsing across zones and faces (Goblin, Assassin, Equipment, Food, Snow, changeling) | PARTIAL | Ad-hoc `.includes(...)`/regex checks; no shared parser, no changeling. |
| `MANA_VALUE_QUERY` | Mana value of a card in any zone (front face for MDFC, sum for split) | MISSING | `cmc` exists on `Card` but no shared card-in-graveyard MV helper. |
| `EVASION_BLOCK_RESTRICTION` | Static "can't be blocked by …" restrictions evaluated at declare blockers using layer-aware power | MISSING | Blocking is resolved abstractly in `defendAgainst`; the human seat has no per-blocker legality check, and power is printed-only. |
| `FLYING_STATUS` | Current flying status of a creature (printed, granted, lost), for targeting and for "without flying" filters | PARTIAL | `cardHasKeyword(card, 'Flying')` reads the catalog string only; no granted/lost flying. |
| `BATTLEFIELD_CENSUS` | Count permanents by controller + subtype + tapped/attacking state, with changed types | PARTIAL | Mana modules do small local censuses; no general query. |
| `SURVEIL_DYNAMIC` | Surveil with X computed at resolution from a board census | PARTIAL | `parseCardEffects` recognizes `surveil <number>` only; `ParsePhaseTriggers` likewise. |
| `HYBRID_MANA_PAYMENT` | Pay a hybrid symbol with either half, with legal-choice UI and bot selection | PARTIAL | `parseManaCostDetailed` records `hybrid` pairs, but payment/choice paths do not consume them. |
| `ATTACH_AURA` | Aura casting/targeting, attachment tracking, "enchanted" predicate, enchant-legality SBA, Aura leaving/dying | MISSING | Only an equipment map (`equippedMap`); no Aura casting or attachment. |
| `GRANTED_ABILITY` | Granting a keyword or a triggered ability to another object (layer 6), with the granted trigger controlled by the recipient | MISSING | Keywords are read only from the printed card; no granted triggers. |
| `FIRST_STRIKE_STEP` | Split combat damage into first-strike and regular damage steps | MISSING | Combat is a single abstract damage pass; first strike appears only in catalog keywords. |
| `COMBAT_DAMAGE_TRIGGER` | "Whenever this creature deals combat damage to a player" event, once per damaged player per damage step | MISSING | No combat-damage events; `defendAgainst` produces final life changes only. |
| `UNTAP_STEP_MODIFIER` | Replacement/restriction on the untap step, including a per-player choice made before untapping, with no priority window | MISSING | `untapAll` clears `tapped` unconditionally; no untap-step hook. |
| `PER_PLAYER_CHOICE` | A choice made by each player for themselves at a specified step, surfaced to the human and decided by the bot | MISSING | Choices are all made by the human controller; bot choices are hard-coded policies. |
| `PLANECHASE_ENGINE` | Planar deck, face-up current plane, plane control, planar die (cost escalation), planeswalk, chaos | MISSING | No variant support; the game is a two-seat Commander-style table. |
| `CHAOS_TRIGGER` | "Whenever chaos ensues" trigger from the current plane, for the plane's controller | MISSING | No chaos event. |
| `NONTOKEN_ENTERS_TRIGGER` | "Whenever a nontoken creature you control enters" detection with simultaneous-entry handling | MISSING | `parseCardEffects` only fires named enter helpers (The Great Henge). |
| `CREATE_TOKEN` | Create creature/artifact tokens, including ability-bearing tokens (Food) whose own activated ability works | PARTIAL | Generic creature and Treasure tokens exist in the page; no Food token and no token with an activated ability. |
| `OPTIONAL_SACRIFICE_ANY_NUMBER` | "You may sacrifice any number of …" with N chosen by the controller, simultaneous sacrifice, and X = N | MISSING | Only fixed single-sacrifice costs in named modules. |
| `MASS_DAMAGE` | Deal X damage simultaneously to every permanent matching a filter (no targeting), with protection/prevention and flying checks at resolution | MISSING | Damage is single-target only and applied immediately. |
| `CARD_LEGALITY` | Reject non-game cards (Jumpstart front cards, art cards, tokens, emblems) from decks and from castable/playable surfaces | MISSING | Playability is driven by mana cost and type; a typeless 0-cost "Card" is not explicitly excluded. |

---

## 541. Matopi Golem

- **scryfall_id:** `92378d6f-89ee-49dc-8964-0e9c55daeffc`
- **Catalog:** `{5}`, MV 5, Artifact Creature — Golem, colors none, identity none, uncommon, VIS (Visions), 3/3, keyword `Regenerate`.
- **Oracle text (verbatim):**

```text
{1}: Regenerate this creature. When it regenerates this way, put a -1/-1 counter on it.
```

### Required behavior

1. **Activated ability.**
   - Cost is `{1}` generic mana, no tap. It can be activated any time its controller has
     priority, including during combat, on an opponent's turn, and multiple times in a turn.
   - Summoning sickness is irrelevant because there is no `{T}` in the cost.
   - Only the controller may activate it; the ability uses the stack and can be responded to.
   - The effect is "Regenerate this creature": create one regeneration shield for this creature
     that lasts until end of turn. Activating it with no destruction event simply wastes the
     mana and leaves an unused shield; this is legal.
   - Each activation creates a separate shield. Shields are not a single stacking counter; one
     shield is consumed per destruction event.

2. **Regeneration replacement.**
   - "Regenerate" is a replacement effect: the next time the permanent would be destroyed this
     turn, instead tap it, remove it from combat (if attacking or blocking), and remove all
     damage marked on it. It remains on the battlefield.
   - It only replaces destruction. It does **not** apply to sacrifice (including the legend rule
     and "sacrifice a creature" costs), exile, "put into the graveyard" effects, or a toughness
     of 0 or less from state-based actions. Those still remove the permanent.
   - If the creature is already tapped, the tap part does nothing; if it is not in combat, the
     remove-from-combat part does nothing.
   - Indestructible is also a destruction-replacement effect. If both apply, the player who would
     be affected chooses which replacement applies; if indestructible applies, no destruction
     occurs, the regeneration shield is not used, and no "regenerates this way" trigger occurs.
   - Regeneration does not prevent damage; it removes damage only at the moment it replaces the
     destruction.

3. **"When it regenerates this way" trigger (the source of the counter).**
   - This is a separate triggered ability that triggers when a shield created by **this**
     ability is actually used to replace a destruction. A shield from another source (for example
     another effect granting regenerate) does not satisfy "this way."
   - The trigger is put on the stack after the regeneration event. On resolution, if the Golem is
     still on the battlefield, put one −1/−1 counter on it. If it has left the battlefield before
     resolution, the trigger does nothing (it does not follow the card).
   - The counter is permanent and reduces toughness by 1. It does not remove itself at end of
     turn.
   - Because regeneration removed the marked damage, the trigger counter is the only remaining
     toughness reduction from that event.

4. **Counter interaction and self-destruction.**
   - With one −1/−1 counter the Golem is 3/2; with two it is 3/1; with three it is 3/0. At
     toughness 0 it is put into the graveyard by state-based actions, which is **not**
     destruction, so no shield can save it and no further "regenerates this way" trigger occurs.
   - A shield may still be unused at end of turn and simply expires.
   - If the Golem regenerates while at 3/0 after the trigger resolves, the SBA has priority and
     the Golem dies before any further destruction could be replaced.

5. **Choices and costs.**
   - The only choice is whether/when to activate; repeated activations are allowed and each
     costs `{1}`.
   - The ability cannot target; "this creature" is the source.
   - Mana payment uses the normal generic pool and can be paid with any colors; leftover mana is
     handled by the existing mana pool rules.

### Human and bot requirements

- Human: expose the `{1}` activation on the card at instant speed, track a visible shield count,
  apply regeneration in every destroy path (spell destroy, combat lethal damage, "destroy"
  effects), keep the permanent on the battlefield with damage cleared, then resolve the counter
  trigger. Show the shield expiring at end of turn.
- Bot: must be able to activate the ability in response to removal and in combat when the trade
  favors it, must not waste mana on shields it cannot use, and must use the same regeneration
  and counter resolver. The current bot combat model has no individual blockers, so its use is
  limited to effect-driven destruction until combat is modeled.

### Edge cases

- Two shields unused at end of turn both expire; they do not become counters.
- Destroyed by an artifact-removal spell (`Destroy target artifact`) ⇒ regeneration applies and
  the −1/−1 trigger fires.
- Sacrificed to an effect or cost ⇒ no regeneration, no counter.
- Exiled, bounced, or "put into its owner's graveyard" ⇒ no regeneration, no counter.
- Toughness reduced to 0 by the −1/−1 counter ⇒ dies to SBA, regeneration cannot save it.
- Deathtouch damage is still lethal damage that destroys; regeneration replaces it and removes
  the damage.
- Indestructible ⇒ destruction never happens, so no shield use and no counter.
- Multiple shields from multiple activations: only one is used per destruction, and only one
  counter is added per use.
- If the Golem leaves the battlefield in response to its own "regenerates this way" trigger, the
  counter is not placed.

### Parser hazard

`parseCardEffects` sees no draw/damage/destroy/token pattern and emits nothing; `cardHasKeyword`
finds the word "Regenerate" but no code creates a shield. The oracle sentence "put a -1/-1
counter on it" is not an effect this engine can represent because `counters` is a scalar and
negative counters are not distinguished from +1/+1. Do not map this card onto the generic
counter helper; it needs a typed counter.

### Primitives

- **MISSING:** `REGENERATION_SHIELD`, `ACTIVATED_ABILITY_ENGINE`, `COUNTER_TYPED` (negative),
  `DAMAGE_MARKED`, `SBA_ENGINE`, `TRIGGER_ENGINE`, `CONTINUOUS_LAYERS` (indestructible ordering).
- **PARTIAL:** `cardHasKeyword` (reads "Regenerate" only).
- **EXISTS:** mana payment; stack; battlefield/graveyard movement.

### Required tests

- Activate once, destroy via spell ⇒ remains, tapped, damage cleared, one −1/−1 counter.
- Activate twice, receive two separate destruction events ⇒ two counters, 3/1.
- Unused shield expires at end of turn and does nothing.
- Sacrifice/exile ⇒ no regeneration and no counter.
- Three regenerations ⇒ 3/0 ⇒ dies to SBA, no further regeneration.
- Indestructible target ⇒ shield unused, no counter.
- Activate during combat after declaring as attacker: destruction removes it from combat and
  untaps it; the attack is removed.
- Trigger with the Golem removed in response ⇒ no counter.

---

## 542. Wail of the Forgotten

- **scryfall_id:** `67108256-b7da-44bd-9639-4264931d348f`
- **Catalog:** `{U}{B}`, MV 2, Sorcery, colors `B,U`, identity `B,U`, rare, LCI, keyword `Descend`.
- **Oracle text (verbatim):**

```text
Descend 8 — Choose one. If there are eight or more permanent cards in your graveyard as you cast this spell, choose one or more instead.
• Return target nonland permanent to its owner's hand.
• Target opponent discards a card.
• Look at the top three cards of your library. Put one of them into your hand and the rest into your graveyard.
```

### Required behavior

1. **Casting and timing.**
   - Sorcery: only in its controller's main phase, on their turn, with an empty stack.
   - Cost `{U}{B}`, no X, no additional costs.
   - Modes and targets are chosen as part of casting.

2. **Mode count and the Descend 8 condition.**
   - "Descend 8" is an ability word; the rules text is the condition. "Choose one" is the default,
     so exactly one mode is chosen unless the condition is met.
   - The condition is checked **as the spell is cast** (during casting, after it is put on the
     stack and before it resolves), and the resulting mode count is locked in. Later changes to
     the graveyard do not change the number of modes already chosen.
   - If there are eight or more permanent cards in the caster's graveyard at that moment, the
     text becomes "choose one or more": any nonempty subset of the three modes, each at most
     once. Choosing one is still legal; choosing zero is not.
   - If the condition is not met, choosing two or three modes is illegal and must be rejected by
     the human UI and by the bot's cast planner.

3. **Permanent cards in the graveyard (Descend 8).**
   - Count cards in the caster's own graveyard whose card type can be a permanent: creature,
     artifact, enchantment, land, planeswalker, battle. Effects that count "permanent cards" use
     the card's characteristics in the graveyard.
   - Kindred and instant/sorcery cards are not permanent cards. A double-faced card that is a
     creature on the front counts as a creature card (front face is used in the graveyard). A
     modal double-faced card with a land back is a creature/other front face in the graveyard,
     not a land, unless the front is a land.
   - Tokens are never cards and are never in a graveyard. Cards exiled from a graveyard do not
     count.
   - The check is at cast time, not resolution; do not recompute it on resolution.

4. **Mode 1 — "Return target nonland permanent to its owner's hand."**
   - One target: any permanent on the battlefield controlled by any player that is not a land.
     Lands (including animated lands that are still lands) are illegal. A permanent that is both
     a land and another type is still a land and cannot be targeted.
   - "Nonland" is evaluated at targeting and again on resolution: if the target becomes a land
     (for example a land animation effect), it is illegal on resolution and that mode does
     nothing. If the target leaves the battlefield, it is illegal.
   - Return to its owner's hand, not its controller's. Tokens cease to exist instead of moving to
     a hand (a token returned to hand is removed from the game).
   - Targeting restrictions apply (hexproof, shroud, protection from blue/black as appropriate
     for the spell's colors, "can't be targeted").

5. **Mode 2 — "Target opponent discards a card."**
   - One target: an opponent (a player, not a permanent). In a two-player game there is exactly
     one legal target. In multiplayer it must be one of the opponents.
   - Player-targeting legality must honor effects that give a player hexproof or shroud.
   - On resolution the targeted player chooses and discards one card from their hand. If their
     hand is empty, they discard nothing but the mode still resolves normally.
   - Discard is not "target card"; the card is chosen as the effect resolves. Replacement effects
     for discarding apply.

6. **Mode 3 — "Look at the top three cards of your library. Put one of them into your hand and
   the rest into your graveyard."**
   - Look privately at the top three (or all remaining cards if fewer than three). This is not
     revealing to opponents.
   - Put exactly one of the looked-at cards into your hand if at least one card was looked at;
     the rest go to your graveyard. If the library is empty, nothing happens.
   - The choice of which card to hand and the graveyard ordering are made by the spell's
     controller. Cards put into the graveyard are not "discarded" and do not trigger discard
     effects.
   - The top-of-library order of the cards not looked at is unchanged; the looked cards all
     leave the top.

7. **Multi-mode resolution and fizzling.**
   - All targets for all chosen modes are chosen at cast time.
   - Modes resolve in the order printed on the card (bounce, then discard, then look), regardless
     of the order the player selected them.
   - A mode whose targets are all illegal on resolution does nothing; other modes still resolve.
     The spell is removed from the stack and does nothing at all only if **all** of its targets
     are illegal. Mode 3 has no targets, so a spell consisting only of mode 3 always resolves;
     but if modes 1/2 are chosen and their only targets become illegal while mode 3 is also
     chosen, the spell still has mode 3's (nonexistent) target set — implement precisely: with
     no legal targets remaining from modes 1/2 but mode 3 chosen, the spell still resolves and
     performs mode 3 (mode 3 does not depend on a target). Only if every chosen mode requires a
     target and all those targets are illegal does the whole spell fizzle.
   - Each chosen mode is performed at most once.

8. **Choices.**
   - Human: choose mode count (with the Descend indicator), then choose modes, then choose all
     targets in one announcement, then choose the look-at card.
   - Bot: must compute Descend 8 from its own graveyard, choose the single best mode or a
     combination, and must not select modes it cannot legally target. It must use the same
     target legality and look-at resolver.

### Human and bot requirements

- The human UI must show the live permanent-card graveyard count, allow only one mode when below
  eight, and allow a multi-select of modes when at eight or more.
- The bot must not choose an unavailable mode, must handle an opponent with an empty hand, and
  must resolve the look-at with the same private partition logic.

### Edge cases

- Exactly eight permanent cards ⇒ "one or more" is enabled; seven ⇒ only one mode.
- Condition met, choose all three: if the bounce target is removed and the opponent has no hand,
  mode 3 still resolves.
- Mode 1 targeting a token ⇒ the token is removed from the game, not put into a hand.
- Mode 1 targeting a permanent that becomes a land in response ⇒ that mode does nothing.
- Mode 2 targeting an opponent who gains hexproof before resolution ⇒ that mode does nothing.
- Library with zero cards ⇒ mode 3 does nothing; library with two ⇒ look at both, hand one,
  graveyard one.
- Playing the spell with an empty library and only mode 3 is legal.
- A spell copy copies the chosen modes and targets; if the conditional mode count was locked at
  cast, the copy uses that many modes.

### Parser hazard

`parseCardEffects` will parse each bullet as independent effects (it looks for "return target …
to its owner's hand", "discard", and "look at the top three"), producing a spell that always does
all three regardless of the condition and without target selection. `parsePhaseTriggers` is not
involved. This card needs a real modal model; do not extend the generic sentence scanner.

### Primitives

- **MISSING:** `MODAL_SPELL`, `DESCEND_COUNT`, `DISCARD_CHOICE`, `LOOK_TOP_N`,
  `GRAVEYARD_CARD_FILTER`, `TARGET_SELECTOR` (nonland permanent, opponent),
  `ZONE_MOVE` (battlefield→hand, library→graveyard/hand).
- **PARTIAL:** `SUBTYPE_QUERY` (nonland/type checks).
- **EXISTS:** mana payment; sorcery timing; stack.

### Required tests

- Seven permanent cards in graveyard ⇒ two modes rejected.
- Eight permanent cards ⇒ all three modes selectable and resolvable in printed order.
- Bounce a token ⇒ token ceases to exist.
- Bounce target removed in response ⇒ mode 1 does nothing, other modes still resolve.
- Discard mode against an empty hand ⇒ no discard, mode resolves.
- Look at three, hand one, graveyard two; verify private information and order.
- Look with a two-card library and with an empty library.
- All-target modes invalid ⇒ spell fizzles; mode 3 chosen ⇒ still resolves.

---

## 543. Boggart Birth Rite

- **scryfall_id:** `1bb4916d-ab50-45c9-bf7e-e7a7e761aef4`
- **Catalog:** `{B}`, MV 1, Kindred Sorcery — Goblin, colors `B`, identity `B`, common, LRW, no keywords.
- **Oracle text (verbatim):**

```text
Return target Goblin card from your graveyard to your hand.
```

### Required behavior

1. **Casting and timing.**
   - Sorcery: only in its controller's main phase, on their turn, with an empty stack. Cost `{B}`.
   - "Kindred Sorcery — Goblin" is a sorcery for timing; Kindred is a card type, Goblin is a
     creature subtype on a noncreature card. The card itself is a Goblin card.

2. **Target: "target Goblin card from your graveyard."**
   - Exactly one target card in the caster's own graveyard. The opponent's graveyard is never
     legal. The target must have the Goblin subtype in its type line.
   - Any card type qualifies if it has the Goblin subtype: a Goblin creature card, a Kindred
     Goblin card (including another Boggart Birth Rite), a Goblin artifact/other permanent card
     that somehow has the Goblin subtype, etc.
   - Changeling is a characteristic-defining ability that functions in all zones, so a card with
     changeling in a graveyard is every creature type, including Goblin, and is a legal target.
   - A card whose text mentions Goblins but whose type line does not have the Goblin subtype is
     not a Goblin card.
   - Target requirement: if the graveyard has no Goblin card, the spell cannot be cast.
   - Target restrictions that could apply to graveyard cards (nothing normally grants hexproof to
     graveyard cards) must still be checked generically.

3. **Resolution.**
   - On resolution the target must still be a Goblin card in the caster's graveyard. If it moved
     to another zone in response (exiled, returned, reanimated), the target is illegal and the
     spell is removed from the stack with no effect.
   - Move the card from the graveyard to its owner's hand. Since it was in the caster's
     graveyard, the owner is the caster.
   - The card is not cast or put onto the battlefield; no enters triggers. Any "leaves graveyard"
     triggers (if a card has them) occur.
   - It does not have flash or alternative timing; it cannot be cast as an instant.

4. **Choices.**
   - Human: pick one Goblin card from their own graveyard; show only legal cards.
   - Bot: search its own graveyard for Goblin cards, return the best one (for this engine: any
     legal target); must not look at or target the opponent's graveyard.

### Human and bot requirements

- The graveyard modal must filter by caster and by Goblin subtype, include changeling cards, and
  disable casting when no legal card exists.
- The bot's graveyard interaction must use the same resolver rather than moving cards manually.

### Edge cases

- Empty own graveyard or only non-Goblin cards ⇒ cannot cast.
- Goblin card in the opponent's graveyard ⇒ not targetable.
- Changeling card in the graveyard ⇒ targetable as a Goblin.
- Target exiled in response ⇒ spell fizzles.
- Returning a Kindred Goblin sorcery (another copy) is legal.
- The card does not return itself; while it is on the stack it is not in the graveyard.

### Parser hazard

`parseCardEffects` does not recognize "Return target … card from your graveyard to your hand";
its bounce regex requires "to its owner's hand" and battle-permanent wording. The spell currently
would resolve doing nothing. `getTargetingSpec` does not cover sorcery graveyard targets.

### Primitives

- **MISSING:** `GRAVEYARD_CARD_FILTER`, `TARGET_SELECTOR` (graveyard card), `ZONE_MOVE`
  (graveyard→hand).
- **PARTIAL:** `SUBTYPE_QUERY` (Goblin, changeling).
- **EXISTS:** mana payment; sorcery timing; graveyard zone in the page.

### Required tests

- Cast returning a Goblin creature card ⇒ card in hand, graveyard size drops.
- No Goblin card ⇒ card not castable; human and bot refuse.
- Opponent's Goblin card cannot be selected.
- Changeling card qualifies.
- Target exiled in response ⇒ no card returned, spell fizzles.
- Returning another Boggart Birth Rite works.
- Non-Goblin Goblin-mentioning card is not legal.

---

## 544. Meren of Clan Nel Toth

- **scryfall_id:** `508b1442-bf2c-4ad6-9bcf-bd894e081ab6`
- **Catalog:** `{2}{B}{G}`, MV 4, Legendary Creature — Human Shaman, colors `B,G`, identity `B,G`, mythic, TDC, 3/4.
- **Oracle text (verbatim):**

```text
Whenever another creature you control dies, you get an experience counter.
At the beginning of your end step, choose target creature card in your graveyard. If that card's mana value is less than or equal to the number of experience counters you have, return it to the battlefield. Otherwise, put it into your hand.
```

### Required behavior

1. **Static/characteristics.**
   - 3/4 Human Shaman, legendary. The legend rule applies. Commander-legal.
   - No keywords or other static abilities.

2. **Dies trigger — "Whenever another creature you control dies, you get an experience
   counter."**
   - "Dies" means "is put into a graveyard from the battlefield." It does not trigger for
     sacrifice to the command zone, exile, bounce, being put into a library, or a token being
     removed from the game from anywhere other than the battlefield.
   - "Another" excludes Meren herself; her own death does not add a counter.
   - "You control" is the controller at the moment the creature dies. If the creature's control
     changed before it died, the then-controller gets the trigger, not the previous controller.
   - Each creature that dies generates its own trigger, including multiple creatures dying
     simultaneously (one trigger per creature). Tokens do die and do trigger even though they
     cease to exist after reaching the graveyard.
   - The trigger is put on the stack and resolves independently of Meren: if Meren leaves the
     battlefield before the trigger resolves, the controller still gets the experience counter
     (the counter is on the player, not the permanent). If Meren has left before the creature
     dies, no trigger.
   - On resolution the controller of the trigger gets one experience counter. Multiple triggers
     resolve separately and each adds one.
   - Experience counters are player counters: they persist for the rest of the game, are not
     removed when Meren leaves or changes zones, and can be proliferated. A second Meren (after
     the first leaves) uses the same accumulated counters.

3. **End-step trigger — "At the beginning of your end step, choose target creature card in your
   graveyard."**
   - Triggers at the beginning of the controller's end step (not each end step). It is a
     targeted triggered ability: the target is chosen when the ability is put on the stack.
   - If there is no creature card in the controller's graveyard at that moment, the ability has
     no legal target and is simply not put on the stack (it is not "may"; you cannot decline if
     a legal target exists, and you cannot choose a noncreature card or an opponent's graveyard
     card).
   - The target is a creature card in **your** graveyard (the controller of the ability, i.e.,
     Meren's controller at the time the trigger triggers). It can be any creature card,
     regardless of mana value; the value is compared only on resolution.
   - If Meren leaves the battlefield after the ability is on the stack, the ability still
     resolves. If Meren leaves before the end step begins, no trigger.
   - If the target leaves the graveyard before resolution, the target is illegal and the ability
     is removed from the stack with no effect.

4. **End-step resolution.**
   - Compare the target card's mana value with the number of experience counters the ability's
     controller has, both evaluated on resolution. Experience can change between trigger and
     resolution (another creature dying in response), so use the current count.
   - If MV ≤ experience count: return the card to the battlefield under its owner's control. It
     is a creature card, so it enters as a creature, untapped, with no counters, not attacking,
     and its enters-the-battlefield abilities trigger. Summoning sickness applies.
   - If MV > experience count: put the card into its owner's hand.
   - Either way the card leaves the graveyard. If it is a token card (impossible in a graveyard)
     it would cease to exist; not applicable.
   - Mana value uses the card's front face (and the combined value for split cards); effects
     that change MV are not relevant here.

5. **Choices.**
   - Human: choose one creature card from their own graveyard; the UI must show its MV and the
     current experience count and preview which branch will happen, but the branch is decided
     only on resolution.
   - Bot: must track its own experience counters and choose the best creature card, preferring a
     card that will actually be returned; must not skip the trigger when a legal target exists.

### Human and bot requirements

- Per-player experience counters must be visible in the UI and used by the bot's evaluation.
- Dies detection must be shared by both seats: any code path that moves a creature from the
  battlefield to a graveyard must raise one dies event per creature, with the dying permanent's
  controller, and must exclude Meren for this trigger.
- The end-step trigger must be registered per Meren, not as a generic "end step: draw/scry"
  display.

### Edge cases

- Meren dies to a board wipe: "another" means her own death does not add a counter; other
  creatures dying simultaneously each add one.
- A creature you control dies while Meren is not on the battlefield ⇒ no counter.
- Meren is destroyed after the dies trigger is on the stack ⇒ the counter is still gained.
- Two creatures die simultaneously ⇒ two separate triggers/counters; APNAP/controller ordering
  among the triggers does not affect the count.
- End step with no creature card in the graveyard ⇒ no trigger, no target, no effect.
- Target has MV equal to experience count ⇒ returned (≤ includes equality).
- Target removed from graveyard in response ⇒ ability fizzles.
- Experience count increases in response to the end-step trigger ⇒ the new count is used.
- A returned creature's enters ability triggers; it is not attacking and is untapped.
- Meren changes controller before the end step ⇒ the new controller gets the trigger and uses
  that player's experience counters.

### Parser hazard

`parsePhaseTriggers` recognizes "at the beginning of your end step" but only maps enumerable
kinds (proliferate/draw/gain/lose/scry). It will produce no trigger for Meren and would ignore
the target and the conditional branch. `parseCardEffects` treats "return it to the battlefield"
as generic bounce-ish text at best. Dies detection does not exist. The experience counter has no
storage.

### Primitives

- **MISSING:** `DEATH_TRIGGER`, `COUNTER_PLAYER` (experience), `END_STEP_TRIGGER` (targeted,
  source-dependent), `MANA_VALUE_QUERY`, `TARGET_SELECTOR` (own graveyard creature card),
  `TRIGGER_ENGINE`, `ZONE_MOVE` (graveyard→battlefield / →hand), `SBA_ENGINE` (legend rule).
- **PARTIAL:** `parsePhaseTriggers` (display only), `GRAVEYARD_CARD_FILTER`,
  `BATTLEFIELD_CENSUS`.
- **EXISTS:** commander/legendary handling, mana.

### Required tests

- One other creature dies ⇒ one experience counter; Meren dying alone ⇒ none.
- Two creatures die simultaneously ⇒ two counters.
- Counter persists after Meren is destroyed and replayed.
- End step with an empty graveyard ⇒ no ability and no target prompt.
- MV ≤ experience ⇒ returned untapped, not attacking; its ETB triggers.
- MV > experience ⇒ card to hand.
- Experience increased in response ⇒ branch flips to battlefield.
- Target exiled in response ⇒ fizzle.
- Bot does not skip the trigger and tracks its own counters.

---

## 545. Coalition Corps

- **scryfall_id:** `2e8d744a-6763-4380-afab-b251d7c797e4`
- **Catalog:** mana cost empty, MV 0, type line `Card`, colors none, identity none, common, FDMU (`Dominaria United Jumpstart Front Cards`), no keywords, oracle `(Theme color: {W})`.
- **Oracle text (verbatim):**

```text
(Theme color: {W})
```

### Required behavior

1. **Identify the printing.**
   - This is not a playable Magic card. It is a Jumpstart "front card": a display/marketing card
     used on the front of a Jumpstart booster pack to indicate the pack's theme color. Its type
     line is the literal string `Card`, it has no mana cost and no Magic card types, and its
     only text is a parenthetical theme note.
   - It has no name-line card type, no spell type, no permanent type, no abilities, no
     characteristic-defining abilities in a rules sense, and cannot be included in a deck for
     any format.

2. **Required implementation (100% support = correct exclusion).**
   - Deck construction and import must reject cards from this set / with type line `Card` that
     are not real game cards. The catalog query must surface it but the deck editor must not add
     it, and validation must fail if it is present in a saved deck.
   - The castable/playable surface must never offer it. Because its mana cost is empty and its
     CMC is 0, a naive cost-only check would treat it as a free spell; the playability gate must
     require a real card type and a real spell/permanent type line.
   - If a game state somehow contains it (imported or restored state), it must not be treated as
     a permanent, a spell, or a card with MV for other effects; the safe behavior is to exclude
     it from zones or flag the state as invalid.
   - No triggers, statics, activations, choices or costs are to be implemented. There is no
     rules behavior beyond "not a game object."

3. **Human and bot.**
   - Human: the deck builder must filter it out (or mark it "not a playable card") and no
     play/activate action should appear.
   - Bot: deck legality and cast planning must ignore it; it must never be considered a legal
     target, a permanent, or a card with a mana value for Meren-style checks.

4. **Coverage-ledger note.**
   - This row cannot be "verified" by gameplay behavior tests like a normal card. Verification
     should consist of a legality/exclusion test (it is rejected from decks and from play) plus a
     confirmation that the catalog row is the Jumpstart front card. Do not attempt to model it as
     a 0-cost spell.

### Edge cases

- A saved deck or imported state containing it must fail validation rather than start a game with
  a typeless permanent.
- Effects that count "cards with mana value 0" must not count it if it is somehow in a graveyard
  or library (it should never be there).
- Name collisions with real cards must not make it playable; legality is by card identity/type,
  not by name.
- Any future reprint with the same name but a real type line must be treated separately.

### Parser hazard

`parseCardEffects` returns nothing (correct), `isPermanentCard` returns false because `Card` is
not a permanent type, but `canPlayCardNow`/`canPayMana` could still accept a 0-cost typeless
"spell" if no type check exists. There is no `CARD_LEGALITY` gate today.

### Primitives

- **MISSING:** `CARD_LEGALITY` (exclude non-game/front cards), deck-import validation hook.
- **PARTIAL:** `isPermanentCard` (type-based; returns false but is not wired to castability).
- **EXISTS:** catalog row and set metadata.

### Required tests

- Deck editor/add rejects the card and validation fails for a deck containing it.
- Playability gate never offers it as a cast.
- A restored state containing it is rejected or it is prevented from becoming a permanent.
- Mana-value/typecount effects ignore it.

---

## 546. Storage Matrix

- **scryfall_id:** `2aa41221-ee75-4713-99bd-683013ba64de`
- **Catalog:** `{3}`, MV 3, Artifact, colors none, identity none, rare, 9ED.
- **Oracle text (verbatim):**

```text
As long as this artifact is untapped, each player chooses artifact, creature, or land during their untap step. That player can untap only permanents of the chosen type this step.
```

### Required behavior

1. **Static ability with a source-state condition.**
   - The ability is static and doesn't use the stack. It functions only while Storage Matrix is
     untapped. There is no trigger and no activation.
   - The condition is checked at the moment the untap-step restriction would apply, i.e. at the
     start of each player's untap step. There is normally no priority during the untap step, so a
     player cannot tap Storage Matrix "in response" to the choice; they must have tapped it
     earlier (for example in the previous end step or their own main) to disable it.

2. **Untap-step choice.**
   - During each player's untap step, if Storage Matrix is untapped, that player (not only its
     controller) must choose exactly one of the three card types: artifact, creature, or land.
     The choice is mandatory. The player may choose a type they control no permanents of, in
     which case they untap nothing.
   - The choice is made before any of that player's permanents untap.
   - Then that player untaps only permanents they control that have the chosen type. A permanent
     with multiple types untaps if any of its current types matches the chosen type (for example
     an artifact creature untaps if artifact or creature was chosen; a land creature untaps if
     land or creature was chosen).
   - Permanents that have none of the chosen type stay tapped (enchantments, planeswalkers,
     battles, kindred permanents, etc.), unless another effect untaps them separately.
   - This applies to every player's untap step in turn order, each player choosing separately
     for their own untap step.

3. **Interaction with other untap effects.**
   - "This permanent doesn't untap during your untap step" effects still apply; the choice does
     not force an untap.
   - Other effects that untap a permanent outside the untap step (for example "untap target
     permanent") are unaffected by Storage Matrix.
   - Phased-out permanents are treated as nonexistent and do not untap.
   - Permanents that enter after the untap step are unaffected until the next untap step.

4. **Multiple copies.**
   - Storage Matrix is not legendary. If two or more are on the battlefield untapped, each
     imposes its own "choose a type" restriction. Each player makes one choice per copy, and a
     permanent untaps only if it matches every chosen type (the intersection). This requires a
     replacement-effect model with multiple applicable restrictions; test it explicitly.
   - If one copy is tapped and another untapped, only the untapped one applies.

5. **No priority / timing.**
   - The untap step is a special turn-based action with no priority. The choice must be presented
     to the human at the start of that step, and the bot must make it automatically. It cannot be
     responded to and cannot be delayed.

6. **Choices.**
   - Human: a per-untap-step modal choice of exactly one of artifact/creature/land, with a
     preview of which permanents would untap. It cannot be skipped while the Matrix is untapped.
   - Bot: must choose the type that maximizes its untapped resources/value for the coming turn
     (normally lands for mana, or creatures for combat), using the same untap resolver; it must
     also handle the case where it controls none of a type.

### Human and bot requirements

- The untap step must be a real step with a hook; today `untapAll` clears every `tapped` flag.
  Both seats must route untapping through the same `UNTAP_STEP_MODIFIER` resolver so the choice
  and the type filter apply to both players.
- The bot must make the choice for its own untap step and the human for theirs; in a game where
  the human plays one seat, the opponent's bot untap step still needs the same logic.

### Edge cases

- Storage Matrix tapped at the start of the untap step ⇒ no choice, all permanents untap.
- Storage Matrix untapped ⇒ choice mandatory; choosing a type with no permanents untaps nothing.
- Choosing artifact when the only artifact is a tapped Storage Matrix itself ⇒ it untaps (it is an
  artifact); note it was untapped for the ability to apply, so this is mostly relevant to other
  tapped artifacts.
- Artifact creature / land creature untaps if either matching type was chosen.
- Enchantment creature untaps only if creature chosen.
- Two Storage Matrixes ⇒ intersection of chosen types; verify with a ruling test.
- A permanent that "doesn't untap" stays tapped even if its type is chosen.
- Storage Matrix enters after the untap step ⇒ no effect until the next untap step.
- Storage Matrix leaves before the untap step ⇒ no effect.

### Parser hazard

`parseCardEffects` and `parsePhaseTriggers` return nothing. `entersTappedInfo` is unrelated. The
untap step currently has no conditional logic, so the card is inert. Do not model this as a
trigger; it is a static replacement/restriction on the untap step.

### Primitives

- **MISSING:** `UNTAP_STEP_MODIFIER`, `PER_PLAYER_CHOICE`, `TYPES_COUNT` (type-match query),
  `CONTINUOUS_LAYERS`/replacement-effect ordering for multiple copies, untap-step hook.
- **PARTIAL:** `TYPES_COUNT`/`SUBTYPE_QUERY` (ad-hoc type checks), `BATTLEFIELD_CENSUS`.
- **EXISTS:** `tapped` flag and `untapAll` (to be replaced/routed).

### Required tests

- Matrix untapped at human untap start ⇒ forced choice; only chosen type untaps.
- Matrix tapped ⇒ all untap, no prompt.
- Choose a type with no permanents ⇒ nothing untaps.
- Multi-type permanent untaps when either type is chosen.
- Enchantment/planeswalker stays tapped unless it also has the chosen type.
- Two copies ⇒ intersection behavior.
- No priority window between choice and untap.
- Bot chooses a sensible type and never skips the mandatory choice.

---

## 547. Pizza Parlor

- **scryfall_id:** `1f670108-d77d-4a27-8608-bbe0581c4c0f`
- **Catalog:** mana cost empty, MV 0, type line `Plane — New York`, colors none, identity none, common, OUNK (`Black Lotus Unknown Planechase`), keyword `Food`.
- **Oracle text (verbatim):**

```text
Whenever a nontoken creature you control enters, create a Food token.
Whenever chaos ensues, you may sacrifice any number of artifacts. Creatures you control get +X/+X and gain haste until end of turn, where X is the number of artifacts sacrificed this way.
```

### Required behavior

1. **Card class and variant.**
   - This is a **plane** card, not a spell or permanent. It lives in the planar deck and is face
     up in the command zone as the current plane in a Planechase game. It has no mana cost and
     cannot be cast, included in a constructed deck, or targeted as a permanent.
   - In a non-Planechase game the card is unusable; the engine must either refuse to start
     Planechase-only cards in a normal game or implement Planechase. "100% support" means
     supporting the Planechase variant for this row, or explicitly excluding it from normal play.
   - Plane control: the plane's "you" is the controller of the plane, not necessarily the player
     who is currently rolling. The implementation must model plane control per the Planechase
     rules and resolve "you" to that seat; verify the exact controller rule against the variant
     rules before implementing.

2. **Trigger 1 — "Whenever a nontoken creature you control enters, create a Food token."**
   - Triggers when a creature controlled by the plane's controller enters the battlefield and is
     not a token. "Enters" means enters the battlefield from any zone (cast, reanimate, flicker,
     blink return, put onto the battlefield). Nontoken is checked at the moment it enters; a
     creature that enters as a copy of a token is still a nontoken if the permanent is not a
     token.
   - One trigger per creature entering. If several enter simultaneously, one trigger each; all
     must resolve even if the plane stops being the current plane in between (already-triggered
     abilities resolve independently).
   - On resolution create one Food token controlled by the plane's controller.
   - Food token: a colorless artifact token named Food with the ability "{2}, {T}, Sacrifice this
     token: You gain 3 life." The token's own activated ability must work in both seats (mana
     payment, tap, sacrifice as a cost, life gain).
   - The trigger is not optional.

3. **Trigger 2 — "Whenever chaos ensues, …"**
   - Chaos ensues when the planar die is rolled and the chaos symbol is the result, while this
     plane is face up. It is an event, not a choice of the player. The trigger fires for the
     plane's controller.
   - The planar die is a special action available to the active player only, at sorcery timing
     (any time they could cast a sorcery, on their own turn, with an empty stack), with an
     escalating cost: the first roll in a turn costs `{0}`, each subsequent roll in the same turn
     costs `{1}` more than the previous. Die faces: blank, chaos, planeswalk. A planeswalk result
     moves to a new plane; a blank does nothing; chaos causes chaos to ensue.
   - The engine must implement the planar die, the escalating cost, and the chaos event for the
     current plane. Without it this trigger can never fire.

4. **Chaos resolution — optional sacrifice.**
   - "You may sacrifice any number of artifacts": the plane's controller chooses any number,
     including zero. Sacrificing is done simultaneously. The player can sacrifice artifacts they
     control, including the Food tokens just created and any artifact creatures. Artifacts with
     indestructible can still be sacrificed.
   - X is the number of artifacts actually sacrificed this way, counted after they are
     sacrificed. If zero are sacrificed, X = 0.
   - The effect does not target; it does not use the stack beyond the trigger itself.
   - The player cannot sacrifice artifacts they do not control. A sacrifice cost is not
     destruction and cannot be regenerated.

5. **Chaos resolution — pump and haste.**
   - "Creatures you control get +X/+X and gain haste until end of turn": a continuous effect on
     the creatures the plane's controller controls at the time the ability resolves. Creatures
     that enter later that turn are not affected (one-shot effect over a fixed set).
   - +X/+X is layer 7c; haste is layer 6. Both last until end of turn and expire in cleanup.
   - X is locked at resolution from the number sacrificed; it does not change if artifacts are
     later added or removed.
   - If X = 0, creatures still gain haste (a +0/+0 and haste effect).
   - Multiple chaos triggers create separate effects; each has its own X and fixed set.
   - The effect applies to the controller's creatures regardless of whether they were already on
     the battlefield; it does not grant haste to creatures that enter after resolution.

6. **Choices.**
   - Human: for the chaos trigger, choose any number of their artifacts to sacrifice (a
     multi-select with a live X preview), then see which creatures are affected. Food tokens
     appear as available sacrifices.
   - Bot: must value sacrificing artifacts against the pump, choose an optimal N (or 0), and use
     the same sacrifice and pump resolver. It must not sacrifice permanents it needs.

### Human and bot requirements

- This card requires a whole variant subsystem (planar deck/die/control) plus the Food token's
  activated ability. Both seats need the chaos trigger and the optional-sacrifice choice.
- The human untap/main UI must expose planar die rolls with the escalating cost; the bot must be
  able to roll (or the variant must be human-only, in which case the bot's plane controller
  still needs its chaos trigger handled).

### Edge cases

- A nontoken creature entering while the plane is not face up does not trigger.
- Multiple creatures entering at once create multiple Food tokens; each trigger resolves
  separately.
- A token creature entering does not trigger.
- Chaos trigger with zero artifacts sacrificed ⇒ +0/+0 and haste to current creatures.
- Sacrificing an artifact creature that is also a creature ⇒ it is gone before the pump; it does
  not receive the bonus.
- Artifacts sacrificed include Food tokens; the Food token can also be sacrificed to its own
  ability instead, but not both.
- Creatures that enter after the pump do not get +X/+X or haste.
- Sacred artifacts with "can't be sacrificed" (if any) cannot be chosen.
- Planeswalking away in response to the chaos trigger: the trigger still resolves because it is
  already on the stack (it uses last-known information; "you" is the controller at trigger time).
- Two chaos triggers in one turn (multiple rolls) produce separate pumps with separate X.

### Parser hazard

`parseCardEffects` will parse "create a Food token" into a generic token (and may mis-name it),
and the chaos sentence into nothing or generic effects. `parsePhaseTriggers` ignores both. There
is no plane zone, no planar die, no chaos event, and no ability-bearing token. Do not approximate
this card with the generic token helper.

### Primitives

- **MISSING:** `PLANECHASE_ENGINE`, `CHAOS_TRIGGER`, `NONTOKEN_ENTERS_TRIGGER`,
  `OPTIONAL_SACRIFICE_ANY_NUMBER`, `VARIABLE_X` (for X = sacrificed count),
  `CONTINUOUS_LAYERS` (7c pump, 6 haste, fixed set, until-EOT), `PER_PLAYER_CHOICE`,
  ability-bearing token support, plane-control model.
- **PARTIAL:** `CREATE_TOKEN` (creature/Treasure only), `TRIGGER_ENGINE`, `BATTLEFIELD_CENSUS`.
- **EXISTS:** life gain (for Food's ability), artifact/token rendering, mana payment.

### Required tests

- Nontoken creature enters ⇒ one Food token with the correct ability; token creature ⇒ none.
- Food's own ability: pay {2}, tap, sacrifice ⇒ gain 3 life.
- Multiple simultaneous entries ⇒ multiple Food tokens.
- Chaos roll on this plane ⇒ chaos trigger; blank/planeswalk ⇒ no trigger.
- Sacrifice N artifacts ⇒ creatures you control get +N/+N and haste until end of turn.
- Sacrifice zero ⇒ +0/+0 and haste.
- Creatures entering after the pump are unaffected; end-of-turn cleanup removes the bonus.
- Planar die escalating cost and active-player-only restriction.
- Non-Planechase game rejects the card.

---

## 548. Lydia Frye

- **scryfall_id:** `9dd6c700-f961-484a-8fe2-57107f5b7717`
- **Catalog:** `{2}{U/B}` (hybrid), MV 3, Legendary Creature — Human Assassin, colors `B,U`, identity `B,U`, uncommon, ACR, 3/2, keyword `Surveil`.
- **Oracle text (verbatim):**

```text
Lydia Frye can't be blocked by creatures with power 3 or greater.
At the beginning of your end step, surveil X, where X is the number of tapped Assassins you control. (Look at the top X cards of your library, then put any number of them into your graveyard and the rest on top of your library in any order.)
```

### Required behavior

1. **Cost and characteristics.**
   - `{2}{U/B}`: the hybrid symbol can be paid with either `{U}` or `{B}`; the rest is generic
     `{2}`. Implement a real hybrid payment choice for the human and a legal choice for the bot;
     do not silently pick one half.
   - Legendary 3/2 Human Assassin with no other printed keywords.

2. **Static evasion — "can't be blocked by creatures with power 3 or greater."**
   - This is a blocking restriction checked when blockers are declared. A creature whose current
     power is 3 or greater cannot be declared as a blocker for Lydia. Power includes counters,
     continuous effects, Equipment/Aura bonuses and layer-7 modifications.
   - The check is only at declare blockers. If a legal blocker later grows to power 3+ after
     being declared, the block stands. If a creature's power is lowered below 3 before declare
     blockers, it can block.
   - Creatures with power 2 or less can block normally; multiple such blockers may block.
   - The restriction does not affect Lydia's ability to attack; it affects only assignment of
     blockers to her.
   - If Lydia is also granted another evasion ability, each applies independently.
   - Human: the declare-blockers UI must refuse to assign a power-3+ blocker to Lydia and show
     why. Bot: its abstract blocking must respect this restriction when it decides blockers
     against Lydia.

3. **End-step trigger — "surveil X, where X is the number of tapped Assassins you control."**
   - Triggers at the beginning of the controller's end step.
   - X is determined on resolution from the current board: count permanents controlled by the
     ability's controller that have the Assassin subtype and are tapped. Include Lydia herself if
     she is tapped. Include any creature with the Assassin subtype (printed, granted, changeling),
     and any noncreature permanent with Assassin if one exists. Tokens count. Tapped is the
     current state at resolution.
   - X can be 0; then the trigger resolves and surveils 0 (no cards looked at). It still triggers.
   - If Lydia leaves the battlefield before the end step, no trigger; if she leaves after the
     trigger is on the stack, it still resolves (X still computed from the board on resolution,
     not from Lydia's presence).
   - Surveil X: look at the top X cards of your library (all remaining if fewer), put any number
     of them into your graveyard, and put the rest on top of your library in any order chosen by
     the player. This is a private look; opponents do not see the cards. The "rest" includes the
     possibility of zero cards. The order of the returned cards is chosen, so it is not random.
   - If the library is empty, surveil X does nothing.

4. **Choices.**
   - Human: choose which half of the hybrid to pay; perform the surveil partition (which cards
     to graveyard and the order of the rest).
   - Bot: pay a legal hybrid half, count its own tapped Assassins, and choose a sensible surveil
     partition (keep useful cards, bin the rest); must not count untapped Assassins or the
     opponent's.

### Human and bot requirements

- Hybrid payment must be a real choice in the human mana UI and a legal (color-availability
  driven) choice in the bot, not a fixed half.
- Blocking restrictions need a shared legality function used by the human declare-blockers flow
  and the bot's `defendAgainst`.
- The end-step trigger must be registered per Lydia and compute X from the board; the existing
  `parsePhaseTriggers` cannot express a dynamic X.

### Edge cases

- A 3-power blocker cannot be assigned to Lydia; a 2-power can.
- A blocker pumped to 3+ before declare cannot block; pumped after declare still blocks.
- Lydia attacking alone with a 3-power opposing creature: no legal block.
- X counts only tapped Assassins, including tapped Lydia; untapped Lydia does not count.
- X = 0 ⇒ surveil 0, no card movement.
- Library with fewer than X ⇒ look at all; put any number into graveyard and the rest back in a
  chosen order.
- Lydia destroyed in response to the trigger ⇒ trigger still resolves and counts the board as it
  is then (Lydia no longer counted if she left).
- Multiple end-step triggers from other sources order by controller choice.
- Hybrid paid with either color; if only one color is available, only that half is offered.

### Parser hazard

`parsePhaseTriggers` matches "at the beginning of your end step" but its `scry` branch does not
match "surveil X"; even if extended, it cannot compute a dynamic count and would emit a static
number. `parseCardEffects`'s surveil regex requires a numeric/word quantity, so it emits nothing.
`canCreatureAttack` has no blocking side, and power for blocking is printed-only. No evasion
restriction exists.

### Primitives

- **MISSING:** `EVASION_BLOCK_RESTRICTION`, `BATTLEFIELD_CENSUS` (tapped Assassins by controller),
  `SURVEIL_DYNAMIC`, `END_STEP_TRIGGER` (dynamic X), `CONTINUOUS_LAYERS` (power for blocking),
  `HYBRID_MANA_PAYMENT` (payment path).
- **PARTIAL:** `HYBRID_MANA_PAYMENT` (parse only), `FLYING_STATUS`/keyword reading,
  `BATTLEFIELD_CENSUS`, `parsePhaseTriggers` (display).
- **EXISTS:** `botPower`/`botToughness`, mana pool, legendary handling.

### Required tests

- Blocking a power-3 creature is illegal; power-2 is legal; power changes before/after declare.
- X counts only tapped Assassins, including tapped Lydia; untapped Lydia excluded; tokens count.
- X = 0 surveil does nothing.
- Surveil partition and reorder (private, deterministic).
- Hybrid paid with {U} and with {B}; illegal when neither is available.
- Trigger fires at end step only on the controller's turn.
- Bot pays a legal half and chooses a legal surveil partition.

---

## 549. Commanding Presence

- **scryfall_id:** `24e2f681-918e-4f1f-afb1-0f9587c0d7bf`
- **Catalog:** `{3}{W}`, MV 4, Enchantment — Aura, colors `W`, identity `W`, uncommon, THB, keyword `Enchant`.
- **Oracle text (verbatim):**

```text
Enchant creature
Enchanted creature gets +2/+2 and has first strike and "Whenever this creature deals combat damage to a player, create a 1/1 white Human Soldier creature token."
```

### Required behavior

1. **Aura casting and targeting.**
   - "Enchant creature" defines the target: a creature on the battlefield. It can only be cast
     when a legal creature exists and is chosen as part of casting. It cannot enchant a
     noncreature permanent.
   - Target legality must honor hexproof, shroud, protection from white, and "can't be
     targeted" on the creature. If the creature becomes an illegal target before resolution, the
     Aura spell is removed from the stack and put into its owner's graveyard (it does not enter
     the battlefield).
   - If the Aura is put onto the battlefield without being cast (reanimation, "return an Aura
     from your graveyard"), its controller must choose a legal creature to attach it to; if none,
     it is put into its owner's graveyard. This is a general Aura rule and should be shared.

2. **Attachment tracking.**
   - On the battlefield the Aura is attached to the chosen creature. Track attachment by object
     identity for any controller.
   - State-based action: if the enchanted permanent leaves the battlefield, stops being a
     creature, or gains protection from white, the Aura is put into its owner's graveyard. If the
     Aura leaves, the bonus ends immediately. If the creature changes controller, the Aura stays
     attached and the new controller's creature gets the bonus.
   - The Aura itself can be destroyed/exiled like any enchantment; its controller and owner are
     tracked separately.

3. **Continuous effects (layers 6 and 7c).**
   - The enchanted creature gets +2/+2 (layer 7c).
   - It has first strike (layer 6). If it already has first strike, no additional effect. If it
     later loses all abilities, the granted abilities are removed too.
   - It gains the quoted triggered ability (layer 6, granted ability). The ability is controlled
     by the controller of the enchanted creature (the recipient), not the Aura's controller. If
     the Aura's controller differs, only the P/T/keyword/trait are granted, while the trigger is
     the creature controller's.
   - Multiple Auras stack; each grants its own bonus and its own separate trigger instance.
   - The bonus is a fixed +2/+2 and does not depend on anything else.

4. **Granted trigger — "Whenever this creature deals combat damage to a player, create a 1/1
   white Human Soldier creature token."**
   - Triggers when the enchanted creature deals combat damage to a player (each player it
     damages once per combat damage step). Combat damage to a planeswalker or battle does not
     trigger; noncombat damage does not trigger.
   - With first strike, the damage happens in the first-strike combat damage step; the trigger is
     put on the stack after that step and resolves, creating a token. The token is created after
     damage and cannot attack in that combat.
   - If the creature also has double strike (from another effect), it deals combat damage in both
     steps and the trigger fires twice (once per step).
   - If the creature has trample and deals excess damage to the player, the combat damage to the
     player triggers.
   - The trigger is independent of the source once triggered: if the creature or the Aura leaves
     the battlefield after the damage but before the trigger resolves, the token is still created
     (the effect does not depend on the creature).
   - Token: 1/1 white Human Soldier creature token with no abilities, controlled by the
     creature's controller.

5. **Choices.**
   - Human: choose the enchanted creature at cast; see the +2/+2, first strike and the granted
     trigger; the token creation is automatic at combat damage.
   - Bot: cast only on a legal creature it controls (or another legal one if intended), and use
     the shared combat-damage trigger to create the token. The bridging code must not create the
     token for noncombat damage.

### Human and bot requirements

- A real Aura attachment model (separate from the equipment map) is needed for both seats,
  including the SBA that bins an Aura when its enchant target becomes illegal.
- Layer-aware P/T and keyword granting, plus a granted-trigger registry keyed to the creature.
- A combat damage model with a first-strike step and per-player combat-damage events, shared by
  human and bot.

### Edge cases

- Cast targeting a noncreature ⇒ illegal.
- Target gains protection from white before resolution ⇒ Aura spell goes to graveyard.
- Enchanted creature stops being a creature or leaves ⇒ Aura to graveyard by SBA.
- Enchanted creature gains protection from white after attachment ⇒ Aura to graveyard by SBA.
- Aura's controller differs from the creature's controller ⇒ bonus still applies, trigger
  controlled by the creature's controller.
- Two Commanding Presences on one creature ⇒ +4/+4, first strike, two separate triggers ⇒ two
  tokens per combat damage event.
- First strike damage triggers before regular damage; token can't attack this combat.
- Double strike ⇒ two triggers/tokens.
- Combat damage to a planeswalker/player split by trample: only the player portion triggers.
- Creature dies after damage ⇒ trigger still resolves and creates the token.
- Token creation when the creature's controller has left the game: no token.

### Parser hazard

`parseCardEffects` sees "create a 1/1 white Human Soldier creature token" and would grant a
token-creating effect to the Aura itself, firing on cast/resolution instead of on combat damage,
and with no first-strike or +2/+2 handling. `cardHasKeyword` finds "Enchant" but there is no
Aura attachment. Do not route this card through the generic token parser.

### Primitives

- **MISSING:** `ATTACH_AURA`, `CONTINUOUS_LAYERS` (7c +2/+2, 6 first strike, 6 granted ability),
  `GRANTED_ABILITY` (granted trigger), `COMBAT_DAMAGE_TRIGGER`, `FIRST_STRIKE_STEP`,
  `CREATE_TOKEN` (ability-less 1/1), `SBA_ENGINE` (Aura legality).
- **PARTIAL:** `CREATE_TOKEN` (generic creatures), `TARGET_SELECTOR` (creature target for a
  permanent spell), `cardHasKeyword`.
- **EXISTS:** mana, battlefield/graveyard zones, equipment attachment patterns reusable as a
  model.

### Required tests

- Cast on a creature ⇒ +2/+2 and first strike; verify layer 7c/6.
- Cast with no creature ⇒ illegal; noncreature target ⇒ illegal.
- Target removed/protected before resolution ⇒ Aura to graveyard.
- Enchanted creature leaves ⇒ Aura to graveyard; Aura leaves ⇒ bonus ends.
- First-strike combat damage to a player ⇒ token created after damage; token cannot attack.
- Combat damage to a planeswalker ⇒ no token; noncombat damage ⇒ no token.
- Double strike ⇒ two tokens; two Auras ⇒ two triggers each.
- Creature dies after damage ⇒ trigger still creates the token.
- Aura controller differs from creature controller ⇒ trigger controlled by creature controller.

---

## 550. Jiwari, the Earth Aflame

- **scryfall_id:** `6b46105b-32c2-48fc-b71d-c3e8fcb8a8ea`
- **Catalog:** `{3}{R}{R}`, MV 5, Legendary Creature — Spirit, colors `R`, identity `R`, rare, SOK, 3/3, keyword `Channel`.
- **Oracle text (verbatim):**

```text
{X}{R}, {T}: Jiwari deals X damage to target creature without flying.
Channel — {X}{R}{R}{R}, Discard this card: It deals X damage to each creature without flying.
```

### Required behavior

1. **Characteristics.**
   - Legendary 3/3 red Spirit with no other printed keywords. Summoning sickness applies to the
     `{T}` ability unless it has haste from another source.

2. **Activated ability — "{X}{R}, {T}: Jiwari deals X damage to target creature without flying."**
   - Cost: choose X ≥ 0, pay `{X}` generic plus `{R}`, and tap Jiwari. The same X is used for
     the damage. X = 0 is legal and still requires the target and the `{T}`.
   - Timing: an activated ability, usable any time its controller has priority (instant speed),
     subject to the `{T}` cost (must be untapped, not summoning-sick). It uses the stack and can
     be responded to.
   - Target: exactly one creature on the battlefield controlled by any player that currently does
     not have flying. Creatures with flying are illegal. If the target gains flying before
     resolution, it is illegal on resolution and the ability is removed from the stack with no
     effect. If it loses flying before resolution it remains legal.
   - "Without flying" checks current flying (printed, granted, or lost via layer 6), not the
     printed keyword alone.
   - On resolution deal X damage to that creature: mark damage, apply prevention/replacement,
     then state-based actions (lethal damage destroys unless indestructible; deathtouch is not
     relevant). A protection-from-red creature is not a legal target? Protection from red prevents
     damage; it also prevents targeting by a red source's ability, so choose the correct
     interaction: Jiwari's ability is red, so a creature with protection from red cannot be
     targeted.
   - Damage source is Jiwari (red).

3. **Channel ability — "Channel — {X}{R}{R}{R}, Discard this card: It deals X damage to each
   creature without flying."**
   - Channel is an activated ability that functions while the card is in its owner's hand. It
     cannot be activated from any other zone. It is not a spell and does not use the stack as a
     spell; the ability goes on the stack after its costs are paid.
   - Cost: choose X ≥ 0, pay `{X}` generic plus `{R}{R}{R}`, and discard this card. Discard is a
     cost: the card goes to the graveyard immediately and cannot be prevented by normal
     counterspells; the ability can still be responded to (for example by Stifle effects), and if
     the ability is countered the card stays in the graveyard.
   - Timing: instant speed, any time the controller has priority, on any turn.
   - Effect: deal X damage simultaneously to each creature without flying controlled by any
     player. This does **not** target, so hexproof/shroud do not stop it; protection from red
     prevents damage to those creatures; prevention and replacement effects apply. Creatures
     with flying are skipped. Creatures are checked at resolution: creatures that gain or lose
     flying before resolution are handled by their status at resolution; creatures that entered
     after resolution are unaffected.
   - All X damage is dealt simultaneously to all qualifying creatures; then state-based actions
     are checked once. The ability's controller may also lose their own creatures (friendly
     fire) if they are without flying.
   - "It deals X damage" — the source is the card Jiwari (red), with last-known information.

4. **Choices.**
   - Human: pick X for each activation, pay `{X}{R}` + tap or `{X}{R}{R}{R}` + discard, and
     choose a legal non-flying target for the activated ability. Channel requires a confirmation
     that shows which creatures will be damaged.
   - Bot: choose X based on available mana and the board, never target a flying creature, and
     use channel as a sweeper only when the damage favors it (it hits its own creatures too).
     Both paths must share the damage-blackout and mass-damage resolvers.

### Human and bot requirements

- X selection and priced generic mana for both abilities; `{T}` legality for the tap ability;
  channel-from-hand activation with discard-as-cost.
- Flying filter for targeting and for the mass-damage set, layer-aware.
- Marked damage and simultaneous mass damage, shared with `DAMAGE_MARKED`/`SBA_ENGINE`.

### Edge cases

- X = 0: activated ability still targets and taps for no damage; channel still discards the card
  and deals 0 to each.
- Target gains flying in response ⇒ activated ability fizzles.
- Target loses flying in response ⇒ remains legal.
- Target is a creature with protection from red ⇒ cannot be targeted by the red ability; for
  channel, protection prevents the damage.
- Channel with X ≥ 1 kills a 1/1 with no flying; flying creatures survive.
- Channel hits the controller's own creatures without flying.
- Channel card is discarded as a cost; if the ability is countered, it stays in the graveyard.
- Channel cannot be activated once the card is in the graveyard.
- Jiwari is tapped or summoning-sick ⇒ the activated ability cannot be activated; channel is
  unaffected by tapped/summoning-sick because the card is in hand.
- Two Jiwari copies (after one dies) each have independent channel; only the card in hand can be
  discarded.
- Damage that would be lethal is marked and destroys unless the creature is indestructible;
  damage from a single source to multiple creatures is simultaneous only for channel.

### Parser hazard

`parseCardEffects` will emit `{ kind: 'damage', amount: X-ish }`? It requires a numeric/word
quantity, so it emits nothing for "deals X damage". `getTargetingSpec` only applies to
instants/sorceries and requires a numeric amount, so no target is exposed. `cardHasKeyword`
finds "Channel" but there is no hand-zone activation. This card needs dedicated X, targeting,
flying filter and mass-damage handling.

### Primitives

- **MISSING:** `VARIABLE_X` (choose/pay/reuse), `ACTIVATED_ABILITY_ENGINE` (`{T}` and channel
  variants), `CHANNEL_ABILITY`, `FLYING_STATUS` (current, not printed-only),
  `TARGET_SELECTOR` (creature without flying), `DAMAGE_MARKED`, `MASS_DAMAGE`, `SBA_ENGINE`.
- **PARTIAL:** `canActivateTapAbility` / summoning sickness (exists for tap abilities),
  `cardHasKeyword` (finds Channel/Flying), `isInstantSpeed`.
- **EXISTS:** mana payment, tap/summoning-sickness checks, stack, graveyard movement.

### Required tests

- X = 0 activated ability: targets, taps, deals 0.
- X = 2 kills a 2/2 without flying; flying target rejected at cast.
- Target gains flying in response ⇒ fizzle; loses flying ⇒ legal.
- Protection from red: no targeting; channel damage prevented.
- Channel X = 2 with a 1/1 and a 2/2 (no flying) and a flying 2/2 ⇒ both non-flyers die, flyer
  survives.
- Channel hits the controller's own non-flying creatures.
- Channel discards as cost; countered ability leaves card in graveyard; cannot reactivate.
- Summoning sickness blocks tap ability but not channel.
- Mass damage uses simultaneous marked damage and one SBA check.

---

## Slice summary

| Row | Name | Core missing mechanics |
| --- | --- | --- |
| 541 | Matopi Golem | Regeneration shields, "when it regenerates" trigger, typed −1/−1 counters, marked damage/SBA |
| 542 | Wail of the Forgotten | Modal spell with cast-time Descend 8, per-mode targets, discard choice, look-and-partition |
| 543 | Boggart Birth Rite | Graveyard card target with subtype/changeling filter |
| 544 | Meren of Clan Nel Toth | Dies triggers, player experience counters, targeted end-step trigger, MV comparison |
| 545 | Coalition Corps | Non-game card exclusion (Jumpstart front card); no gameplay |
| 546 | Storage Matrix | Untap-step replacement with mandatory per-player type choice |
| 547 | Pizza Parlor | Planechase engine, chaos triggers, Food token with its own ability, optional sacrifice, fixed-set pump |
| 548 | Lydia Frye | Power-based blocking restriction, dynamic-X surveil, hybrid payment |
| 549 | Commanding Presence | Aura attachment/SBA, layer P/T + granted keyword and trigger, combat-damage events, first strike |
| 550 | Jiwari, the Earth Aflame | X cost/effect, tap and channel activations, flying filter targeting, mass damage |

None of the ten rows can be promoted past `audited` without the missing general machinery
(trigger engine, damage/SBA, continuous layers, target selectors). The bot seat shares the same
resolvers and currently lacks individual attackers/blockers, so any combat-related behavior must
be implemented once and used by both seats.
