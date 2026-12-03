# Batch 7, slice 09 — rules audit (data rows 681–690)

Read-only audit. No application code, ledger row or test was changed. Each
section records what 100% rules support would require for both the human
tabletop seat and the bot seat; an audit is not an implementation and must not
be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 681–690
  excluding the header (batch 7, slice 9).
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only
  with `node:sqlite`. Name, mana cost, mana value, type line, Oracle text,
  P/T, colors, keywords and printing were read from that table by
  `scryfall_id`. The catalog stores one row per `scryfall_id`, with the full
  `type_line` and `oracle_text` joined across faces and front-face-only
  columns for `mana_cost`, `cmc`, `power` and `toughness`; multi-face details
  are called out per card below.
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
| 681 | 7 | The Emperor of Palamecia // The Lord Master of Hell | `3d75e8fd-6139-4b10-9ce3-195b47d72e0c` | FIN 219 |
| 682 | 7 | Arachnoid Adaptation | `8278069a-bd92-40ee-b7d5-e740dddb00fa` | MOM 175 |
| 683 | 7 | Ghoul's Feast | `a2909e6e-d196-4654-9193-2c9e0cfd90ee` | DDJ 67 |
| 684 | 7 | Burning Shield Askari | `486547cd-d2e7-4c46-9f7b-81c4267d65cc` | MIR 162 |
| 685 | 7 | Elder of Laurels | `32b82ef0-c974-4357-b21a-4c2a28ec7279` | ISD 177 |
| 686 | 7 | Desperate Castaways | `98a92dde-7a84-40fb-a11e-54c7d3057126` | XLN 101 |
| 687 | 7 | Breaking // Entering | `66724f4e-59dd-4c70-b09b-49947320e6d1` | DGM 124 |
| 688 | 7 | Ghitu War Cry | `c9786c4f-f09b-46ce-966c-10efb1e5e609` | ULG 78 |
| 689 | 7 | Earth-Cult Elemental | `fa05f317-b2f8-4eea-951b-0c374774764b` | AFR 141 |
| 690 | 7 | Containment Breach | `0dcca120-b72e-4007-98e1-cb22e7b9a705` | STX 125 |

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
  damage step, no reach-based blocking, no flanking, no attack-restriction
  model, and no pump. Bots use deterministic heuristics and a fixed static
  catalog.
- Multi-face cards are handled front-face-only throughout via `split('//')`;
  the combined `oracle_text` with its lone `—` separator is not split into
  faces.

---

## 681. The Emperor of Palamecia // The Lord Master of Hell

- **scryfall_id:** `3d75e8fd-6139-4b10-9ce3-195b47d72e0c`
- **Mana cost / CMC:** `{U}{R}` / 2 (front face). The back face has no mana
  cost and is reached only by transforming, never cast.
- **Type line:** Legendary Creature — Human Noble Wizard // Legendary
  Creature — Demon Noble Wizard
- **Power/toughness:** 2/2 (front face). The catalog row stores front-face
  P/T only; the back-face P/T must be read from the card's back-face data and
  is not in `cards`.
- **Colors / identity:** U, R
- **Keywords:** Starfall, Transform (Starfall is an ability word with no rules
  meaning; Transform is the DFC mechanic)
- **Oracle text:**

> {T}: Add {U} or {R}. Spend this mana only to cast a noncreature spell.
> Whenever you cast a noncreature spell, if at least four mana was spent to cast it, put a +1/+1 counter on The Emperor of Palamecia. Then if it has three or more +1/+1 counters on it, transform it.
> —
> Starfall — Whenever The Lord Master of Hell attacks, it deals X damage to each opponent, where X is the number of noncreature, nonland cards in your graveyard.

### Abilities, triggers, statics and choices

1. **Transforming double-faced card (CR 711)** — one card, two faces. It enters
   the battlefield front face up. It can never be cast, played or put onto the
   battlefield back face up by its own rules. Transforming does **not** cause
   it to leave the battlefield: no enters/leaves-the-battlefield trigger, no
   summoning-sickness reset, and `tapped` plus all counters carry over.
   Transforming is a single permanent changing characteristics, not two
   permanents. Only the current face's abilities, type line, P/T, colors,
   keywords and name are active.
2. **Front-face mana ability — `{T}: Add {U} or {R}`** — a mana ability: it does
   not use the stack, cannot be responded to, and can be activated while
   casting a spell. The controller chooses U **or** R for each activation; the
   produced unit is a normal mana unit of that color. Because the source is a
   creature without haste, the `{T}` cost cannot be paid on the turn it entered
   (summoning sickness, CR 302.6) unless it has haste; the engine must enforce
   this exactly as for any other `{T}` creature ability.
3. **Spend restriction — “Spend this mana only to cast a noncreature spell.”**
   The produced mana is a *restricted* mana unit, not generic mana. It may be
   spent only as part of the mana cost of a noncreature spell (any artifact,
   enchantment, instant, sorcery, planeswalker or battle spell; **not** a
   creature spell, including artifact creatures and enchantment creatures,
   because those are creature spells). It may **not** be spent on activated
   abilities, on additional non-mana costs, or on any cost of a creature
   spell. The restriction applies per unit; when the same spell uses several
   sources, each source's own restriction is checked. Unspent restricted mana
   empties at the normal step/phase boundary.
