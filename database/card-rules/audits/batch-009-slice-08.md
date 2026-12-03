# Batch 9, slice 8 — rules audit (data rows 871–880)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 871–880 excluding the
  header (batch 9, slice 8).
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, keywords,
  P/T and printing were read from that table by `scryfall_id`. Every `scryfall_id` below
  is reproduced verbatim from the CSV/catalog row.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human
  and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- Nothing below may be implemented as a second, bot-only approximation. The human and
  bot seats must call the same resolver.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 871 | 9 | Grotesque Mutation | 83684009-f91d-4503-bdbb-181c53f394de | BBD, common |
| 872 | 9 | Extremely Slow Zombie | 49a2f09c-60b8-4020-a4f6-f3d51600b234 | UST, common |
| 873 | 9 | River Hoopoe | 2aff9aa6-bc5e-476d-9dd1-1318ed521b6f | 2X2, uncommon |
| 874 | 9 | Retrofitted Transmogrant | 12c1b83d-710b-4680-855a-02ba1f72abf0 | MH3, common |
| 875 | 9 | Celebr-8000 | 1aa7b481-9332-4140-9a46-11e4e384d8f1 | UNF, rare |
| 876 | 9 | Swooping Lookout | b62c740d-260d-4dfa-b6b3-9a1527538f89 | ONE, uncommon |
| 877 | 9 | Benalish Honor Guard | 73a5ecf1-2063-4cb3-a4ab-a0601b28256a | DOM, common |
| 878 | 9 | Blaze | b16d0422-61ea-4039-b1c1-e590ace9156e | BBD, uncommon |
| 879 | 9 | Inner-Flame Igniter | 107b3dbc-fc02-4548-90cf-844da42db13f | MM2, common |
| 880 | 9 | Stromgald Crusader | a5baeff5-40e9-47b6-85a8-3a6548565b5f | CSP, uncommon |

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (with hybrid solving), `getManaCostTotal`, `canPayMana`,
    `spendMana` — mana parsing and payment from a colored pool. No **X-cost**
    announcement/payment pipeline and no way to carry an announced X on a spell object.
  - `cardHasKeyword(card, keyword)` — matches the `keywords` column and standalone Oracle
    keyword lines. It is a **text matcher, not an enforcement engine**: it can say a card
    "has flying/vigilance" but does not restrict blockers, does not stop vigilance
    attacks from tapping (that is `doesAttackTapCard`), and knows nothing of protection.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus a single numeric
    counter value. **Only +1/+1 is modeled as one number**; there is no typed counter
    store, no counter *count* distinct from total P/T, and no -1/-1 layer.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` (Vigilance-aware), `isInstantSpeed`,
    `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `parsePhaseTriggers` (upkeep/end only; draw/life/proliferate/scry) — **no beginning
    of combat step**, no dice, no intervening-if.
  - `parseCardEffects` — a text matcher producing tagged `ParsedCardEffect[]`; **not a
    resolver**. It tags `surveil`, `create_token`, `proliferate`, `draw`, `gain_life`,
    `lose_life`, `scry`, `tutor`, `damage`, `destroy_or_exile_target`, `counter_spell`.
    It is zone-, trigger-, target- and condition-blind and does not handle X.
  - `getTargetingSpec` — destroy/exile/bounce/damage to **permanents only**; no "any
    target" (player/planeswalker/battle), no player targets.
- `resources/js/lib/cardRules/`
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`, `mana-activation`,
    `land-search`, `battlefield-entries`, `recursion-power`, `equipment`, `rhonas`,
    `xenagos`, `bloom-tender`.
  - `trigger-stack.ts` — a real triggered-ability core: `PendingTrigger`, `StackEntry`,
    `apnapOrder`, `putTriggersOnStack`, `resolveTop`, `resolveAll`. It does **not** model
    targets, intervening-if rechecks, copies, delayed triggers, replacement effects, or
    the mana-ability stack exemption.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch`, `buildTokenCard` (Treasure and a white 1/1 Spirit Soldier only),
    one Scry/Surveil modal.
  - Counters are **one numeric `counters` field per permanent**, reused as loyalty for
    planeswalkers and as +1/+1 for creatures. No typed counter store, no keyword-counter
    model, no separate -1/-1 layer, and no notion of "two +1/+1 counters" as two objects.
  - Combat exists (attack/block/damage/dies) but keyword enforcement is ad hoc: flying,
    first strike, reach, menace, lifelink are not centrally enforced and are not consulted
    by the combat resolver as a rules engine. There is **no second (first-strike) damage
    step**, no double strike, and no last-strike step.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, a simple combat model with `lifelink`
    on `IncomingAttacker`, and two narrow custom events (`damage_you`,
    `remove_your_permanent`). No stack, no priority, no triggered-ability machinery, no
    typed counters, no additional/alternative costs, no X costs, no dice, no protection.

Missing across both seats (required by at least one card in this slice):

- A **layer/continuous-effect system** with durations ("until end of turn"), per-object
  application, and layer ordering (layer 6 ability grants, layer 7c P/T modification).
  Several cards below are pure "grant keyword and/or pump until end of turn".
- **Keyword enforcement** as rules, not text: flying (block restriction), vigilance
  (attack without tapping), first strike / double strike / **last strike** combat damage
  steps, menace (block requirement), lifelink (damage→life), indestructible (destroy and
  lethal-damage immunity), and **protection** (targeting, damage, blocking, attachment).
- A **multi-step combat damage engine**: first-strike step → normal step → last-strike
  step, each with damage assignment, trample/deathtouch/lifelink application and
  state-based-action checks between steps.
- **Typed counters** with per-type counts (so "two +1/+1 counters" is two counters, not
  one +2/+2), support for putting counters as a permanent enters, and future -1/-1.
- **Activated abilities** usable at instant speed with priority and mana payment, and
  abilities that function from a **non-battlefield zone** (the graveyard).
- **Zone-change resolution** for "return this card from your graveyard to the
  battlefield tapped with two +1/+1 counters": self-reference, zone recheck at
  resolution, enters-tapped replacement, counters on entry, new-object semantics.
- **Static characteristic modifiers** that recompute from a counted battlefield property
  ("+1/+0 for each legendary creature you control"): legendary supertype tracking,
  control tracking, and continuous recalculation.
- **X-cost spells**: announce X, pay X generic, carry the announced X on the spell and
  through resolution.
- **"Any target"** selection (creature, player, planeswalker, battle) with per-type damage
  semantics and target-legality recheck.
- **Beginning-of-combat trigger step** and a **two-die d6 roll** primitive with shared,
  auditable randomness and "doubles" detection.
- **Per-ability, per-turn resolution counters** with a defined reset point and a defined
  identity for "this ability" (including copies).
- **Player life gain/loss** plumbing that fires life-gain events and does not double-count.

---

## 1. Grotesque Mutation

- **Name / id:** Grotesque Mutation — `83684009-f91d-4503-bdbb-181c53f394de` (BBD, common)
- **Cost / type:** `{1}{B}`; Instant; black; mana value 2
- **Keywords:** none
- **Oracle text:**

  > Target creature gets +3/+1 and gains lifelink until end of turn. (Damage dealt by the
  > creature also causes its controller to gain that much life.)

### Characteristics

- Black instant, mana value 2. Not a permanent. After it resolves it is put into its
  owner's graveyard (it has no "exile" clause). It is cast at instant timing (any time
  the caster has priority) and uses the stack.

