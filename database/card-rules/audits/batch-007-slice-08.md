# Batch 007 — slice 08 (rows 671–680)

Read-only rules audit. No application code was changed and no `coverage.csv`
status was edited. Every row below was `pending` before and after this audit;
`pending` means "no complete verification recorded", not "unsupported".

- Source rows: `database/card-rules/coverage.csv`, data rows 671–680
  (1-based, header excluded; CSV lines 672–681, all batch 7).
- Catalog: `storage/app/database.sqlite` (`cards` table), read via
  `node:sqlite` in read-only mode, matched on the full `scryfall_id`.
- Card count: 10. All ten rows resolved to exactly one catalog row each.
- Oracle text below is copied verbatim from the catalog.
- Goal: every ability, trigger, static effect, choice and edge case needed for
  100% rules support in both the human seat and the bot seat.

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this
  card needs.
- **MISSING** — no implementation exists.

Existing building blocks inspected: `resources/js/lib/mtgRules.ts`,
`resources/js/lib/botEngine.ts`, `resources/js/lib/cardRules/*`,
`resources/js/types/mtg.ts`, `resources/js/components/tabletop/ScryModal.tsx`,
and the tabletop state in `resources/js/pages/Tables/Show.tsx`.

Current engine shape (relevant to every card below):

- Zones are flat arrays (`library`, `hand`, `battlefield`, `graveyard`, `exile`,
  `commandZone`). Moves are ad-hoc `setState` calls, not event objects.
- `TabletopCardItem` is `{ uid, card, finish, tapped, counters: number,
  summoningSick? }`. There is **no owner/controller field**, no named-counter
  map, no attachment record, and `counters` is overloaded as +1/+1 counters and
  as planeswalker loyalty.
- There is a manual `stack` array, but no priority passing, no APNAP ordering,
  no automatic trigger collection, and no trigger objects. `parsePhaseTriggers`
  is display-only and covers upkeep/end only.
- P/T is inline `printed + scalar counters`. There is no layer system, no
  continuous-effect registry, no timestamps/dependencies, no duration tracking.
- `cardHasKeyword` matches the `keywords` column or a keyword at the start of an
  Oracle line. It does not match a keyword granted mid-sentence
  ("Equipped creature has intimidate", "Treefolk you control have vigilance").
- `getTargetingSpec` is spell-only, permanent-only, one mandatory target, and
  knows only destroy/exile/bounce/damage.
- `parseCardEffects` is a text scan, not trigger-aware: it will pull "draw a
  card", "create a Treasure token", or "destroy all creatures" out of triggered
  abilities as if they were immediate effects.
- The bot is a heuristic (`defendAgainst`, `runCombat`) over aggregate
  power/toughness; it has no block pairs, no per-damage events, no first-strike
  step, no trample assignment, no protection, no menace/intimidate, and no
  trigger stack. It reads `deathtouch` and `lifelink` only as heuristics.
- There is a six-color mana pool, but it empties at phase changes and there is no
  per-spell record of mana actually spent.

---

## Shared primitive catalog (this slice)

| ID | Primitive | Status | Current state |
| --- | --- | --- | --- |
| `TRIGGER_ENGINE` | Generic triggered abilities: event subscription, trigger-to-stack, APNAP ordering, intervening-if checked at trigger and resolution, source-independent resolution, last-known information, "attacks"/"dies"/"enters" | MISSING | Only The Great Henge's entry helper and a display-only `parsePhaseTriggers`. No event bus. |
| `STACK_PRIORITY` | Priority passing, responses, activated/triggered abilities using the stack, copying and countering | PARTIAL | A manual `stack` array with resolve/counter buttons; the human resolves by hand; bots never use it. |
| `ACTIVATED_ABILITY_ENGINE` | Arbitrary activated abilities (non-tap, sacrifice/discard/exile costs), repeatable activation, legality and resolution | PARTIAL | Fixed mana abilities, chosen/filtered mana, land-search and equipment exist as narrow modules. No general activated ability. |
| `CONTINUOUS_LAYERS` | Layers (CR 613): type (3), color (5), ability (6), P/T (7b/7c/7d), timestamps, dependencies, durations | MISSING | Abilities/colors/types are read from printed data only; P/T is base + scalar counters. |
| `EFFECTIVE_PT` | Effective power/toughness through all layers, counters, conditional bonuses, negative values | PARTIAL | `getEffectiveCreaturePower` adds one scalar counter value only. |
| `TYPED_COUNTERS` | Independent +1/+1, -1/-1, loyalty, charge and other counters; counter removal; LKI counter values | MISSING | A single `counters` number is overloaded. |
| `SBA_ENGINE` | State-based actions with priority: 0/negative toughness, lethal marked damage, planeswalker 0 loyalty, legend rule, unattach Equipment, draw from empty library, life ≤ 0 | MISSING | Death is approximated per damage handler; no SBA pass. |
| `ZONE_EVENTS` | Enters/leaves/dies/exiles/discards/casts/attacks/damage events with source identity and origin zone | PARTIAL | Zones are arrays mutated ad hoc. |
| `OWNER_CONTROLLER` | Owner vs. controller on every card/permanent, control changes, CR 400.3 owner-zone redirect | MISSING | `TabletopCardItem` has no owner/controller field. |
| `COMBAT_BLOCKS` | Declared attackers/blockers, block pairs, per-blocker events, multi-block, remove-from-combat | PARTIAL | Bot blocking is a heuristic; no persistent pairs. |
| `COMBAT_DAMAGE_EVENTS` | One record per damage event (source, recipient, amount, combat flag, simultaneity); "combat damage to a player" events | MISSING | Combat resolves as aggregate numbers. |
| `COMBAT_STEPS` | First-strike and regular damage steps, double strike | MISSING | One aggregate damage pass. |
| `COMBAT_TRAMPLE` | Trample damage assignment over blockers, excess to player/planeswalker, deathtouch interaction | MISSING | Trample is only a string keyword. |
| `COMBAT_EVASION` | Flying, reach, menace, intimidate in attack/block legality for both seats | PARTIAL | `cardHasKeyword` reads keywords; the bot has a flying heuristic only. |
| `KEYWORD_FLYING` | Flying evasion both seats | PARTIAL | Bot heuristic only; human path does not enforce it. |
| `KEYWORD_VIGILANCE` | Attacking does not tap; grantable and conditional | PARTIAL | `doesAttackTapCard` reads the printed keyword; no grant. |
| `KEYWORD_TRAMPLE` | Functional trample | MISSING | String only. |
| `KEYWORD_DEATHTOUCH` | Any damage to a creature is lethal in every damage path | PARTIAL | Bot heuristic in `defendAgainst`; human path lacks it. |
| `KEYWORD_MENACE` | "Can't be blocked except by two or more creatures" enforcement | MISSING | Keyword string only. |
| `KEYWORD_INTIMIDATE` | "Can't be blocked except by artifact creatures and/or creatures that share a color with it" | MISSING | Not parsed or enforced. |
| `KEYWORD_GRANT` | Layer-6 grant of an arbitrary keyword/ability to a set of permanents, continuously re-evaluated | PARTIAL | Equipment module grants only haste/shroud/hexproof from fixed wording. |
| `CONDITIONAL_STATIC_PT` | "Gets +X/+X as long as [condition]" static 7c bonus, continuously re-evaluated | MISSING | No conditional continuous effects. |
| `GRAVEYARD_COUNT` | Live count of cards in a player's graveyard for threshold-style conditions | MISSING | Graveyard is an array but no condition evaluator. |
| `MASS_DAMAGE` | Deal damage simultaneously to each creature and each player (no targeting), with protection/prevention | MISSING | Only single-target damage exists. |
| `MASS_DESTROY` | Destroy all creatures (optionally excluding the source), non-targeted, with indestructible/regeneration | MISSING | Destruction is unconditional single-permanent removal. |
| `MASS_RETURN_GY` | Each player returns all creature cards from their graveyard to the battlefield simultaneously | MISSING | No mass reanimation. |
| `PLANESWALKER_LOYALTY_DAMAGE` | Damage to planeswalkers removes loyalty counters; 0-loyalty SBA | PARTIAL | Scalar `counters` approximation. |
| `VOTING` | Will-of-the-council / council's-dilemma vote: who votes first, turn order, tally, tie handling, mandatory choice | MISSING | No voting subsystem. |
| `MULTIPLAYER_PLAYERS` | "each player" / "each opponent" / turn order / 2HG semantics | PARTIAL | `opponents` is an array; effects do not use a player set. |
| `TOKEN_DEFINITION` | Create an arbitrary token; Treasure token with its mana ability | PARTIAL | `buildTokenCard` supports Treasure and one Spirit Soldier; no generic definition. |
| `SACRIFICE_AS_COST` | Sacrifice a permanent as an activation cost, with "a Treasure"/"another" filters | PARTIAL | Treasure-for-mana exists; no general sacrifice cost. |
| `LIBRARY_TOP_EXILE` | Exile the top card of a library; track the exiled set | PARTIAL | Scry/surveil moves cards; no generic top-exile helper. |
| `PLAY_FROM_EXILE` | Permission to play an exiled card until end of turn: pay all costs, normal timing, land-drop limits, permission expiry | MISSING | No play/cast-from-exile permission state. |
| `ADDITIONAL_COST` | Optional/variable additional cost paid while casting (choose cards, exile from graveyard), recorded per spell | MISSING | No additional-cost path. |
| `COST_REDUCTION_CHOICE` | Cost reduction whose size depends on a choice made while casting (e.g. {2} per card exiled), generic-only, floored at 0 | PARTIAL | Fixed/commander-tax reduction exists; not choice-driven. |
| `LINKED_ABILITIES` | "Cards exiled with [this object]" — per-object linked exiled set surviving to the permanent; LKI | MISSING | No linked-object state or source memory. |
| `RANDOM_SELECTION` | Uniformly random choice among a set, testable via a seeded RNG | MISSING | No RNG helper for game actions. |
| `ADAPT` | Adapt N keyword action: if no +1/+1 counters, add N; stack; any-time activation | MISSING | Not implemented. |
| `MANA_POOL_PERSISTENCE` | Retain unspent green mana across steps, phases and turns while a static ability is active | MISSING | Pool empties at phase change; no retention rule. |
| `TRIGGERED_MANA_ABILITY` | A triggered ability that adds mana resolves immediately without the stack | MISSING | No distinction between mana and non-mana triggers. |
| `ARCHENEMY` | Scheme deck, "set this scheme in motion", scheme trigger, one-shot vs. ongoing, scheme discard to bottom | MISSING | No Archenemy/variant mode. |
| `HERO_VARIANT` | Theros Hero's Path "Hero" card type/zone support | MISSING | "Hero" is not a recognized card type in the app or the CR. |
| `SPELL_OR_ABILITY_COPY` | Copy a spell or triggered ability (copies are not cast; X/paid values reset) | MISSING | No copy path. |

