# Batch 007 — Slice 01 audit

Source rows 601–610 (1-based, header excluded) of `database/card-rules/coverage.csv`.
Card data read from `storage/app/database.sqlite` (read-only) by `scryfall_id`.
This is an audit only: no app code was changed and no `coverage.csv` status was edited.

Batch 7, slice 1 = rows 601–610:

| Row | Name |
| --- | --- |
| 601 | Diabolic Intent |
| 602 | Reaver Ambush |
| 603 | Herd Baloth |
| 604 | Strength of Will |
| 605 | Patron of the Nezumi |
| 606 | Black Sun's Zenith |
| 607 | Loafing Giant |
| 608 | Inundate |
| 609 | Polymorph |
| 610 | Sunflare Shaman |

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
  resolution legality, hexproof/shroud/protection/ward, controller filters, or
  optional targets.
- `applyEffectsBatch` in `pages/Tables/Show.tsx` applies draw/life/scry/tutor/
  token/proliferate/destroy/exile/bounce/counter/damage immediately; it is not a
  targeted spell resolution with a fizzle gate.
- Keyword handling is text-based (`cardHasKeyword`). Flying and deathtouch only
  influence bot attack/defense heuristics; there is no first-strike damage step,
  reach blocking, or keyword-granting continuous effect.
- No general zone-change event bus, no graveyard-owner tracking, no "dies/leaves"
  trigger for arbitrary cards, and no state-based-action loop (zero toughness,
  +1/+1 and -1/-1 counter annihilation, token ceasing to exist).

---

## 601. Diabolic Intent

- **scryfall_id:** `d72ab698-de67-4ca8-8e42-b05346bf52fa`
- **Mana cost / CMC:** `{1}{B}` / 2
- **Type line:** Sorcery
- **Oracle text:**

> As an additional cost to cast this spell, sacrifice a creature.
> Search your library for a card, put that card into your hand, then shuffle.

### Abilities, triggers, statics and choices

1. **Additional cost paid during casting (CR 601.2f–h)** — "As an additional
   cost to cast this spell, sacrifice a creature." The caster must choose and
   sacrifice exactly one creature they control as part of putting the spell on
   the stack, before it becomes a spell object. If the caster controls no
   creature, the spell cannot be cast at all. The cost is a **sacrifice**, not a
   destroy. **H** must pick a creature; **B** must pick one with a deterministic
   policy.
2. **Which creature** — any creature the caster controls, including a token,
   a summoning-sick creature, a tapped creature, a creature that entered this
   turn, a creature with negative toughness that is about to die, or a creature
   already doomed. It cannot be a creature the caster does not control, and it
   cannot be a creature that "can't be sacrificed" (e.g., an Angel with
   protection-style restriction, or Sigarda-style "you can't sacrifice
   permanents"). The chosen creature is not a target and cannot be responded to.
3. **No double-dipping** — the sacrificed creature cannot also be used to pay a
   mana ability that sacrifices a creature, another additional cost, or a cost of
   the same spell. If the player needs mana from a creature-sacrificing mana
   ability, that is a separate creature. Mana abilities may be activated before
   additional costs are chosen, but the engine must not let one physical creature
   satisfy two sacrifices.
4. **Cost is paid even if the spell is countered or fizzles** — once cast, the
   creature is gone. A counterspell does not refund it. A copy of Diabolic Intent
   is not cast, so the copy's controller pays no additional cost (copies do not
   have costs); only the original cast sacrifices.
