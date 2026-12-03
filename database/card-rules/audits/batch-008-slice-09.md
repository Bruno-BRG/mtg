# Batch 8, slice 09 — rules audit (data rows 781–790)

Read-only audit. No application code, ledger row or test was changed. Each
section records what 100% rules support would require for both the human
tabletop seat and the bot seat; an audit is not an implementation and must not
be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 781–790
  excluding the header (batch 8, slice 9).
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only
  with `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, P/T,
  colors, keywords and printing were read from that table by `scryfall_id`. The
  catalog stores one row per `scryfall_id`, with the full `type_line` and
  `oracle_text` joined across faces and front-face-only columns for
  `mana_cost`, `cmc`, `power` and `toughness`; multi-face details are called
  out per card below.
- **Parser caveat:** the current line parser (`parseCardEffects` /
  `parsePhaseTriggers` / `getTargetingSpec` in `resources/js/lib/mtgRules.ts`)
  is zone-, trigger- and target-blind and would mis-handle several cards
  below. It is not evidence of support and must not be used as the
  implementation shortcut.
- **Terminology:** "Existing" means a reusable capability is present somewhere
  in `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as
  observed in this tree). "Missing" means it does not exist and must be built
  once, shared by the human and bot seats. An audit requirement is only met
  for 100% support when **H** (human) and **B** (bot) resolve the same choice
  through one shared resolver; a separate bot approximation is not support.
- `pending` in the ledger only means no complete verification is recorded. It
  does not imply the card is unsupported, and `audited` here does not imply it
  is supported.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 781 | 8 | Seizan, Perverter of Truth | `e1e61750-f7d7-4e6d-9d68-e1e357868a8d` | CHK 143 |
| 782 | 8 | Eternal Dragon | `0f57fc0c-cab1-4eb0-a58a-0c7a762f1572` | AFC 66 |
| 783 | 8 | Spontaneous Flight | `3dc24dd4-d259-4687-8247-f56aa7abb5b9` | IKO 33 |
| 784 | 8 | Nef-Crop Entangler | `768e0458-a524-49d7-b481-273d6616e16f` | J25 581 |
| 785 | 8 | Twice Upon a Time // Unlikely Meeting | `9d504a87-f782-4b70-91da-c1944925e86a` | WHO 61 |
| 786 | 8 | Gallant Strike | `9bdb58b7-e1ef-496b-b8dd-d1fabf3d2e7a` | DFT 13 |
| 787 | 8 | Flora Colossus | `79543a40-2943-41c0-8def-773dbf4ce196` | MSC 561 |
| 788 | 8 | Ready to Rumble | `16998689-345d-41e3-a368-e97b696ed689` | SNC 119 |
| 789 | 8 | Zariel, Archduke of Avernus | `7be5b866-d479-4698-98b2-87a973f6b8f6` | AFR 172 |
| 790 | 8 | Efteekay, Flame of the Kav | `0c93f458-ed86-4b48-99dd-32801566e2e7` | UNK 20250805 |

Baseline engine facts referenced below (existing, checked in this tree):

- `TabletopCardItem` = `{ uid, card, finish, tapped, counters: number,
  summoningSick? }`; `counters` is one undifferentiated integer (used for both
  +1/+1 counters and planeswalker loyalty). There is no per-face state, named
  counter map, layer/continuous-effect list, attachment state, owner,
  controller, or zone-change history on the item.
- `parseManaCostDetailed` handles generic, colored, hybrid and treats `{G/P}`
  as colored; `{C}` is a sixth pool color; snow `{S}` is unparsed. It has no
  concept of a *restricted* mana unit beyond the card-specific
  `filtered-mana.ts` / `restricted-mana.ts` / `chosen-mana.ts` modules.
- `parseCardEffects` emits only `draw`, `gain_life`, `lose_life`, `scry`,
  `surveil`, `tutor` (land-only), `create_token` (name/count/isTreasure),
  `proliferate`, `destroy_or_exile_target`, `counter_spell`, `damage`. There is
  no pump, mill, reanimate, sacrifice, die-roll, untap, keyword-grant,
  transform, fuse or conditional-on-mana-value node.
- `getTargetingSpec` only runs for instant/sorcery text and only knows
  destroy / exile / bounce / damage with no type, controller or zone filters.
- `parsePhaseTriggers` only matches `at the beginning of your/each
  upkeep|end step`; there is no general cast / ETB / attack / block / dies
  trigger bus.
- `botEngine.ts` detects keywords by substring on Oracle text; only flying,
  deathtouch, lifelink and haste influence combat. There is no first-strike
  damage step, no reach-based blocking, no flanking, no trample damage
  overflow, no attack-restriction model, and no pump. Bots use deterministic
  heuristics and a fixed static catalog.
- `cardRules/` has pure rule helpers for isolated cards (`battlefield-entries`,
  `trigger-stack`, `recursion-power`, `land-search`, `restricted-mana`,
  `equipment`, etc.) but no general engine that composes them.
- Multi-face cards are handled front-face-only throughout via `split('//')`;
  the combined `oracle_text` with its lone `—` separator is not split into
  faces.

---

## 781. Seizan, Perverter of Truth

- **scryfall_id:** `e1e61750-f7d7-4e6d-9d68-e1e357868a8d`
- **Mana cost / CMC:** `{3}{B}{B}` / 5
- **Type line:** Legendary Creature — Demon Spirit
- **Power/toughness:** 6/5
- **Colors / identity:** B
- **Keywords:** none
- **Oracle text:**

> At the beginning of each player's upkeep, that player loses 2 life and draws two cards.

### Abilities, triggers, statics and choices

1. **Upkeep trigger, once per player, every turn** — a triggered ability that
   triggers at the beginning of **each player's** upkeep, including its
   controller's. In a multiplayer game it triggers once for every player on
   every round, not just the controller. At the moment the upkeep step begins,
   the triggers are put on the stack; the trigger's controller is the player
   who controls Seizan when it triggers (not the player whose upkeep it is).
   The "that player" is locked to the player whose upkeep began; it is not
   re-evaluated at resolution.
2. **Source independence** — once the trigger is on the stack it resolves even
   if Seizan has left the battlefield (destroyed, bounced, exiled) or changed
   controller. If Seizan changes controller before the trigger is put on the
   stack, the new controller owns the trigger. If the controller leaves the
   game, that player's triggers on the stack cease to exist (CR 800.4a) and do
   not resolve.
3. **"That player loses 2 life"** — life loss, not damage: it is not prevented
   by damage prevention, does not trigger "whenever a creature deals damage"
   and does trigger "whenever you lose life". Replacement/prevention effects
   that apply to life loss ("you can't lose life this turn", "if you would lose
   life, ... instead") are applied. It can reduce a player to 0 or less, losing
   the game as a state-based action after resolution completes.
4. **"and draws two cards"** — the same player draws two cards as part of the
   same resolution. Each card is an individual draw event for "whenever you
   draw a card" triggers and for per-draw replacement effects (e.g. "if you
   would draw a card, draw two instead" replaces each card drawn, not the
   instruction). Drawing from an empty library is attempted, then that player
   loses the game as a state-based action. The life loss and the draws are
   both mandatory; there is no "may".
5. **No choice by the caster** — the controller of Seizan has no choices at
   all; the only "choice" is the game's own ordering of simultaneous triggers
   if several triggers are controlled by the same player. The human and bot
   must both apply the trigger to the correct player (the active player), not
   to the trigger's controller.
6. **Legendary** — the legend rule applies among permanents named "Seizan,
   Perverter of Truth". It is a creature and can attack, block, be targeted,
   and die normally.

### Edge cases

- In a two-player game each player's upkeep still triggers it; the controller
  is not exempt.
- If the player whose upkeep it is controls Seizan, that player both loses 2
  life and draws two cards.
- If Seizan enters during a player's upkeep after the beginning-of-upkeep
  moment, no trigger retroactively occurs for that step.
- If the upkeep player has an effect "you can't lose life", the 2 life is not
  lost but the two cards are still drawn (the two instructions are separate).
