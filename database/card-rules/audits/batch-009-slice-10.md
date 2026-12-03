# Batch 9, slice 10 — rules audit (data rows 891–900)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 891–900 excluding the
  header (batch 9, slice 10).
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
| 891 | 9 | Angelic Shield | b5c268cc-891b-49df-8964-736d325b9403 | DDI, uncommon |
| 892 | 9 | Silent Assassin | ba34034a-1150-41c8-a340-543f529ae07f | MMQ, rare |
| 893 | 9 | Natural End | 84dcd314-f4d2-461e-a66e-7b1d8f141879 | M20, common |
| 894 | 9 | Akoum Hellkite | f6ba0c10-6707-40f4-8f01-387532df9958 | GN2, rare |
| 895 | 9 | Scavenger Hunt | a69b2b85-77d5-4e11-9858-c2403e49219a | UNF, uncommon |
| 896 | 9 | Viseling | 38a6105e-a67b-4805-b50c-dea404f60fac | C13, uncommon |
| 897 | 9 | Ramosian Commander | 867f5d82-71c2-455f-ab16-5a32bba46986 | MMQ, uncommon |
| 898 | 9 | Rig for War | 3edd0515-dcc4-4cb5-8b54-9c00173d8a6d | EOE, common |
| 899 | 9 | Rat of God | 7db195f6-07d9-4808-9449-250523f5b971 | UNK, rare |
| 900 | 9 | Back to Basics | 0600d6c2-0f72-4e79-a55d-1f06dffa48c2 | UMA, rare |

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (with hybrid solving), `getManaCostTotal`, `canPayMana`,
    `spendMana` — mana parsing and payment from a colored pool. No **X-cost**
    announcement/payment pipeline and no way to carry an announced X on a spell object.
  - `cardHasKeyword(card, keyword)` — matches the `keywords` column and standalone Oracle
    keyword lines. It is a **text matcher, not an enforcement engine**: it can say a card
    "has flying/vigilance" but does not restrict blockers, does not schedule damage
    steps, and knows nothing of protection, reach, first strike or indestructible.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus a single numeric
    counter value. **Only one unsigned counter number is modeled**, reused as loyalty for
    planeswalkers; there is no typed counter store, no separate +1/+1 vs -1/-1 layer, and
    no notion of "two +1/+1 counters" as two counters.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` (vigilance-aware), `isInstantSpeed`,
    `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `parsePhaseTriggers` — upkeep/end only and only for `proliferate`, `draw`,
    `gain_life`, `lose_life`, `scry`. Its header regex matches "at the beginning of
    (your|each) (upkeep|end step)" — it does **not** match "each opponent's upkeep", has
    no damage trigger kind, no "each player" triggers, no intervening-if.
  - `parseCardEffects` — a text matcher producing tagged `ParsedCardEffect[]`; **not a
    resolver**. It tags `surveil`, `create_token`, `proliferate`, `draw`, `gain_life`,
    `lose_life`, `scry`, `tutor`, `damage`, `destroy_or_exile_target`,
    `counter_spell`. It is zone-, trigger-, target- and condition-blind and does not
    handle X or player targets.
  - `getTargetingSpec(card)` — returns a targeting spec **only for instant/sorcery**
    cards, and only destroy/exile/bounce/damage against **permanents**. It has no
    "artifact or enchantment" distinction at target-choice time beyond a generic
    permanent list, no "any target" (player/planeswalker/battle) and no activated-ability
    targeting.
