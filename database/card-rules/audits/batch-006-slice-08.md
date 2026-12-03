# Batch 006 — slice 08 (rows 571–580)

Read-only rules audit. No application code was changed and no coverage status was updated.
All ten rows were `pending` in `coverage.csv` before and after this audit.

- Source rows: `database/card-rules/coverage.csv`, data rows 571–580 (1-based, header excluded; CSV lines 572–581, batch 6).
- Catalog: `storage/app/database.sqlite` (`cards` table), read via `node:sqlite` in read-only mode.
- Card count: 10. All ten rows resolved to exactly one catalog row each by full `scryfall_id`.
- Oracle text below is copied verbatim from the catalog.
- Goal: every ability, trigger, static effect, choice and edge case needed for 100% rules support in both the human seat and the bot seat.

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this card needs.
- **MISSING** — no implementation exists.

Existing building blocks inspected: `resources/js/lib/mtgRules.ts`, `resources/js/lib/botEngine.ts`,
`resources/js/lib/cardRules/*`, `resources/js/types/mtg.ts`, `resources/js/components/tabletop/ScryModal.tsx`,
and the tabletop state in `resources/js/pages/Tables/Show.tsx`.

Current engine shape (important for every card below):

- Zones exist as flat arrays (`library`, `hand`, `battlefield`, `graveyard`, `exile`, command zone). Zone moves are ad-hoc `setState` calls, not event objects.
- `TabletopCardItem` carries only `uid`, `card`, `finish`, `tapped`, a single scalar `counters`, and `summoningSick`.
  There is **no counter type**: `counters` is treated as +1/+1 for creatures and as loyalty for planeswalkers in the same
  damage handler, so +1/+1, -1/-1, loyalty and charge counters cannot coexist or be distinguished.
- There is a `stack` array with manual resolve/counter, but no priority passing, no APNAP ordering, no automatic
  trigger collection, and no trigger objects. `parsePhaseTriggers` is display-only.
- P/T is computed inline as printed value + scalar counters. There is no layer system, no continuous-effect registry,
  no timestamps/dependencies, and no duration tracking.
- `cardHasKeyword` is a regex over `keywords`/`oracle_text`. It can read a keyword but does not make combat or targeting
  honor it generically.
- `getTargetingSpec` only knows destroy/exile/bounce/damage, spell-only, permanent-only, one mandatory target, no
  planeswalker/player/battle target paths.
- The bot is a heuristic (`defendAgainst`, `runCombat`) over aggregate power/toughness; it has no block pairs,
  no per-damage events, no first-strike step, no trample assignment, no protection, and no trigger stack.
- Equipment support exists for the fixed `Equipped creature has ...` wording (haste/shroud/hexproof) plus equip
  cost/timing/target legality; it explicitly does not model protection, control changes while attached, or
  attaching through non-equip effects.

---

## Slice primitive catalog (shared across these ten cards)

| ID | Primitive | Status | Current state |
| --- | --- | --- | --- |
| `TRIGGER_ENGINE` | Generic triggered abilities: event subscription, trigger-to-stack, APNAP ordering, intervening-if checked on trigger and resolution, source-on-battlefield vs. source-independent resolution, last-known information | MISSING | Only one-off Henge helpers (`battlefield-entries.ts`) and a display-only `parsePhaseTriggers`. No event bus. |
| `STACK_PRIORITY` | Priority passing, responses, activated/triggered abilities using the stack, copying and countering | PARTIAL | A manual `stack` array with resolve/counter buttons; the human resolves by hand; bots never use it. |
| `ACTIVATED_ABILITY_ENGINE` | Arbitrary activated abilities (non-tap, mana + sacrifice/discard costs), repeatable activation, cost-time candidate selection, activation from a non-battlefield zone | PARTIAL | Fixed mana abilities, chosen/filtered mana, land-search (sacrifice source), and equipment exist as narrow modules. No general activated ability. |
| `CONTINUOUS_LAYERS` | Layers (CR 613): type (3), color (5), ability (6), P/T (7c), timestamps, dependencies, durations ("until end of turn"), locked-in vs. dynamically reapplied sets | MISSING | P/T is inline base + scalar counters; abilities/colors/types are read from printed data only. |
| `EFFECTIVE_PT` | Effective power and toughness through all layers, counters, anthems, equipment, doubling, negative values | PARTIAL | `base + counters` only; `getEffectiveCreaturePower` adds one scalar. |
| `TYPED_COUNTERS` | Independent +1/+1, -1/-1, loyalty, charge and other counters, counters removed when a permanent leaves, LKI counter values | MISSING | A single `counters` number is overloaded as +1/+1 and loyalty. |
| `SBA_ENGINE` | State-based actions loop with priority: 0/negative toughness, lethal marked damage, planeswalker 0 loyalty, legend rule, unattach Equipment, draw from empty library, life ≤ 0 | MISSING | Death is approximated per damage handler; no SBA pass. |
| `ZONE_EVENTS` | Enters/leaves/dies/sacrifices/discards/casts/attacks/blocks/damage events with source identity and origin zone | PARTIAL | Zones are arrays mutated ad hoc; the bot has some aggregate events, the table none. |
| `ETB_DIES_TRIGGERS` | Generic "enters", "dies", "leaves the battlefield" triggered abilities for any card, including entering by non-cast paths and tokens | MISSING | Only The Great Henge's entry helper exists; death triggers do not exist. |
| `CONTROL_AT_TRIGGER` | Remembering the controller of a source when a trigger fires and using that player for "you"/"your" at resolution | MISSING | Effects always use the current caster/controller. |
| `KEYWORD_GRANT_EOT` | Grant arbitrary keywords to a set of permanents until end of turn, set determined at resolution, integrated with combat/targeting/tapping | PARTIAL | `recursion-power.ts` grants trample for one card; equipment grants three fixed keywords; no general grant. |
| `CONDITIONAL_STATIC_KEYWORDS` | "This creature has X as long as [condition]" — layer-6 static ability re-evaluated continuously, including self-referential conditions and losing the keyword the instant the condition fails | MISSING | No conditional static abilities. |
| `KEYWORD_PERSIST` | Persist: dies trigger with intervening-if on -1/-1 counters, return under owner's control with a -1/-1 counter, token exclusion, multiple-instance dedupe, counter removal re-enabling | MISSING | No persist. |
| `KEYWORD_REACH` | Reach blocks flying; combat and bot blocking honor it | PARTIAL | `cardHasKeyword` can read Reach; the bot's flying heuristic does not check Reach. |
| `KEYWORD_FLYING` | Flying evasion for attack/block legality in both seats | PARTIAL | Bot attack selection has a flying heuristic; the human combat path does not enforce evasion. |
| `COMBAT_STEPS` | First-strike and regular combat damage steps, double strike in both, per-step damage | MISSING | One aggregate damage pass; no first-strike step. |
| `COMBAT_BLOCKS` | Declared attackers/blockers, block pairs, "blocks"/"becomes blocked" per-creature events, multi-block, remove-from-combat | PARTIAL | Bot blocking is a heuristic; no persistent block pairs or per-blocker events. |
| `COMBAT_TRAMPLE` | Trample damage assignment over blockers, excess to player/planeswalker, interaction with deathtouch and first strike | MISSING | Trample is only a string keyword; assignment ignores it. |
| `LIFELINK` | Damage dealt by a source causes its controller to gain that much life, per damage event, in every damage step | PARTIAL | Both combat paths add lifelink life, but there are no per-damage events and no non-combat integration. |
| `COMBAT_DAMAGE_EVENTS` | One record per damage event: source, recipient (player/permanent), amount, combat flag, simultaneity, source characteristics snapshot | MISSING | Combat resolves as aggregate numbers (`defendAgainst`). |
| `LKI_TOUGHNESS` | Last-known toughness of a permanent that left the battlefield, including counters, negative values and continuous modifiers | MISSING | Toughness is read from current card data + scalar counters only. |
| `MASS_TAP` | Tap every creature a player controls at resolution (no targeting, already-tapped are no-ops, "can't be tapped" honored) | MISSING | No mass tap. |
| `MASS_DAMAGE` | Deal damage simultaneously to each opponent and to each creature/planeswalker they control (no targeting) | MISSING | Only single-target damage exists. |
| `DAMAGE_PREVENTION_PROTECTION` | Protection (DEBT: damage prevented from matching sources), "prevent all damage", damage replacement | MISSING | No protection/replacement model. |
| `INDESTRUCTIBLE_REGENERATION` | Destruction replacement: indestructible, regeneration shields, "can't be destroyed" | MISSING | Destruction is unconditional state removal. |
| `PLANESWALKER_LOYALTY_DAMAGE` | Damage to a planeswalker removes that many loyalty counters; 0-loyalty SBA; battles absent | PARTIAL | `Show.tsx` subtracts damage from the scalar `counters` for planeswalkers; no separate loyalty model. |
| `TARGET_SELECTOR` | General target selection/legality for players, creatures, planeswalkers, battles and other permanents, with shroud/hexproof/protection and resolution rechecks | PARTIAL | `getTargetingSpec` is spell-only and permanent-only; `equipment.ts` has permanent shroud/hexproof for equip/target. No card-in-graveyard targets. |
| `GRAVEYARD_CARD_TARGET` | Choose a card (not a permanent) in a graveyard, recheck at resolution, move it | MISSING | Graveyard is a flat array; no card targeting. |
| `EQUIPMENT_ATTACH` | Equip ability with cost, target creature you control, sorcery timing, illegal-target fizzle, unattach on leave, control-sensitive "equipped creature" | PARTIAL | `equipment.ts` + `equippedMap` handle the fixed attach flow and fixed keyword grants; protection and non-equip attach are unsupported. |
| `TOKEN_DEFINITION` | Create an arbitrary token: name, colors, types/subtypes, P/T, keywords, abilities, controller; token ceases to exist in other zones | PARTIAL | `buildTokenCard` supports only Treasure and a white 1/1 Spirit Soldier; `create_token` carries name/count/isTreasure. |
| `SACRIFICE_AS_COST` | Sacrifice a permanent as an activation cost, with "another" exclusion and sacrifice/dies triggers | PARTIAL | `land-search.ts` sacrifices the source; no general artifact/other-permanent sacrifice cost. |
| `DOUBLE_POWER_EOT` | Layer-7c "double power until end of turn", multiplier semantics, negative/zero power, timestamp ordering, applies to the creature equipped at resolution | MISSING | No power modifiers beyond counters. |
| `LIBRARY_BOTTOM` | Put one or more specific cards on the bottom of a library (last position), optionally in a random order | PARTIAL | `library` is top-first; mulligan appends bottom cards with `[...prev, ...toBottom]`, but there is no card-specific bottom mover or random-bottom helper. |
| `LIBRARY_TOP_EXILE` | Exile the top card of a library; exile until a condition; track exiled set | PARTIAL | Scry/surveil modal moves cards; no generic top-exile or exile-until loop. |
| `MANA_SPENT_TRACKING` | Record the actual mana (amount and colors) spent to cast each spell, after reductions/increases/tax, including casts with no mana spent | MISSING | `spendMana` consumes a pool but nothing records what was spent per spell. |
| `HYBRID_MANA` | Pay `{B/G}` with either color, per symbol, including two hybrid symbols independently | PARTIAL | `parseManaCostDetailed` + `solveHybridExact` handle hybrid pairs for payment; `getManaCostTotal` counts each hybrid as one. |
| `SUNBURST` | Enters-with-counters replacement based on the number of distinct colors of mana spent to cast | MISSING | Nothing tracks colors spent. |
| `MODULAR` | Modular death trigger: optional move of all +1/+1 counters to target artifact creature | MISSING | No modular. |
| `DISCOVER` | Discover N: exile from top until a nonland card with MV ≤ N, cast it without paying or put it into hand, rest to bottom in random order | MISSING | No discover/cascade. |
| `CAST_WITHOUT_PAYING` | Cast a spell during resolution without paying its mana cost; timing exception; mandatory additional costs; X = 0; other restrictions still apply | MISSING | No free-cast path. |
| `LEGENDARY_SORCERY_RESTRICTION` | A legendary sorcery can be cast only if you control a legendary creature or planeswalker (checked at cast) | MISSING | `canPlayCardNow` checks only sorcery timing; no legendary-sorcery rule. |
| `COMMANDER_PERMISSION` | "Can be your commander": deck legality and command-zone casting for a non-creature/non-planeswalker | PARTIAL | `Decks/Show.tsx` recognizes the phrase for commander selection; the in-game command zone exists but no cast/restriction handling. |
| `PLAY_FROM_EXILE` | Permission to play an exiled card until end of turn: cast spells or play lands, pay all costs, obey normal timing and land-drop limits | MISSING | No play/cast-from-exile permission state. |
| `CHANGELING` | Characteristic-defining ability: the permanent is every creature type in all zones; integrates with subtype queries and type-changing effects | MISSING | Subtype checks are raw `type_line` substring tests. |
| `OWNER_ZONE_REDIRECT` | CR 400.3: a card that would go to a library/graveyard/hand other than its owner's goes to its owner's corresponding zone | MISSING | Zone moves assume the acting player's zone. |
| `MULTIPLAYER_OPPONENTS` | "each opponent" / "defending player" semantics in multiplayer and Two-Headed Giant | PARTIAL | `opponents` is an array of bot seats; effects do not use an opponent set. |