5. **Sacrifice is a zone change that is not a death?** — A sacrificed creature
   is put into its owner's graveyard (or another zone via a replacement effect)
   and *is* a "dies" event for creatures (CR 700.4 / 603.6c: "dies" means "is put
   into a graveyard from the battlefield", and sacrifice does that). Dies
   triggers, leaves-the-battlefield triggers, and "whenever you sacrifice a
   creature" triggers all fire. A commander may be redirected to the command zone
   by its owner as a replacement effect; if it is, it did not go to the
   graveyard, so graveyard-based triggers do not see it, but the sacrifice cost
   is still paid.
6. **Trigger ordering around casting** — triggered abilities from the sacrifice
   are put on the stack *after* Diabolic Intent is cast, so they sit above it and
   resolve first. The engine must enqueue the cast spell and then the sacrifice
   triggers in the correct order.
7. **Search your library for a card** — a hidden-zone search. Any card may be
   found (creature, land, artifact, instant, etc.), including the card's own
   library copy. The card is put into the caster's hand; it is not revealed to
   opponents. "Search your library" is **not** drawing and does not trigger draw
   replacement/prevention. The player may search for a card even if the library
   is empty (finding nothing is legal). The player does not have to reveal the
   found card. A player may "fail to find" even when the library has legal cards
   (a search without a stated property always permits failing to find).
8. **Shuffle** — after moving the card to hand (or after failing to find), the
   caster shuffles their library. If the library is empty, the shuffle is a no-op
   but still attempted. Shuffle happens regardless of whether a card was found.
9. **Ownership/control** — the searched library is the caster's own; the card
   goes to the caster's hand. If the caster somehow cast this without owning it
   (e.g., from exile with an alternative permission), the library searched is
   still the caster's.
10. **Resolution order** — all of the above is one resolution: the search, the
    hand move, and the shuffle. If the spell is countered, none of it happens.
11. **Timing** — a sorcery: only on the caster's main phase, on an empty stack,
    while the caster has priority, unless another effect permits otherwise.

### Edge cases

- Caster controls a creature whose sacrifice is replaced (e.g., "if this creature
  would die, exile it instead"): the creature leaves the battlefield and the cost
  is paid; the graveyard lookup differs for triggers.
- Caster controls only a token: legal; the token is sacrificed and ceases to
  exist after leaving the battlefield.
- The sacrificed creature is also the card the player wants to search for? Not
  possible: the found card must be in the library. The sacrificed creature is in
  the graveyard.
- If the caster controls no creature but an effect lets them cast without paying
  costs, the additional sacrifice cost is still mandatory (the "without paying
  its mana cost" permission only removes mana, not additional costs), so the
  spell is still uncastable.
- A "can't sacrifice permanents" effect blocks the cost entirely.
- The searched card could itself be a split/MDFC card; the hand move is whole
  card.
- If an effect says "you can't search libraries," the cast is impossible.
- Bot parity: **B** must not tutor a card it cannot use and must choose the
  least valuable creature (e.g., a token) as the sacrifice; both seats use the
  same sacrifice-choice and search primitives.

### Shared primitives needed

- **[new]** additional-cost framework (generic "as an additional cost to cast,
  sacrifice X"), evaluated before the spell goes on the stack.
- **[new]** sacrifice-as-cost action with "can't be sacrificed" and replacement
  handling.
- **[partial]** leaves-the-battlefield/dies trigger event (only card-specific
  modules today).
- **[new]** hidden-zone search/tutor with fail-to-find, owner's-hand destination,
  and shuffle.
- **[new]** post-cast trigger ordering (cost triggers above the spell on the
  stack).
- **[partial]** `canPayMana` for the `{1}{B}` cost; the sorcery timing gate
  already exists.

---

## 602. Reaver Ambush

- **scryfall_id:** `fceaac2f-b26c-4da9-bf4f-c7672394dd7f`
- **Mana cost / CMC:** `{2}{B}` / 3
- **Type line:** Instant
- **Oracle text:**

> Exile target creature with power 3 or less.

### Abilities, triggers, statics and choices

1. **Cast and targeting** — instant; one target creature. The target must be a
   creature and must have power 3 or less **both when chosen and when the spell
   resolves** (target legality is rechecked on resolution, CR 608.2b). If the
   only target is illegal at resolution, the spell does not resolve (it is
   removed from the stack and does nothing). If the target is legal at cast but
   its power is raised above 3 in response (pump, +1/+1 counters, an anthem,
   a layer-7 effect), the spell fizzles on resolution.
2. **Power is computed, not printed** — "power 3 or less" uses the creature's
   current power in layer 7 (characteristic-defining, counters, continuous
   pumps, static abilities, copy effects, etc.). A 2/2 with two +1/+1 counters
   is a legal target (power 4? no — 2+2 = 4 is illegal; a 1/1 with two counters
   is 3, legal). Negative power (`-1` or less) is also "3 or less" and legal.
   Power `*`/`*` (e.g., "power equal to the number of lands") must be computed;
   a creature whose `*` resolves to 4 is illegal.
3. **Controller filter/none** — "target creature" with no controller qualifier:
   the caster may target any player's creature, including their own.
4. **Exile, not destroy** — the creature is exiled. This is not a destroy event:
   indestructible does not stop it, regeneration does not apply/is irrelevant,
   "when this dies" does not trigger, and "can't be regenerated" is not needed.
   A creature with an "if this would die, exile it instead" replacement is still
   exiled (possibly via the replacement), and a creature with "if this would
   leave the battlefield, ..." replacement may change the destination.
5. **Token target** — if the target is a token, exiling it makes it cease to
   exist (CR 111.7). There is no card to hold in exile; it just vanishes. This
   is still a leaves-the-battlefield event for triggers.
6. **Commander target** — if the exiled card is a commander, its **owner** (not
   the caster) may put it into the command zone instead of exile (CR 903.9a).
   This is a replacement effect chosen by the owner; the spell still resolves and
   exiles nothing (or exiles and redirects), but the owner's choice must be
   prompted for **H** and must have a deterministic policy for **B**.
7. **Targeted protection** — the spell is black, so protection from black
   prevents targeting it (CR 702.16b). Hexproof/shroud/ward behave as usual:
   ward triggers on becoming the target and must be paid or the spell is
   countered; shroud/hexproof stop the cast. A creature that gains protection
   from black in response becomes an illegal target and the spell fizzles.
8. **Power-change recheck timing** — power is checked at cast and again at
   resolution. Counters added, counters removed, pumps, anthems, "base power"
   changes, and copy effects all matter. If the creature becomes a noncreature
   (e.g., a Vehicle that stops being crewed, an animated land that stops being
   animated, a bestow aura), the target is no longer a creature and the spell
   fizzles.
9. **No other effects** — no life loss, no counters, no graveyard interaction.

### Edge cases

- Target has power 3 and gains +1/+1 in response: fizzle, nothing is exiled.
- Target has power 4 and loses a counter in response: still legal on resolution
  only if power is 3 or less then; targeting at cast was illegal, so it could
  not have been cast at that target.
- Target is a `*`/`*` creature whose power depends on the graveyard; if the
  graveyard changes in response, re-evaluate both at cast and resolution.
- Target is a token: it ceases to exist; do not put a token card in exile.
- Target is a commander: owner's command-zone choice must be honored; if the
  owner redirects, the creature is not in exile and the ambush effectively only
  removed it from the battlefield.
- Target is a double-faced/MDFC creature card: exile the whole card, front face
  up (or current face), as one object.
- Target is a melded/merged permanent: it is one creature; exile the whole
  merged object.
- Target is controlled by the caster and has a "leaves the battlefield" trigger;
  that trigger fires.
- Target has hexproof from black or protection from black: cannot be targeted
  at all.
- If the spell is copied, the copy targets (if it has targets) and resolves
  separately; a copy that loses its target fizzles.

### Shared primitives needed

- **[partial]** exile effect exists, but only as an immediate batch effect.
- **[new]** targeted spell with resolution legality recheck (fizzle gate).
- **[new]** power/characteristic evaluation in layer order for target filters.
- **[new]** protection-from-color, hexproof/shroud/ward enforcement on cast.
- **[new]** commander command-zone replacement prompt/policy.
- **[partial]** leaves-the-battlefield triggers (card-specific today).
- **[partial]** `parseManaCostDetailed`/`canPayMana` for `{2}{B}`.

---

## 603. Herd Baloth

- **scryfall_id:** `c1e9cef5-c55f-47d9-9d2f-300dab8fcb0b`
- **Mana cost / CMC:** `{3}{G}{G}` / 5
- **Type line:** Creature — Beast
- **Power/toughness:** 4/4
- **Oracle text:**

> Whenever one or more +1/+1 counters are put on this creature, you may create a 4/4 green Beast creature token.

### Abilities, triggers, statics and choices

1. **Counter-placement trigger** — a triggered ability that triggers whenever
   **one or more +1/+1 counters are put on this creature**. It is one trigger per
   counter-placement event on this object, regardless of how many counters are
   put in that event. Putting three +1/+1 counters at once produces **one**
   trigger; three separate "put a +1/+1 counter" events produce three triggers.
   This must be a real event hook, not a poll of the `counters` integer.
2. **Sources of the event** — the trigger fires for counters put by any player
   (including opponents), from any effect: "put a +1/+1 counter on target
   creature," +1/+1 counters placed as it enters the battlefield (including
   undying, evolve, devour, riot, "enters with X +1/+1 counters"), proliferate,
   moving a +1/+1 counter onto it, bolster, support, and counter-doubling
   replacement effects. It also fires if the counters are put on it as part of
   paying a cost or as a cost.
3. **Only +1/+1 counters** — -1/-1 counters, loyalty, charge, or named counters
   do not trigger it. If an effect puts both +1/+1 and another counter at once,
   the +1/+1 portion still triggers.
4. **"This creature" and object identity** — the trigger refers to the specific
   permanent. If the Baloth leaves the battlefield after the counters are put but
   before the trigger resolves, the trigger still resolves (it is already on the
   stack) and the controller may still create the token. If the Baloth left and
   a new Baloth with the same name entered, the new object did not receive the
   counters and does not trigger.
5. **Optional ("you may")** — on resolution the controller chooses to create the
   token or not. **H** needs a yes/no prompt; **B** needs a deterministic policy.
   Multiple simultaneous instances of the trigger (e.g., from two Baloths, or
   from a copied trigger) are put on the stack and resolved one at a time, each
   with its own choice.
6. **Token characteristics** — exactly a 4/4 green Beast creature token. It is
   green, has creature type Beast, enters the battlefield under the controller's
   control, has summoning sickness, and triggers its own enters-the-battlefield
   abilities. It is not a copy of anything.
7. **Trigger does not require survival** — no "if this creature is on the
   battlefield" intervening-if. It fires even if the Baloth is destroyed by a
   state-based action caused by the same counters (e.g., a 0/0 that gets counters
   and survives, or one that dies to a separate effect).
8. **Replacement effects** — if an effect prevents counters ("can't have counters
   put on it"), no counters are put, so no trigger. If an effect doubles counters,
   the counters are still put in one event, so one trigger, and the token is still
   a single 4/4 (not scaled by the number of counters).
9. **Controller of the trigger** — the controller of the Baloth when the counters
   are put controls the trigger, even if the counters came from an opponent. If
   the Baloth changes controllers after the trigger is on the stack, the player
   who controlled it when it triggered controls the trigger and gets the token.

### Edge cases

- Baloth enters the battlefield with +1/+1 counters (e.g., via a "enters with two
  +1/+1 counters" effect): it triggers. Verify the engine treats entering-with-
  counters as a counter-placement event, not a silent initial-state assignment.
- Proliferate that adds one +1/+1 counter: one trigger.
- An effect that puts a +1/+1 counter on each creature you control: one event per
  creature; the Baloth gets one trigger, other Baloths get their own.
- An effect that moves two +1/+1 counters from another creature onto the Baloth
  in one action: one event (two counters moved at once) → one trigger.
- Doubling Season / Vorinclex-style replacement: counters are doubled in the
  same event → one trigger.
- If the Baloth is a token copy, it has the ability and triggers.
- If the Baloth is face down (morph/manifest) it has no abilities, so no trigger;
  if it is turned face up later, only future counter events trigger.
- If the Baloth is phased out when counters would be put on it, it is not on the
  battlefield; no counters, no trigger. If it phases back in, no retroactive
  trigger.
- If a counter is put on it during the resolution of a spell that also removes
  the Baloth, order matters within the same resolution; the trigger waits until
  the current spell finishes resolving.
- If the ability is countered (e.g., Stifle), no token even if the counters were
  put.
- **H**/**B** parity: the bot must choose to create the token on a policy (e.g.,
  always when it can, or only when it has no better use) but the choice must go
  through the same optional-trigger resolver.

### Shared primitives needed

- **[new]** counter-placement event hook with event batching ("one or more
  counters at once") and counter-type filtering.
- **[partial]** numeric `counters` field; needs to distinguish +1/+1 from -1/-1
  and named counters and to emit events on change.
- **[new]** optional triggered ability with a per-trigger yes/no choice.
- **[partial]** token creation exists only in ad-hoc card modules; needs a
  generic create-token primitive (4/4 green Beast).
- **[new]** object-identity trigger capture and last-known-information handling.
- **[new]** replacement-effect interaction for counter doubling/prevention.

---

## 604. Strength of Will

- **scryfall_id:** `68f985c7-7765-46c3-ad31-edae3abb9fbf`
- **Mana cost / CMC:** `{1}{G}` / 2
- **Type line:** Instant
- **Oracle text:**

> Until end of turn, target creature you control gains indestructible and "Whenever this creature is dealt damage, put that many +1/+1 counters on it."

### Abilities, triggers, statics and choices

1. **Cast and targeting** — instant; one target creature you control. The control
   requirement is checked at cast and rechecked at resolution. If the target
   leaves the battlefield, stops being a creature, or changes controllers before
   resolution, the spell has no legal target and **does not resolve at all**: no
   indestructible, no granted ability.
2. **Two continuous grants, one duration** — on resolution the target gains
   (a) the keyword **indestructible** and (b) a **granted triggered ability**,
   both until end of turn. They are separate effects; removing one does not
   remove the other unless an effect removes all abilities.
3. **Indestructible semantics** — indestructible means "can't be destroyed"
   (CR 702.12). It prevents destruction by lethal damage and by "destroy"
   effects. It does **not** prevent: sacrifice, exile, being put into a graveyard
   by a state-based action for toughness 0 or less, being returned to hand, or
   -X/-X. Marked damage still accumulates and still triggers the granted damage
   ability. Multiple instances of indestructible are redundant.
4. **Granted triggered ability** — 'Whenever this creature is dealt damage, put
   that many +1/+1 counters on it.' It is a real triggered ability that uses the
   stack. It triggers when the creature is **dealt damage**, i.e. when damage is
   actually dealt (not prevented, not 0). "That many" is the amount of damage in
   that event. Sources include combat damage, fight, burn spells, pingers, and
   the creature damaging itself.
5. **Damage-event batching** — the exact trigger count for simultaneous damage
   from multiple sources must be verified against CR 120/510 and the card's
   rulings before implementation. The conventional reading is that all
   simultaneous damage to the creature is **one damage event**, so the ability
   triggers **once** and "that many" is the total damage in that event. If the
   rules instead treat each source as a separate event for "is dealt damage"
   abilities, each source produces a separate trigger and its own counter count.
   This distinction changes the result for multi-blocker combat, so it must be
   settled explicitly and covered by tests, not assumed.
6. **Counter identity** — the counters are +1/+1 counters, not the generic
   `counters` integer conflating counter kinds. They are permanent and persist
   after the turn ends, unlike the grant.
7. **Damage vs. life loss** — only damage triggers; "loses life" does not. A
   creature dealt damage by a source with infect/wither gets -1/-1 counters
   instead of damage? With infect, the damage to a creature is dealt as -1/-1
   counters, so it is not "damage dealt"? The interaction must be checked: if the
   damage is replaced by -1/-1 counters (infect/wither on a creature), the
   creature was not dealt damage and the trigger does not fire. Verify.
8. **Prevention** — if the damage is prevented (protection, fog, damage
   prevention shield, indestructible does *not* prevent damage), the creature
   was not dealt damage, so no trigger and no counters. If damage is partially
   prevented, only the unprevented amount is "dealt."
9. **Deathtouch** — if the source has deathtouch, 1 damage is lethal damage, but
   indestructible (granted here) prevents destruction; the creature still takes
   the damage, triggers, and gets counters. If indestructible is removed before
   the damage, deathtouch damage can destroy it.
10. **Object identity / expiry** — the grant is tied to the **object**, not the
    card. If the creature leaves and a new object with the same card returns the
    same turn, the new object has neither the keyword nor the granted ability.
    Cleanup removes both at end of turn.
11. **Multiple copies** — if two copies of Strength of Will target the same
    creature, it gets two separate instances of the granted triggered ability, so
    each damage event puts counters twice. Indestructible remains redundant.
12. **Losing abilities** — if the creature later "loses all abilities" (e.g.,
    Turn to Frog, Ovinize, a "loses all abilities" effect), both the granted
    keyword and the granted triggered ability are removed. Counters already put
    on remain.
13. **The granted ability works even if the creature is no longer a creature** —
    the grant is to the permanent; if it stops being a creature, it still has the
    ability until end of turn (abilities are not tied to creature type unless the
    text says so). Damage to a noncreature permanent can still trigger it if the
    permanent can be dealt damage.

### Edge cases

- Target is a token: legal; it gets both grants.
- Target is a Vehicle/land animated into a creature: if it stops being a
  creature before resolution, the spell fizzles.
- Target changes controllers in response (e.g., via an Act of Treason-like
  effect): no longer "a creature you control," so the spell fizzles.
- Target gains protection from the damage source: damage prevented, no trigger.
- Target is dealt damage equal to or greater than its toughness: with
  indestructible it survives, gets that many counters, and the damage remains
  marked (relevant to later deathtouch/lethal checks; marked damage does not
  reduce toughness).
- Target is dealt 0 damage (e.g., a 0-power source): no damage, no trigger.
- Target is dealt damage by multiple sources simultaneously: resolve the batching
  question above; the audit requires a test for a two-blocker combat.
- Target is dealt damage and then the granted ability is Stifled: no counters.
- Target is dealt damage during the cleanup step after the "until end of turn"
  expiry: no grant, no trigger.
- If the creature has no +1/+1 counter capacity (e.g., "can't have counters put
  on it"), the damage trigger still resolves but the counters are not put.
- **H**/**B** parity: both seats must use the same damage-event hook and the same
  counter-placement resolver; a bot must not approximate "when damaged, +1/+1"
  with a manual state edit.

### Shared primitives needed

- **[new]** continuous effect granting a keyword **and** a triggered ability to a
  target until end of turn, including layered removal of abilities.
- **[partial]** `cardHasKeyword` recognizes indestructible textually but there is
  no rules-level indestructible (damage/destroy interaction).
- **[new]** damage-event trigger hook with amount and source bookkeeping.
- **[new]** damage prevention / prevention-shield handling.
- **[partial]** +1/+1 counter increment via a single integer field; needs
  counter-kind and event semantics.
- **[new]** object-identity and end-of-turn cleanup tracking for temporary
  grants.
- **[new]** multi-source simultaneous damage batching policy (must be verified).

---

## 605. Patron of the Nezumi

- **scryfall_id:** `61740668-9f85-43ed-aaa0-33ce7101da6e`
- **Mana cost / CMC:** `{5}{B}{B}` / 7
- **Type line:** Legendary Creature — Spirit
- **Power/toughness:** 6/6
- **Oracle text:**

> Rat offering (You may cast this spell any time you could cast an instant by sacrificing a Rat and paying the difference in mana costs between this and the sacrificed Rat. Mana cost includes color.)
> Whenever a permanent is put into an opponent's graveyard, that player loses 1 life.

### Abilities, triggers, statics and choices

1. **Rat offering is a static ability that functions while the card is in the
   caster's hand (CR 702.48)** — it grants an alternative way to cast the spell:
   the caster may choose a **Rat permanent they control**, sacrifice it, and pay
   the **difference in mana costs** between Patron and the chosen permanent. It
   also changes the timing: the spell may be cast **any time they could cast an
   instant**, not only at sorcery speed. The offering is optional; the card can
   still be cast normally for `{5}{B}{B}` without sacrificing anything.
2. **Choice and legality** — exactly one chosen permanent, it must be a permanent
   with the creature type **Rat** (or a permanent that is a Rat; verify whether a
   noncreature permanent can have the Rat subtype in this card pool — normally
   Rat is a creature subtype), it must be controlled by the caster, and it must
   be sacrifceable (not "can't be sacrificed"). The chosen permanent is not a
   target. If there is no legal Rat, the offering option is simply unavailable.
3. **Sacrifice is part of the cost** — the Rat is sacrificed as the spell is
   cast, before the spell goes on the stack. It cannot be responded to; a
   counterspell does not refund the Rat. "When you sacrifice" / dies triggers
   from the Rat go on the stack above Patron after it is cast.
4. **Cost difference computation (CR 702.48c)** — compute the difference
   symbol-by-symbol between Patron's `{5}{B}{B}` and the sacrificed permanent's
   mana cost, **including color**. Example from the card's own reminder text: a
   Rat costing `{2}{B}` leaves `{3}{B}` to pay. The computation must handle:
   - generic reduction (each generic symbol in the Rat reduces one generic in
     Patron);
   - matching colored symbols (a `{B}` in the Rat reduces one of Patron's `{B}`);
   - excess colored symbols in the Rat that Patron does not have (can they reduce
     generic? the exact CR 702.48 subrule must be checked rather than assumed);
   - `{X}`, hybrid `{G/U}`, Phyrexian `{B/P}`, colorless `{C}`, and split-card
     mana costs in either card;
   - a negative difference (Rat costs more than Patron): the exact rule for
     invalid/zero difference must be verified.
   The difference is a **cost modifier**, not a change to the printed mana cost,
   so other cost increases (e.g., Thalia) and additional costs apply after/
   alongside it in the correct order.
5. **Timing grant** — "any time you could cast an instant" means the offering
   permission overrides the sorcery timing of the spell (Patron is a creature
   spell, so this lets the caster cast it with flash-like timing). It does not
   override other restrictions such as "cast only during your turn," "cast only
   from your hand," or "you can't cast spells this turn"; those still apply.
   Once on the stack it is a normal creature spell and can be countered.
6. **The permanent enters the battlefield** — Patron enters as a legendary
   creature. The legendary rule applies (if another Patron is controlled, one
   must be put into the graveyard as a state-based action). It enters with no
   counters; summoning sickness applies unless it has haste.
7. **Second ability — "Whenever a permanent is put into an opponent's
   graveyard, that player loses 1 life."**
   - **Trigger condition** is a zone change, not "dies": any **permanent** put
     into a graveyard **of an opponent** of the ability's controller. It fires
     for creatures, artifacts, enchantments, lands, planeswalkers, battles, and
     tokens (tokens are permanents that are put into the graveyard before ceasing
     to exist; verify the exact token/cease-to-exist ordering against CR 111.7
     and rulings).
   - It fires for a permanent put into an opponent's graveyard **from any zone**:
     battlefield (dies/destroy/sacrifice), library (mill), hand (discard), stack
     (a countered permanent spell that goes to the graveyard), and even exile if
     an effect moves it there. It does **not** fire when a non-permanent card
     (instant/sorcery) is put into a graveyard, because it is not a permanent.
   - It does **not** fire if a replacement effect sends the object elsewhere
     (exile, command zone, hand, library), because the object never reaches the
     graveyard.
   - **"That player"** is the player whose graveyard received the permanent, i.e.
     the opponent, not Patron's controller. That opponent loses 1 life. This is
     life **loss**, not damage: it cannot be prevented by damage prevention, it
     is affected by "can't lose life" effects, and it triggers "whenever you lose
     life."
   - **Multiplicity** — one trigger per permanent. If several permanents are put
     into opponents' graveyards simultaneously (e.g., a sweeper, a mass mill),
     each permanent produces a separate trigger, and the opponent loses 1 life
     per permanent. The triggers are controlled by Patron's controller and are put
     on the stack in the controller's chosen order (APNAP).
   - **Controller/opponent relation** — "opponent" is relative to the controller
     of Patron at the time the permanent is put into the graveyard. In multiplayer
     this is any player who is an opponent of that controller. If Patron changes
     controllers, the relation updates.
   - **Source survival** — the ability triggers only while Patron is on the
     battlefield. If Patron has left before the zone change, no trigger. Once
     triggered, the ability resolves independently of Patron's later fate.
   - **Commander interaction** — if a commander would be put into a graveyard,
     its owner may redirect it to the command zone; if they do, it never reaches
     the graveyard and this ability does not trigger. If they allow it into the
     graveyard, the ability triggers and then the commander is moved by the
     state-based action.
   - **Legendary/other** — if Patron itself is put into a graveyard, its own
     ability does not trigger for its own move unless the controller is an
     opponent of the ability's controller (impossible for the same player), so
     normally no self-trigger.

### Edge cases

- Offering with a Rat that has a higher mana cost than Patron: verify the
  resulting cost (likely `{0}` plus any additional costs, but confirm).
- Offering with a Rat that has `{X}` in its cost: `{X}` is 0 in a mana cost
  unless the spell was cast with a chosen X; verify the rule for offering.
- Offering and cost increases (Thalia, God-Pharaoh's Statue): apply the correct
  order and determine whether the increase is applied to the reduced cost.
- Offering and "you can't cast spells this turn" / "cast only sorcery timing"
  restrictions.
- Offering a Rat that is also being sacrificed for another cost (impossible:
  only one sacrifice).
- Casting Patron normally while controlling a Rat: offering is optional.
- A Rat token can be offered (it is a permanent of the type).
- An opponent's permanent being put into *your* graveyard does not trigger it
  (only opponents' graveyards).
- Multiple opponents' graveyards each getting permanents: each opponent loses
  life for their own graveyard's permanents.
- Mass mill of a player's library: each permanent card milled triggers; each
  instant/sorcery milled does not.
- Discard of a permanent card: triggers.
- A permanent card put into a graveyard from the stack by a counterspell:
  triggers (it is a permanent card).
- A token dying: verify whether the token is considered put into the graveyard
  for this trigger; if it is, it triggers before ceasing to exist.
- If the opponent has a "can't lose life" effect, the triggers still happen but
  no life is lost.
- If Patron is a copy/token, the ability works normally.

### Shared primitives needed

- **[new]** offering alternative cost (choose-and-sacrifice a typed permanent,
  pay a cost difference, cast with instant timing).
- **[new]** cost-difference engine with color, generic, hybrid, Phyrexian, `{X}`,
  and `{C}` handling.
- **[new]** cast-timing override ("as though it had flash") separate from the
  spell's printed type.
- **[new]** sacrifice-as-cost and its trigger ordering.
- **[new]** generic graveyard zone-change event carrying source zone, card/permanent
  status, graveyard owner, and replacement-destination handling.
- **[new]** "permanent" vs "card" classification of the moved object.
- **[new]** life-loss primitive (distinct from damage) with "can't lose life."
- **[new]** multi-trigger generation from simultaneous graveyard moves and APNAP
  ordering.
- **[partial]** `parseManaCostDetailed`/`canPayMana`; needs the offering cost
  difference layered on top.

---

## 606. Black Sun's Zenith

- **scryfall_id:** `eda98f51-a918-4ef7-a123-7d4200c79620`
- **Mana cost / CMC:** `{X}{B}{B}` / 2
- **Type line:** Sorcery
- **Oracle text:**

> Put X -1/-1 counters on each creature. Shuffle Black Sun's Zenith into its owner's library.

### Abilities, triggers, statics and choices

1. **X spell** — the caster chooses X as part of casting and pays `{X}{B}{B}`.
   X can be 0 (paying only `{B}{B}`). X is fixed at cast; cost modifiers can
   change the total mana but not the chosen X. The spell is a sorcery with
   sorcery timing.
2. **Put X -1/-1 counters on each creature** — at resolution, for **each**
   creature on the battlefield (all controllers, including the caster's), put X
   -1/-1 counters on it. This is a **mass, untargeted** effect: hexproof, shroud,
   protection, and ward are irrelevant. Protection from black does not prevent
   counters (protection prevents damage, targeting, and attachment, not counter
   placement). The counters are placed simultaneously as one instruction, but
   each creature receives its own counter-placement event.
3. **X = 0** — no counters are put on any creature; no counter-placement event
   occurs (so "whenever a counter is put on" does not trigger). The spell still
   resolves and still shuffles itself into its owner's library.
4. **Counter math and state-based actions** — -1/-1 counters reduce toughness and
   power. After placement, state-based actions are checked: any creature with
   toughness 0 or less is put into its owner's graveyard (this is **not**
   destruction, so indestructible does **not** save it). If a creature has both
   +1/+1 and -1/-1 counters, equal numbers annihilate (CR 704.5r); the engine
   must pair and remove them before the toughness check.
5. **Indestructible** — an indestructible creature with enough -1/-1 counters to
   reach toughness 0 still dies (state-based action). An indestructible creature
   with toughness above 0 survives, damaged but alive.
6. **Triggers caused by the counters** — for each creature, "whenever one or more
   -1/-1 counters are put on this creature" triggers once. Creatures with
   "whenever a counter is put on" (e.g., +1/+1 counter watchers) do not trigger
   from -1/-1 counters unless the wording includes all counters. Undying and
   persist creatures that die trigger their return abilities after the spell
   finishes resolving.
7. **Persist edge** — a persist creature that dies while it has a -1/-1 counter
   does not return (persist checks for an existing -1/-1 counter). Undying
   returns if it had no +1/+1 counter.
8. **Shuffle Black Sun's Zenith into its owner's library** — as part of
   resolution, the spell card itself moves from the stack to its **owner's**
   library and that library is shuffled. This is a **self-replacement of the
   graveyard destination**, not an additional effect that can be responded to.
   The shuffle happens after the counters. If the library is empty, the card is
   still put there and the shuffle is a no-op.
9. **Owner vs. caster** — if the spell was cast without owning it (e.g., cast
   from exile with a permission), it still goes to the **owner's** library, not
   the caster's.
10. **Countered spell** — if Black Sun's Zenith is countered, it does not
    resolve: no counters are placed and the card goes to the graveyard, **not**
    shuffled. If it is exiled from the stack in response, it is exiled, not
    shuffled.
11. **Copy** — if the spell is copied, the copy resolves (places counters) but
    the copy is not a card; the "shuffle Black Sun's Zenith into its owner's
    library" instruction has no card to move, and the copy ceases to exist.
    Verify the exact ruling for copies of self-shuffling spells.
12. **Replacement effects** — "if a counter would be put on, put twice that many"
    doubles the counters in the same event; "can't have counters put on" skips
    that creature. If a creature would be put into a graveyard, replacement
    effects (exile instead, return to hand instead) apply after the toughness
    check.

### Edge cases

- X = 0: no counters, but the spell still shuffles itself in. This is a real
  non-empty resolution.
- Creatures with protection from black are still affected (no targeting, no
  damage).
- Creatures that enter the battlefield after resolution are not affected.
- A creature with toughness exactly equal to X dies; with toughness greater than
  X it survives with reduced toughness.
- A 0/0 token that enters with counters: counters may keep it alive; if X
  exceeds its counters and toughness, it dies.
- A creature with +1/+1 counters and -1/-1 counters: pair removal can save it.
- A creature with "can't have counters put on it" takes no counters but is still
  not affected in any other way.
- A creature with "if this would die, return it to the battlefield" returns
  after dying, possibly with counters; verify the ordering with the SBA loop.
- Two copies of Black Sun's Zenith cast in the same turn each shuffle themselves
  in separately.
- If the spell is cast from the graveyard (e.g., via a "cast from graveyard"
  effect), it still shuffles into the owner's library, not the graveyard.
- If the spell's owner has left the game, the card is removed from the game
  rather than shuffled (multiplayer edge).
- Legendary creatures dying to 0 toughness trigger their own death triggers and
  the legend rule is irrelevant.
- **H**/**B** parity: the bot must handle mass -1/-1 and SBA death; it must not
  approximate with a single "destroy all" or a flat damage effect.

### Shared primitives needed

- **[new]** X-spell cost and X propagation to the effect.
- **[new]** mass, untargeted counter placement with per-creature events.
- **[new]** -1/-1 counter kind and toughness/power math in layer 7.
- **[partial]** single `counters` field; needs signed counter kinds and
  +1/+1 vs -1/-1 annihilation.
- **[new]** state-based-action loop (zero-or-less toughness death, counter
  annihilation, token cease-to-exist).
- **[new]** indestructible interaction with SBA (indestructible does not prevent
  toughness-0 death).
- **[new]** self-shuffle-into-owner's-library as a resolution replacement, with
  copy/counter/exile distinctions.
- **[new]** counter-placement trigger emission for other permanents.
- **[partial]** `parseManaCostDetailed`/`canPayMana` with `{X}`.

---

## 607. Loafing Giant

- **scryfall_id:** `fab5f738-04d0-44c9-88ec-28469b668040`
- **Mana cost / CMC:** `{4}{R}` / 5
- **Type line:** Creature — Giant
- **Power/toughness:** 4/6
- **Oracle text:**

> Whenever this creature attacks or blocks, mill a card. If a land card was milled this way, prevent all combat damage this creature would deal this turn.

### Abilities, triggers, statics and choices

1. **Attack-or-block trigger** — one triggered ability that fires when this
   creature is declared as an **attacker** or as a **blocker**. It fires once for
   each separate declaration: attacking triggers once; blocking triggers once.
   In a single combat it is only one or the other, but with additional combat
   phases in the same turn it can trigger multiple times (attacking in each
   combat, or blocking in a later combat). The trigger uses the stack and
   resolves after the declaration.
2. **"Mill a card"** — the controller of the ability puts the top card of
   **their** library into their graveyard. The milling player is the controller
   of the trigger (normally the controller of the Giant when it triggered). This
   is a mill, not a draw: draw replacement/prevention do not apply; "whenever you
   mill" effects do; if the library is empty, nothing is milled (no loss).
3. **"If a land card was milled this way"** — inspect the single milled card.
   - If the library was empty, no card was milled, so the condition is false and
     no prevention is applied.
   - If the milled card is a **land card** (front-face type for MDFC/transform
     cards in the library; verify split/DFC handling), the condition is true.
   - If the milled card is not a land, the condition is false.
   - If the mill is replaced by another zone (e.g., "if a card would be put into
     a graveyard, exile it instead"), whether the card was "milled this way" must
     be verified; the safe reading is that the mill event still occurred but the
     card is not in the graveyard, and the land check should use the card that
     was attempted to be milled.
4. **Prevention effect** — if the condition is true, create a continuous
   prevention effect: "prevent all combat damage this creature would deal this
   turn." It applies to every combat this turn, including later combat phases,
   and to damage the creature would deal as either attacker or blocker. It does
   **not** prevent noncombat damage (fight, ping, burn). It does not prevent
   damage dealt to the creature.
5. **Effect is created at trigger resolution, not at declaration** — if the
   trigger resolves before combat damage (normal case), damage is prevented. If
   an effect causes the trigger to resolve after damage (unusual; e.g., the
   trigger is copied or delayed), the prevention only affects damage dealt after
   it is created.
6. **Object identity** — the prevention is tied to the **object** "this
   creature." If the Giant leaves and a new object with the same card returns
   later in the turn, the new object is not protected by the old effect.
7. **Multiple triggers accumulate** — if the Giant attacks and mills a land, the
   prevention is created. If it later blocks (extra combat) and mills a nonland,
   the earlier prevention remains (it is not removed). If it mills a land again,
   a second redundant prevention is created.
8. **Combat damage semantics** — if all combat damage the Giant would deal is
   prevented, it deals **0** combat damage. Therefore "whenever this creature
   deals combat damage" does not trigger, lifelink does not gain life,
   deathtouch does not apply, trample assigns but the damage is prevented, and
   damage-triggered abilities of the recipient do not fire. If only some
   attacker damage would be prevented? The text says "all," so all of it.
9. **Milling order vs. damage** — the attack trigger resolves after attackers are
   declared and before blockers/damage, so the prevention is set up in time for
   combat damage. The block trigger resolves after blockers are declared, also
   before damage. Both are early enough.
10. **Controller change** — if the Giant changes controllers after the trigger is
    on the stack, the player who controlled the Giant when it triggered controls
    the trigger and mills. The prevention applies to the creature regardless of
    its current controller. Verify the "mill" player for a control change in
    response.
11. **Token/commander** — token copies work normally; a commander Giant that
    dies goes to the command zone by owner choice, but the prevention is moot if
    it left.

### Edge cases

- Library empty: mill nothing, no land, no prevention (the Giant deals normal
  combat damage).
- Top card is a land: prevention applies; the Giant deals no combat damage this
  turn even in a later combat phase.
- Top card is a nonland: no prevention.
- Top card is a land creature (e.g., Dryad Arbor): it is a land card, so the
  condition is true and prevention applies.
- Top card is a modal double-faced card with a land back and nonland front: use
  the front face in the library; verify.
- Top card is a split card that is part land: verify split-card land
  classification.
- Mill replacement exiling the card: verify whether the land condition uses the
  milled card's identity.
- The attack trigger is Stifled: no mill, no prevention.
- The Giant attacks and blocks in the same turn via extra combats: possible;
  each declaration triggers separately.
- The Giant gains trample: damage still fully prevented; no trample spill.
- The Giant gains deathtouch/lifelink: no damage dealt, so no deathtouch/lifelink
  effect.
- The Giant is dealt lethal damage before the trigger resolves: the trigger still
  resolves and mills; the prevention is created on a dead object (no effect).
- If the prevention is created and then the Giant gains an ability that deals
  noncombat damage (e.g., a ping ability), that noncombat damage is not
  prevented.
- **H**/**B** parity: the bot must mill through the same library primitive and
  correctly suppress its own combat damage when the milled card is a land; it
  must not treat the whole attack as a no-op.

### Shared primitives needed

- **[new]** attack/block declaration trigger events (there is currently only
  bot attack/defend heuristics, not rules events).
- **[new]** mill keyword action (top of own library to graveyard) with
  empty-library handling and replacement hooks.
- **[new]** library top-card land classification including DFC/split handling.
- **[new]** continuous damage-prevention effect with "this turn" duration and
  object identity.
- **[new]** combat damage step that consults prevention effects and suppresses
  combat-damage triggers/lifelink/deathtouch when fully prevented.
- **[partial]** `cardHasKeyword`/`parseCardEffects`; no prevention model.

---

## 608. Inundate

- **scryfall_id:** `d5047c92-2885-4a7b-b51f-f3e093dca5ad`
- **Mana cost / CMC:** `{3}{U}{U}{U}` / 6
- **Type line:** Sorcery
- **Oracle text:**

> Return all nonblue creatures to their owners' hands.

### Abilities, triggers, statics and choices

1. **Mass, untargeted bounce** — at resolution, return **all** creatures whose
   color is **not blue** to their **owners'** hands. There is no targeting:
   hexproof, shroud, ward, and protection from blue do **not** stop it (the
   spell neither targets nor deals damage). All players' creatures are affected,
   including the caster's.
2. **Color check uses current color (layer 5)** — a creature is blue if its color
   set includes blue at resolution, including color-changing effects (e.g., a
   creature that "becomes red" is nonblue and is bounced; a red creature with a
   blue color-changing effect is blue and is not bounced). Multicolor creatures
   that include blue are blue and are not bounced; colorless creatures are
   nonblue and are bounced. Color identity is **not** used; only the current
   colors.
3. **Owner vs. controller** — each returned creature goes to its **owner's**
   hand, not its controller's. If the caster controls an opponent's creature, it
   returns to the opponent's hand. If an opponent controls the caster's creature,
   it returns to the caster's hand.
4. **Zone change is a "leaves the battlefield" event** — each returned creature
   leaves the battlefield; leaves-the-battlefield triggers fire. It is not a
   death (not put into a graveyard), so dies triggers do not fire.
5. **Auras and attachments** — auras attached to a returned creature are put into
   their owners' graveyards as a state-based action (they are not returned).
   Equipment stays on the battlefield (it becomes unattached). Fortifications and
   other attachments follow their own rules.
6. **Tokens** — a token creature returned to a hand **ceases to exist** (CR
   111.7); it does not go to a hand and does not stay there. It still leaves the
   battlefield (triggers fire). The engine must not create a hand card for a
   token.
7. **Commanders** — a commander creature returned to hand goes to its owner's
   hand normally (the command-zone replacement applies to graveyard/exile, not
   hand). Verify no special replacement applies.
8. **Phased-out creatures** — a phased-out creature is treated as not on the
   battlefield, so it is not returned.
9. **Replacement effects** — "if this creature would leave the battlefield, ..."
   replacements can change the destination; "can't be returned to hand" effects
   prevent that creature. If a creature can't be returned, it stays.
10. **Simultaneity** — all nonblue creatures are returned simultaneously. If a
    creature's return would trigger something that depends on another creature
    still being on the battlefield, the whole set leaves together (leaves-the-
    battlefield triggers see the pre-event battlefield for "as it left" checks but
    resolve after).
11. **Timing** — sorcery: main phase, empty stack, caster has priority.

### Edge cases

- A blue creature that is also red (multicolor) is not bounced.
- A colorless artifact creature is bounced (nonblue).
- A creature that "becomes blue" until end of turn in response: not bounced.
- A blue creature that "loses all colors" in response: becomes colorless
  (nonblue) and is bounced.
- A creature with protection from blue is still bounced.
- A creature with hexproof/shroud/ward is still bounced.
- A creature controlled by the caster but owned by an opponent returns to the
  opponent's hand.
- A token creature ceases to exist; it does not go to hand.
- A token copy of a blue creature is blue and is not bounced; if nonblue, it
  ceases to exist.
- A creature with an attached aura: the aura goes to the graveyard; the aura's
  own "leaves the battlefield" trigger fires.
- A creature that is a bestow aura (on the battlefield as an Aura, not a
  creature) is not a creature and is not affected.
- A melded/merged permanent is one creature; return the whole object to its
  owner's hand.
- A creature that is also a land (e.g., Dryad Arbor) is bounced to hand.
- A phased-out creature is untouched.
- If the caster has no creatures, the spell still resolves (no effect on their
  side).
- If all creatures are blue, the spell resolves with no effect.
- **H**/**B** parity: the bot must evaluate the board with the same color layer
  and return owned creatures to the correct hands; it must not assume it can
  keep stolen creatures.

### Shared primitives needed

- **[new]** mass untargeted effect with a color-based filter evaluated in layer 5.
- **[new]** current-color evaluation (separate from color identity and printed
  colors).
- **[new]** return-to-owner's-hand zone change with owner tracking.
- **[partial]** bounce exists in `applyEffectsBatch` but is immediate and
  target-based; needs mass/owner semantics.
- **[new]** token cease-to-exist handling on non-battlefield zone changes.
- **[new]** attachment/aura state-based cleanup.
- **[partial]** leaves-the-battlefield trigger event.

---

## 609. Polymorph

- **scryfall_id:** `83d274f4-452b-4ff2-b026-83667e9ba98f`
- **Mana cost / CMC:** `{3}{U}` / 4
- **Type line:** Sorcery
- **Oracle text:**

> Destroy target creature. It can't be regenerated. Its controller reveals cards from the top of their library until they reveal a creature card. The player puts that card onto the battlefield, then shuffles all other cards revealed this way into their library.

### Abilities, triggers, statics and choices

1. **Cast and targeting** — sorcery; one target creature, any controller. If the
   target is illegal at resolution (left the battlefield, became a noncreature,
   gained protection from blue, etc.), the spell does **not** resolve at all:
   no destroy, no reveal, no shuffle.
2. **Destroy, can't be regenerated** — destroy the target. "It can't be
   regenerated" means regeneration shields cannot be used (they are not
   consumed); the creature is destroyed. Indestructible does **not** prevent
   destruction, but indestructible does not make the target illegal: the destroy
   instruction simply fails, and the rest of the spell **still resolves** (the
   reveal is a separate instruction). Verify this against the card's rulings
   before implementation; the expected behavior is that an indestructible target
   survives and its controller still reveals.
3. **Controller of the target** — "Its controller reveals..." uses the target's
   controller at resolution. If the creature changed controllers in response,
   the **new** controller reveals and gets the creature. If the target is a
   token, its controller still reveals even though the token ceases to exist
   after being destroyed.
4. **Successful destroy vs. replacement** — if the creature is destroyed, its
   controller is determined from the creature's last known information if it
   left the battlefield. If a replacement effect sends it to exile/command zone
   instead of the graveyard, it was still destroyed (or the destroy event was
   replaced); the controller still reveals. If the creature is a commander and
   the owner redirects it to the command zone, that player still reveals.
5. **Reveal until a creature card** — the target's controller reveals cards from
   the top of their library **one at a time** until a **creature card** is
   revealed, or until the library is empty. The process is mandatory (not
   optional). "Creature card" classification must use the card's types in the
   library:
   - a land creature (e.g., Dryad Arbor) **is** a creature card and stops the
     process;
   - a Kindred/Tribal card with a creature subtype but not a creature card does
     **not** stop it;
   - a double-faced/modular card: use the front face (or the face that is current
     in the library) to decide whether it is a creature card; verify MDFC and
     transform handling;
   - a card with "creature" in its name but not its type is not a creature card.
6. **Library-empty case** — if the controller's library contains no creature
   cards, they reveal their entire library, then shuffle all revealed cards back
   into the library. No permanent enters the battlefield.
7. **Put that card onto the battlefield** — "The player puts that card onto the
   battlefield" — the player is the target's controller (the one who revealed).
   The card enters under that player's control. It is **put**, not cast: no mana
   cost, no casting restrictions, no "when you cast" triggers; it **does** trigger
   enters-the-battlefield abilities and "enters with" replacements, applies
   summoning sickness, and can be a creature with any color/type. It is not a
   token.
8. **Shuffle the rest** — after the creature card is put onto the battlefield,
   all other cards revealed this way are shuffled into the player's library.
   The creature card is not shuffled; it left the library. If no creature card
   was found, all revealed cards are shuffled back, including the entire library.
9. **Order and simultaneity** — destroy first, then reveal, then put, then
   shuffle. Dies triggers from the destroy wait until the spell finishes
   resolving; then they go on the stack.
10. **Object identity** — the returned creature is a new object on the
    battlefield; if the revealed card was previously on the battlefield and died,
    the new object does not retain counters, damage, or temporary effects on the
    old object.
11. **Copy** — if Polymorph is copied, the copy targets (if legal) and resolves
    independently; the copy's controller is the copy's controller, and "its
    controller" refers to the copied target's controller.

### Edge cases

- Target is indestructible: expected to survive, but its controller still reveals
  and puts a creature onto the battlefield (confirm the ruling).
- Target is a token: it is destroyed/ceases to exist, but its controller still
  reveals.
- Target is a commander redirected to the command zone: the owner still reveals
  and gets a creature.
- Target changes controllers in response: the new controller reveals.
- Target gains protection from blue in response: the target becomes illegal and
  the spell fizzles entirely (no reveal).
- Target is a noncreature permanent (animated land/Vehicle that stopped being a
  creature): illegal target, fizzle.
- Library has exactly one creature at the top: reveal it, put it onto the
  battlefield, shuffle nothing (no other cards revealed).
- Library has no creature cards: reveal all, shuffle all back, no permanent.
- Library is empty: reveal nothing, shuffle nothing, no permanent.
- The revealed creature is a land creature: treated as a creature card; put onto
  the battlefield.
- The revealed creature is a DFC with a noncreature front: verify classification.
- The revealed creature has an enters-the-battlefield trigger that requires a
  choice: the controller makes it after the spell resolves.
- The controller of the target is an opponent: the opponent gets the creature,
  which may be a downside for the caster.
- The spell is countered: no destroy, no reveal.
- **H**/**B** parity: the bot must perform the reveal-until loop deterministically
  and handle an empty library; it must use the same put-onto-battlefield
  primitive as the human seat, not a separate "create token" shortcut.

### Shared primitives needed

- **[partial]** destroy exists in `applyEffectsBatch`; needs "can't be
  regenerated" and replacement handling.
- **[new]** resolution that continues after a failed destroy (indestructible)
  and uses the target's controller for follow-on instructions.
- **[new]** reveal-until-a-matching-card loop with library visibility.
- **[new]** classify "creature card" in the library (types, DFC/split/MDFC).
- **[new]** put-onto-the-battlefield-not-cast primitive with enters replacement
  and ETB triggers.
- **[new]** shuffle-all-other-revealed-cards-into-library subset shuffle.
- **[new]** fizzle gate on an illegal single target.
- **[partial]** `parseManaCostDetailed`/`canPayMana` for `{3}{U}`.

---

## 610. Sunflare Shaman

- **scryfall_id:** `6db24aa7-4922-4b39-9964-f76df09cba12`
- **Mana cost / CMC:** `{1}{R}` / 2
- **Type line:** Creature — Elemental Shaman
- **Power/toughness:** 2/1
- **Oracle text:**

> {1}{R}, {T}: This creature deals X damage to any target and X damage to itself, where X is the number of Elemental cards in your graveyard.

### Abilities, triggers, statics and choices

1. **Activated ability (not a trigger)** — cost: `{1}{R}` and `{T}` (tap this
   creature). Effect: deals X damage to any target and X damage to itself. It
   uses the stack, is not a mana ability, can be responded to, and can be
   copied. It is activated at instant speed (any time the player has priority).
2. **Tap as a cost** — the Shaman must be untapped and controllable. If it is
   summoning sick and has no haste, it cannot use `{T}` (CR 302.6). If it is
   already tapped, it cannot be activated. Tapping is part of the cost: it
   happens even if the ability is countered. An effect that says "you can't tap
   creatures" or "this creature doesn't untap" affects usability.
3. **Mana cost** — `{1}{R}` paid through the normal mana system. If the Shaman
   is also the source of the red mana (via a mana ability), it can be tapped for
   mana only if that mana ability doesn't itself require tapping (the same tap
   cannot pay both the mana ability and the cost).
4. **"Any target"** — one target of the player's choice: a creature, a player,
   a planeswalker, or a battle. Not "target creature or player": any legal
   target type. The target is chosen when the ability is activated. If the
   target is illegal at resolution (left the battlefield, gained protection from
   red, etc.), the ability **does not resolve at all** (all of it fails, including
   the self-damage). Verify the fizzle rule for a single-target activated ability
   (CR 608.2b).
5. **X is computed at resolution** — "where X is the number of Elemental cards in
   your graveyard" is a characteristic of the resolving ability, evaluated as it
   resolves, **not** locked in at activation. Adding or removing Elemental cards
   in response changes X. "Your graveyard" is the graveyard of the ability's
   controller (the player who activated it), even if the Shaman changes
   controllers in response.
6. **What counts as an "Elemental card"** — a card in the graveyard whose type
   line includes the **Elemental** subtype. This includes:
   - Elemental creature cards;
   - noncreature cards that carry the Elemental subtype (e.g., Kindred/Tribal
     cards with the Elemental subtype, if present in the pool);
   - the Shaman itself if it is in the graveyard at resolution (it is an
     Elemental Shaman).
   It does **not** include tokens (a token that died is not a card in the
   graveyard), copies that are not cards, or cards merely named "Elemental".
   Double-faced cards in the graveyard use the front face unless the card's rules
   say otherwise; verify.
7. **Two damage instances** — "deals X damage to any target and X damage to
   itself": the target takes X and the Shaman takes X, both from the same source,
   as one resolution. They are separate damage events for the purpose of
   damage-triggered abilities (the Shaman being dealt damage can trigger its own
   or others' "when dealt damage" abilities). The engine must not merge them into
   a single event that hides the self-damage.
8. **Self-damage consequences** — the Shaman deals X damage to itself. With
   X greater than or equal to its toughness (1), it dies as a state-based action
   after the ability resolves. It is not "destroyed" by the damage, so
   indestructible would save it (damage is marked but not lethal-destroy). If it
   has deathtouch, even 1 self-damage is lethal (deathtouch damage), but
   indestructible still saves it. If it has lifelink, it gains life for both the
   target damage and the self-damage.
9. **Source left the battlefield** — the ability on the stack is independent of
   its source. If the Shaman is destroyed or sacrificed in response, the ability
   still resolves: X is counted at resolution, it deals X damage to the target,
   and the "to itself" damage has no permanent to affect (the source object is
   gone). Verify the exact behavior for self-damage when the source is no longer
   on the battlefield. Note that if the Shaman's own card is now in the
   graveyard, it counts as an Elemental card and increases X.
10. **Damage interactions** — protection from red prevents the damage (to the
    target or to the Shaman itself). Deathtouch, wither, infect, lifelink, and
    trample follow the source's keywords. If the Shaman has infect, damage to a
    creature is -1/-1 counters and damage to a player is poison; self-damage is
    -1/-1 counters. If the source has wither, creature damage is -1/-1 counters.
    Damage to a planeswalker removes loyalty; damage to a battle removes defense
    counters.
11. **X = 0** — no damage is dealt to either the target or itself; no
    damage-triggered abilities fire; the ability still resolves and the Shaman
    stays tapped.
12. **Copies** — if the ability is copied, the copy has no cost and resolves
    with X computed at the copy's resolution.
13. **Controller change** — if the Shaman changes controllers after activation,
    the ability still resolves for the original activator; "your graveyard" is
    the original activator's graveyard.

### Edge cases

- X = 0: ability resolves, no damage, no triggers; still taps.
- X = 1: deals 1 to the target and 1 to itself; the 2/1 Shaman dies unless
  indestructible or toughness increased.
- Target is the Shaman itself: it takes 2X damage total (two instances from the
  same source); with deathtouch, lethal; with indestructible, survives; with
  lifelink, gains 2X life.
- Target is a player: that player loses X life (damage), which triggers "whenever
  you're dealt damage"/life-loss effects.
- Target is a planeswalker: X loyalty counters removed; if loyalty reaches 0, it
  is put into the graveyard as an SBA.
- Target gains protection from red in response: the ability fizzles and the
  Shaman takes no self-damage.
- Target dies before resolution: the ability fizzles (single target illegal), and
  the self-damage does not happen.
- The Shaman is killed in response (before resolution): the ability still
  resolves; X may include the Shaman's own card if it is in the graveyard; the
  target takes damage; the self-damage has no permanent.
- The Shaman is tapped and then killed in response: same as above; the tap cost
  was already paid.
- Graveyard changes in response: X is evaluated at resolution, so milling more
  Elementals increases X; exiling Elemental cards decreases X.
- Elemental noncreature cards (Kindred) count; tokens do not.
- The Shaman itself in the graveyard counts (it is an Elemental card).
- Deathtouch + self-damage: 1 damage is lethal, so the Shaman dies even with 1
  toughness (unless indestructible).
- Lifelink + damage to a player: the controller gains X life from the target
  damage and X from the self-damage (total 2X), assuming both are dealt.
- Infect/wither change the type of damage and where counters go; verify.
- If the Shaman is a copy/token, it is still an Elemental Shaman and works.
- If the ability is countered (e.g., Stifle), no damage, no self-damage; the
  Shaman remains tapped.
- **H**/**B** parity: the bot must count Elemental cards in the same graveyard
  model, use the same any-target damage resolver, and evaluate the self-damage
  (including the bot choosing whether to activate at all when it would die).

### Shared primitives needed

- **[new]** activated ability with a `{T}` cost and a mana cost, on the stack,
  with a resolution fizzle gate.
- **[new]** X computed at resolution from a graveyard count filtered by a
  subtype, using the ability controller's graveyard.
- **[new]** "any target" damage resolver (creature/player/planeswalker/battle)
  shared by both seats; current `getTargetingSpec` only knows a subset.
- **[new]** self-damage targeting the source object, with source-left-battlefield
  handling.
- **[partial]** deathtouch/lifelink/protection keywords are textual/heuristic;
  needs rules-level keyword effects on damage.
- **[new]** damage-to-planeswalker/battle handling (loyalty/defense counters).
- **[partial]** `parseManaCostDetailed`/`canPayMana` for `{1}{R}`; tap/summoning
  sickness gating partly exists.
- **[new]** subtype filtering of graveyard cards (Elemental) including Kindred
  and DFC handling.

---

## Slice summary

Rows 601–610 all require primitives the current tabletop helper does not have:
a real cost/additional-cost and alternative-cost engine (Diabolic Intent,
Patron of the Nezumi), resolution legality/fizzle gates and layer-based
characteristic filters (Reaver Ambush, Polymorph, Inundate), counter-placement
events and state-based actions (Herd Baloth, Black Sun's Zenith, Strength of
Will), a general zone-change/graveyard event with owner tracking (Patron of the
Nezumi, Polymorph), combat declaration and damage-prevention events (Loafing
Giant), and activated-ability X-from-graveyard damage (Sunflare Shaman). None of
the ten can be marked `verified` until both H and B resolve every listed choice
and edge case through the same shared resolver and the behavior tests pass.
