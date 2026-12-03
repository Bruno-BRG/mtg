# Batch 005 — Slice 01 audit

Source rows 401–410 (1-based, header excluded) of `database/card-rules/coverage.csv`.
Card data read from `storage/app/database.sqlite` (read-only) by `scryfall_id`.
This is an audit only: no app code was changed and no `coverage.csv` status was edited.

Batch 5, slice 1 = rows 401–410:

| Row | Name |
| --- | --- |
| 401 | River Herald Scout |
| 402 | Justiciar's Portal |
| 403 | Rock Soldiers |
| 404 | Sworn Defender |
| 405 | Tamiyo, Compleated Sage |
| 406 | War Balloon |
| 407 | Omo, Queen of Vesuva |
| 408 | Spidery Grasp |
| 409 | New Blood |
| 410 | Drag Under |

Legend for each card: **H** = human seat, **B** = bot seat. A requirement is only
satisfied for 100% support when both seats resolve it through the same shared
resolver. The existing engine is a tabletop helper, not a full rules engine: it
has `parseManaCostDetailed`, `canPayMana`/`spendMana`, `cardHasKeyword`,
`parseCardEffects`, `parsePhaseTriggers`, per-card rule modules under
`resources/js/lib/cardRules/`, a single integer `counters` field on permanents, a
manual stack (`StackItem`), attack/defend heuristics in `botEngine.ts`, and bots
limited to `draw`/`ramp`/`removal`/`burn`. Anything marked **[new]** is absent
today; **[partial]** means only a card-specific or seat-specific approximation
exists.

Existing baseline relevant to this slice (checked in the repository):

- `parseManaCostDetailed` handles generic, colored, color/color hybrid, and
  silently treats `{G/P}` as colored; `{G/U/P}` is parsed as the hybrid `{G/U}`
  and the two-life option is dropped. `canPayMana`/`spendMana` only spend from
  the six-color pool.
- `TabletopCardItem` is `{ uid, card, finish, tapped, counters: number,
  summoningSick? }`; `counters` is reused for +1/+1 counters and planeswalker
  loyalty. There is no owner, controller, named-counter map, layer/continuous
  effect list, text-change list, attachment state, or combat block relation.
- `getTargetingSpec` only knows destroy/exile/bounce/damage and has no cast/
  resolution legality (hexproof/shroud/protection/ward), controller filters, or
  optional (“up to”) targets. `equipment.ts` has a shroud/hexproof target check
  for equip only.
- `applyEffectsBatch` in `pages/Tables/Show.tsx` applies draw/life/scry/tutor/
  token/proliferate/destroy/exile/bounce/counter/damage immediately; it is not a
  targeted spell resolution with a fizzle gate.
- Keyword handling is text-based (`cardHasKeyword`). Flying and deathtouch only
  influence bot attack/defense heuristics; there is no first-strike damage step,
  reach blocking, or keyword-granting continuous effect.
- Per-card modules exist for The Great Henge, Bloom Tender, chosen mana
  (Arcane Signet/Fellwar Stone/Birds), equipment, Gruul Signet/Talisman, Sol
  Ring/Elves, Sakura-Tribe Elder/Wood Elves, Eternal Witness/Goreclaw, Delighted
  Halfling, Rhonas, and Xenagos. None of them is a general rules primitive.

---

## 401. River Herald Scout

- **scryfall_id:** `8ae8ab66-5840-4b2e-bd4e-94ead0c79b61`
- **Mana cost / CMC:** `{1}{U}` / 2
- **Type line:** Creature — Merfolk Scout
- **Power/toughness:** 1/2
- **Oracle text:**

> When this creature enters, it explores. (Reveal the top card of your library. Put that card into your hand if it's a land. Otherwise, put a +1/+1 counter on this creature, then put the card back or put it into your graveyard.)

### Abilities, triggers, statics and choices

1. **Enters-the-battlefield triggered ability** — “When this creature enters,
   it explores.” Triggers on entering the battlefield from any zone (hand cast,
   reanimation, blink, command zone if it were a commander), for any controller,
   and also for token copies. It is a triggered ability: it uses the stack,
   targets nothing, and can be responded to. If the Scout leaves the battlefield
   before it resolves, the ability still resolves and the explore still happens;
   only the +1/+1 counter is lost (no permanent to put it on).
2. **Explore keyword action (CR 701.44)** — resolution order:
   - Reveal the top card of the exploring player's library to all players. Then
     put the revealed card back on top of the library (it is no longer revealed).
   - If the revealed card is a **land card**, put it into the exploring player's
     hand. No counter, no top/graveyard choice.
   - If the revealed card is a **nonland card**, put a **+1/+1 counter** on the
     permanent that explored (only if it is still on the battlefield), then the
     exploring player chooses to put the card **back on top of the library** or
     **into their graveyard**.
   - If the library is empty when the explore resolves, nothing happens: no
     reveal, no counter, no loss (exploring is not drawing).
3. **Choice** — top-or-graveyard for a nonland card is the exploring player's
   choice, made on resolution; it is not a target and cannot be pre-committed
   before the reveal. **H** needs a prompt showing the revealed card; **B** needs
   a deterministic policy (e.g., land to hand; keep a useful nonland on top,
   otherwise graveyard) that is legal and consistent with the same resolver.
4. **Controller/ownership edge** — the exploring player is the controller of the
   permanent that explored. Control changes and the “who explores” timing must be
   resolved per CR 701.44; if the permanent changed controllers before the
   trigger resolved, the current controller explores (the ability is still
   controlled by the player who controlled the source when it triggered, so a
   copy/controller split is possible). Verify this edge against CR 701.44 and
   the card's rulings rather than assuming the trigger controller always
   explores.
5. **Object identity / last-known information** — if the Scout died, was bounced,
   or blinked before resolution, the trigger's “this creature” is the old object.
   A returned/reanimated Scout is a new object and does not receive the counter;
   the new object's own enters trigger explores separately.

### Edge cases

- The land is put into hand, not onto the battlefield tapped; “enters tapped”
  and landfall do not apply.
- The +1/+1 counter is a specific counter kind, not `counters++` on an arbitrary
  permanent model that conflates counter types.
- The revealed land can be a modal double-faced card or split card; the land
  check must use the card's characteristics in the library (front face for MDFC;
  verify split-card handling) rather than `type_line.includes('land')` on an
  object that may have been mutated by an effect.
- Multiple Scouts/token copies each trigger separately; if several enter
  simultaneously their controllers order their own triggers.
- If the top card is a nonland and the Scout is gone, the player still chooses
  top-or-graveyard.
- The reveal is public information; both seats need the same visibility.
- Replacing “draw” does not apply (explore is not a draw).

### Shared primitives needed

- **[partial]** enters-the-battlefield trigger event (only The Great Henge has a
  card-specific implementation).
- **[new]** explore keyword action: reveal top, library land check, move to hand,
  +1/+1 counter, top-or-graveyard choice.
- **[new]** top-of-library reveal/move primitive (ScryModal manipulates scry
  selections, not arbitrary reveal-and-place).
- **[new]** object-identity trigger capture (the entering object vs. the object
  at resolution).
- **[partial]** +1/+1 counter increment (works numerically, but only via the
  shared single-counter field).
- **[new]** bot policy for explore reveal/choice parity.

---

## 402. Justiciar's Portal

- **scryfall_id:** `1df611df-3490-4b07-8034-6da9a0122a81`
- **Mana cost / CMC:** `{1}{W}` / 2
- **Type line:** Instant
- **Oracle text:**

> Exile target creature you control, then return that card to the battlefield under its owner's control. It gains first strike until end of turn.

### Abilities, triggers, statics and choices

1. **Cast and targeting** — instant; requires one target creature you control.
   The control requirement is part of targeting and is re-checked on resolution:
   if the creature left the battlefield, stopped being a creature, or changed
   controllers, the spell has no legal targets and **does not resolve at all**
   (no exile, no return, no first strike).