---

## 1. Professional Face-Breaker

- **scryfall_id:** `17d48e42-dbc7-4253-8279-0f7b85e0a688`
- **Catalog:** `{2}{R}`, MV 3, Creature — Human Warrior, colors `R`, identity
  `R`, rare, TRC #453, 2/3.
- **Oracle text (verbatim):**

```text
Menace
Whenever one or more creatures you control deal combat damage to a player, create a Treasure token.
Sacrifice a Treasure: Exile the top card of your library. You may play that card this turn.
```

### Required behavior

1. **Menace (printed keyword).**
   - Static evasion: this creature can't be blocked except by two or more
     creatures.
   - Enforced at block declaration in both seats: zero blockers is legal, one
     blocker is illegal, two or more legal blockers are fine. A single blocker
     with "can block any number of creatures" still cannot block it alone.
   - Combined with other restrictions: all "can't be blocked except by…"
     restrictions must be satisfied simultaneously. A blocker that "can block as
     though it had menace" or "can block creatures as though they didn't have
     abilities" is handled by the effect layer, not by ignoring the keyword.
   - Menace is a blocking restriction, not a targeting restriction; it does not
     stop being blocked by effects that put blockers onto the battlefield.
2. **Combat-damage trigger (the central ability).**
   - Trigger condition: "Whenever one or more creatures you control deal combat
     damage to a player." It is a **batched** trigger: one trigger per damage
     event in which one or more creatures controlled by Face-Breaker's controller
     deal combat damage to a player, regardless of how many creatures dealt
     damage.
   - Combat damage is dealt simultaneously per combat damage step. If creatures
     deal combat damage to a player in both the first-strike and regular damage
     steps, the ability triggers once in each step.
   - In multiplayer, if creatures deal combat damage to two or more different
     players in the same damage step, the ability triggers once for each player
     who was dealt damage (the event is "to a player"). It does not trigger for
     damage dealt to a planeswalker or battle, only to a player.
   - "creatures you control": control is evaluated at the moment damage is
     dealt. Face-Breaker itself counts if it dealt combat damage to a player.
     Tokens count. A creature that is also an artifact/other types still counts.
   - Combat damage that is prevented in full is not dealt, so it does not
     trigger. Damage replaced by another effect (e.g., "prevent that damage and
     …") follows the replacement: if no damage is dealt to a player, no trigger.
   - The trigger goes on the stack after damage is dealt. Players receive
     priority; responses can remove Face-Breaker or the Treasure before
     resolution. The ability is source-independent: if Face-Breaker leaves the
     battlefield before resolution, the trigger still creates the Treasure.
   - On resolution, create one Treasure token under the controller's control
     (the controller of the ability, fixed at trigger time). The token is an
     artifact with "{T}, Sacrifice this artifact: Add one mana of any color."
     Treasure is not a creature; it does not attack or block.
   - Creating a token is not casting; it can't be countered by "counter target
     spell". Token creation can be replaced/modified by token-doubling effects.
3. **Activated ability: sacrifice a Treasure.**
   - Cost: sacrifice **a Treasure** you control. Any Treasure permanent you
     control qualifies (not only Treasures made by this card), including a
     Treasure that is also a creature. The sacrifice is a cost, paid at
     activation; it cannot be responded to and is not refunded if the ability is
     countered.
   - No `{T}` in the cost, so summoning sickness does not restrict the ability.
     It is not a mana ability; it uses the stack, can be responded to, and can be
     countered by "counter target activated ability".
   - Timing: any time the controller has priority — either player's turn, in any
     phase, with a non-empty stack.
   - If the controller controls no Treasure, the ability cannot be activated.
   - On resolution: exile the top card of the controller's library. If the
     library is empty, no card is exiled and the ability does nothing further
     (exiling from an empty library does not lose the game). The exiled card is
     face up in exile.
   - "You may play that card this turn" grants a permission tied to that
     specific exiled card and to the ability's controller: during the rest of the
     current turn that player may play it (cast it if it is a spell, play it if
     it is a land). All normal costs and restrictions still apply:
     - The player still pays the card's mana cost and any additional costs.
     - Timing restrictions still apply: a sorcery can only be cast in that
       player's main phase with an empty stack on their turn, an instant any
       time they have priority, and a land only as a land drop (counts against
       the one-land-per-turn limit).
     - If the player cannot legally cast/play it, they simply don't; it stays in
       exile.
     - The permission expires at end of turn. If the card is not played, it
       remains exiled indefinitely with no further permission.
   - The permission is not a copy of the card and does not let the player ignore
     color identity, timing, or "can't cast" effects.
   - If the exiled card is owned by another player (possible only through exotic
     library effects), the permission to play it still needs the usual
     owner/zone check; document the chosen behavior, but the normal case is that
     the player plays their own card.
4. **Zone/state behavior.**
   - The activated ability functions only while Face-Breaker is on the
     battlefield. If it leaves, the ability is unavailable. The permission
     already granted to a previously exiled card survives Face-Breaker leaving.
   - If Face-Breaker changes controllers, the new controller uses their own
     library and their own Treasures; already-granted permissions stay with the
     player who received them.
   - Face-Breaker's abilities are not affected by it being a commander.
5. **Choices.** Which Treasure to sacrifice; whether to activate; which exiled
   card to play and when. The combat-damage trigger has no choices or targets.

### Human and bot requirements

- **Human:** block-declaration UI must reject a single blocker against Menace.
  The combat-damage trigger must be collected automatically (once per damage
  step per damaged player), shown in the log, and resolved to a Treasure token.
  The inspector must offer "Sacrifice a Treasure" only when a Treasure is
  controlled, let the player pick which Treasure, exile the top card visibly,
  and display a play-this-turn affordance that enforces normal timing and the
  land drop.
- **Bot:** the bot must honor Menace when blocking Face-Breaker and when
  attacking into Menace creatures; it must run the batched combat-damage trigger,
  create Treasures, and use the sacrifice ability only when it has a Treasure
  (and not before it can use the exiled card). The bot must apply play-from-exile
  timing, not cast a sorcery off-turn, and must respect its land drop.
- **Both:** the same trigger collector and the same play-from-exile resolver must
  serve both seats; no text-scan approximation.

### Edge cases

- Two attackers deal combat damage to the same player in one step: exactly one
  Treasure, not two.
- A first-strike creature deals damage in the first-strike step and another
  creature deals damage in the regular step, both to a player: two triggers.
- One attacker deals combat damage to a planeswalker and another to the player:
  the trigger fires only for the player damage.
- Damage fully prevented: no trigger. Damage only partly prevented but still
  dealt: the trigger fires (the event is "deals combat damage", any amount).
- Face-Breaker destroyed in response to the trigger: the Treasure is still
  created.
- Face-Breaker controlled by the opponent attacks the human: the opposing bot
  (or human) gets the Treasure under its own control.
- A creature that entered this turn with haste deals combat damage: counts.
- A token creature deals combat damage: counts.
- Sacrifice a Treasure that is also a creature: legal; the creature is
  sacrificed.
- No Treasure: activation rejected before mana/stack.
- Sacrifice the Treasure, then the ability is countered: the Treasure is gone,
  no card is exiled.
- Empty library: the ability still resolves and exiles nothing; no loss.
- Exiled card is a land and the land drop is already used: it can't be played and
  stays exiled.
- Exiled card is an instant: can be cast any time that player has priority this
  turn, including during the opponent's turn.
- Exiled card has an additional cost the player can't pay: it can't be cast and
  stays exiled.
- Exiled card is a sorcery and it is the opponent's turn: it can't be cast and
  stays exiled.
- End of turn: the permission expires; the card remains exiled.
- Two activations: two separate top cards, two independent permissions.
- Play the exiled card, then a second Face-Breaker trigger creates a Treasure:
  independent.
- The exiled card is played as a spell that is then countered: normal; the
  permission was used.
- Face-Breaker leaves after granting a permission: previously exiled cards can
  still be played this turn.

### Primitives needed

- **MISSING:** `TRIGGER_ENGINE` (batched "one or more creatures deal combat
  damage to a player", one per player per damage step, source-independent),
  `COMBAT_DAMAGE_EVENTS`, `COMBAT_EVASION` (menace), `KEYWORD_MENACE`,
  `PLAY_FROM_EXILE`, `LIBRARY_TOP_EXILE`, `ACTIVATED_ABILITY_ENGINE` (sacrifice
  cost, any-time), `MULTIPLAYER_PLAYERS`.
- **PARTIAL:** `TOKEN_DEFINITION`/`buildTokenCard` (Treasure exists),
  `SACRIFICE_AS_COST` (Treasure-for-mana only), `STACK_PRIORITY`,
  `ZONE_EVENTS`.
- **EXISTS:** printed keyword matching (Menace is in the `keywords` column),
  mana pool and cost parsing, basic library/top access.

### Required tests

- One attacker to a player: one Treasure. Two attackers: still one.
- First-strike + regular damage steps: one trigger each.
- Planeswalker damage: no trigger.
- Fully prevented combat damage: no trigger.
- Face-Breaker removed in response: Treasure still created.
- Menace: one blocker rejected; two accepted; zero fine.
- Sacrifice ability with no Treasure: rejected.
- Sacrifice a Treasure, exile a land, play it as the land drop; a second land
  that turn is rejected.
- Exiled sorcery on the opponent's turn: not castable, stays exiled.
- Empty-library activation: resolves with no exile, no loss.
- End-of-turn permission expiry.

---

## 2. Fangorn, Tree Shepherd

- **scryfall_id:** `0fb0f946-2127-4aa3-88ac-9bd2e94d8983`
- **Catalog:** `{4}{G}{G}{G}`, MV 7, Legendary Creature — Treefolk, colors `G`,
  identity `G`, rare, LTR #166, 4/10.
- **Oracle text (verbatim):**

```text
Treefolk you control have vigilance.
Whenever one or more Treefolk you control attack, add twice that much {G}.
You don't lose unspent green mana as steps and phases end.
```

### Required behavior

1. **Static ability: "Treefolk you control have vigilance."**
   - Layer-6 ability grant, continuously re-evaluated. Every creature with the
     Treefolk subtype controlled by Fangorn's controller has vigilance.
   - Fangorn is itself a Treefolk, so it has vigilance from its own ability.
   - Changelings are every creature type and therefore Treefolk; they get
     vigilance. Tokens and copies use their current subtypes.
   - If a creature stops being a Treefolk (type-changing effect), it loses
     vigilance immediately. If a creature becomes a Treefolk, it gains it
     immediately.
   - The grant follows control: if control of Fangorn changes, the new
     controller's Treefolk get vigilance and the old controller's do not. If a
     Treefolk changes controllers, it gets or loses vigilance accordingly.
   - Vigilance means attacking doesn't tap the creature; it can still be tapped
     for other costs. It does not prevent the creature from being tapped by
     other effects.
   - If Fangorn leaves the battlefield, the grant ends; Treefolk that were only
     granted vigilance lose it (printed vigilance remains).
2. **Triggered mana ability: attack trigger.**
   - Trigger condition: "Whenever one or more Treefolk you control attack."
     This is a **batched** trigger: one trigger per attack declaration event in
     which one or more Treefolk controlled by Fangorn's controller are declared
     as attackers, regardless of how many attacked. It counts Treefolk at the
     moment attackers are declared.
   - "attack" means declared as an attacker. A creature put onto the battlefield
     attacking was not declared and does not count. A Treefolk that is later
     removed from combat still counted (the trigger already happened).
   - It triggers only on the controller's own attack declaration; it does not
     trigger when an opponent attacks.
   - Additional combat phases: each attack declaration triggers it again.
   - Effect: add **twice** the number of attacking Treefolk as `{G}` to the
     controller's mana pool. N Treefolk attack → add `2 × N` green mana
     (`{G}` repeated 2N times).
   - This is a **triggered mana ability** (no target, adds mana, not a loyalty
     ability). Under the comprehensive rules it resolves immediately and does
     not use the stack; it cannot be responded to or countered. Implement the
     mana-ability timing explicitly; do not force it through the normal stack.
   - The mana is added even if Fangorn has left the battlefield in the meantime?
     The trigger fires from the attack declaration while Fangorn is on the
     battlefield; once triggered, the mana ability resolves immediately, before
     any player gets priority, so there is no response window in which to remove
     Fangorn. The only question is whether Fangorn was on the battlefield when
     attackers were declared.
   - If no Treefolk is among the declared attackers, no trigger.
   - In multiplayer, the count is only the controller's attacking Treefolk; the
     identity of the defending player/planeswalker is irrelevant.
3. **Static ability: green mana retention.**
   - "You don't lose unspent green mana as steps and phases end." This modifies
     the turn-based action that empties mana pools at the end of each step and
     phase.
   - While Fangorn is on the battlefield and controlled by that player, unspent
     **green** mana in that player's pool does not empty at step/phase ends. It
     persists across the cleanup step and therefore across turns, until spent
     (the classic Omnath, Locus of Mana behavior). It is not tied to a duration.
   - Other colors and colorless mana still empty normally.
   - If Fangorn leaves the battlefield, the effect ends; normal emptying resumes
     at the next step/phase end (green mana already retained then empties
     according to the normal rule).
   - Fangorn's controller is the beneficiary. If control changes, the new
     controller's green mana is retained and the old controller's is not.
   - Multiple copies are redundant.
   - Mana burn no longer exists, so retained green mana causes no life loss.
   - Track retained green mana per player, across phase changes, turn changes,
     and state serialization. It must remain spendable on later turns.
4. **Legendary.** The legend rule applies if two legendary permanents named
   Fangorn, Tree Shepherd are controlled by the same player.
5. **Choices.** None; the trigger and static abilities are mandatory.

### Human and bot requirements

- **Human:** subtype queries must include changelings and current types; the
  board must display granted vigilance and the attack trigger with the computed
  `2 × N` green. The mana pool must visibly retain green mana across steps,
  phases and turns while Fangorn is controlled, and stop retaining when it
  leaves.
- **Bot:** the bot must grant vigilance to its Treefolk for attack-tap purposes,
  run the batched attack trigger before combat damage, and keep unspent green
  mana in its pool across phase/turn transitions. The bot's deletion/removal of
  Fangorn must correctly end retention.
- **Both:** the trigger must be classified as a mana ability (immediate
  resolution), not a normal stack object, and retention must be one shared pool
  rule used by both seats.

### Edge cases

- Three Treefolk attack: one trigger, add `{G}{G}{G}{G}{G}{G}` (six green), not
  three separate triggers.
- Non-Treefolk attackers alongside Treefolk: only Treefolk are counted.
- A changeling attacks: counted as a Treefolk.
- A Treefolk is put onto the battlefield attacking: not counted.
- Two combat phases: the trigger fires in each.
- Tapped Treefolk cannot attack, so can't be counted.
- Fangorn itself attacks: it is a Treefolk and counts.
- An opponent's Fangorn attacks: it triggers for that opponent, not for you.
- Control of Fangorn changes before attackers are declared: only the current
  controller's attacking Treefolk count.
- Green mana remains after the end step, across the next untap/upkeep/draw, and
  can be spent in the next main phase or turn.
- Red/blue/black/white/colorless mana still empties; only green is retained.
- Fangorn leaves with green mana retained: the retained green mana empties at
  the next step/phase end.
- Legend rule with two Fangorns: one is put into the graveyard as SBA; vigilance
  and retention continue from the remaining one.
- Changeling losing all abilities stops being every creature type; verify whether
  it was relying on changeling for vigilance.
- A Treefolk that gains vigilance from another source keeps it if Fangorn
  leaves.
- "Lose all abilities" on Fangorn removes all three abilities; granted vigilance
  ends and green mana empties normally.

### Primitives needed

- **MISSING:** `CONTINUOUS_LAYERS` (layer-6 subtype-wide grant),
  `KEYWORD_GRANT` (vigilance to all Treefolk you control, continuously),
  `KEYWORD_VIGILANCE` grant integration, `TRIGGER_ENGINE` (batched attack
  trigger), `TRIGGERED_MANA_ABILITY`, `MANA_POOL_PERSISTENCE`,
  `SUBTYPE_QUERIES` (Treefolk, changelings).
- **PARTIAL:** `doesAttackTapCard` reads printed vigilance; `cardHasKeyword`
  reads keywords but not mid-sentence grants; mana pool exists but empties at
  phase change.
- **EXISTS:** basic mana pool, creature subtype text, attack declaration.

### Required tests

- Three Treefolk attack: exactly one trigger and six green mana.
- Non-Treefolk ignored; changeling counted.
- Extra combat phase triggers again.
- Fangorn grants vigilance to all Treefolk including itself; losing the subtype
  or control removes it.
- Green mana persists across a full turn cycle and is spendable next turn.
- Other colors still empty.
- Fangorn leaves: retained green empties at the next step/phase end.
- Control change: retention and vigilance follow the new controller.
- Legend rule.
- "Lose all abilities" ends all three effects.

---

## 3. Executioner's Hood

- **scryfall_id:** `7447d115-9b29-4086-8435-40c7c957f242`
- **Catalog:** `{2}`, MV 2, Artifact — Equipment, colorless, identity colorless,
  common, DKA #148.
- **Oracle text (verbatim):**

```text
Equipped creature has intimidate. (This creature can't be blocked except by artifact creatures and/or creatures that share a color with it.)
Equip {2} ({2}: Attach to target creature you control. Equip only as a sorcery.)
```

### Required behavior

1. **Granted static ability: intimidate.**
   - While attached, the equipped creature has intimidate: it can't be blocked
     except by artifact creatures and/or creatures that share a color with it.
   - This is a layer-6 ability grant from the Equipment to the equipped
     creature; it is continuously re-evaluated and ends the moment the Equipment
     becomes unattached or leaves.
   - Blocker legality: a prospective blocker must be an artifact creature, or
     share at least one color with the equipped creature, or both. A colorless
     non-artifact creature can never block it (colorless is not a color). An
     artifact creature can block regardless of color. A multicolored blocker
     qualifies if any one color matches.
   - Colors use the current color layer (including color-changing effects), not
     printed color identity. Color identity is not a color.
   - If the equipped creature is colorless, only artifact creatures can block.
   - Multiple instances of intimidate are redundant.
   - Intimidate combines with other blocking restrictions (menace, "can't be
     blocked except by…", "can't be blocked"): all must be satisfied. Menace +
     intimidate requires two blockers that each satisfy intimidate.
   - Intimidate is a blocking restriction, not a targeting restriction.
2. **Equip {2}.**
   - Activated ability with a sorcery-timing restriction: the controller may
     activate it only during their main phase, on their turn, with an empty
     stack, while they have priority.
   - Cost: `{2}` generic; pay from the controller's mana pool.
   - Target: a creature **you control**. Can target the creature it is already
     attached to (legal, no change on resolution).
   - Uses the stack; opponents may respond. If the Equipment, the target, or the
     controller's ability to control the target changes before resolution, the
     ability does not attach (fizzle) and the Equipment stays where it is.
   - On resolution, attach the Equipment to the target. If the target has left
     the battlefield, is no longer a creature, or is no longer controlled by the
     activating player, the ability doesn't attach.
   - Shroud on the target prevents targeting even by its controller. Hexproof
     only prevents opponents, so the controller may target their own hexproof
     creature. (The existing equipment module already implements this split.)
   - Protection from artifacts does not stop the equip action by itself, but a
     state-based action unattaches an Equipment attached to a permanent it can't
     be attached to (e.g., protection from artifacts). Model the SBA.
   - Summoning sickness is irrelevant: the target may have entered this turn, and
     the Equipment may have entered this turn.
3. **Attachment rules.**
   - The Equipment is attached to at most one creature. Equipping to a second
     creature moves it; the first loses intimidate.
   - If the equipped creature leaves the battlefield, the Equipment becomes
     unattached and stays on the battlefield.
   - If the Equipment leaves the battlefield, the creature loses intimidate.
   - An Equipment attached to an illegal permanent becomes unattached as an SBA.
   - The Equipment's controller is not necessarily the equipped creature's
     controller after exotic control changes; the grant applies to the creature
     regardless of who controls which, but equip targets require "you control".
4. **Card characteristics.** Colorless artifact, MV 2, not a creature. It can be
   destroyed by artifact removal; it does not die to creature-only removal and
   does not attack or block.
5. **Choices.** Which creature to equip; whether to re-equip.

### Human and bot requirements

- **Human:** the equip flow must be offered only at sorcery timing with `{2}`
  available, target only creatures the player controls, show the intimidate
  grant on the equipped creature, and enforce the blocker restriction with
  current colors/artifact types. Unattach on illegal attachment and on the
  creature leaving.
- **Bot:** the bot must be able to equip its own creature, treat the equipped
  creature's intimidate in its attack/block math, and only block an
  intimidated attacker with artifact creatures or color-sharers. The bot must
  not equip onto an illegal target and must unattach when the creature dies.
- **Both:** color checks must use the color layer, not color identity, and the
  same blocker-legality resolver must serve both seats.

### Edge cases

- Blocked by a colorless nonartifact creature: illegal.
- Blocked by a red nonartifact creature when the equipped creature is red:
  legal (shares a color).
- Blocked by a green creature when the equipped creature is red: illegal.
- Blocked by a colorless artifact creature: legal.
- Equipped creature is colorless: only artifact creatures can block.
- Blocker is both an artifact and shares a color: legal (redundant).
- Menace + intimidate: need two blockers that each satisfy intimidate.
- Equip targeting the current creature: legal, no visible change.
- Target becomes a noncreature in response: fizzle, stays attached where it was.
- Target gains shroud in response: the equip ability already targeted; check
  targeting legality at activation, not resolution, but the resolution still
  requires it to be a creature you control; shroud after targeting does not
  counter the ability (only illegal target at resolution matters). Document
  behavior consistently.
- Equipped creature gains protection from artifacts: SBA unattaches; intimidate
  is lost.
- Equipment destroyed in response to equip: nothing attaches.
- Re-equip to a second creature: first loses intimidate, second gains it.
- Equipped creature dies: Equipment remains on the battlefield unattached.
- Two Executioner's Hoods on one creature: intimidate redundant, both remain
  attached.
- Equip on the turn the Equipment enters: legal, no summoning sickness on the
  Equipment.
- Equip during combat is illegal (sorcery timing), even though the creature may
  be attacking.

### Primitives needed

- **MISSING:** `KEYWORD_INTIMIDATE`, `KEYWORD_GRANT` for arbitrary keywords
  (the Equipment module only grants haste/shroud/hexproof),
  `COMBAT_EVASION` blocker legality for intimidate, `SBA_ENGINE` for
  illegal-attachment unattach.
- **PARTIAL:** `resources/js/lib/cardRules/equipment.ts` (equip flow, timing,
  target-you-control, shroud/hexproof, control vs. owner, `equippedMap`), but its
  `GrantedKeywords` type is fixed and has no intimidate; `COLOR` is
  printed-only, with no color layer; `TARGET_SELECTOR` for equip.
- **EXISTS:** artifact/creature type text, mana payment for `{2}`, sorcery
  timing check for spells (reuse for the equip ability).

### Required tests

- Equip at sorcery timing with `{2}`: attaches and grants intimidate.
- Equip at instant timing / non-main phase / non-empty stack: rejected.
- Equip onto a creature you don't control: rejected.
- Blocker legality matrix: artifact creature, color-sharer, colorless
  nonartifact, off-color nonartifact.
- Protection from artifacts unattaches the Equipment (SBA).
- Re-equip moves the grant.
- Equipped creature dies: Equipment stays, grant ends.
- Enemy hexproof creature cannot be equipped by you; your own hexproof can.
- Shroud target rejected.
- Menace + intimidate combined.

---

## 4. Rain of Embers

- **scryfall_id:** `2d5391a9-6c30-4f9b-b746-a4427a3e63fc`
- **Catalog:** `{1}{R}`, MV 2, Sorcery, colors `R`, identity `R`, common,
  RAV #138.
- **Oracle text (verbatim):**

```text
Rain of Embers deals 1 damage to each creature and each player.
```

### Required behavior

1. **Casting.** Sorcery timing: the controller's main phase, on their turn, with
   an empty stack. Cost `{1}{R}`. No targets, no modes, no additional costs. The
   spell can be copied and can be countered normally.
2. **Resolution: one simultaneous damage event.**
   - Deal 1 damage to **each creature** (all controllers, including the caster's
     own creatures) and to **each player** (including the caster).
   - The set is determined at resolution. Creatures that entered after the spell
     was cast but before resolution are included. Creatures that left are not.
   - All damage is dealt simultaneously as a single event, then state-based
     actions are checked. Creatures with toughness 1 or less (after damage) die
     together; no creature "sees" another die before damage.
   - A permanent that is both a creature and another type is still damaged once
     as a creature. Planeswalkers are not creatures and are not affected; battles
     are not affected.
   - The damage source is Rain of Embers, a red sorcery. Use its characteristics
     for protection and prevention: protection from red prevents the damage; any
     "prevent all damage" or damage-prevention/replacement effect applies per
     recipient. Hexproof/shroud are irrelevant (no targeting).
   - The caster takes 1 damage too, which can kill the caster; finish resolving
     the whole event before applying the loss.
   - Damage to players causes life loss; damage to creatures marks damage.
     Deathtouch/lifelink on the source, if somehow granted to the spell, follow
     the normal damage rules (1 damage from a deathtouch source is lethal;
     lifelink causes the source's controller to gain life for damage dealt).
   - Damage triggers (e.g., "whenever a creature is dealt damage") fire once per
     recipient after the event; no combat-damage triggers fire.
3. **Multiplayer semantics.**
   - "Each player" means every player still in the game, including the caster,
     not just opponents.
   - In Two-Headed Giant the shared-team life total and per-player damage need
     explicit handling; document the chosen behavior rather than silently
     treating it as a two-player game.
   - If several players are reduced to 0 or less simultaneously, they lose
     simultaneously; handle the all-players-lose/draw case.
4. **No choices, no targets.** Mandatory, symmetric.

### Human and bot requirements

- **Human:** the spell resolver must hit every player and every creature, with a
  per-recipient log, protection/prevention checks, simultaneous resolution, and
  SBA after. The caster's own creatures and life must be included.
- **Bot:** the bot must consider casting Rain of Embers only when the symmetric
  damage favors it, and the resolver must apply the same damage to the bot's own
  creatures/life and the human's. The bot must not treat it as single-target.
- **Both:** one shared mass-damage resolver with per-recipient events; no
  `getTargetingSpec`/single-target path.

### Edge cases

- Two-player game: both players lose 1 life; every creature takes 1.
- The caster at 1 life dies from their own spell (after resolution).
- Caster controls a 1-toughness creature: it dies; the caster still takes 1.
- Indestructible 1-toughness creature: survives with 1 damage marked.
- Regeneration shield on a 1-toughness creature: regeneration replaces
  destruction (tap, remove damage, remove from combat).
- Protection from red creature: no damage. Protection from red player: no life
  loss.
- "Prevent 1 damage" to a player: no loss.
- A creature that entered after cast but before resolution: damaged.
- A creature that left in response: not damaged.
- Planeswalker: unaffected.
- Creature that is also a planeswalker (e.g., a creature-planeswalker): it is a
  creature, damaged once.
- Copy of the spell: the copy resolves separately and deals 1 again.
- Countered spell: no damage.
- Simultaneous deaths: all die together.
- Two or more players at low life: simultaneous loss/draw handling.
- Multiply-blocked/attacking state is irrelevant; the damage is not combat.
- Lifelink granted to the spell: caster gains life equal to total damage dealt.
- Deathtouch granted to the spell: every damaged creature is destroyed (unless
  indestructible/protected).

### Primitives needed

- **MISSING:** `MASS_DAMAGE` (simultaneous, no targeting, all players and
  creatures), `COMBAT_DAMAGE_EVENTS`/noncombat damage events,
  `DAMAGE_PREVENTION_PROTECTION`, `SBA_ENGINE`, `MULTIPLAYER_PLAYERS`,
  `SPELL_OR_ABILITY_COPY`.
- **PARTIAL:** `parseCardEffects` extracts a damage amount but has no recipient
  set; `getTargetingSpec` requires "target" and returns null here; life totals
  and basic destroy exist.
- **EXISTS:** sorcery timing, mana payment, basic damage/destroy.

### Required tests

- Two-player symmetric damage to both players and all creatures.
- Caster's own creatures and life affected.
- Indestructible/regeneration/protection/prevention cases.
- Planeswalker unaffected; creature-planeswalker damaged once.
- Creature entering before resolution is hit; leaving before resolution is not.
- Copy deals damage again; countered spell does nothing.
- Caster at 1 life loses after resolution.
- Simultaneous player losses.
- Lifelink/deathtouch-if-granted cases.

---

## 5. Nature Demands an Offering

- **scryfall_id:** `88bb31fb-e7df-47e2-88dc-18a29ea8ee98`
- **Catalog:** no mana cost, MV 0, type **Scheme**, colorless, identity
  colorless, common, OARC #31★ (Archenemy Schemes).
- **Oracle text (verbatim):**

```text
When you set this scheme in motion, target opponent chooses a creature you don't control and puts it on top of its owner's library, then repeats this process for an artifact, an enchantment, and a land. Then the owner of each permanent chosen this way shuffles.
```

### Required behavior

1. **Variant context (Archenemy).**
   - "Scheme" is not a permanent card type and schemes are not cast from hand.
     They live in a separate scheme deck and function only in the Archenemy
     variant. This app has no Archenemy mode, scheme deck, or "set this scheme in
     motion" action, so the card is currently unreachable. 100% support requires
     the variant subsystem, or an explicit decision to exclude the card from
     supported formats. Document that decision in coverage; do not treat a
     text-scan as support.
   - Archenemy flow: at the beginning of the archenemy's precombat main phase,
     that player sets the top card of their scheme deck in motion (turns it face
     up). The scheme's "When you set this scheme in motion" ability triggers and
     goes on the stack. Players may respond. After resolution, a non-ongoing
     scheme is put on the bottom of the scheme deck. This scheme has no
     "Ongoing" line, so it is a one-shot scheme.
   - The scheme's controller is the archenemy; "you" in the text is that player.
2. **Trigger and target.**
   - The ability triggers when the scheme is set in motion. It has one target:
     **target opponent**. The archenemy chooses the opponent as the trigger goes
     on the stack. If there is no legal opponent that can be targeted, the
     trigger has no legal target and is not put on the stack (or fizzles).
   - The target opponent is the player who makes all the choices below, not the
     archenemy. Choices made by another player need explicit delegation support.
3. **Sequence of choices and moves (all during one resolution).**
   - In order: the target opponent chooses a **creature you don't control**
     (controlled by someone other than the archenemy), puts it on top of its
     owner's library; then repeats for an **artifact you don't control**; then an
     **enchantment you don't control**; then a **land you don't control**.
   - "You don't control" filters by controller, not owner. The chosen permanent
     may be controlled by the target opponent, by another opponent, or be
     ownerless-in-this-game control; it may not be controlled by the archenemy.
   - The choice is not a target. Hexproof, shroud, protection, ward and "can't be
     targeted" do not stop it. Indestructible does not stop it (it is a move, not
     destruction).
   - Each category is chosen from the battlefield as it stands at that point in
     the resolution. A permanent already chosen and moved is gone, so the same
     object can't be chosen twice. A permanent with multiple types (e.g., an
     artifact creature, or an enchantment creature) can be chosen for whichever
     category the opponent prefers, but only once.
   - If no legal permanent exists for a category, the opponent chooses nothing
     for that step and the process continues to the next category.
   - "Put it on top of its owner's library": move the permanent from the
     battlefield to the **top** of its **owner's** library, not the controller's.
     If controller ≠ owner, the owner's library gets it (CR 400.3).
   - Tokens: a token permanent is not a card. When a token leaves the
     battlefield it ceases to exist, so putting it "on top of a library" sends it
     to the graveyard/ceases-to-exist instead; document the chosen handling and
     test it. It does not become a card in a library.
   - The moves are sequential, in the printed order (creature, artifact,
     enchantment, land). Multiple permanents can go on the same library, in that
     order, before the shuffle.
4. **Shuffle.**
   - After all four choices, "the owner of each permanent chosen this way
     shuffles." Each distinct owner whose permanent was chosen shuffles their
     library once. Owners who were not chosen do not shuffle. If several chosen
     permanents share one owner, that owner shuffles once, after all their cards
     were placed on top.
   - A token that ceased to exist does not cause a shuffle of any library.
   - The shuffle randomizes the library (and thereby the "on top" placement).
5. **Choices, not targets.** The target opponent chooses each permanent; the
   archenemy only chooses the target opponent. There is no mana cost and no
   additional cost.

### Human and bot requirements

- **Human:** requires an Archenemy mode with a scheme deck and a "set in
  motion" step; the trigger must prompt the chosen opponent (a delegated
  chooser) for four sequential picks with the "you don't control" filter, move
  each to the owner's library top, then shuffle each affected owner's library.
  Log each choice and owner.
- **Bot:** the bot must act as the archenemy setting the scheme in motion and as
  the target opponent making the choices. As chooser it should use a sensible
  policy (e.g., remove the most threatening legal permanent for each category),
  but the rules only require a legal choice. Delegated-choice support is
  mandatory for both seats.
- **Both:** owner-based library moves and one shuffle per affected owner; token
  handling; no targeting.

### Edge cases

- Two-player Archenemy: the lone opponent makes all four choices.
- Multiplayer: the target opponent may choose permanents controlled by other
  opponents, not only their own.
- A permanent controlled by the archenemy is never a legal choice, even if owned
  by the target opponent.
- A permanent owned by the archenemy but controlled by an opponent is legal; it
  goes to the archenemy's library and the archenemy shuffles.
- Artifact creature can be chosen as the creature or as the artifact, not both.
- Enchantment creature similar.
- No creature available: skip the creature step; continue.
- Same owner for two chosen permanents: one shuffle after both are on top.
- Different owners: each shuffles once.
- Token chosen: it ceases to exist and no library receives a card; no shuffle
  for it.
- An opponent leaving the game as the target: the trigger fizzles if all targets
  are illegal.
- The ability countered: no choices, no moves, no shuffles; the scheme still
  goes to the bottom of the scheme deck per variant rules.
- The scheme's ability resolves, then a chosen permanent's owner is the
  archenemy: that owner shuffles.
- "Can't be targeted" permanents are still legal choices (no targeting).
- A permanent that is also a land can be chosen as the land or as another type.

### Primitives needed

- **MISSING:** `ARCHENEMY` (scheme deck, set in motion, scheme trigger,
  one-shot bottom placement), `TRIGGER_ENGINE` (scheme trigger), delegated
  opponent choices, `TARGET_SELECTOR` for an opponent, `MULTIPLAYER_PLAYERS`,
  `OWNER_CONTROLLER`/`OWNER_ZONE_REDIRECT`, shuffle-per-owner, token
  cease-to-exist on leaving the battlefield.
- **PARTIAL:** `ZONE_EVENTS`, basic library arrays and a shuffle helper; no
  top-of-owner's-library helper, no delegated chooser.
- **EXISTS:** basic library/graveyard/exile arrays.

### Required tests

- Set in motion: target opponent prompted for creature, artifact, enchantment,
  land in that order.
- "You don't control" filter excludes archenemy permanents.
- Each permanent goes to its owner's library top, not controller's.
- One shuffle per distinct owner after all moves.
- Multi-type permanent chosen once.
- Missing category skipped.
- Token chosen ceases to exist; no card in library, no shuffle.
- Targeted opponent gone: fizzle.
- Ability countered: no effect; scheme bottomed.
- Multiplayer cross-control choices.

---

## 6. Gorex, the Tombshell

- **scryfall_id:** `7231c1b0-0352-4dfd-9f29-143ae6d49b76`
- **Catalog:** `{6}{B}{B}`, MV 8, Legendary Creature — Zombie Turtle, colors
  `B`, identity `B`, rare, J25 #67, 4/4.
- **Oracle text (verbatim):**

```text
As an additional cost to cast this spell, you may exile any number of creature cards from your graveyard. This spell costs {2} less to cast for each card exiled this way.
Deathtouch
Whenever Gorex attacks or dies, choose a card at random exiled with Gorex and put that card into its owner's hand.
```

### Required behavior

1. **Optional variable additional cost.**
   - While casting Gorex, before the spell goes on the stack, the caster may
     choose any number of **creature cards** in their own graveyard and exile
     them as an additional cost. "Any number" includes zero. Only creature
     cards; non-creature cards and tokens (not cards) are illegal.
   - The choice of number and of which cards is made at cast time. The exiled
     cards are linked to this specific cast/permanent ("exiled with Gorex").
   - Paying the additional cost is not a trigger and cannot be responded to
     before the spell is on the stack. If the spell is countered, the exiled
     cards remain exiled (costs are not refunded), and the linked set has no
     permanent to belong to.
   - If cast without paying mana (Discover/cascade/other free cast), the player
     may still pay this optional additional cost; it is independent of the mana
     cost. They may also decline.
2. **Cost reduction, generic only.**
   - For each card exiled this way, the spell costs `{2}` less. Reduction applies
     to the generic portion. Base `{6}{B}{B}`:
     - 0 exiled → `{6}{B}{B}`
     - 1 → `{4}{B}{B}`
     - 2 → `{2}{B}{B}`
     - 3 → `{B}{B}`
     - 4 or more → still `{B}{B}` (the reduction cannot reduce colored mana and
       cannot make the cost negative; excess reduction is lost).
   - The controller may exile more than three creature cards even though it
     gives no further benefit; the rules allow "any number."
   - Other cost reductions/increases combine; the total generic reduction is
     floored at zero. The spell's mana value stays 8 regardless of what was paid.
3. **Deathtouch.**
   - Any amount of damage Gorex deals to a creature is lethal; in combat it can
     assign 1 damage to a blocked creature and still assign the rest elsewhere
     with trample. Deathtouch applies to noncombat damage too. In the human and
     bot combat paths, damage assignment, blocking trades, and SBAs must use
     deathtouch rather than raw power.
4. **Triggered ability: attacks or dies.**
   - Two trigger events: (a) Gorex is declared as an attacker; (b) Gorex dies
     (is put into a graveyard from the battlefield). Each triggers separately;
     attacking and later dying produces two triggers.
   - "Attacks" means declared as an attacker, not put onto the battlefield
     attacking.
   - "exiled with Gorex" is a **linked ability**: only the cards exiled by this
     object's additional cost. A new Gorex object (cast again, blinked, returned
     from the graveyard) has its own set and generally none.
   - On resolution, choose one card **at random** from the current linked exiled
     set and put it into its **owner's hand**. The random choice is mandatory
     if the set is non-empty; with an empty set the trigger resolves and does
     nothing.
   - Each resolution removes one card from the linked set. If the attack trigger
     and the dies trigger are both on the stack, they resolve in order and each
     can return a different card; if only one card remains, the second returns
     nothing.
   - The card goes to its owner's hand, not the controller's (CR 400.3). In the
     normal case the owner is the player whose graveyard it was exiled from.
   - If a linked card leaves exile by another effect, it is no longer "exiled
     with Gorex" and leaves the set.
   - The trigger is source-independent: if Gorex is destroyed in response to the
     attack trigger, the trigger still resolves and can return a card. If Gorex
     is exiled instead of dying, no dies trigger.
   - No target: the random choice is not targeting. Hexproof/shroud/protection
     are irrelevant.