### What must be implemented

Targeting:
- "Target creature" is **any creature on the battlefield under any player's control**,
  including the caster's and opponents'. Tokens, face-down creatures and animated
  permanents that are creatures at the moment targets are chosen are legal.
- The target is chosen as part of casting and locked in. At resolution the target is
  rechecked: if it is no longer a creature, has left the battlefield, is phased out, or
  has gained protection/shroud/hexproof from this spell (relevant for effects that add
  protection in response), the spell does not resolve and is put into its owner's
  graveyard with no effect. If there is only one target and it is illegal, the whole
  spell fizzles.

Effect (two continuous effects, both until end of turn):
- **Layer 7c** — power +3 and toughness +1. This is a single modifier to the creature;
  multiple castings of Grotesque Mutation on the same creature stack (e.g., two casts =
  +6/+2). It does not change the creature's printed characteristics, and it is applied
  after (in the same layer as) other P/T modifiers in layer 7c, ordered by timestamp.
- **Layer 6** — the creature gains the **lifelink** ability. Lifelink is a static ability
  that modifies damage the creature deals: whenever the creature deals damage (combat or
  non-combat), its controller gains that much life. Multiple instances of lifelink are
  redundant (no extra life), but the ability is still valid to grant.
- Both effects end at the same time, in the cleanup step of the current turn, whether or
  not Grotesque Mutation's card is still on the stack/graveyard. They apply to the
  specific object; if the creature changes controller, the +3/+1 and lifelink stay with
  it, and the *new* controller is the one who gains life from lifelink.

Lifelink timing:
- Only damage dealt while the creature has lifelink causes life gain. Damage it dealt
  earlier in the turn, before the spell resolved, does not retroactively gain life.
- Lifelink life gain is simultaneous with the damage event; it is not a triggered ability
  and cannot be responded to. Life gain from lifelink can itself trigger "whenever you
  gain life" abilities.

### Choices the seats must expose