---

## 1. Yew Spirit

- **scryfall_id:** `b9320432-4f89-4363-91e6-2e740535cc2e`
- **Catalog:** `{4}{G}`, MV 5, Creature — Spirit Treefolk, colors `G`, identity `G`, uncommon, AVR, 3/3.
- **Oracle text (verbatim):**

```text
{2}{G}{G}: This creature gets +X/+X until end of turn, where X is its power.
```

### Required behavior

1. **Activated ability, no tap symbol.**
   - Cost: `{2}{G}{G}` (two generic plus two green). No `{T}`, so summoning sickness does not restrict it.
   - It is **not** a mana ability and does **not** add mana. It uses the stack, is visible to both players, can be responded to, and can be countered by "counter target activated ability".
   - It can be activated any time the controller has priority: main phases, combat, either player's turn, with other spells/abilities on the stack.
   - It can be activated repeatedly. Each activation is a separate object on the stack. Activations can be stacked in response to one another.
2. **Compute X at resolution, from effective power.**
   - X = this creature's power when the ability resolves, using effective power after counters, other +X/+X effects, anthems, Equipment, and layer-7c modifiers. The official ruling is that the value of X is determined when the ability resolves.
   - The ability resolves in this order: read power, then create a layer-7c continuous effect `+X/+X until end of turn`. The effect is not a counter and does not interact with proliferate or +1/+1-counter matters.
   - Repeated activation is compounding: a 3/3 that resolves the ability becomes 6/6; a second activation resolving afterwards reads power 6 and adds +6/+6, becoming 12/12. If the second activation resolved first, the numbers differ. No shortcut may read printed power only.
   - If power is 0, X = 0 and the ability creates a `+0/+0` effect (no visible change, but a timestamp is still added).
   - If power is negative, X is negative; the creature gets -X/-X (i.e., it gets smaller). This must not be clamped to 0.
   - X is locked at resolution. Later power changes in the turn (further pumps, counters, equipment) do not retroactively change this instance's X, but they do change the power read by future activations.
3. **Zone/source behavior.**
   - If Yew Spirit has left the battlefield by the time the ability resolves, the ability resolves and does nothing; there is no creature to receive the effect.
   - If it left and returned, the returning permanent is a new object; the old ability does not affect it.
   - If an opponent kills it in response, the mana is still spent and the ability still resolves with no effect.
4. **Continuous-effect bookkeeping.**
   - The effect is tied to the specific permanent (object identity) and expires in the cleanup step of the current turn. It must not follow a card that leaves and returns.
   - Multiple effects from different Yew Spirits and from other sources all apply in layer 7c in timestamp order; P/T is the sum of applicable modifiers.
   - "until end of turn" effects end even if the source has left the battlefield (the effect already exists independently).
5. **No choices, no targets.** The ability has no target; hexproof/shroud/protection and "can't be targeted" are irrelevant. The only choice is whether/when to activate.

### Human and bot requirements

- **Human:** the card inspector/activation UI must offer the ability whenever the mana can be paid, show the computed X from current effective power, and let the player activate it repeatedly. The UI must show the resulting P/T and the until-end-of-turn expiry. Response windows must allow the opponent to respond before resolution (the current manual stack is the minimum bar).
- **Bot:** the same resolver must compute X from effective power, not printed power. The bot must be able to use the ability before combat or in response, must not loop forever when mana is available, and must respect that each activation costs two green mana. The bot must not evaluate the pump using a stale power snapshot when activations are stacked.
- **Both:** after end of turn, effective P/T must revert exactly; the effect must not leak into the next turn.

### Edge cases

- 3/3 with one activation: X = 3 → 6/6.
- Two activations resolving in sequence: 3 → 6 → 12 (not 9). Two activations resolving with the second first: 3 → 6 → 12 as well, but if an opponent pumps in between, the numbers follow resolution order.
- A Giant Growth-style `+3/+3` already applied: X includes it.
- A -1/-1 counter or a "base power 1" setting effect changes what X reads; layer ordering matters (a layer-7b "base power becomes" effect applies before this 7c bonus).
- Power 0: X = 0; no change, but the effect exists.
- Negative power: X negative; the creature gets smaller, not larger.
- Activate, then the creature is destroyed in response: no effect; mana lost.
- Activate with the creature at 1 toughness and X negative: the creature may die to the toughness reduction once the effect applies (SBA), even though the ability was a "pump".
- Copying the activated ability (e.g., an effect copies it): the copy resolves and reads power at the copy's resolution; it does not reuse the original X.
- Two Yew Spirits each activate: independent effects, both apply.
- Activated on an opponent's turn: legal (instant-speed), and the effect still expires at the end of that turn.

### Primitives needed

- **MISSING:** `ACTIVATED_ABILITY_ENGINE` (repeatable non-tap activated ability on the stack with a mana cost), `CONTINUOUS_LAYERS` (layer 7c, value locked at resolution, duration until end of turn, timestamp ordering, negative values), `STACK_PRIORITY` (responses and proper resolution order), `EFFECTIVE_PT` (power read through all layers).
- **PARTIAL:** `parseManaCostDetailed`/`canPayMana` can price `{2}{G}{G}` but only as part of the narrow play path; mana payment exists.
- **EXISTS:** color/mana pool, basic permanent state.

### Required tests

- Activate once at 3/3: becomes 6/6; reverts at end of turn.
- Activate twice with both resolvings: becomes 12/12 (X recomputed).
- Interleave a +3/+3 instant between two activations: second X includes it.
- Opponent destroys Yew Spirit in response: ability resolves with no effect; no P/T change.
- Power 0 and negative power cases.
- Copy the activated ability: the copy computes its own X.
- End-of-turn cleanup removes exactly these effects.

---

## 2. Cosmic Spider-Man

- **scryfall_id:** `f82f4013-7308-4917-9042-19a5909f2134`
- **Catalog:** `{W}{U}{B}{R}{G}`, MV 5, Legendary Creature — Spider Human Hero, colors `B,G,R,U,W`, identity `B,G,R,U,W`, mythic, SPM, 5/5.
- **Oracle text (verbatim):**

```text
Flying, first strike, trample, lifelink, haste
At the beginning of combat on your turn, other Spiders you control gain flying, first strike, trample, lifelink, and haste until end of turn.
```

### Required behavior

1. **Printed keywords — all five must be fully functional.**
   - **Flying:** can't be blocked except by creatures with flying and/or reach; can block creatures with flying; interacts with "can't be blocked", "may block as though it had flying", etc.
   - **First strike:** this creature deals combat damage in the first combat damage step. Creatures without first strike/double strike deal damage only in the regular damage step. A blocking creature with first strike can kill an attacker before the attacker deals regular damage.
   - **Trample:** when assigning combat damage to a blocker (or multiple blockers), excess damage beyond lethal assignment is assigned to the player/planeswalker/battle being attacked. With first strike, trample applies in the first-strike damage step. If all blockers are removed before the damage step, a trampling attacker assigns all damage to the defending player/planeswalker. Deathtouch makes 1 damage lethal for trample assignment.
   - **Lifelink:** damage dealt by Cosmic Spider-Man causes its controller to gain that much life simultaneously with the damage. Applies in every combat damage step and to non-combat damage.
   - **Haste:** can attack and activate `{T}` abilities the turn it enters; also relevant for creatures that receive haste from the trigger.