5. **Legendary.** Legend rule applies.
6. **Choices.** Number and identity of creature cards exiled at cast time; the
   random return has no choice. Deathtouch has no choice.

### Human and bot requirements

- **Human:** the cast flow must offer "exile any number of creature cards from
  your graveyard," let the player multi-select creature cards, compute and show
  the reduced cost, and attach the exiled set to the permanent. The inspector
  must show the linked set, resolve the attack/dies trigger by returning a
  random one to its owner's hand, and implement deathtouch in combat/damage.
- **Bot:** the bot must choose a reasonable number of creature cards to exile
  (e.g., enough to reach an affordable cost, not exiling cards it wants), pay the
  reduced cost, and run the linked-set trigger on attack and death. The bot must
  honor deathtouch in its combat math.
- **Both:** linked-object state must survive zone changes and serialization; the
  random choice must be a real RNG; owner-hand routing must be correct.

### Edge cases

- Exile 0: full `{6}{B}{B}`; the trigger has an empty set and does nothing.
- Exile 1/2/3: cost `{4}{B}{B}` / `{2}{B}{B}` / `{B}{B}`.
- Exile 4+: cost still `{B}{B}`; all four are linked.
- Only non-creature cards in graveyard: the additional cost option does nothing;
  full cost.
- Cast for free: may still exile creature cards; they become the linked set.
- Spell countered: exiled cards stay exiled, no permanent, no future trigger.
- Gorex attacked and later died: two triggers, up to two cards returned.
- Only one linked card: the first trigger returns it; the second does nothing.
- A linked card is moved out of exile by another effect: not in the set.
- Gorex destroyed in response to its attack trigger: trigger still returns a
  card.