- If the upkeep player has an effect "you can't draw cards" or a replacement
  that changes the draw, the draw is modified/replaced; the life loss is
  unaffected.
- If the library has one card, the player draws it, then attempts the second
  draw and loses the game (unless the first draw itself ended the game).
- If the controller of Seizan is eliminated, its triggers still on the stack
  are removed; triggers that would have been created later do not exist.
- If Seizan is a token copy, the same rules apply; if it leaves, the trigger
  still resolves.
- The life loss is not "damage dealt by Seizan", so it does not interact with
  damage prevention, deathtouch, lifelink or commander damage.

### Shared primitives needed

- **[new]** per-player upkeep trigger bus keyed on the active player, with
  trigger ownership separate from the affected player, and multiplayer
  enumeration ("each player").
- **[partial]** `parsePhaseTriggers` has an upkeep hook but only emits
  draw/gain_life/lose_life/scry for the controller; it cannot bind "that
  player" to the active player or emit a combined lose-life-then-draw effect.
- **[new]** life-loss event distinct from damage, with prevention/replacement
  hooks and "you lose life" trigger integration.
- **[new]** multi-card draw primitive that emits one draw event per card and
  handles empty-library loss and per-draw replacement effects.
- **[new]** simultaneous-trigger ordering (APNAP) after each upkeep begins.
- **[new]** shared H/B resolution: no choice, but both must use the same
  active-player binding and must not let a bot apply the effect to itself when
  it is not the active player.

---

## 782. Eternal Dragon

- **scryfall_id:** `0f57fc0c-cab1-4eb0-a58a-0c7a762f1572`
- **Mana cost / CMC:** `{5}{W}{W}` / 7
- **Type line:** Creature — Dragon Spirit
- **Power/toughness:** 5/5
- **Colors / identity:** W
- **Keywords:** Flying, Plainscycling (catalog also lists Landcycling, Typecycling, Cycling as broader keyword tags)
- **Oracle text:**

> Flying
> {3}{W}{W}: Return this card from your graveyard to your hand. Activate only during your upkeep.
> Plainscycling {2} ({2}, Discard this card: Search your library for a Plains card, reveal it, put it into your hand, then shuffle.)

### Abilities, triggers, statics and choices

1. **Flying** — static evasion keyword. It can be blocked only by creatures
   with flying or reach (and by effects that say so). It does not affect
   targeting or damage.
2. **Graveyard-activated recursion — `{3}{W}{W}: Return this card from your
   graveyard to your hand.`** — an activated ability that functions only while
   the card is in its owner's graveyard. The cost is `{3}{W}{W}` paid from the
   pool; there is no `{T}` cost, so summoning sickness is irrelevant. It uses
   the stack and can be responded to. The ability is controlled by the card's
   owner (a card in a graveyard has no controller distinct from its owner).
   Resolving it moves that exact card from the graveyard to its owner's hand,
   which is a zone change, not a draw; it triggers nothing that watches draws
   and does not count as "returning a creature from the graveyard to the
   battlefield".
3. **Timing restriction — "Activate only during your upkeep."** — the ability
   may be activated only during the upkeep step of a turn whose active player
   is the card's owner ("your upkeep"). It may not be activated during your
   untap step, draw step, main phases, combat, end step, or during an
   opponent's upkeep. The restriction is checked at activation, while the
   player has priority in the upkeep step. If the card leaves the graveyard in
   response (e.g. it is exiled), the ability resolves with no legal object and
   does nothing.
4. **Plainscycling {2}** — a typecycling activated ability, which is a cycling
   variant (CR 702.29). It functions while the card is in its owner's hand:
   `{2}, Discard this card: Search your library for a Plains card, reveal it,
   put it into your hand, then shuffle.` The discard is a cost and happens on
   activation, before the ability resolves. The ability can be activated any
   time the player has priority, at instant speed, on any player's turn. It is
   an activated ability, not a spell; it uses the stack and can be countered
   (e.g. by an effect that counters activated abilities), in which case the
   card stays discarded and no search happens. If the player has no legal
   Plains card in the library, the search still happens and may fail to find;
   the library is shuffled regardless (a search that finds nothing still
   shuffles).
5. **"Plains card" definition** — a card whose type line includes the Plains
   land subtype. This includes basic Plains, snow-covered Plains, and any
   nonbasic land with Plains in its type line; it is not restricted to cards
   *named* Plains. It is not "a land card" — a Forest or an Island is not
   legal. The card is looked up in the library by its printed (library-zone)
   characteristics. A card with changeling is every *creature* type, not a
   land type, so changeling does not make a card a Plains.
6. **Choices** — the recursion ability has no choice once activated (it is
   mandatory and returns only itself). Plainscycling requires choosing the
   Plains card to find (or choosing to fail to find). H picks the card in the
   search UI; B must use the shared search spec and a deterministic policy
   (e.g. the best/most useful Plains), and both must reveal the found card.
7. **No other abilities** — no enters-the-battlefield trigger, no death
   trigger. The card is a Dragon Spirit and a creature for all type-based
   effects.

### Edge cases

- "Your upkeep" is the owner's upkeep; an opponent cannot activate this
  card's recursion during their own upkeep even if they somehow control the
  card in the graveyard (cards in a graveyard are owned, not controlled).
- The recursion can be activated at instant speed *within* the upkeep step,
  after the beginning-of-upkeep triggers have been put on the stack or after
  they resolve, but not before the untap step or after the upkeep step ends.
- The ability costs mana; activating it while the card is in the graveyard
  does not require the card to have been cast or to be a permanent.
- If the recursion is countered, the card stays in the graveyard.
- If the card is exiled in response, the ability does nothing (no hand
  movement).
- Plainscycling's discard is a cost: an effect that counters the ability does
  not undo the discard.
- Plainscycling can be used on an opponent's turn; it is not sorcery-speed.
- A Plains card that is also a creature (e.g. a land creature with the Plains
  subtype) is a legal Plains card.
- You may fail to find even if a Plains card exists; the library is still
  shuffled.
- The catalog's combined keyword list (`Landcycling`, `Typecycling`,
  `Cycling`) is broader than this card's actual ability; only
  Plainscycling/{2} is printed.
- The card in the graveyard is still a "Dragon Spirit" and a "creature card"
  for graveyard-count effects even though it cannot be cast from there.

### Shared primitives needed

- **[new]** zone-sensitive activated abilities (functioning from the
  graveyard) with the source card's zone as part of legality.
- **[new]** activation-timing restriction "only during your upkeep"
  (distinct from "any time you have priority" and from sorcery timing),
  shared by H and B.
- **[new]** return-self-from-graveyard-to-hand effect with source identity
  and owner, plus response handling if the card left the zone.
- **[new]** cycling/typecycling activated ability from hand: discard as cost,
  search for a card with a land subtype, reveal, put into hand, shuffle,
  fail-to-find, and counter interaction.
- **[partial]** `cardRules/land-search.ts` models basic-land/Forest searches
  but not the Plains subtype search, reveal, and the cycling cost/timing.
- **[new]** keyword-aware library filter by land subtype (including snow and
  nonbasic lands with the subtype).