2. **Beginning-of-combat triggered ability.**
   - Trigger condition: the beginning of the combat phase on **your** turn (the controller's turn). It does not trigger on opponents' turns. It triggers once per beginning-of-combat step; if extra combat phases are added, it triggers in each.
   - The trigger goes on the stack after the beginning-of-combat step begins. Players receive priority and may respond before it resolves.
   - "other Spiders you control" excludes Cosmic Spider-Man itself (it already has the keywords).
   - The set is determined at **resolution**: each creature that is a Spider and controlled by the ability's controller at that moment gains flying, first strike, trample, lifelink and haste until end of turn. Creatures that enter later, or become Spiders later, are not affected. A creature that stops being a Spider after resolution keeps the granted keywords (the grant is on the object, not continuously conditional on the subtype).
   - "Spider" is a creature subtype on the current type line. Changelings are every creature type and therefore are Spiders; tokens can be Spiders. Copies use their copied subtypes.
   - Control is evaluated at resolution. If the source leaves the battlefield before resolution, the ability still resolves (it does not need the source); "you" is the player who controlled the source when it triggered. If the source changes controller before resolution, the trigger is still controlled by the original player.
   - If Cosmic Spider-Man is not on the battlefield (or has lost the ability) at the moment combat begins, there is no trigger. If it enters during combat after the beginning-of-combat step, no trigger that turn.
   - The grant is an ability-adding continuous effect (layer 6) with a duration of until end of turn; it is redundant with keywords the creature already has.
3. **Haste inside the trigger.** A Spider that entered this turn and is normally summoning-sick can attack in this combat because it gains haste at beginning of combat. The grant happens before attackers are declared, so this works.
4. **No choices, no targets, no costs.** The trigger is mandatory. The only decisions are combat decisions (which Spiders attack/block).

### Human and bot requirements

- **Human:** the combat UI must show the trigger, let it resolve, and then apply the granted keywords to each qualifying Spider (including changelings/tokens). Attack/block legality must honor flying, reach, first strike and trample. The log/UI should show which creatures gained the keywords and when the grant expires.
- **Bot:** the bot must run the same trigger at beginning of its combat, apply the grant before choosing attackers, and then use the updated keywords: flying evasion, first-strike damage, trample assignment and lifelink. The bot must also honor the grant when it is the defending seat (e.g., a Spider gains flying and can block a flier). The bot must not grant keywords to non-Spiders or to opponents' Spiders.
- **Both:** the grant must expire at cleanup and must not persist if the creature changes zones.

### Edge cases

- Cosmic Spider-Man itself does not receive the grant (it has the keywords already); "other" matters if it somehow lost them.
- A changeling (e.g., Barkform Harvester) is a Spider and receives the grant.
- A Spider token receives the grant.
- A creature that becomes a Spider after the trigger resolves is not affected.
- A creature that is a Spider at resolution but loses the subtype later keeps the keywords until end of turn.
- A Spider that changes controller after resolution keeps the granted keywords (the grant is not control-conditional after resolution).
- If the source is destroyed in response to its own trigger, the trigger still grants the keywords to Spiders its old controller controls at resolution.
- If the source changes controller before resolution, the original controller's Spiders are affected, not the new controller's (the trigger is controlled by the player who controlled the source at trigger time).
- If Cosmic Spider-Man enters after the beginning-of-combat step (e.g., flashed in), no trigger that turn; a Spider that entered this turn can still attack only if it independently has haste.
- Extra combat phases: each beginning of combat triggers again; the grant is redundant but refreshes the duration.
- Granting first strike to a creature that already has double strike: it still deals damage in both steps; the keyword is redundant.
- Granting haste to a creature that is already attacking/blocking is mostly irrelevant but must not untap it.
- Two Cosmic Spider-Men: each triggers; both grants apply (redundant).
- Combat math: a 5/5 first-strike trampler blocked by a 2/2 assigns 2 lethal to the blocker and 3 trample to the player in the first-strike step; the blocker dies and deals no regular damage.
- Lifelink from a first-strike trampler gains life in the first-strike step, before regular damage.
- Flying + reach blocking symmetry must work.
- If the defending player controls a planeswalker, trample excess can be assigned to the planeswalker; the attacker must choose the recipient when assigning.

### Primitives needed

- **MISSING:** `TRIGGER_ENGINE` (beginning-of-combat trigger, stack, source-independent resolution), `CONTROL_AT_TRIGGER`, `KEYWORD_GRANT_EOT` as a layer-6 grant with a resolution-locked set, `COMBAT_STEPS` (first strike), `COMBAT_TRAMPLE`, `COMBAT_DAMAGE_EVENTS`, `COMBAT_EVASION` full enforcement, `CHANGELING` for subtype membership, `CONTINUOUS_LAYERS`.
- **PARTIAL:** `KEYWORD_FLYING` (bot heuristic only), `KEYWORD_REACH` (keyword read only), `LIFELINK` (combat aggregate only), `HASTE`/summoning sickness (`hasSummoningSickness` reads printed haste and Equipment grants), `TOKEN_DEFINITION` (insufficient for arbitrary Spider tokens).
- **EXISTS:** printed keyword parsing (`cardHasKeyword`), basic attack declaration, mana/cost infrastructure.

### Required tests

- Beginning of combat on controller's turn: all other Spiders gain all five keywords; non-Spiders do not.
- Opponent's turn: no trigger.
- Changeling creature is affected.
- Spider that enters after the trigger is not affected.
- Source destroyed in response: Spiders still gain the keywords.
- Source control changes before resolution: original controller's Spiders gain them.
- First-strike + trample combat math with a blocker; blocker dies before regular damage.
- Flying/reach block legality in both seats.
- Lifelink life gain in the first-strike damage step.
- Haste lets a summoning-sick Spider attack this combat.
- End-of-turn expiry.

---

## 3. Torrent Elemental

- **scryfall_id:** `dc4850e4-acb9-458d-952f-b3952cab2a5b`
- **Catalog:** `{4}{U}`, MV 5, Creature — Elemental, colors `U`, identity `B,G,U`, mythic, FRF, 3/5.
- **Oracle text (verbatim):**

```text
Flying
Whenever this creature attacks, tap all creatures defending player controls.
{3}{B/G}{B/G}: Put this card from exile onto the battlefield tapped. Activate only as a sorcery.
```

### Required behavior

1. **Flying.** Full evasion: can't be blocked except by flying/reach; can block flyers.
2. **Attack trigger.**
   - Trigger: "Whenever this creature attacks" — fires when Torrent Elemental is **declared as an attacker**. It does not fire when a creature is "put onto the battlefield attacking" (that is not a declaration); note and implement consistently with the attacks-trigger rules.
   - The trigger goes on the stack after attackers are declared. Players receive priority; the defending player may respond (e.g., tap/remove creatures, counter the trigger, kill Torrent Elemental).
   - "defending player" is the player Torrent Elemental is attacking. If it attacks a planeswalker, the defending player is that planeswalker's controller. If it attacks a battle, the defending player is the battle's protector.
   - On resolution, tap **all creatures the defending player controls**. The set is evaluated at resolution, so creatures that entered or changed control after the trigger but before resolution are included. It is not a target; hexproof/shroud/protection do not stop it.
   - Already-tapped creatures are unaffected (tapping a tapped permanent is a no-op). Creatures that "can't be tapped" are not tapped. Tapping does not untap anything and does not remove creatures from combat.
   - If the source has left the battlefield by resolution, the ability still resolves (source-independent).
   - If the defending player controls no creatures, nothing happens.
   - The trigger is mandatory; no choice.
3. **Activated ability from exile.**
   - The ability functions only while the card is in exile. It is not available from the battlefield, hand, graveyard, or library. The UI must expose it in the exile view for the card's owner/controller-eligible player.
   - Cost: `{3}` plus two independent hybrid symbols `{B/G}{B/G}`. Each `{B/G}` can be paid with one black or one green mana; the two symbols are chosen independently (BB, BG, GB or GG). Generic `{3}` can be paid with any mana, including colored.
   - Timing: "Activate only as a sorcery" — only during the controller's main phase, on the controller's turn, with an empty stack, and with priority. It is an activated ability and uses the stack, so it can be responded to (e.g., "counter target activated ability"). It is not a special action.
   - On resolution: put this card from exile onto the battlefield **tapped**, under whose control? The card is in exile; the ability is activated by a player (normally its owner). The permanent enters under the control of the player who activated the ability. If the card was exiled from a battlefield controlled by another player, the owner still activates it from exile and it enters under the activator's control.
   - If the card has left exile by resolution (e.g., another effect moved it), nothing happens.
   - "Onto the battlefield tapped" is a self-replacement/entering instruction. Other replacement effects that would make it enter untapped must be handled by the replacement layer; the default is tapped. Entering tapped means it cannot attack or use `{T}` abilities (summoning sickness is irrelevant because it also entered this turn and has no haste).
   - The ability can be activated again if the card later returns to exile.
4. **No other choices.** The trigger and ability have no targets and no modes.

### Human and bot requirements

- **Human:** the exile zone UI must offer the activated ability with the exact hybrid cost and sorcery timing; the payment UI must let the player choose B or G for each `{B/G}`; resolution must move the card to the battlefield tapped under the activator's control. The attack trigger must tap the correct defending player's creatures with a visible log.
- **Bot:** the bot must run the attack trigger against the correct defending player and tap all of that player's creatures before assigning combat damage. The bot must be able to activate the ability from its own exile when it has the mana, on its main phase with an empty stack, and place the card onto the battlefield tapped. The bot must not use the ability from other zones and must not treat the hybrid symbols as two mono-black or two mono-green costs incorrectly.
- **Both:** the tap must be a no-op on already-tapped creatures and must respect "can't be tapped"; the trigger must still resolve if Torrent Elemental is removed in response.

### Edge cases

- Attacking a planeswalker: the defending player is the planeswalker's controller; tap that player's creatures, not the attacker's.
- Attacking a battle: defending player is the battle's protector.
- Multiple opponents in multiplayer: only the defending player's creatures are tapped; other opponents are unaffected.
- Defending player's creature with hexproof/protection: still tapped (no target, no damage).
- Defending player's creature that entered after the trigger: tapped at resolution.
- Defending player's creature that "can't be tapped": unaffected.
- Torrent Elemental destroyed in response to its own attack trigger: the trigger still resolves and taps.
- Torrent Elemental put onto the battlefield attacking: no "attacks" trigger (not declared).
- Blink/reanimate: if it enters from exile via the activated ability, it enters tapped and does not attack.
- Hybrid cost: `{B/G}{B/G}` can be paid BB, BG, GB, GG; the mana pool must have two matching mana. `{3}` may be paid with colored mana too.
- Ability activated with an empty exile? It cannot be activated unless the card is in exile.
- Ability countered: the card stays in exile.
- Another effect moves the card out of exile in response: the ability resolves and does nothing.
- Two players could theoretically control the card? Cards in exile are owned; only the owner can activate the card's own ability. If an effect lets another player activate it, the activator controls the resulting permanent.
- Entering tapped plus an effect "creatures enter untapped": replacement ordering determines the final tapped state; the audit requires an explicit decision, but the default behavior is tapped.

### Primitives needed

- **MISSING:** `TRIGGER_ENGINE` (`attacks` trigger, defending-player resolution, source-independent), `MASS_TAP`, `ACTIVATED_ABILITY_ENGINE` from exile, `STACK_PRIORITY`, `ZONE_MOVE` exile→battlefield tapped with controller, `CONTROL_AT_TRIGGER`, `COMBAT_EVASION` flying.
- **PARTIAL:** `HYBRID_MANA` (parser and solver support `{B/G}`), `parseManaCostDetailed` for the cost, `KEYWORD_FLYING` (bot heuristic), `entersTappedInfo` (regex for "enters tapped", not this instruction), sorcery timing check in `canPlayCardNow` (spell-only, not activated abilities).
- **EXISTS:** exile zone array, `entersTappedInfo` concept.

### Required tests

- Declare Torrent Elemental as attacker: defending player's creatures all tapped; other players unaffected.
- Kill it in response: tap still happens.
- Defending player gains a creature after the trigger: it is tapped at resolution.
- Attack a planeswalker: its controller's creatures are tapped.
- Already-tapped creatures remain tapped; "can't be tapped" creature stays untapped.
- Activate from exile with each hybrid payment (BB/BG/GB/GG): enters tapped under activator's control.
- Activate on an opponent's turn or with a non-empty stack: illegal.
- Activate from hand/graveyard: ability not available.
- Counter the activated ability: card remains in exile.
- Exile the card with another effect in response: nothing enters.

---

## 4. Barkform Harvester

- **scryfall_id:** `f77049a6-0f22-415b-bc89-20bcb32accf6`
- **Catalog:** `{3}`, MV 3, Artifact Creature — Shapeshifter, colorless, identity colorless, common, BLB, 2/3.
- **Oracle text (verbatim):**

```text
Changeling (This card is every creature type.)
Reach
{2}: Put target card from your graveyard on the bottom of your library.
```

### Required behavior

1. **Changeling.**
   - Characteristic-defining ability: this permanent is **every creature type**. It applies in all zones (library, hand, graveyard, exile, battlefield) for effects that care about card types/subtypes.
   - On the battlefield it is a Spider, a Goblin, a Warrior, a Scarecrow, a Spirit, a Treefolk, etc., simultaneously. It therefore qualifies for "Spiders you control" (Cosmic Spider-Man), "choose a creature type", tribal counts, "creatures of the chosen type", and any subtype-based block/evasion/trigger condition.
   - Changeling is not a keyword that can be removed by "lose all abilities"? It is an ability; "lose all abilities" removes it. If it loses changeling, it returns to being only a Shapeshifter.
   - Type-changing effects: changeling is a CDA; other type/subtype changes interact in the type layer. A creature with changeling still has every creature type after a "becomes a [type]" effect unless the effect explicitly removes abilities.
   - Changeling does not make it every card type (not an instant/sorcery/land), only every **creature** type.
2. **Reach.** Can block creatures with flying. It does not grant flying; it cannot attack a flying-only board any better. Reach is a static keyword.
3. **Activated ability.**
   - Cost: `{2}` generic (no tap, no sacrifice). No summoning sickness restriction; it is not a mana ability and uses the stack.
   - Timing: any time the controller has priority (instant speed, either turn, with a non-empty stack).
   - Target: **a card in your graveyard** (not a permanent). "Your graveyard" is the graveyard of the ability's controller (the permanent's controller). The card can be any card type; tokens are not cards and are never in a graveyard.
   - Target is chosen when the ability is activated and must be legal (still in that graveyard) at resolution. If the card leaves the graveyard in response (exiled, returned to hand, reanimated), the ability is countered on resolution for illegal target.
   - If the graveyard has no cards, the ability cannot be activated (no legal target).
   - On resolution: put that card on the **bottom of your library**. This is not a shuffle; place it in the last position. If the card's owner is not the controller (possible only through effects that moved a card into another player's graveyard), CR 400.3 redirects it to its owner's library instead; it still goes to the bottom.
   - "Your library" is the controller's library. The move is a zone change and can trigger "leaves your graveyard" effects; it is not a death.