4. **Cast trigger — “Whenever you cast a noncreature spell, if at least four
   mana was spent to cast it …”** — triggered ability with an intervening
   “if”. It triggers for the controller of the Emperor (the “you” is the
   Emperor's controller and the caster), only when a **noncreature** spell is
   put on the stack. The condition is the actual amount of mana spent to cast
   that spell, computed at cast time: generic and colored mana paid after
   reductions/additional costs and any `{X}` paid all count; cost reductions
   lower the amount; “without paying its mana cost”, alternative costs paid
   without mana, and phyrexian life payments contribute no mana. The condition
   is checked when the trigger would fire and again at resolution; if false it
   never goes on the stack (or is removed if false at resolution, though the
   amount is normally fixed).
5. **Counter and transform rider** — as the trigger resolves, put one +1/+1
   counter on The Emperor of Palamecia, **then** check whether it has three or
   more +1/+1 counters and, if so, transform it. The check uses only
   **+1/+1** counters (not the undifferentiated integer that also stores
   loyalty elsewhere). If the Emperor has left the battlefield by resolution,
   the counter cannot be put on and the transform instruction does nothing.
   If a “can't transform” effect is active, skip the transform. The transform
   happens as the same resolution, after the counter; the permanent keeps its
   counters.
6. **Back-face attack trigger — “Starfall — Whenever The Lord Master of Hell
   attacks, it deals X damage to each opponent, where X is the number of
   noncreature, nonland cards in your graveyard.”** — a triggered ability
   active only while the back face is up. It triggers when the back face is
   **declared** as an attacker (not when it is put onto the battlefield
   attacking), once per combat. X is computed as the trigger resolves from the
   controller's graveyard and counts **cards that are neither creature nor
   land** (instants, sorceries, artifacts, enchantments, planeswalkers,
   battles; a card with multiple card types counts only if it has neither
   creature nor land). It deals X damage to **each opponent** (all other
   players in multiplayer); X may be 0, in which case the trigger still
   resolves and deals 0. It is noncombat damage, not combat damage.
7. **Name change and legend rule** — after transforming, the name is “The Lord
   Master of Hell”; the legend rule compares current names. A transformed copy
   and an untransformed copy do not share a name, so the rule does not force a
   sacrifice between them. Conversely, two copies that are both on the same
   face conflict.
8. **Face selection / display** — the board must show the front face by
   default, flip to the back face on transform, and drive targeting, P/T,
   keywords, colors and abilities from the face currently up. The combined
   catalog `type_line` (`//`) and `oracle_text` (lone `—`) must be split into
   per-face data rather than parsed as one block.

### Edge cases

- The `{T}` mana ability is usable only while the front face is up; the back
  face has no mana ability.
- Restricted mana cannot be used to pay the generic part of a *creature*
  spell, even a colorless artifact creature, and cannot pay for an activated
  ability.
- “At least four mana was spent” counts total mana spent on the noncreature
  spell, including mana that was not produced by the Emperor.
- Multiple noncreature spells in one turn each trigger separately; three
  triggers can stack and the transform check happens on each resolution, so
  the second resolution may transform before the third resolves (the third
  then finds the back face and its front-face counter/transform instruction
  does nothing because the ability no longer exists).
- If the Emperor is destroyed in response to its own cast trigger, the trigger
  resolves with no counter and no transform.
- Transform does not clear damage marked on the permanent, counters, tapped
  state or attachments.
- If the back face attacks and the graveyard count is 0, X = 0; damage is
  still “dealt” (relevant to damage-triggered abilities).
- “Each opponent” must be enumerated across all opponents, not just one.
- If an effect causes the front face to transform at instant speed outside
  this trigger, the same face-swap rules apply.
- The back-face P/T is not in the catalog row; the resolver must load it from
  the card's face data or the implementation cannot compute combat correctly.

### Shared primitives needed

- **[new]** transform-DFC state machine: per-face characteristics, transform
  action, retention of tapped/counters/attachments, no zone change, current
  name for the legend rule.
- **[new]** per-face Oracle/type splitter (the catalog's `—` separator and
  `//` type join) used by H and B.
- **[partial]** restricted mana units (`filtered-mana.ts`,
  `restricted-mana.ts`, `chosen-mana.ts` exist for specific cards): generalise
  to a “noncreature spell only” spend restriction integrated with
  `canPayMana`/`spendMana`.
- **[new]** “mana spent to cast this spell” tracking on each cast, surviving
  cost reductions, alternative costs, phyrexian payments and `{X}`.
- **[new]** cast-trigger bus for “whenever you cast a [type] spell” with an
  intervening condition.
- **[partial]** +1/+1 counters exist as an integer but must be a distinct
  +1/+1 counter kind, placed by effects and checked by threshold.
- **[new]** graveyard card-type count (noncreature, nonland) for the back face.
- **[new]** attack-declaration trigger bus with per-opponent damage.
- **[new]** bot policy for facing/transform timing and for tracking the
  four-mana condition and restricted mana.

---

## 682. Arachnoid Adaptation

- **scryfall_id:** `8278069a-bd92-40ee-b7d5-e740dddb00fa`
- **Mana cost / CMC:** `{G}` / 1
- **Type line:** Instant
- **Colors / identity:** G
- **Keywords:** none
- **Oracle text:**

> Target creature gets +2/+2 and gains reach until end of turn. Untap it.

### Abilities, triggers, statics and choices

1. **Cast and targeting** — an instant, cast at instant timing with priority.
   “Target creature” has no controller restriction: any creature on the
   battlefield, including an opponent's, is legal. The spell cannot be cast
   with no legal target. The target must be a creature at cast and at
   resolution; if it stops being a creature or leaves the battlefield before
   resolution, the whole spell does not resolve (no pump, no reach, no untap).
2. **+2/+2 until end of turn** — a continuous power/toughness modifier, not
   +1/+1 counters. It stacks with other pumps and with counters, is applied in
   the power/toughness layer, and is removed in the cleanup step. Multiple
   copies of the spell create independent +2/+2 effects.
3. **Gain reach until end of turn** — a continuous keyword grant. “Reach” lets
   the creature block creatures with flying (CR 702.17). The grant is until end
   of turn and independent of the spell card after resolution; removing the
   spell from any zone does not remove it. If the creature already has reach,
   the grant is redundant. SBA and blocking legality must consult the granted
   reach.
4. **Untap it** — if the target is tapped, untap it as part of the same
   resolution. If it is already untapped, nothing happens. Untapping does not
   remove summoning sickness, does not grant an extra combat, and does not let
   an already-declared attacker block; its practical uses are untapping a
   creature tapped for a cost/attack so it can block or re-tap, or untapping
   after an activation.
5. **Choice** — the only choice is the target. There is no mode and no “may”.
   The controller (H) selects the target; the bot (B) must use one shared
   target-legality resolver and its own deterministic target policy.

### Edge cases

- Protection from green, hexproof, shroud and ward apply to the green spell;
  ward triggers on cast and must be paid or the spell is countered. If the
  target gains hexproof/shroud after being targeted, the spell does not
  resolve.
- If the target is a noncreature permanent (e.g., an uncrewed Vehicle), it is
  an illegal target.
- If the target is a creature that “can't have abilities” / “can't gain
  abilities”, the reach grant is nullified while the restriction applies, but
  the +2/+2 and untap still happen.
- Pumping an opponent's creature can enable or enlarge a block against the
  caster's own flyers; the bot must evaluate that, and the human must be
  allowed to target any creature.
- An untapped creature can still be targeted; the untap is a no-op.
- The pump ends at cleanup even if the creature is still on the battlefield;
  the untap is permanent.
- If the target leaves and returns as a new object before resolution, the
  original target is illegal.

### Shared primitives needed

- **[new]** targeted “+N/+M until end of turn” continuous effect in the P/T
  layer (only card-specific pump code exists today).
- **[new]** “gain keyword until end of turn” continuous keyword grant, with
  reach included in block-legality evaluation.
- **[new]** untap effect, distinct from the untap step and from summoning
  sickness.
- **[partial]** instant targeting exists but `getTargetingSpec` cannot express
  “target creature, any controller, pump/untap”; add a real target descriptor.
- **[new]** target-legality check at resolution (hexproof/shroud/protection/
  ward, creature type) shared by H and B.
- **[new]** cleanup of temporary effects at end of turn.
- **[new]** bot target policy for pump/untap tricks.

---

## 683. Ghoul's Feast

- **scryfall_id:** `a2909e6e-d196-4654-9193-2c9e0cfd90ee`
- **Mana cost / CMC:** `{1}{B}` / 2
- **Type line:** Instant
- **Colors / identity:** B
- **Keywords:** none
- **Oracle text:**

> Target creature gets +X/+0 until end of turn, where X is the number of creature cards in your graveyard.

### Abilities, triggers, statics and choices

1. **Cast and targeting** — instant speed; “target creature” with no controller
   filter, so any creature is a legal target. No legal target means the spell
   cannot be cast. If the target is illegal at resolution (left the
   battlefield, stopped being a creature, gained protection from black,
   hexproof/shroud after targeting), the spell does not resolve.
2. **Compute X at resolution** — X is the number of **creature cards** in
   **your** graveyard, where “your” is the spell's controller (the caster),
   evaluated as the spell resolves. The count is of cards, not permanents; it
   is taken at resolution, so a creature card removed from the graveyard in
   response lowers X and one added raises it.
3. **Creature-card test in the graveyard** — a card is a creature card if its
   graveyard-zone characteristics include the creature type. For ordinary
   cards that is the printed front face; for modal/transforming DFCs use the
   face that is up in the graveyard (front face); for split cards use the
   combined characteristics of both halves (a card with any creature half is a
   creature card); token cards that were put into a graveyard are not cards
   unless they are actual cards. Creature cards with additional types
   (artifact creature, enchantment creature) still count.
4. **+X/+0 until end of turn** — a continuous power-only modifier in the P/T
   layer; X can be 0, in which case the spell still resolves and applies
   +0/+0 (a legal no-op). It is not a counter, so it does not interact with
   proliferate, and it is removed at cleanup. Multiple copies stack
   independently.
5. **Choice** — target only. H picks the target; B uses the shared
   target-legality resolver and its own policy (e.g., prefer its attacker or a
   removal-relevant creature).

### Edge cases

- X is locked at resolution; the pump does not change if the graveyard
  changes afterward.
- Only the caster's graveyard is counted, never an opponent's.
- If the target is the caster's own creature, that creature being on the
  battlefield does not affect the graveyard count.
- A card that is a creature only on its back face is not a creature card in
  the graveyard (front face governs).
- If the target has protection from black or gains hexproof/shroud in
  response, the spell is removed without effect.
- If X is 0, the spell still resolves; do not treat it as “no target” or
  fizzle.
- If the spell is copied, each copy counts the graveyard separately at its own
  resolution.

### Shared primitives needed

- **[new]** dynamic pump whose magnitude is a zone count at resolution.
- **[new]** a filtered graveyard query (creature cards) with correct
  multi-face/split-card type determination, shared by H and B.
- **[new]** continuous +power-only until-end-of-turn effect.
- **[partial]** instant targeting, generalised to “target creature, any
  controller”.
- **[new]** resolution target-legality and protection/hexproof/ward checks.
- **[new]** bot target policy for power pump.

---

## 684. Burning Shield Askari

- **scryfall_id:** `486547cd-d2e7-4c46-9f7b-81c4267d65cc`
- **Mana cost / CMC:** `{2}{R}` / 3
- **Type line:** Creature — Human Knight
- **Power/toughness:** 2/2
- **Colors / identity:** R
- **Keywords:** Flanking
- **Oracle text:**

> Flanking (Whenever a creature without flanking blocks this creature, the blocking creature gets -1/-1 until end of turn.)
> {R}{R}: This creature gains first strike until end of turn.

### Abilities, triggers, statics and choices

1. **Flanking (CR 702.25) — triggered ability** — “Whenever a creature
   without flanking blocks this creature, the blocking creature gets -1/-1
   until end of turn.” It is a triggered ability controlled by the attacking
   creature's controller and uses the stack. It triggers once for **each**
   creature declared as a blocker of this creature if that blocker does not
   have flanking; a blocker with flanking is unaffected. If one creature
   blocks several flanking attackers, it gets one trigger per attacking
   flanking creature it blocks. It triggers only while Askari is the
   **attacked** creature — Askari blocking something does not trigger its own
   flanking. A creature put onto the battlefield blocking (without being
   declared) is not “blocking” for this trigger. The -1/-1 lasts until end of
   turn and reduces toughness, so a blocker reduced to 0 or less toughness
   dies as a state-based action when the trigger resolves.
2. **-1/-1 is a continuous effect, not a counter** — it does not remove
   +1/+1 counters and does not combine into the counter integer. Multiple
   flanking triggers stack and can kill a creature.
3. **Activated ability — `{R}{R}: This creature gains first strike until end
   of turn.`** — only Askari's controller may activate it, only while Askari is
   on the battlefield. Cost is `{R}{R}`, paid from the pool; there is no `{T}`
   in the cost, so it is **not** affected by summoning sickness and can be
   activated while Askari is tapped. It is not a mana ability and uses the
   stack; it can be activated any time the controller has priority, including
   before combat, after attackers/blockers are declared, or in response to
   other spells. Repeated activations are redundant. First strike is granted
   until end of turn.
4. **First-strike timing** — first strike changes which combat damage step the
   creature deals damage in (CR 510). Gaining first strike after the
   first-strike damage step has already happened does not create an extra
   damage step; the creature deals damage only in the regular combat damage
   step. The engine must model the first-strike damage step and evaluate the
   keyword at the time that step begins.
5. **Choices** — target/blocker choices are made by the respective players.
   H activates the ability from the permanent; B must use the same activation
   path (cost, timing, keyword grant) and a deterministic policy for when to
   activate.

### Edge cases

- A blocker with flanking (printed or granted) is exempt from this attacker's
  flanking trigger; gaining flanking before blockers are declared removes the
  trigger for that blocker.
- Removing Askari from combat/from the battlefield after blockers are declared
  does not undo a flanking trigger already on the stack; the -1/-1 still
  resolves.
- If the blocker is indestructible, it still gets -1/-1; only lethal-toughness
  destruction is prevented.
- Askari's own flanking does not trigger when it blocks or when another
  attacker is blocked.
- If the blocker has protection from red, does the flanking -1/-1 still
  apply? Flanking is not damage and not a targeted effect; protection does not
  stop a non-targeted continuous -1/-1 from a triggered ability of a red
  creature. Resolve the -1/-1 normally.
- Activating first strike while Askari is already in the regular damage step
  or after damage is dealt has no retroactive effect.
- If Askari is a token copy of itself, the copy has flanking and the activated
  ability.
- Summoning sickness does not restrict the `{R}{R}` activation.

### Shared primitives needed

- **[new]** declare-blockers trigger bus with attacker/blocker identity and
  per-blocker event.
- **[new]** flanking keyword implementation (and general keyword-granted
  variants) evaluated before the trigger.
- **[new]** continuous -1/-1 until end of turn in the P/T layer.
- **[new]** state-based action for toughness ≤ 0.
- **[new]** first-strike combat damage step (two damage steps), with keyword
  evaluated at each step.
- **[new]** activated ability with a mana cost and no tap cost, at instant
  timing, granting a keyword until end of turn.
- **[new]** mana-activation path for non-mana abilities shared by H and B.
- **[new]** bot policy for when to hold up / spend `{R}{R}` for first strike.

---

## 685. Elder of Laurels

- **scryfall_id:** `32b82ef0-c974-4357-b21a-4c2a28ec7279`
- **Mana cost / CMC:** `{2}{G}` / 3
- **Type line:** Creature — Human Advisor
- **Power/toughness:** 2/3
- **Colors / identity:** G
- **Keywords:** none
- **Oracle text:**

> {3}{G}: Target creature gets +X/+X until end of turn, where X is the number of creatures you control.

### Abilities, triggers, statics and choices

1. **Activated ability** — `{3}{G}` cost, no `{T}`. Only the controller may
   activate it, only while Elder of Laurels is on the battlefield. It uses the
   stack, can be activated any time the controller has priority (including
   during combat), and is unaffected by summoning sickness because it does not
   tap. It may be activated multiple times; each activation is a separate
   effect.
2. **Target** — “target creature” with no controller restriction: any
   creature, including an opponent's, is legal. The ability is put on the
   stack with that target; if the target is illegal at resolution, the
   ability does nothing.
3. **X at resolution** — X is the number of creatures the **controller of the
   ability** controls (“you control” follows the ability's controller, not the
   target's controller), evaluated as the ability resolves. It includes Elder
   of Laurels itself if it is still on the battlefield and includes the target
   if the target is a creature the controller controls. If Elder has left the
   battlefield, it does not count (and the ability still resolves because only
   the target's legality matters).
4. **+X/+X until end of turn** — continuous power **and** toughness modifier
   in the P/T layer; not counters; removed at cleanup; X may be 0 (the ability
   still resolves and applies +0/+0). Multiple activations stack.
5. **Choices** — target and activation timing. H activates and targets; B
   must share the same activation/cost/target path and use a deterministic
   policy for timing and target.

### Edge cases

- The count is of creatures **you** control, including Elder and the target if
  you control it; it is not the target's controller's count.
- If a creature changes controller before resolution, the count uses the
  controller at resolution.
- If the target is an opponent's creature, the pump uses your creature count,
  not theirs; the bot must not assume otherwise.
- If Elder leaves the battlefield in response, the ability still resolves
  (source removal does not counter a resolved ability), and the count is
  recomputed without Elder.
- The ability can be used the turn Elder enters (no tap, no summoning-sickness
  restriction).
- If X is 0, the ability still resolves; do not fizzle.
- Protection from green/hexproof/shroud/ward apply to the targeted ability.
- A creature with “can't gain abilities” is unaffected by the +X/+X? The pump
  is a P/T change, not an ability grant, so it still applies unless another
  effect prevents P/T changes.

### Shared primitives needed

- **[new]** activated ability (mana cost, no tap) targeting a creature, at
  instant timing.
- **[new]** dynamic +X/+X pump from a battlefield count of creatures you
  control, controller-scoped, at resolution.
- **[new]** continuous +X/+X until-end-of-turn effect.
- **[new]** battlefield creature count and type filtering shared by H and B.
- **[new]** target-legality at activation and resolution.
- **[new]** bot activation policy (when to spend four mana, which creature to
  pump).

---

## 686. Desperate Castaways

- **scryfall_id:** `98a92dde-7a84-40fb-a11e-54c7d3057126`
- **Mana cost / CMC:** `{1}{B}` / 2
- **Type line:** Creature — Human Pirate
- **Power/toughness:** 2/3
- **Colors / identity:** B
- **Keywords:** none (the attack restriction is a static ability, not a
  keyword)
- **Oracle text:**

> This creature can't attack unless you control an artifact.

### Abilities, triggers, statics and choices

1. **Static attack restriction** — “can't attack unless you control an
   artifact.” It is a static ability that restricts **declaring** this
   creature as an attacker. The condition is checked for the creature's
   controller at the moment attackers are declared: if that player does not
   control at least one artifact at that moment, Desperate Castaways cannot be
   declared as an attacker. If the artifact leaves later in combat, the
   creature remains attacking; the restriction does not re-check and does not
   remove it from combat.
2. **“Artifact” scope** — any permanent with the artifact type controlled by
   that player counts: artifact creatures, noncreature artifacts, Equipment,
   Vehicles (crewed or not), Treasures and other artifact tokens, artifact
   lands, artifact enchantments, and animated artifacts. A phased-out artifact
   is treated as not existing and does not count. The creature does not count
   itself (it is not an artifact).
3. **“You”** — the controller of Desperate Castaways. If control changes, the
   new controller's artifacts are the ones that matter. If an effect says
   “creatures you control attack this turn if able”, this restriction makes it
   not able, so it can be excluded.
4. **No turn-long lock** — if the player gains an artifact later, the creature
   can attack in a later combat of the same turn; the check is only at each
   declare-attackers moment.
5. **Choices** — none on the card; the restriction is evaluated by the combat
   declaration step. H must have the creature rejected/greyed out when illegal;
   B's attacker heuristic must filter it with the same predicate.

### Edge cases

- An artifact that is also a creature or an enchantment still counts (it is an
  artifact).
- A token artifact counts; a Treasure that was sacrificed before declaring
  attackers does not.
- A Vehicle is an artifact even while it is not a creature.
- An artifact controlled by the player but granted “can't attack” itself is
  irrelevant; it just needs to be controlled.
- A phased-out artifact does not count; a face-down artifact (morph/manifest is
  not an artifact face down) does not have the artifact type unless the
  face-down card's characteristics say so.
- Summoning sickness and other attack restrictions apply in addition; all
  must pass.
- If the artifact is destroyed in response to the declaration, the creature
  stays attacking.
- Control-changing effects at instant speed before the declare-attackers step
  can change legality.

### Shared primitives needed

- **[new]** attack-declaration legality layer with static “can't attack
  unless …” predicates, shared by H and B (the tree currently has
  `canCreatureAttack` with only tapped/defender/summoning-sickness).
- **[new]** battlefield type query for artifacts, including tokens, Vehicles
  and phased-out exclusion.
- **[new]** control-aware condition evaluation at declare attackers.
- **[new]** combat declaration UI gate and bot attacker filter using one
  predicate.
- **[partial]** `canCreatureAttack` exists for basic cases; extend rather than
  add a parallel bot-only check.

---

## 687. Breaking // Entering

- **scryfall_id:** `66724f4e-59dd-4c70-b09b-49947320e6d1`
- **Mana cost / CMC:** `{U}{B} // {4}{B}{R}` / 8 (combined; each half has its
  own cost and mana value: Breaking = `{U}{B}`, MV 2; Entering =
  `{4}{B}{R}`, MV 6)
- **Type line:** Sorcery // Sorcery
- **Colors / identity:** U, B, R (combined; on the stack, only the cast
  half(s) matter for per-half characteristics)
- **Keywords:** Mill, Fuse
- **Oracle text:**

> Target player mills eight cards.
> Fuse (You may cast one or both halves of this card from your hand.)
> —
> Put a creature card from a graveyard onto the battlefield under your control. It gains haste until end of turn.
> Fuse (You may cast one or both halves of this card from your hand.)

### Abilities, triggers, statics and choices

1. **Split card (CR 708) with fuse (CR 702.102)** — the card has two halves,
   “Breaking” and “Entering”. While it is not on the stack it has the combined
   characteristics of both halves: the combined type line, both colors, both
   costs, and a mana value of 8. When cast, the caster chooses to cast
   **one** half paying that half's cost, or to **fuse** and cast **both**
   halves as a single spell paying the combined cost `{4}{U}{B}{B}{R}`. Fuse
   is an alternative way to cast the card and is allowed only from the hand
   (the reminder says so); it is not a separate cast and does not use the
   stack twice.
2. **Timing and targets at cast** — each half is a sorcery, so a non-fused
   half and a fused spell are cast at sorcery timing (controller's main phase,
   empty stack) unless an effect grants flash. If Breaking is among the cast
   halves, “target player” is chosen at cast (any player, including the
   caster); if Entering is cast, it has no targets (see 4). The fused spell is
   one stack object with the union of its targets.
3. **Breaking — “Target player mills eight cards.”** — mill 8: the target
   player puts the top eight cards of their library into their graveyard. If
   fewer than eight remain, mill all. Milling is not drawing and does not
   cause a loss for an empty library; it does trigger “whenever a card is put
   into a graveyard from a library” and “milled” abilities, and those triggers
   must be visible to both seats. The milled cards are public once in the
   graveyard.
4. **Entering — “Put a creature card from a graveyard onto the battlefield
   under your control. It gains haste until end of turn.”** — this is a
   **non-targeted** choice made as the spell resolves: choose any creature
   card in **any** graveyard (not just the caster's), put it onto the
   battlefield under the caster's control (front face up; it is a new object),
   and it gains haste until end of turn. Because it does not target, opponents
   cannot respond by removing the chosen card; the card is chosen at
   resolution and must still be in a graveyard then. If there is no creature
   card in any graveyard, the instruction does nothing. “It gains haste” is a
   continuous grant until end of turn; it lets the creature attack/tap despite
   summoning sickness this turn. If the creature leaves the battlefield later,
   the haste grant ends with it.
5. **Ordered resolution when fused** — the halves resolve in printed order:
   first mill eight, then reanimate. This means a fused spell can mill a
   creature card and then choose that same card for Entering. The
   reanimation choice is made after the mill, and the chosen card is evaluated
   at that moment.
6. **Fuse choice** — at cast time the caster chooses one half or both (fuse).
   If only one half, the other half's effects do not happen and its cost is
   not paid. A fused spell must cast both halves; it cannot choose to resolve
   only one. The controller makes this choice; B needs a deterministic
   fuse policy.
7. **Per-half characteristics and mana value** — while on the stack, the spell
   has the characteristics of the cast half, or of both halves if fused, for
   targeting, color and cost checks. In all other zones the card has the
   combined characteristics and mana value 8. Effects that check the mana
   value of the spell on the stack see the cast configuration (2 / 6 / 8 as
   applicable); effects that check the card in a graveyard/hand/library see
   the combined 8. The implementation must not treat the card as a single
   sorcery with cost `{4}{U}{B}{B}{R}` in all zones.
8. **Mill keyword** — the card's `keywords` field says “Mill”; mill is a
   rules action, not a keyword ability, and must be implemented as an effect
   (top of library to graveyard), not as a card-specific special case.

### Edge cases

- Fusing pays both costs; a player who can pay only one cost may cast only
  that half.
- If the mill target is illegal at resolution (e.g., that player left a
  multiplayer game) and the spell has no other legal target, the fused spell
  is countered and Entering never happens. If other targets remain legal, the
  spell resolves and does what it can.
- Entering can take a creature card from an opponent's graveyard; it enters
  under the caster's control.
- Entering is not a target, so the creature is chosen after the mill when
  fused, and cannot be “removed in response” by targeting the graveyard card.
- If a graveyard has a creature card that is also a land (e.g., a MDFC whose
  front is a creature), its front-face type in the graveyard governs whether
  it may be chosen.
- If the reanimated creature has an enters-the-battlefield trigger, it
  triggers normally.
- The haste grant applies to the creature as it is on the battlefield; if it
  stops being a creature, the grant is irrelevant but does not error.
- Mill triggers (e.g., “whenever a card is milled”) must fire before the
  reanimation choice, since the mill half resolves first when fused.
- Only creature **cards** can be chosen; a token in a graveyard is not a card.
- If the same spell is copied, each copy makes its own cast configuration and
  choices; a copy of a fused spell is fused.
- Casting one half that has no legal target (Breaking with no target player
  impossible in multiplayer; breaking always can target the caster) is legal;
  Entering has no targets and always resolves.

### Shared primitives needed

- **[new]** split-card + fuse model: per-half cost/characteristics, choose
  one/both at cast from hand, combined cost, one stack object, ordered
  resolution, combined mana value in non-stack zones.
- **[new]** mill N effect (top-of-library to graveyard with mill triggers and
  short-library handling).
- **[new]** non-targeted reanimation: choose a creature card from any
  graveyard at resolution, put it onto the battlefield under the caster's
  control, front face up, with ETB handling.
- **[new]** “gain haste until end of turn” grant on the just-entered creature.
- **[new]** graveyard card-type query across all graveyards.
- **[partial]** `create_token`/graveyard handling exists but there is no
  general zone-move effect; `parseCardEffects` must not be used as the
  implementation.
- **[new]** bot policies for fuse/one-half choice, mill target and reanimation
  choice.

---

## 688. Ghitu War Cry

- **scryfall_id:** `c9786c4f-f09b-46ce-966c-10efb1e5e609`
- **Mana cost / CMC:** `{2}{R}` / 3
- **Type line:** Enchantment
- **Colors / identity:** R
- **Keywords:** none
- **Oracle text:**

> {R}: Target creature gets +1/+0 until end of turn.

### Abilities, triggers, statics and choices

1. **Activated ability** — `{R}`, no `{T}`. Only the enchantment's controller
   may activate it, only while Ghitu War Cry is on the battlefield. It uses the
   stack and can be activated any time the controller has priority, including
   during combat and in response to other spells/abilities. It can be
   activated the turn the enchantment enters and while it is somehow tapped
   (enchantments normally are not tapped for this cost). Multiple activations
   are independent.
2. **Target** — “target creature” with no controller restriction: any
   creature, including an opponent's. The target is chosen at activation; if
   it is illegal at resolution, the ability does nothing. Protection from
   red, hexproof, shroud and ward apply.
3. **+1/+0 until end of turn** — a continuous power-only modifier in the P/T
   layer; not a counter; removed at cleanup. Repeated activations stack
   (+2/+0, +3/+0, …).
4. **Source independence** — once an activation resolves, its +1/+0 effect
   lasts until end of turn even if Ghitu War Cry later leaves the battlefield,
   is destroyed, or is returned to hand. Removing the source does not remove
   already-created continuous effects.
5. **Choice** — target and activation count/timing. H and B must share the
   activation path and target-legality resolver.

### Edge cases

- Activating the ability with the enchantment already gone is impossible;
  activations already on the stack still resolve independently of the source.
- Targeting an opponent's creature is legal and can be a combat trick; the
  bot must evaluate it.
- If the target's toughness is unaffected, the power bump can enable lethal
  damage or first-strike trades.
- If the target has “can't be the target of red spells/abilities”, it is
  illegal.
- Holding priority to activate multiple times is legal and each is a separate
  stack object; responding to the first activation with a removal spell leaves
  the later activations to resolve (and possibly target an illegal creature).
- The ability is not a mana ability and does not add mana.

### Shared primitives needed

- **[new]** repeatable activated ability on a noncreature permanent, mana
  cost, target creature, instant timing, source-independent effect.
- **[new]** continuous +power-only until-end-of-turn effect.
- **[new]** target-legality and protection/hexproof/ward checks.
- **[new]** priority/holding-priority loop for multiple activations shared by
  H and B.
- **[new]** bot activation and target policy.

---

## 689. Earth-Cult Elemental

- **scryfall_id:** `fa05f317-b2f8-4eea-951b-0c374774764b`
- **Mana cost / CMC:** `{4}{R}{R}` / 6
- **Type line:** Creature — Elemental
- **Power/toughness:** 6/6
- **Colors / identity:** R
- **Keywords:** none (Siege Monster is an ability word with no rules meaning)
- **Oracle text:**

> Siege Monster — When this creature enters, roll a d20.
> 1—9 | Each player sacrifices a permanent of their choice.
> 10—19 | Each opponent sacrifices a permanent of their choice.
> 20 | Each opponent sacrifices two permanents of their choice.

### Abilities, triggers, statics and choices

1. **Enters-the-battlefield trigger** — “When this creature enters, roll a
   d20.” It triggers whenever Earth-Cult Elemental enters the battlefield from
   any zone (cast, reanimation, blink, token copy, put onto the battlefield),
   under any controller. It uses the stack, targets nothing, and can be
   responded to or countered (e.g., a Stifle-like effect prevents the roll).
   If the Elemental leaves the battlefield before the trigger resolves, the
   trigger still resolves: the roll and the sacrifice branch happen
   independently of the source.
2. **Roll a d20** — a random die roll producing an integer 1–20. It is a game
   action, not a keyword. The result is public and must be logged and
   observable to both seats. The engine needs a die-roll event that other
   effects can modify or reroll (even though this card has no modifier), and a
   deterministic seeded RNG for the bot/automated seat so replays are
   reproducible; the human seat uses the same event and sees the result.
3. **Branch 1—9 — “Each player sacrifices a permanent of their choice.”** —
   every player in the game, including the Elemental's controller, sacrifices
   one permanent they control. “Permanent” is any artifact, creature,
   enchantment, land, planeswalker or battle. The **affected player** chooses
   which permanent, not the caster. A player with no permanents sacrifices
   nothing. The sacrifices of all players happen as one resolution; choices are
   made and then the sacrifices occur, so dies/leaves triggers see the
   simultaneous event. The controller may choose to sacrifice the Elemental
   itself.
4. **Branch 10—19 — “Each opponent sacrifices a permanent of their choice.”**
   — same as above, but only opponents (not the Elemental's controller)
   sacrifice, one each. In a two-player game that is the single opponent.
5. **Branch 20 — “Each opponent sacrifices two permanents of their
   choice.”** — each opponent chooses two permanents they control and
   sacrifices both. If an opponent controls fewer than two, they sacrifice all
   they control. If they control exactly one, they sacrifice it. The two are
   chosen together and sacrificed simultaneously.
6. **Choices** — the die roll, and each affected player's sacrifice choice.
   H must be prompted for each of the human's own sacrifice choices (and the
   bot chooses for itself); the caster does not choose for opponents. B needs a
   deterministic sacrifice policy (e.g., least valuable permanent) that is
   legal; the human's choice is free. Both seats must use the same sacrifice
   resolver.
7. **“Can't be sacrificed” / replacement effects** — a permanent that can't be
   sacrificed is not a legal choice; a player sacrifices as many legal
   permanents as required, up to the number they control. Replacement effects
   that change where a sacrificed permanent goes still count as the sacrifice.
8. **Multiplayer** — enumerate all players/opponents correctly; eliminated or
   departed players do not sacrifice.

### Edge cases

- The roll is made on resolution, after the trigger is on the stack; responses
  (including removing the Elemental) happen before the roll.
- A player with only the Elemental and no other permanent must sacrifice it in
  branch 1—9; the trigger still resolves.
- If a player controls zero permanents, they sacrifice nothing (do not error).
- If a player somehow controls permanents but all are “can't be sacrificed”,
  nothing happens for them.
- The controller is unaffected by 10—19 and 20; do not include them in “each
  opponent”.
- A player who leaves the game in response is not an opponent/player for the
  sacrifices.
- The die result is 1–20 inclusive; do not use a 0-based or d6 mapping.
- The sacrifice choice is the affected player's, so the bot must not let the
  caster pick its permanents.
- Sacrificing is not destroying and not exiling; indestructible permanents can
  be sacrificed, and “dies” triggers fire for creatures put into a graveyard.
- If the Elemental is sacrificed to its own trigger, it goes to the graveyard;
  the trigger finishes and no further branch applies.

### Shared primitives needed

- **[partial]** ETB trigger exists only as card-specific code; add a general
  ETB trigger bus.
- **[new]** d20 roll primitive/event with RNG policy, logging, and a hook for
  roll modifiers/rerolls.
- **[new]** branch-on-die-result modal resolution.
- **[new]** “each player / each opponent sacrifices N permanents of their
  choice” effect with per-player choice ownership, simultaneity, and
  can't-be-sacrificed filtering.
- **[new]** permanent-choice UI for H and deterministic policy for B.
- **[new]** multi-opponent enumeration for triggers and effects.
- **[new]** bot sacrifice policy.
- **[new]** trigger-counter handling and source-independence for non-targeted
  triggers.

---

## 690. Containment Breach

- **scryfall_id:** `0dcca120-b72e-4007-98e1-cb22e7b9a705`
- **Mana cost / CMC:** `{2}{G}` / 3
- **Type line:** Sorcery — Lesson
- **Colors / identity:** G
- **Keywords:** none
- **Oracle text:**

> Destroy target artifact or enchantment. If its mana value is 2 or less, create a 1/1 black and green Pest creature token with "When this token dies, you gain 1 life."

### Abilities, triggers, statics and choices

1. **Cast, timing and target** — a sorcery (Lesson subtype), cast at sorcery
   timing with an empty stack. It targets one “artifact or enchantment”, any
   controller (the caster's or an opponent's). The target must be an artifact
   or enchantment at cast; if there is no legal target, it cannot be cast. If
   the target stops being an artifact/enchantment or leaves the battlefield
   before resolution, it is illegal and the whole spell does not resolve (no
   destruction, no token). Hexproof/shroud/protection from green/ward apply;
   ward triggers on cast.
2. **Destroy** — destroy the target as part of resolution. Indestructible,
   regeneration shields and similar replacement effects may prevent the
   destruction; the permanent then stays on the battlefield. This does not
   change the mana-value check below.
3. **Mana-value condition — “If its mana value is 2 or less”** — after the
   destroy instruction, check the mana value of the targeted permanent (using
   its last known information if it left the battlefield due to the
   destruction, and its current characteristics if it survived). The
   comparison is `mana value <= 2`. The “its” refers to the target permanent,
   so the token is created based on mana value even if the permanent was not
   actually destroyed (for example, an indestructible 1-mana artifact still
   produces a Pest). If the target left the battlefield for another reason
   before resolution, the spell is illegal and no check happens.
4. **Token creation** — create one 1/1 **black and green** Pest creature
   token under the caster's control. The token's colors are both black and
   green; its type is Creature — Pest; it has power/toughness 1/1 and no
   artifact type. It has the ability `When this token dies, you gain 1 life.`
5. **Pest death trigger** — the token's own triggered ability. It triggers when
   the token is put into a graveyard from the battlefield (dies), once, and
   its controller at that time gains 1 life. It does not trigger if the token
   is exiled, bounced or otherwise leaves without dying. If the token changes
   controller before it dies, the controller at death gains the life. Multiple
   Pests dying simultaneously each trigger separately.
6. **Lesson subtype** — Lesson is a subtype with no intrinsic rules; it is
   relevant only to effects that search for or care about Lesson cards (e.g.,
   Learn). The card itself does not require Lesson handling to resolve, but
   the type line must preserve the subtype.
7. **Choices** — the only choice is the target. H selects the target; B must
   use the shared target-legality resolver and a deterministic policy (the
   token rider can make a cheap artifact/enchantment a better target).

### Edge cases

- Mana value of a token is 0, so destroying a token artifact/enchantment with
  this spell creates a Pest.
- A token copy of a 1- or 2-mana permanent has that permanent's mana value and
  produces a Pest; a token copy of a 3+ mana permanent does not.
- A double-faced or modal permanent uses the face that is up on the
  battlefield for mana value (a land back face has mana value 0).
- An artifact/enchantment with `{X}` in its cost has mana value using X = 0 as
  a permanent (unless it is a copy of a spell with a chosen X, in which case
  the copy's mana value includes the copied X).
- If the target has indestructible and mana value ≤2, the Pest is still
  created; if it has mana value ≥3, no Pest (and it survives).
- If the target is regenerated, it stays on the battlefield and the
  mana-value check still applies to its current/known mana value; a Pest may
  still be created.
- If the spell is copied, each copy destroys (or tries to) and creates its own
  Pest as applicable.
- If the target is an enchantment creature, it is a legal target and is
  destroyed; if its mana value ≤2, a Pest is created.
- The Pest's death trigger is not a dies trigger of the destroyed permanent;
  order the destruction, the token creation, then the token's future death
  trigger.
- If the caster leaves the game or the token is controlled by a player who
  left, the death trigger does not grant life to a departed player.

### Shared primitives needed

- **[partial]** `destroy_or_exile_target` / `getTargetingSpec` know “destroy”
  but not a type-filtered “artifact or enchantment, any controller” target.
- **[new]** target-legality at cast and resolution with type filters,
  hexproof/shroud/protection and ward.
- **[new]** mana-value computation for a permanent in all relevant cases
  (tokens, copies, DFC faces, `{X}` permanents, last-known information).
- **[new]** conditional effect keyed on a target permanent's mana value.
- **[new]** create-token carrying P/T, multiple colors, subtype and an
  embedded death trigger (the current `create_token` node has only
  name/count/isTreasure).
- **[new]** token-ability model: dies trigger owned by the token, granting
  life to its current controller.
- **[new]** general dies-trigger bus with controller tracking.
- **[new]** bot target policy that accounts for the Pest rider.