- **[new]** shared H/B search resolver and deterministic bot search policy.
- **[new]** flying already exists as a keyword label for the human side but
  the bot only checks it as a substring; the shared combat engine must use it
  properly (see the slice's other flying card).

---

## 783. Spontaneous Flight

- **scryfall_id:** `3dc24dd4-d259-4687-8247-f56aa7abb5b9`
- **Mana cost / CMC:** `{2}{W}` / 3
- **Type line:** Instant
- **Colors / identity:** W
- **Keywords:** none
- **Oracle text:**

> Target creature gets +2/+2 until end of turn. Put a flying counter on it.

### Abilities, triggers, statics and choices

1. **Cast and targeting** — an instant cast at instant timing with priority.
   "Target creature" has no controller restriction: any creature on the
   battlefield, including an opponent's, is legal. The spell cannot be cast
   with no legal target. The target must be a creature at cast and again at
   resolution; if it stops being a creature or leaves the battlefield before
   resolution, the whole spell does not resolve (no pump and no counter).
   Hexproof, shroud, protection from white and ward apply to the white spell;
   if the target gains hexproof/shroud after being targeted, the spell does
   not resolve.
2. **+2/+2 until end of turn** — a continuous power/toughness modifier in the
   P/T layer (not +1/+1 counters). It stacks with counters, equipment and
   other pumps, and is removed during the cleanup step. Multiple copies create
   independent +2/+2 effects. It is applied before +1/+1 counters in the layer
   order, so a creature with a +1/+1 counter gets both.
3. **Flying counter** — a keyword counter (CR 122.1c). Putting a flying counter
   on the creature grants it flying for as long as the counter remains on it.
   This is a *named* counter, not a +1/+1 counter and not the integer used
   for loyalty. It does not add power or toughness. If the creature already
   has flying, the counter is still put on it (redundant but present).
4. **Counter permanence vs. pump duration** — the +2/+2 ends at cleanup; the
   flying counter does not. The flying granted by the counter remains after
   the turn, indefinitely, until the counter is removed or the creature leaves
   the battlefield. If the counter is removed (e.g. "remove all counters from
   target creature", or a "move a counter" effect), the flying is lost unless
   another source grants it.
5. **Counter-removal / counter-matters interactions** — proliferate can add
   another flying counter (redundant); effects that count counters see it;
   effects that remove counters can remove it; "if a counter would be put on a
   permanent" replacement effects apply to the flying counter specifically.
   "Can't have counters put on it" prevents only the counter, not the +2/+2.
6. **Order of instructions** — the pump and the counter are part of one
   resolution; there is no window between them. If the creature is destroyed
   by damage in response, the spell resolves first (pump then counter), then
   state-based actions are checked.
7. **Choices** — the only choice is the target. H selects it; B must use the
   shared target-legality resolver and a deterministic policy (prefer a
   creature that benefits from evasion or an attacking creature).

### Edge cases

- If the target is a noncreature permanent (an uncrewed Vehicle, a land that is
  not a creature), it is an illegal target.
- If the target stops being a creature before resolution, the spell fizzles
  even if the permanent is still on the battlefield.
- If the target leaves the battlefield and returns as a new object, the
  original target is illegal and the spell fizzles.
- The +2/+2 applies to the creature's current characteristics; if it changes
  control, the pump remains on that object.
- A creature with protection from white is illegal; ward triggers on cast and
  must be paid or the spell is countered.
- An effect that removes all abilities from the creature (layer 6) while the
  flying counter is on it: the flying ability is suppressed while that effect
  applies, but the counter remains and flying returns when the effect ends.
- If an effect prevents counters from being put on the creature, the +2/+2
  still applies.
- If the spell is copied, the copy targets (or copies the target) and applies
  its own +2/+2 and its own flying counter; two flying counters are redundant.
- The flying counter is not a "+1/+1 counter" for effects that specifically
  refer to +1/+1 counters.
- Do not model the flying counter as a permanent keyword on the card; it is
  attached counter state that can be lost.

### Shared primitives needed

- **[new]** targeted "+N/+M until end of turn" continuous effect in the P/T
  layer (only card-specific pump code exists today).
- **[new]** named keyword counters (flying counter) as counter state on a
  permanent, distinct from the undifferentiated `counters` integer, with
  grant/removal and layer-6 suppression.
- **[new]** proliferate/counter-movement integration for named counters.
- **[partial]** instant targeting exists, but `getTargetingSpec` cannot express
  "target creature, any controller, pump plus keyword counter".
- **[new]** target-legality check at cast and resolution (hexproof/shroud/
  protection/ward, creature type) shared by H and B.
- **[new]** cleanup of temporary pump effects at end of turn, separate from
  permanent counter state.
- **[new]** bot target policy for pump/keyword-counter tricks.

---

## 784. Nef-Crop Entangler

- **scryfall_id:** `768e0458-a524-49d7-b481-273d6616e16f`
- **Mana cost / CMC:** `{1}{R}` / 2
- **Type line:** Creature — Human Warrior
- **Power/toughness:** 2/1
- **Colors / identity:** R
- **Keywords:** Trample, Exert
- **Oracle text:**

> Trample (This creature can deal excess combat damage to the player or planeswalker it's attacking.)
> You may exert this creature as it attacks. When you do, it gets +1/+2 until end of turn. (An exerted creature won't untap during your next untap step.)

### Abilities, triggers, statics and choices

1. **Trample** — static combat damage assignment rule. When this creature
   assigns combat damage to a blocking creature, lethal damage must be
   assigned first (lethal = current toughness minus damage already marked;
   deathtouch makes any positive amount lethal); any excess may be assigned to
   the player or planeswalker being attacked (or, if the attacker is
   multi-blocked, split among the blockers and the defending player/
   planeswalker). Trample does not let damage "trample over" a planeswalker to
   its controller; the excess goes to the attack target. If the attacker is
   blocked by a creature with protection or an indestructible creature, the
   assignment still follows the lethal-damage rule (you must assign what would
   be lethal even if the damage would be prevented). Trample is irrelevant
   when there are no blockers.
2. **Exert — optional attack-time choice** — "You may exert this creature as
   it attacks." This is a choice made during the declare attackers step, as
   part of declaring the creature as an attacker, before blockers are
   declared. It is not a triggered ability and does not use the stack; it is a
   special action/optional additional cost of attacking. The creature must
   actually be declared as an attacker by its controller; a creature put onto
   the battlefield attacking (or otherwise not declared) cannot be exerted
   this way. The controller chooses exert or not; it cannot be exerted more
   than once for the same attack declaration.
3. **"When you do" trigger** — if the creature was exerted, a triggered
   ability goes on the stack during the declare attackers step (after attackers
   are declared). On resolution, the creature gets +1/+2 until end of turn.
   This is a continuous pump, not counters. It applies even if the creature
   has left combat or is no longer attacking by resolution, as long as it is
   still the same object on the battlefield. If the creature leaves the
   battlefield before the trigger resolves, the effect cannot find the object
   and does nothing. If the creature changes zones and returns, it is a new
   object and the pump does not apply to the new object.
4. **Exerted state and untap restriction** — an exerted creature "won't untap
   during your next untap step" (the controller's next untap step). During
   that untap step, the turn-based untap action skips it; players do not get
   priority in the untap step, so no one can respond. Effects that untap a
   creature at other times (e.g. "untap target creature") still work; the
   restriction is specifically on the untap step's turn-based action. If the
   creature leaves the battlefield and returns, it is a new object and is not
   exerted. If it changes controller before the untap step, the "your" is
   evaluated for the permanent's controller at the time of the untap step (the
   exerted marker follows the permanent; the untap restriction applies to its
   controller's next untap step).
5. **Choice ownership** — the exert choice belongs to the attacking creature's
   controller. H picks it in the attack-declaration UI; B must use the shared
   attack-declaration model and a deterministic policy (e.g. exert when the
   +1/+2 turns a block profitable or when the creature is unlikely to need to
   block next turn). The "when you do" trigger is mandatory once exerted.
6. **Pump duration** — +1/+2 until end of turn; removed at cleanup. It is not
   a counter and does not interact with proliferate or counter removal.

### Edge cases

- You cannot exert a creature that was not declared as an attacker, including
  one put onto the battlefield attacking by another effect.
- If the creature is removed from combat after being exerted, the "when you
  do" trigger still resolves and pumps it if it is still on the battlefield.
- If the creature is destroyed in response to the trigger, the pump does
  nothing; the +1/+2 never applies to a new object.
- Exerting does not tap the creature beyond the normal attack tap; vigilance
  is irrelevant (this card has none).
- The creature is exerted even if it is somehow untapped during the combat or
  removed from combat; the untap restriction persists until the next untap
  step.
- If the creature is exerted and then controlled by another player before the
  untap step, the untap restriction applies to that player's next untap step.
- Multiple combat phases: if the creature is exerted in the first combat, it
  won't untap in the next untap step; it cannot be exerted again in the same
  turn unless it untaps and is declared as an attacker again (e.g. an
  additional combat phase with an untap effect).
- Trample excess damage must be assigned after lethal; if the blocker has
  protection from red, the damage assigned to it is still "assigned" for the
  lethal requirement even though it is then prevented.
- Deathtouch (if granted) makes 1 damage lethal for the trample assignment.
- If the creature has 0 or negative power, it assigns 0 damage; trample does
  nothing.

### Shared primitives needed

- **[new]** trample combat-damage assignment engine (lethal-first, excess to
  player/planeswalker), shared by H and B, including protection/deathtouch
  interactions.
- **[new]** attack-declaration choice model for optional "as it attacks"
  costs (exert), before blockers, with a shared H/B resolver.
- **[new]** per-permanent exerted marker with "won't untap during controller's
  next untap step" handled by the untap step.
- **[new]** "when you do" trigger from an attack-declaration choice, with
  source-object identity and response handling.
- **[new]** +1/+2 until-end-of-turn pump with the fixed-object semantics above.
- **[new]** bot attack/exert policy.
- **[partial]** `botEngine.ts` treats trample only as a substring and has no
  damage-assignment model; `parseCardEffects` has no exert or pump node.

---

## 785. Twice Upon a Time // Unlikely Meeting

- **scryfall_id:** `9d504a87-f782-4b70-91da-c1944925e86a`
- **Mana cost / CMC:** `{4}{U}{U}` (main) // `{2}{U}` (Adventure) / 6 for the
  main face; the catalog stores the front-face CMC 6 and the combined cost
  string.
- **Type line:** Sorcery // Sorcery — Adventure
- **Colors / identity:** U
- **Keywords:** none on the card; Adventure is the DFC-like mechanic.
- **Oracle text:**

> Cast this spell only if you control two or more Doctors.
> Take an extra turn after this one. Exile Twice Upon a Time.
> —
> Search your library for a Doctor card, reveal it, put it into your hand, then shuffle.

### Abilities, triggers, statics and choices

1. **Two-part card (Adventure)** — the card has two sets of characteristics:
   the main card ("Twice Upon a Time", `{4}{U}{U}` sorcery) and the Adventure
   ("Unlikely Meeting", `{2}{U}` sorcery with subtype Adventure). As a card in
   a zone other than the stack/battlefield it has the main characteristics;
   when cast as the Adventure it is the Adventure spell on the stack. The
   engine must split the combined `type_line` on `//` and the combined
   `oracle_text` on the lone `—` into per-face data, not parse it as one
   block. This is the special "sorcery with an Adventure" case; the main face
   is a sorcery, not a creature.
2. **Casting the main face** — `{4}{U}{U}`, sorcery timing. Additional casting
   restriction: **"Cast this spell only if you control two or more Doctors."**
   This is checked only at the moment of casting (as the spell is put on the
   stack); it counts permanents you control with the Doctor subtype (creature
   subtype; any permanent that has the Doctor type/subtype counts if it is a
   Doctor). If you control fewer than two Doctors, the main face cannot be
   cast from hand or from exile. Once cast, the spell is on the stack; if a
   Doctor leaves in response, the spell is unaffected (the restriction is not
   rechecked at resolution).
3. **Main-face resolution** — the resolving player takes an extra turn after
   the current turn, and then "Exile Twice Upon a Time": the card is exiled
   instead of being put into its owner's graveyard as the spell finishes
   resolving. The exile instruction refers to the card itself; if the spell is
   copied, only the original card is exiled (the copy ceases to exist). If the
   spell is countered, it is not exiled and no extra turn is taken.
4. **Extra turn** — the extra turn is taken by the spell's controller, inserted
   after the current turn. The extra turn is a full turn (untap, upkeep, draw,
   main phases, combat, end). If several extra turns are created, the most
   recently created extra turn is taken first (CR 500.7); extra turns from
   different effects are queued. The turn after the extra turn is not skipped:
   play proceeds to the next player in order after the extra turn. Extra turns
   do not repeat the "take an extra turn" trigger/effect unless re-created.
5. **Adventure half — casting Unlikely Meeting** — `{2}{U}`, sorcery timing.
   It has no casting restriction. On resolution, search the library for a
   **Doctor card** (a card with the Doctor subtype), reveal it, put it into
   your hand, then shuffle. You may fail to find even if a Doctor card exists;
   the library is shuffled either way. The found card is revealed and goes to
   hand, not onto the battlefield.
6. **Adventure's exile-on-resolve and recast permission** — a card cast as its
   Adventure is exiled as it resolves instead of being put into its owner's
   graveyard (standard Adventure rule). While it is exiled this way, its owner
   may cast the main face from exile (paying `{4}{U}{U}` and satisfying the
   "two or more Doctors" restriction at that time, at sorcery timing). Once
   the main face is cast from exile, the permission is used up: the card moves
   to the stack and, on resolution, the main face's own "Exile Twice Upon a
   Time" puts it back into exile with no recast permission. If the Adventure
   spell is countered, the card goes to the graveyard (not exiled with an
   Adventure) and the recast permission is not created.
7. **Choices** — the caster chooses which half to cast (main or Adventure); the
   main face's target/choice set is empty apart from the cast-restriction
   check, while the Adventure chooses a Doctor card from the library (or fails
   to find). H chooses the half and the search result; B must use the shared
   mode/half selector and a deterministic search policy (e.g. best Doctor, or
   fail to find only if none).
8. **Color/type interactions** — the card is blue in all zones. On the stack as
   the Adventure it is a blue sorcery with the Adventure subtype; on the stack
   as the main it is a blue sorcery. It can be countered by "counter target
   sorcery"; blue/Adventure-specific effects and "Doctor" tutoring apply.

### Edge cases

- The "two or more Doctors" check uses the board at cast time; a Doctor that
  enters later does not let you cast the main face retroactively.
- The main face's restriction is not an additional cost and cannot be paid;
  it is a hard legality check.
- The Adventure half has no restriction; it can be cast with zero Doctors.
- The Adventure's search is for a "Doctor card", not a "Doctor permanent"; it
  may find a Doctor card in the library with the Doctor subtype. A card that
  becomes a Doctor only on the battlefield is not a Doctor card in the library.
- A Doctor card that is also a legendary creature or has other types is still
  a legal search result.
- If the library is empty, the search fails; the shuffle still happens.
- If the main face is cast from exile after the Adventure, the extra turn is
  taken and the card is exiled again; it cannot be recast from that exile.
- If an effect copies the main spell, the copy also gives its controller an
  extra turn and ceases to exist (it is not exiled).
- If an effect copies the Adventure spell, the copy searches and resolves
  normally and then ceases to exist; only the original card is exiled with the
  Adventure.
- If the main spell is cast and the extra turn is somehow skipped or replaced
  (e.g. an effect "skip your next turn" or "you don't take extra turns"), the
  self-exile still happens.
- If the main spell is countered, the card goes to the graveyard and no extra
  turn is taken.
- The card has no flash; both halves are sorcery-speed.
- The combined catalog string uses `—` as the face separator; splitting on
  `//` alone would leave the Adventure text attached to the main text.

### Shared primitives needed

- **[new]** Adventure/DFC-style two-characteristic card model with per-face
  mana cost, type line, text, color and subtype; combined `//`/`—` splitting.
- **[new]** mode/half selection at cast (main vs Adventure) shared by H and B.
- **[new]** cast-restriction hooks ("cast this spell only if ...") evaluated
  at cast time, not at resolution.
- **[new]** "control N or more permanents with subtype X" condition.
- **[new]** extra-turn queue with insert-after-current and most-recent-first
  ordering; full extra turn execution and "skip turn" interaction.
- **[new]** self-exile instruction on a resolving spell and exile-vs-graveyard
  replacement.
- **[new]** cast-from-exile permission created by an Adventure, with a
  one-time permission and main-face recast.
- **[new]** search for a card with a creature subtype, reveal, put into hand,
  shuffle, fail-to-find; shared H/B search resolver and bot policy.
- **[new]** Adventure subtype and "Adventure" card-type handling in type
  filters and counterspells.

---

## 786. Gallant Strike

- **scryfall_id:** `9bdb58b7-e1ef-496b-b8dd-d1fabf3d2e7a`
- **Mana cost / CMC:** `{1}{W}` / 2
- **Type line:** Instant
- **Colors / identity:** W
- **Keywords:** Cycling
- **Oracle text:**

> Destroy target creature with toughness 4 or greater.
> Cycling {2} ({2}, Discard this card: Draw a card.)

### Abilities, triggers, statics and choices

1. **Cast and targeting** — an instant cast at instant timing with priority.
   "Target creature with toughness 4 or greater" has no controller
   restriction: any creature, including an opponent's, is legal if its current
   toughness is 4 or greater. The target must satisfy the toughness condition
   at cast. If there is no legal target, the spell cannot be cast. The
   toughness is checked again at resolution; if the creature's toughness has
   dropped below 4 (e.g. a -1/-1 effect) or it has left the battlefield or
   stopped being a creature, the target is illegal and the whole spell does
   not resolve. Hexproof, shroud, protection from white and ward apply.
2. **Toughness test** — "toughness 4 or greater" uses the creature's current
   toughness, including +1/+1 counters and continuous effects, at both cast
   and resolution. It is not the printed toughness. A */4 creature qualifies;
   a 5/5 with a -2/-2 effect (3/3) does not. A creature with toughness 4+ due
   to a temporary pump qualifies at cast; if the pump ends before resolution,
   the target becomes illegal and the spell fizzles.
3. **Destroy** — destroy the target as the spell resolves. Indestructible,
   regeneration shields, "can't be destroyed" and similar replacement effects
   may prevent destruction; the creature then stays on the battlefield. This
   is not exile and not damage, so damage prevention does not apply.
4. **Cycling {2}** — activated ability: `{2}, Discard this card: Draw a card.`
   It functions while the card is in its owner's hand and may be activated any
   time that player has priority (instant speed, any turn). The discard is a
   cost, paid on activation; then the ability goes on the stack. On
   resolution, draw one card. If the ability is countered, the card remains
   discarded and no card is drawn. Cycling does not target and is not a
   spell. If the library is empty, the draw is attempted and the player loses
   the game as a state-based action.
5. **Choices** — the destroy spell's only choice is the target. Cycling's only
   choice is whether to cycle (and, if so, the discard is mandatory). H picks
   the target; B must use the shared target-legality resolver (toughness-aware)
   and a deterministic policy (e.g. kill the biggest qualifying threat).

### Edge cases

- Toughness exactly 4 qualifies ("4 or greater").
- A creature with toughness 4 that is dealt damage before resolution still
  has toughness 4 (damage does not reduce toughness); it remains a legal
  target and is destroyed. Only toughness-modifying effects (counters,
  pumps, -X/-X) change the check.
- A creature whose toughness is 4 because of a temporary effect is legal at
  cast; if the effect ends before resolution, the spell fizzles.
- If the creature gains indestructible before resolution, the destroy does
  nothing (the spell still resolves).
- If the creature is regenerated, it is tapped/removed from combat and stays
  on the battlefield.
- If the creature leaves the battlefield in response, the target is illegal
  and the spell fizzles.
- If the target is a noncreature permanent, it is illegal even if it has a
  toughness value.
- If the creature is a token, destruction works normally; the token ceases to
  exist in the graveyard.
- If the spell is copied, each copy checks the target's current toughness
  independently at its own resolution.
- If the creature has protection from white, it is an illegal target (and
  ward triggers on cast).
- Cycling can be used with no other legal action; it is a common way to dig.

### Shared primitives needed

- **[new]** current-toughness target legality ("toughness N or greater")
  evaluated at cast and rechecked at resolution, shared by H and B.
- **[new]** toughness computation including counters, pumps, -X/-X and other
  continuous effects.
- **[partial]** `getTargetingSpec` knows "destroy target" but not a type- and
  toughness-filtered creature target or the resolution recheck.
- **[new]** destroy effect with indestructible/regeneration/can't-be-destroyed
  replacement handling.
- **[new]** cycling activated ability from hand: discard-as-cost, draw on
  resolution, counter interaction, empty-library loss.
- **[new]** shared H/B cycling policy (when to cycle, target choice).

---

## 787. Flora Colossus

- **scryfall_id:** `79543a40-2943-41c0-8def-773dbf4ce196`
- **Mana cost / CMC:** `{5}{G}{G}` / 7
- **Type line:** Creature — Treefolk
- **Power/toughness:** `*` / `*` (catalog stores the asterisks; the actual
  values are defined by the ability)
- **Colors / identity:** G
- **Keywords:** Hexproof
- **Oracle text:**

> Hexproof (This creature can't be the target of spells or abilities your opponents control.)
> Flora Colossus's power and toughness are each equal to the number of lands you control.

### Abilities, triggers, statics and choices

1. **Hexproof** — a static keyword ability. This creature can't be the target
   of spells or abilities controlled by its controller's opponents. Its
   controller may still target it with their own spells and abilities. Hexproof
   does not stop effects that don't target ("destroy all creatures", "each
   player sacrifices", "choose a creature" if not targeted), and does not stop
   combat damage or blocking. If the creature gains hexproof only later, it
   applies from that moment; if it loses hexproof, opponents may target it.
2. **Characteristic-defining ability (CDA) — P/T equal to lands** — "Flora
   Colossus's power and toughness are each equal to the number of lands you
   control." This is a CDA (CR 604.3): it applies in all zones, not only on the
   battlefield, and it sets the base power and toughness in layer 7a before
   other P/T effects. "You" is the ability's controller: on the battlefield
   that is the permanent's current controller; in any other zone (hand,
   library, graveyard, exile, command zone) it is the card's owner/controller.
3. **Continuous recomputation** — power and toughness are each equal to the
   current number of lands that player controls; they update immediately
   whenever a land enters, leaves, changes control, or stops being a land, with
   no stack and no trigger. It counts every permanent with the land type that
   player controls, including basic lands, nonbasic lands, land creatures,
   artifact lands and land tokens. It does not count land *cards* in other
   zones, and it does not count "lands you own" if controlled by another
   player.
4. **Layer interaction** — as a layer-7a CDA it is applied before:
   - layer 7b (other base P/T setting effects such as "becomes a 4/4"),
   - layer 7c (+N/+M pumps, including +2/+2-type effects and anthem bonuses),
   - layer 7d (+1/+1 and -1/-1 counters),
   - layer 7e (P/T switching).
   A +1/+1 counter on Flora Colossus adds 1 to both power and toughness on top
   of the land count. If another effect sets its base P/T, dependency is
   resolved per the layer rules.
5. **State-based actions** — if its controller controls zero lands and nothing
   else pumps it, its toughness is 0 and it is put into its owner's graveyard
   as a state-based action. If its controller controls lands and it is somehow
   reduced below 0 toughness by -X/-X, it dies.
6. **Choices** — none. There is no target, no mode and no "may". H and B must
   both compute P/T with the same land count and the same controller; the bot
   must not use a stale static P/T.

### Edge cases

- On the battlefield, "you" is the current controller; if Flora Colossus
  changes controller, its P/T immediately becomes the new controller's land
  count.
- In the graveyard (e.g. for "creature card in your graveyard with power X"),
  its P/T equal its owner's land count (the owner controls the card while it is
  not on the battlefield).
- Land tokens and animated lands count; lands that are also creatures count
  once each.
- A land that leaves the battlefield lowers the P/T immediately; if this drops
  toughness to 0, SBA applies.
- A "destroy all lands" effect can reduce its toughness mid-resolution; SBA
  are checked after the spell resolves.
- Hexproof does not prevent "destroy all creatures" or "each player
  sacrifices a creature" (non-targeting).
- Hexproof does not stop the controller's own spells, and does not stop
  opponents' non-targeting effects.
- If an effect grants it hexproof when it did not have it, or removes
  hexproof, targeting legality changes immediately.
- The printed `*`/`*` must never be parsed as 0 by the engine; the CDA must
  supply the real values in every zone.
- If it is copied, the copy's CDA uses the copy controller's land count.
- If it is a commander, "commander damage" and its P/T are computed normally.

### Shared primitives needed

- **[new]** CDA model that functions in all zones and sets base P/T in layer
  7a, with a shared recomputation used by H and B.
- **[new]** live land-count query per controller (all land permanents,
  including tokens, animated lands and land creatures).
- **[new]** layer engine ordering (7a base setting, 7b setting, 7c pumps,
  7d counters, 7e switching) so pumps and counters compose correctly.
- **[new]** full hexproof targeting restriction (opponents only) integrated
  with all targeting paths, including the H UI and bot target legality.
- **[new]** P/T-driven state-based actions (0 toughness, lethal damage) with
  CDA values, and combat damage using the computed toughness.
- **[partial]** the current `TabletopCardItem.counters` integer and printed
  P/T parsing cannot represent `*`/`*` or a live CDA; `getEffectiveCreaturePower`
  is a static helper and is insufficient.
- **[new]** bot policy that re-evaluates the CDA before attacking, blocking or
  targeting.

---

## 788. Ready to Rumble

- **scryfall_id:** `16998689-345d-41e3-a368-e97b696ed689`
- **Mana cost / CMC:** `{4}{R}` / 5
- **Type line:** Sorcery
- **Colors / identity:** R
- **Keywords:** none
- **Oracle text:**

> Choose one —
> • Ready to Rumble deals 5 damage to target creature or planeswalker.
> • Destroy target artifact.

### Abilities, triggers, statics and choices

1. **Modal spell — "Choose one"** — a sorcery with two modes. Exactly one mode
   is chosen as part of casting (CR 601.2b), before targets are chosen. The
   spell is cast at sorcery timing with an empty stack. Because both modes
   require a target, the chosen mode must have a legal target at cast; if
   neither mode has a legal target, the spell cannot be cast. You may choose a
   mode only if you can choose legal targets for it; you cannot choose both
   modes.
2. **Mode 1 — "deals 5 damage to target creature or planeswalker"** — target
   any creature or planeswalker, controlled by any player. If the target is a
   creature, mark 5 damage on it (state-based actions check lethal damage); if
   it is a planeswalker, remove 5 loyalty counters (CR 306.8: damage dealt to
   a planeswalker causes that many loyalty counters to be removed). Damage is
   dealt by the spell (red source); damage prevention/replacement effects apply
   (protection from red, "prevent all damage", damage doubling, "damage can't
   be prevented"). Indestructible does not prevent damage or loyalty loss.
   If the target is a battle, it is not legal (only creature or planeswalker).
3. **Mode 2 — "Destroy target artifact"** — target any artifact, controlled by
   any player. Destroy as the spell resolves; indestructible/regeneration (for
   artifact creatures with regeneration) and "can't be destroyed" replacement
   effects apply. Artifact creatures are legal; nonartifact permanents are
   not.
4. **Target legality and fizzling** — the chosen mode's target is checked at
   cast and again at resolution. If the target is illegal at resolution (left
   the battlefield, stopped being a creature/planeswalker/artifact, gained
   protection/hexproof/shroud), the whole spell does not resolve; for this
   single-mode spell that means no effect at all. Hexproof/shroud/protection
   from red and ward apply to mode 1; hexproof/shroud/protection from red also
   apply to mode 2.
5. **Choices** — the mode choice and the target choice belong to the caster.
   H picks the mode and target; B must use the shared modal-spell resolver
   (mode legality plus target legality) and a deterministic policy (e.g.
   prefer the damage mode when a profitable creature/planeswalker exists,
   otherwise destroy a key artifact). The two seats must not diverge on
   whether a mode is legal.
6. **No other effects** — the spell is a single mode, one target, no additional
   costs, no kicker, no entwine. It goes to the graveyard after resolution.

### Edge cases

- You cannot choose a mode with no legal target; if only the artifact mode is
  legal, you must choose it.
- If the target is a creature with protection from red, mode 1 is illegal (or
  the damage is prevented); if it is the only target, you cannot choose mode 1.
- Damage to a planeswalker removes loyalty counters even if the planeswalker
  has indestructible; if loyalty reaches 0, it is put into the graveyard as a
  state-based action.
- A creature dealt 5 damage survives if its toughness is greater than 5 or it
  has damage prevention; it is not automatically destroyed.
- Deathtouch does not apply (the spell has no deathtouch).
- If the target is an artifact creature, either mode can target it (mode 1 as
  a creature, mode 2 as an artifact), but only one mode is chosen.
- If the target stops being an artifact but is still a creature and mode 2 was
  chosen, the spell fizzles.
- If the target is an artifact that is also a land (e.g. an artifact land) and
  mode 2 is chosen, it is legal.
- If the mode-2 target has indestructible, the spell resolves but the artifact
  survives.
- If the spell is copied, the copy's controller chooses the mode and targets
  independently (copies of modal spells copy the mode? A copy of a modal spell
  copies the mode chosen; the copy's controller doesn't re-choose unless the
  copy effect says so. For "copy target spell" the copy has the same mode and
  targets). The audit should model the actual copy rule: the copy has the
  same mode and target as the original.
- Ward triggers on cast when the spell targets; if unpaid, the spell is
  countered and no mode resolves.

### Shared primitives needed

- **[new]** modal spell framework ("choose one"), mode choice at cast, legal
  mode/target coupling, and fizzle rules for the chosen mode.
- **[new]** target descriptor "creature or planeswalker, any controller" and
  "artifact, any controller", plus protection/hexproof/shroud/ward checks.
- **[new]** damage effect with planeswalker loyalty removal (not the same as
  damage to a player/creature), damage prevention/replacement, and
  indestructible interaction.
- **[partial]** `getTargetingSpec`/`parseCardEffects` can emit a generic
  damage or destroy node, but cannot express modal alternatives, type unions,
  or loyalty removal.
- **[new]** shared H/B modal resolver and bot mode/target policy.
- **[new]** damage-to-planeswalker event and loyalty-counter bookkeeping
  (distinct from +1/+1 counters).

---

## 789. Zariel, Archduke of Avernus

- **scryfall_id:** `7be5b866-d479-4698-98b2-87a973f6b8f6`
- **Mana cost / CMC:** `{2}{R}{R}` / 4
- **Type line:** Legendary Planeswalker — Zariel
- **Loyalty:** 4 (enters with 4 loyalty counters; not a creature)
- **Colors / identity:** R
- **Keywords:** none
- **Oracle text:**

> +1: Creatures you control get +1/+0 and gain haste until end of turn.
> 0: Create a 1/1 red Devil creature token with "When this token dies, it deals 1 damage to any target."
> −6: You get an emblem with "At the end of the first combat phase on your turn, untap target creature you control. After this phase, there is an additional combat phase."

### Abilities, triggers, statics and choices

1. **Planeswalker baseline** — Zariel enters the battlefield with four loyalty
   counters (printed loyalty). It is a legendary planeswalker permanent, not a
   creature. It can be attacked (the attacking player may choose Zariel as the
   attack target if its controller controls it), blocked by creatures when
   attacked, targeted by "target planeswalker" effects and damaged; damage
   removes that many loyalty counters; at 0 loyalty it is put into its owner's
   graveyard as a state-based action. The legend rule applies to two
   permanents named "Zariel, Archduke of Avernus". Noncombat damage to a
   planeswalker from a spell/ability removes loyalty counters.
2. **Loyalty ability timing** — each loyalty ability is an activated ability
   that may be activated only at sorcery timing: during the controller's main
   phase, while the stack is empty, while that player has priority. A player
   may activate only one loyalty ability of each planeswalker they control each
   turn (CR 606.3), and only once per turn per planeswalker. Summoning
   sickness does not apply. The loyalty change is a cost: +1 adds one loyalty
   counter; 0 changes nothing; −6 removes six loyalty counters and can be
   activated only if Zariel has at least six loyalty. The cost is paid on
   activation; the effect uses the stack.
3. **+1 — "Creatures you control get +1/+0 and gain haste until end of
   turn."** — as the ability resolves, it creates a continuous effect that
   applies to the creatures you control **at that moment** (CR 611.2c). The
   set is fixed at resolution: creatures that enter later this turn do not get
   the bonus. It grants +1/+0 (layer 7c) and haste (layer 6). Haste lets those
   creatures attack and use `{T}` abilities despite summoning sickness; it
   does not override "can't attack" effects and does not untap them. The effect
   expires at cleanup. If a creature leaves the battlefield and returns, it is
   a new object and is not affected. If a creature changes controller after
   resolution, it keeps the bonus (the effect is tied to the objects, not to a
   control condition).
4. **0 — create a 1/1 red Devil token with a death trigger** — create one 1/1
   red Devil creature token under Zariel's controller's control. The token's
   ability is `When this token dies, it deals 1 damage to any target.` The
   trigger is a leaves-the-battlefield/dies trigger of the token. It triggers
   when the token is put into a graveyard from the battlefield; it is put on
   the stack controlled by the token's controller at the time it died. The
   target ("any target") is chosen when the trigger is put on the stack, not
   when the token is created. If there is no legal target at that time, the
   trigger is removed. On resolution, the token (using last known information
   if it has already ceased to exist) deals 1 damage to the chosen target. If
   the token is exiled or otherwise leaves without dying, the trigger does not
   fire. The damage is exactly 1 regardless of the token's power, counters or
   pumps. Multiple Devils each trigger separately.
5. **−6 — emblem** — you get an emblem with the quoted triggered ability. An
   emblem is not a permanent and cannot be targeted, destroyed, exiled or
   otherwise interacted with; it exists in the command zone for the rest of
   the game and is controlled by the player who got it. The emblem's ability
   triggers at the end of the **first combat phase on your turn** (the
   beginning of the end-of-combat step of that phase). It triggers only on
   that player's turns, and only for the first combat phase of the turn (a
   turn with multiple combat phases gets one trigger per emblem). If the
   emblem is obtained after that point in a turn, it does not trigger that
   turn.
6. **Emblem resolution — untap and additional combat** — on resolution,
   untap target creature you control (the target is chosen when the trigger is
   put on the stack; it must be a creature you control at that time and must
   still be a creature you control at resolution). Then, after the current
   (first) combat phase, there is an additional combat phase. The untap happens
   first; then the additional combat phase follows immediately after the first
   combat phase (before the second main phase and the rest of the turn). If the
   target is illegal at resolution, the whole ability does not resolve: no
   untap and no additional combat phase (it is a targeted ability). If there
   are no legal creatures to target when the trigger would go on the stack, it
   is removed and no extra combat occurs. The additional combat phase does not
   untap other creatures; only the targeted creature is untapped. The extra
   combat has its own beginning of combat, declare attackers, declare
   blockers, combat damage and end of combat steps.
7. **Choices** — loyalty ability choice belongs to the controller (which of
   +1/0/−6 and when). The +1's effect has no target. The 0's token-death
   trigger chooses its target at death (the token's controller). The −6 emblem
   trigger chooses "target creature you control". H and B must share the same
   emblem trigger and the same creature target legality; the bot must have a
   deterministic loyalty-ability policy (e.g. +1 when ahead on board, 0 to
   build blockers, −6 when at ≥6 loyalty and an extra combat is profitable).

### Edge cases

- Zariel cannot use −6 until it has at least six loyalty (printed 4; needs two
  +1 activations or other loyalty additions).
- Only one loyalty ability per turn; activating +1 twice in one turn is
  illegal even if loyalty allows it (unless an effect grants extra loyalty
  activations, which is not on this card).
- The +1 pump affects noncreature permanents that are not creatures? No — only
  creatures you control at resolution. It does not affect Zariel.
- A creature that enters after the +1 resolves does not get +1/+0 or haste.
- A creature that was already on the battlefield but becomes a creature later
  this turn (e.g. an animated land) is not affected; it was not a creature at
  resolution.
- The +1's haste does not let a creature attack if another effect says it
  can't attack, and does not untap an already-tapped creature.
- If Zariel leaves the battlefield, the +1 and the emblem persist (the emblem
  is independent; the +1 is already created).
- If Zariel is destroyed in response to a loyalty ability, the ability still
  resolves (the cost was paid; the source leaving does not counter it) — but
  the +1's creatures are still affected; the 0 still creates the token; the
  −6 still gives the emblem.
- The Devil token's death trigger: if the token dies at the same time as other
  permanents, its trigger goes on the stack after state-based actions; the
  token has already ceased to exist but its last known information is used for
  the damage source.
- The Devil token's damage is dealt by the token; protection from red applies
  to the target, and damage prevention/replacement applies. The token's color
  is red.
- If the Devil token is exiled instead of dying, no damage trigger.
- If the Devil token's controller changes before it dies, the new controller
  controls the death trigger and chooses the target.
- If the Devil token dies with no legal "any target", the trigger is removed.
- The emblem's trigger fires only at the end of the first combat phase on the
  emblem controller's turn; if the turn has no combat phase, it never fires.
- If the emblem is created during the first combat phase, it can trigger at
  the end of that phase; if created after the end-of-combat step, it waits for
  the next turn.
- Multiple Zariel emblems each trigger, creating multiple additional combat
  phases (ordered by the stack; the last created extra combat is resolved
  first per the extra-turn/extra-phase ordering).
- The extra combat phase is created even if the untap target is somehow
  untapped already (untap is a no-op) as long as the target is legal.
- If the untap target leaves in response, the ability does not resolve and no
  extra combat happens.
- The current engine stores loyalty in the same `counters` integer as +1/+1
  counters; that must be split, or the +1/−6 and proliferate interactions
  will be wrong.
- Planeswalker combat: damage from an unblocked attacker removes loyalty;
  excess trample damage from a creature attacking Zariel is assigned to Zariel
  (the planeswalker), not to its controller.

### Shared primitives needed

- **[new]** planeswalker permanent model: printed loyalty, entering with
  loyalty counters, loyalty as distinct counter state, sorcery-timing loyalty
  abilities, one per turn per planeswalker, 0-loyalty SBA, attack/block/damage.
- **[new]** damage-to-planeswalker handling (loyalty counter removal) shared
  with Ready to Rumble and other damage effects.
- **[new]** continuous "+N/+0 and gain haste until end of turn" effect with
  fixed-set-at-resolution semantics and layer 6/7c ordering.
- **[new]** token with an embedded dies trigger ("when this token dies, it
  deals 1 damage to any target") and "any target" descriptor, including
  last-known-information damage source and no-legal-target removal.
- **[new]** emblem model: non-permanent command-zone marker, untargetable,
  with a triggered ability; multiple emblems stack.
- **[new]** end-of-combat trigger bus for "at the end of the first combat
  phase on your turn" (per-emblem, only the first combat phase, only that
  player's turn).
- **[new]** additional combat phase insertion after the current combat phase,
  with a full extra combat (and interaction with extra turns/phases ordering).
- **[new]** "target creature you control" target descriptor and shared H/B
  target legality; trigger removed if no legal target.
- **[new]** bot loyalty-ability policy and extra-combat evaluation.

---

## 790. Efteekay, Flame of the Kav

- **scryfall_id:** `0c93f458-ed86-4b48-99dd-32801566e2e7`
- **Mana cost / CMC:** `{4}{R}{G}` / 6
- **Type line:** Legendary Creature — Kavu Soldier
- **Power/toughness:** 4/2
- **Colors / identity:** G, R
- **Keywords:** Eminence (ability word)
- **Oracle text:**

> Eminence — As long as Efteekay is in the command zone or on the battlefield, other Kavu spells you cast cost {1} less to cast.
> Whenever Efteekay or another Kavu you control enters, it deals damage equal to its power to target creature.

### Abilities, triggers, statics and choices

1. **Eminence — static cost reduction in two zones** — "As long as Efteekay is
   in the command zone or on the battlefield, other Kavu spells you cast cost
   {1} less to cast." This is a static ability with a zone condition (Eminence
   is an ability word with no rules meaning). The ability functions only while
   Efteekay is in the command zone or on the battlefield; it does not function
   in the hand, library, graveyard, exile or stack. "You cast" means the
   spell's caster is Efteekay's controller. "Other" excludes Efteekay itself,
   so casting Efteekay gets no reduction from its own ability. Each Efteekay
   that is simultaneously in one of those zones provides its own {1}
   reduction; multiple such abilities stack.
2. **Kavu spell test** — the spell being cast must have the Kavu subtype (a
   creature subtype). This includes Kavu creature cards, Kavu creature spells
   with additional types, and creature spells that are Kavu due to a
   characteristic-defining ability (e.g. changeling, which makes the creature
   every creature type in all zones). It does not apply to non-Kavu spells,
   and does not apply to Kavu permanents put onto the battlefield without
   being cast.
3. **Cost-reduction mechanics** — the reduction is `{1}` generic per
   applicable Eminence. It is applied during the cost calculation (CR 601.2f):
   start from the mana cost or alternative cost, add additional costs and cost
   increases (including commander tax), then subtract cost reductions. It
   reduces only the generic component; it can never reduce colored or hybrid
   mana, and any excess reduction beyond the generic component is lost (a
   `{G}` Kavu spell is still `{G}`, not free). It applies to alternative costs
   and to additional costs. The condition is evaluated as the spell is cast,
   while the cost is locked in; if Efteekay leaves the command zone/battlefield
   after the spell is on the stack, the already-paid cost does not change.
4. **ETB trigger — "Whenever Efteekay or another Kavu you control enters, it
   deals damage equal to its power to target creature."** — a triggered ability
   that fires whenever a Kavu permanent controlled by Efteekay's controller
   enters the battlefield, including Efteekay itself. "You control" is
   evaluated for Efteekay's controller (the ability's controller); a Kavu
   entering under a different player's control does not trigger it. If
   Efteekay changes controller, "you" changes to the new controller. The
   trigger fires once per permanent that enters; if several Kavu enter
   simultaneously, each creates its own trigger. The trigger's controller is
   Efteekay's controller; the damage source is the **entering Kavu** ("it").
5. **Damage amount and timing** — "it deals damage equal to its power to
   target creature." The power is the entering Kavu's current effective power
   as the trigger resolves (counters, pumps, continuous effects included); if
   the Kavu has left the battlefield by then, use its last known information
   for power and still deal the damage. The target is any creature, any
   controller, chosen when the trigger is put on the stack; the entering Kavu
   itself is a legal target. If no legal target exists, the trigger is
   removed. If the target is illegal at resolution, no damage is dealt. The
   damage is dealt by the Kavu (its colors, deathtouch/lifelink if it had
   them, etc.); 0 power deals 0 damage. This is an enters-the-battlefield
   trigger, not an "enters or dies" trigger; it does not trigger when a Kavu
   leaves the battlefield.
6. **Choices** — the ETB trigger's target is chosen by the trigger's
   controller (Efteekay's controller). H picks the target; B must use the
   shared target-legality resolver and a deterministic policy (e.g. the worst
   creature, or the best creature to kill with the entering Kavu's power).
   There is no choice for the Eminence cost reduction; it is mandatory.
7. **No other abilities** — Efteekay is a 4/2 legendary Kavu Soldier with no
   other keyword abilities. The card is not a commander-only card, but the
   Eminence ability explicitly references the command zone, so command-zone
   state must exist for 100% support.

### Edge cases

- Eminence applies while Efteekay is in the command zone; if the format has no
  command zone, the ability is inert.
- Eminence does not reduce Efteekay's own cost ("other"), including its
  commander tax.
- Eminence reduces a Kavu spell's generic cost only; a `{1}{R}` Kavu becomes
  `{R}`, a `{R}` Kavu stays `{R}`, and a `{2}{G}` Kavu becomes `{1}{G}`.
- The reduction applies to commander tax and other additional costs, and to
  alternative costs; it is applied after increases.
- If Efteekay is in the command zone and you cast a Kavu, the reduction
  applies; the ETB trigger does not (Efteekay is not on the battlefield).
- If you cast Efteekay while another Efteekay is in the command zone/battlefield,
  the other one's Eminence reduces Efteekay's cost by {1} (Efteekay is "other"
  relative to the other copy).
- A changeling creature spell is a Kavu spell and gets the reduction.
- A Kavu entering the battlefield under an opponent's control does not trigger
  Efteekay's ability.
- A Kavu entering without being cast (reanimated, token, blinked) still
  triggers the ETB ability.
- Efteekay's own entry triggers its ability; if it is the only creature, it can
  target itself and deal 4 damage to itself (it survives with 0 toughness? 4/2
  with 4 damage → lethal; it dies as a state-based action after the trigger
  resolves).
- If Efteekay enters and its trigger targets a creature, and Efteekay is
  destroyed in response, the trigger still resolves and uses last known
  information for its power (4) to deal damage.
- If the entering Kavu has counters or a pump, the damage uses the pumped
  power; if it has 0 power, 0 damage.
- The trigger is mandatory and cannot be declined; if there is a legal target,
  it must be chosen. If no creature exists, the trigger is removed.
- The damage is not combat damage and is not prevented by "prevent all combat
  damage"; protection from the Kavu's colors and damage prevention apply.
- If the entering Kavu is a token that ceases to exist after entering, the
  trigger still resolves with last known information.
- If multiple Kavu enter simultaneously, each trigger targets separately and
  resolves separately; the same creature can be targeted by multiple triggers.
- "Kavu you control enters" uses the permanent's characteristics as it enters;
  a creature that enters as a non-Kavu and becomes Kavu later does not trigger.
- The ability is not a "may"; the bot must not skip it when a legal target
  exists.

### Shared primitives needed

- **[new]** command-zone state and static abilities that function from the
  command zone (Eminence).
- **[new]** generic-only cost-reduction engine applied after additional costs
  and increases, with alternative costs, commander tax, and "other [subtype]
  spells you cast" filtering; shared by H and B.
- **[new]** subtype-based spell filter using all-zone characteristics
  (including changeling) for cost reduction.
- **[new]** subtype-based ETB trigger bus ("whenever [subtype] you control
  enters") with per-entering-object triggers and trigger controller separate
  from the entering object.
- **[new]** damage equal to the source's power with last-known-information
  handling when the source has left the battlefield, and "target creature"
  any-controller targeting.
- **[new]** shared H/B target legality and deterministic target policy for the
  ETB damage.
- **[partial]** `cardRules/recursion-power.ts` has a Goreclaw cost-reduction
  helper for a specific card; generalize it to an Eminence/subtype reducer and
  integrate commander tax.
- **[new]** bot policy for using the cost reduction and for ETB damage targets.

---

## Cross-slice notes

- None of these ten cards is fully supported by the current parsers. The
  closest partial overlaps are: flying (Eternal Dragon, Spontaneous Flight
  counter), a generic destroy node (Gallant Strike, Ready to Rumble mode 2),
  a generic damage node (Ready to Rumble mode 1, Efteekay's ETB), a
  card-specific land search (Eternal Dragon's Plainscycling), and a
  card-specific cost reduction (Efteekay's Eminence) — each is card-specific
  or type-blind and cannot be counted as support.
- The ten cards exercise: per-player upkeep triggers and life loss/draw
  (Seizan), graveyard-activated abilities and cycling (Eternal Dragon), named
  keyword counters and temporary pump (Spontaneous Flight), exert and trample
  (Nef-Crop Entangler), Adventure with extra turns and cast-from-exile (Twice
  Upon a Time), toughness-filtered destruction and cycling (Gallant Strike),
  a CDA P/T and hexproof (Flora Colossus), modal spells and damage to
  planeswalkers (Ready to Rumble), planeswalker loyalty abilities, tokens with
  death triggers, emblems and additional combat (Zariel), and command-zone
  static cost reduction plus subtype ETB damage (Efteekay).
- The single largest shared dependencies are: (1) a layer/continuous-effect
  engine with named counters distinct from the current `counters` integer,
  (2) a real trigger bus (upkeep per player, ETB subtype, dies, end of combat,
  cast restrictions), (3) a zone model (hand, library, graveyard, exile, stack,
  command zone, battlefield) with activation/timing legality, and (4) one
  shared H/B resolver for targets, modes, searches and optional choices.