4. **No other abilities, no choices besides the target.**

### Human and bot requirements

- **Human:** the card must be treated as every creature type in all subtype queries (including other cards' "Spiders/Goblins/..." checks). The graveyard UI must let the player target a specific card (not just the top), and the ability must be activatable at instant speed with `{2}`. On resolution, move that exact card to the bottom and log it.
- **Bot:** the bot must expose the ability from its battlefield, choose a card from its own graveyard, and use the same bottom-of-library move. The bot's subtype checks (tribal synergies, "Spiders you control", etc.) must include changelings. The bot must not target a card that has already left the graveyard.
- **Both:** target recheck at resolution, CR 400.3 owner redirect, and bottom placement (not top, not shuffle).

### Edge cases

- Target card is exiled in response: ability countered, no library change.
- Target card is returned to hand in response: illegal target, fizzle.
- Target card is a land/instant/sorcery/artifact: legal (any card type).
- Graveyard is empty: cannot activate.
- Target a card that was put into your graveyard but is owned by an opponent: CR 400.3 sends it to its owner's library bottom, not yours.
- Library is empty: the card becomes the only card in the library (bottom = top).
- Multiple activations: each targets independently; the same card cannot be targeted twice once the first resolves, but can be targeted by two copies stacked (the second fizzles).
- Copy the ability: the copy targets separately; if the original moved the card, the copy fizzles.
- Changeling interactions: it is a Spider for Cosmic Spider-Man, a Goblin for Goblin tribal, a Scarecrow, a Warrior, etc. It is a Shapeshifter as printed and also every other creature type.
- "Lose all abilities" effect: changeling is lost; it is only a Shapeshifter (and loses Reach and the activated ability).
- Reach: it can block a flyer; it cannot block a creature with "can't be blocked by creatures with reach" etc.
- Summoning sickness: does not prevent the `{2}` ability (no tap symbol).
- If the permanent is controlled by another player, that player activates it and uses **their** graveyard/library.

### Primitives needed

- **MISSING:** `CHANGELING` (every creature type in all zones, integrated into all subtype queries and the layer system), `GRAVEYARD_CARD_TARGET`, `LIBRARY_BOTTOM` (specific-card bottom move), `OWNER_ZONE_REDIRECT`, `ZONE_EVENTS` (leaves graveyard).
- **PARTIAL:** `KEYWORD_REACH` (read but not enforced in combat), `ACTIVATED_ABILITY_ENGINE` (narrow modules only), `TARGET_SELECTOR` (permanent-only, no card-in-graveyard), `CONTROL_AT_TRIGGER`-adjacent controller handling (stones).
- **EXISTS:** graveyard array, mana payment for `{2}`, `cardHasKeyword`.

### Required tests

- Activate targeting a card in the graveyard: it moves to the bottom, not top.
- Target the card, then exile it in response: no move.
- Empty graveyard: activation rejected.
- Target a card owned by an opponent in your graveyard: it goes to the opponent's library bottom (CR 400.3).
- Two copies: one moves the card, the other fizzles.
- Changeling is a Spider for Cosmic Spider-Man's trigger and a Goblin/Warrior/Scarecrow for other subtype checks.
- Lose-all-abilities effect removes changeling, reach and the activated ability.
- Can block a flyer with reach.
- `{2}` ability works on the turn it enters (no tap cost, no summoning sickness restriction) and on an opponent's turn.

---

## 5. Ashaya's Enduring Bond

- **scryfall_id:** `16b6c397-6843-4a8c-86c7-9dadaa51a1c9`
- **Catalog:** `{1}{R}{G}`, MV 3, Legendary Sorcery, colors `G,R`, identity `G,R`, rare, MBC.
- **Oracle text (verbatim):**

```text
(You may cast a legendary sorcery only if you control a legendary creature or planeswalker.)
Discover X, where X is the amount of mana spent to cast this spell. (Exile cards from the top of your library until you exile a nonland card with that mana value or less. Cast it without paying its mana cost or put it into your hand. Put the rest on the bottom in a random order.)
Ashaya's Enduring Bond can be your commander.
```

### Required behavior

1. **Casting.** Sorcery: only during the controller's main phase, on their turn, with an empty stack. From hand or command zone (see below). Normal targets/modes/choices as required by the spell (this spell has none).
2. **Legendary sorcery cast restriction.**
   - As an intrinsic rule for a legendary sorcery, it can be cast only if the caster controls a legendary creature or planeswalker at the moment of casting.
   - Check at cast; if the legendary permanent is removed in response to the spell, the spell still resolves (the restriction is not rechecked).
   - A legendary permanent that is both a creature and a planeswalker satisfies it. A legendary artifact/enchantment/land does not.
   - If the spell is copied, the copy is not cast, so the restriction does not apply to the copy.
   - If the spell is cast by any "cast without paying" effect that still casts it, the restriction still applies (other cast restrictions are not bypassed).
3. **Discover X.**
   - X = the amount of mana spent to cast this spell, measured as the total mana actually paid. Normal cast of `{1}{R}{G}` → X = 3. Cost reductions reduce X; cost increases (including commander tax) increase X. Mana paid for additional costs counts.
   - If the spell is cast without paying mana (e.g., via another Discover or cascade), X = 0.
   - If the spell is copied, the copy was not cast and no mana was spent; its Discover X is 0.
   - X is fixed when the spell is cast; it does not change at resolution.
   - The Discover instruction resolves as part of the spell's resolution, after any other effects (none here). The spell's controller performs it.
   - **Discover procedure:**
     1. Exile cards from the top of your library one at a time. Stop when you exile a **nonland card with mana value X or less**. Lands and nonland cards with MV > X are exiled and set aside; continue.
     2. If such a card was exiled, you may **cast it without paying its mana cost** or **put it into your hand**. The choice is made by the discovering player.
        - If cast, it is cast during resolution and goes on the stack. Timing restrictions based on the card's type are ignored (a sorcery can be cast off-turn, etc.). Other restrictions (e.g., "can't be cast during your main phase", "can't cast from exile") still apply. You must choose modes/targets and pay any mandatory additional costs; optional additional costs may be paid. X in that spell's cost is 0.
        - If you don't cast it, or you can't cast it (no legal targets, mandatory additional cost unpayable), put it into your hand.
     3. Put all other exiled cards on the bottom of your library in a **random order**. The discovered card is not among them (it is on the stack or in hand). If no card was found (library exhausted), all exiled cards go to the bottom in a random order.
   - Mana value uses the card's mana value as defined by CR 202.3: for split cards, the sum of both halves; for modal double-faced cards, the front face; for adventure cards, the front (creature) face; for X-cost cards in the library, X is 0. This must match the catalog's rules.
   - If the discovered card is itself a legendary sorcery, its own legendary-sorcery restriction still applies; if the player does not control a legendary creature/planeswalker, it cannot be cast and goes to hand.
   - If the discovered card is a land, it is skipped (nonland only). If it is a land card with a spell ability (e.g., a spell land), still a land and skipped.
   - If the library has fewer cards than needed, exile all and bottom them.
4. **"Can be your commander".**
   - This is a permission that functions outside the game (deck construction) and in the command zone: the card may be chosen as a commander even though it is a sorcery and not a legendary creature/planeswalker.
   - In-game, it can be cast from the command zone with the normal commander tax. The legendary-sorcery cast restriction still applies. Its color identity is `{G}{R}` for deck construction.
   - It is not a creature/planeswalker, so effects that require a commander creature/planeswalker do not see it as one; it is still a commander for command-zone/tax/commander-damage identity purposes, but it never deals commander damage.
5. **No targets, no modes, no additional costs** on the spell itself.

### Human and bot requirements

- **Human:** the play UI must enforce the legendary-sorcery restriction at cast time (offer the card only when a legendary creature/planeswalker is controlled; explain when the only blocker is that restriction). It must track mana actually spent, compute X, and show it. The Discover modal must exile cards one at a time, apply the MV ≤ X nonland filter, offer cast-without-paying or hand, let the player choose modes/targets/additional costs for the discovered card, and put the rest on the bottom in a random order.
- **Bot:** the bot must check the legendary-sorcery restriction before casting; compute X from actual mana spent (including commander tax); run the same Discover loop; choose an appropriate discovered card or take it to hand; and handle the discovered card's targets/modes/additional costs with the same resolver. The bot must not treat Discover like Cascade (which requires MV strictly less than the spell's MV); it is ≤ X.
- **Both:** the discovered card is cast for free (X = 0 in its own cost), the rest of the exiled cards go to the bottom in a random order, and if no nonland card with MV ≤ X exists the library is fully cycled to the bottom.

### Edge cases