- Human: choose the target creature (own or opponent's); confirm after seeing the target's
  current P/T. Casting on an opponent's creature is legal and sometimes correct.
- Bot: decide whether the pump/lifelink is worth the card and mana, and whether to
  target its own attacker (for a winning attack or to survive combat) or an opponent's
  creature (rarely). Must consider that the toughness bonus is only +1 and does not save
  a creature from lethal damage it already has marked beyond that.
- Neither seat may treat this as "target creature you control".

### Edge cases

- Target dies, is exiled, bounces, phases out, or stops being a creature before
  resolution → spell fizzles, no effect, card to graveyard.
- Target already has lifelink → still legal; gains redundant lifelink; +3/+1 still applies.
- Target is a 0/1 token → becomes 3/2 with lifelink; token still a token.
- The +1 toughness can save a creature with 1 damage marked (it survives if new
  toughness > marked damage, checked by state-based actions after resolution).
- If the creature is dealt damage in the same turn after the spell ends (cleanup), it no
  longer has lifelink and the controller gains nothing.
- If the creature has deathtouch as well, its damage is lethal regardless of amount and
  lifelink still gains life equal to the damage actually dealt.
- If a "prevent all damage" effect applies, lifelink gains life for damage actually
  dealt, not for damage prevented.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`spendMana` for `{1}{B}`; stack/target
  plumbing for a targeted instant; zone structures; `cardHasKeyword` as a detection hint.
- **Missing:**
  - A resolved **continuous-effect object** with a source, a target object, a layer and
    an "until end of turn" duration, removed together in cleanup.
  - **Layer 6 ability granting** and **layer 7c P/T modification** applied per object
    with timestamp ordering and stacking across multiple casts.
  - **Lifelink as an enforced damage modifier**, with the correct controller of the
    damage source gaining the life, firing life-gain events, and applying to non-combat
    damage too.
  - **Target legality recheck** that includes "is still a creature" and phased-out /
    protection checks.

---

## 2. Extremely Slow Zombie

- **Name / id:** Extremely Slow Zombie — `49a2f09c-60b8-4020-a4f6-f3d51600b234` (UST, common)
- **Cost / type:** `{1}{B}`; Creature — Zombie; black; 3/3; mana value 2
- **Keywords:** Last strike (Unstable/silver-bordered mechanic; the `keywords` column is
  empty, so it must be parsed from the Oracle line)
- **Oracle text:**

  > Last strike (This creature deals combat damage after creatures without last strike.)

### Characteristics

- A 3/3 black Zombie for `{1}{B}`. No other abilities. It is a silver-bordered Unstable
  card; for this application it must still be implemented exactly, including its
  non-standard keyword, because the audit target is 100% rules support rather than
  tournament legality. A format-legality flag can exclude it from constructed formats
  without changing its behavior.

### What must be implemented

Last strike, defined mechanically:
- "Last strike" is a combat keyword that creates a **third combat damage step** that
  occurs **after** the normal combat damage step (and therefore after the first-strike
  damage step). In that last-strike step, creatures with last strike that are attacking
  or blocking deal combat damage.
- Damage-step participation by keyword combination:
  - no first/double/last strike → deals damage only in the **normal** step;
  - first strike → **first** step only;
  - double strike → **first** and **normal** steps;
  - last strike → **last** step only;
  - first strike + last strike → **first** and **last** steps;
  - double strike + last strike → **first**, **normal**, and **last** steps.
- The last-strike step is entered only when there is at least one attacking or blocking
  creature with last strike (no empty extra step is needed). The step is otherwise a
  normal combat damage step: damage is assigned and dealt simultaneously among
  participating creatures, trample assigns excess, deathtouch/lifelink/infect-style
  modifiers apply, and state-based actions are checked immediately afterward.
- A creature that would deal damage in the last step but died or left combat in an
  earlier step deals no damage there. A creature that gained last strike after the
  first/normal steps can still deal damage in the last step if it is still in combat.
- Blocking relationships persist across the steps: a last-strike attacker still assigns
  its damage to the creatures blocking it (or to the player/planeswalker if unblocked).
  A blocker killed in the normal step is no longer there to be dealt damage, and a
  last-strike blocker that survived deals its damage in the last step.
- First/double strike creatures that also have or gain last strike do not "double count"
  in the normal step beyond double strike's normal allotment.

Combat participation (the rest of the card):
- A 3/3 can attack, block, be blocked, deal and receive damage; summoning sickness
  applies (no haste); it dies to lethal damage by state-based actions after any step.
- No evasion, no haste, no other abilities: the entire card's rules surface is the
  last-strike keyword plus a vanilla 3/3 body.

### Choices the seats must expose

- Human: normal attack/block decisions; must understand that this creature's damage
  lands after normal creatures, so it can die to a normal blocker before it deals damage
  (unless it has first strike). It can also be assigned as a blocker and will deal its
  damage in the last step if it survives.
- Bot: combat heuristics must use the real step order — do not treat last strike as
  first strike or as a plain 3/3. The bot must not assume it deals damage before a
  normal creature it blocks/attacks; it must account for dying before the last step and
  for the opponent's last-strike creatures.

### Edge cases

- Last strike + first strike (granted by another effect): the creature deals damage in
  both the first and last steps; if it dies in the first step it deals none in the last.
- Last strike + deathtouch: any damage it deals in the last step is lethal.
- Last strike + lifelink: life is gained when the damage is dealt in the last step.
- Last strike + trample: excess damage in the last step is assigned to the player/
  planeswalker as usual; if the blocker died in an earlier step, the attacker is
  unblocked for the last step and may assign all damage to the player.
- A creature that gains last strike after the normal step (e.g., an instant) deals
  damage in the last step only if it is still attacking/blocking.
- Two last-strike creatures block/attack each other: both deal damage simultaneously in
  the last step; lethal damage kills both.
- State-based actions are checked after the first, normal and last steps, so a creature
  at 0 toughness or with lethal damage leaves before the next step.
- The extra step only exists when a last-strike permanent participates in that combat;
  with none, no last step occurs.

### Shared primitives needed

- **Existing to reuse:** combat attack/block/damage structures in `Show.tsx`;
  `cardHasKeyword` as a detection hint (it would not recognize "last strike" unless the
  keyword matcher is generalized).
- **Missing:**
  - A **keyword enum/registry** that includes `last strike` (and first strike, double
    strike, etc.) as first-class rules keywords parsed from Oracle text.
  - A **multi-step combat damage engine** with ordering first → normal → last, per-step
    participant selection, damage assignment, trample/deathtouch/lifelink application,
    and state-based-action checks between steps.
  - Per-creature **damage-step participation** derived from the keyword combination,
    shared by attacker and blocker paths and by both seats.
  - A **format-legality** flag so silver-bordered cards can be excluded from normal
    formats while remaining fully supported in a casual/all-cards table.

---

## 3. River Hoopoe

- **Name / id:** River Hoopoe — `2aff9aa6-bc5e-476d-9dd1-1318ed521b6f` (2X2, uncommon)
- **Cost / type:** `{G}{U}`; Creature — Bird; green/blue (color identity `G,U`); 1/3;
  mana value 2
- **Keywords:** Flying
- **Oracle text:**

  > Flying
  > {3}{G}{U}: You gain 2 life and draw a card.

### Characteristics

- A 1/3 green-blue Bird with flying. It is a creature permanent; it uses the combat
  system, has summoning sickness until its controller's next turn, and can attack, block,
  and be removed by creature/artifact/enchantment removal depending on the effect.
- Flying: it can be blocked only by creatures with flying or reach, and it may itself
  block any attacking creature (flying does not restrict what a flyer can block).

### What must be implemented

Static ability — flying:
- Enforce in the blocking rules: when this creature attacks, the defending player may
  block only with creatures that have flying or reach. Reach does not let a creature
  block "as a flyer" for other purposes, but it satisfies the flying block restriction.
- Flying does not prevent River Hoopoe from blocking grounded attackers; a flyer can
  block any attacker it could otherwise block.
- Flying can be removed/granted by other effects; the check is dynamic at the moment
  blockers are declared.

Activated ability — `{3}{G}{U}: You gain 2 life and draw a card.`:
- It is an **activated ability**, not a mana ability (it produces no mana). It uses the
  stack and can be responded to. It can be activated any time its controller has
  priority (instant speed), including during combat, on opponents' turns, and in
  response to other spells/abilities.
- Cost is `{3}` generic plus one green and one blue. Pay with the controller's mana pool;
  the colors must match or be payable by any-color mana. No tap is required, so
  summoning sickness does not restrict it (it is not a `{T}` ability) and it can be used
  the turn it enters.
- Resolution is a single instruction with two parts performed in order: (1) the
  controller gains 2 life; (2) the controller draws a card.
  - Gaining life is a life-gain event and triggers "whenever you gain life" abilities.
  - Drawing takes the top card of the controller's library into hand. If the library is
    empty when the draw is attempted, the draw does nothing and the player loses the game
    as a state-based action after the ability resolves (the 2 life is still gained first).
- The ability can be activated repeatedly as long as mana is available; each activation
  is a separate stack object and resolves independently.

Combat/body:
- A 1/3 flyer; it can attack for 1, block and survive most early creatures, and dies to
  lethal damage or toughness reduction.

### Choices the seats must expose

- Human: whether to hold up `{3}{G}{U}` for the draw/life, when to activate (end of
  opponent's turn is typical, but instant speed allows response windows), and normal
  attack/block decisions for the flyer.
- Bot: value the repeatable card draw and life gain, sequence activations around the
  stack and available mana, and use flying correctly in combat. The bot must not treat
  the ability as a sorcery-speed tap ability and must not fire it into an empty library
  without accounting for the loss.

### Edge cases

- Activation when the library is empty: gain 2 life, then lose as a state-based action.
- Activation countered/stifled: the ability does not resolve; no life, no draw, mana
  already spent.
- Two activations in a row: two separate life-gain events (two "whenever you gain life"
  triggers, not one for 4).
- If the controller has an effect that replaces the draw (e.g., "if you would draw a
  card, do X instead"), the replacement applies; the life gain is unaffected.
- If River Hoopoe leaves the battlefield in response to its own activation, the ability
  still resolves (the source existing is not required for a non-targeted activated
  ability once activated).
- Flying vs. reach: a reach creature can block it; a flying creature can block it; a
  ground creature cannot.
- An effect that removes flying after blockers are declared does not retroactively
  unblock; the block is already legal/illegal based on the moment blockers were declared.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`spendMana` for `{3}{G}{U}`;
  `cardHasKeyword('Flying')` as a detection hint; `parseCardEffects` tags for `draw` and
  `gain_life`; zone/library and hand structures; life total field.
- **Missing:**
  - **Flying enforcement** in the blocker-declaration path (flying/reach check), shared
    by human and bot combat.
  - A generic **instant-speed activated ability** on the stack with priority, mana
    payment, and response windows (not a `{T}` sorcery-speed shortcut).
  - A **draw-from-empty-library loss** rule and a **life-gain event** that fires triggers
    once per life-gain instruction.
  - A **draw replacement** hook for effects that modify drawing.

---

## 4. Retrofitted Transmogrant

- **Name / id:** Retrofitted Transmogrant — `12c1b83d-710b-4680-855a-02ba1f72abf0` (MH3, common)
- **Cost / type:** `{B}`; Artifact Creature — Zombie; black; 1/1; mana value 1
- **Keywords:** none
- **Oracle text:**

  > {3}{B}: Return this card from your graveyard to the battlefield tapped with two
  > +1/+1 counters on it.

### Characteristics

- A 1/1 black artifact creature for `{B}`. It is both an artifact and a creature, so both
  artifact removal and creature removal can affect it, and it counts for both
  artifact-matters and creature-matters effects. It has no abilities while on the
  battlefield; its only ability functions while it is a card in its owner's graveyard.

### What must be implemented

Zone-restricted activated ability:
- The ability `{3}{B}: Return this card...` is an **activated ability of the card that
  functions from the graveyard**. It can be activated only while Retrofitted Transmogrant
  is in **its owner's graveyard** and its owner has priority. It cannot be activated while
  the card is on the battlefield, in hand, in exile, or in the library. (If the card is
  owned by one player but somehow in another player's graveyard — not a normal situation —
  the "your graveyard" wording means it must be in its owner's graveyard.)
- Cost is `{3}{B}`: three generic and one black, paid from the activating player's mana
  pool. There is **no tap symbol** (a card in the graveyard cannot be tapped as a cost),
  so no other permanent is tapped; the cost is purely mana.
- It is an activated ability, not a mana ability, so it uses the stack and can be
  responded to. It may be activated at instant speed.
- "This card" is a self-reference to the card in the graveyard; the ability does not
  target.

Resolution:
- On resolution, recheck that **that card is still in the graveyard**. If it is still
  there, move it from the graveyard to the battlefield under its owner's control. If it
  left the graveyard in response (exiled, returned to hand, shuffled, cast, etc.), the
  ability does nothing (no card to return); the mana is still spent.
- It enters the battlefield **tapped** (a replacement effect on entering).
- It enters with **two +1/+1 counters** on it. Two separate +1/+1 counters must be
  represented, not one numeric +2/+2, because effects that count counters, remove one
  counter, or say "the number of counters on it" must see 2. Its resulting base body is
  1/1 plus two counters = 3/3 on the battlefield.
- The permanent enters as a **new object**: it is not the same object that was in the
  graveyard, it has summoning sickness (unless it has haste, which it does not), and it
  fires "enters the battlefield" and "leaves the graveyard" triggers.
- It is an artifact creature as it enters, so "when an artifact enters" and "when a
  creature enters" triggers both fire.

Summoning sickness and reuse:
- Because it entered this turn, it cannot attack or use a `{T}` ability until its
  controller's next turn's beginning (it has no haste). It can still block.
- If it dies again, it goes back to the graveyard and the ability becomes activatable
  again. The ability can be used any number of times across the game.

### Choices the seats must expose

- Human: when to pay `{3}{B}` to rebuy the creature (e.g., as a blocker, a counter
  carrier, an artifact/creature for other effects), and whether to do it at instant speed
  before the graveyard is disturbed.
- Bot: value the recursion versus holding mana; understand that the returned creature is
  tapped and summoning-sick, and that the ability can be disrupted by exiling the card
  in response. The bot must not model it as a battlefield tap ability or as a two-counter
  single +2/+2.

### Edge cases

- Card exiled (or otherwise removed from the graveyard) in response → ability resolves
  with no effect; mana spent.
- The ability is activated twice while the card is in the graveyard: the first resolution
  moves it out; the second resolves seeing it no longer in the graveyard and does nothing.
- The card is your commander: moving it from graveyard to battlefield is normal; the
  commander state is retained (the command-zone replacement applies only when it would
  move to graveyard/exile from the battlefield).
- A replacement effect that makes permanents enter untapped ("enters the battlefield
  untapped") can override the "tapped" instruction only if worded as a replacement; the
  card's own "tapped" is a self-replacement that applies as it enters.
- Counters: if an effect doubles counters as it enters, two +1/+1 counters become four;
  requires countable counters, not a numeric bonus.
- If an effect says "creatures you control enter with an additional +1/+1 counter," the
  returned creature gets three counters total, again requiring a counter count.
- Summoning sickness: it cannot attack the turn it returns; if it has gained haste from
  another effect, it can.
- If the card is a token? It is a card, never a token; tokens cease to exist and never
  sit in a graveyard, so this is not applicable.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`spendMana` for `{3}{B}`; graveyard zone
  in `Show.tsx`; `hasSummoningSickness`; `entersTappedInfo` (as a hint only — it detects
  the Oracle phrase but is not a replacement effect).
- **Missing:**
  - **Activated abilities that function from the graveyard** (source-zone restriction per
    ability, usable at instant speed, on the stack).
  - **Self-reference resolution with a zone recheck** ("this card" still in the
    graveyard) and a **graveyard→battlefield zone change** that creates a new object.
  - An **enters-tapped replacement** and **enters-with-counters** as first-class entry
    modifications.
  - **Typed/countable counters** so "two +1/+1 counters" is two counters and interacts
    with counter-doubling/additional-counter effects.
  - **New-object semantics** (summoning sickness, enters triggers, control) for a
    permanent returned from the graveyard.

---

## 5. Celebr-8000

- **Name / id:** Celebr-8000 — `1aa7b481-9332-4140-9a46-11e4e384d8f1` (UNF, rare)
- **Cost / type:** `{5}`; Artifact Creature — Clown Robot; colorless; 3/3; mana value 5
- **Keywords:** Flying, Lifelink, Indestructible, Vigilance, Menace (the `keywords`
  column lists all five because they are printed in the ability's bullet list; none is
  printed as a static keyword on the card itself — they are only granted by the trigger)
- **Oracle text:**

  > At the beginning of combat on your turn, roll two six-sided dice. For each result of
  > 1, this creature gets +1/+1 until end of turn. For each other result, it gains the
  > indicated ability until end of turn. If you rolled doubles, it also gains double
  > strike until end of turn.
  > • 2 — menace
  > • 3 — vigilance
  > • 4 — lifelink
  > • 5 — flying
  > • 6 — indestructible

### Characteristics

- A colorless 3/3 artifact creature Clown Robot for `{5}`. Colorless is not a color; it
  has no color. As an artifact creature it is affected by both artifact and creature
  removal. It has no static abilities and no other keywords on the card — the five
  keywords in the `keywords` column belong to the trigger's granted abilities and must
  **not** be treated as printed keywords for deck-legality/color or for static checks
  before the trigger resolves.

### What must be implemented

Triggered ability — beginning of combat on your turn:
- It triggers at the **beginning of combat step on its controller's turn** ("your turn"),
  once per turn, before attackers are declared. It triggers even if Celebr-8000 is
  tapped, summoning-sick, or unable to attack. It does not trigger on opponents' turns.
- It is a normal triggered ability: it goes on the stack at the beginning of combat
  (APNAP ordering among simultaneous triggers) and can be responded to. The dice are
  rolled **as the ability resolves**, not when it triggers.
- If Celebr-8000 has left the battlefield by the time the trigger resolves, the ability
  does nothing (its source is gone). If it left and returned, it is a new object and the
  old trigger does not affect the new one.
- If the ability is countered/stifled, no roll and no grants.

Rolling:
- Roll **two independent six-sided dice** (d6 each; results 1–6). The roll must be a real
  random event with an auditable result (rng seed/log), and the **human and bot seats must
  use the same roll primitive and the same result**. "Doubles" means both dice show the
  same number (1,1 through 6,6).
- Process each die independently, in any order (the results are simultaneous in effect):
  - result **1** → this creature gets **+1/+1 until end of turn**; because it is per die,
    two 1s give +2/+2 (two separate +1/+1 modifiers, which is equivalent to +2/+2 here
    but should still stack as two effects).
  - result **2** → gains **menace** until end of turn.
  - result **3** → gains **vigilance** until end of turn.
  - result **4** → gains **lifelink** until end of turn.
  - result **5** → gains **flying** until end of turn.
  - result **6** → gains **indestructible** until end of turn.
- If the two dice are **doubles**, additionally grant **double strike until end of turn**
  (on top of whatever the individual results grant).
- Because two dice can produce the same ability (e.g., 2 and 2), the ability can be
  granted "twice"; multiple instances of menace/vigilance/lifelink/flying/indestructible
  are redundant in rules terms, but double strike is granted only once by the doubles
  clause (multiple instances of double strike are redundant anyway).
- All grants are **until end of turn**, ending in the cleanup step of the current turn
  (the turn the trigger resolved). They apply to this specific creature object.

Granted-ability semantics that must be enforced:
- **Menace**: can't be blocked except by two or more creatures (blocking requirement).
- **Vigilance**: attacking doesn't cause it to tap; it can still block.
- **Lifelink**: damage it deals causes its controller to gain that much life.
- **Flying**: can be blocked only by creatures with flying/reach.
- **Indestructible**: ignores destroy effects and lethal damage; still dies to
  toughness ≤ 0, sacrifice, and exile.
- **Double strike**: deals damage in both the first-strike and normal damage steps.

### Choices the seats must expose

- Human: none at resolution (the roll is random); decisions are normal combat decisions
  and whether to attack with the resulting creature.
- Bot: use the revealed abilities in combat planning (flying/menace/double strike change
  attacks and blocks), and roll through the shared RNG (no bot-only dice). Do not
  pre-assume abilities before the trigger resolves; do not treat the `keywords` column as
  printed abilities.

### Edge cases

- Roll 1 and 1: +2/+2 (two +1/+1 modifiers) and doubles → double strike; no other
  abilities.
- Roll 1 and 6: +1/+1 and indestructible; no doubles.
- Roll 5 and 5: flying twice (redundant) and doubles → double strike.
- Roll 2 and 4: menace and lifelink; no doubles.
- Roll 3 and 3: vigilance twice and double strike.
- The trigger happens before attackers are declared, so vigilance/flying/menace/double
  strike are active for that same combat; lifelink applies to damage that combat;
  indestructible can save it in that combat; double strike affects that combat's damage
  steps.
- If the creature already has one of the granted abilities, the grant is redundant but
  still legal.
- If the creature dies during the beginning-of-combat step in response to the trigger
  (before resolution), the ability does nothing.
- If an effect removes it from combat or taps it after the trigger, the grants remain but
  may be irrelevant.
- Indestructible + lethal damage: damage stays marked but does not destroy it; if
  indestructible is later removed in the same turn before cleanup, the marked lethal
  damage destroys it via state-based actions.
- Double strike + first-strike-granted interactions (none on this card but possible via
  other effects): a double-strike creature already deals in both first and normal steps;
  no extra step.
- If the game is a multiplayer table, "your turn" is the controller's turn only; the
  trigger fires once on that player's beginning of combat.

### Shared primitives needed

- **Existing to reuse:** `trigger-stack.ts` trigger machinery; `cardHasKeyword` for the
  granted keywords (as detection, not enforcement); conditional-effect flags; the
  artifact-creature zone handling.
- **Missing:**
  - A **beginning-of-combat trigger step** in the turn/phase engine (currently only
    upkeep/end are parsed).
  - A **two-d6 roll primitive** with shared, auditable randomness and a "doubles"
    predicate; both seats must consume the same roll.
  - **Per-die conditional effect dispatch** (1 → pump, 2–6 → ability table) and a
    **doubles bonus**.
  - **Layer 6 ability granting** and **layer 7c pumping** with "until end of turn"
    duration, per object.
  - **Enforcement** of menace, vigilance, lifelink, flying, indestructible, and double
    strike (not just text detection).
  - Correct handling that the `keywords` column reflects the ability's table and is not
    a printed-keyword source for this card.

---

## 6. Swooping Lookout

- **Name / id:** Swooping Lookout — `b62c740d-260d-4dfa-b6b3-9a1527538f89` (ONE, uncommon)
- **Cost / type:** `{W}`; Artifact Creature — Phyrexian Construct; white; 1/2; mana value 1
- **Keywords:** Flying, Vigilance
- **Oracle text:**

  > Flying, vigilance

### Characteristics

- A 1/2 white artifact creature for `{W}`. It is both an artifact and a creature, so it is
  affected by artifact and creature removal and counts for both kinds of effects. It has
  two printed static keywords and no activated or triggered abilities.

### What must be implemented

Flying:
- When it attacks, it can be blocked only by creatures with flying or reach.
- It can itself block any attacking creature it is otherwise able to block; flying does
  not restrict what a flyer may block.
- Flying is dynamic: if another effect removes flying, the restriction no longer applies
  from that moment (including during the same combat, for later blocking decisions).

Vigilance:
- Attacking does not cause it to tap. It remains untapped after being declared as an
  attacker, so it is still available to block (in a multiplayer/vigilance-relevant
  context) and is not affected by effects that care about tapped creatures because of
  attacking.
- It is still tapped/untapped normally by other effects; vigilance only removes the
  "attacking taps it" action.
- Vigilance does not grant haste or remove summoning sickness; it still cannot attack the
  turn it enters (no haste) unless another effect grants haste.
- It is a 1/2, so it can attack for 1 and block profitably against 1-power attackers.

No other abilities:
- Nothing else to resolve; the entire rules surface is the two keywords plus the
  artifact-creature body.

### Choices the seats must expose

- Human: normal attack/block decisions; must attack with it without tapping it (so it can
  still block later where relevant, e.g., multiplayer), and use flying correctly.
- Bot: in combat heuristics, treat it as a flying, vigilance 1/2 — do not tap it on
  attack and do not forget the flying block restriction. Do not treat vigilance as
  "can't be blocked" or as a pump.

### Edge cases

- Attacking with vigilance: the creature is untapped during the declare-attackers step
  and remains untapped; effects that trigger "whenever a creature becomes tapped" do not
  trigger from this attack.
- If an effect says "untap target attacking creature," it is already untapped; the effect
  is legal but does nothing for the tap state.
- If vigilance is removed before attackers are declared, attacking taps it.
- Flying vs. reach: reach blocks it; flying blocks it; ground creatures cannot.
- An effect that removes flying after blockers are declared does not invalidate the
  already-declared block.
- Artifact + creature: "destroy target artifact" and "destroy target creature" both
  work; effects that count artifacts or creatures both see it.

### Shared primitives needed

- **Existing to reuse:** `cardHasKeyword` (detection of Flying/Vigilance);
  `doesAttackTapCard` (already returns false for Vigilance); `canCreatureAttack`.
- **Missing:**
  - **Flying enforcement** in the blocker-declaration path.
  - A **vigilance-aware attack action** centralized in the combat engine so both seats
    use it (not just the helper function).
  - Dynamic **keyword add/remove** so the flying check reflects the current state at
    blockers-declared time.

---

## 7. Benalish Honor Guard

- **Name / id:** Benalish Honor Guard — `73a5ecf1-2063-4cb3-a4ab-a0601b28256a` (DOM, common)
- **Cost / type:** `{1}{W}`; Creature — Human Knight; white; 2/2; mana value 2
- **Keywords:** none
- **Oracle text:**

  > This creature gets +1/+0 for each legendary creature you control.

### Characteristics

- A 2/2 white Human Knight for `{1}{W}`. It is **not legendary** itself, so its own
  ability normally does not count it. It has no other abilities.

### What must be implemented

Static continuous ability — dynamic self-pump:
- While Benalish Honor Guard is on the battlefield, it gets **+1/+0 for each legendary
  creature its controller controls**. The count is evaluated continuously, not locked at
  any one time.
- "Legendary creature you control" means a permanent that is both **legendary** (has the
  legendary supertype) and a **creature** (currently a creature, including animated
  permanents, face-up copies of legendary creatures, and legendary tokens). Face-down
  permanents have no name/types/supertypes and are not legendary creatures. Non-creature
  legendary permanents (legendary lands, artifacts, enchantments, planeswalkers) do not
  count.
- The count includes legendaries controlled by the controller of Benalish Honor Guard at
  that moment. It excludes legendaries controlled by opponents.
- If Benalish Honor Guard itself becomes legendary (through some other effect, e.g., a
  copy effect that makes it a copy of a legendary creature, or an effect that adds the
  supertype), it counts itself.
- Power = 2 + N, toughness = 2, where N is the number of legendary creatures the
  controller controls. The bonus is in **layer 7c** (a P/T-modifying continuous effect)
  and is recalculated whenever the set of controlled legendary creatures changes
  (entering, leaving, becoming/ceasing to be a creature, becoming/ceasing to be
  legendary, changing control).
- If control of Benalish Honor Guard changes, the ability is evaluated from the new
  controller's perspective and counts the new controller's legendary creatures.
- The bonus goes away immediately when it leaves the battlefield (a static ability only
  functions on the battlefield).

Interaction with other modifiers:
- The +1/+0 per legendary is applied in the same layer as other P/T modifications
  (layer 7c); order among layer 7c effects follows timestamps/dependency. It stacks
  correctly with counters (counters are layer 7d) and with +X/+X effects.
- If the count changes mid-combat, the current power is used for damage; damage already
  dealt is not retroactively changed.

### Choices the seats must expose

- Human: normal attack/block decisions; may sequence legendary creatures to grow the
  Guard before combat; understands it doesn't count itself unless it becomes legendary.
- Bot: evaluate the dynamic power at the moment of combat/damage, not a cached value, and
  value legendary creatures accordingly. Must not count non-creature legendaries,
  face-down permanents, or opponents' legendaries, and must not count itself by default.

### Edge cases

- Zero legendary creatures you control → a vanilla 2/2 (power 2).
- One legendary creature → 3/2; two → 4/2, etc.
- A legendary creature dies or changes control → the bonus shrinks immediately.
- A legendary token (e.g., a token copy of a legendary creature) counts; tokens are not
  special beyond being permanents.
- A legendary creature that is also a Vehicle/artifact and is not currently a creature
  (not crewed) does not count until it becomes a creature.
- A face-down card is not legendary even if the physical card is a legendary creature.
- Benalish Honor Guard made legendary by an effect counts itself (so with no other
  legendaries it is 3/2, because it is one legendary creature it controls).
- Multiple Benalish Honor Guards each count the same set independently; each gets
  +1/+0 per legendary creature you control (they do not count each other unless one is
  made legendary).
- If an effect reduces toughness to 0 or less, state-based actions apply regardless of
  the power bonus.

### Shared primitives needed

- **Existing to reuse:** `getEffectiveCreaturePower` (base power only; needs extension);
  creature/permanent structures; control field.
- **Missing:**
  - **Legendary supertype tracking** on permanents and tokens, plus **creature-type
    current-state** checks (animated permanents, face-down exclusion).
  - A **dynamic static P/T modifier** evaluated on demand from a battlefield count
    (layer 7c), recomputed when legendaries enter/leave/become/stop being legendary or
    creatures, or change control.
  - A **control-aware** count ("you control") shared by both seats.
  - Correct **layer ordering** so the dynamic bonus combines with counters and other
    pumps.

---

## 8. Blaze

- **Name / id:** Blaze — `b16d0422-61ea-4039-b1c1-e590ace9156e` (BBD, uncommon)
- **Cost / type:** `{X}{R}`; Sorcery; red; mana value 1 (+X); X is chosen on cast
- **Keywords:** none
- **Oracle text:**

  > Blaze deals X damage to any target.

### Characteristics

- A red sorcery with `{X}{R}`. It is cast only at **sorcery timing**: during the
  controller's main phase, while the stack is empty. It is not a permanent; after
  resolving it goes to its owner's graveyard.

### What must be implemented

X cost:
- X is **announced as part of casting** and is the amount of generic mana paid in
  addition to `{R}`. X can be **0 or any non-negative integer** the caster can pay; there
  is no minimum. The announced X is attached to the spell object and used at resolution;
  it is not recomputed from the current board or mana pool.
- The spell's mana value on the stack is `1 + X`. When it resolves (or is countered), it
  goes to the graveyard and its mana value while in the graveyard is `1` (X is 0 in
  non-stack zones). This matters for effects that read mana value in the graveyard.
- If a cost-modification effect reduces/increases the cost, X is the announced value and
  the total paid adjusts; the effect still deals the announced X (no cost-based reduction
  of X unless the effect says so). This card has none, but the pipeline must preserve the
  announced X.

Targeting — "any target":
- "Any target" means one target chosen from: a **creature**, a **player**, a
  **planeswalker**, or a **battle** (in current rules; for older rulesets, at minimum
  creature/player/planeswalker). It cannot target a non-creature artifact, land,
  enchantment, or a card in a non-battlefield zone.
- The target is chosen as part of casting, when X is announced, and locked in. At
  resolution the target is rechecked; if it is no longer legal (creature left the
  battlefield or became a non-creature, player lost, planeswalker left, battle left), the
  spell fizzles if it has no legal target. With one target, that means no effect.
- Targeting is subject to **hexproof** ("can't be the target of spells or abilities your
  opponents control") and **protection** and **shroud**. Hexproof is relative to the
  caster: the caster may target its own hexproof permanent (hexproof only stops
  opponents), but not an opponent's hexproof permanent. Protection from red (or from the
  spell's qualities) prevents targeting by this red spell entirely; if the target has
  protection from red at cast time, it is an illegal target. If it gains protection in
  response, the target becomes illegal and the spell fizzles on resolution.
- X can be 0: the caster must still choose a legal target; the spell resolves and deals 0
  damage (which can still matter for "whenever a source deals damage" triggers only if
  damage is actually dealt — 0 damage is not damage being dealt for most purposes).

Damage resolution by target type:
- **Creature**: mark X damage on it (not reduce toughness); if marked damage ≥ toughness,
  state-based actions destroy it (unless indestructible/regeneration/protection prevents).
  Deathtouch on the source is irrelevant (the spell has none unless granted). Damage is
  dealt simultaneously as one event.
- **Player**: the player loses X life (damage to a player is life loss). This is damage,
  so damage-prevention/replacement effects and "whenever a source deals damage to you"
  triggers apply. If X = 0, no life is lost.
- **Planeswalker**: X damage is dealt to the planeswalker; that many loyalty counters are
  removed. If loyalty reaches 0, it is put into its owner's graveyard by state-based
  actions. Damage to a planeswalker is not damage to its controller.
- **Battle**: X damage removes that many defense counters; at 0 the battle is defeated and
  its controller is instructed to exile it and cast the back face (if the battle has one).
- The damage source is the spell Blaze itself; its controller is the caster, and its color
  is red. This matters for "damage from a red source," "damage from a sorcery," and
  protection/prevention.

Prevention and replacement:
- If damage is prevented (e.g., protection from red, "prevent all damage"), no damage is
  dealt and no damage triggers fire. If damage is doubled/replaced, the replacement
  applies to the X damage.
- Indestructible does not prevent damage; it prevents destruction from lethal damage.
- If the creature has protection from red, the damage is prevented (in addition to the
  targeting restriction — normally it can't even be targeted, but if protection is gained
  in response, the damage is prevented).
- If the target is a planeswalker/player with protection/hexproof not applicable to
  planeswalkers, use normal rules (hexproof can be granted to players by some effects,
  rare).

### Choices the seats must expose

- Human: choose X (including 0) and the target (creature/player/planeswalker/battle),
  with a mana-payment guard; choose at sorcery timing.
- Bot: evaluate the best X it can afford and the best target (kill a creature, finish a
  player, remove a planeswalker, or damage a battle), respecting hexproof/protection and
  sorcery timing. Must not recompute X later and must not allow X to exceed affordable
  mana.

### Edge cases

- X = 0: legal; target still required; deals 0 damage; the spell still counts as cast.
- X announced, then the target gains protection in response → fizzle, no damage.
- Target is a creature with indestructible: damage is marked but it is not destroyed;
  marked damage remains and can matter if indestructible is lost later that turn.
- Target is a planeswalker: only loyalty is affected; the controller does not lose life.
- Damage to a player is life loss and can be replaced/prevented.
- Two Blazes in one turn each carry their own X.
- If the spell is copied, the copy has the same X as the original (copies copy the
  announced value); cost was not paid for the copy.
- If the caster can't pay X (e.g., chose X too high), the cast is illegal and cannot be
  made; the interface must prevent it.
- If the target is a battle with 0 defense remaining, state-based actions defeat it before
  the spell would resolve (target illegal → fizzle) — order checked by the engine.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed` (handles `{X}` parsing as a symbol but no
  announcement/payment of X), `parseCardEffects`/`getTargetingSpec` for a damage tag (but
  they are permanent-only), damage structures in `Show.tsx`.
- **Missing:**
  - An **X-announcement and X-payment** pipeline, with X carried on the spell object and
    preserved through the stack to resolution.
  - **"Any target"** selection: creature, player, planeswalker, battle (currently
    `getTargetingSpec` is permanents-only and has no player targets).
  - **Per-target-type damage resolution**: marked damage on creatures, life loss on
    players, loyalty removal on planeswalkers, defense-counter removal on battles.
  - **Hexproof (controller-relative), protection and shroud** targeting checks, plus a
    **target-legality recheck** at resolution.
  - A **damage event** object (source, controller, color, amount, target) feeding
    prevention/replacement and damage triggers.
  - **Sorcery-timing** enforcement (`isInstantSpeed` is a hint; a real cast-timing guard
    is needed).

---

## 9. Inner-Flame Igniter

- **Name / id:** Inner-Flame Igniter — `107b3dbc-fc02-4548-90cf-844da42db13f` (MM2, common)
- **Cost / type:** `{2}{R}`; Creature — Elemental Warrior; red; 2/2; mana value 3
- **Keywords:** none
- **Oracle text:**

  > {2}{R}: Creatures you control get +1/+0 until end of turn. If this is the third time
  > this ability has resolved this turn, creatures you control gain first strike until
  > end of turn.

### Characteristics

- A 2/2 red Elemental Warrior for `{2}{R}`. It has one activated ability and no other
  abilities.

### What must be implemented

Activated ability — `{2}{R}`:
- It is an **activated ability**, not a mana ability; it uses the stack and can be
  responded to. It can be activated any time its controller has priority (instant speed),
  including during combat and on opponents' turns. No tap symbol, so summoning sickness
  does not restrict it; it can be used the turn Inner-Flame Igniter enters (as long as
  mana is available).
- Cost is `{2}` generic plus one red, paid from the controller's mana pool, each
  activation.
- The ability has **no targets**; it cannot fizzle for lack of targets. It still goes on
  the stack and can be countered/stifled.

Effect on resolution:
- **Pump (every resolution):** "Creatures you control get +1/+0 until end of turn." This
  is a **one-shot continuous effect** applied to the set of creatures the controller
  controls **at the moment the ability resolves**. The affected objects are fixed at
  that moment:
  - Creatures that are not yet on the battlefield, or that come under the controller's
    control later this turn, do **not** get the bonus.
  - Creatures controlled at resolution keep the +1/+0 until end of turn even if they
    later change controllers or the source leaves the battlefield.
  - The bonus is a **layer 7c** modification, applied per affected object; multiple
    resolutions stack (+1/+0 each, so three resolutions = +3/+0 on each creature that was
    controlled at each resolution).
  - Tokens that are creatures controlled at resolution get the bonus.
- **First strike rider (third resolution only):** "If this is the third time this ability
  has resolved this turn, creatures you control gain first strike until end of turn."
  - Maintain a **per-ability, per-turn resolution counter** for this source's ability.
    The counter increments each time this ability **resolves** (not each time it is
    activated; a countered/stifled ability does not resolve and does not count).
  - On exactly the **third** resolution this turn, additionally grant **first strike**
    until end of turn to the creatures the controller controls **at that resolution**
    (same set-capture rule as the pump). On the 4th, 5th, … resolutions the condition is
    false (it is not "the third time"), so no additional first strike is granted; the
    +1/+0 still applies each time.
  - The counter is for "this turn": it **resets at the start of each turn** (the ability
    counts resolutions within the current turn, whoever's turn it is). If the source
    leaves the battlefield and returns, it is a **new permanent/ability object** and its
    count starts over.
  - Multiple Inner-Flame Igniters each have **their own** counter; activating one does not
    advance another's count.
  - Copies of the ability: a copy is a separate ability object; for 100% support the
    engine must define whether "this ability" counts copies. The conservative,
    correctness-focused reading is that the count tracks the named ability of this source
    across its resolutions this turn; copied abilities resolve and grant the pump, but
    their relationship to "the third time this ability has resolved" must be represented
    explicitly (do not silently share one global counter across copies and distinct
    sources).

Granted-ability / pump semantics:
- **First strike** changes combat: the affected creatures deal combat damage in the
  first-strike damage step (and not in the normal step, unless they also have double
  strike). It is granted to the current set of controlled creatures and lasts until end
  of turn.
- The +1/+0 is power only; toughness is unchanged, so it does not save creatures from
  damage.
- Losing the source does not remove already-created pump/first-strike effects.

### Choices the seats must expose

- Human: how many times to activate and when (e.g., pump before combat, or hold up mana
  and pump after blockers), and whether to spend 3 mana for the third activation to reach
  the first-strike rider. Instant-speed activation windows matter.
- Bot: sequence activations to reach the third resolution when first strike is valuable,
  budget mana across the turn, and use the pump at the best combat moment. Must track the
  per-ability resolution count and the set of creatures controlled at each resolution; do
  not assume newly created/entering creatures get the pump or first strike.

### Edge cases

- Activate three times in one turn: each resolution gives +1/+0 to the then-controlled
  creatures; the third also grants first strike to the then-controlled creatures. A
  creature created after the third resolution gets nothing.
- Activate three times across different turns: the count resets each turn, so it takes
  three resolutions **in the same turn** to trigger first strike.
- The ability is countered/stifled: it does not resolve, so it does not increment the
  counter and does not grant the pump.
- The source dies between activations: already-resolved pumps persist; further activations
  are impossible (source gone).
- Source leaves and returns: new object, counter resets.
- A creature changes control after a resolution: keeps the +1/+0 and first strike it
  already received; a creature that comes under your control later does not receive a
  new bonus from past resolutions.
- A creature was not a creature at resolution (e.g., a Vehicle not crewed) → not affected;
  if it becomes a creature later this turn, it does not retroactively gain the bonus.
- First strike + double strike on the same creature: it deals damage in first and normal
  steps (double strike already covers both); first strike is redundant.
- Two Inner-Flame Igniters: counters independent; the third resolution of one does not
  grant first strike via the other.
- If the third resolution happens on an opponent's turn (the ability can be activated on
  any turn), it still counts for "this turn" and grants first strike until end of that
  turn.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`spendMana` for `{2}{R}`; the
  `trigger-stack.ts` stack (an activated ability still needs a stack object);
  `parseCardEffects` tags (not sufficient — it is text-matching and has no per-turn
  counter).
- **Missing:**
  - **Instant-speed activated abilities** on the stack with priority and mana payment.
  - A **one-shot continuous pump** with per-object application to a **set of creatures
    captured at resolution** (not a static "creatures you control" effect) and an
    "until end of turn" duration.
  - A **layer 6 first-strike grant** to the captured set, until end of turn.
  - A **per-ability, per-turn resolution counter** with a defined reset point at turn
    start, a defined identity (source object + ability), and copies handled explicitly.
  - **First-strike combat step** enforcement so the granted ability has an effect.

---

## 10. Stromgald Crusader

- **Name / id:** Stromgald Crusader — `a5baeff5-40e9-47b6-85a8-3a6548565b5f` (CSP, uncommon)
- **Cost / type:** `{B}{B}`; Creature — Zombie Knight; black; 2/1; mana value 2
- **Keywords:** Protection (specifically **protection from white**)
- **Oracle text:**

  > Protection from white
  > {B}: This creature gains flying until end of turn.
  > {B}{B}: This creature gets +1/+0 until end of turn.

### Characteristics

- A 2/1 black Zombie Knight for `{B}{B}`. It has one printed static keyword ability
  (protection from white) and two activated abilities. It is a creature permanent with
  summoning sickness until its controller's next turn.

### What must be implemented

Static ability — protection from white:
- Protection is a static ability with four separate effects (often summarized as DEBT).
  "Protection from white" means all of the following apply against **white** sources and
  objects:
  1. **Damage** — all damage that would be dealt to Stromgald Crusader by white sources is
     prevented. This includes combat damage from white creatures, damage from white
     spells/abilities, and non-combat damage from white permanents. It does not prevent
     damage from non-white sources even if they are controlled by a player whose deck is
     white.
  2. **Enchant/Equip** — white Auras and white Equipment cannot be attached to it. If a
     white Aura or Equipment is already attached and it gains protection from white (or
     the attachment becomes white), state-based actions put the Aura/Equipment off
     (the Aura is put into its owner's graveyard; the Equipment becomes unattached).
  3. **Block** — white creatures cannot block it. (Protection from white does not stop
     Stromgald Crusader from blocking a white attacker; the white attacker's damage to it
     is simply prevented by effect 1.)
  4. **Target** — it cannot be the target of white spells or white abilities. This
     applies to spells and abilities from any player, including its own controller. It
     does not stop effects that do not target (e.g., a white "destroy all creatures" or
     "each creature gets -1/-1" effect — those still affect it).
- "White" is determined by the **color of the source/spell/permanent/ability at the time
  it would apply**, not by the controller's identity. A colorless spell that deals damage
  is not stopped; a white spell is. An ability's color is the color of its source.
- Protection does not prevent **sacrifice**, **toughness reduction to 0 or less**, or
  **exile/destroy effects that do not target or deal damage** (e.g., a white "destroy all
  creatures" still destroys it; a white "exile all creatures" still exiles it).
- Protection is dynamic; if the creature loses protection (e.g., an effect removes it),
  all four effects stop applying from that moment.

Activated ability — `{B}: This creature gains flying until end of turn.`:
- Instant-speed activated ability on the stack, cost `{B}`. No tap symbol, so summoning
  sickness does not restrict it; usable any time the controller has priority.
- On resolution, this creature gains **flying** (layer 6 ability grant) until end of turn.
  Once it has flying, it can be blocked only by flying/reach and can block as a flyer.
- Multiple activations are redundant (multiple instances of flying) but each costs mana.
- It affects only this creature; it is not a targeted ability (it does nothing if the
  source has left the battlefield — the ability's source must still exist to be
  activated; if it leaves in response, the ability still resolves but the creature is a
  new/absent object — an ability that refers to "this creature" on a source that left
  does nothing).

Activated ability — `{B}{B}: This creature gets +1/+0 until end of turn.`:
- Instant-speed activated ability on the stack, cost `{B}{B}`. No tap; usable any time
  with priority, including during combat.
- On resolution, +1/+0 (layer 7c) until end of turn. Multiple activations stack
  (e.g., three = +3/+0). Power only; toughness stays 1.
- The pump does not remove or interact with protection; it is a normal P/T modification.
- Interaction with protection: the pump ability is black (its source is a black creature),
  so protection from white does not stop it from targeting/affecting itself (and in any
  case the ability does not target).

### Choices the seats must expose

- Human: when to grant flying (to attack over ground blockers or block a flyer) and when
  to pump (combat math), and whether a black activation is worth the mana; must understand
  protection prevents white damage/targeting/blocking but does not stop white "destroy
  all" effects or sacrifice.
- Bot: use protection from white when choosing targets/blocks (do not try to target it
  with white spells, do not block with white creatures, do not assign white damage to it
  expecting it to matter) and evaluate the flying/pump activations at instant speed.
  Must not treat protection as "can't be damaged/destroyed by anything."

### Edge cases

- A white creature attacks; Stromgald blocks; the white creature's damage to Stromgald is
  prevented, but Stromgald's damage to the white creature is dealt normally (unless that
  creature has protection from black, which would prevent Stromgald's damage to it).
- A white creature tries to block Stromgald: illegal; it cannot be declared as a blocker.
- A white removal spell that targets (e.g., "exile target creature") cannot target it; a
  white board wipe that does not target still affects it.
- A white Aura attached to it: illegal; if attached already when it gains protection, the
  Aura is put into its owner's graveyard by state-based actions.
- A white Equipment: cannot be attached; if already attached, it becomes unattached
  (Equipment is not destroyed).
- Damage from a white source is prevented even if the source is not a creature (white
  spell/ability). Damage from a colorless source is not prevented.
- Protection from white does not prevent damage from a white source to a *different*
  creature; only damage to the protected creature.
- If Stromgald gains flying and then an effect removes flying, it loses flying from that
  moment; the "until end of turn" duration still applies to the grant but the ability is
  gone if removed.
- Multiple +1/+0 activations stack and can be done in response to one another; the
  creature can be pumped after blockers are declared.
- If the source is destroyed in response to its own activated ability, the ability
  resolves but "this creature" no longer exists; it does nothing (the grant cannot apply
  to a new object).
- Summoning sickness: the two abilities have no tap cost and are not affected by
  summoning sickness; the creature may still be unable to attack the turn it enters.
- Protection from white and "can't be blocked by white creatures": this is a block
  restriction independent of the blocker's own abilities; a white creature with
  "can block any number of creatures" still cannot block it.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`spendMana` for `{B}` and `{B}{B}`;
  `cardHasKeyword` (detects "Protection" but does not parse the quality or enforce it);
  `parseCardEffects` (not sufficient); `doesAttackTapCard`/combat structures.
- **Missing:**
  - A full **protection implementation** with the four effects (damage prevention,
    aura/equipment attachment restriction, block restriction, targeting restriction) and
    a parsed **protection quality** (color/subtype/card type).
  - **Color-of-source** determination for spells, abilities and permanents (including
    colorless), used by protection, prevention and targeting.
  - **Damage-prevention** as a first-class replacement effect.
  - **Targeting restrictions** (protection, shroud, hexproof) checked at cast/activation
    and rechecked at resolution.
  - **Attachment legality** checks for Auras/Equipment and state-based unattach/graveyard
    handling.
  - **Instant-speed activated abilities** on the stack (flying grant, pump) with
    **layer 6 ability granting** and **layer 7c pumping** until end of turn.
