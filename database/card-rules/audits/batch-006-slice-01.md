# Batch 006 — Slice 01 audit

Source: data rows **501–510** (1-based, header excluded) of
`database/card-rules/coverage.csv`. Card data was read from the local catalog
(`storage/app/database.sqlite`, table `cards`, opened read-only) by `scryfall_id`,
plus Scryfall's face data for the one double-faced card whose back-face power and
toughness are not stored in the local row.

This is an audit only. No application code was changed and no `coverage.csv`
status was edited. `pending` in the ledger only means "no complete verification
recorded"; it does not mean the card is unsupported. An audit is not an
implementation and is not verification.

## Rows covered

| Row | Name | scryfall_id | Printing |
| --- | --- | --- | --- |
| 501 | Shoreline Salvager | 17d87345-9f89-4b65-ae9c-a0f46b1e9f31 | WWK #67 |
| 502 | Mistform Wall | ebaa7a26-8516-4d71-a524-77b2d3f030d5 | ONS #99 |
| 503 | Azusa's Many Journeys // Likeness of the Seeker | e8a51d2a-1582-4bad-995c-e7fe9f810149 | NEO #172 |
| 504 | Sage of the Inward Eye | 297c336b-3f70-4518-b1f1-7b773774895d | KTK #195 |
| 505 | New Magic Game Plus | 1739604c-9fa5-4fea-8add-1516630a46bb | UNK #20250638 |
| 506 | Remembrance | 556d334e-3ac9-45b0-98d2-aff49ada0f75 | USG #34 |
| 507 | Ghostly Touch | 3ebae54a-47e0-4e82-8a29-b5d9354a748b | AVR #58 |
| 508 | Blind Creeper | 86d5440a-7460-4b4f-a167-a6c4fb2d855e | 5DN #42 |
| 509 | Contagious Nim | e83a9dea-2aa1-48cd-afe2-f98057b95f6e | SOM #58 |
| 510 | Broodhunter Wurm | c11c852d-9c7c-4d9b-8e79-70ea5ac865df | BFZ #171 |

Legend: **H** = human seat, **B** = bot seat. A requirement is satisfied for 100%
support only when both seats resolve it through the same shared resolver. The
current app is a tabletop helper, not a full rules engine; anything marked
**[new]** is absent today, **[partial]** means only a card-specific or seat-specific
approximation exists.

## Shared primitive inventory (verified in the tree for this slice)

What exists and can be reused:

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed`, `getManaCostTotal`, `canPayMana`, `spendMana`,
    `formatManaCost` — cost parsing and payment from the six-color pool.
  - `cardHasKeyword` — keyword match against the `keywords` column or an Oracle
    line that *starts* with the keyword. It does **not** match a keyword granted
    mid-sentence ("This creature has defender as long as…").
  - `isInstantSpeed`, `isPermanentCard`, `isEquipment`, `isPlaneswalker`,
    `isTreasure`, `entersTappedInfo`, `hasSummoningSickness`,
    `canCreatureAttack`, `canActivateTapAbility`, `doesAttackTapCard`.
    `canCreatureAttack` denies only a literal Defender keyword.
  - `canPlayCardNow` — sorcery timing and one-land-per-turn via
    `landsPlayedThisTurn >= 1`; there is no "additional land drop" allowance.
  - `getTargetingSpec` — only instant/sorcery, only destroy/exile/bounce/damage,
    only permanents (no player targets, no optional/“up to”, no hexproof/ward).
  - `parsePhaseTriggers` — upkeep/end only, draw/life/proliferate/scry only.
  - `parseCardEffects` — text-pattern extraction of draw/life/scry/surveil/
    land-tutor/create-token/proliferate/destroy/exile/bounce/counter/damage. It is
    not trigger-aware: it will extract "draw a card" from a triggered ability
    (e.g. Shoreline Salvager) and "search your library for a card" from a death
    trigger (Remembrance) as if they were immediate spell effects.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`,
  `mana-activation`, `chosen-mana`, `restricted-mana`, `land-search` (land-only
  search), `battlefield-entries` (The Great Henge only), `recursion-power`
  (Eternal Witness/Goreclaw), `equipment` (attach + granted static keywords,
  hexproof/shroud check for equip, control-vs-owner), `rhonas` (eternalize),
  `xenagos`, `bloom-tender`.
- `resources/js/components/tabletop/ScryModal.tsx` — `TabletopCardItem` is
  `{ uid, card, finish, tapped, counters: number, summoningSick? }`. `counters`
  is treated everywhere as +1/+1 counters (power = base + counters) and also
  reused for planeswalker loyalty. There is no owner/controller field, no
  named-counter map, no type-change record, no attachment record (Auras), no
  layer/timestamp list, no continuous-effect list.
- `resources/js/pages/Tables/Show.tsx` — zones (`library`, `hand`, `battlefield`,
  `graveyard`, `exile`, `commandZone`), `applyEffectsBatch`, `buildTokenCard`
  (Treasure and one Spirit Soldier token only), `StackOverlay`, `ScryModal`
  (reorder only), `LibrarySearchModal`, `equippedMap` (Equipment→creature uid),
  `landsPlayedThisTurn`, player `poison` state. Auras and other attachments are
  not modeled.
- `resources/js/lib/botEngine.ts` — per-opponent `poison` and loss at
  `poison >= 10`, `lifelink` in combat, flying/deathtouch only as
  attack/defense heuristics, fixed/colored mana payment, a narrow combat model,
  and only `damage_you` / `remove_your_permanent` events. No trigger dispatch, no
  infect conversion, no type change, no layer effects.
- Bot and human currently have separate combat and effect paths; that duplication
  is exactly what a 100% card requires to be unified.

Common primitives this slice needs (detailed per card below): event-driven
triggered abilities with controller/last-known-information and optional “may”;
a layered continuous-effect system (P/T, keywords, types, durations, timestamps);
owner/controller separation and control changes; a real type line and subtype
checks; a counter model with +1/+1, -1/-1, lore and player poison; a damage
pipeline with prevention/replacement and infect/lifelink/deathtouch; a combat
engine with defender/flying/reach and “attacks”/“becomes blocked”; Aura
attachment and granted abilities; a Saga/DFC transform subsystem; a generic
library-search predicate; a restart-the-game subsystem; and one shared resolver
used by both seats.

---

## 501. Shoreline Salvager