- Cast normally for `{1}{R}{G}`: X = 3.
- Cast with a cost reduction: X is smaller (spent mana).
- Cast from the command zone with commander tax: X includes the tax.
- Cast without paying mana (another Discover/cascade): X = 0; Discover 0 only finds nonland cards with MV 0.
- Copy the spell: copy's controller discovers with X = 0.
- Discover finds a card with MV exactly X: legal (≤ X).
- Discover exiles lands first, then a valid nonland: lands go to the bottom with the rest.
- Discover exiles nonland cards with MV > X: they are skipped and go to the bottom.
- No valid card in the library: all exiled cards go to the bottom in random order; no cast/hand.
- Library becomes empty during the process: stop; bottom the exiled set.
- Discovered card has mandatory additional cost (e.g., sacrifice a creature) the player can't pay: cannot cast; put it into hand.
- Discovered card has no legal targets: cannot cast; put it into hand.
- Discovered card is an instant/sorcery on an opponent's turn: timing restrictions based on type are ignored; it can be cast.
- Discovered card is a legendary sorcery and the player controls no legendary creature/planeswalker: cannot cast; goes to hand.
- Discovered card has an X in its cost: X = 0.
- Discovered card is modal: choose modes as part of casting.
- Discovered card is a land: impossible (filtered).
- The spell is countered: no Discover.
- A "counter target triggered/activated ability" effect cannot counter Discover because it is part of the spell's resolution (not a separate trigger).
- If the spell is cast with an effect that says "you may cast it without paying its mana cost" and also "you can't cast spells this turn", the cast is illegal; the card is not cast.
- The spell is a commander and is put into the command zone instead of the graveyard after resolution; the Discover still resolved first.
- "Can be your commander" does not let it deal commander damage and does not make it a legendary creature for other effects.

### Primitives needed

- **MISSING:** `LEGENDARY_SORCERY_RESTRICTION`, `MANA_SPENT_TRACKING`, `DISCOVER`, `CAST_WITHOUT_PAYING`, `LIBRARY_TOP_EXILE` (exile-until loop), `LIBRARY_BOTTOM` (random-order bottom), `SPELL_COPY` (X = 0 for copies), `PLAY_FROM_EXILE` is not needed here (the discovered card is cast from exile or hand, not a lasting permission), but the temporary exiled set and zone moves are needed.
- **PARTIAL:** `COMMANDER_PERMISSION` (deck UI recognizes the phrase; in-game command-zone cast/restriction is missing), `STACK_PRIORITY`, `ZONE_MOVES`, `parseManaCostDetailed` for `{1}{R}{G}`.
- **EXISTS:** sorcery timing check for spells, mana pool/payment, command zone array, deck builder commander candidate detection.

### Required tests

- Cast without controlling a legendary creature/planeswalker: rejected with the legendary-sorcery reason.
- Cast while controlling a legendary creature: allowed.
- Legendary creature destroyed in response: spell still resolves and discovers.
- X = 3 for the normal cost; X = 0 for a free cast; X includes commander tax.
- Discover with X = 3 finds a 3-MV nonland, skips a 4-MV nonland, skips lands, and offers cast/hand.
- Put the rest on the bottom in a random order (not top, not shuffled with the whole library).
- Discovered card cast without paying; its own X is 0; timing restrictions based on type are ignored.
- Discovered card can't be cast (no targets / unpayable mandatory cost): goes to hand.
- Empty/no-valid library: all exiled cards bottomed, no cast/hand.
- Copy of the spell discovers with X = 0.
- Commander-zone cast with tax: X includes tax; command zone replacement on resolution.
- "Can be your commander" deck legality: the sorcery can be selected as commander.

---

## 6. Engulfing Slagwurm

- **scryfall_id:** `8aeabc4a-7b4f-4e3d-bcc7-423bb703563a`
- **Catalog:** `{5}{G}{G}`, MV 7, Creature — Wurm, colors `G`, identity `G`, rare, SOM, 7/7.
- **Oracle text (verbatim):**

```text
Whenever this creature blocks or becomes blocked by a creature, destroy that creature. You gain life equal to that creature's toughness.
```

### Required behavior

1. **Two trigger events, one per creature.**
   - **Blocks:** when Engulfing Slagwurm is declared as a blocker of one attacking creature, the ability triggers once for that attacker. (A single creature normally blocks only one attacker; effects that allow blocking multiple attackers produce one trigger per blocked attacker.)
   - **Becomes blocked:** when an attacker (Engulfing Slagwurm) is declared as attacking and one or more creatures are declared as its blockers, the ability triggers **once for each blocking creature**. Two blockers → two triggers, each referring to one blocker.
   - Each trigger goes on the stack in the declare blockers step. All triggers are put on the stack; players receive priority and can respond to each.
2. **Destroy that creature.**
   - The destroy is **not targeted**. Hexproof, shroud, protection (including protection from green/artifacts/colorless) do not prevent it; "can't be targeted" does not stop it.
   - Destruction can be replaced: indestructible prevents it; a regeneration shield replaces it (tap, remove damage, remove from combat) and the creature survives; "can't be destroyed" prevents it.
   - If the creature has left the battlefield before resolution, the destroy does nothing.
   - If the same object left and returned, the trigger refers to the old object; it does not destroy the new permanent.
   - The ability destroys the specific creature that blocked or was blocked, even if control changed in between.