2. **Exile then return (blink)** — one resolution, two zone changes:
   - Exile the target. This is a leaves-the-battlefield event (triggers “when …
     leaves the battlefield”), not a death and not a sacrifice; indestructible
     does not prevent it.
   - Return that card to the battlefield **under its owner's control**, not its
     controller's. If you blinked a creature you stole, it returns under the
     opponent's control. The returned permanent is a **new object**: counters,
     marked damage, tapped status, and any “until end of turn” effects on the old
     object do not carry over; attachments detach (auras go to the graveyard as a
     state-based action, equipment stays on the battlefield); “enters tapped” and
     other enters replacements apply; summoning sickness applies anew because it
     has not been controlled continuously since the turn began (unless it has
     haste).
   - It triggers enters-the-battlefield abilities again.
3. **Token edge** — if the target is a token, exiling it makes it cease to exist
   (CR 111.7), so there is no card to return and nothing gains first strike.
4. **Commander edge** — if the exiled card is a commander, its owner may put it
   into the command zone instead of exile (CR 903.9). That is the owner's choice,
   not the caster's; if the owner redirects, the card is not in exile and the
   “return that card” instruction does not return it (verify the exact ruling
   interaction: the second instruction depends on the card having been exiled).
   The spell still resolves; only the return/first strike are lost.
5. **“It gains first strike until end of turn”** — a continuous ability-granting
   effect tied to the returned permanent **object**, with cleanup expiry. If that
   permanent later leaves and a new object with the same card returns during the
   same turn, the new object does **not** have first strike (the effect is not
   attached to the card). If the return did not happen (token/commander
   redirect), the grant has no object and does nothing.
6. **First-strike combat semantics** — first strike creates a separate
   first-strike combat damage step. A first-striking blocker/attacker deals
   damage before the normal step and can kill before the other deals damage; if
   both have first strike, both deal simultaneously in the first step; a creature
   that gains first strike after the first-strike step and did not have it then
   deals damage only in the normal step; a creature that loses it before the
   normal step does not deal damage in that combat (unless double strike). If the
   returned permanent is not currently a creature (e.g., a Vehicle returning
   after crew ended, or an animated permanent returning as a noncreature), the
   grant is inert until/unless it becomes a creature.

### Edge cases

- Fizzle gate: if the only target is illegal, the entire spell does nothing. No
  “exile anyway” fallback.
- Animated/crewed Vehicles and animated lands lose their animation on the zone
  change and return with their printed characteristics (a crewed Vehicle returns
  as a noncreature artifact, so it is not a creature and cannot attack until
  crewed again).
- Auras attached to the target fall off when it is exiled; if the returned
  permanent is itself an Aura (a creature Aura is possible with animation),
  reattachment rules apply.
- The spell can target a creature with protection from white/hexproof/shroud/ward
  only if the targeting rules allow; it is your spell, so your own hexproof is
  targetable but shroud is not.
- If the creature has an “enters with counters” replacement, it applies on return.
- If the creature is a planeswalker? It is not a creature; no legal target.

### Shared primitives needed

- **[new]** blink / exile-and-return-under-owner action with new-object identity.
- **[new]** leaves-the-battlefield and enters-the-battlefield event pipeline.
- **[new]** owner-vs-controller tracking on permanents (return destination).
- **[new]** token disappearance when a token changes zones.
- **[new]** commander zone-redirect replacement as an explicit owner choice.
- **[new]** continuous keyword grant until end of turn bound to object identity
  (first strike).
- **[new]** first-strike combat damage step (two-step combat).
- **[new]** state-based cleanup for counters/damage/attachments and aura
  unattached → graveyard.
- **[partial]** instant-speed cast and single-creature targeting (no legality
  checks today).

---

## 403. Rock Soldiers

- **scryfall_id:** `0fada65d-fd8d-4be9-b2bb-ea5cac78fdd7`
- **Mana cost / CMC:** `{3}{R}` / 4
- **Type line:** Artifact Creature — Elemental Soldier
- **Power/toughness:** 4/3
- **Oracle text:**

> When this creature enters, destroy up to one target noncreature artifact.

### Abilities, triggers, statics and choices

1. **Enters-the-battlefield triggered ability** — triggers from any zone and for
   any controller (including token copies). It goes on the stack with an optional
   target chosen as it is put on the stack. It still resolves if Rock Soldiers
   leaves the battlefield before resolution.
2. **“Up to one target noncreature artifact”** — optional targeting:
   - Zero targets is legal (it triggers even when no artifact exists and
     resolves doing nothing).
   - One target must be, at target selection and again at resolution, a permanent
     that is an **artifact** and **not a creature**. Artifact lands (Darksteel
     Citadel), Vehicles, Equipment, Treasures, Food, Clues, and artifact
     enchantments are legal while noncreature.
   - If the chosen target becomes a creature before resolution (crew/animation/
     an effect that adds the creature type), it is no longer “noncreature
     artifact”, so the ability has no legal targets and **does not resolve**.
   - If it leaves the battlefield or otherwise becomes illegal, the ability does
     not resolve.
3. **Destroy** — move the artifact from the battlefield to its owner's graveyard:
   - It is destruction, not exile or sacrifice; indestructible prevents it, and
     regeneration/replacement shields can replace it.
   - “Dies”/“leaves the battlefield” triggers fire; token artifacts are put into
     the graveyard and then cease to exist.
   - The source being an artifact creature does not affect targeting.
4. **Choice/legality** — **H** needs a target picker that can be cancelled
   (zero targets) and shows only noncreature artifacts; **B** must be able to
   choose zero when no beneficial target exists, and must not crash when the
   target becomes illegal.

### Edge cases

- Artifact creature targets are illegal even though they are artifacts.
- An artifact land is a legal target; destroying it is land destruction.
- A Vehicle is legal while noncreature and becomes illegal if crewed before
  resolution; the reverse (a creature that stops being a creature) can make an
  illegal target legal? It must be chosen while legal, so timing matters.
- Hexproof/shroud/protection/ward can prevent targeting; a red source’s ability
  cannot target an artifact with protection from red (“abilities from a source
  with that quality”).
- Multiple Rock Soldiers entering simultaneously: their controllers order
  triggers; if two target the same artifact, the second target is illegal after
  the first resolution and the second ability does not resolve.
- If the artifact is a token copy of an artifact, it is still an artifact and can
  be destroyed.
- The trigger does not require Rock Soldiers to still be a creature or still be
  on the battlefield when it resolves.

### Shared primitives needed

- **[partial]** enters-the-battlefield trigger (card-specific only).
- **[new]** optional (“up to one”) target slot with zero-target legality.
- **[new]** type-predicate target filter (artifact AND noncreature) evaluated at
  both selection and resolution.
- **[partial]** destroy action exists for opponent bot permanents only; **[new]**
  a general destroy resolver with indestructible/regeneration checks and death/
  leave triggers for both seats.
- **[new]** targeting legality including hexproof/shroud/protection/ward.
- **[new]** token cleanup after destruction.

---

## 404. Sworn Defender

- **scryfall_id:** `328e6ceb-30f7-415e-93b4-7075af0fed89`
- **Mana cost / CMC:** `{2}{W}{W}` / 4
- **Type line:** Creature — Human Knight
- **Power/toughness:** 1/3
- **Oracle text:**

> {1}: This creature's power becomes the toughness of target creature blocking or being blocked by this creature minus 1 until end of turn, and its toughness becomes 1 plus the power of that creature until end of turn.

### Abilities, triggers, statics and choices

1. **Activated ability, cost `{1}`** — no tap symbol: usable any time the
   controller has priority, on either player's turn, during combat steps, even
   while Sworn Defender is tapped or summoning sick. It uses the stack and can be
   responded to. Only activatable while Sworn Defender is on the battlefield.