- Gorex exiled (not dies): no dies trigger.
- Gorex returned to the battlefield as a new object: no inherited linked set.
- Token copy of Gorex: no linked set; dies trigger returns nothing.
- Owner of a linked card differs from the controller: card goes to its owner.
- Legend rule with two Gorexes: each has its own linked set; the one that dies
  triggers its own.
- Deathtouch in combat: 1 damage lethal; blocking trades and trample
  assignment.
- Deathtouch with first strike (if granted): the creature dies before regular
  damage.
- Damage to a planeswalker: deathtouch does not apply to loyalty (damage is
  loyalty loss).
- Cost reduction with another generic reduction: combined and floored at zero.

### Primitives needed

- **MISSING:** `ADDITIONAL_COST` (optional, variable, graveyard card
  multi-select), `COST_REDUCTION_CHOICE` (per card exiled, generic-only,
  floored), `LINKED_ABILITIES` (per-object exiled set, LKI, source memory),
  `RANDOM_SELECTION`, `TRIGGER_ENGINE` (attacks and dies,
  source-independent), `OWNER_ZONE_REDIRECT` (to owner's hand),
  `KEYWORD_DEATHTOUCH` in all damage paths.
- **PARTIAL:** `STACK_PRIORITY`, mana payment/reduction, graveyard array,
  deathtouch bot heuristic only.
- **EXISTS:** basic cost parsing, graveyard/exile arrays, attack declaration.

### Required tests

- Exile 0/1/2/3/4: correct reduced cost and linked-set size.
- Only creature cards selectable; non-creatures and tokens rejected.
- Free cast may still pay the additional cost.
- Countered spell leaves the exiled cards exiled and creates no linked permanent.
- Attack trigger returns a random linked card to its owner.
- Attack and death both trigger; order and depletion.
- Empty linked set: no effect.
- Linked card removed from exile by another effect: excluded.
- Source destroyed in response: trigger still resolves.
- Exiled instead of dies: no dies trigger.
- New object/blink/token copy: no inherited set.
- Owner routing when controller differs.
- Deathtouch combat math and noncombat damage.
- Legend rule.

---

## 7. Zegana, Utopian Speaker

- **scryfall_id:** `93800249-4fcd-47ec-92f9-58f875cb6f00`
- **Catalog:** `{2}{G}{U}`, MV 4, Legendary Creature — Merfolk Wizard, colors
  `G,U`, identity `G,U`, rare, LCC #298, 4/4.
- **Oracle text (verbatim):**

```text
When Zegana enters, if you control another creature with a +1/+1 counter on it, draw a card.
{4}{G}{U}: Adapt 4. (If this creature has no +1/+1 counters on it, put four +1/+1 counters on it.)
Each creature you control with a +1/+1 counter on it has trample.
```

### Required behavior

1. **ETB trigger with intervening-if.**
   - Triggers when Zegana enters the battlefield by any path (cast, reanimate,
     blink, token copy, put onto the battlefield).
   - Intervening-if: "if you control another creature with a +1/+1 counter on
     it." It is checked both when the trigger would be put on the stack and
     again at resolution.
   - "another" excludes Zegana itself, even if Zegana entered with +1/+1
     counters from other effects. The other creature must be a creature
     controlled by the ability's controller and must have at least one **+1/+1**
     counter (not -1/-1, not loyalty, not other counter types).
   - At trigger time, if no other creature has a +1/+1 counter, the ability does
     not trigger, and adding a counter afterwards does not create the trigger.
   - At resolution, if the condition is still true (any other creature you
     control has a +1/+1 counter), draw a card. If the counter was removed or the
     creature left/control changed, no draw.
   - The trigger resolves source-independently: if Zegana leaves the battlefield
     before resolution, the ability still checks the condition and may draw.
   - Draw is mandatory. Drawing from an empty library loses the game as an SBA.
   - Draw is subject to draw replacement effects and triggers.
2. **Activated ability: Adapt 4.**
   - Cost `{4}{G}{U}`; no `{T}`, so summoning sickness does not restrict it. It
     is an activated ability that uses the stack, can be responded to, and can be
     copied/countered.
   - Timing: any time the controller has priority, instant speed, either turn,
     with a non-empty stack.
   - On resolution, check this creature: if it has **no +1/+1 counters on it**,
     put four +1/+1 counters on it. If it has any +1/+1 counters (from any
     source — adapt, The Great Henge, a +1/+1 counter placed by another effect),
     the ability does nothing.
   - If Zegana is no longer on the battlefield at resolution, nothing happens.
   - The check is at resolution, not activation. Stacking multiple activations:
     the first resolving with zero counters adds four; every later resolution
     sees counters and does nothing, unless the counters are removed between
     resolutions.
   - Adapt does not target. +1/+1 and -1/-1 counters annihilate as an SBA; keep
     counter types separate.
   - If counters are removed later (e.g., "remove a counter"), adapt can be used
     again to re-add four.
3. **Static ability: trample grant.**
   - Layer-6 ability grant, continuously re-evaluated: each creature you control
     with at least one +1/+1 counter on it has trample.
   - Includes Zegana itself once it has counters. Follows control; a creature
     that changes controller is evaluated against its new controller.
   - Gains/loses trample immediately as its last +1/+1 counter is added/removed.
     Other counter types do not satisfy the condition.
   - Trample must be functional: excess combat damage beyond lethal assignment
     goes to the defending player/planeswalker/battle; with deathtouch, 1 damage
     is lethal for assignment; if all blockers are removed before the damage
     step, all damage goes to the defending player/planeswalker.
   - The grant is redundant with printed trample.
   - "Lose all abilities" and ability-removal layers interact with this grant in
     layer 6; apply timestamps/dependencies consistently.
4. **Legendary.** Legend rule applies.
5. **Choices.** Whether/when to activate adapt; no target. ETB has no choice.

### Human and bot requirements

- **Human:** subtype-agnostic counter display must distinguish +1/+1; the ETB
  must offer/auto-resolve the draw with an intervening-if explanation; the
  inspector must offer Adapt 4 at any time with `{4}{G}{U}`, show whether the
  creature already has counters, and add four when legal. Trample must be shown
  and enforced for all counter-bearing creatures.
- **Bot:** the bot must run the ETB check (another creature with a +1/+1
  counter), draw correctly, use Adapt when it has no counters and can pay, and
  apply the trample grant to its counter-bearing creatures in combat (including
  when blocking). The bot must not double-count Zegana as "another".
- **Both:** counter types must be separate; the trample grant must use current
  counters and control; the ETB must be source-independent with a real
  intervening-if.

### Edge cases

- Zegana enters with another creature already holding a +1/+1 counter: draw.
- Zegana enters with only itself having counters (from an effect): no draw.
- The only other counter-bearing creature is a token: counts.
- The other creature's counter is removed in response: no draw.
- The other creature leaves in response: no draw.
- Zegana leaves in response: trigger still resolves the condition at resolution.
- The trigger never fired because the condition was false at entry; adding a
  counter later does not draw.
- Adapt with zero +1/+1 counters: add four.
- Adapt with one +1/+1 counter already (e.g., from The Great Henge): add none.
- Activate adapt twice: only the first resolution adds counters.
- Remove the counters, activate adapt again: add four.
- Adapt at instant speed on an opponent's turn.
- Adapt while Zegana is not on the battlefield (impossible to activate, but if
  removed in response): no effect.
- -1/-1 counters don't block adapt (adapt checks only +1/+1); +1/-1 annihilation
  as SBA.
- Trample grant: creature with one +1/+1 counter gets trample; remove the
  counter and it loses trample immediately.
- Creature with only -1/-1 counters does not get trample.
- Control change: the new controller's counter-bearing creatures get trample.
- Legend rule.
- Trample + deathtouch assignment.
- Trample with all blockers removed: full damage to player/planeswalker.

### Primitives needed

- **MISSING:** `TRIGGER_ENGINE` (ETB with intervening-if, source-independent),
  `TYPED_COUNTERS` (+1/+1 only), `ADAPT`, `CONTINUOUS_LAYERS` (layer-6
  conditional grant from counters), `KEYWORD_TRAMPLE` functional,
  `COMBAT_TRAMPLE`.
- **PARTIAL:** `ACTIVATED_ABILITY_ENGINE` (no general non-tap ability yet),
  `EFFECTIVE_PT`, `cardHasKeyword` reads "Adapt" from the keywords column but
  has no behavior, counter scalar.
- **EXISTS:** mana payment, basic counter scalar, draw path, creature combat.

### Required tests

- ETB draw with another +1/+1 creature; no draw with only Zegana.
- Counter removed in response: no draw; source removed: still resolves.
- Condition false at entry, counter added later: no draw.
- Adapt with zero vs. existing +1/+1 counters.
- Double adapt; remove-and-readapt.
- Adapt instant speed; cost/legality; counter in response.
- Trample grant on/off as counters change; control change.
- Trample combat math including deathtouch and all-blockers-removed.
- Legend rule.

---

## 8. The Harvester

- **scryfall_id:** `6c17db56-68ee-44c5-82c5-9ed9f03c5899`
- **Catalog:** no mana cost, MV 0, type **Hero**, colorless, identity colorless,
  common, THP1 #2 (Theros Hero's Path).
- **Oracle text (verbatim):**

```text
{T}: Draw a card, then discard a card.
```

### Required behavior

1. **Card-type and variant scope (blocking issue).**
   - "Hero" is **not** a card type in the Comprehensive Rules. It is a
     nonstandard promotional card from the Theros Hero's Path casual variant.
     It has no mana cost, no power/toughness, and is not legal in any
     constructed format. The app recognizes only the standard card types and has
     no Hero/hero-zone model, so the card is currently unreachable and cannot be
     cast or played.
   - For 100% support there are two acceptable paths, and the ledger must record
     which one is chosen:
     - **Exclude:** declare the card out of scope for supported formats and do
       not claim rules support. This is the correct treatment if the app does
       not implement the Hero's Path variant.
     - **Implement the variant:** add a Hero card type/zone and the variant's
       rules for how a hero is used and can be tapped. This audit does not
       invent variant rules beyond the printed ability; the exact deployment
       (whether the Hero is a command-zone-like object, whether it can be
       tapped there, etc.) must be taken from the variant's official rules, not
       guessed.
   - If implemented as a permanent-like object, the card has no creature type,
     so summoning sickness does not restrict its `{T}` ability; it can be
     activated as soon as it is untapped and its controller has priority.
2. **Activated ability: `{T}`.**
   - Cost: tap this object. It must be untapped. No mana, no sacrifice.
   - If the object is a creature (only via an effect that makes it one), the
     summoning-sickness rule restricts the `{T}` ability; otherwise it does not.
   - Uses the stack; can be responded to and countered. Any time the controller
     has priority.
   - Resolution, in order: draw a card, then discard a card.
     - Draw first; draw replacement effects and draw triggers apply. If the
       library is empty, the draw fails and the player loses the game as an SBA
       (the discard is still attempted first? resolve the instruction sequence,
       then apply SBAs).
     - Then discard a card. The discard is mandatory and chosen by the player
       from their hand (it may be the card just drawn). The card goes to its
       owner's graveyard. Discard triggers (madness, "whenever you discard")
       apply.
     - If the hand is empty after the draw (e.g., the draw was replaced by an
       effect that put the card elsewhere, or the draw failed), the player
       discards as many cards as possible (zero) without error.
   - If the object is removed before resolution (only possible if it is a
     battlefield permanent), the ability still resolves because it is already on
     the stack; the draw/discard happen (the ability does not require the
     source).
3. **No other abilities, no choices besides which card to discard.**

### Human and bot requirements

- **Human:** if the variant is supported, expose the hero and its `{T}` ability,
  enforce tapped/untapped (and summoning sickness only if it is a creature),
  and resolve draw-then-discard with a discard picker. If not supported, the
  card must be filtered out of legal decks and the coverage row must say so.
- **Bot:** same: either the bot can tap the hero and run draw/discard, or the
  card is excluded. The bot must pick a discard (not always the drawn card) and
  must not activate while tapped.
- **Both:** draw and discard must be a single ordered resolution; discard is
  mandatory, not optional.

### Edge cases

- Untapped, priority: activate, draw then discard.
- Tapped: cannot activate until untapped.
- Empty library: the draw fails; the player loses after the ability resolves.
- Draw replaced by "instead put it into your hand/exile": then discard from the
  actual hand.
- Empty hand after the draw: discard zero (no error).
- Discard the just-drawn card: legal.
- Discard triggers fire.
- Activated on either player's turn (if it has priority).
- If the object is a creature, summoning sickness blocks the `{T}` ability; if
  it gains haste, it can tap.
- The ability is on the stack when the object is destroyed: it still resolves.
- Two activations require two untaps.
- If the card is excluded, no game behavior is required; the test is that it is
  not offered in any supported format.

### Primitives needed

- **MISSING:** `HERO_VARIANT` (card type/zone and variant rules) or an explicit
  exclusion rule; `ACTIVATED_ABILITY_ENGINE` with `{T}` cost for a
  non-creature; draw-then-discard resolution with mandatory discard.
- **PARTIAL:** `canActivateTapAbility` (creature-centric), draw path exists;
  discard-as-effect is not a first-class action.
- **EXISTS:** tap state, library/hand, basic draw.

### Required tests

- If excluded: the card is rejected in deck legality and never appears in play.
- If implemented: untapped activation draws then discards; tapped rejected;
  empty library loss; empty-hand discard zero; discard triggers; summoning
  sickness only when it is a creature.

---

## 9. Magister of Worth

- **scryfall_id:** `e32b7d4b-60ac-4970-9af0-8c50623f6d64`
- **Catalog:** `{4}{W}{B}`, MV 6, Creature — Angel, colors `B,W`, identity
  `B,W`, rare, C21 #223, 4/4.
- **Oracle text (verbatim):**

```text
Flying
Will of the council — When this creature enters, starting with you, each player votes for grace or condemnation. If grace gets more votes, each player returns each creature card from their graveyard to the battlefield. If condemnation gets more votes or the vote is tied, destroy all creatures other than this creature.
```

### Required behavior

1. **Flying.** Full evasion both seats: can't be blocked except by flying/reach;
   can block flyers.
2. **Voting ability (Will of the council).**
   - Triggers when Magister enters the battlefield by any path. The trigger goes
     on the stack; players may respond before it resolves (remove Magister,
     empty a graveyard, etc.). It resolves source-independently.
   - On resolution, each player votes for **grace** or **condemnation**.
     "Starting with you" = the ability's controller votes first, then each other
     player in turn order (APNAP/turn order). Every player still in the game
     votes exactly once; voting is mandatory (no abstention).
   - The ability's controller is the player who controlled Magister when it
     entered, fixed at trigger time, even if Magister changes controllers before
     resolution.
   - Votes are public. Tally grace vs. condemnation. Players do not get priority
     between individual votes; the whole vote and effect happen during one
     resolution.
   - **Grace gets more votes (strictly more):** each player returns each creature
     card from their graveyard to the battlefield. The returned permanents enter
     simultaneously under their owners' control (the player whose graveyard it
     is), and all ETB triggers fire (APNAP order). "Each player" includes players
     who voted condemnation and players with empty graveyards (who return
     nothing). Creature cards only: no Auras that are not creatures, no
     non-creature cards.
   - **Condemnation gets more votes, or the vote is tied:** destroy all creatures
     other than "this creature" (the source Magister). This is non-targeted mass
     destruction of every current creature except Magister. Indestructible and
     "can't be destroyed" prevent it; regeneration shields replace it; protection
     and hexproof do not stop it (no targeting). If Magister has already left the
     battlefield, all current creatures are destroyed (the exclusion refers to
     the source object, which is gone).
   - The two outcomes are mutually exclusive; only one happens.
   - If the trigger is countered (e.g., Stifle), no vote and no effect.
