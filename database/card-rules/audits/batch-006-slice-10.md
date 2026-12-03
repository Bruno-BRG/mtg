# Batch 6, slice 10 — rules audit (data rows 591–600)

Read-only audit. No application code, ledger row or test was changed. Each section
records what 100% rules support would require for both the human tabletop seat and
the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 591–600 excluding
  the header (batch 6, slice 10).
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, type line, Oracle text, P/T, colors, keywords and
  printing were read from that table by `scryfall_id`.
- **Parser caveat:** the current line parser (`parseCardEffects` / `parsePhaseTriggers`
  in `resources/js/lib/mtgRules.ts`) is zone-, trigger- and target-blind and would
  mis-handle several cards below. It is not evidence of support and must not be used
  as the implementation shortcut.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in
  this tree). "Missing" means it does not exist and must be built once, shared by the
  human and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 591 | 6 | Faerie Formation | 15709316-7382-46b9-9b70-53a5147e7051 | ELD, rare |
| 592 | 6 | Faithless Salvaging | c6ed4077-4ed5-48fb-91c9-a9195d652978 | MH2, common |
| 593 | 6 | Conduct Electricity | 2f373dd6-2412-453c-85ba-10230dfe473a | BLB, common |
| 594 | 6 | Sparring Dummy | 520f5a03-ff5a-43ed-8f15-cf24596d60cd | TLA, uncommon |
| 595 | 6 | Oketra's Monument | a7f1d5a6-bdf2-4b12-b11e-70f58b59dd80 | DMC, uncommon |
| 596 | 6 | Moonring Mirror | 8d36357a-97f6-4b2f-abbf-43f84c29609d | CHK, rare |
| 597 | 6 | Sharuum the Hegemon | af80ef38-ab95-476f-b0dd-b5ef3e9bceab | 2XM, rare |
| 598 | 6 | Combo Attack | d7703507-e7f1-47fd-97f3-ef6319b807a8 | BBD, common |
| 599 | 6 | Earth Village Ruffians | 56d4e0b7-232f-4953-84a3-e6f17781aa45 | TLA, common |
| 600 | 6 | Unliving Psychopath | 694bbf39-fd66-4ff4-9cc3-ec75b1fb3a51 | DIS, rare |

## Shared primitive inventory (what exists today)

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (including hybrid solving via `solveHybridExact`),
    `getManaCostTotal`, `canPayMana`, `spendMana` — mana parsing and payment.
  - `cardHasKeyword`, `isInstantSpeed`, `isPermanentCard`, `isEquipment`,
    `isPlaneswalker`, `isTreasure`.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`.
  - `canPlayCardNow` (sorcery/instant timing), `getTargetingSpec` (instant/sorcery
    destroy/exile/bounce/damage to **permanents** only), `parsePhaseTriggers`
    (upkeep/end; draw/life/proliferate/scry), `parseCardEffects` (a text matcher,
    not a resolver).
- `resources/js/lib/cardRules/`
  - `fixed-mana.ts`, `filtered-mana.ts`, `mana-activation.ts`, `chosen-mana.ts`,
    `restricted-mana.ts` — mana abilities and color choice/spending.
  - `land-search.ts` — library search for lands only, with shuffle.
  - `battlefield-entries.ts` — a single card-specific ETB helper (The Great Henge).
  - `recursion-power.ts`, `equipment.ts`, `rhonas.ts`, `xenagos.ts`,
    `bloom-tender.ts` — narrow card-specific helpers.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones (`library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`),
    `applyEffectsBatch`, `buildTokenCard` (Treasure and a white Spirit Soldier only),
    `StackOverlay`, `ScryModal` (reorder only), `LibrarySearchModal`.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, fixed/colored mana payment, a combat model, and two narrow
    events (`damage_you`, `remove_your_permanent`). There is no stack or priority in
    the bot engine today.

Nothing below may be implemented as a second, bot-only approximation. The human and
bot seats must call the same resolver (the README's parity rule).

---

## 1. Faerie Formation

- **Name / id:** Faerie Formation — `15709316-7382-46b9-9b70-53a5147e7051` (ELD, rare)
- **Cost / type:** `{4}{U}`; Creature — Faerie; 5/4; blue
- **Keywords:** Flying
- **Oracle text:**

  > Flying
  > `{3}{U}`: Create a 1/1 blue Faerie creature token with flying. Draw a card.

### What must be implemented

Characteristics and combat:
- Blue 5/4 Faerie. Flying must be enforced in both seats' combat: while attacking it
  can be blocked only by creatures with flying or reach; as a blocker it may block any
  attacker (flying restricts who may block it, not what it may block). The restriction
  is not a display flag.
- Normal creature rules: summoning sickness, can attack/block, can be targeted and
  destroyed, dies triggers, etc.

Activated ability `{3}{U}`:
- It is an activated ability, **not** a mana ability. It uses the stack, can be
  responded to, and may be activated any time its controller has priority (instant
  speed), on any turn, any number of times while mana is available.
- Costs `{3}` generic plus `{U}`. Generic may be paid with any color/colorless; the
  blue pip needs blue (or a legal substitute such as a hybrid/phyrexian source, if
  the mana subsystem supports it). Mana is paid at activation, before the ability
  resolves. It has no `{T}` cost, so the ability is usable while tapped and is not
  restricted by summoning sickness.
- If the source leaves the battlefield before resolution, the ability still resolves:
  creating the token and drawing do not need the source.

Resolution:
- Create one 1/1 blue Faerie creature token with flying, controlled and owned by the
  ability's controller. It is a creature, not a land or artifact; type line is
  "Token Creature — Faerie"; it has flying. It enters with summoning sickness (no
  haste), so it cannot attack or use `{T}` abilities that turn.
- Then draw one card. This is a real draw: draw-replacement effects apply, "whenever
  you draw a card" triggers fire (note card 6 in this slice), and attempting to draw
  from an empty library makes that player lose the game as the next state-based
  action. The token is created even if the subsequent draw loses the game.
- Token creation is replaceable/doubleable ("if you would create one or more tokens,
  create twice that many instead").
- Creating a token is not casting; it does not trigger "whenever you cast" effects.

Choices, seats and edge cases:
- Human: pay `{3}{U}` from the pool; the ability is offered whenever priority/timing
  allows; the token appears and the draw uses the normal draw pipeline.
- Bot: must be able to value and activate the ability (spend mana, draw), not merely
  display it. The bot must also treat the Faerie as a flying attacker/blocker.
- Multiple activations in one turn create one token and one draw each.
- If the draw is replaced (e.g., "if you would draw, do X instead"), the token is
  still created and no draw event occurs.
- The token copy of another creature keeps token status and its own characteristics;
  token status is intrinsic and is not copied.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed` / `canPayMana` / `spendMana`,
  `cardHasKeyword` for flying, zone structures, `buildTokenCard` shape (insufficient
  for arbitrary tokens).