2. **Target: “target creature blocking or being blocked by this creature”** —
   requires an actual combat blocking relationship, in either direction:
   - Sworn Defender is attacking and the target is one of its declared blockers;
     or
   - Sworn Defender is blocking and the target is the attacker it blocks.
   - No legal target outside combat, or when it is not part of a block. One
     attacker can be blocked by several creatures; any of them is legal. A
     blocker can block only one attacker (barring “can block an additional
     creature”), but the ability can be activated repeatedly with mana.
   - The relation is not controller-dependent; control changes do not break it.
   - If the target leaves the battlefield, stops being a creature, or is removed
     from combat/ceases to be blocking or blocked by Sworn Defender before
     resolution, the ability’s only target is illegal and it **does not resolve**.
     (Verify the exact persistence of “blocking” after the blocker leaves combat;
     the target must still be a creature and still in the relation.)
3. **Set power/toughness effect (one shot, until end of turn)** — on resolution:
   - Compute the target’s **current power** and **current toughness**
     (including counters and all continuous effects) at that moment.
   - Set Sworn Defender’s power to `target toughness − 1` and toughness to
     `1 + target power` until end of turn. Both numbers are captured once and do
     not track later changes to the target.
   - This is a layer 7b “set base power/toughness” effect, not a `+X/+Y`
     modifier. Therefore Sworn Defender’s own +1/+1 counters (layer 7d) still
     add on top of the set values, and any later `+X/+Y` modifiers (layer 7c)
     apply too. If it is activated again, the newest set effect (timestamp)
     determines the set values.
   - Negative values are possible (target toughness 0 → power −1; target power
     below −1 → toughness 0 or less). Negative power deals 0 damage in combat;
     toughness 0 or less is lethal as a state-based action.
   - The effect persists until end of turn even if Sworn Defender or the target
     leaves the battlefield (the numbers were captured).
4. **Choices** — which legal blocker/attacker to target, whether to activate at
   all, and how many times. **H** needs a combat-aware target picker and a mana
   prompt; **B** needs a policy for when to activate (e.g., before damage, to
   survive or to kill) using the same resolver.

### Edge cases

- The ability cannot target Sworn Defender itself (it cannot block itself or be
  blocked by itself) and cannot target a non-blocking creature.
- If Sworn Defender blocks a creature with first strike/double strike, the P/T
  set can matter in the first-strike step; if it is activated after the
  first-strike damage step, it still applies until end of turn but does not
  retroactively change damage already dealt.
- If the target has protection/shroud/hexproof/ward, targeting legality applies
  (the ability is from a white source; abilities from a white source cannot
  target permanents with protection from white).
- If the target is a token, the numbers still work; if it disappears before
  resolution, fizzle.
- If Sworn Defender is tapped/attacking, tapping does not prevent the ability
  (no tap cost); summoning sickness is irrelevant.
- If multiple set-P/T effects apply (e.g., another “becomes X” effect), layers
  and timestamps decide; the engine cannot just add integers.
- The ability does not target “creatures blocking Sworn Defender” as a set; each
  activation picks one.

### Shared primitives needed

- **[new]** instant-speed activated-ability engine with an arbitrary mana cost
  (the existing tap-ability helpers cannot model a non-tap `{1}` ability).
- **[new]** combat blocking-relation state: per-attacker set of blockers and
  per-blocker assignment, queryable in both directions for both seats (current
  combat only has attack declarations and a heuristic defender).
- **[new]** layer 7b set-power/set-toughness continuous effect with captured
  values, timestamps, negative values, and end-of-turn expiry.
- **[new]** current-characteristics evaluation (P/T including counters and all
  effects) at resolution.
- **[new]** combat-step priority windows (declare blockers / damage steps).
- **[new]** targeting legality and fizzle when the relation is broken.

---

## 405. Tamiyo, Compleated Sage

- **scryfall_id:** `222a736e-d819-452d-aeda-eb848c4b2302`
- **Mana cost / CMC:** `{2}{G}{G/U/P}{U}` / 5
- **Type line:** Legendary Planeswalker — Tamiyo
- **Loyalty:** 5
- **Oracle text:**

> Compleated ({G/U/P} can be paid with {G}, {U}, or 2 life. If life was paid, this planeswalker enters with two fewer loyalty counters.)
> +1: Tap up to one target artifact or creature. It doesn't untap during its controller's next untap step.
> −X: Exile target nonland permanent card with mana value X from your graveyard. Create a token that's a copy of that card.
> −7: Create Tamiyo's Notebook, a legendary colorless Book artifact token with “Spells you cast cost {2} less to cast” and “{T}: Draw a card.”

### Abilities, statics and choices

1. **Compleated (static payment modifier)** — the `{G/U/P}` symbol may be paid
   with `{G}`, with `{U}`, or with **2 life**. The life option is a payment
   choice made while casting:
   - Paying 2 life is not damage and is not “losing life”; it does not trigger
     life-loss/damage triggers (verify all such triggers against CR 118/119).
     It is legal only if the player has at least 2 life; paying down to 0 is
     legal and the player then loses as a state-based action.
   - If life is paid for the compleated symbol, Tamiyo enters with **two fewer
     loyalty counters** (5 → 3 here; if multiple compleated symbols were paid
     with life, two fewer per symbol — verify the multi-symbol rule). If mana is
     paid, she enters with 5.
   - If the cast is countered or the spell leaves the stack, the life is still
     spent and no planeswalker enters.
   - Entering from a non-cast effect (reanimation, “put onto the battlefield”)
     pays no cost, so it is the full 5 loyalty.
   - Cost increases/reductions and commander tax are applied to the mana portion;
     the symbol still offers the life alternative. The decision must be tracked
     from cast through entry (the same choice cannot be re-made on resolution).
   - The card’s colors are green and blue (hybrid symbol), color identity G/U,
     mana value 5. The symbol counts as one mana value.
2. **Planeswalker framework** — Tamiyo is a legendary planeswalker permanent:
   - Enters with loyalty counters (see compleated); loyalty is a distinct counter
     kind, not +1/+1 and not the generic `counters` pool.
   - Each loyalty ability is an activated ability with a loyalty cost. Timing:
     only during the controller’s main phase, with priority, with an empty
     stack, and only **once per turn per permanent** (CR 606.3). It can be
     activated regardless of summoning sickness (she is not a creature).
   - Costs are paid on activation: `+1` adds a counter; `−X` removes X; `−7`
     removes 7. X must be an integer from 0 to the current loyalty. If removing
     loyalty brings her to 0, she is put into the graveyard as a state-based
     action before the ability resolves; the ability still resolves (the source
     is not required).
   - Damage to Tamiyo removes loyalty counters (combat or noncombat damage);
     she is put into the graveyard at 0 loyalty. She can be attacked by creatures
     and targeted by “any target” damage. This engine currently attacks players
     only and only initializes/reduces a generic counter.
   - Legend rule: if the same controller has two legendary permanents named
     Tamiyo (including copy tokens), that player chooses one to keep and the
     others go to the graveyard as a state-based action.
3. **+1: “Tap up to one target artifact or creature. It doesn't untap during its
   controller's next untap step.”**
   - Optional target (zero or one), any controller: any artifact (creature or
     not) or any creature. Artifact lands are not artifacts? They are; legal.
     Planeswalkers are not creatures unless animated. If the one chosen target is
     illegal at resolution, all targets are illegal and the ability does not
     resolve; with zero targets it resolves and does nothing.
   - On resolution, tap the target (if already tapped, tapping is a no-op), then
     create a **freeze effect**: it does not untap during its controller's next
     untap step. The freeze is a one-shot continuous effect with a special
     duration; it is not “doesn't untap forever”.
   - The freeze is tied to the permanent object: if it leaves the battlefield the
     effect ends; if it returns, the new object is unaffected. If the permanent
     changes controllers before the untap step, its “controller's next untap
     step” must be resolved per the official ruling (verify whether the new
     controller’s next untap step is the one skipped); the implementation should
     model the pending skip on the object and evaluate the controller at the
     untap step, not hard-code the controller at activation.
   - If the permanent is already untapped when the untap step arrives, the
     freeze does nothing (it prevents untapping, it does not tap it).
   - Multiple freezes on the same permanent are redundant for the next untap
     step.
   - The +1 counter is added as the cost even if the target is illegal? No: a
     loyalty ability with an illegal target cannot be activated at all (targets
     are chosen before costs); the +1 is not added if activation is impossible.