3. **Grace outcome details.**
   - All creature cards in each graveyard return at once; they are new objects,
     have summoning sickness, and their ETB abilities trigger.
   - If Magister itself died in response to its own trigger, it is a creature
     card in its owner's graveyard at resolution, so grace returns it too (new
     object, ETB triggers again).
   - Returned legendaries are subject to the legend rule as SBA after entry.
   - A card that is a creature card but would enter as a non-creature (e.g., a
     double-faced card's back face is not applicable; it enters front face up)
     follows normal entry rules; use the card's front face.
   - Tokens are not cards and are not in graveyards; not returned.
4. **Condemnation outcome details.**
   - Destroy all creatures other than the source. Tokens are destroyed and cease
     to exist. Creatures that entered this turn are destroyed. Creatures with
     indestructible survive. Regeneration replaces destruction and removes the
     creature from combat; it survives tapped with damage removed.
   - If a creature is also a planeswalker, it is a creature and is destroyed.
   - The destruction is simultaneous.
5. **Choices.** Each player's vote (grace/condemnation). No targets. The effects
   are mandatory.

### Human and bot requirements

- **Human:** a voting UI that starts with the ability's controller and proceeds
  in turn order, tallies, and then resolves exactly one outcome. Grace must
  mass-return each player's creature cards; condemnation must mass-destroy all
  other creatures. The UI must show the vote and outcome and respect
  source-independence.
- **Bot:** the bot must vote (a policy is allowed, but it must be a legal
  grace/condemnation choice), participate when the human's Magister triggers,
  tally, and resolve both outcomes through the shared resolver. The bot must
  handle grace returning its own and the human's creature cards and condemnation
  destroying its own creatures too.
- **Both:** voting order, mandatory votes, tie-to-condemnation, and
  simultaneous resolution must match; no single-opponent shortcut.

### Edge cases

- Two-player 1–1 tie: condemnation (destroy all other creatures).
- 2–0 grace: both players return their creature cards; Magister survives.
- 2–0 condemnation: destroy all creatures except Magister.
- Multiplayer: all players vote in turn order; tally across all.
- Empty graveyard for one player: grace returns nothing for them.
- Grace with Magister removed in response: Magister in graveyard returns (new
  object, ETB triggers again).
- Grace with Magister exiled in response: Magister does not return.
- Condemnation with Magister destroyed in response: all current creatures
  destroyed.
- Condemnation with Magister still present: Magister survives.
- Indestructible creatures survive condemnation; regeneration shields save.
- Tokens destroyed by condemnation; tokens never returned by grace.
- Returned creatures' ETB triggers, APNAP ordering, legend rule.
- Voting player eliminated before the vote: they don't vote; abilities controlled
  by a player who left are removed.
- Ability countered: no vote.
- Ability copied: the copy runs its own vote (exotic).
- Two Magisters entering: two separate votes.
- A player must still vote if they control no creatures and have an empty
  graveyard.
- Player with protection/hexproof: still votes; effects don't target.

### Primitives needed

- **MISSING:** `TRIGGER_ENGINE` (ETB, source-independent), `VOTING`
  (will-of-the-council order, mandatory votes, tally, tie), `MASS_RETURN_GY`
  (all creature cards, simultaneous, owner control, new objects/ETBs),
  `MASS_DESTROY` (non-targeted, exclude source, indestructible/regeneration),
  `MULTIPLAYER_PLAYERS`/turn order, `SPELL_OR_ABILITY_COPY`.
- **PARTIAL:** `KEYWORD_FLYING` (bot heuristic only), `SBA_ENGINE`,
  `ZONE_EVENTS`, basic graveyard/battlefield arrays.
- **EXISTS:** creature death path, graveyard array, life/zone state.

### Required tests

- Vote order starts with the controller, then turn order; all players vote.
- 1–1 tie → condemnation.
- Grace majority → each player returns all creature cards; ETBs fire.
- Condemnation majority → all creatures except Magister destroyed.
- Magister destroyed in response → condemnation destroys all current
  creatures; grace returns Magister.
- Magister exiled in response → grace does not return it.
- Indestructible/regeneration under condemnation; tokens handled.
- Empty graveyard in grace.
- Multiplayer tally and eliminated players.
- Countered trigger: no vote.
- Flying enforcement.

---

## 10. Krosan Beast

- **scryfall_id:** `af822507-fd4c-454b-ab07-106c81c535bf`
- **Catalog:** `{3}{G}`, MV 4, Creature — Squirrel Beast, colors `G`, identity
  `G`, rare, ODY #248, 1/1.
- **Oracle text (verbatim):**

```text
Threshold — This creature gets +7/+7 as long as there are seven or more cards in your graveyard.
```

### Required behavior

1. **Threshold static ability.**
   - "Threshold" is an ability word, not a keyword with its own rules; the
     rules come from the text. The creature gets +7/+7 **as long as** its
     controller has seven or more cards in their graveyard.
   - This is a continuous static ability generating a layer-7c (+7/+7)
     modification, re-evaluated continuously. It is not triggered: it turns on
     the instant the seventh card is in the graveyard and off the instant the
     count drops below seven.
   - "Cards in your graveyard": count all cards in the graveyard of the
     creature's current controller, regardless of owner. Tokens are not cards.
     Instants, sorceries, creatures, lands, artifacts, enchantments, planeswalkers
     all count.
   - The condition is 7 or more; exactly 7 qualifies.
   - "Your" follows control: if control of Krosan Beast changes, the new
     controller's graveyard is counted. If Krosan Beast itself is in the
     graveyard, the ability doesn't function (it isn't on the battlefield), but
     it still counts as a card for other threshold checks.
   - Effective P/T: printed 1/1 + 7/7 = 8/8 when active, plus counters and other
     layer effects. Layer ordering: 7b set-base applies before 7c, counters in
     7d. A "base power/toughness 1/1" effect still allows the +7/+7, yielding
     8/8.
   - If the ability is removed ("lose all abilities"), the bonus is gone.
   - If Krosan Beast is a token or copy, it has the ability and checks the
     controller's graveyard.