3. **Gain life equal to that creature's toughness.**
   - This is part of the same resolution, after the destroy. It uses the creature's toughness:
     - If the creature is still on the battlefield (indestructible/regeneration/"can't be destroyed"), use its current toughness.
     - If the creature was destroyed by this effect or otherwise left the battlefield, use its last-known toughness (including counters and continuous modifiers at the time it left).
   - Life gain is controller-based: the player who controlled Engulfing Slagwurm when it triggered gains the life, even if the Slagwurm has since left the battlefield or changed controllers. (A triggered ability's controller is fixed at trigger time.)
   - If "that creature" no longer exists and has no last-known information (e.g., it was a phased-out/never-existent object—not applicable here), no life.
   - If the creature's toughness is negative, the amount is negative; resolve according to the life-gain rules (a negative "gain" is not a life gain; the implementation must not add negative life silently). Record and test this case.
   - Life gain is not contingent on the destroy succeeding; an indestructible creature still causes life gain.
4. **No choices, no targets.** The trigger is mandatory.

### Human and bot requirements

- **Human:** block declaration must create persistent block pairs and fire one trigger per creature. The UI must offer the destroy+life gain resolution, including edge cases (indestructible, regeneration, creature already gone). Life gain must be visible and use LKI toughness.
- **Bot:** the bot's blocking heuristic must not treat an Engulfing Slagwurm block as a normal trade: if it blocks, the attacker is destroyed and the bot gains life, so the previous "safe blocker" math is wrong. The bot must also handle being blocked by multiple creatures (multiple triggers) and must apply its own triggers when the human attacks.
- **Both:** the resolution must be independent of the source remaining on the battlefield, and the destroy must be non-targeted.

### Edge cases

- Blocks a 5/5: trigger destroys the 5/5 and gains 5 life; the 5/5 deals no damage (blockers are declared before damage).
- Becomes blocked by two creatures: two triggers; each destroys its blocker and gains that blocker's toughness.
- Blocker is indestructible: destroy does nothing; gain life equal to its current toughness.
- Blocker has a regeneration shield: destroy is replaced; blocker survives (tapped, damage removed, removed from combat); gain life equal to its toughness.
- Blocker is sacrificed/exiled in response: destroy does nothing; gain life equal to its last-known toughness.
- Blocker is returned to hand in response: it left the battlefield; LKI toughness; life gained.
- Engulfing Slagwurm is destroyed in response to its own trigger: the trigger still destroys the blocker and gains life for the Slagwurm's controller.
- Engulfing Slagwurm changes controllers after the trigger: the original controller gains the life.
- Creature put onto the battlefield blocking (not declared): no "blocks" trigger.
- Creature put onto the battlefield attacking (not declared): no "attacks"/"becomes blocked" event; if it is later blocked, that is a normal becomes-blocked event for it (not applicable to the Slagwurm's own trigger unless it is the Slagwurm).
- Blocker with protection from green/artifacts: destroy is not targeting/damage, so it is destroyed.
- Blocker with shroud/hexproof: destroyed.
- Slagwurm granted trample and all its blockers are destroyed before damage: as a trampling attacker that is still blocked, it may assign all damage to the defending player/planeswalker (trample rule); without trample it deals no damage.
- Multiple Slagwurms each trigger independently.
- First strike/double strike: the declare-blockers triggers resolve before either damage step, so the destroyed creatures deal no combat damage.
- If the blocker is a token, LKI toughness is available and life is gained; the token ceases to exist.
- If the creature is a copy with counters, use effective toughness including counters.
- If the creature's toughness was reduced to 0 or less, it would already be dead by SBA; not on the battlefield to block.

### Primitives needed

- **MISSING:** `TRIGGER_ENGINE` (blocks/becomes-blocked events, one per creature, controller-at-trigger), `COMBAT_BLOCKS` (declared pairs, multi-block), `INDESTRUCTIBLE_REGENERATION`, `LKI_TOUGHNESS`, `DESTROY_NON_TARGETED`, `COMBAT_STEPS` (triggers before damage), `SBA_ENGINE` (creature gone/lethal).
- **PARTIAL:** `LIFE_GAIN` exists as simple `gain_life`, `COMBAT_BLOCKS` heuristic only, `ZONE_EVENTS` partial.
- **EXISTS:** life total, basic destroy path (unconditional), card power/toughness fields.

### Required tests

- Block one attacker: attacker destroyed, controller gains its toughness.
- Be blocked by two creatures: two triggers, both destroyed, total life = sum of toughness.
- Indestructible blocker: survives; life gained.
- Regeneration shield: survives; life gained.
- Blocker removed in response: life gained from LKI; nothing destroyed.
- Slagwurm removed in response: trigger still resolves; controller gains life.
- Control change after trigger: original controller gains life.
- Blocker with hexproof/protection: still destroyed.
- Trample interaction: all blockers destroyed before damage; trample assigns to player.
- Token blocker: LKI toughness used.
- Negative-toughness edge: no incorrect negative life gain.

---

## 7. Wingrattle Scarecrow

- **scryfall_id:** `61c5d86e-1ce1-4386-b70f-73b24351d6ae`
- **Catalog:** `{3}`, MV 3, Artifact Creature — Scarecrow, colorless, identity colorless, common, SHM, 2/2.
- **Oracle text (verbatim):**

```text
This creature has flying as long as you control a blue creature.
This creature has persist as long as you control a black creature. (When this creature dies, if it had no -1/-1 counters on it, return it to the battlefield under its owner's control with a -1/-1 counter on it.)
```

### Required behavior

1. **Conditional flying (layer 6 static ability).**
   - While the controller of Wingrattle Scarecrow controls at least one **blue creature**, the Scarecrow has flying.
   - "Blue creature" = a creature permanent with blue in its color (color layer, including color-changing effects and color indicators). A colorless creature is not blue. A noncreature permanent that is blue does not satisfy it. A blue token creature does.
   - The condition is re-evaluated continuously; the keyword is gained and lost immediately as the condition changes. It is not locked at any point.
   - "You control" is the Scarecrow's controller. If the Scarecrow changes controllers, the condition is evaluated for the new controller and their blue creatures. The old controller's blue creatures no longer matter.
   - The ability is a static ability; it does not use the stack and cannot be responded to.
   - If the Scarecrow itself becomes blue (e.g., an effect makes it blue), it satisfies its own condition and has flying (self-referential).
2. **Conditional persist (layer 6 static ability granting a keyword).**
   - While the controller controls at least one **black creature**, the Scarecrow has persist.
   - Persist reminder/rules: "When this permanent is put into a graveyard from the battlefield, if it had no -1/-1 counters on it, return it to the battlefield under its owner's control with a -1/-1 counter on it."
   - The persist ability is granted while the condition is true. The condition is evaluated continuously; if the black creature leaves before the Scarecrow dies, the Scarecrow no longer has persist and no trigger occurs.
   - At the moment the Scarecrow dies, if it has persist (condition true) and had no -1/-1 counters, the trigger is created and goes on the stack. The trigger is independent of the source once created: it resolves even if the black creature leaves afterwards (and even if the Scarecrow's controller changes or the condition becomes false).
   - "If it had no -1/-1 counters on it" is an intervening-if checked at trigger time and at resolution, using last-known information from the battlefield. Counters cease to exist when the permanent leaves, so the check must use the counter state at death.
   - On resolution, if the condition still holds, return the card to the battlefield **under its owner's control** with one **-1/-1 counter** on it. It is a new object; it re-evaluates the "as long as" conditions based on the current board. It does not "enter" in a way that triggers enters-the-battlefield abilities? It does enter the battlefield, so ETB triggers do trigger (the return is a zone change to the battlefield). Note: the returned creature is a new object and enters with the counter.
   - If the card is a token, it cannot be returned (tokens cease to exist after leaving the battlefield); the persist trigger resolves with no effect.
   - If the -1/-1 counter is removed later (e.g., "remove a counter"), persist can return it again on a future death.
   - If the Scarecrow had a -1/-1 counter at death, persist does not return it even if the counter would be removed after death.
   - Multiple instances of persist are redundant; only one return happens.
   - Persist is a dies trigger: it does not trigger if the card is exiled, returned to hand, or otherwise leaves the battlefield without going to the graveyard.
3. **Color and layer interactions.**
   - Both conditions use the current colors (layer 5) of creatures. An effect that makes a creature blue/black until end of turn enables the keyword while it lasts.
   - The Scarecrow is colorless by default; any effect that changes its color can make it satisfy its own conditions.
   - The Scarecrow can be both blue and black; it then has flying and persist (if it is a creature and the conditions are met).
4. **No choices, no targets, no costs.** The static abilities have no choices; persist's return has no choice.

### Human and bot requirements

- **Human:** color/subtype queries must consider layer-5 color changes, and the UI should show flying/persist as conditionally active with the reason ("you control a blue creature"). The dies path must check the condition at death, apply the -1/-1 counter check with LKI, and return the card under its owner's control with a -1/-1 counter. The UI must represent -1/-1 counters separately from +1/+1 counters.
- **Bot:** the bot's combat must honor conditionally gained flying for both attack and block, and its dies handling must run persist (return under owner, with a -1/-1 counter) when the condition was met at death. The bot must evaluate colors, not just printed color identity (e.g., a creature made blue by an effect). The bot must not return tokens.
- **Both:** `persist` must not be treated as a static indestructible-like effect; it is a dies trigger. The returned creature must re-evaluate the conditions.

### Edge cases

- Control a blue creature: flying on; the blue creature dies: flying off immediately.
- Control a black creature: persist on; the black creature dies before the Scarecrow: persist off, no trigger.
- Scarecrow and the only black creature die simultaneously (e.g., combat damage): both are still on the battlefield when the death events are processed, so the condition was true; persist triggers. Verify with the SBA ordering; document the chosen behavior.
- Scarecrow dies with a -1/-1 counter: no return.
- Scarecrow dies without a -1/-1 counter: returns with one, under owner's control.
- Returned Scarecrow still has a black creature: it has persist again, but the existing -1/-1 counter prevents a second return if it dies again until the counter is removed.
- Remove the -1/-1 counter: persist can return it again.
- Token copy of the Scarecrow dies: persist cannot return a token.
- Scarecrow is returned by persist: it enters the battlefield, so ETB triggers fire (including its own? It has no ETB).
- Scarecrow is exiled instead of dying: no persist.
- An effect makes the Scarecrow itself black: it satisfies its own persist condition.
- An effect makes it blue: it gains flying from itself.
- Control changes: conditions re-evaluate for the new controller.
- Color-changing effect ends before death: the condition may turn off.
- Two Scarecrows: each independent; each can return itself.
- Persist returns the card under its **owner's** control, even if it was controlled by another player when it died.
- The returned creature is a new object: prior +1/+1 counters, Auras, Equipment attachments, and marked damage do not carry over (except the new -1/-1 counter).
- "Dies" vs. "leaves the battlefield": only battlefield→graveyard triggers persist.

### Primitives needed

- **MISSING:** `CONDITIONAL_STATIC_KEYWORDS` (layer-6 conditional, continuously re-evaluated, self-referential), `KEYWORD_PERSIST`, `TYPED_COUNTERS` (separate -1/-1 counters), `SBA_ENGINE` (0 toughness from -1/-1; counter removal), `CONTINUOUS_LAYERS` (color layer 5 + ability layer 6), `ETB_DIES_TRIGGERS` (dies with intervening-if and LKI), `ZONE_MOVE` return-under-owner.
- **PARTIAL:** `KEYWORD_FLYING` (bot heuristic), `cardHasKeyword` (reads keywords but not conditional grants), `COLOR` data (printed colors only; no color-changing layer).
- **EXISTS:** power/toughness, basic zone arrays, life.

### Required tests

- Blue creature present: flying; remove it: flying lost immediately.
- Black creature present: persist; remove it before death: no return.
- Die with no -1/-1 counter: return under owner's control with a -1/-1 counter.
- Die with a -1/-1 counter: no return.
- Remove the -1/-1 counter, die again: return again.
- Token copy: no return.
- Exiled instead of dying: no return.
- Scarecrow made blue/black by an effect: self-satisfies flying/persist.
- Simultaneous death with the only black creature: verify trigger.
- Control change: conditions follow the controller.
- Color-changing effect expiring turns the keyword off.
- Returned creature is a new object (no carried counters/equipment/auras).

---

## 8. Goblin Chainwhirler

- **scryfall_id:** `8bdb2883-3cfd-4fb0-9f99-6a57277f7fe4`
- **Catalog:** `{R}{R}{R}`, MV 3, Creature — Goblin Warrior, colors `R`, identity `R`, rare, DOM, 3/3.
- **Oracle text (verbatim):**

```text
First strike
When this creature enters, it deals 1 damage to each opponent and each creature and planeswalker they control.
```

### Required behavior

1. **First strike.** Deals combat damage in the first combat damage step; survives to deal/take regular damage only if it survives.
2. **Enters-the-battlefield trigger.**
   - Triggers whenever Goblin Chainwhirler enters the battlefield, by any path: cast, reanimation, blink, token copy, "put onto the battlefield", etc. It triggers once per entry.
   - The trigger goes on the stack. Players may respond before it resolves; if the source leaves the battlefield, the trigger still resolves (source-independent; use LKI for the source's characteristics where needed).
   - "each opponent": every opponent of the controller. In a two-player game that is the single other player. In multiplayer, all opponents (not the controller, not teammates). In Two-Headed Giant, "each opponent" means each player on the opposing team.
   - "each creature and planeswalker they control": every creature and every planeswalker controlled by each opponent at resolution. This is a single set of permanents that are creatures or planeswalkers; a permanent that is both is dealt 1 damage once, not twice.
   - Damage is dealt simultaneously to all recipients: each opponent (as a player) and each qualifying permanent. It is not targeted. Hexproof/shroud do not stop it; protection and damage prevention do.
   - Damage source is Goblin Chainwhirler. For protection, use the source's characteristics (red, Goblin, Warrior, creature, artifact? no) as it last existed. Protection from red / from Goblins / from creatures prevents the damage to that recipient.
   - Lifelink: if Goblin Chainwhirler has lifelink when the damage is dealt (printed? it doesn't; it can be granted), its controller gains that much life for damage dealt to each recipient. Deathtouch: if granted, any amount of damage is lethal.
   - Damage to a player causes life loss (subject to replacement/prevention). Damage to a creature marks damage; lethal damage destroys as SBA. Damage to a planeswalker removes that many loyalty counters; 0 loyalty is put into the graveyard as SBA.
   - Battles are not damaged (not creatures or planeswalkers).
   - The trigger is mandatory; no choices, no targets.
3. **No other abilities.**

### Human and bot requirements

- **Human:** the ETB trigger must be offered/auto-resolved with a clear list of recipients; the UI must handle multiple opponents and apply damage, protection/prevention, lifelink, deathtouch, indestructible, creature death and planeswalker loyalty loss. The board must show damage/loyalty changes and logs.
- **Bot:** the bot must run the same ETB for its own Chainwhirler (hitting the human and the human's creatures/planeswalkers) and must handle an opponent's Chainwhirler hitting it. The bot's combat must implement first strike for the 3/3.
- **Both:** damage must be simultaneous and non-targeted; "each opponent" must be a real opponent set, not a single hardcoded rival; planeswalkers must lose loyalty counters and die at 0; creatures at lethal damage die after the trigger.

### Edge cases

- Two-player game: 1 damage to the opponent and to each of their creatures/planeswalkers.
- Multiplayer: every opponent and their creatures/planeswalkers; the controller's own permanents are untouched.
- 2HG: both opposing players and their permanents; the teammate is not an opponent.
- A permanent that is both a creature and a planeswalker: 1 damage once.
- Planeswalker with 1 loyalty: loses 1, dies as SBA.
- Creature with 1 toughness: dies; indestructible creature with 1 toughness survives with 1 damage marked.
- Protection from red (or from Goblins/creatures): damage prevented.
- "Prevent all damage" effect: prevented.
- Hexproof/shroud creature: damaged (no targeting).
- Lifelink granted before resolution: controller gains life equal to total damage dealt.
- Deathtouch granted: any damaged creature is destroyed (unless indestructible/protection).
- Chainwhirler destroyed in response to its own trigger: the trigger still deals damage; use LKI for protection/source characteristics.
- Chainwhirler blinked repeatedly: each entry triggers.
- Token copy enters: triggers.
- Trigger countered (e.g., Stifle): no damage.
- Opponent controls no permanents: they still take 1.
- Player at 1 life: loses 1, loses the game as SBA.
- Damage cannot be redirected to a planeswalker from the player (it is already separate); no "redirect" choices.
- Multiple Chainwhirlers entering simultaneously: each triggers separately; damage is dealt per trigger.
- Phased-out permanents: not on the battlefield, not damaged.
- A creature that enters after the trigger but before resolution: it is on the battlefield at resolution, so it is dealt 1 (the set is evaluated at resolution).

### Primitives needed

- **MISSING:** `TRIGGER_ENGINE` (ETB, source-independent), `MASS_DAMAGE`, `COMBAT_DAMAGE_EVENTS` (per-recipient records), `DAMAGE_PREVENTION_PROTECTION`, `INDESTRUCTIBLE_REGENERATION`, `PLANESWALKER_LOYALTY_DAMAGE` (separate loyalty), `MULTIPLAYER_OPPONENTS`, `LIFELINK` for non-combat, `COMBAT_STEPS` (first strike), `SBA_ENGINE`.
- **PARTIAL:** `parseCardEffects` sees a damage number but has no recipient set; `Show.tsx` has a single-target damage handler; `PLANESWALKER_LOYALTY_DAMAGE` is approximated via scalar counters; `LIFELINK` combat aggregate.
- **EXISTS:** life totals, opponent array, basic damage/destroy path, keyword parsing.

### Required tests

- ETB in a two-player game: opponent loses 1; each of their creatures/planeswalkers takes 1.
- Multiplayer/2HG: all opponents affected; teammate/controller not affected.
- Creature+planeswalker permanent: 1 damage once.
- 1-loyalty planeswalker dies; 1-toughness creature dies; indestructible survives.
- Protection from red / prevention stops the damage; hexproof does not.
- Granted lifelink: life gained for all damage dealt.
- Granted deathtouch: damaged creatures destroyed.
- Source destroyed in response: damage still dealt.
- Token copy/blink: each entry triggers.
- Trigger countered: no damage.
- First-strike combat behavior.

---

## 9. Arcbound Wanderer

- **scryfall_id:** `fdb48b77-9d25-47b0-8d3b-bf52b8db23e8`
- **Catalog:** `{6}`, MV 6, Artifact Creature — Golem, colorless, identity colorless, common, MMA, 0/0.
- **Oracle text (verbatim):**

```text
Modular—Sunburst (This creature enters with a +1/+1 counter on it for each color of mana spent to cast it. When it dies, you may put its +1/+1 counters on target artifact creature.)
```

### Required behavior

1. **Enters-with-counters replacement (Sunburst).**
   - This is a replacement effect that modifies how Arcbound Wanderer enters the battlefield. It enters with one +1/+1 counter for **each distinct color** of mana spent to cast it.
   - Count distinct colors, not total colored mana: paying `{W}{W}` is one color → one counter; `{W}{U}` is two colors → two counters; `{G}{G}{G}{G}{G}{G}` is one color → one counter.
   - "Mana spent" is the actual mana paid to cast the spell, after cost reductions/increases and including commander tax (not a commander here). Generic mana paid with colored mana counts by the color used. Mana from any source counts by its color.
   - If no mana was spent (cast without paying, e.g., via Discover/cascade), zero colors → zero counters.
   - If the spell was put onto the battlefield without being cast (reanimation, "put onto the battlefield"), zero counters.
   - If the permanent is a token copy, it was not cast; zero counters.
   - If a copy of the card is cast (a copy of a spell), the copy was not cast with mana; zero counters? A copy of a spell is not cast, and no mana was spent; zero.
   - The counters are placed as part of entering; this is a replacement effect, not a triggered ability. It does not use the stack and cannot be responded to.
   - Other "enters with additional counters" effects combine; "can't have counters" prevents them.
   - Base P/T is 0/0. With N counters it is N/N. With zero counters it is 0/0 and is put into the graveyard by state-based actions immediately after entering (before any player receives priority), which triggers the death ability below.
   - If an effect doubles counters as it enters (e.g., a Doubling Season analogue), the number is adjusted by that replacement effect; the audit requires explicit handling, but the base rule is one per distinct color.
2. **Modular death trigger.**
   - "When it dies, you may put its +1/+1 counters on target artifact creature."
   - Triggers when Arcbound Wanderer is put into a graveyard from the battlefield for any reason: destroyed, sacrificed, 0 toughness SBA, legend rule, etc. It does **not** trigger if it is exiled or otherwise leaves without going to the graveyard.
   - The trigger goes on the stack after state-based actions. "You may" is optional; you can decline. If you choose to use it, you must choose a target artifact creature.
   - Target: any artifact creature on the battlefield (any controller, including an opponent's). It must be an artifact creature at the time targets are chosen and at resolution; if it is no longer an artifact creature or has left the battlefield, the ability is countered/fizzles (no counters moved).
   - Targeting is subject to shroud/hexproof/protection: shroud prevents all targeting; hexproof prevents opponents of the target's controller from targeting; protection from artifacts or from colorless (or from the source's qualities) can prevent targeting by this ability.
   - If there are no legal artifact creature targets when the trigger would be put on the stack, the ability is not put on the stack (it has no legal target).
   - On resolution, put **all** +1/+1 counters that were on Arcbound Wanderer as it last existed onto the target. Use last-known information: counters added by other effects while it was on the battlefield are included. Only +1/+1 counters move; -1/-1 and other counters do not and cease to exist.
   - If it had zero +1/+1 counters, the ability can still target an artifact creature and moves zero counters (no effect), or you may decline. If no artifact creature exists, no trigger.
   - The target receives the counters; if the target is a 0/0 creature, the counters may keep it alive (it would have died earlier if it were already 0/0 with no counters; timing matters only for the recipient's existing state).
   - If the target is also Arcbound Wanderer? It is in the graveyard, so not a legal battlefield target; a different Arcbound Wanderer could be targeted.
   - If the trigger is copied, each copy moves the counters? Copying a triggered ability copies its targets and effect; the source's counters are LKI. Multiple copies would each try to move the same counters (the counters no longer exist on the source); the rules for copies of abilities that move counters from a source that has left should be handled consistently (typically the counters are only on the source as LKI; each copy would put that many counters, which is a known edge). This is exotic; document it.
3. **Type line.** Artifact Creature — Golem; colorless. It is an artifact creature for the death trigger's target (other copies) and for artifact/creature interactions.

### Human and bot requirements

- **Human:** mana payment must record the colors actually spent, and the enter event must place the correct number of +1/+1 counters (0..5). The UI must show the counters and handle the immediate 0/0 death. The death trigger must offer an optional target artifact creature, respect hexproof/shroud/protection, and move all +1/+1 counters. The UI must distinguish +1/+1 from other counters.
- **Bot:** the bot must compute the same distinct-color count from its payment (it currently pays by total mana, so the payment path must be color-aware for this card). The bot must choose a reasonable artifact creature target or decline, and must handle its own 0/0 immediate death. The bot's post-death counter move must update P/T.
- **Both:** casting without mana, reanimation, tokens and copies must produce zero counters and the immediate death path; the death trigger must use LKI counters.

### Edge cases

- Paid `{W}{W}`: 1 counter → 1/1.
- Paid `{W}{U}`: 2 counters → 2/2.
- Paid six green mana for `{6}`: 1 counter → 1/1 (generic paid with one color).
- Paid six colorless (e.g., from a colorless source): 0 counters → 0/0 → dies immediately; death trigger with 0 counters.
- Cast without paying (Discover/cascade): 0 counters → dies immediately.
- Reanimated/put onto the battlefield: 0 counters → dies immediately.
- Token copy: 0 counters → dies immediately.
- Cost reduced to zero and no mana spent: 0 counters.
- Cost increased: count distinct colors among all mana spent.
- Phyrexian mana paid with life: no mana spent for that symbol; counts as no color.
- Counters from another effect (e.g., "each creature you control enters with an additional +1/+1 counter"): combined; all are +1/+1 and all move on death.
- Death with zero counters: trigger can target or be declined; moves zero.
- Death with no artifact creature on the battlefield: no trigger (no legal target).
- Target artifact creature gains hexproof before resolution: fizzles.
- Target stops being an artifact (e.g., loses artifact type): fizzles.
- Target is an opponent's artifact creature: legal; they get the counters.
- Target has protection from colorless/artifacts: cannot be targeted.
- Exiled instead of dying: no trigger.
- Dies during a board wipe with all artifact creatures: no legal target; no counters moved.
- Dies as a 0/0 from SBA: trigger still happens (it died).
- Multiple Arcbound Wanderers: each dies, each triggers; each moves its own counters.
- Doubling counters on entry: explicit replacement interaction.

### Primitives needed

- **MISSING:** `SUNBURST` (distinct colors of mana spent as an enters replacement), `MANA_SPENT_TRACKING` (colors and amount, including zero-mana casts), `MODULAR` (optional death trigger, all +1/+1 counters to target artifact creature), `TYPED_COUNTERS` (separate +1/+1 vs. -1/-1), `TARGET_SELECTOR` (artifact creature, hexproof/shroud/protection), `ETB_DIES_TRIGGERS` (dies, LKI), `SBA_ENGINE` (0/0 immediate death), `REPLACEMENT_EFFECTS` (enters with counters), `ZONE_EVENTS`.
- **PARTIAL:** `parseManaCostDetailed`/payment (no per-spell color spend record), `TOKEN_DEFINITION`/copy handling, `TARGET_SELECTOR` (permanent-only, no artifact-creature-specific path).
- **EXISTS:** mana payment, counters (scalar), power/toughness fields, graveyard/zone arrays.

### Required tests

- Pay one color: 1 counter.
- Pay two colors: 2 counters.
- Pay six mana of one color: 1 counter.
- Pay colorless only: 0 counters → immediate death.
- Cast without paying / reanimate / token copy: 0 counters → immediate death.
- Cost reduction to zero: 0 counters.
- Death with counters and a legal artifact creature: all +1/+1 counters move.
- Death with no artifact creature: no trigger.
- Target gains hexproof / loses artifact type: fizzle.
- Target is an opponent's artifact creature: legal.
- Exiled instead of dying: no trigger.
- Multiple copies/chained deaths.
- LKI counters include counters from other effects.

---

## 10. Junk Jet

- **scryfall_id:** `2397c9b8-3974-48b8-94bd-f05f2e20750c`
- **Catalog:** `{1}{R}`, MV 2, Artifact — Equipment, colors `R`, identity `R`, rare, PIP.
- **Oracle text (verbatim):**

```text
When this Equipment enters, create a Junk token. (It's an artifact with "{T}, Sacrifice this token: Exile the top card of your library. You may play that card this turn. Activate only as a sorcery.")
{3}, Sacrifice another artifact: Double equipped creature's power until end of turn.
Equip {1}
```

### Required behavior

1. **Enters-the-battlefield trigger — create a Junk token.**
   - Triggers whenever Junk Jet enters the battlefield (cast, reanimation, blink, token copy). Uses the stack; can be countered. If Junk Jet leaves in response, the trigger still creates the token (source-independent).
   - Creates **one** Junk token under the controller's control. Junk token definition:
     - Artifact, colorless, no creature type, no P/T, no other types. Name "Junk".
     - It has the activated ability: `{T}, Sacrifice this token: Exile the top card of your library. You may play that card this turn. Activate only as a sorcery.`
     - Tokens cease to exist when they leave the battlefield (including when sacrificed).
   - The token is not a creature, so it has no summoning sickness and can use `{T}` the turn it enters.
   - The token's ability (full rules below) is part of the token's copiable characteristics; a copy of the token has it.
2. **Junk token activated ability.**
   - Costs: `{T}` and **sacrifice this token** (both paid at activation). The token must be untapped to pay `{T}`; it is then sacrificed. The token is not on the battlefield when the ability resolves; the ability still resolves.
   - Timing: "Activate only as a sorcery" — controller's main phase, controller's turn, empty stack, priority. It uses the stack; it can be countered (in which case the token is already gone and no card is exiled).
   - On resolution: exile the top card of the controller's library. If the library is empty, nothing is exiled (the ability still resolved; the token was wasted).
   - Then the controller may **play** that card **this turn**. "Play" includes playing a land or casting a spell:
     - The card remains in exile; the permission is a play-from-exile permission until end of turn.
     - Playing it obeys all normal rules: timing (sorceries only in main phase, etc.), land-drop limit, targets, modes, additional costs, color requirements. It is not a "cast without paying" effect.
     - If the card is a land and the player has already used their land drop, it cannot be played. If a land-drop is available, playing it uses the drop.
     - If the card is an instant, it can be cast at any time the player could cast an instant later that turn, paying its costs.
     - If the player does not play it, it remains exiled after the turn ends; the permission expires.
     - If the card moves to another zone, the permission no longer applies.
     - If multiple Junk tokens grant permission for the same card (impossible unless the same card is somehow exiled twice), each permission applies but the card can only be played once.
   - If the ability is copied, the copy does not require the sacrifice; the copy's controller exiles the top card and gains the play permission for that card.
3. **Power-doubling activated ability.**
   - Cost: `{3}` generic plus **sacrifice another artifact** (an artifact other than Junk Jet itself, controlled by the activator). Paid at activation: the artifact is sacrificed immediately; the ability still resolves if countered or if Junk Jet leaves.
   - "Another artifact" excludes Junk Jet's own permanent. It can be any other artifact, including an artifact creature, a Treasure, a Junk token, or another Equipment. If the only artifact is Junk Jet, the ability cannot be activated.
   - Timing: no restriction; instant speed, any time the controller has priority, uses the stack. It can be activated during combat (before/after blockers, before damage) and repeatedly as long as artifacts are available.
   - On resolution: "Double equipped creature's power until end of turn." "Equipped creature" is the creature Junk Jet is attached to at resolution.
     - If Junk Jet is attached to a creature, that creature's power is doubled until end of turn. This is a layer-7c continuous effect with a duration; the effect is created on that creature and persists until end of turn even if Junk Jet later becomes unattached or leaves the battlefield.
     - If Junk Jet is not attached to a creature at resolution (including because the equipped creature left or because the equipped creature itself was sacrificed as the cost), the ability resolves and does nothing.
     - The doubling doubles the creature's **effective power** at the time the effect applies, including counters, other boosts, equipment and layer-7c effects. Multiple doublings multiply: two activations → ×4; n activations → ×2^n, subject to timestamp ordering with other modifiers.
     - Negative power doubles to a more negative value; 0 stays 0. The effect does not change toughness, so power may exceed toughness.
     - If the creature's power is defined by a characteristic-defining ability (e.g., `*`), use its current value.
     - The effect is not a counter and does not interact with proliferate. It expires in cleanup.
   - It does not target; hexproof/shroud/protection (including protection from artifacts) do not stop it (the ability has no target and deals no damage).
4. **Equip `{1}`.**
   - Activated ability: `{1}`: attach Junk Jet to **target creature you control**. Sorcery timing: controller's main phase, controller's turn, empty stack. Uses the stack.
   - The target must be a creature you control at activation and at resolution. If it is no longer a legal target (left the battlefield, changed controller, stopped being a creature), the ability is countered and Junk Jet does not attach (it remains where it was / unattached).
   - Shroud on the target prevents you from targeting it (even your own). Hexproof on your own creature does **not** prevent you from equipping it (hexproof stops opponents). Protection from artifacts prevents attaching Junk Jet to that creature.
   - Equipping to the same creature is legal (no-op attach). Equipping to a new creature moves Junk Jet; an Equipment can be attached to only one creature.
   - If the equipped creature leaves the battlefield, Junk Jet becomes unattached (state-based action) and stays on the battlefield. If Junk Jet leaves, it detaches.
   - If Junk Jet is also a creature (animated), it cannot equip itself (a permanent can't be attached to itself), but it can equip another creature.
5. **Junk Jet as an artifact.** It can be destroyed, sacrificed (but not to its own "another artifact" cost), exiled, etc. It is not a creature, so it takes no combat damage and cannot attack/block.

### Human and bot requirements

- **Human:** the ETB must create a token with the full Junk ability (not a generic Treasure). The token's ability must be activatable, must consume the token as a cost, must exile the top card, and must create a real play-from-exile permission with a visible deadline and normal timing/cost checks. The power-doubling ability must require sacrificing a different artifact, must resolve against the currently equipped creature, and must create a layer-7c doubling effect. Equip must use the existing equipment flow (target creature you control, sorcery timing, illegal-target fizzle, unattach on leave).
- **Bot:** the bot must create and use the Junk token (activate it for a card when profitable), must be able to sacrifice another artifact to double its equipped creature's power, and must use the doubling before combat damage. The bot must not activate the doubling with no legal sacrifice, must not apply the doubling when no creature is equipped, and must equip only its own creatures. The bot must handle play-from-exile with normal costs/timing.
- **Both:** all costs are paid at activation (sacrifice cannot be undone), the doubled power interacts with counters/other modifiers, and the token / doubled effects are cleaned up correctly.

### Edge cases

- ETB trigger countered: no Junk token.
- Junk Jet destroyed in response to its ETB: token still created.
- Junk token ability: token tapped then sacrificed; ability resolves; top card exiled; if the library is empty, nothing exiled.
- Junk token ability countered: token gone, no card exiled.
- Junk token already tapped: cannot activate (`{T}` impossible). An untapped noncreature token can activate the turn it enters.
- Exiled card is a land and the player has no land drop: cannot play it.
- Exiled card is a land and a drop is available: playing it uses the drop.
- Exiled card is an instant: can be cast later in the turn at instant timing, paying costs.
- Exiled card is not played: remains exiled after the turn; permission expires.
- Exiled card moves zones: permission ends.
- Junk token copied: the copy has the ability.
- Power doubling with no equipped creature (unattached, equipped creature left, or the equipped creature was the sacrificed artifact): no effect.
- Sacrifice the equipped creature as the "another artifact" cost: legal; at resolution nothing is equipped, so no doubling.
- Junk Jet unattached at activation but attached at resolution? Attaching is sorcery-speed and the ability is instant-speed; another effect could attach in between; use the state at resolution.
- Multiple doublings: ×2, ×4, ×8; timestamp ordering with other power effects.
- Negative or 0 power: no clamping to 0 for negative; 0 stays 0.
- Power > toughness after doubling: legal; combat uses power for damage and toughness for survival.
- Doubling applies to the creature even if Junk Jet later moves or leaves (effect already created).
- Creature leaves and returns: new object, no doubling.
- Equip target becomes illegal: no attach; Junk Jet stays.
- Equip to a shroud creature: illegal. Equip to your own hexproof creature: legal. Equip to a protection-from-artifacts creature: illegal.
- Equipping a creature you don't control: illegal (equip requires "you control").
- Junk Jet animated into a creature: cannot equip itself.
- Sacrificing an artifact creature as the doubling cost: triggers its dies/sacrifice triggers.
- Sacrificing a token: it ceases to exist after sacrifice.
- The Junk token can be sacrificed to Junk Jet's "another artifact" cost (it is an artifact other than Junk Jet).
- The Junk token itself cannot be used for the Junk token's ability if tapped.
- "Double equipped creature's power" is not a targeted ability; protection/hexproof/shroud do not stop it.
- If the equipped creature is also a planeswalker? Equipment can't attach to a noncreature planeswalker unless it's also a creature; if it is a creature planeswalker, doubling its power is fine.
- Damage/prevention: doubling is not damage.

### Primitives needed

- **MISSING:** `TOKEN_DEFINITION` with an embedded activated ability, `ACTIVATED_ABILITY_ENGINE` (tap+sacrifice cost; separate artifact-sacrifice cost), `SACRIFICE_AS_COST` with "another" exclusion, `PLAY_FROM_EXILE` (until end of turn, normal timing/costs, land-drop interaction), `LIBRARY_TOP_EXILE`, `DOUBLE_POWER_EOT` (layer 7c multiplier, negative/zero, timestamp ordering, effect on the creature), `CONTINUOUS_LAYERS`, `STACK_PRIORITY`.
- **PARTIAL:** `EQUIPMENT_ATTACH` (exists for the fixed equip flow; needs protection and control-change coverage), `TOKEN_DEFINITION` (only Treasure/Spirit Soldier; needs arbitrary artifact token with an ability), `SACRIFICE_AS_COST` (source sacrifice only), `ZONE_EVENTS` (sacrifice/dies triggers), `parseManaCostDetailed` for `{1}`/`{3}`.
- **EXISTS:** equipment map/attached state, artifact type checks, mana pool, graveyard/exile arrays, `cleanEquippedMap` for unattach on removal.

### Required tests

- ETB creates a Junk token with the activated ability; trigger countered → no token.
- Junk token ability: tap+sacrifice, exile top, play permission; empty library; ability countered.
- Play-from-exile: land with/without a land drop; instant later in the turn; not played → stays exiled.
- Doubling: no equipped creature → no effect; equipped creature → ×2; two activations → ×4; negative/zero power; creature leaves/returns.
- Sacrifice cost: another artifact required; Junk Jet itself excluded; equipped creature as the sacrifice; token sacrifice; dies triggers.
- Equip: sorcery timing; illegal target fizzle; shroud vs. own hexproof; protection from artifacts; unattach on leave; re-equip; animated Junk Jet cannot self-equip.
- End-of-turn cleanup of the doubling.
- Bot: uses the Junk token and the doubling; refuses illegal activations.

---

## Summary of coverage

| # | Card | scryfall_id | Rows | Key missing systems |
| --- | --- | --- | --- | --- |
| 1 | Yew Spirit | `b9320432-4f89-4363-91e6-2e740535cc2e` | 571 | Activated abilities, layers 7c with resolution-locked X, stack priority |
| 2 | Cosmic Spider-Man | `f82f4013-7308-4917-9042-19a5909f2134` | 572 | Trigger engine, layer-6 EOT grant, first strike/trample/flying/lifelink, changeling |
| 3 | Torrent Elemental | `dc4850e4-acb9-458d-952f-b3952cab2a5b` | 573 | Attacks trigger, mass tap, activate-from-exile, hybrid mana, sorcery timing |
| 4 | Barkform Harvester | `f77049a6-0f22-415b-bc89-20bcb32accf6` | 574 | Changeling, graveyard card targeting, library bottom, CR 400.3 |
| 5 | Ashaya's Enduring Bond | `16b6c397-6843-4a8c-86c7-9dadaa51a1c9` | 575 | Legendary-sorcery restriction, mana-spent tracking, discover, free cast, commander permission |
| 6 | Engulfing Slagwurm | `8aeabc4a-7b4f-4e3d-bcc7-423bb703563a` | 576 | Block/becomes-blocked triggers, non-targeted destroy, LKI toughness, regeneration |
| 7 | Wingrattle Scarecrow | `61c5d86e-1ce1-4386-b70f-73b24351d6ae` | 577 | Conditional static keywords, color layer, persist, typed counters, dies triggers |
| 8 | Goblin Chainwhirler | `8bdb2883-3cfd-4fb0-9f99-6a57277f7fe4` | 578 | ETB trigger, mass damage, protection/prevention, planeswalker loyalty, first strike |
| 9 | Arcbound Wanderer | `fdb48b77-9d25-47b0-8d3b-bf52b8db23e8` | 579 | Sunburst, mana colors spent, modular death trigger, typed counters, SBA |
| 10 | Junk Jet | `2397c9b8-3974-48b8-94bd-f05f2e20750c` | 580 | Token with ability, play-from-exile, sacrifice cost, double power EOT, equip |

All ten cards require the `TRIGGER_ENGINE`, `CONTINUOUS_LAYERS`, `EFFECTIVE_PT`, `TYPED_COUNTERS`, `STACK_PRIORITY`
and `SBA_ENGINE` foundations before any of them can be verified. No card in this slice is close to complete under
the current implementation; each row should remain `pending`/`audited` until those foundations and the card-specific
behaviors above exist and have behavior tests in both seats.