4. **−X: “Exile target nonland permanent card with mana value X from your
   graveyard. Create a token that's a copy of that card.”**
   - X is chosen on activation; it must satisfy 0 ≤ X ≤ current loyalty and must
     have at least one legal target. X = 0 is legal if a 0-mana-value nonland
     permanent card exists in your graveyard (e.g., Ornithopter/Memnite; artifact
     lands are lands and excluded).
   - Target is a **card** in your graveyard, not a token; it must be a
     **permanent card** (creature/artifact/enchantment/planeswalker/battle; not an
     instant or sorcery; not a land) with **mana value exactly X**. Mana value in
     the graveyard: `{X}` in a cost is 0 off the stack; split cards use the
     combined value of their halves; modal DFCs use the front face (verify per
     CR 202/712).
   - The exile happens on resolution (not as a cost). If the target card leaves
     the graveyard before resolution (e.g., an opponent exiles it in response),
     the only target is illegal and the ability does not resolve; no token.
   - Then create a **token that is a copy of that card**. The token uses the
     card’s copiable values (printed characteristics and copy effects that
     applied to it, not counters or temporary effects), is a token rather than a
     card, and enters under the ability controller’s control. Copy-specific
     entry rules apply:
     - Planeswalker card → token enters with loyalty counters equal to printed
       loyalty (and compleated is irrelevant because no cost was paid).
     - Battle card → token enters with defense counters and its protector
       choice/triggers.
     - Aura card → the token must be attached to a legal object or it ceases to
       exist/put into graveyard per the aura entry rules.
     - Legendary card → legend rule applies immediately with any same-named
       legendary permanents.
     - Vehicle card → token enters as a noncreature Vehicle with its printed
       P/T; it needs crew/animation to become a creature.
     - “Enters tapped”, “enters with counters”, “as this enters, choose …”, and
       other enters replacements/choices are copied and applied.
     - The token has no counters by default and its mana value is the copied
       card’s mana value.
     - The exiled card stays in exile; the token is independent.
   - The copy token shares the source’s controller; if it has loyalty abilities,
     they can be activated only under the normal planeswalker timing/once-per-turn
     rules (each token is its own permanent).
5. **−7: “Create Tamiyo's Notebook, a legendary colorless Book artifact token
   with ‘Spells you cast cost {2} less to cast’ and ‘{T}: Draw a card.’”**
   - Cost: remove 7 loyalty (requires at least 7, so normally at least two prior
     +1 activations from 5, or four from a compleated 3).
   - Create a **predefined token** (not a copy): name Tamiyo’s Notebook,
     legendary, colorless, artifact — Book, no P/T, with exactly two abilities.
   - Static cost reduction: “Spells you cast cost `{2}` less to cast.”
     - Applies to every spell its controller casts from any zone while the
       Notebook is on the battlefield under that player’s control; applies to
       commander tax and generic costs after other cost changes, reduces only
       generic mana, cannot reduce colored requirements below zero, and excess
       reduction is lost. Additional costs are not reduced. `{X}` spells have
       the reduction applied to the resulting generic total. Multiple Notebooks
       each reduce `{2}`, but the total generic reduction is capped by the
       generic component.
     - If control of the Notebook changes, the new controller gets the benefit.
   - `{T}: Draw a card.` — a tap activated ability of a noncreature artifact:
     usable any time the controller has priority, no summoning sickness
     restriction (unless the Notebook is somehow also a creature and summoning
     sick). Tapping is the cost and can be responded to; draw from an empty
     library causes the loss.
   - The token is legendary; creating it while another Tamiyo’s Notebook is on
     the battlefield triggers the legend rule as a state-based action.
   - The token has mana value 0 and no card identity; it ceases to exist if it
     leaves the battlefield.

### Edge cases

- Loyalty is not `+1/+1`; using the single `counters` integer corrupts
  power/toughness and proliferate. Proliferate on a planeswalker must add one
  loyalty counter (a counter of that kind), not a +1/+1.
- Paying life for compleated while at 1 life is impossible; at exactly 2 it is
  possible and can lose the game on state-based actions.
- A copied Tamiyo spell/token does not pay a cost and does not get the
  two-fewer-loyalty reduction.
- If the −X target is removed, the whole ability fizzles (no token).
- If X equals current loyalty, Tamiyo dies before the token is created but the
  ability still resolves.
- The −X copy can copy Tamiyo herself from the graveyard; the token is a
  planeswalker with loyalty and the legend rule applies against the original.
- The +1 freeze must not be implemented as permanent “doesn't untap”; it ends
  after the next untap step, and object changes reset it.
- The Notebook’s cost reduction must be applied identically by human and bot
  casting paths; a bot that pays full cost is not 100% support.
- Planeswalker attack/damage and the legend rule are absent today.
- If the Notebook is created twice in one turn (e.g., two Tamiyos), both are
  legendary and the legend rule applies immediately; their cost reductions stack
  while both survive (they cannot, under the legend rule, unless one is a copy
  with a different name — here they cannot).

### Shared primitives needed

- **[new]** planeswalker permanents and a separated loyalty-counter field.
- **[new]** loyalty-ability activation engine: sorcery timing, priority, empty
  stack, once-per-turn-per-permanent, +/− loyalty costs, source leaving before
  resolution.
- **[new]** phyrexian/hybrid-phyrexian mana payment with the 2-life option and
  cast-time payment-choice persistence (current parser silently turns
  `{G/U/P}` into `{G/U}`).
- **[new]** “enters with N loyalty” plus compleated replacement modifier.
- **[new]** tap effect and “doesn't untap during controller's next untap step”
  one-shot continuous effect (no untap-step model exists).
- **[new]** graveyard card targeting with a mana-value filter and mana-value
  function for cards off the stack.
- **[new]** copy-token engine with copiable values and entry rules per permanent
  type (planeswalker loyalty, battle defense, aura attachment, legend rule,
  Vehicle noncreature state, enters replacements/choices).
- **[new]** predefined token catalog (Tamiyo’s Notebook) with static and
  activated abilities.
- **[new]** static cost-reduction layer for spells cast (`{2}` less), integrated
  into both seats’ payment paths.
- **[new]** tap-activated draw on a noncreature artifact.
- **[new]** planeswalker combat/damage, legend rule, and state-based loyalty
  death.

---

## 406. War Balloon

- **scryfall_id:** `6829b20d-c2fa-41a6-89ca-f21c522d8866`
- **Mana cost / CMC:** `{2}{R}` / 3
- **Type line:** Artifact — Vehicle
- **Power/toughness:** 4/3
- **Oracle text:**

> Flying
> {1}: Put a fire counter on this Vehicle.
> As long as this Vehicle has three or more fire counters on it, it's an artifact creature.
> Crew 3 (Tap any number of creatures you control with total power 3 or more: This Vehicle becomes an artifact creature until end of turn.)

### Abilities, statics and choices

1. **Vehicle baseline** — an artifact permanent with printed P/T 4/3 that is
   **not a creature** by default. It cannot attack/block, is not affected by
   creature-only effects, and its P/T is irrelevant until it becomes a creature.
   It may be tapped (as a cost or by effects) while noncreature.