- **Missing:**
  - A general activated-ability framework (cost, activation timing/priority, stack,
    repeatable activation, source-leaves behavior) shared by both seats.
  - A token-definition engine supporting arbitrary P/T, colors, types/subtypes,
    keywords, controls, ownership, ETB and summoning sickness.
  - Combat enforcement for flying (both attack-side blocking restriction and the
    block-side legality).
  - Draw pipeline with replacement and empty-library loss, plus draw triggers.
  - Bot policy hook for "should I spend mana to make a token and draw".

---

## 2. Faithless Salvaging

- **Name / id:** Faithless Salvaging — `c6ed4077-4ed5-48fb-91c9-a9195d652978` (MH2, common)
- **Cost / type:** `{1}{R}`; Instant; red
- **Keywords:** Rebound
- **Oracle text:**

  > Discard a card, then draw a card.
  > Rebound (If you cast this spell from your hand, exile it as it resolves. At the beginning of your next upkeep, you may cast this card from exile without paying its mana cost.)

### What must be implemented

Casting and effect:
- Red instant; cast at instant timing (any priority, any turn, responding to anything).
- Resolution, in order:
  1. **Discard a card.** The spell's controller discards exactly one card of their
     choice. This is an effect, not a cost: it happens on resolution and can be
     responded to. It is mandatory when the hand contains at least one card. If the
     hand is empty, the instruction is simply not performed (and the spell still
     continues to the draw). Discard triggers ("whenever you discard a card") fire;
     discard-replacement effects apply; discard is not milling and not sacrifice.
  2. **Then draw a card.** Real draw: draw replacements, draw triggers, and empty
     library loss apply. If the discard was replaced such that no card was actually
     discarded, the draw still happens.

Rebound (the important part):
- The exile clause is a **self-replacement effect on this spell's resolution**: if it
  was cast from its owner's hand, then instead of being put into its owner's graveyard
  as the last step of resolution it is exiled. "Cast from your hand" is determined by
  the zone it was cast from; casting it from exile, graveyard (e.g., flashback), or
  anywhere else does not get this replacement and it goes to the graveyard normally.