- **Name / id:** Shoreline Salvager — `17d87345-9f89-4b65-ae9c-a0f46b1e9f31`
  (WWK #67, uncommon)
- **Cost / type:** `{3}{B}`; Creature — Surrakar; 3/3; black; no printed keywords.
- **Oracle text:**
  > Whenever this creature deals combat damage to a player, if you control an
  > Island, you may draw a card.

### What must be implemented

Characteristics and combat:

- Black 3/3 Surrakar. It is an ordinary creature: mana cost, color, type line,
  power/toughness, summoning sickness, can attack and block, deals and receives
  damage, dies from lethal damage or 0 toughness. No evasion, no keywords.
- The card must be castable at sorcery timing for `{3}{B}` and must not be treated
  as having any fake keyword parsed out of its Oracle text.

The triggered ability — event:

- The event is **combat damage dealt by this creature to a player**. It is not
  “deals damage” (noncombat damage such as a fight or a ping does not trigger it),
  not damage to a planeswalker or battle, and not damage dealt by another source.
- One trigger per player that receives combat damage from this creature. For one
  player dealt any positive amount (1, 3, or more), it triggers exactly once, not
  once per point. If an effect lets the creature deal combat damage to more than
  one player in the same combat damage step, each such player triggers the ability
  separately.
- Combat damage must actually be dealt. If the damage is prevented, replaced, or
  redirected so that no combat damage reaches a player, there is no trigger.
- The trigger is a normal triggered ability and uses the stack. It is put on the
  stack after combat damage is dealt, and players receive priority before it
  resolves.

The intervening “if” condition:

- “if you control an Island” is an **intervening-if** clause, not a resolution-only
  check. It is checked when the trigger would go on the stack and again when the
  ability resolves.
- If the controller does not control an Island at the moment combat damage is
  dealt, the ability does not trigger at all. Gaining an Island afterwards does not
  create a trigger.
- If the controller controlled an Island at trigger time but no longer controls one
  at resolution, the ability does not resolve and no card is drawn.
- “Island” means a land with the **Island subtype**, not a card named “Island”.
  Nonbasic lands with the Island subtype (shock lands, duals, triomes, etc.)
  qualify; an Island card that is somehow not a land or has lost the subtype does
  not. The check is on the controller's battlefield at that moment, and the
  controller is the player who controls the triggered ability (the player who
  controlled Shoreline Salvager when it dealt the damage), even if the creature has
  left the battlefield or changed controllers since.
- The ability must re-evaluate the condition at resolution, not cache the answer
  from trigger time.

The optional draw:

- “you may draw a card” is optional and is chosen on resolution by the ability's
  controller. Declining does nothing; accepting draws exactly one card.
- The draw is a real draw: it uses the draw replacement pipeline (e.g. “if you
  would draw a card, instead …”), fires “whenever you draw” triggers, and loses the
  game if the library is empty when the draw is attempted.
- The drawn card is hidden from opponents.

Choices and edge cases:

- H: the trigger should surface a yes/no prompt only when the intervening-if
  condition held at trigger time and still holds at resolution. The draw animation
  and library-emptiness loss must run through the normal draw path.
- B: the bot must decide whether to draw, and must not choose to draw itself to
  death unless no legal alternative; it must never draw another player's card.
- Cases to test: no Island at damage time; Island present then destroyed in
  response; Island gained after damage; damage prevented by protection; combat
  damage to a planeswalker only; noncombat damage; two Shoreline Salvagers dealing
  damage simultaneously; lethal combat damage that kills the Salvager (trigger
  still resolves); control of the creature changing after damage; empty library
  with the draw accepted; multiplayer damage to two players.

### Shared primitives needed

Existing to reuse: mana payment, `isPermanentCard`, creature combat,
hand/library/graveyard zones, draw path in `applyEffectsBatch`.

Missing / [new]:

- A trigger event for **combat damage to a player** with the source, the damaged
  player, and the amount; plus a general “damage dealt” event distinct from
  “combat damage”.
- Intervening-if support (check at trigger and at resolution) and an optional
  “may” resolution choice, shared by both seats.
- Land subtype lookup (`Island` subtype) on the current battlefield for a
  controller.
- Trigger source/controller and last-known-information tracking, so the ability
  still resolves after the creature leaves the battlefield.
- [partial] The current `parseCardEffects` would falsely turn the Oracle's “draw a
  card” into an immediate draw; a trigger-aware parser or per-card module is
  required.
- Bot policy hook for an optional draw (and a shared valuation of drawing when the
  library is nearly empty).

---

## 502. Mistform Wall

- **Name / id:** Mistform Wall — `ebaa7a26-8516-4d71-a524-77b2d3f030d5`
  (ONS #99, common)
- **Cost / type:** `{2}{U}`; Creature — Illusion Wall; 1/4; blue; no printed
  keyword (defender is granted conditionally by its own text).
- **Oracle text:**
  > This creature has defender as long as it's a Wall.
  > {1}: This creature becomes the creature type of your choice until end of turn.

### What must be implemented

Characteristics:

- Blue 1/4 Illusion Wall. Printed creature types are **Illusion** and **Wall**;
  it begins the game as a Wall and therefore has defender from its static ability.
- It has a mana cost of `{2}{U}`, no other keywords, and otherwise behaves as a
  normal creature.

Static ability — conditional defender:

- “This creature has defender as long as it's a Wall” is a **continuous static
  ability** that grants the defender keyword while the permanent's current
  creature types include Wall. It is not a triggered ability and does not use the
  stack.
- It must be evaluated continuously against the permanent's **current** types,
  after all type-changing effects. If the permanent is a Wall by any means
  (printed type, its own activation choosing Wall, or another effect making it a
  Wall), it has defender. If it is not a Wall, it does not have defender.
- Defender means the creature cannot be declared as an attacker. It can still
  block normally. Gaining defender after a creature has already been declared as
  an attacker does not remove it from combat; the restriction applies to
  declaration.
- If an effect says the creature “can attack as though it didn't have defender”,
  that permission overrides the restriction while it applies.
- The keyword must be visible to both the human attack UI and the bot's attack
  legality; today `cardHasKeyword` would not match the mid-sentence “has defender
  as long as …”, so this card currently has no defender at all.

Activated ability — change creature type:

- `{1}` activated ability, no tap and no timing restriction: it can be activated
  any time its controller has priority, including at instant speed, while the
  creature is tapped, and while it is summoning-sick. It uses the stack (it is not
  a mana ability).
- On resolution, the controller chooses **one creature type** from the complete
  list of creature types (e.g. Wall, Illusion, Human, Zombie, …). The permanent
  becomes that creature type **instead of** its current creature types until end of
  turn. It is not “in addition”: choosing Illusion removes Wall (and vice versa),
  so the creature type line is exactly the chosen type for the duration.
- The change affects only creature types. It does not change colors, card types,
  supertypes, power/toughness, or abilities.
- The ability does not target. The choice is made on resolution, so no player can
  respond to the choice itself after it is announced.
- Multiple activations are allowed in the same turn (paying `{1}` each time). Each
  resolution creates a new type-changing continuous effect; within the type-
  changing layer the most recently created applicable effect wins (timestamp), so
  the last activation's choice applies. If another effect also changes creature
  types, the usual layer/timestamp/dependency rules decide. All such effects end
  during the cleanup step.
- When the effect ends at end of turn, the creature reverts to Illusion Wall and
  regains defender.
- The activation itself is legal even if the creature is already the chosen type;
  it simply produces a redundant effect.

Choices and edge cases:

- H: a creature-type picker (searchable list of all creature types) is required;
  the ability must be offered in rules mode with the `{1}` cost, and the current
  combat UI must re-evaluate defender immediately when the type changes.
- B: the bot needs a policy for when to spend `{1}`: normally to become a non-Wall
  so it can attack, or to become a Wall for tribal/defensive reasons; it must also
  account for the mana and for summoning sickness (changing type does not remove
  summoning sickness).
- Cases to test: activate to a non-Wall then attack; activate back to Wall and
  confirm it cannot attack but can block; choose a type with a hyphen/apostrophe
  if the type list contains one; two activations in one turn (last wins); activate
  while tapped or summoning-sick; type change removed at cleanup; another effect
  making it a Wall while its own effect has ended; defender present/absent for the
  bot's attack decision; an effect granting “can attack as though it didn't have
  defender”.

### Shared primitives needed

Existing to reuse: mana payment, `canCreatureAttack` (as the place to enforce
defender), tapped/summoning-sickness state, bot combat.

Missing / [new]:

- A real **type line / subtype model** with type-changing continuous effects, and
  a complete creature-type list for the chooser.
- Layer 4 (type-changing) continuous effects with timestamps and duration until
  end of turn.
- Conditional static-ability evaluation granting a keyword based on current types
  (not a text-only `cardHasKeyword` check).
- Defender enforcement in both the human attack declaration and the bot's combat
  model, including the “can attack as though it didn't have defender” override.
- A resolution-time creature-type choice for both seats.
- [partial] `cardHasKeyword`/`canCreatureAttack` and `canPlayCardNow` exist but do
  not understand granted or conditional keywords, and there is no type-change
  state.

---

## 503. Azusa's Many Journeys // Likeness of the Seeker

- **Name / id:** Azusa's Many Journeys // Likeness of the Seeker —
  `e8a51d2a-1582-4bad-995c-e7fe9f810149` (NEO #172, uncommon)
- **Cost / type:** front `{1}{G}`; Enchantment — Saga. Back face: Enchantment
  Creature — Human Monk; **3/3**; no mana cost on the back face. Green. Keyword
  list includes Transform.
- **Oracle text:**
  > (As this Saga enters and after your draw step, add a lore counter.)
  > I — You may play an additional land this turn.
  > II — You gain 3 life.
  > III — Exile this Saga, then return it to the battlefield transformed under
  > your control.
  > —
  > Whenever this creature becomes blocked, untap up to three lands you control.

The local catalog stores the combined row with `power`/`toughness` null; the back
face is 3/3 per Scryfall face data. The implementation must store both faces and
their characteristics.

### What must be implemented

Front face — Saga characteristics:

- Enchantment — Saga, green, mana value 2. It is not a creature, has no power or
  toughness, cannot attack or block, and can be targeted as an enchantment.
- It is a double-faced card: the front face is the Saga, the back face is the
  creature. Transform is a real state change, not a rename.

Entering the battlefield and lore counters:

- “As this Saga enters … add a lore counter” is a static/replacement-style
  instruction applied as the permanent enters, not a triggered ability and not
  something players can respond to. A Saga that enters by any path (cast,
  reanimation, blink, token copy, put onto the battlefield) gets its first lore
  counter.
- “after your draw step, add a lore counter” is a **triggered ability**. It
  triggers at the beginning of the controller's precombat main phase (the point
  after that player's draw step) on each of that player's turns while the Saga is
  on the battlefield. It does not trigger on opponents' turns.
- A lore counter is added only if the Saga is still on the battlefield when the
  trigger resolves. If it has left, nothing is added.
- Adding lore counters must fire the chapter triggers. The trigger rule is:
  when one or more lore counters are put on the Saga, a chapter N ability triggers
  if the number of lore counters on it was less than N and became at least N.
  This means a jump from one to three counters triggers both chapter II and
  chapter III (and not chapter I again). A normal one-at-a-time progression triggers
  I, then II, then III.
- If multiple chapter abilities trigger at the same time, they are put on the stack
  in an order chosen by the Saga's controller (they resolve last-in-first-out).
  The implementation must not silently apply them in numeric order without stack
  handling.
- A chapter ability already on the stack and a new lore counter arriving must be
  handled correctly: the new counter can trigger a later chapter while the earlier
  chapter is still waiting to resolve.

Chapter I — additional land:

- “You may play an additional land this turn.” On resolution, the Saga's
  controller gets permission to play one additional land during the **current
  turn**, beyond the normal one-land-per-turn limit.
- It is optional in the sense that the player is not forced to play a land; the
  permission simply raises the limit for the rest of the turn. It is not a land
  drop that can be saved for a later turn.
- Multiple chapter I resolutions (possible via counter manipulation, blinking, or
  copies) stack the additional allowance for that turn.
- The permission is separate from land-play timing: a player may still play lands
  only when the rules normally allow it (normally their own main phase with an
  empty stack). The permission does not by itself allow a land on an opponent's
  turn.
- If the effect resolves on a turn in which the controller cannot play lands, the
  permission exists but is unusable, and it expires at end of turn.

Chapter II — life:

- “You gain 3 life.” Mandatory on resolution. It is a life-gain event and must use
  the life-gain replacement pipeline (effects that prevent or replace life gain
  apply); it fires “whenever you gain life” triggers.

Chapter III — transform:

- “Exile this Saga, then return it to the battlefield transformed under your
  control.” Resolution, in order:
  1. Exile the Saga permanent (battlefield → exile). If the Saga is no longer on
     the battlefield at resolution (already destroyed, bounced, exiled, or
     controlled by a player who is no longer in the game), the exile step cannot
     find it and the rest does nothing.
  2. Return **that exiled card** to the battlefield **transformed** (back face up)
     under the controller of the chapter ability. It is a new object: it enters as
     Likeness of the Seeker, an Enchantment Creature — Human Monk, 3/3, green,
     with no lore counters and none of the Saga's abilities. It is not a Saga and
     is not sacrificed by the Saga rule.
  3. Entering the battlefield this way is an enter-the-battlefield event; any ETB
     triggers on the back face would trigger (this card has none), and effects that
     care about a creature or enchantment entering apply.
- The Saga sacrifice rule: a Saga is sacrificed when its lore counters are greater
  than or equal to its final chapter number and it is not the source of a chapter
  ability that has triggered but not yet left the stack. Chapter III's own
  resolution exiles the Saga first, so by the time chapter III leaves the stack the
  permanent is no longer a Saga on the battlefield; the sacrifice must not remove
  the transformed creature. If chapter III is countered or otherwise fails to
  exile the Saga, the Saga is sacrificed normally once the ability leaves the
  stack.
- A token copy of this card: a token that leaves the battlefield ceases to exist
  and cannot be returned by the “return it” instruction; the implementation must
  not re-create a token from a nonexistent card. (If the product chooses to model a
  token copy of a double-faced card, it must define whether the token has a back
  face; by default a token cannot transform.)
- A copy of the card that is not a double-faced card (a Clone copying the front
  face) has only the copied face; “transformed” has no back face to use. This is
  an edge case that must be rejected or explicitly handled.

Back face — Likeness of the Seeker:

- Enchantment Creature — Human Monk, 3/3, green. It is a creature: summoning
  sickness applies from the turn it entered, it can attack and block, and it deals
  and receives damage. It is also an enchantment.
- “Whenever this creature becomes blocked, untap up to three lands you control.”
  - Triggers when a blocker is declared for it during the declare-blockers step.
    It is one trigger per combat, not one per blocker: multiple blockers still
    produce a single “becomes blocked” trigger.
  - It also triggers only if the creature actually becomes blocked. If the
    attacking creature is removed after blockers are declared, the trigger was
    already put on the stack and still resolves. If all blockers leave, the
    creature remains blocked and the trigger is unaffected.
  - “untap up to three lands you control” — the lands are chosen on resolution,
    not targeted (the Oracle text does not say “target”). The controller chooses
    any number from 0 to 3 lands they control and untaps them. Choosing 0 is legal.
  - The lands must be lands controlled by the ability's controller at resolution;
    they do not need to be tapped (untapping an untapped land is legal but does
    nothing). They can include the same land only once.
  - The ability is not optional to put on the stack (it triggers), but “up to
    three” makes the effect optional in practice.
- Note: because the trigger has no target, hexproof/shroud/protection/ward do not
  interact with the land choice.

Choices and edge cases:

- H: the Saga needs a visible lore-counter display and a chapter trigger prompt;
  chapter I needs an “additional land” indicator integrated with
  `landsPlayedThisTurn`; chapter III must animate the transform and update the
  battlefield object; the back-face trigger needs a 0–3 land chooser.
- B: the bot must use the extra land drop when beneficial, gain life, transform,
  and choose lands to untap on becoming blocked (usually the lands that enable
  further plays). It must not treat the Saga as a creature while it is a Saga.
- Cases to test: entering with one counter and triggering chapter I; the
  after-draw trigger; jumping from 1 to 3 counters (both II and III); chapter I
  with 0/1/2 lands already played; chapter III with the Saga destroyed in
  response; transform and summoning sickness; the back face becoming blocked by
  multiple blockers; a token copy trying to transform; a Clone copy of the front
  face; the Saga sacrifice rule not removing the transformed creature; a
  transformed creature that later leaves the battlefield (goes to graveyard as its
  front face? A double-faced card goes to the graveyard with its front face up —
  it must be handled by the DFC zone rules).

### Shared primitives needed

Existing to reuse: mana payment, zone moves, life gain path, `landsPlayedThisTurn`
(as a starting point), creature combat, `TabletopCardItem` (needs extension).

Missing / [new]:

- A **Saga subsystem**: lore counters as a distinct counter type, “as it enters”
  counter placement, the precombat-main “after your draw step” trigger, chapter
  triggers with the “was less than N and became at least N” rule, simultaneous
  chapter ordering, and the last-chapter sacrifice rule.
- A **double-faced-card / transform subsystem**: per-face characteristics (back
  face 3/3), front/back state on the permanent, transform events, “enters
  transformed”, and correct zone behavior (a DFC in the graveyard/exile has a
  front face to refer to).
- A per-turn **additional land drop** allowance, distinct from
  `landsPlayedThisTurn`, consumed only by actually playing a land, expiring at end
  of turn, and enforced by `canPlayCardNow`.
- A battlefield/hand/library representation that can hold both faces of a card
  without losing the front-face identity.
- Token-copy and copy-effect rules for DFCs (token cannot transform; a
  non-DFC copy has no back face).
- A 0–3 non-targeted “untap lands you control” resolver for both seats.
- A trigger-aware effect parser: the current `parseCardEffects` would see “gain 3
  life” and could expose it as an immediate effect, and it ignores chapter
  structure entirely.

---

## 504. Sage of the Inward Eye

- **Name / id:** Sage of the Inward Eye — `297c336b-3f70-4518-b1f1-7b773774895d`
  (KTK #195, rare)
- **Cost / type:** `{2}{U}{R}{W}`; Creature — Djinn Wizard; 3/4; colors U/R/W;
  keyword Flying.
- **Oracle text:**
  > Flying
  > Whenever you cast a noncreature spell, creatures you control gain lifelink
  > until end of turn.

### What must be implemented

Characteristics and combat:

- Blue/red/white 3/4 Djinn Wizard. Flying must be a real evasion keyword in both
  seats: it can be blocked only by creatures with flying or reach, and it can
  block only creatures with flying or reach (unless an effect says otherwise).
  Today flying only influences bot heuristics; the human combat UI and the bot
  must share the same blocking legality.
- Summoning sickness, attacking, blocking, damage, and death are ordinary.
- The mana cost `{2}{U}{R}{W}` must be payable with the shared colored-mana
  resolver.

The cast trigger:

- “Whenever you cast a noncreature spell” triggers for the controller of Sage of
  the Inward Eye only. Opponents' spells do not trigger it.
- “Noncreature spell” means the spell's card types on the face being cast do not
  include creature. Instants, sorceries, artifacts, enchantments, planeswalkers,
  battles, and kindred/tribal noncreature spells qualify. A creature spell (even
  an artifact creature or enchantment creature) does not.
- Casting is the act of putting the spell on the stack. **Copying** a spell does
  not cast it and must not trigger. Casting a spell without paying its mana cost,
  from a graveyard (flashback), from exile, from the command zone, or during
  another spell's resolution (cascade, “you may cast …”) all count as casting.
- The trigger goes on the stack above the spell that was cast and resolves before
  that spell resolves.
- The trigger is controlled by the player who cast the noncreature spell. It
  requires Sage to be on the battlefield at the moment the spell is cast; if Sage
  entered later or is not on the battlefield, no trigger. If Sage leaves the
  battlefield after triggering, the ability still resolves (last-known
  information).
- Sage itself is a creature; casting Sage does not trigger its own ability (it is
  not on the battlefield yet when cast).

The lifelink grant:

- On resolution, **creatures you control** gain lifelink until end of turn. The
  affected set is determined as the effect begins: each creature the controller
  controls at that moment. Creatures that enter later in the turn do not gain
  lifelink from this effect; creatures that were affected and remain on the
  battlefield keep it until end of turn even if they stop being creatures and
  later become creatures again (the effect continues to apply to those objects).
- The grant applies to Sage itself (it is a creature you control at resolution).
- If the controller changes for an affected creature, the lifelink ability travels
  with the creature; the controller of the creature at the time damage is dealt
  gains the life.
- Lifelink semantics: damage dealt by a source with lifelink causes that source's
  controller to gain that much life simultaneously with the damage. Multiple
  instances of lifelink are redundant. It applies to combat and noncombat damage.
  If the damage is prevented, no life is gained. If the source deals damage to
  multiple objects/players at once, the controller gains life for the total
  damage dealt.
- The grant is “until end of turn” and ends during cleanup; it is not a +0/+0
  counter and does not persist.
- The effect is granted by a resolved ability, not a static ability, so it does
  not dynamically update as creatures enter or leave. If a creature leaves and
  returns, it is a new object and no longer has the grant.

Choices and edge cases:

- H: no choice on resolution; the UI must show the granted lifelink on each
  affected creature and apply life gain in combat and noncombat damage.
- B: the bot must use the same lifelink computation in its combat model and must
  trigger the ability on its own noncreature spells; it must not gain life from
  opponents' lifelink creatures.
- Cases to test: casting a creature spell (no trigger); casting an artifact
  creature (no trigger); casting an instant/sorcery/artifact/enchantment (trigger);
  copied spell (no trigger); trigger with Sage destroyed in response; creature
  entering after the grant (no lifelink); creature leaving and returning (no
  lifelink); multiple triggers in one turn (redundant lifelink); lifelink on a
  creature that changes controllers; lifelink damage prevented; flying blocking
  with flying/reach in both seats.

### Shared primitives needed

Existing to reuse: `cardHasKeyword` for Flying, `parseManaCostDetailed`/
`spendMana`, life total, bot lifelink arithmetic, combat engine.

Missing / [new]:

- A **cast-spell event** with caster identity, spell card types, and a “was it
  cast or copied” flag; a trigger dispatcher that puts the ability on the stack
  above the spell.
- A real **flying/reach** blocking rule shared by human and bot (not heuristics).
- A **continuous effect that grants a keyword to a fixed set of creatures until
  end of turn**, with duration cleanup and control-change behavior.
- Lifelink as a real damage-pipeline property in the human seat (the bot only has
  a combat-only approximation) and in noncombat damage.
- Trigger source/controller and last-known-information handling.
- A creature-set snapshot at resolution (“creatures you control” at that moment),
  distinct from a dynamic static ability.
- [partial] Today `parseCardEffects` does not understand this trigger, and the
  human combat path computes lifelink only by `cardHasKeyword`, so a granted
  lifelink would be invisible.

---

## 505. New Magic Game Plus

- **Name / id:** New Magic Game Plus — `1739604c-9fa5-4fea-8add-1516630a46bb`
  (UNK #20250638, rare; set “Unknown Event”)
- **Cost / type:** `{8}`; Sorcery; colorless (empty color identity); no keywords.
- **Oracle text:**
  > Exile New Magic Game Plus, then restart the game, except leave lands and
  > Equipment on the battlefield and leave this card in exile.

### What must be implemented

Card classification and casting:

- Colorless sorcery with mana cost `{8}`. It is cast at sorcery timing (controller's
  main phase, empty stack, own turn) and resolves through the normal stack.
- The set is **UNK / Unknown Event**. These are not tournament-legal cards in
  normal constructed formats. The deck/format layer must classify UNK (and similar
  un-set/playtest sets) as outside the supported card pool, or make “un-rules”
  play an explicit opt-in mode. This is a rules/legality obligation, not merely a
  display concern.
- The card is a sorcery, so it is never a permanent and cannot be a commander.

Resolution, part 1 — exile itself:

- “Exile New Magic Game Plus” moves the resolving spell card from the stack to
  exile. This is not a “target” and cannot be responded to; it happens during
  resolution. The card does not go to the graveyard.
- If the spell is countered, it never resolves and no restart happens.

Resolution, part 2 — restart the game:

- “Restart the game” uses the Comprehensive Rules restart procedure (section
  numbering varies by CR version; 723 in some versions, 728 in the 2026 draft).
  The key points the implementation must honor:
  - The current game ends immediately. It is **not** a win, loss, or draw for any
    player.
  - All players still in the game immediately begin a **new game** under the
    normal starting-the-game rules (rule 103): shuffle each player's library, draw
    a new opening hand of seven cards, set life totals to the starting life total,
    and remove poison counters and other game-state counters/emblems. Turn, phase,
    priority, mana pools, and all effects from the previous game do not carry
    over.
  - The player who controlled the spell/ability that restarted the game is the
    starting player of the new game (the restarted game's first turn). The normal
    first-turn draw skip applies.
  - If a player has fewer than seven cards in their library when the new game
    begins, that player loses the game when state-based actions are checked during
    the first turn's upkeep (even if they would mulligan). The implementation needs
    that loss condition.
  - Cards in all zones are involved in the new game: cards in libraries, hands,
    graveyards, exile, the stack, the command zone, and phased-out permanents are
    shuffled into their **owners'** libraries. Ownership does not change. Cards
    that are not cards (tokens) cease to exist. The new game uses the same decks
    and sideboards.
  - A commander that is not exempt begins the new game according to the normal
    commander rules; an exempt commander (one left on the battlefield by this
    card) does not begin in the command zone but remains that deck's commander.
    This must be decided and tested for Commander.
  - The restart happens during the resolution of this spell, and the spell
    finishes resolving just before the first turn's untap step. No player has
    priority during the restart; triggered abilities that result go on the stack
    the next time a player would receive priority (normally the first turn's
    upkeep).
- The implementation must not model the restart as “shuffle the current
  battlefields and continue”; it must reset the game object fully while preserving
  the exemptions below.

The card's exceptions (“except …”):

- **Leave lands and Equipment on the battlefield.** Every permanent on the
  battlefield with the **land** card type or the **Equipment** subtype is exempt
  from the restart and remains on the battlefield under its current controller. It
  does not go to a library and is not a new object. This applies to all players'
  lands and Equipment, including animated lands, artifact lands, and creature
  Equipment.
  - Nonland, non-Equipment permanents (creatures, artifacts, enchantments,
    planeswalkers, battles) leave the battlefield as part of the restart and are
    shuffled into their owners' libraries.
  - Auras are not lands or Equipment; they leave. An Aura attached to an exempt
    land/Equipment is not itself exempt, so it is removed and shuffled (and the
    attachment ends).
  - Equipment attached to a creature that leaves the battlefield becomes
    unattached; Equipment attached to a creature that is also a land (or otherwise
    exempt) may remain attached if that creature remains.
  - What happens to the tapped/untapped state, counters, and attachment state of
    exempt permanents must be decided explicitly; “leave … on the battlefield”
    suggests they keep their current state, but this needs a ruling/test.
  - Token lands and token Equipment are the hard case: tokens are not cards, so
    under the restart rules they normally cease to exist; the exemption's wording
    refers to permanents “on the battlefield”, which could be read to keep them.
    This must be resolved with an explicit product decision and tests. The audit
    does not settle it.
- **Leave this card in exile.** New Magic Game Plus is exempt from being shuffled
  into its owner's library and remains in exile. Because it exiled itself first,
  the exile step and the exemption compose: the card is in exile and stays there
  for the new game. Other cards in exile are not covered by this clause and are
  shuffled into their owners' libraries.
- Phased-out permanents are involved in the new game. A phased-out land or
  Equipment is not “on the battlefield” for the exemption, so it should be
  shuffled, not left; this edge must be tested.
- Cards that were exiled by other effects are shuffled into libraries unless some
  other effect exempts them.
- The exemptions are effects that exempt cards from the restart; the implementation
  needs a general “exempt from restart” mechanism, not hard-coded zone moves.

Choices and edge cases:

- H: the human must choose nothing for the spell itself (no targets); the new
  game's starting-player choice belongs to the controller (which is the caster /
  the player who controlled the effect). If a mulligan phase is used in the
  product, it must run for the new game.
- B: the bot must execute the restart through the same shared game-reset routine,
  preserve the same exemptions, and choose the first turn (it is the starting
  player). It must not carry over its old life, poison, mana, or cards.
- Cases to test: cast and resolve normally; countered spell (no restart);
  opponents' lands/Equipment remain; nonland permanents leave; an Aura attached to
  a land leaves; Equipment attached to a leaving creature; token lands/Equipment;
  phased-out land; cards in exile other than this card; this card remains exiled;
  a player with fewer than seven library cards loses at the first upkeep; poison
  and life reset; first-turn draw skip; commander behavior; UNK format refusal;
  restart during a game with eliminated players (they do not return).

### Shared primitives needed

Existing to reuse: sorcery casting/timing, mana payment, zones, the `cards` row
and `Card` shape, game/table state object.

Missing / [new]:

- A complete **restart-the-game subsystem**: end the current game without a
  result, create a new game with the same players/decks, shuffle all non-exempt
  cards by owner, draw seven, reset life/poison/mana/turn/priority, choose the
  starting player, and apply the first-turn and library-shortfall rules.
- A general **“exempt from restart”** mechanism with zone-specific handling
  (battlefield permanents, exile, command zone) and defined behavior for tokens,
  phased-out permanents, attachments, counters, and tapped state.
- Card-type/subtype checks for **land** and **Equipment** on current permanents
  (not just the front face text).
- Owner vs controller identity for every card, stable through the restart.
- Format/legality classification for UNK and other non-tournament-legal sets.
- A game-level reset hook that both seats call; the current app has no concept of
  a new game inside a table session.
- [new] A state-based loss check for a library smaller than the opening hand at
  the first upkeep of the new game.

---

## 506. Remembrance

- **Name / id:** Remembrance — `556d334e-3ac9-45b0-98d2-aff49ada0f75`
  (USG #34, rare)
- **Cost / type:** `{3}{W}`; Enchantment; white; no keywords.
- **Oracle text:**
  > Whenever a nontoken creature you control dies, you may search your library
  > for a card with the same name as that creature, reveal it, put it into your
  > hand, then shuffle.

### What must be implemented

Characteristics:

- White enchantment, mana value 4. It is a noncreature permanent: it can be
  targeted as an enchantment, does not attack or block, and has no power/
  toughness. It is not a creature and does not die.

The dies trigger:

- The event is a **nontoken creature you control dying**. “Dies” means “is put
  into a graveyard from the battlefield”. It includes destruction, lethal damage,
  sacrifice, being put into the graveyard by an effect, the legend rule, and
  state-based actions such as 0 toughness. It does **not** include being exiled,
  returned to hand, tucked into a library, phased out, or moved to the command
  zone instead of the graveyard.
- “Nontoken” excludes any creature that is a token, including token copies of a
  card. A nontoken creature that is a copy of another card is eligible, and its
  name is the copied name.
- “You control” means the creature's controller at the time it dies must be the
  same player who controls Remembrance. Ownership is irrelevant: a creature you
  control but do not own still triggers, and you search **your** library.
- If Remembrance and the creature are destroyed simultaneously (e.g. by a sweeper
  plus artifact/enchantment removal), Remembrance was on the battlefield when the
  creature died, so its trigger goes on the stack even though Remembrance is now in
  the graveyard. The ability resolves from the stack normally.
- If Remembrance is not on the battlefield at the moment the creature dies, there
  is no trigger.
- The trigger is not optional to put on the stack. It is “you may search”, so the
  choice is made on resolution.
- Multiple creatures dying at once (including several same-named nontoken
  creatures) create separate triggers controlled by Remembrance's controller.
  They are put on the stack in an order the controller chooses and resolve one at a
  time, each searching the library as it exists at that moment.
- If the dying creature's controller is not Remembrance's controller, no trigger.
  If a creature controlled by an opponent dies, Remembrance does not care.
- If the creature is a commander and its controller chooses to put it into the
  command zone instead of the graveyard (a replacement effect), it did not die, so
  no trigger. If it is put into the graveyard, the trigger applies.
- If the creature's death is replaced (e.g. “if this creature would die, exile it
  instead”), it did not die; no trigger.

The search / reveal / hand / shuffle:

- On resolution, the controller may search their own library for **a card with the
  same name as that creature**. The name is the name the creature had as it last
  existed on the battlefield, including the effects of copy effects and name-
  changing effects. If the creature was the back face of a double-faced card, use
  that back-face name. If it was a meld result, use the meld name.
- “Same name” is exact, case-insensitive card-name equality. Any printing, set, or
  alternate art with that name qualifies; a different card with a similar name
  does not. Any card type qualifies (creature, instant, land, etc.).
- The search may always fail to find, even if a legal card exists. Declining the
  “may” (or failing to find) means no reveal and no card moved.
- If a card is found: reveal it to all players (public information), put it into
  the controller's hand, then shuffle the library. The reveal is mandatory; the
  hand move is not a draw (no draw triggers).
- Shuffle happens after the search and hand move, whether or not a card was found
  (if the player chose to search). If the library is empty, the shuffle is a no-op.
- Searching is not targeting. No hexproof/shroud/ward applies to the library.
- The card put into hand is the same physical card that was revealed; it does not
  trigger “when this card is revealed” unless such an ability exists.
- The found card could be the card that just died only if another copy of that
  name is in the library; the dead card itself is in the graveyard and is not a
  legal find (the search is library-only).

Choices and edge cases:

- H: a yes/no prompt on resolution, then the existing library-search modal filtered
  by exact name, reveal to all, move to hand, shuffle. The private search must not
  leak other library contents.
- B: the bot must decide whether to search and which same-named card to take
  (normally yes if a copy exists), reveal it, and shuffle. It must evaluate its
  own library, not the dead creature's owner's library.
- Cases to test: token creature dying (no trigger); nontoken dying; opponent's
  creature dying; Remembrance destroyed simultaneously; death replaced by exile;
  commander to command zone vs graveyard; no same-named card (search and shuffle,
  no reveal); multiple copies and a fail-to-find choice; two same-named creatures
  dying at once (two triggers, second may find nothing); empty library; a Clone
  whose copied name is searched; a double-faced back-face name; a card of a
  different type with the same name.

### Shared primitives needed

Existing to reuse: enchantment permanent handling, hand/library/graveyard zones,
`LibrarySearchModal`, shuffle helper, `isTokenCard`.

Missing / [new]:

- A **dies event** (“battlefield → graveyard”) with nontoken/card identity,
  controller at death, last-known name, and replacement-effect awareness (exile/
  command-zone replacements mean “did not die”).
- A **generic library search by exact name** (not land-only), with a
  case-insensitive name predicate, alternate printings, optional “may”, fail-to-
  find, reveal-to-all, hand move, and shuffle.
- Copy-effect/name tracking so a Clone or a DFC back face is searched by its
  actual last-known name.
- Trigger dispatch for simultaneous deaths, APNAP/controller ordering, and
  Remembrance's controller determining “you control”.
- Private search UI for the human and shared bot valuation for hidden choices.
- Reveal as a first-class event with correct visibility (the reveal is public; the
  rest of the library is not).
- [partial] `parseCardEffects` sees “search your library for a card …” and would
  treat it as an immediate tutor; that is wrong for this triggered ability.

---

## 507. Ghostly Touch

- **Name / id:** Ghostly Touch — `3ebae54a-47e0-4e82-8a29-b5d9354a748b`
  (AVR #58, uncommon)
- **Cost / type:** `{1}{U}`; Enchantment — Aura; blue; keyword Enchant.
- **Oracle text:**
  > Enchant creature
  > Enchanted creature has "Whenever this creature attacks, you may tap or untap
  > target permanent."

### What must be implemented

Aura casting and attachment:

- Blue Aura with mana cost `{1}{U}`. Cast at sorcery timing unless an effect gives
  it flash (it has none). As an Aura spell, it requires a **target creature**; the
  target is chosen when cast and must be legal at resolution.
- If the target is illegal at resolution (it left the battlefield, gained shroud/
  hexproof relative to the caster, gained protection, etc.), the Aura spell does
  not resolve and is put into its owner's graveyard (it is not a permanent that
  enters and then dies).
- On resolution, the Aura enters the battlefield attached to the target creature.
  It stays attached as long as that permanent is a creature; if the enchanted
  permanent leaves the battlefield or stops being a creature, the Aura is put into
  its owner's graveyard as a state-based action.
- The Aura can enchant any creature, including an opponent's creature. The
  controller of the Aura is not necessarily the controller of the creature.
- The Aura is itself a permanent: it can be destroyed, exiled, bounced, etc.; when
  it leaves, the granted ability goes away. It can be targeted by effects that
  target enchantments/Auras. It cannot attack or block.

The granted triggered ability:

- The enchanted creature gains the quoted ability. The ability's **controller is
  the controller of the creature** (the permanent that has the ability), not the
  controller of the Aura. If the Aura's controller and the creature's controller
  differ, the creature's controller gets the trigger and makes the choices.
- “Whenever this creature attacks” triggers when the creature is **declared as an
  attacker** during the declare-attackers step. It triggers once per combat in
  which it is declared as an attacker:
  - It does not trigger when the creature enters the battlefield attacking (that
    is not “declared as an attacker”).
  - It triggers even if the creature is later removed from combat or the attack is
    countered; the trigger is already on the stack.
  - It triggers if the creature attacks a planeswalker or battle as well as a
    player.
  - If the creature is put onto the battlefield attacking by an effect, no
    “attacks” trigger.
- If two Ghostly Touches enchant the same creature, the creature has two instances
  of the ability and gets two triggers per attack.
- If the Aura leaves the battlefield after the trigger is put on the stack, the
  trigger still resolves (it does not depend on the Aura). If the creature leaves,
  the trigger still resolves with its last-known controller.
- If the creature stops being a creature, the Aura is put into the graveyard; no
  further triggers.

The “may tap or untap target permanent” effect:

- When the ability is put on the stack, its controller chooses **one target
  permanent** (any permanent on the battlefield: artifact, battle, creature,
  enchantment, land, planeswalker). The target must be legal at the time of
  choosing and must remain legal at resolution; if it becomes illegal, the ability
  does not resolve and nothing is tapped or untapped.
- On resolution, the controller chooses whether to do anything at all (“may”) and,
  if so, chooses **tap or untap**. The choice is made on resolution, not when the
  trigger is put on the stack (the target is chosen on announcement).
- Tapping an already-tapped permanent is legal and does nothing; untapping an
  already-untapped permanent is legal and does nothing.
- The target can be the attacking creature itself, another creature, a land, an
  opponent's permanent, or the Aura itself (an Aura is a permanent; tapping it has
  no practical effect but is legal). It cannot target a spell or a card in a
  nonbattlefield zone.
- The effect is not “up to N”; it is at most one permanent.
- If the ability's controller is the human, a target-permanent picker and a
  tap/untap choice are required. If the ability's controller is the bot, the bot
  must choose a target and tap/untap by policy (e.g. tap a potential blocker,
  untap a land for a trick), not randomly.
- Targeting legality must respect hexproof, shroud, protection, and ward relative
  to the controller of the triggered ability:
  - Hexproof on an opponent's permanent stops this ability (it is controlled by an
    opponent); the same player's own hexproof permanent can be targeted.
  - Shroud stops all targeting.
  - Protection stops targeting by abilities from sources of the protected
    quality; the ability's source is the creature (which may be blue, etc.), so a
    real protection model is needed.
  - Ward triggers when the permanent becomes the target of an ability an opponent
    controls; the ability's controller may pay, otherwise the ability is countered.
- The “tap or untap” choice is made after the target is already locked in, so the
  controller cannot change the target based on the choice.

Choices and edge cases:

- H: cast the Aura with a creature target; on each attack, choose a target
  permanent, then choose tap or untap or decline; the UI must enforce targeting
  legality and let the attack proceed if no target is chosen? (A target is required
  to put the ability on the stack; if there is at least one permanent, the player
  must choose one. In practice there are always permanents.)
- B: the bot must not skip its own trigger when it attacks with the enchanted
  creature; it must choose a legal target and decide tap vs untap (tap a blocker
  before blocks, or untap its own land/creature for value). It must not target an
  illegal permanent.
- Cases to test: Aura enchanting an opponent's creature (opponent gets the
  trigger); control of the Aura changing; two Auras; Aura destroyed in response;
  creature removed after attacking; creature entering attacking (no trigger);
  target becoming illegal; tapping an already-tapped permanent; untapping an
  untapped permanent; targeting a land/planeswalker/Aura; hexproof/shroud/
  protection/ward; Aura enchanted on a creature that stops being a creature (Aura
  to graveyard); illegal Aura target at cast/resolution.

### Shared primitives needed

Existing to reuse: `isEquipment` (not applicable; Aura needs its own path),
`equipment.ts` control-vs-owner targeting check as a model, mana payment, combat
attacker declaration, permanent zones.

Missing / [new]:

- A **real Aura subsystem**: “Enchant creature” target legality at cast and
  resolution, attach/detach, state-based Aura sacrifice, Aura control vs creature
  control, and granted abilities.
- A **granted triggered ability** system: an ability added to a permanent, with
  the permanent's controller as the ability's controller, and correct behavior if
  the Aura or creature leaves.
- An **“attacks” event** (declared as attacker) shared by human and bot, and a
  “becomes blocked” event (see card 503) in the same event bus.
- A **tap/untap action** on any permanent, with a target-permanent UI and a
  resolution-time tap/untap choice.
- Full **targeting legality** for abilities: hexproof, shroud, protection, ward,
  and “any permanent” targets (today `getTargetingSpec` handles only destroy/
  exile/bounce/damage on permanents).
- Trigger source/controller and last-known-information handling.
- [partial] The current engine has no Aura state; `equippedMap` only covers
  Equipment and explicitly does not model attaching through non-equip effects or
  control changes while attached.

---

## 508. Blind Creeper

- **Name / id:** Blind Creeper — `86d5440a-7460-4b4f-a167-a6c4fb2d855e`
  (5DN #42, common)
- **Cost / type:** `{1}{B}`; Creature — Zombie Beast; 3/3; black; no printed
  keywords.
- **Oracle text:**
  > Whenever a player casts a spell, this creature gets -1/-1 until end of turn.

### What must be implemented

Characteristics:

- Black 3/3 Zombie Beast. Ordinary creature: cast at sorcery timing for `{1}{B}`,
  summoning sickness, attacks/blocks, deals/receives damage, dies normally. No
  keywords.

The cast trigger:

- The event is **any player casting a spell**, not just the controller and not just
  opponents. In a two-player game it triggers for both players' spells; in
  multiplayer it triggers for every player's spells.
- It triggers once per spell cast. If a spell is copied, the copy is not cast and
  does not trigger. If a spell is cast without paying its mana cost, cast from a
  graveyard/exile/command zone, or cast during another spell's resolution, it is
  still cast and triggers.
- The trigger is put on the stack after the spell is cast, above that spell, and
  resolves before the spell resolves. The Creeper shrinks before the cast spell
  resolves.
- The trigger is controlled by the Creeper's controller (whoever controls it at
  the time of the cast). If control of the Creeper changes, the new controller
  controls future triggers; the effect still applies to the Creeper.
- Casting Blind Creeper itself does not trigger its ability: at the moment it is
  cast it is a spell on the stack, not a permanent on the battlefield, and its
  ability is not active. Once it resolves, it is on the battlefield and future
  spells trigger it.
- If the Creeper is not on the battlefield when a spell is cast (including while
  it is on the stack, in the graveyard, exiled, or phased out), no trigger.
- If the Creeper is a token copy, it has the ability and triggers normally.
- The ability functions even if the Creeper is not currently a creature (e.g. due
  to a type-changing effect) as long as it is a permanent on the battlefield with
  the ability; the -1/-1 still applies and matters if it becomes a creature.

The -1/-1 effect:

- Each resolution gives the Creeper **-1/-1 until end of turn**. This is a
  continuous P/T modification, not a -1/-1 counter. It stacks: after N triggers
  resolve, the creature has -N/-N until end of turn.
- It applies in the P/T layer on top of the printed 3/3 and any counters. A +1/+1
  counter offsets it numerically (3/3 with one +1/+1 and one -1/-1 is 3/3); a
  -1/-1 counter is a separate permanent counter and also applies.
- If the Creeper's toughness becomes 0 or less, it is put into its owner's
  graveyard as a state-based action. State-based actions are checked after each
  trigger resolves, so a 3/3 that receives three triggers dies after the third
  resolves, before any further trigger on the stack resolves.
- Triggers already on the stack after the Creeper dies still resolve, but the
  -1/-1 effect has no permanent to modify (the object left the battlefield), so it
  does nothing.
- “Until end of turn” effects end during the cleanup step; the creature returns to
  its base P/T (plus counters) at that point.
- Indestructible does not prevent death from 0 toughness (that is not destruction).
- If the Creeper phases out, it is treated as nonexistent while phased out; its
  abilities do not trigger, and the -1/-1 effects? Phasing does not change zones;
  the continuous effects on the permanent continue to exist while phased out, but
  the permanent is treated as nonexistent. This needs a ruling-level decision.
- If the Creeper leaves the battlefield, all “until end of turn” effects on that
  object end; if it returns, it is a new object with no -1/-1 from this ability.

Choices and edge cases:

- H: no choice; the trigger applies automatically. The UI must show the shrinking
  P/T and kill the creature at 0 toughness through the state-based action.
- B: the bot must trigger its own and the human's spells, and its combat math must
  use the reduced P/T. The bot must not use a cached base P/T.
- Cases to test: casting the Creeper itself (no trigger); a spell cast in response
  to the Creeper (still on the stack, no trigger); both players' spells; copied
  spell (no trigger); three triggers killing the 3/3; a fourth trigger on the
  stack after death; +1/+1 counters offsetting; -1/-1 counters coexisting; cleanup
  restoring P/T; indestructible at 0 toughness; control change; token copy;
  phased-out Creeper; a spell cast while the Creeper is not a creature.

### Shared primitives needed

Existing to reuse: mana payment, `counters` field (but it is +1/+1 only), creature
combat, state-based death at 0 toughness (partial), bot P/T helpers.

Missing / [new]:

- A **cast-spell event for every player** and a trigger dispatcher that puts the
  effect on the stack above the cast spell.
- A **P/T continuous-effect layer** with additive -1/-1 modifiers, duration until
  end of turn, stacking, and cleanup.
- State-based action processing between stack resolutions so 0-toughness death is
  correct.
- Correct handling of effects on objects that have left the battlefield and of
  phased-out permanents.
- A counter model that distinguishes +1/+1 counters, -1/-1 counters, and temporary
  P/T modifiers (today one integer is used for +1/+1 and loyalty).
- Controller tracking for the Creeper (who controls the trigger); the current
  `TabletopCardItem` has no controller field.

---

## 509. Contagious Nim

- **Name / id:** Contagious Nim — `e83a9dea-2aa1-48cd-afe2-f98057b95f6e`
  (SOM #58, common)
- **Cost / type:** `{2}{B}`; Creature — Phyrexian Zombie; 2/2; black; keyword
  Infect.
- **Oracle text:**
  > Infect (This creature deals damage to creatures in the form of -1/-1 counters
  > and to players in the form of poison counters.)

### What must be implemented

Characteristics:

- Black 2/2 Phyrexian Zombie. Ordinary creature for casting, summoning sickness,
  attacking, blocking, and death. It has the Infect keyword (the reminder text is
  not rules text, but it describes the mechanic).

Infect as a damage replacement:

- Infect modifies damage dealt **by this creature**, from any source of damage it
  deals: combat damage, fight damage, “deals damage equal to its power” effects,
  and any other damage it deals. Damage dealt **to** Contagious Nim is unaffected.
- Damage dealt by Contagious Nim to a **creature** is not applied as marked damage;
  instead, that many **-1/-1 counters** are put on that creature. The damage is
  still “damage dealt” for triggers and for lifelink/deathtouch, but the result is
  counters rather than marked damage. The creature's toughness is reduced by the
  counters; if it reaches 0 or less, it is put into the graveyard as a state-based
  action, which indestructible does not prevent (it is not destruction).
- Damage dealt by Contagious Nim to a **player** causes that player to get that
  many **poison counters**, and that player does **not** lose that much life and
  does not gain/lose life from the damage. Damage triggers that care about a
  player being dealt damage still trigger; triggers that care about life loss do
  not.
- Damage dealt by Contagious Nim to a **planeswalker** or **battle** is dealt
  normally: it removes that much loyalty / defense. Infect does not turn
  planeswalker damage into counters or poison.
- Damage that is prevented or replaced before being dealt produces no counters and
  no poison. Protection from black (Contagious Nim is black) prevents the damage,
  so no counters/poison. If the damage is doubled, the counters/poison are doubled.
- If the damage is redirected (e.g. to a different player or creature), apply
  infect to the actual recipient: creature → -1/-1 counters; player → poison
  counters; planeswalker/battle → normal.
- Lifelink: if Contagious Nim has lifelink (it does not printed, but can gain it),
  it gains life equal to the damage dealt even though the damage became counters/
  poison. The damage is still dealt.
- Deathtouch: if it has deathtouch (not printed, but can gain it), any amount of
  damage it deals is lethal; because the damage becomes -1/-1 counters on a
  creature, the creature still dies from the deathtouch damage. The interaction
  must be defined by the shared damage pipeline.
- Wither is a different mechanic (counters but no poison); this card has only
  infect.

Poison counters and losing:

- Each player has a separate poison-counter total. Ten or more poison counters is a
  state-based loss condition (a player with 10+ poison loses the game).
- Poison counters persist across turns and are not removed at end of turn. They can
  be increased by proliferate, other infect sources, or poison effects, and removed
  by effects that remove poison counters.
- The loss check happens as a state-based action after damage and after any counter
  changes. If multiple players reach 10+ simultaneously, all of them lose; if all
  remaining players lose simultaneously, the game is a draw among them (define the
  product's multiplayer handling).
- Poison is not life loss: effects that trigger on “loses life” do not trigger, and
  effects that prevent life loss do not stop poison.
- If the player has a replacement effect that would prevent the damage, no poison.
  If a replacement effect changes “damage to a player” to something else, apply
  the recipient-based rule.

Combat and damage details:

- In combat, Contagious Nim's 2 damage to a blocking/blocked creature puts two -1/-1
  counters on it; its 2 combat damage to a player gives two poison counters.
- If it is blocked by a creature with protection from black, the damage is
  prevented; no counters.
- If it blocks or is blocked by a creature with infect, that creature's damage to
  it is normal damage (the other creature's infect affects its own damage), so
  Contagious Nim receives marked damage normally.
- If it has trample and assigns damage to a player and a blocker, each recipient
  gets the infect result for its share.
- First/double strike, if granted, applies normally; each damage step produces the
  appropriate counters/poison.
- If Contagious Nim is a token copy, it has infect.

Choices and edge cases:

- H: no choices; the damage pipeline must convert the results. The UI must show
  -1/-1 counters on creatures and poison counters on players, and trigger the
  poison loss at 10.
- B: the bot's combat and damage model must apply infect (it currently only has a
  poison integer and no conversion), must track -1/-1 counters separately from its
  +1/+1 `counters` field, and must consider poison as a win condition.
- Cases to test: combat damage to a creature and to a player; noncombat damage;
  damage to a planeswalker; protection from black; damage prevention; damage
  doubling; lifelink gained; deathtouch gained; indestructible creature at 0
  toughness; 9 → 11 poison loss; multiplayer poison; proliferate on poison; a
  creature with +1/+1 and -1/-1 counters cancelling; token copy; damage redirected.

### Shared primitives needed

Existing to reuse: poison count and 10-poison loss in `botEngine`/`Show.tsx`
(partial), combat damage, `cardHasKeyword`, `counters` (must be split), life
total.

Missing / [new]:

- A **damage event pipeline** with prevention, replacement, redirection, and
  source properties (`infect`, `wither`, `lifelink`, `deathtouch`, trample), shared
  by human and bot.
- **-1/-1 counters** as a distinct counter type, including the state-based action
  that removes a +1/+1 and a -1/-1 counter in pairs from the same permanent, and
  0-toughness death.
- **Poison counters** on every player with the 10-counter loss as a shared
  state-based action (not just a bot field), plus multiplayer simultaneous-loss
  handling.
- Protection, damage prevention, and damage-doubling support in the combat/
  noncombat damage path.
- Correct “damage was dealt” event emission when the result becomes counters or
  poison, so lifelink/deathtouch and “whenever dealt damage” triggers work.
- Planeswalker loyalty and battle defense handling for damage (separate from
  creature/player infect results).
- [partial] The bot has a poison integer and a lifelink-only combat model; the
  human table has a poison state and a +1/+1-only `counters` integer. Neither is a
  general infect implementation.

---

## 510. Broodhunter Wurm

- **Name / id:** Broodhunter Wurm — `c11c852d-9c7c-4d9b-8e79-70ea5ac865df`
  (BFZ #171, common)
- **Cost / type:** `{3}{G}`; Creature — Wurm; 4/3; green; no keywords; Oracle text
  is empty (only flavor text).
- **Oracle text:**
  > *(none)*

### What must be implemented

- Vanilla creature: green Wurm, mana cost `{3}{G}`, 4/3, no abilities, no keywords,
  no triggers, no choices.
- It must be cast at sorcery timing for `{3}{G}`, enter the battlefield, suffer
  summoning sickness, attack and block, deal and receive damage, and die from
  lethal damage or 0 toughness through the shared creature/combat rules.
- There must be no card-specific behavior: no text parser should invent an effect
  from the flavor text, and `parseCardEffects` must return an empty list for this
  card.
- Copy effects, tokens, and control changes treat it as an ordinary 4/3 Wurm; there
  is no special interaction.
- The only “edge cases” are generic: summoning sickness on the turn it enters,
  combat with first/double strike or deathtouch from other sources, damage
  prevention, and lethal damage. These are engine obligations, not card-specific
  ones.

### Shared primitives needed

Existing to reuse: the generic creature/combat engine, mana payment, zone moves.

Missing / [new]: none specific to this card. The requirement is simply that the
generic creature pipeline is correct for both seats and that no text-level parser
fabricates an ability from the flavor text. This card is a good control case for
the slice: if it needs special code, the generic creature engine is incomplete.

---

## Cross-slice primitive summary

The ten cards together require these shared primitives (none should be built as a
separate human-only or bot-only approximation):

1. **Event bus and trigger dispatch**: cast-spell (any player), combat damage to a
   player, dies (battlefield→graveyard), attacks (declared attacker), becomes
   blocked, lore-counter added, and “enters the battlefield”. Triggered abilities
   need controller at trigger time, last-known information, optional “may”,
   intervening-if, APNAP/controller ordering, and correct interaction with the
   stack.
2. **Continuous effects and layers**: P/T modifiers (+/-), keyword grants
   (defender, flying, lifelink, infect), type-changing (creature types), fixed-set
   grants, durations (until end of turn), timestamps, and cleanup.
3. **Permanent model**: owner vs controller, current types/subtypes/supertypes,
   both faces of a DFC, attachments (Equipment and Auras), tapped state, named
   counters, and phased-out state.
4. **Counter model**: +1/+1, -1/-1, lore, poison (players), loyalty, and the
   +1/+1/-1/-1 cancellation and 0-toughness state-based actions.
5. **Damage pipeline**: combat and noncombat, prevention/replacement/redirection,
   infect/wither, lifelink, deathtouch, trample, and damage events.
6. **Combat engine**: attacker/blocker declaration, flying/reach, defender, first/
   double strike, “attacks”, “becomes blocked”, and shared human/bot legality.
7. **Library and hidden information**: generic search by exact name, fail-to-find,
   reveal-to-all, shuffle, private look, and visibility-aware logging.
8. **Aura and granted abilities**: enchant target legality, attach, SBA, granted
   triggered/static abilities, and controller-of-ability rules.
9. **Saga/DFC subsystem**: lore counters, chapter triggers, extra land drop,
   transform, per-face characteristics, and token/copy rules.
10. **Restart-the-game subsystem**: end-without-result, new game setup, owner-based
    shuffling, life/poison/turn reset, starting-player choice, exemptions
    (lands/Equipment/exiled card), token/phasing/attachment handling, and the
    library-shortfall loss.
11. **Format/legality classification** for UNK/UN-set cards.
12. **One shared resolver** used by both the human inspector/table and the bot;
    the current split (bot poison/lifelink/combat vs human `parseCardEffects`
    text scans) cannot produce 100% support.

## Verification note

For each card, `verified` requires behavioral tests for both seats covering the
abilities, choices, timing, and edge cases listed above, not merely a parser match
or an audit. The `pending` rows in this slice stay `pending` until then; this file
only records the required behavior.