2. **Flying** — a keyword that matters only while War Balloon is a creature. A
   flying creature can be blocked only by creatures with flying and/or reach,
   and it can block flying/reach attackers (flying does not restrict what it can
   block). If it stops being a creature, flying is inert.
3. **`{1}` activated ability: put a fire counter** — a non-tap activated ability:
   - Usable any time the controller has priority, on either turn, even while
     tapped and while noncreature; uses the stack and can be responded to.
   - Fire counters are a named counter type, distinct from +1/+1 and loyalty;
     they persist across turns and can be proliferated (proliferate adds one
     counter of each kind already present, so it can add a fire counter).
   - Multiple activations accumulate; there is no “once per turn”.
4. **Conditional static animation** — “As long as this Vehicle has three or more
   fire counters on it, it's an artifact creature.”
   - Continuous, condition-checked effect: while fire counters ≥ 3 it is an
     artifact creature in addition to its other types (still a Vehicle artifact).
     It is not “until end of turn”; if the counters remain, it stays a creature
     indefinitely.
   - Its base P/T is 4/3 while animated; fire counters do not modify P/T.
   - If counters drop below 3 by any effect, it immediately stops being a
     creature; if it was attacking/blocking, it is removed from combat under the
     creature-removal rules, and damage marked on it while it was a creature is
     removed once it is no longer a creature (verify state-based ordering).
   - It has no creature subtypes (Vehicle is an artifact subtype), so creature-
     type effects do not match it unless another effect adds a subtype.
   - Summoning sickness: if it entered this turn and becomes a creature, it
     cannot attack or use `{T}` abilities (crew does not grant haste) but can
     block. If it has been controlled since the turn began, animation allows
     attacking once it is a creature.
5. **Crew 3** — an activated ability of the Vehicle:
   - Cost: tap any number of **untapped creatures you control** with total power
     **3 or more**. Creatures may be summoning sick (tapping as a cost of another
     ability is allowed), may be tokens, and must be untapped. Negative power
     must be handled per the “total power” rule (do not treat a negative-power
     creature as a positive contributor; verify the exact CR treatment). The
     Vehicle itself can be tapped as one of the creatures only if it is already a
     creature.
   - Timing: any time the controller has priority (not sorcery-only), including
     during combat; it uses the stack, so opponents can respond and destroy the
     Vehicle after creatures are tapped.
   - Effect: War Balloon becomes an artifact creature until end of turn. This is
     a continuous animation with cleanup expiry, independent of the fire-counter
     static. It adds the creature type (P/T 4/3, flying relevant) and can make it
     a creature even with fewer than 3 fire counters; if fire counters are later
     removed, crew still keeps it a creature until end of turn.
   - Crew may be activated when it is already a creature (redundant) and multiple
     times per turn.
   - The animation is tied to the object: if the Vehicle leaves and returns, the
     until-end-of-turn crew effect does not apply to the new object.
6. **Choices** — how many fire counters to add (mana permitting), which
   creatures to tap for crew, and whether to crew now or later. **H** needs a
   counter-readable display, a fire-counter activation button, and a crew
   selector that enforces total power; **B** needs policies for when to animate
   and which creatures to tap, using the same resolver.

### Edge cases

- Fire counters are not +1/+1 and must not increase P/T or interact with
  “+1/+1 counters” effects.
- Proliferate on a Vehicle with fire counters adds a fire counter (one per kind).
- A Vehicle with fire counters can be animated at instant speed (e.g., between
  attackers and blockers) by adding the third counter; it can then block.
- If it is crewed while already animated by fire counters, both effects coexist;
  losing the fire counters does not de-animate it until end of turn.
- If it ceases to be a creature while attacking/blocking, it leaves combat; if it
  has lethal damage and loses creature status before state-based actions, it is
  not destroyed by that damage.
- “Destroy target noncreature artifact” can hit it only while noncreature;
  “destroy target artifact” can hit it in either state; “destroy all creatures”
  hits it only while animated.
- Crew 3 needs exactly the total power at the time of activation; a creature
  with 0 power does not help; a negative-power creature must not inflate the
  total.
- A creature tapped for crew cannot be tapped again for another crew in the same
  turn without untapping.
- If the Vehicle is destroyed in response to crew, the animation effect fizzles
  and the tapped creatures stay tapped.

### Shared primitives needed

- **[new]** named/varied counter storage and counting (fire counters separate
  from +1/+1 and loyalty).
- **[new]** continuous conditional type-changing effect (“is an artifact
  creature as long as …”), reevaluated as counters change.
- **[new]** Vehicle/noncreature-with-P/T state and animation effects (crew and
  conditional).
- **[new]** crew cost: tap any number of untapped creatures you control with a
  total-power threshold; power-sum cost enforcement for both seats.
- **[new]** until-end-of-turn type/creature animation as a continuous effect.
- **[new]** combat flying/reach blocking restrictions and summoning-sickness
  interaction for animated permanents.
- **[partial]** mana-cost activated abilities (only tap abilities are modeled).
- **[new]** proliferate across named counter kinds.
- **[new]** state-based removal from combat when a permanent stops being a
  creature, and damage cleanup on noncreatures.

---

## 407. Omo, Queen of Vesuva

- **scryfall_id:** `e5d1c814-4c22-4917-95ae-dffaf491db32`
- **Mana cost / CMC:** `{2}{G/U}` / 3
- **Type line:** Legendary Creature — Shapeshifter Noble
- **Power/toughness:** 1/5
- **Oracle text:**

> Whenever Omo enters or attacks, put an everything counter on each of up to one target land and up to one target creature.
> Each land with an everything counter on it is every land type in addition to its other types.
> Each nonland creature with an everything counter on it is every creature type.

### Abilities, triggers, statics and choices

1. **Hybrid mana** — `{2}{G/U}` can be paid with `{G}` or `{U}`; the existing
   hybrid parser/payment covers this symbol.
2. **“Whenever Omo enters or attacks”** — a single trigger with two trigger
   events:
   - **Enters** the battlefield from any zone (hand, command zone, reanimation,
     blink, token copy).
   - **Attacks** when Omo is declared as an attacker (once per combat; multiple
     combat phases trigger again). If Omo is put onto the battlefield attacking
     without being declared, handle the “attacks” event per CR 508 (verify
     whether the trigger fires; do not assume).
   - It goes on the stack with two independent optional targets; it still
     resolves if Omo leaves the battlefield after triggering.
3. **“put an everything counter on each of up to one target land and up to one
   target creature”**:
   - Two separate optional target slots, any controller: zero or one land and
     zero or one creature. The trigger can be put on the stack with zero targets
     (both are “up to one”).
   - The same permanent can be chosen for **both** slots if it is both a land and
     a creature (Dryad Arbor, animated land, land creature); because “target”
     appears twice, it receives one everything counter for each slot = two
     counters. Legal and often relevant.
   - The land slot accepts any land permanent; the creature slot any creature
     permanent. A nonland creature with an everything counter is affected by the
     second static; a land creature is affected by the first static instead.
   - If one chosen target becomes illegal (leaves the battlefield, loses the
     land/creature type), the other target still gets its counter. If both are
     illegal, the ability does not resolve.
   - Everything counters are a named counter type on the target permanent;
     tokens can receive them.
   - **H** must allow selecting up to one of each (including the same object) and
     display counters; **B** needs the same target choices through one resolver.