- `resources/js/lib/cardRules/`
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`, `mana-activation`,
    `land-search` (only Sakura-Tribe Elder / Wood Elves, basic land / Forest, sacrifice
    cost), `battlefield-entries`, `recursion-power`, `equipment`, `rhonas`, `xenagos`,
    `bloom-tender`.
  - `trigger-stack.ts` — a real triggered-ability core: `PendingTrigger`, `StackEntry`,
    `apnapOrder`, `putTriggersOnStack`, `resolveTop`, `resolveAll`. It does **not** model
    targets on triggers, intervening-if rechecks, copies, delayed triggers, replacement
    effects, or the mana-ability stack exemption.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
    There is **no Attraction deck and no junkyard**.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (on the caster only),
    `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate` and targeted
    destroy/exile/bounce/damage. No player-damage primitive, no "each player", no amass,
    no stickers/tickets.
  - `buildTokenCard` builds only a Treasure and a white 1/1 Spirit Soldier.
  - One Scry/Surveil modal and one generic tutor modal.
  - Counters are **one numeric `counters` field per permanent**, reused as loyalty for
    planeswalkers and as +1/+1 for creatures. No typed counter store, no separate -1/-1
    layer, no counter-type selection.
  - `untapAll` untaps every permanent at the untap step. There is **no per-permanent
    untap predicate and no untap-step hook** that a static effect could adjust.
  - Combat is attack-only: attackers are selected and deal damage to a chosen opponent
    (`attackingUids`, `defendAgainst` in the bot). There is **no declared-blocker state
    in the human table at all** — no blockers, no blocking creatures, no block
    declaration UI. Flyers/reach/first strike are therefore unenforced.
  - No layer system, no continuous-effect object, no "until end of turn" duration.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, a simplified combat model with
    `lifelink` on `IncomingAttacker`, and two narrow custom events (`damage_you`,
    `remove_your_permanent`). Blocking exists but is a heuristic (`defendAgainst`) with
    no blocking-creature identity retained. No stack, no priority, no triggered-ability
    machinery, no typed counters, no additional/alternative costs, no X costs, no dice,
    no protection, no stickers/tickets/Attractions, no amass.

Missing across both seats (required by at least one card in this slice):

- A **layer/continuous-effect system** with a source, a set of affected objects, a
  layer and a duration ("until end of turn"), applied per object with timestamps and
  recomputed when control, types or the battlefield change. Needed for Angelic Shield
  (layer 7c anthem), Rig for War (layers 6 and 7c) and stickers (layer 6 ability and
  base-P/T setting).
- **Keyword enforcement as rules, not text**: flying (blocker restriction), reach
  (can block flyers), first strike (a separate first combat damage step), and
  destroy-related keywords (indestructible, regeneration). Needed by Akoum Hellkite,
  Rig for War and Silent Assassin. The human table needs a real blocking model before
  any of this can be exercised.
- A **multi-step combat damage engine** with a first-strike damage step, damage
  assignment, and the rule that a creature which gains first strike after the
  first-strike step deals no combat damage that combat.
- **Typed counters** with per-type counts and the ability to put +1/+1 counters on a
  permanent (Rig for War needs none, but Rat of God's amass and Angelic Shield's
  toughness interactions do).
- **Targeted triggered abilities** (landfall, "each opponent's upkeep") that choose
  targets when put on the stack and recheck them at resolution; a target model that
  includes **players** ("any target", "that player"), not just permanents.
- **Delayed triggered abilities** anchored to a step boundary ("at end of combat"),
  including activation-time vs. trigger-time target checks and the rule that creating
  the delayed trigger after the step's trigger point defers it to the next occurrence.
- **Activated abilities with non-mana costs** — sacrifice a permanent as a cost, tap as
  a cost, and no cost — with correct stack timing, priority, and the rule that a
  sacrificed permanent's static effects vanish before the ability resolves.
  `mana-activation.ts`/`fixed-mana.ts` only cover mana abilities.
- A **search-and-put-onto-the-battlefield tutor** with an arbitrary filter (subtype +
  mana value), choose/fail-to-find, mandatory shuffle, and non-cast entry semantics
  (ETB/replacement effects, Auras, legends, loyalty, summoning sickness). `land-search`
  is hard-coded to two cards and basic lands.
- The **amass** keyword action with Army creation/selection, +1/+1 counters, subtype
  addition, and X = 0 behavior.
- **"Nonbasic" land classification** (basic supertype) plus a per-permanent untap-step
  predicate. `land-search.isBasicLandCard` is the only place a basic/nonbasic test is
  approximated today.
- A **shared random-choice primitive** (one of three named options) and a **d6 roll**
  primitive, both auditable and identical for human and bot.
- **Attraction infrastructure**: an Attraction deck, the **junkyard** zone, printed
  lights, "open an Attraction", the built-in precombat-main roll to visit, visit
  triggers, and "claim the prize" (the Prize paragraph is part of the visit ability).
- **Ticket counters** (a per-player resource) and **sticker sheets/placement** (name,
  art, ability, power/toughness), including ticket costs, "you own", the public-zone
  persistence rule and removal on hand/library.
- A **real-time ten-second timer inside resolution**, with a defined timeout outcome and
  an art-tag/adjudication model for "a card with the chosen item in its art"; otherwise
  Scavenger Hunt cannot be resolved deterministically or fairly.
- **Player damage/life-loss plumbing** (Viseling) that fires damage and life-change
  events, plus "each opponent's upkeep" enumeration.
- **Kindred card type** recognition ("Kindred Sorcery — Rat") and subtype checks that
  include changeling.
- **Mana value in a hidden zone** (front face for modal DFCs, combined for split cards,
  0 for X spells off the stack) for Ramosian Commander's filter.
- **Replacement effects** for destroy (indestructible, regeneration shields, "would be
  destroyed → exile instead"), because several cards destroy and must not shorten that
  to "remove from battlefield".

---

## 1. Angelic Shield

- **Name / id:** Angelic Shield — `b5c268cc-891b-49df-8964-736d325b9403` (DDI, uncommon, #27)
- **Cost / type:** `{W}{U}`; Enchantment; white and blue; mana value 2
- **Oracle text:**

  > Creatures you control get +0/+1.
  > Sacrifice this enchantment: Return target creature to its owner's hand.

### Characteristics

- A noncreature enchantment, mana value 2, colors white and blue, no P/T. It is a
  permanent; it uses the stack when cast and enters the battlefield on resolution. It
  has two abilities: one static continuous ability and one activated ability.

### What must be implemented

Static ability — "Creatures you control get +0/+1":
- A **layer 7c** continuous effect. It applies to every creature controlled by Angelic
  Shield's controller, including creatures that enter later, tokens, animated permanents
  that are currently creatures, and creatures whose control changes to that player.
  It does not apply to noncreatures (uncrewed Vehicles, plain artifacts/enchantments),
  and it does not apply to itself (it is not a creature).
- "You control" is evaluated continuously. If control of the Shield changes, the set
  changes with it; if a creature changes controller, it gains or loses the bonus
  immediately. If the Shield leaves the battlefield, the bonus ends immediately.
- Multiple copies each apply separately, so two Shields give +0/+2. This is not a
  "redundant" static ability; each is an independent continuous effect.
- Layer ordering: the +0/+1 applies after effects that set base P/T (layer 7b) and
  before effects that switch power and toughness (layer 7d). A 1/1 with the Shield is
  1/2; if a switch effect applies, it becomes 2/1. Timestamp order matters against other
  layer-7c effects only for effects that depend on order (none here, since it is a flat
  modifier).
- Toughness-only growth means the bonus can keep a 0-toughness creature alive and can
  save a creature whose marked damage is exactly its printed toughness: state-based
  actions are checked with the bonus applied.

Activated ability — "Sacrifice this enchantment: Return target creature to its owner's hand":
- Cost: **sacrifice Angelic Shield**. This is a cost, paid during activation before the
  ability is put on the stack; the Shield is already in the graveyard when opponents can
  respond. There is no mana or tap cost. It is an activated ability usable at
  instant speed (any time its controller has priority).
- Target: **any creature** on the battlefield, under any player's control, including the
  activator's own. The target is chosen at activation and rechecked at resolution. A
  target that has left the battlefield or stopped being a creature makes the ability not
  resolve.
- Effect: return the target to **its owner's hand**, not its controller's hand. If the
  target is a token, it ceases to exist instead (tokens cannot exist in a hand). If the
  target is a card owned by another player (e.g., a stolen permanent), it goes to that
  owner's hand. A commander returned to hand goes to hand (the command-zone replacement
  does not apply).
- Protection matters at targeting: Angelic Shield is a white and blue source, so a
  creature with protection from white or from blue cannot be targeted by this ability at
  all. (Abilities are not colored, but protection from a color stops targeting by
  abilities from sources of that color.)

### Choices the seats must expose

- Human: whether to sacrifice the Shield now (it is a one-shot, and sacrificing it also
  removes its +0/+1 immediately), and which creature to return (own or opponent's).
- Bot: value the trade — bounce an opponent's best creature versus keep the anthem;
  targeting its own creature is legal but almost always wrong.
- Neither seat may treat the ability as "target creature you control", and neither may
  apply the bounce before the sacrifice.

### Edge cases

- **Sacrifice-as-cost timing:** activating the ability removes the +0/+1 before the
  ability resolves. If the target (or any other creature) was only surviving because of
  the +1 toughness — e.g., a 1/1 with one damage marked, or a 0/1 — it dies to
  state-based actions before the bounce resolves. If the dead creature was the target,
  the ability then fails to resolve and nothing is returned. This is the single most
  important interaction on the card.
- Target is a token → it ceases to exist; nothing is put into a hand.
- Target is a double-faced or modal card → the card goes to hand; it is not "transformed"
  by the bounce.
- Target is a land that is also a creature (animated land/manland) → legal; the land card
  goes to hand.
- Target is a Vehicle that is currently a creature (crewed) → legal; the Vehicle card
  goes to hand; the crewing creatures are unaffected.
- Target is a creature with protection from white or blue → illegal target.
- Target is a creature with hexproof/shroud → illegal target (the ability targets).
- Target is a creature with ward → ward triggers when targeted; the activator may pay or
  the ability is countered; if countered, no bounce and the Shield is already sacrificed.
- The Shield is destroyed by an opponent before activation → cannot activate.
- If the Shield is not on the battlefield when the ability would resolve (impossible via
  the cost path, but possible with a copy/trigger) → no sacrifice, no bounce.
- If the target leaves the battlefield in response (another bounce/destroy) → fizzle.
- If a creature changes controller after the Shield's controller activates, the Shield's
  bonus follows the Shield's controller, not the creature's controller.
- Two Shields: sacrificing one leaves the other's +0/+1 active for the bounce resolution.
- If the Shield's controller changes after activation, the ability still resolves for the
  activating player (the ability is controlled by the player who activated it).
- If a "can't be sacrificed" effect applies to the Shield, the ability cannot be
  activated.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`spendMana` for `{W}{U}`; zone models;
  `isPermanentCard`; `cardHasKeyword` only as a hint.
- **Missing:**
  - A layer-7c continuous anthem with control tracking, source binding and immediate
    termination when the source leaves.
  - Sacrifice-as-cost in an activated-ability transaction, with the stack window between
    cost payment and resolution and state-based-action checks in between.
  - A bounce resolver that uses **owner**, not controller, and turns tokens into
    "cease to exist".
  - Target legality including "is still a creature" and protection-from-source-color.

---

## 2. Silent Assassin

- **Name / id:** Silent Assassin — `ba34034a-1150-41c8-a340-543f529ae07f` (MMQ, rare, #160)
- **Cost / type:** `{B}{B}`; Creature — Human Mercenary Assassin; black; 2/1; mana value 2
- **Keywords:** none
- **Oracle text:**

  > {3}{B}: Destroy target blocking creature at end of combat.

### Characteristics

- A 2/1 black Human Mercenary Assassin for `{B}{B}`. No static or triggered abilities.
  Its only ability is activated, with a mana cost and no tap cost. It is a normal
  creature in combat (can attack, block, be blocked, die).

### What must be implemented

Activated ability — "{3}{B}: Destroy target blocking creature at end of combat.":
- Cost: `{3}{B}` only. **No tap, no sacrifice, no life.** The Assassin can be tapped,
  attacking or blocking and still activate it, and can activate it more than once per
  turn if mana allows. Summoning sickness is irrelevant because there is no `{T}` in the
  cost.
- Timing: an activated ability usable any time the activator has priority, at instant
  speed. Despite the wording, the ability itself is not restricted to combat; the
  **target restriction** restricts it: there must be a legal "blocking creature" to
  target, which in practice means during combat after blockers are declared.
- Target: **target blocking creature** — any creature that is currently blocking (has
  been declared as a blocker this combat), controlled by any player, including the
  activator's own. An attacking creature is not a legal target; a creature that is
  merely tapped or untapped is not a legal target; a creature that blocked earlier but
  has since left the battlefield is not. A creature that was declared a blocker remains
  "blocking" for the rest of the combat even if the attacker it blocked has left combat;
  that status is what the target check uses.
- Resolution of the activated ability: it targets and rechecks the target at resolution.
  If the target is no longer a blocking creature on the battlefield at resolution, the
  ability does not resolve and **no delayed trigger is created**.
- Effect: the ability creates a **delayed triggered ability** that triggers "at end of
  combat" (the beginning of the end of combat step) and destroys that same object then.
  The destruction is not part of the activated ability's resolution.
- The delayed trigger does not re-target. It refers to the specific object. If that
  object has left the battlefield, the trigger does nothing. If the object left and
  returned, the returned permanent is a new object and is **not** destroyed.
- Destroying at end of combat is a normal destroy: it can be replaced by regeneration
  (the card does not say "can't be regenerated"), is prevented by indestructible, and
  can be replaced by "would be destroyed → exile instead".
- Protection is irrelevant at the destruction step because the delayed trigger does not
  target; a creature that gains protection or hexproof after being targeted is still
  destroyed (protection does not stop a non-targeted destroy).
- If the ability is activated **during the end of combat step**, the end-of-combat
  trigger point has already passed, so the delayed trigger is created too late to trigger
  in that step. Per the card's ruling, it destroys the creature at the beginning of the
  **next** end of combat step, which may be in a later turn. It does not destroy
  immediately.
- The delayed trigger exists independently of Silent Assassin; it still triggers if
  Silent Assassin has left the battlefield.

### Choices the seats must expose

- Human: whether to spend `{3}{B}` and which blocking creature to target; whether to
  target an opponent's blocker or (rarely) their own; whether to activate before or
  after combat damage in the same combat.
- Bot: evaluate the mana against the blocker's value; account for the delay (the
  creature still blocks and deals damage this combat) and for regeneration/indestructible.
- The bot must not model this as an immediate destroy and must not let the human seat
  activate it with no blocking creature (the human table currently has no blockers, so
  the ability has no legal target there until blocking exists).

### Edge cases

- No creatures are blocking → cannot activate (no legal target).
- The target stops being a blocking creature before the ability resolves (combat ends, it
  leaves the battlefield, it is removed from combat) → ability fizzles, no delayed
  trigger.
- The target leaves the battlefield after the ability resolves but before end of combat
  → the delayed trigger does nothing.
- The target is destroyed earlier → the delayed trigger does nothing.
- The target regenerates at the delayed trigger → regeneration replaces the destroy
  (tapped, removed from combat, damage removed). The card does not prohibit it.
- The target is indestructible → the delayed trigger's destroy does nothing.
- Multiple activations on the same creature → multiple delayed triggers, only the first
  destroy matters; the rest do nothing.
- Activated during the end of combat step → deferred to the next end of combat step,
  possibly a later turn (official ruling).
- The creature gains protection/hexproof after being targeted → still destroyed (the
  delayed trigger is non-targeted).
- Silent Assassin dies in response → the delayed trigger still resolves.
- The target is a token → destroyed and ceases to exist.
- The target is a blocking creature that is also a commander → goes to the command zone
  instead of the graveyard if its owner chooses.
- The target is a creature with "can't be destroyed" → survives.
- A replacement effect exiles it instead of destroying it → exiled.
- "Blocking" status edge: a creature that is blocking a creature that left combat is
  still a legal target (it is still a blocking creature); a creature that was simply
  declared an attacker is not.

### Shared primitives needed

- **Existing to reuse:** mana payment for `{3}{B}`; `isInstantSpeed`; the trigger-stack
  core for placing a triggered ability (once delayed triggers exist in it).
- **Missing:**
  - A **combat state model with declared blockers** and a retained "blocking" flag for
    the rest of the combat; the human table has none.
  - **Delayed triggered abilities** anchored to "at end of combat", with the
    "created after the trigger point → next occurrence" rule.
  - Activated abilities with only mana costs and no tap restriction, and repeated
    activation.
  - Destroy resolution with regeneration/indestructible/exile-replacement, and
    non-targeted-object tracking by object identity (not by name or zone slot).

---

## 3. Natural End

- **Name / id:** Natural End — `84dcd314-f4d2-461e-a66e-7b1d8f141879` (M20, common, #183)
- **Cost / type:** `{2}{G}`; Instant; green; mana value 3
- **Keywords:** none
- **Oracle text:**

  > Destroy target artifact or enchantment. You gain 3 life.

### Characteristics

- A green instant, mana value 3, not a permanent. It resolves on the stack at instant
  timing and goes to the graveyard. One target, then a separate life-gain instruction.

### What must be implemented

Targeting — "target artifact or enchantment":
- One target, controlled by any player, including the caster.
- Legal: any artifact permanent (including artifact creatures, Equipment, Vehicles,
  Treasure and other artifact tokens, and **artifact lands** such as Darksteel Citadel or
  Seat of the Synod), any enchantment permanent (including enchantment creatures, Auras,
  Sagas, Shrines, and **enchantment lands** such as Urza's Saga), and any permanent that
  is both.
- Illegal: creatures that are neither artifacts nor enchantments, lands that are neither
  artifact nor enchantment, nonpermanents, players, and permanents with hexproof/shroud
  from the caster's perspective.
- Target is locked at casting and rechecked at resolution. If it is no longer an artifact
  or enchantment, or has left the battlefield, the spell does not resolve and there is
  **no life gain**.

Effect — destroy, then gain 3 life:
- Destroy the target. This is a normal destroy: indestructible prevents it;
  "regeneration" can replace it if the permanent can regenerate; "would be destroyed →
  exile instead" applies. **The life gain is not contingent on the destruction
  succeeding**: if the target is indestructible or regenerates, the spell still resolves
  and the caster still gains 3 life.
- "You" = Natural End's controller. The life gain is independent of the destroyed
  permanent's controller. The controller of the target losing their permanent is
  irrelevant to who gains life.
- Life gain happens after the destroy instruction, in the same resolution. It fires
  "whenever you gain life" triggers. It is life gain, not lifelink, and cannot be
  prevented by damage-prevention effects.
- If the spell is countered (including by ward on the target, if the cost is not paid, or
  by a counterspell), no destruction and no life gain.
- Destroying the permanent triggers "dies"/"is destroyed" and any leaves-the-battlefield
  triggers. If the target is an Aura, only the Aura is destroyed; the permanent it was
  attached to remains. If the target is an artifact creature enchanted by an Aura, the
  Aura is put into the graveyard by state-based actions after the creature leaves.

### Choices the seats must expose

- Human: which artifact or enchantment to destroy (opponent's or, rarely, own for value),
  and whether the 3 life matters enough to cast now.
- Bot: score the target by type and value; account for indestructible/regeneration (the
  3 life is still gained), and for artifact lands/enchantment lands as legal targets.
- Neither seat may restrict the target to "nonland" or "creature"; artifact and
  enchantment lands are legal.

### Edge cases

- Target is an **artifact land** → destroyed and put into the graveyard; the caster gains
  3 life.
- Target is an **enchantment land** (e.g., Urza's Saga) → legal; destroyed; the Saga's
  chapter abilities stop; gain 3 life.
- Target is both artifact and enchantment → one target, one destroy, gain 3 life.
- Target is indestructible → not destroyed; gain 3 life.
- Target has a regeneration shield → regeneration replaces the destroy; gain 3 life.
- Target is a token → destroyed and ceases to exist; gain 3 life.
- Target has hexproof/shroud → illegal target.
- Target gains hexproof/shroud/protection after being targeted → already targeted, so the
  spell still resolves; hexproof does not retroactively remove a target. Protection from
  green does not prevent a non-damage destroy; the artifact/enchantment is still
  destroyed.
- Target has ward → ward triggers on targeting; if the caster does not pay, Natural End is
  countered and no life is gained.
- Target leaves the battlefield in response (sacrificed, bounced) → spell fizzles, no
  life.
- Target stops being an artifact/enchantment in response (type-changing effect) → spell
  fizzles, no life.
- Target is an Aura → only the Aura is destroyed.
- Target is an Equipment → destroyed; any creature it was attached to is unaffected
  (equipment is unattached first).
- Target is a Vehicle that is not currently a creature → still an artifact; legal.
- If the target is a permanent with "if this would be destroyed, exile it instead" →
  exiled; gain 3 life.
- If a "can't gain life" effect applies to the caster → the 3 life is not gained, but the
  destroy still happens.
- If the target is a commander → its owner may put it in the command zone instead of the
  graveyard; gain 3 life.
- If the target is a double-faced card → the card goes to the graveyard (front face up);
  gain 3 life.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`spendMana` for `{2}{G}`; `isInstantSpeed`;
  `getTargetingSpec`'s destroy path (but it must be widened to artifact-or-enchantment
  and to include artifact/enchantment lands).
- **Missing:**
  - A target filter by **card type** (artifact, enchantment, both) that includes land
    permanents with those types.
  - A destroy resolver with indestructible/regeneration/replacement hooks and a separate
    "gain life" step that is not conditional on the destroy succeeding.
  - Ward/hexproof/protection checks at target selection, and target recheck at resolution.
  - Life-gain events.

---

## 4. Akoum Hellkite

- **Name / id:** Akoum Hellkite — `f6ba0c10-6707-40f4-8f01-387532df9958` (GN2, rare, #36)
- **Cost / type:** `{4}{R}{R}`; Creature — Dragon; red; 4/4; mana value 6
- **Keywords:** Flying, Landfall
- **Oracle text:**

  > Flying
  > Landfall — Whenever a land you control enters, this creature deals 1 damage to any target. If that land is a Mountain, this creature deals 2 damage instead.

### Characteristics

- A 4/4 red Dragon for `{4}{R}{R}`. Flying is a static evasion ability. Landfall is a
  triggered ability that fires on land entries. It is a normal creature in combat.

### What must be implemented

Flying:
- A rules-enforced evasion ability: a creature with flying can be blocked only by
  creatures with flying or reach. The human and bot combat resolvers must enforce this,
  not merely display the keyword. A creature that gains flying/loses flying during combat
  is checked at the appropriate time (block declaration legality).

Landfall trigger — "Whenever a land you control enters":
- Triggers whenever a land enters the battlefield **under Akoum Hellkite's controller's
  control** (the "you" is the Hellkite's controller at the time the land enters). This
  includes lands played, lands put onto the battlefield by spells/abilities, land tokens,
  lands entering from any zone, and lands entering on any player's turn.
- It triggers once **per land** that enters. If multiple lands enter simultaneously, each
  entry is a separate trigger; each trigger gets its own target.
- It does **not** trigger when a permanent already on the battlefield becomes a land; it
  triggers only on entering the battlefield.
- The trigger is mandatory; it goes on the stack like any triggered ability and can be
  responded to. If the Hellkite leaves the battlefield before the trigger resolves, the
  trigger still resolves and deals damage (the ability exists independently; use the
  source's last known information for the source's characteristics).
- The trigger targets **any target**: a player, a creature, a planeswalker, or a battle.
  ("Any target" is the full set; the app must expose player targets and planeswalker/
  battle targets, not only creatures.) Target is chosen when the trigger is put on the
  stack and rechecked at resolution; an illegal sole target means the trigger does
  nothing.
- Damage amount: **1**, or **2** if the land that caused the trigger is a Mountain. The
  check is made at resolution on that specific land:
  - If the land is still on the battlefield, use its current characteristics. A land with
    the Mountain subtype (basic Mountain, Snow-Covered Mountain, Steam Vents, Stomping
    Ground, a land made a Mountain by Blood Moon, etc.) means 2.
  - If the land has left the battlefield, use its last known information (it was a
    Mountain at the time it last existed if it had the subtype then).
  - A land that was not a Mountain when it entered but becomes one before resolution is a
    Mountain at resolution, so 2 damage. A land that was a Mountain when it entered but
    stops being one before resolution is not a Mountain at resolution, so 1 damage.
- Damage is dealt by Akoum Hellkite (noncombat damage). It is affected by any
  damage-modifying or damage-triggering effects on the Hellkite (deathtouch/lifelink/infect
  if granted, damage prevention, "whenever a creature you control deals damage").
- Damage to a player causes life loss and fires damage events; damage to a planeswalker
  removes that much loyalty; damage to a battle removes that many defense counters.
- If the sole target is illegal at resolution, no damage is dealt.
- If the Hellkite is no longer on the battlefield at resolution, the damage is still
  dealt (the trigger is on the stack); use LKI where the source's characteristics matter.

### Choices the seats must expose

- Human: choose the target for every landfall trigger (face damage, kill a creature,
  finish a planeswalker), and choose whether to play/sequence lands to maximize triggers.
- Bot: must trigger landfall on its own land drops and on lands put onto the battlefield
  by its other effects; choose targets by value; account for the 1-vs-2 Mountain split.
- Neither seat may skip the trigger (it is not "may") or target only creatures.

### Edge cases

- Multiple lands enter at once → one trigger per land, each with a separately chosen
  target; put them on the stack in the controller's chosen order.
- A land enters during an opponent's turn (e.g., via an effect that puts a land onto the
  battlefield under the Hellkite controller's control) → it still triggers.
- The land is a Mountain subtype but not named Mountain → 2 damage.
- The land is named Mountain but somehow lost the subtype → 1 damage (the check is the
  subtype, not the name).
- The land left the battlefield before resolution → LKI; if it was a Mountain, 2.
- The land changed type before resolution → current characteristics.
- The land is a token → it is a land and triggers; if it is a Mountain token, 2.
- The land enters face down / as a nonland (e.g., a manifested card is not a land) → no
  landfall trigger for a land entry it is not.
- The Hellkite is destroyed in response to its own trigger → the trigger still deals
  damage.
- The target is a creature that dies in response → trigger fizzles (if it was the only
  target).
- The target is a player with protection from red (rare) → damage is prevented.
- The target is a creature with protection from red → damage from the red Hellkite is
  prevented.
- The Hellkite has deathtouch granted → 1 damage is lethal to a creature; the Mountain
  path is 2 but deathtouch already makes 1 lethal.
- The Hellkite has lifelink granted → its controller gains life equal to the damage
  actually dealt.
- The Hellkite has infect granted → damage to a player is in poison counters instead of
  life loss.
- If a damage-prevention effect applies, the damage actually dealt is what triggers
  damage events and lifelink.
- If the target is a battle, damage removes defense counters; if it is a planeswalker,
  loyalty.
- If the land enters and the trigger is countered (e.g., by a "counter target triggered
  ability" effect), no damage.
- If the land is a Mountain only because of a continuous effect that ends before
  resolution, 1 damage.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`spendMana` for `{4}{R}{R}`; creature
  stats; `cardHasKeyword` as a flying hint only.
- **Missing:**
  - Rules-enforced **flying** in both combat resolvers, including block legality.
  - A **land-enters trigger source** that enumerates each entering land separately and
    binds the trigger to that object identity.
  - **Targeted triggered abilities** with "any target" (player/creature/planeswalker/
    battle) and resolution rechecks.
  - **Mountain subtype** lookup and **last-known-information** for a departed object.
  - Damage from a triggered ability, with source-LKI when the source has left, and the
    full damage-event/life-loss pipeline (player damage is not modeled today).
  - Noncombat damage to players, planeswalkers and battles in both seats.

---

## 5. Scavenger Hunt

- **Name / id:** Scavenger Hunt — `a69b2b85-77d5-4e11-9858-c2403e49219a` (UNF, uncommon, #226a)
- **Cost / type:** no mana cost (`""`); Artifact — Attraction; colorless; mana value 0
- **Keywords:** Open an Attraction
- **Oracle text:**

  > Visit — Choose "a humanoid animal or alien," "food," or "horns and tusks" at random. You have ten seconds to search your library and reveal a card with the chosen item in its art. If you do, claim the prize! Then shuffle.
  > Prize — You get {TK}{TK}, then you may put a sticker on a nonland permanent you own. Sacrifice Scavenger Hunt and open an Attraction.

### Characteristics

- A colorless artifact with the **Attraction** subtype, no mana cost, mana value 0. It is
  never cast from hand: Attractions live in a separate **Attraction deck** and are put
  onto the battlefield by "open an Attraction". Its printed **lights are 2, 3 and 6**.
- It has a **Visit** ability and a **Prize** paragraph. Per the Attraction rules, the
  Prize text is part of the Visit ability: "claim the prize" means perform the actions
  after the "Prize —" dash.
- Attraction permanents that leave the battlefield for a zone other than exile go to the
  **junkyard**, not the graveyard.

### What must be implemented

Attraction infrastructure (rules, not card-specific):
- An **Attraction deck** per player (separate from the library; in Constructed it is a
  ten-card singleton deck; in Limited it is the opened Attractions; this app needs a
  deck/format flag). It starts the game outside the library.
- **Open an Attraction**: put the top card of the controller's Attraction deck onto the
  battlefield face up. If the Attraction deck is empty, nothing happens.
- **Lights**: each Attraction has six numbered lights, 1–6, some lit. Scavenger Hunt's
  lit numbers are 2, 3 and 6. (1 is never lit and 6 is always lit on Attractions
  generally.)
- **Roll to visit**: at the beginning of each player's **precombat main phase**, if that
  player controls one or more Attractions, that player rolls one six-sided die as a
  turn-based action (it does not use the stack). Each Attraction that player controls
  whose lit number matches the result is **visited**, and its Visit ability triggers.
  Only this special roll (or an effect that explicitly says "roll to visit your
  Attractions") causes visits; ordinary die rolls from other spells/abilities do not.
- **Visit** is a keyword ability: "Whenever you roll to visit your Attractions, if the
  result is a number lit on this Attraction, [effect]." Visit abilities are mandatory
  triggered abilities; if several trigger at once, their controller chooses the order.
- **Junkyard**: Attractions that leave the battlefield go there (unless exiled).
- **Claim the prize**: perform the actions in the Prize paragraph, then (for this card)
  sacrifice it and open a replacement Attraction. Only Attractions whose Visit ability
  says "claim the prize" can do so.

Visit ability (this card):
- On resolution, choose one of three named categories **at random**: "a humanoid animal or
  alien", "food", or "horns and tusks". The randomness must be shared and auditable
  (a seeded/visible RNG, not a client-only guess), and the opponent must see the result.
- The controller then has **ten seconds** to search their library and reveal a card whose
  **art** contains the chosen item. This is a real-world, art-dependent condition:
  - The app needs a **ten-second timer that runs during the resolution** of the visit
    ability (not a priority clock), with a defined timeout outcome. If the timer expires
    before a reveal, the controller has not revealed a card and does not claim the prize.
  - The search must use the real library and the reveal must be public. The revealed card
    stays in the library (it is revealed, not moved), then the library is shuffled.
  - "Item in its art" is not structured data: the catalog stores only image URLs. The
    engine needs either an **art-tag dataset** or a human/opponent **adjudication** step.
    Both seats must use the same rule; the bot may not get a private oracle.
    - For the bot, define a deterministic policy over the same art tags (e.g., the bot
      "finds" a card if a tagged match exists and its search policy selects it; otherwise
      it fails). It must be the same resolver the human uses, not a separate bot rule.
  - The category matching is subjective by design (an outside person may decide in
    paper); the digital implementation must define who adjudicates and record the result.
- "If you do, claim the prize!": only a successful reveal claims the prize. Then shuffle
  the library. Searching a library is followed by a shuffle regardless of whether a card
  was revealed.
- If the controller does not reveal a matching card (including timeout), no prize, no
  sacrifice, no open; Scavenger Hunt stays on the battlefield for future visits.

Prize (performed only when the prize is claimed, as part of the same visit resolution):
- **You get {TK}{TK}**: the controller gains **two ticket counters** (a per-player
  resource). Tickets persist and are spent to pay the ticket costs of stickers.
- **Then you may put a sticker on a nonland permanent you own**: optional. Choose a
  nonland permanent you own (on the battlefield; not a land) and a sticker from one of
  your sticker sheets:
  - Name sticker: changes the card's name by inserting words (does not replace the old
    name). Art sticker: cosmetic except in acorn games. Ability sticker: adds abilities
    and never removes text (layer 6). Power/toughness sticker: **sets base power and
    toughness**, overriding printed values; the most recent sticker applies.
  - Ability and P/T stickers have **ticket costs** paid from the controller's ticket
    counters; name/art stickers are free. The two tickets from this prize can pay part or
    all of a sticker's cost.
  - You may place stickers only on cards you own. Stickers stay on cards in public zones
    and are removed if the card goes to a hand or library; removed stickers return to
    their sheet.
  - Sticker-sheet access limits (three sheets per game; Constructed uses ten unique
    sheets with three chosen at random before the game; Limited uses up to three from
    opened sheets) must be modeled or explicitly flagged.
- **Sacrifice Scavenger Hunt and open an Attraction**: mandatory, part of the prize. The
  sacrifice puts Scavenger Hunt into the **junkyard** (not the graveyard); then the
  controller opens an Attraction (top of their Attraction deck onto the battlefield face
  up; nothing if the deck is empty). This happens even if the controller declined the
  optional sticker.

### Choices the seats must expose

- Human: whether to spend the ten seconds searching (and what to reveal), which sticker
  to apply (if any), which nonland permanent to sticker, and (implicitly) the random
  category outcome.
- Bot: the same decisions through the shared resolver — it must attempt the art match
  using the shared art tags/policy, decide whether to sticker, and pick the permanent.
  The bot may not simply skip the minigame or be given a free success.
- Both seats must see the random category and the ten-second countdown.

### Edge cases

- No matching card is revealed within ten seconds → no prize, no sacrifice, no open;
  shuffle and keep the Attraction.
- The timer expires mid-search → treated as no reveal.
- The library is empty → cannot reveal; no prize; shuffle.
- The revealed card is a double-faced card with art on one face → adjudication must
  define which face's art counts; the card stays in the library.
- The card is revealed and then the library is shuffled → the revealed card's identity
  is public but its position is randomized.
- The Attraction is destroyed in response to the visit trigger → the trigger still
  resolves (it is on the stack). The random pick, search and prize still happen; the
  "sacrifice Scavenger Hunt" instruction cannot be performed (it is no longer on the
  battlefield), but "open an Attraction" still happens. Do as much as possible.
- The Attraction deck is empty when the prize tells you to open → nothing happens; the
  sacrifice still happened.
- The controller declines the sticker → the sacrifice and open still happen.
- The controller stickers Scavenger Hunt itself, then it is sacrificed → the sticker goes
  with the card to the junkyard.
- Two Attractions are visited by one roll → both visit triggers go on the stack; their
  controller chooses the order.
- The roll happens at precombat main; an Attraction that enters later in the turn is not
  visited that turn.
- A player controls no Attractions at the beginning of their precombat main → no roll.
- An ordinary d6 roll from another card does not cause a visit.
- Control of an Attraction changes → the new controller rolls for it at their next
  precombat main; the old controller no longer does.
- A Visit ability is mandatory; the controller cannot decline the visit, but can fail to
  find/reveal.
- The Attraction would leave the battlefield to a hand/library (bounce) → the Attraction
  goes to the junkyard? Attraction-specific rule: if it leaves for a zone other than
  exile, it goes to the junkyard instead; a bounce to hand is replaced by the junkyard.
- The Attraction is exiled → it goes to exile, not the junkyard.
- Silver-bordered/acorn or format legality: Attractions and stickers are not legal in
  ordinary constructed formats; a format-legality flag may exclude the card, but if it is
  in the game it must behave exactly as above.
- Ten-second timer interaction with priority: the timer runs during resolution, not as a
  priority clock; no player gets priority during the search.
- The random choice must not be re-rollable by restarting the client; it must be part of
  the shared game log.

### Shared primitives needed

- **Existing to reuse:** zone structures (library deals with the search); the stack/
  trigger core (once visit triggers can be targeted/ordered); nothing else on this card
  exists.
- **Missing (the largest set in this slice):**
  - Attraction deck, junkyard zone, open-an-Attraction, lights.
  - Precombat-main turn-based roll-to-visit action and the d6 primitive.
  - Visit/prize keyword handling and "claim the prize".
  - Shared random choice among named options.
  - A resolution-time ten-second timer with a defined timeout.
  - Art-tag/metadata or adjudication for "item in its art", shared by human and bot.
  - Ticket counters (player resource) and sticker sheets.
  - Sticker placement: name/art/ability/P/T types, ticket costs, ownership, public-zone
    persistence, removal on hand/library; layer integration for ability and base-P/T
    stickers.
  - Non-cast entry from the Attraction deck and mandatory "sacrifice then open" ordering.

---

## 6. Viseling

- **Name / id:** Viseling — `38a6105e-a67b-4805-b50c-dea404f60fac` (C13, uncommon, #269)
- **Cost / type:** `{4}`; Artifact Creature — Phyrexian Construct; colorless; 2/2; mana value 4
- **Keywords:** none
- **Oracle text:**

  > At the beginning of each opponent's upkeep, this creature deals X damage to that player, where X is the number of cards in their hand minus 4.

### Characteristics

- A colorless 2/2 artifact creature for `{4}`. It has one triggered ability and no
  activated or static abilities. It is a normal creature in combat (and an artifact for
  type-based effects).

### What must be implemented

Trigger — "At the beginning of each opponent's upkeep, this creature deals X damage to that player, where X is the number of cards in their hand minus 4.":
- Triggers at the beginning of **each opponent's upkeep** (the upkeep step of every player
  who is an opponent of Viseling's controller). In a two-player game this is the one
  opponent's upkeep. If Viseling changes controller, the set of "opponents" changes for
  future triggers; the trigger's controller is the controller of Viseling at the moment
  it triggers.
- The trigger is mandatory, goes on the stack at the beginning of that upkeep, and can be
  responded to. It is not "your upkeep"; it does not trigger on its controller's own
  upkeep.
- "that player" is the player whose upkeep it is (the opponent). "their hand" is that
  player's hand. The number of cards in a hand is **public information** (contents are
  hidden), so both seats may know the count.
- **X is determined at resolution**, not at trigger time: count that opponent's hand when
  the ability resolves. If their hand size changed in response (drawn/discarded), use the
  new count.
- X = hand size − 4. If the result is negative (hand of 0–3) or zero (hand of 4), **X is
  treated as 0**: the trigger still resolves and deals 0 damage (no life loss, no damage
  event). This is not a "target"; it cannot be prevented by hexproof/shroud.
- Damage is dealt by Viseling to that player: it causes that much life loss and fires
  damage events ("whenever a player is dealt damage", "whenever a creature deals damage",
  etc.). Damage prevention/replacement applies (e.g., "prevent the next 3 damage",
  protection from the source's quality, "you can't lose life" prevents the life loss but
  the damage is still dealt).
- If Viseling has left the battlefield before the trigger resolves, the trigger still
  resolves and deals damage (source LKI).
- If Viseling is no longer a creature (e.g., an effect removes its creature type) the
  ability still triggers, because it is an ability of the permanent; "this creature deals
  damage" uses the source's LKI.
- Multiple Viselings each trigger separately at the same upkeep; each computes X
  independently and each deals damage.
- If the opponent loses the game before the trigger resolves, the ability does nothing
  relevant (the player is no longer in the game).

### Choices the seats must expose

- Human: none on resolution (no targets, no may). The only decision is whether to keep
  Viseling on the battlefield and whether to increase the opponent's hand size (the
  card's controller benefits from the opponent having many cards).
- Bot: no choice at resolution; it must model the trigger and the opponent's public hand
  count. The bot must not need hidden hand contents, only the count.
- Neither seat may "target" the player or treat the damage as combat damage.

### Edge cases

- Opponent has 4 cards → X = 0; trigger resolves, 0 damage.
- Opponent has 0–3 cards → X is negative; treated as 0; 0 damage.
- Opponent has 5 cards → 1 damage.
- Opponent's hand size changes between trigger and resolution → use the resolution count.
- Opponent draws in response to the trigger → X increases.
- Opponent discards in response → X decreases (possibly to 0).
- Viseling is destroyed in response → trigger still resolves (LKI).
- Viseling is exiled/bounced in response → trigger still resolves.
- Viseling changes controller before the trigger resolves → the trigger's controller is
  unchanged (it triggered under the old controller); "that player" is still the upkeep
  player; the damage is still dealt by Viseling.
- Viseling's controller is also the active player (own upkeep) → no trigger.
- In a multiplayer game, each opponent's upkeep produces a separate trigger; if Viseling's
  controller has several opponents, there are several triggers across the turn cycle.
- Damage is prevented (e.g., "prevent all damage") → no life loss; damage "dealt" events
  do not fire if the damage is fully prevented.
- "You can't lose life" applies to the opponent → damage is still dealt, life loss is
  prevented; damage events still fire.
- Infect/wither granted to Viseling → damage to the player is in poison counters instead
  of life loss (and no life loss).
- The opponent has protection from artifacts or from colorless (rare) → damage from
  Viseling is prevented.
- The opponent is at 0 or less life / already lost → nothing.
- If X would be huge, it is still a single damage event of that amount (not multiple).
- If an effect doubles damage or increases it, apply to the X damage.
- If Viseling is a commander (possible if the deck allows it as a commander) → combat
  damage only for commander damage; this is noncombat damage, so no commander damage.
- If the ability is copied, each copy computes X at its own resolution.

### Shared primitives needed

- **Existing to reuse:** artifact/creature typing; `parsePhaseTriggers` is **not**
  sufficient (it does not match "each opponent's upkeep" and has no damage kind).
- **Missing:**
  - An "each opponent's upkeep" trigger enumerator (per opponent, not just the active
    player).
  - Player hand-size lookup as public information, at resolution.
  - **Damage to a player** as a first-class event, with life loss, damage events,
    prevention/replacement, infect and "can't lose life".
  - Source-LKI resolution for a trigger whose source has left the battlefield.
  - Correct negative-value handling (treat as 0).

---

## 7. Ramosian Commander

- **Name / id:** Ramosian Commander — `867f5d82-71c2-455f-ab16-5a32bba46986` (MMQ, uncommon, #36)
- **Cost / type:** `{2}{W}{W}`; Creature — Human Rebel; white; 2/4; mana value 4
- **Keywords:** none
- **Oracle text:**

  > {6}, {T}: Search your library for a Rebel permanent card with mana value 5 or less, put it onto the battlefield, then shuffle.

### Characteristics

- A 2/4 white Human Rebel for `{2}{W}{W}`. It is itself a Rebel (relevant to other Rebel
  tutors). It has one activated ability with a mana cost and a tap cost. No static or
  triggered abilities.

### What must be implemented

Activated ability — "{6}, {T}: Search your library for a Rebel permanent card with mana value 5 or less, put it onto the battlefield, then shuffle.":
- Cost: `{6}` generic mana and `{T}` (tap Ramosian Commander). The tap is a cost, so the
  ability can be activated only if Ramosian Commander is untapped. Summoning sickness
  applies: a creature you have not controlled continuously since your most recent turn
  began cannot use a `{T}` ability unless it has haste. (It can attack and then not use
  the ability, or use the ability and then not attack.)
- It is an activated ability, put on the stack; any player may respond. It is **not**
  targeted (no "target"), so hexproof/shroud/protection do not stop it.
- Search: from the controller's **library**, for a **Rebel permanent card** with **mana
  value 5 or less**. "Rebel" is the creature subtype (or any permanent card that has the
  Rebel subtype; changeling creatures count because changeling grants all creature
  types). "Permanent card" excludes instant and sorcery cards. Mana value is the card's
  mana value in the library:
  - modal double-faced cards use the front face's mana value;
  - split cards use the combined mana value of both halves;
  - X-cost cards off the stack have mana value 0 (plus any fixed part);
  - the filter is ≤ 5, including 0.
- The search may **fail to find** even if a legal card exists (searching a hidden zone);
  the player is not forced to find. The controller chooses the card if they find one.
- The found card is **put onto the battlefield** — it is not cast. Therefore:
  - "When you cast" triggers do not fire; "when a permanent enters" / "enters the
    battlefield" triggers do fire.
  - The permanent enters with its normal enters-tapped/enters-with-counters/replacement
    effects applied, and with summoning sickness.
  - A planeswalker enters with its printed loyalty counters.
  - An Aura put onto the battlefield without being cast must be attached to a legal
    object of its controller's choice; if there is no legal object, it is put into its
    owner's graveyard.
  - The legend rule applies if the controller already controls a legendary permanent with
    the same name (state-based action after resolution).
  - The chosen card is not revealed as a separate step; it is put onto the battlefield,
    which makes it public. If the player fails to find, nothing is revealed or moved.
- Then **shuffle** the library. The shuffle is mandatory even if the player found nothing
  or failed to find.
- If the library is empty, the search finds nothing and the shuffle does nothing.
- If an effect prevents searching (e.g., "you can't search your library"), the search
  instruction does nothing; the rest (shuffle) is moot; the cost is still paid.
- If a replacement effect modifies the search ("if you would search your library, ..."),
  apply it.
- If Ramosian Commander leaves the battlefield in response, the ability still resolves
  (the search does not depend on the source).
- If Ramosian Commander is tapped in response, the cost was already paid; the ability
  still resolves.

### Choices the seats must expose

- Human: whether to pay `{6}` and tap; which Rebel card to find (or fail to find); whether
  to find a card that helps now versus a future Rebel.
- Bot: must search its own library (it knows its deck), pick the best Rebel with mana
  value ≤ 5, and evaluate the six-mana + tap cost. It must not be given a card it does
  not own or a card above the mana-value cap.
- Neither seat may treat "put onto the battlefield" as "cast" (no cast triggers) or skip
  the shuffle.

### Edge cases

- Ramosian Commander is tapped → cannot activate.
- Ramosian Commander entered this turn (no haste) → cannot activate (summoning sickness).
- No Rebel permanent card with mana value ≤ 5 in the library → search finds nothing;
  shuffle.
- A legal Rebel exists but the player chooses to fail to find → legal; shuffle.
- The found card is a legendary Rebel the player already controls → legend rule; choose
  one to keep.
- The found card is an Aura with no legal attachment → put into its owner's graveyard.
- The found card is a planeswalker → enters with loyalty.
- The found card has "enters tapped" → enters tapped.
- The found card has an enters-the-battlefield trigger that requires targets/choices →
  handle at entry.
- The found card is a changeling creature → it is a Rebel.
- The found card's mana value is exactly 5 → legal; 6 → not legal.
- Modal DFC front face mana value ≤ 5 but back face > 5 → use the front face; legal.
- Split card combined mana value > 5 → not legal.
- The library is empty → shuffle (no effect).
- An effect prevents searching → no card; shuffle moot.
- The ability is countered (e.g., "counter target activated ability") → no search; cost
  already paid.
- Ramosian Commander is destroyed in response → ability still resolves.
- The found card is a token? Cards in a library are never tokens; no.
- The found card is a double-faced card → enters front face up.
- The found card is a Vehicle/Equipment/artifact → legal if it has the Rebel subtype
  (Rebel is normally a creature subtype; if a noncreature permanent somehow has it,
  "Rebel permanent card" is still satisfied).
- The found card is a land with the Rebel subtype (unusual) → legal if it is a permanent
  card with the subtype and mana value ≤ 5.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`spendMana` for `{6}`; `hasSummoningSickness`
  and `canActivateTapAbility`; `land-search`'s search/shuffle skeleton (but it is
  hard-coded to two cards and basic lands).
- **Missing:**
  - A **general search-and-put-onto-the-battlefield tutor** with an arbitrary predicate
    (subtype + mana value), choose/fail-to-find, and mandatory shuffle.
  - Mana-value computation for cards in a hidden zone (front face / split / X).
  - Non-cast entry: ETB triggers, enters-tapped/counters replacements, loyalty, Aura
    attachment, legend rule, summoning sickness.
  - Activated abilities with a `{T}` cost and summoning-sickness gating (partially
    present for mana abilities only).
  - Rebel subtype lookup including changeling.

---

## 8. Rig for War

- **Name / id:** Rig for War — `3edd0515-dcc4-4cb5-8b54-9c00173d8a6d` (EOE, common, #156)
- **Cost / type:** `{1}{R}`; Instant; red; mana value 2
- **Keywords:** none
- **Oracle text:**

  > Target creature gets +3/+0 and gains reach and first strike until end of turn.

### Characteristics

- A red instant, mana value 2, not a permanent. One target, then three continuous
  effects that all last until end of turn.

### What must be implemented

Targeting — "target creature":
- Any creature on the battlefield, under any player's control, including the caster's
  and opponents'. Tokens, face-down creatures that are creatures, and animated permanents
  that are creatures at the moment of targeting are legal.
- The target is chosen at casting and rechecked at resolution. If it is no longer a
  creature on the battlefield (left, stopped being a creature, phased out), the spell
  does not resolve and none of the effects apply.
- If the target is a Vehicle that is not currently a creature (not crewed), it is not a
  legal target.

Effect — three continuous effects until end of turn:
- **Layer 7c:** power +3, toughness +0. This is a single modifier; multiple castings
  stack (+6/+0 for two). It applies after effects that set base P/T (layer 7b) and before
  switching (layer 7d).
- **Layer 6:** the creature gains **reach** and **first strike**. Multiple instances are
  redundant for each keyword, but both keywords are granted independently. Ability
  granting in layer 6 applies after type-changing and color effects and before P/T.
- All three effects end simultaneously in the cleanup step of the current turn, whether or
  not the card is still in the graveyard. They stay on the object if it changes
  controller.
- Reach: the creature can block creatures with flying (and is not restricted otherwise).
  A creature with reach is not itself a flyer; it can still be blocked as normal.
- First strike: the creature deals combat damage in the **first-strike combat damage
  step** and not in the normal combat damage step. If it also has double strike, it deals
  damage in both; if it also has last strike, it additionally deals damage in the
  last-strike step. If it already had first strike, the grant is redundant.
- Damage dealt by the creature in the first-strike step is normal combat damage: trample,
  deathtouch, lifelink and infect apply.
- If the creature is not in combat, first strike and reach do nothing until it is.

### Choices the seats must expose

- Human: which creature to target (own attacker/blocker or an opponent's creature), and
  **when** to cast — before the first-strike damage step to use first strike, or later
  (which may be too late for first strike to matter).
- Bot: target choice and timing; the bot must know that casting after the first-strike
  step denies the creature its normal-step damage.
- Neither seat may apply +3 toughness, and neither may grant flying instead of reach.

### Edge cases

- Cast after the first-strike damage step but before the normal damage step: the creature
  gains first strike, which means it no longer deals damage in the normal step (only
  first-strike/double-strike creatures deal damage there), and the first-strike step has
  passed — so it deals **no combat damage at all** that combat. This is a real and
  easy-to-miss consequence.
- Cast before combat: the creature deals first-strike damage; if it also has double
  strike, it deals in both steps.
- Cast during the declare blockers step: reach applies immediately for the rest of that
  combat (but blocks are already declared, so reach's blocking use is usually past).
- Target already has first strike → redundant; +3/+0 and reach still apply.
- Target already has double strike → redundant first strike; it already deals in both
  steps.
- Target has last strike (from another effect) → it deals in the last-strike step as
  well; first strike + last strike means both the first and last steps, not the normal
  step.
- Target changes controller → the effects stay with the creature; the new controller
  benefits.
- Target is a token → gets +3/+0, reach and first strike; still a token.
- Target is a 0/1 → becomes 3/1; if it has 1 damage marked, it now has lethal damage and
  dies at the next state-based-action check.
- Target has 0 toughness at resolution (or lethal damage) → it may already be dead;
  the spell fizzles if the target is illegal.
- Target is an animated land/manland → legal; gets the effects; if the animation ends,
  the effects remain on the (now noncreature) permanent until end of turn but do nothing
  while it is not a creature; they reapply if it becomes a creature again in the same
  turn? A continuous effect granting P/T to a noncreature permanent still exists; if it
  becomes a creature again before end of turn, the +3/+0 and keywords apply.
- Target is phased out at resolution → illegal target (phased-out permanents are treated
  as not existing); spell fizzles.
- Spell is copied → each copy resolves separately, granting redundant keywords and
  stacking +3/+0.
- Spell is countered → no effects.
- The turn ends → all effects end in cleanup.
- If the creature has "can't gain abilities" (rare) → the keyword grants fail, but +3/+0
  still applies.
- If the creature is a copy of a card, the effects apply to the copy permanent normally.
- If the target is a commander → no special interaction; effects apply.
- If a "prevent all combat damage" effect applies, first strike still changes the step but
  the damage is prevented.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`spendMana` for `{1}{R}`; `isInstantSpeed`;
  `cardHasKeyword` as a hint; `getTargetingSpec` only if extended to "target creature" for
  instants (it currently keys on destroy/exile/bounce/damage text).
- **Missing:**
  - A **continuous-effect object** with layer 6 (keyword grant) and layer 7c (P/T
    modifier), a target object, and an "until end of turn" duration removed in cleanup.
  - Rules enforcement for **reach** (blocking flyers) and **first strike** (a separate
    first combat damage step), and the interaction where gaining first strike after the
    first-strike step removes the creature from the normal step.
  - Timestamp ordering and stacking for repeated casts.
  - Creature-target selection and resolution recheck for a pump spell.

---

## 9. Rat of God

- **Name / id:** Rat of God — `7db195f6-07d9-4808-9449-250523f5b971` (UNK, rare, #20260509)
- **Cost / type:** `{3}{B}{B}`; Kindred Sorcery — Rat; black; mana value 5
- **Keywords:** none
- **Oracle text:**

  > Destroy all non-Rat creatures. They can't be regenerated, of course. Then each player amasses Rats X, where X is the number of Rats they control.

### Characteristics

- A black **Kindred Sorcery** with the **Rat** subtype, mana value 5. It is not a
  permanent and is not a creature (its own Rat subtype does not make it a Rat creature).
  It is cast at sorcery timing: only during its controller's main phase, with an empty
  stack.
- It has two instructions: a mass destroy and an amass for each player. No targets.

### What must be implemented

Kindred/card-type handling:
- Recognize the **Kindred** card type and the Rat subtype on a noncreature card. "Rat"
  checks elsewhere must look at **creatures** with the Rat subtype (including changeling
  creatures), not at this spell.

Instruction 1 — "Destroy all non-Rat creatures. They can't be regenerated, of course.":
- A **non-targeted, simultaneous** destroy of every creature on the battlefield that is
  not a Rat. Applies to all players' creatures, including the caster's.
- "Rat" is evaluated at resolution: a creature with the Rat subtype survives; a creature
  without it is destroyed. A creature that is a Rat only because of a continuous effect
  that is active at resolution survives; if the effect has ended, it does not.
- A creature that is both a Rat and another type survives.
- **Regeneration is prohibited**: "They can't be regenerated" means regeneration shields
  cannot replace the destroy for any of these creatures. (The "of course" is part of the
  printed rules text; it does not change the prohibition.)
- Indestructible still prevents destruction; "would be destroyed → exile instead"
  replacement effects still apply; "can't be destroyed" effects still apply.
- Protection does **not** prevent a non-targeted destroy (protection stops targeting,
  damage, blocking and attaching; it does not stop "destroy all"). A creature with
  protection from black is still destroyed if it is a non-Rat.
- Destroyed creatures go to graveyards (or exile via replacement), and "dies"/"is
  destroyed"/leaves-the-battlefield triggers fire.
- Tokens that are non-Rats are destroyed and cease to exist.

Instruction 2 — "Then each player amasses Rats X, where X is the number of Rats they control.":
- This is the **amass** keyword action. For each player, in the same resolution, after the
  destroy:
  - Compute X for that player as the number of Rats that player controls **at the moment
    the amass instruction begins**. Because "each player amasses" is a single
    simultaneous instruction, all players' X values are computed from the board state
    before any player's amass creates or modifies an Army. (A player's own amass does not
    retroactively change another player's X.)
  - Amass Rats X for that player: if that player controls no **Army** creature, create a
    **0/0 black Rat Army creature token**; then choose an Army creature that player
    controls and put X **+1/+1 counters** on it; if the chosen Army is not a Rat, it
    becomes a Rat in addition to its other types.
  - Amass does not target. If the player controls more than one Army, that player chooses
    which one gets the counters and the Rat subtype.
  - The token/creature is black, has the Army subtype (and Rat if newly created or if the
    subtype is added), and its power/toughness is X/X (0/0 plus X +1/+1 counters).
  - **X = 0 is still performed**: if the player controls no Army, the 0/0 Rat Army token
    is created and receives zero counters; it dies to state-based actions after the spell
    finishes resolving. If the player controls an Army, it is chosen and gets zero
    counters (and becomes a Rat if it was not one).
- The amass instruction is part of the same spell resolution; no player receives priority
  between the destroy and the amass, so no state-based actions are checked in between.
  The destroyed creatures are already in the graveyard, so they are not counted as Rats
  for X.
- If a player controls no Rats after the destroy, X = 0 and that player gets the 0/0
  token that immediately dies (unless another effect pumps it), or an existing Army with
  zero new counters.
- If a player controls a Rat Army, it survived the destroy; X counts it; amass may put
  counters on it (or another Army).
- If a player controls a non-Rat Army, it was destroyed (non-Rat) before the amass, so
  that player has no Army and amass creates a new 0/0 Rat Army token with X counters.

### Choices the seats must expose

- Human: sorcery timing; the destroy is mandatory and has no targets; if a player
  controls multiple Armies, that player chooses which Army gets the counters/Rat subtype.
  There is no "may" on the destroy or the amass.
- Bot: must count its own and opponents' surviving Rats, choose an Army if it has more
  than one, and evaluate the wipe (it kills its own non-Rat creatures too). The bot must
  implement X = 0 correctly (a 0/0 token that dies) rather than skipping the amass.
- Neither seat may spare its own non-Rat creatures or regenerate them.

### Edge cases

- All creatures are Rats → nothing is destroyed; each player amasses based on their Rat
  count.
- A player has no Rats → X = 0; they get a 0/0 Rat Army token that dies to state-based
  actions (ETB and dies triggers still fire), or an existing Army with zero counters.
- A player controls a Rat Army → it survives; X includes it; it may receive the counters.
- A player controls multiple Armies → choose one; the others get nothing (and if they are
  non-Rats they were already destroyed before the amass).
- A creature is a Rat and indestructible → survives.
- A creature is a Rat only due to a temporary effect that ends before resolution → it is
  not a Rat and is destroyed.
- A non-Rat creature with a regeneration shield → the shield cannot be used; it is
  destroyed.
- A non-Rat creature with "can't be destroyed" → survives.
- A non-Rat creature that would be exiled instead of destroyed → exiled.
- A non-Rat creature with protection from black → still destroyed (non-targeted).
- A creature that is a Rat and also an Army → survives and gets counters.
- A creature that is an Army but not a Rat → destroyed before amass; its controller may
  then get a new token.
- The spell is countered → neither instruction happens.
- The spell resolves with no creatures on the battlefield → each player has X = 0; each
  gets a 0/0 token that dies.
- A player controls a Rat that is also a noncreature permanent? Kindred permanents? Only
  creatures are counted; if a permanent is a Rat but not a creature, it is not a creature
  and is not affected/counted (Rat of God's first instruction only destroys creatures;
  the count is "Rats they control" — this is ambiguous in rules: "the number of Rats they
  control" means creatures with the Rat subtype; noncreature Rat permanents would not be
  counted in practice since Rebels... there are no noncreature Rat permanents; use
  creature Rats).
- A player has a Rat Army that is also a changeling → it is a Rat.
- If the spell's resolution is replaced or it is copied, each copy does its own destroy
  and amass.
- If an opponent controls a Rat, it survives and that opponent amasses.
- If a player's only creatures are Rats and a token Army, the token survives if it is a
  Rat.
- The amass token enters after the destroy, so it is not affected by the destroy.
- State-based actions after resolution: a 0/0 token dies; a creature with 0 toughness
  (unlikely) dies; legend rule for any legendary Army? The Army token is not legendary.
- If X is very large, it is one batch of +1/+1 counters (X counters), not X separate
  events.
- If a player controls no Army and X = 0, the token is created and dies; if an effect
  pumps creatures as they enter (e.g., "creatures you control enter with an additional
  +1/+1 counter"), the token may survive — apply entry replacements before the SBA check.
- If the chosen Army is a non-Rat with summoning sickness, no issue.
- If the amass is prohibited (e.g., "can't create tokens"), do as much as possible.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`spendMana` for `{3}{B}{B}`;
  `isInstantSpeed` (must be false for sorcery timing); zone models.
- **Missing:**
  - Kindred card type and noncreature subtype handling.
  - A **mass destroy** with a subtype predicate evaluated at resolution, regeneration
    prohibition, indestructible and replacement hooks.
  - The **amass** keyword action: Army detection/choice, 0/0 black Rat Army token,
    +1/+1 counters, adding the Rat subtype, simultaneous X computation across players,
    and X = 0 behavior.
  - **Typed counters** (the current single numeric `counters` field cannot distinguish
    +1/+1 from loyalty/-1/-1).
  - A token builder that can create arbitrary creature tokens with subtypes and colors
    (the existing builder only does Treasure and a white 1/1 Spirit Soldier).
  - "Each player" instructions and per-player board queries.

---

## 10. Back to Basics

- **Name / id:** Back to Basics — `0600d6c2-0f72-4e79-a55d-1f06dffa48c2` (UMA, rare, #46)
- **Cost / type:** `{2}{U}`; Enchantment; blue; mana value 3
- **Keywords:** none
- **Oracle text:**

  > Nonbasic lands don't untap during their controllers' untap steps.

### Characteristics

- A blue enchantment, mana value 3, no P/T. One static ability. It is a permanent and
  uses the stack when cast.

### What must be implemented

Static ability — "Nonbasic lands don't untap during their controllers' untap steps.":
- A **continuous, symmetric** restriction applying to all nonbasic lands on the
  battlefield, controlled by any player, including Back to Basics' controller.
- "Nonbasic" = a land **without the basic supertype**. Basic lands are Plains, Island,
  Swamp, Mountain, Forest, Wastes and the snow-covered basics. Everything else is
  nonbasic: dual lands, triomes, fetch lands, shock lands, check lands, artifact lands,
  legendary lands, utility lands, creature lands, etc.
- It changes the **untap step turn-based action**: during each player's untap step, that
  player does not untap the nonbasic lands they control. It is not a triggered ability
  and does not use the stack. It applies continuously; lands that enter later are
  affected, and lands that stop being nonbasic (impossible) or leave are not.
- It applies only during the **untap step**, and only to the untap of lands controlled by
  the player whose untap step it is ("their controllers' untap steps"). It does **not**
  prevent untapping at other times: an effect that untaps a nonbasic land during a main
  phase, combat, or another player's untap step works normally.
  - Example: an effect that untaps all permanents you control during each other player's
    untap step is not the controller's own untap step, so this restriction does not stop
    it. An effect that untaps a land during its controller's own untap step is subject to
    the "don't untap" restriction ("can't" wins).
- It does not stop a land from being played untapped, from entering untapped, or from
  producing mana while tapped (tapped lands can still be tapped for mana only if untapped;
  being prevented from untapping just keeps them tapped).
- Control is checked at the time of the untap step: if a nonbasic land changed controller
  before that player's untap step, the new controller's untap step is the relevant one.
- The ability has no choices and no targets. Multiple copies are redundant (the same
  restriction; no stacking effect).
- If Back to Basics leaves the battlefield before the untap step, the restriction does not
  apply to that step. If it enters after the untap step, it has no effect until the next
  untap step (and it cannot normally be cast during an untap step, since no player has
  priority then).
- Phasing: a phased-out land does not untap anyway (phasing does not trigger "untap"
  events); this is independent of Back to Basics.

### Choices the seats must expose

- Human: none; the effect is mandatory and symmetric. The seat must display which lands
  will not untap and apply it at the untap step.
- Bot: none at resolution, but the bot's mana planning must treat its nonbasic lands as
  not untapping during its untap step. It must not "cheat" by untapping them.
- Neither seat may apply the restriction only to opponents, and neither may apply it to
  basic lands.

### Edge cases

- Basic lands untap normally.
- Nonbasic lands do not untap, including the controller's own nonbasic lands.
- Nonbasic lands that entered tapped stay tapped across the untap step.
- A nonbasic land untapped by an effect during a main phase untaps normally (the
  restriction is untap-step-only).
- A nonbasic land untapped during another player's untap step by a continuous/triggered
  effect untaps (it is not its controller's untap step).
- An effect that says "untap all lands you control during your untap step" is subject to
  the restriction (it is the controller's untap step); the nonbasic lands do not untap.
- A land that becomes a creature is still a land; if nonbasic, it does not untap.
- A land that is a basic land subtype but has additional types (e.g., "Basic Snow Land —
  Forest") is basic; it untaps.
- Wastes is a basic land; it untaps.
- A nonbasic land with "this land doesn't untap during your untap step" already → the
  restriction is redundant.
- A nonbasic land controlled by a player who is not the active player → it is not its
  controller's untap step, so this ability does not affect it; it would untap only if
  that player's own untap step occurs (or another effect untaps it).
- Control change before the untap step → the new controller's step applies.
- Back to Basics is destroyed before the untap step → lands untap normally.
- Back to Basics enters after the untap step → no effect that turn.
- Two Back to Basics → same restriction, no additional effect.
- A land that is both basic and nonbasic → impossible under the rules (basic is a
  supertype; a card either has it or not).
- A land with "enters tapped" → it enters tapped and does not untap while Back to Basics
  is active.
- If a nonbasic land is untapped by "untap target land" in response to Back to Basics
  being destroyed, it untaps; timing is normal.
- If the untap step is skipped (e.g., "skip your untap step"), no untap happens anyway.
- If an effect gives the land "doesn't untap" and another says "untap it", the "can't"
  restriction of the untap step applies only during the untap step; an explicit untap
  outside the step works.

### Shared primitives needed

- **Existing to reuse:** land type line; `land-search.isBasicLandCard` as the only
  current basic/nonbasic approximation (it is specific to land search, not a general
  predicate).
- **Missing:**
  - A general **basic-supertype / nonbasic** classifier over `type_line` (including snow
    basics and Wastes).
  - An **untap-step hook** with a per-permanent predicate, replacing the current
    `untapAll` blanket untap. The human table and bot must both consult it, and the bot's
    mana planning must reflect it.
  - A static continuous effect that is symmetric and has no duration beyond its source's
    presence.
  - Correct "during their controllers' untap steps" scoping (not other players' untap
    steps, not other phases).

---

## Cross-cutting notes for this slice

- The **human table has no blocking model** (`Show.tsx` combat is attack-only). Silent
  Assassin cannot be legally activated there at all, reach cannot be exercised, and
  flying/first strike are unenforced. Any implementation of this slice must first add
  declared blockers and a blocking-creature identity that persists for the combat.
- **Damage to players** is not a first-class primitive in the table layer. Akoum
  Hellkite, Viseling and (indirectly) Scavenger Hunt's prize all need it, with damage
  events, prevention and infect handling.
- **Destroy is currently "remove from battlefield"** in practice. Natural End, Silent
  Assassin and Rat of God all need indestructible/regeneration/replacement semantics; Rat
  of God explicitly forbids regeneration.
- **Counters are a single number.** Rat of God's +1/+1 counters, Angelic Shield's
  toughness math and stickers' base-P/T setting require typed counters and a real layer
  system.
- **Scavenger Hunt and Rat of God are not ordinary constructed cards.** A format-legality
  flag may exclude them, but if they are dealt into a game the behavior above is the
  target; they must not be silently no-ops.
- The bot and human seats must share every primitive above (targeting, triggers, layers,
  amass, Attractions, stickers, timers). A bot-only shortcut is a rules bug even when it
  produces plausible play.