- Exiling it as it resolves also sets up a **delayed triggered ability** controlled by
  the player who cast it: "At the beginning of your next upkeep, you may cast this
  card from exile without paying its mana cost."
  - It triggers only at the beginning of that player's next upkeep (not every upkeep).
  - If the player declines, cannot cast it, or the card has left exile, nothing
    happens; the card **remains in exile**. Rebound never puts it into the graveyard.
  - If cast this way, the cast happens during the trigger's resolution and the
    permission bypasses normal timing restrictions (the card can be cast even if it is
    a sorcery or it is not the caster's main phase). It still uses the normal casting
    procedure: targets/modes are chosen, it goes on the stack, can be responded to and
    countered, and additional costs (if any) are still paid. "Without paying its mana
    cost" means no mana cost is paid; X, if any, is 0.
  - If cast from exile via rebound, it was not cast from hand, so it has no second
    rebound; after it resolves it goes to the graveyard (unless another replacement
    applies).
- If the original spell is countered, it never resolves: it goes to the graveyard and
  no rebound exile or delayed trigger occurs.
- A **copy** of the spell is not cast, so it never rebounds; the copy ceases to exist
  after resolution.
- If the card leaves exile before the delayed trigger resolves (e.g., processed), the
  trigger cannot find/cast it; it stays wherever it moved.
- The delayed trigger is independent of the original spell object; it uses the card's
  identity in exile.

Choices, seats and edge cases:
- Human: a discard chooser when the effect resolves (the human picks, including when
  an opponent's effect makes them discard), then draw. Later, an upkeep prompt offers
  the free cast; declining is explicit, and the card stays visibly exiled.
- Bot: must choose which card to discard by value (not "first card"), must not see the
  human's hidden hand for that choice, and must decide whether to cast the rebound copy
  (usually yes if useful) without paying mana.
- Hand sizes 0 and 1; drawing the last card of the library; multiple copies of the
  card each with their own delayed trigger; multiple players' upkeeps.
- Rebound and cost modification: since the rebound cast pays no mana cost, cost
  increases/reductions apply to a zero base only if the rules engine models them; any
  unmodeled interaction must be recorded as a gap, not silently applied.

### Shared primitives needed

- **Existing to reuse:** instant timing (`isInstantSpeed` / `canPlayCardNow`), mana
  payment, hand/graveyard/exile zones.
- **Missing:**
  - Effect-time discard resolver with the affected player as chooser, plus a discard
    event for triggers, for both seats.
  - Draw pipeline (replacement, triggers, empty-library loss).
  - Self-replacement "exile as it resolves" hook on the spell-resolution path.
  - Delayed triggered abilities keyed to a player's next upkeep, surviving the source.
  - Cast-from-exile permission with "without paying its mana cost", plus timing
    override and additional-cost handling.
  - A cast-origin record on spells (which zone they were cast from) so rebound and
    similar keywords can distinguish hand vs. non-hand casts.
  - Bot valuation for discard and for the free recast.

---

## 3. Conduct Electricity

- **Name / id:** Conduct Electricity — `2f373dd6-2412-453c-85ba-10230dfe473a` (BLB, common)
- **Cost / type:** `{4}{R}`; Instant; red
- **Oracle text:**

  > Conduct Electricity deals 6 damage to target creature and 2 damage to up to one target creature token.

### What must be implemented

Casting and targets:
- Red instant; instant timing.
- Two separate targeting instances:
  1. **Mandatory:** "target creature" — any creature, any controller, including the
     caster's. The spell cannot be cast with no legal creature.
  2. **Optional:** "up to one target creature token" — choose zero or one target; if
     chosen, it must be a permanent that is a **creature and a token**. The token need
     not be controlled by anyone in particular.
- Because these are two separate instances of the word "target", the same object may
  be chosen for both if it is legal for both (i.e., the mandatory target is itself a
  creature token). It would then receive both 6 and 2 damage.
- Target legality is checked both when targets are chosen and again on resolution
  (protection from red prevents targeting; hexproof/shroud; "can't be targeted";
  phased-out permanents; token status may change only by leaving/entering).
- If the mandatory target and the optional target are the same object, the damage is
  still two separate damage quantities applied as part of one resolution.

Resolution (damage):
- Deal 6 damage to the first target and 2 damage to the optional target, simultaneously.
- Damage is dealt by the spell (a red source). Damage prevention, protection, and
  replacement effects apply. Damage is marked on creatures; lethal damage destroys
  them as a state-based action unless indestructible. Dies/damage triggers fire.
- The spell itself has no deathtouch, lifelink, infect or wither; those keywords apply
  only if granted to the spell by another effect, in which case they must be honored.
- Partial illegal targets: if only some targets are illegal at resolution (e.g., the
  mandatory creature left but the token remains), the spell still resolves and deals
  damage to the remaining legal target(s). It does not resolve only if **all** of its
  targets are illegal.
- If a target has protection from red at resolution, it is illegal for this red spell;
  it is excluded and the other target still takes damage.
- Negative/zero power is irrelevant here (the amounts are fixed). If the damage is
  prevented in full, no damage is dealt.
- Damage amounts are not modified by the target's toughness; excess damage is still
  dealt and marked.

Choices, seats, edge cases:
- Human: choose the mandatory creature, then optionally a creature token; clear
  confirmation of "no second target".
- Bot: choose the best mandatory creature and, if a valuable token exists, the token;
  it must handle selecting the same token for both instances only if that is a legal
  and desired line.
- Token status: a token copy of a creature is a token; a nontoken creature that
  becomes a copy of a token is still nontoken. The predicate is token status, not
  name/type.
- If the mandatory target is also a token and the optional instance targets it, both
  quantities apply; document the two damage events for triggers.

### Shared primitives needed

- **Existing to reuse:** instant timing, mana payment, basic damage effect
  (`parseCardEffects` recognizes damage but only one target / no optional target),
  zone structures.
- **Missing:**
  - Multi-target spell specification: mandatory target plus "up to one" optional
    target, with per-instance target legality and the rule that different instances
    may share a target.
  - A "creature token" target predicate (token status query).
  - Resolution model that handles partially illegal target sets correctly.
  - Damage engine that supports simultaneous multi-target spell damage, prevention,
    protection, damage triggers, and lethal-damage state-based actions.
  - Bot target policy for two targets and the optional slot.

---

## 4. Sparring Dummy

- **Name / id:** Sparring Dummy — `520f5a03-ff5a-43ed-8f15-cf24596d60cd` (TLA, uncommon)
- **Cost / type:** `{1}{G}`; Artifact Creature — Scarecrow; 1/3; green
- **Keywords:** Defender, Mill
- **Oracle text:**

  > Defender
  > `{T}`: Mill a card. You may put a land card milled this way into your hand. You gain 2 life if a Lesson card is milled this way. (To mill a card, put the top card of your library into your graveyard.)

### What must be implemented

Characteristics and combat:
- Green artifact creature, 1/3. **Defender**: it cannot attack (but can block as a
  normal creature). Defender must be enforced in both seats' combat, including effects
  that would otherwise force it to attack.

Activated ability `{T}`:
- Activated ability, not a mana ability; uses the stack and can be responded to. Cost
  is `{T}` (tap this creature).
- Because it is a creature with a `{T}` cost, it cannot be activated while it has
  summoning sickness unless it has haste. `canActivateTapAbility` is the relevant
  existing helper, but it must be wired to this card's activation.
- It can be activated any time its controller has priority, any number of times per
  turn if it is untapped (e.g., untap effects), and while it is blocking/blocked after
  blockers are declared; tapping it does not retroactively remove it from combat, but
  a tapped creature cannot be declared as a blocker later.

Resolution, in order:
1. **Mill one card:** put the top card of the controller's library into the
   controller's graveyard. If the library is empty, nothing is milled (no loss — this
   is not a draw). Mill-replacement effects ("if a card would be put into a graveyard
   from a library, exile it instead") apply and change whether the card is "milled this
   way".
2. If the card milled this way is a **land card**, its controller may put it into their
   hand. This is optional and applies only to that exact milled card, not any other
   land in the graveyard. Declining leaves it in the graveyard. Moving graveyard→hand
   is not a draw.
3. If the card milled this way is a **Lesson card** (type line contains the Lesson
   subtype, e.g. "Sorcery — Lesson"), the controller gains 2 life. This is automatic,
   not optional. It is a life-gain event for "whenever you gain life" triggers. The
   life is gained even if the Lesson card is also somehow a land (it cannot normally
   be both, but the two instructions are independent).
- The three steps are part of one resolution; no player gets priority between them.

Choices, seats, edge cases:
- Human: a single "put the milled land into your hand?" prompt only when the milled
  card is a land; otherwise the mill and any life gain happen without a prompt.
- Bot: deterministic policy for taking the land (normally yes if it is useful; a land
  in hand is usually better than in the graveyard) and correct handling when the milled
  card is not a land or is a Lesson.
- Library with 0 or 1 cards; the milled card being a land vs. nonland vs. Lesson;
  replacement effects that exile instead of milling; untapping and reusing the Dummy
  in the same turn; activating in response to removal (the ability still resolves even
  if the Dummy is destroyed, because the source is not needed after activation).
- Defender plus tapping: the controller may tap it during combat and lose the ability
  to block with it that turn; the UI/bot must reflect that.

### Shared primitives needed

- **Existing to reuse:** mana payment, `cardHasKeyword` (Defender/Mill flags),
  `canActivateTapAbility` / summoning-sickness helpers, counter-free permanent state.
- **Missing:**
  - General activated-ability framework with `{T}` costs shared by both seats.
  - A mill primitive (top N → graveyard) with mill replacement and "milled this way"
    tracking.
  - A subtype predicate for "Lesson card" and a general card-type/subtype query.
  - Graveyard→hand optional move as part of resolution, with a chooser.
  - Life-gain pipeline and "whenever you gain life" events.
  - Combat enforcement of Defender.
  - Bot policy for optional land pickup.

---

## 5. Oketra's Monument

- **Name / id:** Oketra's Monument — `a7f1d5a6-bdf2-4b12-b11e-70f58b59dd80` (DMC, uncommon)
- **Cost / type:** `{3}`; Legendary Artifact; colorless
- **Oracle text:**

  > White creature spells you cast cost {1} less to cast.
  > Whenever you cast a creature spell, create a 1/1 white Warrior creature token with vigilance.

### What must be implemented

Static cost reduction:
- This is a static ability that functions only while the Monument is on the
  battlefield and only for spells **you** cast (the Monument's controller).
- It reduces the **generic** component of a white creature spell's total cost by `{1}`.
  Colored mana is never reduced. A cost with no generic component (e.g., `{W}` or
  `{W}{W}`) is unaffected (the reduction cannot create negative generic mana).
- "White creature spell" means a creature spell whose **color** includes white, not a
  spell whose mana cost merely contains a white symbol. Color is determined by the
  card's color (mana cost colors, color indicator, Devoid/colorless overrides); a
  multicolor spell that includes white qualifies. Colorless creature spells do not.
- Apply cost changes in the correct order: base/alternative cost, additional costs,
  increases (e.g., commander tax or "spells cost {N} more"), then reductions to generic
  (floor 0). Multiple Monuments (if two players each control one, or via copy effects)
  each reduce by `{1}`; reductions stack but never below `{0}` generic.
- The reduction does not apply to "without paying its mana cost" casts (no mana cost)
  and does not reduce additional costs that are not part of the mana cost.
- It is not a triggered ability and uses no stack.

Cast trigger:
- "Whenever you cast a creature spell" triggers on the **cast event**, when the spell
  is put on the stack, before it resolves. It triggers even if the creature spell is
  later countered or never enters the battlefield. It does not trigger for creature
  cards put onto the battlefield without being cast, and not for copies (copies are
  not cast).
- It triggers for any creature spell the controller casts, regardless of color,
  including artifact creatures and multicolor creatures. "You" is the controller of the
  Monument at the time of the cast; an opponent casting a creature spell does not
  trigger it.
- The trigger goes on the stack above the creature spell and resolves first: create a
  1/1 white Warrior creature token with vigilance, controlled by the trigger's
  controller. Token creation is replaceable/doubleable.
- If the Monument leaves the battlefield after the trigger is put on the stack, the
  trigger still resolves (source not needed).
- Legendary: a player controlling two permanents named Oketra's Monument must put all
  but one into the graveyard as a state-based action (legend rule).

Choices, seats, edge cases:
- Human: cost reduction must show in the payable cost and in `canPlayCardNow`; the
  trigger creates the token automatically with no choice.
- Bot: the bot's mana payment must use the reduced cost, and its cast routine must
  create the token and account for vigilance when attacking.
- Casting a white creature with exactly `{1}` generic (reduces to `{0}`), an all-colored
  cost (no reduction), a colorless creature (no reduction), a multicolor spell that
  includes white (reduced), and an opponent's white creature (not reduced).
- The token is white, type Warrior, 1/1, vigilance; it has no other keyword.
- Multiple triggers from multiple spells in one turn; trigger ordering with other
  "whenever you cast" triggers (APNAP/controller ordering).

### Shared primitives needed

- **Existing to reuse:** mana parsing/payment, `isPermanentCard`, token creation shape
  (`buildTokenCard`, insufficient), keyword flags for vigilance.
- **Missing:**
  - A cost-modification engine: generic-only reductions, color eligibility, stacking,
    floor at zero, correct ordering with additional costs/increases and alternative
    costs.
  - A reliable spell-color query (color indicator, Devoid/colorless override,
    multicolor includes-white) distinct from mana-cost text.
  - A "cast a spell" event with trigger-to-stack ordering above the spell for both
    seats, and a caster identity.
  - Token-definition engine (white Warrior, vigilance) and combat enforcement of
    vigilance.
  - Legend-rule state-based action for the artifact.
  - Bot integration of reduced costs into its mana payment.

---

## 6. Moonring Mirror

- **Name / id:** Moonring Mirror — `8d36357a-97f6-4b2f-abbf-43f84c29609d` (CHK, rare)
- **Cost / type:** `{5}`; Artifact; colorless
- **Oracle text:**

  > Whenever you draw a card, exile the top card of your library face down.
  > At the beginning of your upkeep, you may exile all cards from your hand face down. If you do, put all other cards you own exiled with this artifact into your hand.

This is a linked-ability card: the second ability operates on the set of cards exiled
by the first (and by earlier resolutions of the second). The whole card depends on
correct face-down exile bookkeeping.

### What must be implemented

First ability — draw trigger:
- "Whenever you draw a card" is a per-card event: drawing N cards in one instruction
  triggers the ability N times, one resolution per card drawn. It is not "whenever you
  draw one or more cards".
- "You" is the controller of the Mirror at the time of the draw. Other players'
  draws do not trigger it. If the Mirror's controller changes, the new controller's
  draws trigger it and the old controller's do not.
- It triggers on a real draw event only. A replacement effect that replaces the draw
  with something else prevents the draw and therefore the trigger. The trigger itself
  does not care whether the drawn card was looked at, etc.
- On resolution: exile the top card of the controller's library **face down**. If the
  library is empty, nothing is exiled (no loss; the draw already happened). The exiled
  card keeps its owner; it is not controlled by anyone while in exile.
- If the Mirror has left the battlefield before the trigger resolves, the trigger still
  resolves (exiling the top card). The card is still linked to that Mirror object's
  exiled set for the purpose of later linked-ability queries, subject to the object
  identity rules below.

Second ability — upkeep trigger:
- "At the beginning of your upkeep" triggers only at the beginning of the Mirror
  controller's upkeep, not every player's upkeep. It uses the stack and is optional.
- On resolution, the controller chooses whether to:
  - **Decline:** nothing happens; all currently exiled-with-this-artifact cards stay in
    exile.
  - **Accept:** exile **all** cards currently in their hand face down (all or nothing;
    no subset; the whole hand is exiled simultaneously). Then, because they did so,
    put all **other** cards they own that are exiled with this artifact into their
    hand.
- "Other" excludes the cards just exiled from hand: those stay in exile and join the
  linked set. The cards returned are the previously exiled ones (from draw triggers and
  prior upkeep exiles), as long as they are owned by that player.
- **Empty hand ruling:** if the hand is empty and the controller accepts, "exile all
  cards from your hand" exiles zero cards; this still counts as having done it, so all
  other cards they own exiled with the artifact return. This behavior must be preserved
  and tested; it is a known rules nuance of this card.
- "You own" restricts the return to cards owned by the resolving ability's controller.
  If the Mirror changed controllers, only the current "you" gets their owned cards
  back; other owners' exiled cards remain exiled.
- Returned cards cease to be face down: they become normal cards in hand and are
  visible to their owner (and the normal hand-visibility rules apply). Moving them is
  not a draw and does not trigger the first ability.
- The just-exiled hand cards are face down and should be tracked as part of the linked
  set for future upkeeps.

Face-down exile and linked set:
- Face-down exiled cards have hidden identities. The engine must store the real card
  object internally but must not reveal it to opponents (and per face-down exile rules,
  normally not to the owner either unless an effect allows looking). Human UI must not
  leak the card; the bot must not use hidden identities.
- The link is **"exiled with this artifact"** — a per-source, per-object set. If the
  artifact leaves the battlefield and later returns, it is a new object and does not
  inherit the old set; the old exiled cards remain exiled face down but can no longer
  be returned by the new object's ability. If the artifact is destroyed, its exiled
  cards stay in exile permanently (absent another effect).
- If the ability is on the stack and the artifact leaves before resolution, the linked
  set resolution must follow a single, documented rule model. The safe, correct behavior
  is that the ability already on the stack still resolves using the set associated with
  the source object that created it; the implementation must not silently lose or
  duplicate those cards. Cover this with a test because the exact behavior is subtle.
- Multiple Moonring Mirrors each have independent linked sets. Their draw triggers each
  exile a separate top card; their upkeep triggers each operate on their own set. With
  two Mirrors, the first upkeep resolution can empty the hand, so the second trigger
  resolves with an empty hand (and can therefore return its own set under the empty-hand
  ruling).

Choices, seats, edge cases:
- Human: draw trigger is automatic; upkeep gives a yes/no prompt. The player's own
  exiled face-down cards must be rendered as face-down objects. Returning them reveals
  them in hand. Declining is explicit and leaves the board state unchanged.
- Bot: must decide whether to use the upkeep ability (usually yes if it has cards exiled
  and is willing to stash its hand); its hidden-information policy must not consult
  face-down identities it is not allowed to know.
- Draw triggers during any turn, including opponents' turns; drawing several cards at
  once; drawing with a replacement effect; empty library; empty hand at upkeep; hand
  exiled and returned in the same resolution; a card exiled, then the artifact
  destroyed, then a new artifact entering.
- The return is simultaneous for all returned cards; no ordering choice.

### Shared primitives needed

- **Existing to reuse:** exile/hand zones, draw pipeline shape, stack overlay for
  triggered abilities.
- **Missing:**
  - Face-down exile subsystem: hidden identity storage, face-down object rendering,
    "who may look" visibility rules, and safe logging.
  - Linked-ability bookkeeping: a per-object "exiled with this source" set that
    survives the source leaving the battlefield for on-stack resolution but does not
    transfer to a new object.
  - Per-card draw event and trigger (N draws → N triggers).
  - Upkeep trigger for a specific player, with an optional yes/no, all-or-nothing hand
    exile, ownership filter, and empty-hand "did do it" semantics.
  - Simultaneous hand→exile face down and exile→hand moves with correct visibility.
  - Bot hidden-information policy and a human face-down UI.

---

## 7. Sharuum the Hegemon

- **Name / id:** Sharuum the Hegemon — `af80ef38-ab95-476f-b0dd-b5ef3e9bceab` (2XM, rare)
- **Cost / type:** `{3}{W}{U}{B}`; Legendary Artifact Creature — Sphinx; 5/5;
  colors B, U, W
- **Keywords:** Flying
- **Oracle text:**

  > Flying
  > When Sharuum enters, you may return target artifact card from your graveyard to the battlefield.

### What must be implemented

Characteristics and combat:
- Legendary artifact creature, 5/5, colors blue/white/black (gold). Flying enforced in
  both seats' combat (blockable only by flying/reach when attacking; may block any
  attacker).
- Legendary: the legend rule state-based action applies (a player controlling two
  permanents named Sharuum the Hegemon chooses one and puts the rest into the
  graveyard).

Enter-the-battlefield trigger:
- "When Sharuum enters" triggers when the permanent enters the battlefield by **any**
  path: resolving the creature spell, reanimation, blink, put-onto-battlefield effects,
  or a token copy entering. It does not trigger when the card is merely cast or put
  into a graveyard.
- The trigger is optional ("you may"). It targets one **artifact card in your
  graveyard** (the controller's graveyard) chosen when the trigger is put on the stack.
  "Artifact card" means a card whose type line includes the artifact card type
  (artifact creatures, Equipment, Vehicles, artifact lands, etc.). It is not a token
  (tokens cease to exist when they leave the battlefield and are never cards in a
  graveyard) and not a spell on the stack.
- If there is no legal artifact card in that graveyard at trigger time, the trigger is
  not put on the stack at all (it is not an "up to one" target). If the controller
  declines, nothing happens.
- The trigger goes on the stack after Sharuum is on the battlefield; players may
  respond. If the target leaves the graveyard before resolution (e.g., exiled in
  response), the target is illegal and the ability does not resolve. If Sharuum leaves
  the battlefield before resolution, the ability still resolves; "your graveyard" and
  "you" refer to the ability's controller (the player who controlled Sharuum when it
  triggered).
- Resolution: return the target card from the graveyard to the battlefield. It is not
  cast, so no cast triggers; it enters as a new object and its own ETB triggers fire.
  It enters under its **owner's** control (the default for a card changing zones),
  which matters if an opponent's card somehow sits in your graveyard.
- Entry state must be handled generically: entering tapped/untapped, enters-with-
  counters, summoning sickness for artifact creatures (unless haste), Vehicles entering
  uncrewed, Equipment entering unattached, and artifact Auras (if any) choosing a legal
  object to enchant or being put into the graveyard if none exists.
- If the returned permanent is legendary and another copy is already on the battlefield
  under the same player, the legend rule applies as a state-based action.
- If the artifact card is an artifact creature with its own "enters" ability, that
  ability triggers independently; ordering of simultaneous ETB triggers must follow
  APNAP/controller choice.

Choices, seats, edge cases:
- Human: a yes/no prompt plus a graveyard target chooser filtered to artifact cards;
  the returned card is placed on the battlefield with correct entry state.
- Bot: must evaluate whether to return an artifact and select the best target; must not
  auto-decline. It must use the same reanimation resolver as the human.
- Empty graveyard, no artifact card, target exiled in response, Sharuum removed in
  response, two Sharpuums (legend rule), returning an artifact creature that then dies,
  returning an Equipment/Vehicle, and returning an artifact land.
- The trigger is controlled by the entering permanent's controller, even if the
  permanent entered under another player's control via an effect.

### Shared primitives needed

- **Existing to reuse:** flying keyword flag, instant/ETB trigger concept
  (`battlefield-entries.ts` is Henge-specific and insufficient), graveyard zone,
  `recursion-power.ts` as a shape for graveyard→hand (not battlefield).
- **Missing:**
  - General ETB trigger dispatch for all entry paths, with stack and APNAP ordering.
  - Optional triggered ability with a yes/no decision.
  - Graveyard targeting with an artifact-card predicate and resolution re-check.
  - Graveyard→battlefield reanimation primitive (not cast) with owner control, correct
    entry state, Aura attach choice, summoning sickness, and ETB retriggering.
  - Legend-rule state-based action.
  - Bot policy for reanimation choices.
  - Shared human/bot resolver for the return.

---

## 8. Combo Attack

- **Name / id:** Combo Attack — `d7703507-e7f1-47fd-97f3-ef6319b807a8` (BBD, common)
- **Cost / type:** `{2}{G}`; Sorcery; green
- **Oracle text:**

  > Two target creatures your team controls each deal damage equal to their power to target creature.

### What must be implemented

Casting and timing:
- Green sorcery: main phase, empty stack, controller's own turn (`canPlayCardNow` must
  enforce sorcery timing; `isInstantSpeed` false).
- **Team** is a Battlebond/team-play concept. In two-headed-giant-style play, "your
  team" is the caster and their teammate; in ordinary multiplayer or Commander, a
  player's team is just that player. The engine needs an explicit team model rather
  than assuming the caster alone. Card legality/pool classification for BBD must be
  decided (the card is Commander-legal, where team = self).

Targets:
- Three target slots in two targeting instances:
  1. "Two target creatures your team controls" — a single instance requiring **two
     distinct** creatures controlled by members of the caster's team. You cannot choose
     the same creature twice for this instance.
  2. "target creature" — the damaged creature, any creature in the game (any
     controller/team), chosen as a separate instance. It may be one of the two source
     creatures (separate instances may share a target). It may also be a teammate's
     creature.
- All targets are chosen at cast time. If the caster's team controls fewer than two
  creatures, the spell cannot be cast.
- Control is checked again on resolution: a source creature that left the battlefield or
  is no longer controlled by the caster's team is illegal; the other source still deals
  damage if it remains legal.

Resolution:
- Each legal source creature deals damage equal to **its power at resolution** to the
  target creature, simultaneously. Use effective power (counters, anthems, pumps,
  continuous effects), not printed power. If power is negative, the damage is 0.
- If only one source remains legal, only that one deals damage. If both sources are
  illegal but the damaged target is still legal, the spell resolves and deals no damage
  (not all targets are illegal). If the damaged target is illegal but sources are
  legal, no damage is dealt. The spell does not resolve only if **all** targets are
  illegal.
- Each source's damage has that source's characteristics: deathtouch, lifelink, infect
  and wither apply if the source has them; damage is not combat damage. The recipient's
  protection from a source's color/quality prevents that source's damage. Damage
  prevention and replacement effects apply. Lethal damage destroys the recipient unless
  indestructible; dies triggers fire.
- If the damaged creature is one of the sources, it deals damage to itself and can die
  from it.
- Damage is dealt as a simultaneous event for triggers such as "whenever one or more
  creatures deal damage".

Choices, seats, edge cases:
- Human: choose two legal team creatures (distinct) and one damaged creature; the UI
  must show why a creature is not selectable (wrong team, duplicate).
- Bot: choose its two highest-value/power creatures and the most valuable opposing
  creature; must respect team membership and must not select the same object twice for
  the two-source instance.
- Power change between cast and resolution; a source dying to its own damage; a source
  gaining deathtouch/lifelink; negative power; token sources; the damaged creature
  being a token; team control changes; teammate leaving the game in team formats.
- Format legality/team availability: in 1v1 "team" is just the caster.

### Shared primitives needed

- **Existing to reuse:** sorcery timing, mana payment, basic damage effect shape.
- **Missing:**
  - A team/controller model (2HG/team membership) usable by targeting and legality.
  - Multi-target specification with a "two distinct creatures matching predicate"
    instance plus a separate single-target instance, including shared targets across
    instances and resolution re-check.
  - "Power less/equal/greater" and effective-power queries at resolution.
  - Damage engine with per-source characteristics, simultaneous multi-source damage,
    protection/prevention, and damage triggers.
  - Bot multi-target policy and duplicate-target prevention.
  - BBD format/legality classification.

---

## 9. Earth Village Ruffians

- **Name / id:** Earth Village Ruffians — `56d4e0b7-232f-4953-84a3-e6f17781aa45` (TLA, common)
- **Cost / type:** `{2}{B/G}`; Creature — Human Soldier Rogue; 3/1; colors B, G (hybrid)
- **Keywords:** Earthbend
- **Oracle text:**

  > When this creature dies, earthbend 2. (Target land you control becomes a 0/0 creature with haste that's still a land. Put two +1/+1 counters on it. When it dies or is exiled, return it to the battlefield tapped.)

### What must be implemented

Cost and characteristics:
- Hybrid mana `{2}{B/G}`: may be paid with `{2}{B}` or `{2}{G}`. The card is both black
  and green (color identity and color), so effects that care about either color see it.
  The mana subsystem must support the hybrid choice (the existing
  `parseManaCostDetailed`/`solveHybridExact` is the starting point but must be verified
  end to end).
- 3/1 Human Soldier Rogue. It is a normal creature for combat, targeting and death.

Dies trigger:
- "When this creature dies" triggers only when Ruffians is put into a graveyard from
  the battlefield. If it is exiled, returned to hand/library, or otherwise leaves the
  battlefield to another zone, it did not die and the ability does not trigger. If a
  replacement effect changes its graveyard destination to exile, no dies trigger.
- The trigger is controlled by Ruffians' controller at the time it died (last known
  information). It goes on the stack after the death; players may respond.

Earthbend 2 (keyword action):
- The ability targets **a land you control** (controlled by the trigger's controller)
  when the trigger is put on the stack. If there is no land you control, the trigger is
  not put on the stack at all (no legal target).
- On resolution, if the target is still a land controlled by that player, perform
  earthbend 2:
  1. The land becomes a **0/0 creature with haste that's still a land**. This is a
     continuous, indefinite type-changing + P/T-setting + ability-granting effect:
     - layer 4: add creature card type; keep all land types/subtypes and land abilities;
       it has no creature subtypes unless it already had them;
     - layer 6: gains haste;
     - layer 7b: base power/toughness becomes 0/0;
     - layer 7d: the two +1/+1 counters then apply, making it normally 2/2.
     Other P/T effects (anthems, counters, -1/-1) apply in layer order. If it was
     already a creature, it still becomes 0/0 before counters/other modifiers.
  2. Put **two +1/+1 counters** on it. Counters remain until it leaves the battlefield;
     +1/+1 and -1/-1 counters annihilate per the counter rules.
  3. Grant it the triggered ability: "When it dies or is exiled, return it to the
     battlefield tapped."
- Because it is still a land, it can be targeted as a land, tapped for mana if it has a
  mana ability, and is affected by both land and creature effects. Haste lets it attack
  and use `{T}` abilities immediately despite summoning sickness. It is colorless
  unless the land already had a color.
- The animation is not a token conversion: it is the same permanent/card.

Return trigger granted to the land:
- It triggers when the animated land is put into a graveyard from the battlefield
  ("dies") or put into exile from the battlefield. It does **not** trigger if the land
  is moved to hand, library, command zone, or phased out.
- On resolution, return that card to the battlefield **tapped**, under its owner's
  control (the default for a card changing zones). It returns as a new object: the
  earthbend animation, haste and counters are gone; it is its normal land (unless it is
  inherently a creature), tapped. It does not trigger earthbend again.
- If the animated land is a **token**, it ceases to exist when it leaves the
  battlefield; the trigger cannot return a token that no longer exists (tokens are not
  cards). No return.
- If the return trigger is countered or its source is gone, the card stays in the
  graveyard/exile.
- If the same land received earthbend more than once, each instance granted its own
  return trigger; when the land leaves, multiple triggers go on the stack. The first
  resolution returns the card; later resolutions cannot find it in the graveyard/exile
  (it is already on the battlefield) and do nothing. Cover this in tests.
- Control/ownership: if the land changed controllers after being animated, the return
  trigger is controlled by the land's controller when it left, but the card returns
  under its owner's control. If an opponent owns it, they get it back.

Choices, seats, edge cases:
- Human: choose a land you control on the dies trigger; the animation and counters
  render; a prompt/priority window exists before resolution; the return trigger fires
  automatically later. If there is no land, the trigger must not appear at all.
- Bot: choose the best land (one that benefits from being a 2/2 haste attacker or is
  expendable) and must handle the return correctly. The bot must also account for the
  animated land being able to attack with haste.
- Land already a creature, land with counters, land creature dying, land exiled,
  token land, control change, multiple earthbends, land destroyed while the earthbend
  trigger is on the stack (target illegal, no animation), and the land leaving before
  the return trigger resolves.
- The dies trigger and the land's own dies triggers (if any) both fire.

### Shared primitives needed

- **Existing to reuse:** mana payment with hybrid solving (verify), +1/+1 counter
  storage (basic), dies-trigger concept, combat/attack model.
- **Missing:**
  - Generic triggered-ability framework with dies/leaves-the-battlefield events
    filtered by destination.
  - Keyword-action implementation for **earthbend N**.
  - Continuous-effect/layer engine: land→creature type addition, 0/0 P/T setting,
    haste granting, indefinite duration, "still a land" type retention, effective
    characteristics.
  - Counter subsystem for +1/+1 (and -1/-1 annihilation) with layer integration.
  - Granted triggered abilities on permanents ("when it dies or is exiled, ...") with
    correct control/owner semantics.
  - Zone-change return to battlefield tapped, new-object semantics, token cease-to-exist
    handling.
  - Hybrid mana choice end to end for both seats.
  - Bot policy for the land choice and for attacking with the animated land.

---

## 10. Unliving Psychopath

- **Name / id:** Unliving Psychopath — `694bbf39-fd66-4ff4-9cc3-ec75b1fb3a51` (DIS, rare)
- **Cost / type:** `{2}{B}{B}`; Creature — Zombie Assassin; 0/4; black
- **Oracle text:**

  > `{B}`: This creature gets +1/-1 until end of turn.
  > `{B}`, `{T}`: Destroy target creature with power less than this creature's power.

### What must be implemented

Characteristics:
- Black 0/4 Zombie Assassin. Normal creature for combat, targeting and death.

First ability `{B}` — pump:
- Activated ability, not a mana ability; uses the stack; any time the controller has
  priority; any number of times while `{B}` is available. No tap cost, so usable while
  tapped and not restricted by summoning sickness.
- On resolution, apply a **continuous +1/-1 until end of turn** effect (layer 7c):
  power +1, toughness -1. Multiple activations stack. The effect ends at end of turn
  (cleanup step), not at end of combat.
- If toughness becomes 0 or less after any resolution, the creature is put into its
  owner's graveyard by the state-based action for 0-or-less toughness. It is not
  destruction, so indestructible does not save it and regeneration does not apply.
- If the creature leaves the battlefield, the effect no longer applies to it (it is a
  new object if it returns). If it dies while more pump activations are on the stack,
  those activations still resolve but do nothing (the source is gone; there is no
  permanent to modify).
- The pump affects the second ability's target restriction (power increases), and can
  be used in response to removal or to enable a kill, at the risk of dying to its own
  toughness loss.

Second ability `{B}, {T}` — destroy:
- Activated ability; cost `{B}` plus `{T}` (tap this creature). Because of `{T}`, it
  cannot be activated while summoning sick unless it has haste, and it requires the
  creature to be untapped. It is not a mana ability; uses the stack; can be responded
  to.
- Target: "target creature with power less than this creature's power." Any creature
  (including its controller's own) whose current power is strictly less than the
  Psychopath's current power.
  - The comparison uses effective power (counters, +1/-1 pumps, anthems).
  - It is checked when targets are chosen and again on resolution. If the target's
    power rises to be greater than or equal to the source's power, the target is
    illegal and the ability does not resolve (nothing is destroyed).
  - If the source leaves the battlefield before resolution, the ability still resolves
    and uses the source's last known power; the target must still satisfy the
    comparison against that value.
  - If the source's power is 0, a target with negative power can qualify (power less
    than 0). Handle negative power consistently with the rules (negative power values
    are treated as 0 where the rules say so; the comparison must be deliberate and
    tested).
- Resolution: destroy the target. Destruction, not exile or sacrifice: indestructible
  prevents it; regeneration shields and destroys later; "can't be destroyed" applies;
  dies triggers fire. Protection from black prevents targeting (the ability is black
  and the source is black); hexproof/shroud and "can't be targeted" apply. The target
  may be a token (it is put into the graveyard, then ceases to exist).
- If the target is illegal at resolution, the ability is removed and nothing happens.
- The ability can be activated again only after the Psychopath untaps (no "once per
  turn" clause).

Choices, seats, edge cases:
- Human: target prompt filtered by the power comparison; the pump ability is offered
  with a warning/state feedback when it would be lethal to itself; tapping is a cost.
- Bot: must decide whether to pump (enabling a bigger kill vs. risking death), which
  creature to destroy, and whether to hold the ability; must not activate `{T}` while
  summoning sick. It must use the same power comparison and destruction resolver as the
  human.
- Power changes between activation and resolution; pump in response; source removal in
  response; target gaining power; tapping the source for the cost; untap and reuse;
  protection/indestructible/regeneration; negative power; targeting itself (normally
  illegal because equal power, but check with negative/modified power).
- The pump is a layer-7c continuous effect, not a counter; it must not be confused with
  +1/+1 counters for counter-annihilation or "counters on it" effects.

### Shared primitives needed

- **Existing to reuse:** mana payment, `canActivateTapAbility` / summoning-sickness
  helpers, `getEffectiveCreaturePower`, basic destroy effect shape, `getTargetingSpec`
  (permanent destroy, but it does not model the power comparison).
- **Missing:**
  - General activated-ability framework with `{B}` and `{B},{T}` costs, instant timing,
    repeatability and stack, shared by both seats.
  - Continuous-effect/layer engine for "+1/-1 until end of turn" and effective power,
    with duration/cleanup handling.
  - 0-or-less-toughness state-based action (and counter annihilation if counters are
    present) distinct from destruction.
  - Target restriction "power less than this creature's power" evaluated at activation
    and resolution, including last-known-information when the source is gone.
  - Destruction pipeline with indestructible, regeneration, protection, hexproof and
    dies triggers.
  - Power comparison and negative-power handling shared by human and bot.
  - Bot policy for pump risk and destroy selection.

---

## Consolidated list of missing shared primitives

One implementation, used by both the human seat and the bot seat:

1. **Generic triggered-ability framework** — event registration, APNAP/controller
   ordering, trigger-to-stack, resolution, last-known information, optional triggers.
2. **Event sources** — per-card draw, "cast a creature spell", dies/leaves-the-
   battlefield filtered by destination, beginning of a specific player's upkeep,
   token creation, life gain, damage.
3. **General activated-ability framework** — mana, `{T}`, and hybrid costs; instant
   timing; repeatable activation; stack; source-leaves behavior.
4. **Continuous-effect / layer engine** — type changes (land→creature, "still a land"),
   P/T setting and +1/-1 modifiers, keyword granting (haste, vigilance, flying),
   indefinite and until-end-of-turn durations, timestamps/dependencies, effective
   characteristics.
5. **Token-definition engine** — arbitrary P/T, colors, types/subtypes, keywords, token
   status, owner/controller, ETB, summoning sickness, cease-to-exist.
6. **Cost-modification engine** — generic-only reductions, spell-color eligibility
   (color indicator/Devoid/multicolor), stacking, floor 0, ordering with additional and
   alternative costs.
7. **Draw pipeline** — per-card draw events, replacements, triggers, empty-library loss.
8. **Mill primitive** — top N → graveyard, mill replacement, "milled this way"
   tracking.
9. **Effect-time discard** — chooser for the affected player, discard events, all
   sources, for both seats.
10. **Face-down exile subsystem** — hidden identity, face-down rendering, visibility
    rules, safe logging.
11. **Linked-ability bookkeeping** — per-object "exiled with this source" sets that
    survive the source leaving the battlefield for an already-triggered ability but do
    not transfer to a new object.
12. **Reanimation primitive** — graveyard→battlefield (not cast), owner control, entry
    state, Aura attach choice, Equipment/Vehicle state, summoning sickness, ETB
    retriggering.
13. **Multi-target specification** — mandatory plus "up to one" optional targets,
    "two distinct" instances, separate instances sharing a target, token-status
    predicates, power-comparison restrictions, resolution re-check, partial-illegal
    handling.
14. **Damage engine** — simultaneous multi-target/multi-source damage, prevention,
    protection, deathtouch/lifelink/infect/wither, damage triggers, lethal-damage SBAs,
    negative-power handling.
15. **Destruction pipeline** — indestructible, regeneration, protection, "can't be
    destroyed", dies triggers, separate from sacrifice/exile.
16. **Counter subsystem** — +1/+1 and -1/-1 counters with annihilation and layer
    integration (earthbend, toughness SBAs).
17. **State-based actions** — 0-or-less toughness, legend rule, token cease-to-exist.
18. **Rebound keyword** — self-replacement exile on resolution, delayed next-upkeep
    trigger, cast-from-exile without paying, timing override.
19. **Earthbend keyword action** — animate land as a 0/0 haste creature, +1/+1
    counters, granted return trigger.
20. **Team model** — 2HG/team membership for targeting and "your team controls".
21. **Cast-origin tracking** — which zone a spell was cast from (rebound, cast triggers).
22. **Hybrid mana payment** — full end-to-end choice for both seats.
23. **Bot policy hooks** — optional choices (discard, land pickup, rebound cast,
    reanimation target, earthbend target, pump risk, destroy target, token activation,
    cost reduction) and hidden-information discipline.
24. **Human UI primitives** — face-down card objects, optional-target confirmation,
    filtered target prompts, and choice prompts that do not leak hidden information.

## Coverage of this slice

| # | Name | scryfall_id | Audit result |
|---|------|-------------|--------------|
| 1 | Faerie Formation | `15709316-7382-46b9-9b70-53a5147e7051` | audited (not implemented) |
| 2 | Faithless Salvaging | `c6ed4077-4ed5-48fb-91c9-a9195d652978` | audited (not implemented) |
| 3 | Conduct Electricity | `2f373dd6-2412-453c-85ba-10230dfe473a` | audited (not implemented) |
| 4 | Sparring Dummy | `520f5a03-ff5a-43ed-8f15-cf24596d60cd` | audited (not implemented) |
| 5 | Oketra's Monument | `a7f1d5a6-bdf2-4b12-b11e-70f58b59dd80` | audited (not implemented) |
| 6 | Moonring Mirror | `8d36357a-97f6-4b2f-abbf-43f84c29609d` | audited (not implemented) |
| 7 | Sharuum the Hegemon | `af80ef38-ab95-476f-b0dd-b5ef3e9bceab` | audited (not implemented) |
| 8 | Combo Attack | `d7703507-e7f1-47fd-97f3-ef6319b807a8` | audited (not implemented) |
| 9 | Earth Village Ruffians | `56d4e0b7-232f-4953-84a3-e6f17781aa45` | audited (not implemented) |
| 10 | Unliving Psychopath | `694bbf39-fd66-4ff4-9cc3-ec75b1fb3a51` | audited (not implemented) |