4. **Static 1: “Each land with an everything counter on it is every land type in
   addition to its other types.”**
   - Global continuous effect (all players’ lands), layer 4. It adds every land
     subtype while retaining existing types, supertypes, and card types.
   - The canonical land types include: Desert, Forest, Gate, Island, Lair, Locus,
     Mine, Mountain, Plains, Power-Plant, Swamp, Tower, Urza’s, Cave. Maintain
     this as a data list; new sets can add types.
   - **Intrinsic mana abilities:** a land with a basic land type has the
     corresponding intrinsic ability (`Plains` → `{T}: Add {W}`, `Island` →
     `{T}: Add {U}`, `Swamp` → `{T}: Add {B}`, `Mountain` → `{T}: Add {R}`,
     `Forest` → `{T}: Add {G}`). A land with everything counters therefore has
     all five basic-land-type mana abilities and can tap for any color (in
     addition to its own abilities). Domain counts basic land types, so it is 5
     for domain-style effects.
   - The effect ends when the counter is removed or the permanent leaves; if it
     stops being a land, the effect is inert; if it later becomes a land again,
     it reapplies.
   - Layer ordering with other type-changing effects (e.g., effects that remove
     types) must use timestamps/dependencies.
5. **Static 2: “Each nonland creature with an everything counter on it is every
   creature type.”**
   - Global continuous effect (all players’ nonland creatures), layer 4. It adds
     all creature subtypes; existing creature types remain (all types includes
     them). Maintain the canonical creature-type list as data, not an inline
     array of a few tribes.
   - A **land creature** is excluded by “nonland”: it gets every land type from
     static 1 and does **not** get every creature type. If a nonland creature
     later becomes a land, static 2 stops and static 1 may start; if it later
     stops being a land, static 2 resumes.
   - A permanent with an everything counter that is not currently a creature
     (e.g., a Vehicle) is unaffected until it becomes a creature; a noncreature
     artifact is not a creature and does not get creature types.
   - A creature with an everything counter becomes every creature type for
     target filters, tribal lords, “shares a creature type”, “choose a creature
     type”, changeling-style checks, etc. It does not change its name, P/T, or
     abilities.
   - Omo itself can receive an everything counter (it is a creature in its own
     creature slot) and then is every creature type.
6. **Choices** — target land(s)/creature(s), including choosing the same land
   creature for both slots; **H** prompts, **B** policy; both must see the
   everything counters and the type-changing consequences.

### Edge cases

- Everything counters on opponents’ lands/creatures are legal and grant the
  global type changes to those permanents too (the statics are symmetric).
- A land creature with two everything counters (one from each slot) gets every
  land type but not every creature type; the “nonland” clause is key.
- If the land target is a basic land, it gains the other basic land types and
  their mana abilities; a Forest with an everything counter taps for any color.
- If the creature target is a token, the token gets every creature type.
- Type-changing effects must not mutate the stored `type_line` string in place;
  they must be layered and recomputed, otherwise removing the counter will not
  restore the original types.
- The trigger’s “up to one land” and “up to one creature” can both be empty even
  when legal targets exist; no target is required.
- If the same permanent is targeted twice, it must be allowed and yield two
  counters; generic target deduplication would be wrong.
- Protection/hexproof/shroud/ward apply separately to each target slot; Omo is
  green and blue (its colors from the hybrid symbol), so protection from green/
  blue interacts with targeting by an ability from a green/blue source.
- The legend rule applies to multiple Omos; token copies also have the trigger
  and statics.

### Shared primitives needed

- **[partial]** hybrid mana (`{G/U}`) parsing/payment.
- **[new]** compound “enters or attacks” trigger with both events.
- **[new]** two independent optional target slots that allow the same object to
  be targeted by both.
- **[new]** named counter storage on any permanent (everything counters).
- **[new]** global layer-4 type-adding static effects conditioned on counters,
  for lands and nonland creatures.
- **[new]** canonical land-type registry **with intrinsic basic-land-type mana
  abilities** and domain support.
- **[new]** canonical creature-type registry and “every creature type”
  representation.
- **[new]** land-creature dual-type handling across the two statics.
- **[new]** targeting legality (hexproof/shroud/protection/ward) per slot.
- **[new]** bot policy for optional multi-target choice.

---

## 408. Spidery Grasp

- **scryfall_id:** `1dc24c93-2670-47c0-bb15-d1fff0fd19eb`
- **Mana cost / CMC:** `{2}{G}` / 3
- **Type line:** Instant
- **Oracle text:**

> Untap target creature. It gets +2/+4 and gains reach until end of turn. (It can block creatures with flying.)

### Abilities, statics and choices

1. **Cast and targeting** — instant; one required target creature, any
   controller (yours or an opponent’s). Re-check at resolution: if the target
   left the battlefield or is no longer a creature, the spell has no legal
   targets and does not resolve (no untap, no boost, no reach). Protection from
   green, hexproof (opponents’ creatures), shroud, and ward apply.
2. **Untap** — untap the target if it is tapped; if already untapped, no change.
   Untapping does not remove it from combat, does not remove summoning sickness,
   and does not untap attachments/other permanents. It can untap a creature that
   attacked or used a tap ability, enabling another use later in the turn.
3. **+2/+4 until end of turn** — a layer 7c modifier, not a set effect:
   - It is added after layer 7b set-base effects and before/alongside counters
     per the layer system (`base/set` → `+X/+Y modifiers` → counters); stacked
     modifiers and counters all add. Multiple Spidery Grasps stack.
   - If another effect sets the creature’s base P/T later in the turn, the +2/+4
     still applies on top (7c after 7b); if the creature stops being a creature
     but remains a permanent, the modifier remains (inert) until end of turn and
     applies again if it becomes a creature.
   - The boost can save a creature from damage dealt later or increase its
     combat damage; it does not retroactively heal damage already dealt.
   - Cleanup expiry at end of turn; control changes do not end it; phasing does
     not end it (the effect still expires in cleanup).
4. **Reach until end of turn** — a layer 6 keyword grant:
   - While granted, the creature can block creatures with flying (and is subject
     to the flying/reach blocking rules). Reach does not let it attack fliers or
     otherwise change attacking.
   - Reach matters only when blockers are declared; casting this after blockers
     are declared does not enable a new block. Casting before the declare
     blockers step does.
   - If the creature has flying already, reach is redundant but harmless.
   - The grant is tied to the object and expires at end of turn; if the creature
     leaves and returns, the new object does not have reach.
5. **Seat parity** — the untap/boost/reach resolution and the combat legality
   checks must be the same for **H** and **B**; bots must be able to cast/target
   it and use reach in blocking decisions.

### Edge cases

- Targeting an opponent’s creature is legal (including as a political/gift
  play), and it untaps/boosts/grants reach to it.
- If the target is a token, all effects apply normally.
- If the target is a land creature, it is a legal creature target.
- If the target is a Vehicle animated by crew, it is a creature at that moment;
  if the spell resolves after the animation ends (e.g., end-of-turn cleanup? not
  mid-resolution), it is illegal and fizzles.
- If the target gains protection from green in response, the spell’s target is
  now illegal (protection) only if the protection is present at resolution;
  already-resolved grants are not removed by later protection.
- If the creature is the only legal target and it phases out before resolution,
  it is treated as nonexistent and the spell fizzles.
- Reach must not be modeled as a static `oracle_text` check on the card; it is a
  temporary granted ability on the permanent.

### Shared primitives needed

- **[partial]** instant-speed targeted spell and single-creature targeting.
- **[new]** untap effect and tapped-state mutation.
- **[new]** layer 7c `+X/+Y` until-end-of-turn modifier with cleanup expiry.
- **[new]** layer 6 temporary keyword grant (reach) with cleanup expiry.
- **[new]** reach/flying blocking legality in combat for both seats.
- **[new]** targeted-spell fizzle gate when the target stops being a creature.
- **[new]** hexproof/shroud/protection/ward targeting legality for spells.

---

## 409. New Blood

- **scryfall_id:** `6ee669ab-0ae6-43e5-86fd-f0dcb621e478`
- **Mana cost / CMC:** `{2}{B}{B}` / 4
- **Type line:** Sorcery
- **Oracle text:**

> As an additional cost to cast this spell, tap an untapped Vampire you control.
> Gain control of target creature. Change the text of that creature by replacing all instances of one creature type with Vampire.