2. **Continuous re-evaluation and SBA interaction.**
   - The bonus can appear or disappear in the middle of a turn as cards enter or
     leave the graveyard. State-based actions are checked whenever a player would
     receive priority and after each resolution, so a toughness change that
     makes lethal damage no longer lethal (or vice versa) matters at the next
     SBA check.
   - Example: with 7 cards in graveyard the Beast is 8/8; if three cards are
     exiled and it has 8 damage marked, it becomes 1/1 with lethal damage and
     dies at the next SBA check.
   - If the Beast is at 0 or less toughness (e.g., -1/-1 counters), it dies.
3. **No triggered ability, no choices, no targets.**
   - There is nothing to activate and no decision. It is purely a conditional
     characteristic.
4. **Card stats.** 1/1 Squirrel Beast, green; when inactive it is a 1/1. It is
   still a creature and can attack/block; with 7+ cards it attacks/blocks as
   8/8.

### Human and bot requirements

- **Human:** the board must show the Beast's effective P/T and the threshold
  state ("7+ cards in graveyard"), update it live as the graveyard changes, and
  use the effective toughness for damage and SBA. The card inspector should show
  why the bonus is active.
- **Bot:** the bot's combat and threat evaluation must use the effective 8/8 vs.
  1/1 based on its (and the human's) graveyard count, live. The bot must not
  read printed 1/1.
- **Both:** the threshold condition must be one shared evaluator over the live
  graveyard, used by human display, damage/SBA, and bot heuristics.

### Edge cases

- 6 cards: 1/1. 7 cards: 8/8. 8+ cards: still 8/8.
- A land/instant/sorcery in the graveyard counts toward the seven.
- Tokens in the graveyard don't exist, so they never count.
- Cards owned by other players but in your graveyard count.
- Control change: the new controller's graveyard count applies.
- Drop from 7 to 6 (e.g., exile a card): bonus lost immediately.
- The Beast with 8 damage marked and the bonus lost: dies at the next SBA check.
- The Beast with -1/-1 counters and the bonus active: effective P/T computed in
  layers; may still die if total toughness ≤ 0.
- A layer-7b "base P/T 1/1" effect: still +7/+7 in 7c → 8/8.
- "Lose all abilities" removes threshold.
- Copy/token: has the ability, checks its controller's graveyard.
- Krosan Beast itself in the graveyard counts as one card for other threshold
  cards but its own ability is inactive.
- Two Beasts: each independently checks.
- Graveyard grows during combat between damage assignment and SBA: use the
  state at the SBA check.
- The bonus is not a counter and does not interact with counter removal or
  proliferate.

### Primitives needed

- **MISSING:** `CONDITIONAL_STATIC_PT` (layer-7c conditional self-bonus,
  continuously re-evaluated), `GRAVEYARD_COUNT` (live card count per player),
  `CONTINUOUS_LAYERS`, `EFFECTIVE_PT`, `SBA_ENGINE` (lethal damage/negative
  toughness checks tied to live P/T), `KEYWORD_GRANT`/ability removal for
  "lose all abilities".
- **PARTIAL:** `cardHasKeyword` matches "Threshold" from the keywords column but
  has no effect; `getEffectiveCreaturePower` is base + scalar counters only;
  graveyard array exists.
- **EXISTS:** graveyard array, basic P/T fields, combat.

### Required tests

- 6 vs. 7 vs. 8 cards in graveyard: 1/1 vs. 8/8.
- Count includes all card types; excludes tokens.
- Control change re-evaluates the new controller's graveyard.
- Bonus lost while damage is marked: death at the next SBA check.
- Base-P/T-setting effect still allows the +7/+7.
- "Lose all abilities" removes the bonus.
- Copy/token checks its controller's graveyard.
- Two Beasts independent.
- Layer-7d counters combine with the bonus.

---

## Cross-slice primitive summary

The ten cards together require these shared primitives (built once and used by
both seats, never as human-only or bot-only approximations):

1. **Event bus and trigger dispatch**: batched "one or more creatures deal
   combat damage to a player", attacks (declared attacker), dies, enters, and
   "when you set this scheme in motion". Triggered abilities need controller at
   trigger time, last-known information, intervening-if at trigger and
   resolution, source-independent resolution, and stack/copy support.
2. **Triggered mana abilities**: a trigger that adds mana resolves immediately
   without the stack (Fangorn). Distinguish this from normal triggers.
3. **Continuous effects and layers**: layer-6 keyword/ability grants
   (vigilance, intimidate, trample) and layer-7c conditional P/T (threshold).
   Needs timestamps, durations, continuous re-evaluation, and control-follow.
4. **Counter model**: +1/+1, -1/-1, loyalty and other counters kept separate;
   adapt's "no +1/+1 counters" check; live P/T from counters in layer 7d.
5. **Combat engine (shared)**: attacker/blocker declaration, flying/reach,
   menace, intimidate, deathtouch, trample, vigilance, and per-damage events.
6. **Damage pipeline**: simultaneous mass damage to creatures and players,
   protection/prevention/replacement, lifelink/deathtouch, planeswalker loyalty
   damage, and state-based actions.
7. **Zone and ownership model**: owner vs. controller, CR 400.3 owner-zone
   routing, top-of-owner's-library, graveyard→battlefield mass return,
   battlefield→graveyard destruction, and linked exiled sets ("exiled with
   Gorex").
8. **Cost and cast pipeline**: optional variable additional costs paid while
   casting, choice-driven generic cost reduction with a zero floor, linked
   exiled card sets, and free casts that may still pay additional costs.
9. **Mana pool persistence**: retain unspent green mana across steps, phases and
   turns while Fangorn's static ability is active; stop when it leaves.
10. **Play from exile**: a per-card, per-player permission until end of turn
    with normal costs, timing and land-drop enforcement, and expiry to
    permanent exile.
11. **Voting subsystem**: will-of-the-council order (controller first, then turn
    order), mandatory secret/public votes, tally, and tie handling.
12. **Mass utilities**: mass destroy excluding the source, mass graveyard
    return, and mass damage, all non-targeted and simultaneous.
13. **Variant subsystems**: Archenemy (scheme deck, set in motion, one-shot
    bottom) and Theros Hero's Path ("Hero" type/zone) — or an explicit,
    recorded exclusion decision for cards in those variants.
14. **Random selection**: a uniform, seeded RNG for "choose a card at random
    exiled with Gorex", used identically by both seats.

## Verification note

For each card, `verified` requires behavioral tests for both seats covering the
abilities, choices, timing, and edge cases listed above, not merely a parser
match or this audit. In particular:

- The Harvester and Nature Demands an Offering cannot be "verified" in a normal
  game: they need the Hero's Path and Archenemy variants respectively, or a
  recorded exclusion. Do not mark them verified on the strength of their Oracle
  text alone.
- The other eight need the shared trigger, layer, counter, combat, damage, cost,
  ownership and mana-pool primitives above. Until those exist and both seats use
  the same resolver, the rows stay `pending`/`audited`.