### Abilities, statics and choices

1. **Casting and additional cost** — sorcery timing (main phase, empty stack,
   your turn). As an additional cost to cast, **tap an untapped Vampire you
   control**:
   - The cost is mandatory and is paid during casting (before the spell is on
     the stack); it is not a target and cannot be responded to. If you control no
     untapped Vampire, you cannot cast the spell.
   - The chosen permanent must be a permanent you control with the **Vampire**
     subtype and must be untapped. It need not be a creature: a noncreature
     permanent with the Vampire subtype (e.g., a Kindred/tribal permanent, or a
     permanent made a Vampire by an effect) can be tapped as a cost if it is
     untapped. Summoning sickness does not prevent tapping as a cost.
   - The Vampire may be the same permanent as the spell’s target (if you control
     it and it is untapped); tapping it and then gaining control of it (already
     yours) is legal.
   - The tap happens even if the spell is countered later; no refund. The chosen
     Vampire is not locked to the spell after payment beyond being tapped.
   - The mana cost is `{2}{B}{B}`; the tap cost is additional and not reduced by
     cost reducers.
2. **Target and control change** — “Gain control of target creature”:
   - Required target creature, any controller. Re-check at resolution; if it
     leaves or stops being a creature, the spell does not resolve (no control
     change, no text change).
   - Gain control is an indefinite continuous effect (layer 2), lasting until the
     permanent leaves the battlefield or another control effect supersedes it.
     It does not move the permanent, tap/untap it, or move attachments; auras/
     equipment stay where they are. It does not change ownership.
   - Combat interaction: a creature gained during combat continues attacking or
     blocking; control change does **not** remove it from combat or change its
     attack target. If you gain control of an attacker attacking you, it keeps
     attacking you. If it is attacking, it deals damage for its new controller?
     It is still the same attacking creature; resolve per the attack/defender
     assignment, not per the new controller.
   - Summoning sickness: a creature that changes controllers has not been
     controlled by the new controller since the turn began, so it cannot attack
     or use `{T}` abilities this turn (unless haste), but it can block. This does
     not retroactively invalidate an attack already declared.
   - If the target is a token, control changes; if it is a commander, control
     changes and commander-damage tracking remains attached to that commander
     identity.
   - Multiple control effects are resolved by layer 2 timestamp/order; the
     latest applicable control effect wins (do not simply overwrite a
     `controller` field without a control-effect list).
3. **Text change** — “Change the text of that creature by replacing all instances
   of one creature type with Vampire.” On resolution, the spell’s controller
   chooses **one creature type** (any creature type; it need not appear on the
   target and need not match the target’s type line):
   - The creature’s **rules text** has every instance of the chosen creature
     type replaced with “Vampire”. The change is a layer 3 text-changing
     continuous effect with indefinite duration while the permanent is on the
     battlefield. The **name, type line, supertypes, and flavor text are not
     changed**; the target does **not** become a Vampire unless its type line or
     another effect already makes it one.
   - The change affects the functional rules text: triggered abilities
     (“whenever an Elf …” → “whenever a Vampire …”), activated abilities/costs
     (“Sacrifice an Elf: …” → “Sacrifice a Vampire: …”), and static abilities
     (“Other Elves you control get +1/+1” → “Other Vampires …”). It must be
     integrated into ability parsing/evaluation, not applied as a display-only
     string.
   - Matching must be whole-word, case-insensitive, and must handle the official
     text-changing rules for singular/plural/possessive forms and type words
     (verify CR 612 and the card’s rulings; e.g., “Elves” vs “Elf”). Reminder
     text and flavor text are not functional rules text (verify the exact
     scope).
   - The chosen type must be a legal **creature type** (not a land/artifact
     type); validate against the canonical creature-type list. If the chosen type
     does not occur, the effect still resolves and does nothing.
   - Text changes are applied in timestamp order if multiple apply; a second New
     Blood can replace a type introduced by the first. Text changes are layer 3,
     so they apply before layer 4 type changes: a creature that is “every
     creature type” (everything counter) can satisfy the changed references
     through its actual types.
   - The effect ends when the permanent leaves the battlefield; the card in other
     zones has its original text. A returned/reanimated permanent is a new object
     with original text. The change is not copiable by copy effects.
4. **Choices** — which untapped Vampire to tap for the cost, which creature to
   target, and which creature type to replace. **H** needs three prompts (cost
   permanent, target, type); **B** needs deterministic policies for each, all
   through the same resolver.

### Edge cases

- If no untapped Vampire exists, the spell is unplayable; do not let the bot or
  human pay the cost with a tapped Vampire or a non-Vampire.
- A changeling/every-creature-type creature (e.g., Omo with an everything
  counter, a changeling) is a Vampire and can pay the additional cost; a creature
  that becomes a Vampire only after casting cannot be used retroactively.
- Targeting a creature you already control is legal; control is unchanged but
  the text change still happens.
- Control change does not grant haste; the gained creature is summoning sick for
  its new controller.
- The text change does not change the target’s creature types. It can, however,
  change what its own abilities refer to, producing self-referential or
  unusual behavior; re-evaluate continuously.
- If the target has protection from black, hexproof (opponent’s), shroud, or
  ward, targeting is illegal; ward costs/trigger resolution must be handled.
- If the target is a copy token, the text change applies to the token; if it
  ceases to exist, the effect ends.
- If the target is a Vehicle animated by crew, it is a creature and legal; the
  control change lasts, but the animation is a separate until-end-of-turn
  effect and may expire.
- If the chosen creature type appears only in reminder text, confirm whether the
  functional change applies; do not change flavor text or the name.
- If the creature’s text says “non-Elf”, the result is “non-Vampire”; word-level
  replacement, not semantic rewriting.

### Shared primitives needed

- **[new]** additional-cost payment at cast time with a filter (tap an untapped
  permanent with a subtype, any card type), payable/unpayable state for both
  seats.
- **[new]** layer 2 control-changing continuous effect with indefinite
  duration and timestamp ordering.
- **[new]** owner-vs-controller separation and control-change combat/summoning
  semantics.
- **[new]** layer 3 text-changing continuous effect, integrated with ability
  parsing/evaluation, with word/inflection matching and indefinite duration.
- **[new]** canonical creature-type registry for validating the chosen type and
  for “is a Vampire” checks.
- **[new]** targeting legality (hexproof/shroud/protection/ward) and resolution
  fizzle.
- **[new]** bot policies for cost permanent, target, and chosen type.

---

## 410. Drag Under

- **scryfall_id:** `6533b4c3-4489-4bf5-8aaa-d032312d311d`
- **Mana cost / CMC:** `{2}{U}` / 3
- **Type line:** Sorcery
- **Oracle text:**

> Return target creature to its owner's hand.
> Draw a card.

### Abilities, statics and choices

1. **Cast and targeting** — sorcery timing; one required target creature, any
   controller. The spell has two instructions but only one target. If the target
   is illegal at resolution (left the battlefield, stopped being a creature,
   gained protection from blue/hexproof/shroud/ward as applicable, phased out),
   **all targets are illegal and the entire spell does not resolve**, so the
   controller does **not** draw. This is the key fizzle gate.
2. **Return to owner's hand** — move the creature permanent from the
   battlefield to its **owner’s** hand, not its controller’s:
   - If the creature was stolen, it goes to the owner’s hand. If you control a
     creature you own, it goes to your hand.
   - The move is a zone change, not a death: leaves-the-battlefield triggers
     fire; “dies” does not. Counters, marked damage, tapped status, and
     temporary effects on the permanent end; attachments detach (auras go to the
     graveyard as a state-based action; equipment stays). If the same card is
     later cast again, it is a new object.
   - **Token:** a token that leaves the battlefield ceases to exist (CR 111.7);
     it is not a card in hand. The return instruction is still performed, but
     there is nothing left in hand. The draw still happens.
   - **Commander:** if the creature is a commander, its owner may put it into the
     command zone instead of their hand (CR 903.9). This is the owner’s choice,
     even when the opponent casts Drag Under; if redirected, the commander goes
     to the command zone (still a leaves-the-battlefield event) and the draw
     still happens.
   - Animated/crewed permanents return with their printed (nonanimated)
     characteristics; the animation effect is tied to the old object and ends.
3. **Draw a card** — the spell’s controller draws one card after the return.
   - Drawing from an empty library causes that player to lose as a state-based
     action.
   - Draw replacement effects and “whenever you draw” triggers apply; the draw
     is not optional.
   - If the return fizzled (target illegal), no draw at all.
4. **Seat parity** — **H** and **B** must use the same resolution order
   (return, then draw), the same owner/commander redirect policy, and the same
   fizzle rule; a bot that draws even when the target is illegal is incorrect.

### Edge cases

- The most common bug is drawing after a fizzle; implement targeted-spell
  resolution as a unit with a target-legality gate.
- Returning an opponent’s stolen creature to its owner’s hand is not the same
  as returning it to its controller’s hand.
- A commander owner may redirect even if the caster is an opponent; the caster
  does not choose.
- A token target produces no card in hand but still lets the caster draw.
- A land creature is a legal target and returns as a land card to hand.
- A creature with protection from blue cannot be targeted (Drag Under is blue);
  hexproof/shroud/ward also matter.
- If the creature is phased out at resolution, it is treated as nonexistent and
  the spell fizzles.
- If the creature leaves the battlefield in response (e.g., sacrificed), the
  spell fizzles and the caster does not draw.
- If the draw is replaced (e.g., “if you would draw, do X instead”), apply the
  replacement; if the library is empty, the loss is a state-based action.
- If a “when you draw” trigger goes on the stack, it resolves after the spell
  finishes resolving.

### Shared primitives needed

- **[new]** owner-vs-controller tracking and “return to owner’s hand”.
- **[new]** commander hand/library → command-zone replacement as an explicit
  owner choice.
- **[new]** targeted-spell fizzle gate so untargeted instructions (draw) do not
  resolve when the only target is illegal.
- **[new]** zone-change cleanup (counters, damage, attachments, auras) and token
  cease-to-exist.
- **[new]** leaves-the-battlefield triggers for both seats.
- **[new]** draw from empty library = loss, with draw replacement/trigger hooks.
- **[partial]** draw and sorcery-timing checks exist, but not as part of a
  targeted spell resolution.
- **[new]** targeting legality (hexproof/shroud/protection/ward) and phasing
  treated as nonexistent.

---

## Consolidated primitives that do not exist yet

The following are absent (or only exist as card-specific/seat-specific
approximations) and are required across this slice. They are grouped by area.

### Triggers, stack and identity

1. Generic triggered-ability engine: enters-the-battlefield, attacks,
   leaves-the-battlefield, dies, “whenever you draw”, compound “enters or
   attacks”, and trigger ordering/controller-at-trigger.
2. Object identity and last-known information across zone changes; “new object”
   semantics for blink, bounce, control change, and copy.
3. Triggered abilities on the stack with priority windows (the table auto-applies
   many effects today).

### Layers and continuous effects

4. Layer system: layer 2 control, layer 3 text, layer 4 types, layer 6 abilities,
   layer 7a-e power/toughness, with timestamps and dependency ordering.
5. Layer 7b set-power/set-toughness effects with captured values and negative
   values (Sworn Defender).
6. Layer 7c `+X/+Y` modifiers and layer 6 keyword grants with until-end-of-turn
   expiry (Spidery Grasp, Justiciar’s Portal).
7. Conditional and global type-changing static effects (War Balloon, Omo),
   including land-creature dual-type handling.
8. Text-changing (layer 3) effects integrated with ability parsing/evaluation
   (New Blood), with whole-word/inflection matching and indefinite duration.
9. Control-changing (layer 2) effects with indefinite duration, owner/controller
   separation, and combat/summoning-sickness semantics (New Blood).

### Counters

10. Named counter registry: fire, everything, age, loyalty, +1/+1, and others,
    separate from the single integer `counters`.
11. Proliferate across counter kinds (not just `counters++`).
12. Counter-conditioned effects and counter removal (War Balloon, Omo).

### Zones and state-based actions

13. General zone-change engine (battlefield ↔ hand/graveyard/exile/command,
    library moves) with cleanup, attachments, auras, and token cleanup.
14. Blink / exile-and-return-under-owner (Justiciar’s Portal).
15. Commander zone redirect for exile and for hand/library as an explicit owner
    choice.
16. Token cease-to-exist on leaving the battlefield, and copy-token cleanup.
17. State-based actions: lethal damage, 0 loyalty, legend rule, 0 toughness,
    unattached auras, damage cleanup on noncreatures, removal from combat when a
    permanent stops being a creature.

### Tokens

18. Copy-token engine with full copiable values and entry rules per permanent
    type (planeswalker loyalty, battle defense/protector, aura attachment,
    Vehicle noncreature state, legend rule, enters replacements/choices).
19. Predefined token catalog (Tamiyo’s Notebook) with static and activated
    abilities.
20. Tokens with their own abilities, activated abilities, and loyalty.

### Planeswalkers

21. Planeswalker permanents with a separate loyalty-counter field.
22. Loyalty-ability activation: sorcery timing, priority/empty stack,
    once-per-turn-per-permanent, +/− loyalty costs, source dying before
    resolution, X choice.
23. Planeswalker damage/combat, being attacked, and loyalty state-based death.
24. Compleated/phyrexian-hybrid payment with the 2-life option and cast-time
    choice persistence.
25. “Enters with N loyalty” and replacement modifiers to entering counters.

### Mana, costs and payment

26. Hybrid-phyrexian `{C1/C2/P}` parsing (current parser silently drops `P`).
27. Additional costs at cast time with permanent filters (tap an untapped
    Vampire; general additional-cost framework).
28. Static cost-reduction layer (“spells you cast cost {2} less”) applied in both
    seats’ payment paths, including commander tax and `{X}`.
29. Crew cost: tap any number of untapped creatures with a total-power threshold.
30. Instant-speed activated abilities with arbitrary mana/non-mana costs and
    resolution on the stack.

### Combat and keywords

31. Real blocking-relation state (attacker ↔ blockers), queryable for “blocking
    or being blocked by” (Sworn Defender) and for both seats.
32. First-strike/double-strike second damage step (Justiciar’s Portal).
33. Flying/reach blocking legality and reach/flying grants (War Balloon,
    Spidery Grasp) rather than text heuristics.
34. Keyword-granting continuous effects (first strike, reach) with expiry and
    object identity.

### Targeting and resolution

35. Target legality at cast and resolution: hexproof, shroud, protection
    (quality/color/source), ward, phasing-as-nonexistent, controller filters,
    type filters.
36. Optional (“up to one”/“up to one of each”) target slots, including allowing
    the same object to be targeted by two different slots (Omo).
37. Targeted-spell fizzle gate: if all targets are illegal, no instruction
    resolves, including untargeted ones (Drag Under).
38. Mana-value function for cards off the stack ({X} = 0, split/MDFC handling)
    and mana-value-target filters.

### Library and information

39. Top-of-library reveal and move (explore), with public reveal information.
40. Explore keyword action.
41. “Doesn’t untap during its controller’s next untap step” one-shot effect and
    an untap-step model that evaluates the controller at the step.

### Draw/loss and parity

42. Draw from an empty library causes a loss; draw replacement and “whenever you
    draw” triggers.
43. Unified resolution used by both seats for every choice above (targets,
    optional targets, explore top/graveyard, X, chosen creature type, commander
    redirect, crew selection, cost-permanent selection) — no separate bot
    approximation.
