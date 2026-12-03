# Batch 10, slice 6 — rules audit (data rows 951–960)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 951–960 excluding
  the header (batch 10, slice 6). Exactly those ten rows were read; the neighbouring rows
  950 and 961 are outside this slice and are not covered.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, type line, Oracle text, P/T, colors, keywords and
  printing were read from that table by `scryfall_id`.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human
  and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- Nothing below may be implemented as a second, bot-only approximation. The human and
  bot seats must call the same resolver. In particular, `botEngine.ts` currently owns a
  separate fixed-card model (`botCard`), a fixed mana pool and a separate combat
  resolver (`defendAgainst`); every primitive named below has to be shared by both
  paths.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 951 | 10 | Goblin Bomb | 97e8a436-9fd0-409f-a020-0f9f41602d50 | WTH, rare |
| 952 | 10 | Living Lectern | 169afcaf-7ebf-4590-9e51-2a1a5eb3ac76 | WOE, common |
| 953 | 10 | Call Forth the Tempest | 81d6b979-251a-4736-86f0-35a6c8b492c9 | LTC, rare |
| 954 | 10 | Yet Another Night in Vegas | 876cf344-8d2d-4c7f-8faa-394682269931 | UNK, rare |
| 955 | 10 | Crowd of True Believers | 4b2fffb8-d538-4772-8fbc-9bec3b9c4d9c | MSH, common |
| 956 | 10 | Generous Visitor | d1066ccd-a932-4d05-98da-11ae4675364e | NEO, uncommon |
| 957 | 10 | Giant Oyster | 2dab7498-c574-4ea6-8dee-e3e0991af018 | TSB, special |
| 958 | 10 | Aetherjacket | 0a29c8a5-fd98-422c-9518-2db0993495e5 | DFT, common |
| 959 | 10 | Kingpin, Wilson Fisk | f4f16314-d2eb-4117-8b28-4404c82e7343 | MSC, rare |
| 960 | 10 | The Dogronmaster | e1c87a1b-cb0f-4235-b597-8efd0ce50c5c | UNK, rare |

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (with hybrid solving), `getManaCostTotal`, `canPayMana`,
    `spendMana`, `formatManaCost` — mana parsing and payment from a colored pool. Cost
    modifiers, alternative costs ("without paying its mana cost") and additional costs
    are not modeled.
  - `cardHasKeyword` — matches the `keywords` column and standalone Oracle keyword
    lines. It is a text matcher, not an enforcement engine; e.g. "Flying", "Vigilance"
    and "Menace" match textually but have no behavior of their own.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus a single numeric
    counter value. Only a single untyped counter number exists per permanent; +1/+1,
    -1/-1, fuse, loyalty and every other counter kind are conflated.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` (returns false for Vigilance),
    `canPlayCardNow`.
  - `isInstantSpeed`, `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`,
    `isTokenCard`, `getTapAbilityMana`, `getTapAbilityLifeGain`.
  - `parsePhaseTriggers` (upkeep/end; draw/life/proliferate/scry only; no intervening-if,
    no optional/unless costs, no graveyard conditions, no damage, no modal state).
  - `parseCardEffects` — a text matcher producing `ParsedCardEffect[]`; **not a
    resolver.** It tags `surveil`, `create_token`, `proliferate`, `draw`, `gain_life`,
    `lose_life`, `scry`, `tutor`, `damage`, `destroy_or_exile_target`, `counter_spell`;
    it is zone-, trigger-, target- and condition-blind. Its `damage` branch is applied to
    one opponent only; its `create_token` branch builds only Treasure or a white 1/1
    Spirit Soldier.
  - `getTargetingSpec` — destroy/exile/bounce/damage to **permanents only**, hard-coded
    for a few names and a few text patterns; no player/planeswalker/graveyard targeting,
    no "up to N", no "another target", no multi-target, no subtype/supertype filters, and
    no artifact-vs-creature distinction.
- `resources/js/lib/cardRules/`
  - `equipment.ts` — the only real attachment model: `PermanentState` with an
    `attachedTo` uid, an attachment map, `getAttachedEquipment`, `getEquippedGrants`,
    `getTargetLegality` (shroud), `getEquipLegality`, `hasEffectiveHaste`,
    `isSummoningSick`. It is Equipment-specific (equip cost, "you may attach"), not a
    general Aura or Role model.
  - `battlefield-entries.ts` — one narrow, typed-counter ETB path for **The Great Henge
    only**: `AddCounterEffect` with `counterType: 'plus_one_plus_one'`, `amount: 1`, and
    `resolveGreatHengeEntryTrigger`. It is a template, not a general enter-with-counters
    engine.
  - `trigger-stack.ts` — a real triggered-ability core: `PendingTrigger`, `StackEntry`,
    `apnapOrder`, `putTriggersOnStack`, `resolveTop`, `resolveAll`. It does **not** model
    targets, intervening-if rechecks, copies, delayed triggers, replacement effects,
    state triggers, modal choices, or the mana-ability stack exemption.
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`, `mana-activation`,
    `land-search`, `battlefield-entries`, `recursion-power`, `equipment`, `rhonas`,
    `xenagos`, `bloom-tender` — card-specific or narrow mana/entry helpers.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - Instant/sorcery spells become a minimal `StackItem` (`uid`, `item`, `source`,
    `effects`) and resolve by popping the top; there is no priority passing, no response
    window in the rules engine, and no triggered ability on the stack beyond
    `trigger-stack.ts` helpers. The target UI banner says "click any permanent on your
    or an opponent's board": there is no player, planeswalker-specific, or graveyard
    target selection.
  - Permanent spells apply their parsed ETB effects immediately on cast and on manual
    moves; there is no separated ETB trigger.
  - `applyEffectsBatch` handles draw/gain life/lose life/scry/surveil/tutor/token/
    proliferate/single-target destroy-exile-bounce/damage. It has no tap, untap
    restriction, discard, counter move, sacrifice, multi-target, or "each creature"
    branch.
  - `buildTokenCard` (line ~299) builds exactly two tokens: a Treasure artifact and a
    white 1/1 Spirit Soldier. Tokens do not carry printed cost, aura data or a real
    artist.
  - Counters are **one numeric `counters` field per permanent**, reused as loyalty for
    planeswalkers and as +1/+1 for creatures. There is no counter type, no -1/-1, no fuse
    counter, no move/remove-by-type.
  - The untap step is unconditional: `startHumanTurn` maps every permanent to
    `tapped: false`. There is no per-permanent "doesn't untap" flag, no
    "choose not to untap" step, and no subtype check.
  - There is no sacrifice action in the rules path. The only sacrifice UI is
    `sacrificeTreasureForMana` and `sacrificeForLandSearch`, both hard-wired to those
    effects; a generic "sacrifice a permanent" action does not exist.
  - There is no draw-step trigger window; the draw step is a single automatic draw.
  - Combat exists (declare attackers, `defendAgainst` for bots, damage/dies) but keyword
    enforcement is ad hoc: flying, first strike, reach, menace, lifelink are not
    centrally enforced. There is no second (first-strike) damage step, no blocking
    restrictions hook, no record of the declared-attacker set or its total count, and no
    "attacking alone" predicate.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed mana pool, a simple combat model with `lifelink` on
    `IncomingAttacker`, and two narrow custom events (`damage_you`,
    `remove_your_permanent`). `botCard` constructs a fixed set of cards. No stack, no
    priority, no triggered-ability machinery, no typed counters, no sacrifice events, no
    graveyard casting, no replacement effects, no attack-event ledger, no menace
    handling in `defendAgainst` (it assigns at most one blocker per attacker).
  - No coin-flip RNG, no cascade, no cast-event triggers, no copy effects, no Aura
    model, no "each player chooses" machinery.
  - `runBotStep`'s `untap` step maps every permanent to `tapped: false`, unconditionally.

Missing across both seats (required by at least one card in this slice):

- **Typed counters** (`{ type: 'plus_one_plus_one' | 'minus_one_minus_one' | 'fuse' |
  'loyalty' | ...; amount }`) with add, remove-one, remove-all-of-type and move, and a
  clear separation of loyalty from +1/+1. The one Great Henge path is not general.
- **Coin flip** as a shared, seedable RNG with a visible result, used identically by both
  seats (and replayable).
- **Cast-event stream** shared by both seats: who cast, what spell, its type line at cast
  time, its mana value as cast (including X), and whether it was a copy. Required by
  cast triggers (Generous Visitor), cascade (Call Forth the Tempest) and the
  per-turn "spells you've cast this turn" total.
- **Cascade** as a cast trigger: exile-until-nonland-with-lower-mana-value, may-cast-
  without-paying, randomized bottom-of-library placement, repeated per instance.
- **Sacrifice event ledger** (who sacrificed, which permanent, whether it was a creature,
  at what time) shared by both seats; generic sacrifice action and sacrifice-as-cost.
- **Trigger on sacrifice** with a per-source "only once each turn" cap.
- **Aura model** general enough for Role tokens and for token copies of Aura cards:
  enchant-creature attachment, static grants, granted triggered abilities, and the
  attached-Aura SBA (unattached Aura → graveyard; token Aura ceases to exist).
- **Role token model** plus the Role-overwrite state-based action.
- **Token copy of a card** (copy copiable values from the catalog, not a hand-built
  token) and **token Aura entering attached**.
- **"Up to one target"** optional targeting with the all-or-nothing fizzle rule.
- **Modal triggered ability with persistent per-mode "chosen" state** and a reset mode.
- **Linked exile "until this enchantment leaves the battlefield"** with return-to-battlefield
  and per-source link registry.
- **Continuous effect durations** ("until end of turn", "for as long as ~ remains
  tapped") and an untap-step engine that consults per-permanent untap restrictions.
- **"Choose not to untap" step choice** and a draw-step trigger window.
- **Attack-event ledger**: declared attackers, their count, effective power, and an
  "attacking alone" predicate usable by both seats.
- **Menace, flying and vigilance enforcement** in both combat paths.
- **Player and planeswalker damage/targeting** (Goblin Bomb: "target player or
  planeswalker"), with loyalty counters and player life loss.
- **Destroy with indestructible/regeneration** for artifacts as well as creatures.

---

## 1. Goblin Bomb

- **Name / id:** Goblin Bomb — `97e8a436-9fd0-409f-a020-0f9f41602d50` (WTH, rare)
- **Cost / type:** `{1}{R}`; Enchantment; red
- **P/T:** none
- **Keywords:** none
- **Oracle text:**

  > At the beginning of your upkeep, you may flip a coin. If you win the flip, put a fuse counter on this enchantment. If you lose the flip, remove a fuse counter from this enchantment.
  > Remove five fuse counters from this enchantment and sacrifice it: It deals 20 damage to target player or planeswalker.

### Characteristics, zones and timing
- A noncreature enchantment. It is not a creature; it has no P/T and does not attack,
  block or die to damage.
- It is not a legal target for its own activated ability (that ability targets a player
  or planeswalker, not a permanent).
- `pending` does not mean unsupported; this audit records requirements only.

### Ability 1 — upkeep coin flip (triggered, optional effect)
- Trigger condition: "At the beginning of your upkeep" — only its controller's upkeep,
  not each upkeep. It triggers once per such upkeep if Goblin Bomb is on the battlefield
  at that moment.
- The ability goes on the stack; opponents may respond. The coin flip happens at
  **resolution**, not at trigger time.
- The "may" is inside the effect: the ability is mandatory to put on the stack, but on
  resolution the controller chooses whether to flip. Declining does nothing (no counter
  change).
- If the controller flips:
  - Win → put one **fuse counter** on this enchantment. This is a typed counter, not
    +1/+1.
  - Lose → remove one fuse counter. If there are zero fuse counters, removing one is
    impossible; the instruction does nothing (no negative counters, no error).
- Multiple Goblin Bombs (e.g. a copy) each trigger independently and each has its own
  counters.
- The flip must be a shared RNG so the human seat and bot seat produce the same
  distribution and, for any replay/undo, the same result. The result must be surfaced to
  both seats.
- If Goblin Bomb leaves the battlefield between trigger and resolution, the ability still
  resolves (the source is not needed). A win would try to put a counter on a permanent
  that no longer exists — nothing happens. A loss would try to remove from nothing —
  nothing happens.

### Ability 2 — remove five fuse counters and sacrifice (activated)
- Cost: "Remove five fuse counters from this enchantment" **and** "sacrifice it". Both
  are costs, paid at activation, before any player can respond.
  - It can only be activated when Goblin Bomb has **at least five** fuse counters and is
    on the battlefield; otherwise the cost cannot be paid and the ability cannot be
    activated.
  - Removing the counters and sacrificing are simultaneous as a single cost payment.
- Timing: there is no "Activate only as a sorcery" line, so it is **instant speed** — it
  may be activated any time its controller has priority, including in response to the
  upkeep trigger or to an opponent's spell.
- Target: "target player or planeswalker" — a player (any player, including the
  controller) **or** a planeswalker (any). It cannot target a creature or any other
  permanent. This is a target class the current `getTargetingSpec` cannot express.
- On resolution: it deals **20 damage** to the chosen player or planeswalker.
  - To a player: 20 life loss from damage (not "lose 20 life"; prevention and
    damage-replacement effects apply).
  - To a planeswalker: remove 20 loyalty counters; if loyalty reaches 0, that planeswalker
    is put into its owner's graveyard by SBA.
  - If the target is illegal at resolution (the planeswalker left, or the chosen player
    is no longer a legal target — players are always legal unless they left the game),
    the ability does nothing and is removed from the stack.
- The source is sacrificed as part of the cost, so it is already gone when the ability
  resolves; the damage is still dealt. Last-known information is not needed because the
  effect does not reference the source.
- Cost payment (counter removal + sacrifice) must not be undone if the ability is
  countered or fizzles.

### Edge cases to encode
- Activating at four counters → illegal action; the UI must disable it and the bot must
  not propose it.
- Winning five flips across five upkeeps, then activating on the fifth upkeep in response
  to the trigger: the trigger and the activated ability are separate stack objects; the
  controller may sacrifice before the trigger resolves, in which case the trigger does
  nothing.
- Two Goblin Bombs: each tracks its own fuse counters; a global numeric counter field
  would corrupt both.
- Coin-flip outcome must be recorded for undo/replay; the RNG seed has to travel with the
  game state if the table supports rewind.
- 20 damage to a player who has protection from red: the damage is from a red source
  (Goblin Bomb is red), so protection from red prevents it. The damage source's color must
  be tracked.

### Shared primitives required
- Upkeep triggered ability with an optional yes/no choice resolved on the stack.
- Shared, seedable coin-flip RNG with visible result, used by both seats.
- Typed counters with add-one and remove-one (fuse), independent of +1/+1 and loyalty.
- Activated ability with a combined cost: "remove N typed counters from source" +
  "sacrifice source", instant speed, stack-based, costs irreversible.
- Targeting class "player or planeswalker" (not creature/permanent), with legality
  recheck at resolution.
- Player damage and planeswalker loyalty damage, including source color for protection
  and prevention.
- Removal of the source as a cost while the ability still resolves.

### Status
- `audited` only. `parsePhaseTriggers` has no coin flip and no typed counters;
  `parseCardEffects` has no fuse-counter branch, no player/planeswalker targeting, no
  sacrifice cost and no counter-removal cost. The table has a single numeric counter
  field and no sacrifice action.

---

## 2. Living Lectern

- **Name / id:** Living Lectern — `169afcaf-7ebf-4590-9e51-2a1a5eb3ac76` (WOE, common)
- **Cost / type:** `{1}{U}`; Artifact Creature — Construct; blue
- **P/T:** 0/4
- **Keywords:** Role token, Scry (catalog tags)
- **Oracle text:**

  > {1}, Sacrifice this creature: Draw a card. Create a Sorcerer Role token attached to up to one other target creature you control. Activate only as a sorcery. (If you control another Role on it, put that one into the graveyard. Enchanted creature gets +1/+1 and has "Whenever this creature attacks, scry 1.")

### Characteristics, zones and timing
- A 0/4 artifact creature. It can attack, block and be destroyed; it is also an artifact
  for artifact-targeting effects.
- It is on the battlefield and is subject to summoning sickness only for {T} costs; this
  ability does not use {T}, so summoning sickness is irrelevant to it. The "Activate only
  as a sorcery" line is the timing restriction.
- "Activate only as a sorcery" = only during its controller's main phase, while the stack
  is empty. It cannot be activated in response to anything.

### Ability 1 — mana + sacrifice, sorcery timing (activated)
- Cost: `{1}` from the mana pool **and** sacrifice this creature. Both paid at
  activation.
  - If the controller cannot pay `{1}`, the ability cannot be activated.
  - The creature is sacrificed as a cost; it is gone before resolution.
- Timing: sorcery-speed only (your main phase, empty stack).
- On resolution, in order:
  1. Draw a card.
  2. Create a Sorcerer Role token attached to up to one other target creature you
     control.
- Target: **"up to one other target creature you control."**
  - "Up to one" means the target is optional. The controller may choose zero targets and
    still resolve the ability (and draw). If zero targets are chosen, the token is not
    created (there is nothing to attach it to), but the draw still happens.
  - "Other" excludes Living Lectern itself. Because targets are chosen before costs are
    paid, the Lectern is still a legal-seeming permanent at announcement, but it is
    explicitly excluded by "other". It is sacrificed before resolution anyway.
  - The target must be controlled by the ability's controller and must be a creature at
    both announcement and resolution.
  - If exactly one target was chosen and it becomes illegal before resolution (e.g., it
    leaves, changes controller, or gains shroud/hexproof against its controller's own
    effect — note the controller's own hexproof does not stop its own effect, but
    protection can), the **entire ability is countered by game rules on resolution**: no
    token is created **and no card is drawn**. This all-or-nothing fizzle is the key
    edge case.
  - If zero targets were chosen, the ability cannot fizzle for target reasons and always
    draws.

### The Sorcerer Role token
- A Role is a predefined **Aura token** with subtype Role (and the named role, Sorcerer).
  Its characteristics:
  - Enchantment — Aura (Role), enchant creature.
  - "Enchanted creature gets +1/+1 and has 'Whenever this creature attacks, scry 1.'"
- It is a token permanent, enters attached to the chosen creature, and is controlled by
  the ability's controller (i.e., the same player, since the target is "you control").
- Role-overwrite rule: if a player controls two or more Role enchantments attached to the
  **same permanent**, that player chooses one and the rest are put into their owners'
  graveyards. This is a state-based action, checked after the token enters. In practice:
  if the target creature already has a Role controlled by you, you choose which Role
  stays and the other goes to the graveyard. The choice is made by the controller of the
  Roles (which is you here).
- Attached-Aura SBA: if the Role token is not attached to a legal creature (the creature
  leaves, or the attach fails), it is put into its owner's graveyard; as a token it then
  ceases to exist. If the enchanted creature leaves the battlefield, the Role goes to the
  graveyard.
- The Role token's granted triggered ability "Whenever this creature attacks, scry 1" is
  a **granted** triggered ability: it is not printed on the creature, it exists only
  while the Role is attached and controlled by the Role's controller. It must trigger on
  the creature attacking, scry 1 at resolution, and use the Role controller's library.
- The Role grants +1/+1 as a continuous static effect (not a counter). It must not be
  turned into a +1/+1 counter; removing the Role must remove the bonus cleanly.
- The Role token has no mana cost and is not cast; it is created directly on the
  battlefield.
- The token entering attached is not a separate ETB trigger; the attachment is part of
  the creation instruction.

### Edge cases to encode
- Zero-target activation: draw happens, no token.
- One-target activation, target removed in response: no draw, no token (full fizzle).
- Target creature gains protection from blue after announcement (the Role token is blue?
  A Role token copy of the Sorcerer Role is an enchantment — its color is not defined by
  the Role; predefined Role tokens are colorless unless stated. The ability itself is
  blue, but targeting protection cares about the source's color only for "protection
  from [color]" targeting; the ability's source is the blue artifact creature, so
  protection from blue on the target stops being targeted by this ability). Legality
  must be evaluated against the ability's source color.
- Second Role on the same creature: Role-overwrite SBA, controller's choice.
- Role on a creature that later gains shroud: the Aura stays attached; shroud does not
  unattach it.
- The Lectern is sacrificed before the draw; if the draw causes a library-empty loss,
  that is a separate SBA/loss check.
- The token must be a real token that ceases to exist when it leaves the battlefield
  (not a card moved to the graveyard and later recurred).

### Shared primitives required
- Activated ability with mana + sacrifice cost, sorcery timing.
- Composite resolution: draw, then conditional token creation.
- "Up to one target" optional targeting with the all-or-nothing fizzle rule.
- Creature-you-control targeting.
- Role token definition: Aura token with enchant creature, subtype Role, static +1/+1,
  and a granted attack trigger (scry 1).
- Aura attachment model (enter attached, attach legality, unattached-Aura SBA, token
  Aura ceases to exist).
- Role-overwrite state-based action with controller choice.
- Continuous static +1/+1 grant from an Aura (not a counter).
- Granted triggered ability machinery: an ability contributed by an attached permanent,
  controlled by that permanent's controller.
- Scry 1 on attack.
- Both seats must share the same Aura/attachment store; the Equipment `attachedTo` map is
  the nearest existing shape but is not an Aura model.

### Status
- `audited` only. `parseCardEffects` would tag a token and a draw but not the Role, not
  the attachment, not "up to one", and not the fizzle. `buildTokenCard` cannot build a
  Role. There is no Aura model, no Role SBA, no granted attack trigger, and no generic
  sacrifice action.

---

## 3. Call Forth the Tempest

- **Name / id:** Call Forth the Tempest — `81d6b979-251a-4736-86f0-35a6c8b492c9` (LTC, rare)
- **Cost / type:** `{5}{R}{R}{R}` (mana value 8); Sorcery; red
- **P/T:** none
- **Keywords:** Cascade (twice)
- **Oracle text:**

  > Cascade, cascade (When you cast this spell, exile cards from the top of your library until you exile a nonland card that costs less. You may cast it without paying its mana cost. Put the exiled cards on the bottom of your library in a random order. Then do it again.)
  > Call Forth the Tempest deals damage to each creature your opponents control equal to the total mana value of other spells you've cast this turn.

### Characteristics, zones and timing
- A sorcery; it is cast only at sorcery timing. It resolves, then goes to the graveyard
  (unless replaced).
- Mana value 8 (no X). "Costs less" in cascade therefore means mana value ≤ 7.

### Ability 1 — cascade, twice (two cast triggers)
- Cascade is a **triggered ability that triggers when the spell is cast**. "Cascade,
  cascade" means the spell has the keyword twice, so casting it puts **two separate
  cascade triggers** on the stack (above the spell).
- Both triggers are controlled by the caster. The caster chooses the order they are put
  on the stack. Because both do the same thing, the order affects which cascaded spell is
  cast first; it does not change the total.
- Each cascade trigger resolves independently:
  1. Exile cards from the top of the controller's library, one at a time, until a
     **nonland** card with **mana value strictly less than 8** is exiled. Mana value is
     the card's mana value as a card (for a split/DFC use the front face's mana value;
     for {X} in a cost, X is 0 for a card not on the stack). Land cards are skipped and
     remain exiled.
  2. That nonland card is exiled face up. The controller **may cast it without paying its
     mana cost** (an alternative cost; additional costs still apply, and timing
     restrictions are ignored for this permission). Casting it during resolution puts it
     on the stack above the remaining cascade trigger(s).
  3. Whether or not it was cast, all cards exiled this way (including the nonland card if
     not cast) are put on the **bottom of the library in a random order**.
- If the library is exhausted before finding a qualifying nonland card: the process
  stops, all exiled cards go to the bottom in a random order, and no spell may be cast.
  Exiling from an empty library does not cause a loss.
- If a cascaded spell is itself cast, it can trigger its own cast triggers (including
  cascade, and including "whenever you cast an enchantment spell" style triggers). Those
  spells are **cast** and therefore count for the damage clause if they are cast before
  Call Forth the Tempest resolves.
- Copies of Call Forth the Tempest (not cast) do not cascade, because cascade triggers on
  cast, not on becoming a copy.
- If Call Forth the Tempest is countered, the cascade triggers already on the stack still
  resolve (they triggered on cast and are independent of the spell's resolution).
- The random bottom-of-library order must come from the shared RNG and be recorded; it
  affects subsequent cascades, scries and tutors.

### Ability 2 — damage to each opponent's creature (spell effect)
- On resolution of the **spell itself** (after the cascade triggers have resolved):
  - Compute `N` = total mana value of **other** spells its controller has **cast this
    turn**. "Other" excludes Call Forth the Tempest itself. "Spells you've cast" excludes
    copies and excludes spells an opponent cast, even if you control the permanent that
    cast them? (No — "you've cast" means the spell's caster is you.) It includes spells
    cast earlier in the turn and spells cast during this spell's own cascade resolutions.
  - "Mana value of a spell" is the mana value as it was on the stack; for a spell with
    {X}, this is the value of X chosen as it was cast. Therefore the cast ledger must
    record the **mana value at cast time**, not the printed `cmc`, and must handle X.
  - It deals `N` damage to **each creature your opponents control** (one recipient per
    such creature), simultaneously, as a single damage event with multiple recipients.
  - It does **not** hit your own creatures and does not hit players or planeswalkers.
  - If `N == 0`, no damage is dealt at all: per the rules, 0 damage is not a damage event,
    so nothing that triggers on damage triggers. The implementation must special-case
    zero.
  - Each damaged creature is then checked by one SBA batch (lethal damage, deathtouch is
    irrelevant because the source is a sorcery, not a creature). Damage prevention and
    replacement effects apply per recipient.
- The damage source is Call Forth the Tempest, which is red. Protection from red prevents
  the damage to a creature that has it.

### Edge cases to encode
- Cascade-cast a spell, then CFTT resolves: that spell counts in `N`.
- Cascade-cast an enchantment while Generous Visitor is on the battlefield: Generous
  Visitor's cast trigger fires during cascade and resolves before CFTT; this cross-card
  interaction requires the shared cast-event stream.
- Cascade finds a modal/DFC/split card: use the correct face's mana value and
  characteristics.
- Cascade exiles a card with mana value exactly 8: it is skipped (must be strictly
  less), continue exiling.
- Library runs out mid-cascade: no cast, cards randomized to bottom.
- Two cascades: the second cascade resolves after the first cascaded spell (if any) has
  fully resolved and left the stack, because the cascaded spell was put above it.
- Countered CFTT: cascade triggers still resolve; the damage clause does not.
- `N` includes spells cast in previous main phases and combats of the same turn, but not
  spells cast by opponents.

### Shared primitives required
- Cascade keyword implementation as a cast trigger, repeated per keyword instance.
- Cast-trigger machinery and a shared cast-event stream (who, what, type, mana value at
  cast including X, was-copy).
- Exile-from-top-until loop, with land skipping and mana-value comparison.
- Alternative cost "without paying its mana cost" (ignores timing restrictions).
- Randomized bottom-of-library placement from the shared RNG.
- Library-empty handling.
- Per-turn cast ledger keyed by caster, excluding copies and the resolving spell.
- Dynamic amount computed at resolution.
- Multi-recipient simultaneous damage ("each creature your opponents control") with one
  SBA batch, zero-damage special case, and per-recipient prevention/protection.
- Damage source color tracking.
- Stack ordering of multiple cascade triggers and of spells cast during resolution.

### Status
- `audited` only. There is no cascade, no cast trigger, no cast ledger, no alternative
  cost, no random bottom placement and no multi-recipient damage. `parseCardEffects`
  would tag a single-target `damage` and apply it to one opponent; that is wrong for this
  card.

---

## 4. Yet Another Night in Vegas

- **Name / id:** Yet Another Night in Vegas — `876cf344-8d2d-4c7f-8faa-394682269931` (UNK, rare)
- **Cost / type:** `{2}{B}{B}`; Enchantment; black
- **P/T:** none
- **Keywords:** Surveil (catalog tag)
- **Oracle text:**

  > At the beginning of your upkeep, choose one that hasn't been chosen—
  > • See the sights — Surveil 3.
  > • Cause trouble — Target creature gets +1/+0 and gains menace until end of turn.
  > • Get lost — Each player exiles a creature they control until this enchantment leaves the battlefield.
  > • I'm fine! Let's go again! — All modes reset and can be chosen again. You lose 5 life.
  > • Go to bed — Sacrifice this enchantment.

### Characteristics, zones and timing
- A noncreature enchantment. It does not attack, block or have P/T.
- The trigger is "At the beginning of your upkeep" — only its controller's upkeep.
- This is a **modal triggered ability**: the mode is chosen as part of putting the
  triggered ability on the stack (not on resolution), and the chosen mode is public.
  Targets for the chosen mode are chosen at that time too.
- The mode is restricted to "one that hasn't been chosen" — the source must track, per
  permanent instance, which of the five modes have already been chosen on previous
  resolutions/activations. This is **persistent state on the source**, not a per-turn
  reset.
- The trigger is mandatory: if at least one mode is available, the controller must choose
  one. There is no "may".

### Mode analysis

**Mode 1 — See the sights: Surveil 3.**
- Surveil 3: look at the top three cards of your library, then put any number of them
  into your graveyard and the rest on top of your library in any order. This is a
  resolution procedure with a hidden-information choice; the human seat needs a real
  choice UI, the bot needs a deterministic policy. No target.
- If the library has fewer than three cards, surveil as many as exist.

**Mode 2 — Cause trouble: target creature gets +1/+0 and gains menace until end of turn.**
- Target: any creature (yours or an opponent's; not restricted to "you control"). Chosen
  when the ability is put on the stack. Illegal target at resolution → the mode does
  nothing, but the mode still counts as chosen.
- Effect: continuous +1/+0 and menace until end of turn (duration ends during the
  cleanup step). This is a continuous effect, not a counter; it must layer correctly with
  other pump and with the base P/T.
- Menace: the creature can't be blocked except by two or more creatures. This must be
  enforced in both combat paths; the bot's `defendAgainst` currently assigns at most one
  blocker and has no menace handling.
- If the creature is no longer on the battlefield at resolution, the effect still applies
  to nothing (the target is illegal and the mode does nothing).

**Mode 3 — Get lost: each player exiles a creature they control until this enchantment
leaves the battlefield.**
- Not a targeted effect. On resolution, **each player** (including the controller) who
  controls at least one creature **chooses** one creature they control and exiles it.
  - A player with no creatures exiles nothing.
  - The choice is made by each player independently; it is not a target.
  - "A creature they control" = a creature permanent on the battlefield, controlled by
    that player at resolution.
- The exile is **linked to this enchantment**: the exiled cards are exiled "until this
  enchantment leaves the battlefield." They are face up in exile and tracked per source
  instance.
- When this enchantment leaves the battlefield (by any means — sacrifice, destruction,
  bounce, exile), each card exiled this way is returned to the battlefield under its
  **owner's** control. Returning is a new object; it triggers "enters the battlefield"
  abilities and ETB replacement effects. If multiple cards return simultaneously, they
  enter simultaneously.
- If the enchantment leaves and later a new copy enters, the new copy's link is empty;
  the old exiles return only when the old instance leaves (they already did).
- If an exiled card would leave exile by another effect first, it is no longer linked and
  does not return on the enchantment leaving (it has changed zones).
- If the enchantment is a token and leaves, the linked cards still return (the link is
  tied to the object leaving the battlefield, not to the token's continued existence).
- Mode 3 can be chosen again after a reset (mode 4) and creates a second link; each
  instance returns its own exiles at the same time when the enchantment leaves. The
  returned creatures are separate objects; duplicates are allowed (they are different
  cards).

**Mode 4 — I'm fine! Let's go again!: All modes reset and can be chosen again. You lose 5
life.**
- Resolution:
  1. Lose 5 life (life loss, not damage; prevention/"can't lose life" effects apply).
  2. Reset the chosen-mode set for this source to empty, so all five modes (including
     mode 4 itself) become available again.
- Ordering nuance: mode 4 is chosen (and therefore marked as chosen) when the ability is
  put on the stack; its own effect then clears the set. After it resolves, the set is
  empty and mode 4 is available again. Whether the implementation marks-then-clears or
  clears-only, the observable result is an empty set.
- This mode is how the card cycles: modes 1, 2, 3, 5 can each be used once, then mode 4
  must be used (since it is the only unchosen mode), which resets everything.
- If the controller cannot lose 5 life (e.g., "you can't lose life this turn"), the life
  loss is skipped but the reset still happens.
- Losing life to 0 or less causes a loss as an SBA. The reset is not undone.

**Mode 5 — Go to bed: Sacrifice this enchantment.**
- On resolution, the controller sacrifices this enchantment (an effect, not a cost). If
  it is somehow no longer on the battlefield, nothing happens.
- Sacrificing it triggers any "whenever you sacrifice" abilities (including Kingpin,
  Wilson Fisk if present) and ends all mode-3 links, returning the exiled creatures.

### Edge cases to encode
- Modes are "chosen" at announcement; even a mode that fizzles (illegal mode-2 target) is
  consumed and cannot be chosen again until a reset.
- Mode 4 is required once modes 1, 2, 3 and 5 have all been used; the controller cannot
  skip it.
- Mode-3 exiles from a previous cycle must not be confused with a later cycle's exiles;
  each resolution is a separate link but all links return when the enchantment leaves.
- If the enchantment leaves the battlefield while a mode-3 trigger is on the stack, the
  trigger still resolves (it does not need the source) and exiles creatures "until this
  enchantment leaves" — but the enchantment has already left, so the link is immediately
  satisfied and those creatures return immediately (or, per the exact wording, the
  linked exile duration has already ended). The implementation must define the link
  relative to the source's current presence and handle this rare ordering.
- If two copies of the card exist, each tracks its own chosen-mode set and its own
  mode-3 links.

### Shared primitives required
- Modal triggered ability whose chosen mode is selected at announcement.
- Persistent per-source "modes already chosen" set with a reset instruction.
- Surveil N with hidden-information choice.
- Temporary continuous effect (+1/+0 and menace) with an until-end-of-turn duration, layered
  correctly.
- Menace enforcement in both seats.
- "Each player chooses a creature they control" (mandatory non-targeted choice) and
  per-player simultaneous exile.
- Linked exile "until this enchantment leaves the battlefield" with a per-source registry,
  return-to-battlefield (as new objects, with ETB processing) under owners' control, and
  handling of cards that left exile or of the source leaving early.
- Life loss (not damage) with prevention.
- Effect-based sacrifice of the source.
- Trigger for "whenever you sacrifice" so mode 5 interacts with Kingpin.
- Both seats must share the mode state, the links and the SBA/return paths.

### Status
- `audited` only. `parsePhaseTriggers` cannot express modal state, reset, exile-until-
  leaves, self-sacrifice or temporary keyword grants. `parseCardEffects` has no mode
  concept and its `surveil`/`lose_life` tags are trigger-blind.

---

## 5. Crowd of True Believers

- **Name / id:** Crowd of True Believers — `4b2fffb8-d538-4772-8fbc-9bec3b9c4d9c` (MSH, common)
- **Cost / type:** `{W}`; Creature — Human Citizen; white
- **P/T:** 1/2
- **Keywords:** none
- **Oracle text:**

  > {T}: Target creature you control that's attacking alone gets +1/+0 until end of turn. You gain 1 life.

### Characteristics, zones and timing
- A 1/2 white creature. It can attack, block, be targeted and destroyed normally.
- The activated ability uses `{T}` (tap this creature) as its cost, so:
  - It requires Crowd to be untapped.
  - It is subject to summoning sickness: a creature cannot pay a {T} cost unless it
    began its controller's most recent turn under that player's control (or has haste).
- No "Activate only as a sorcery" line → the ability is **instant speed** and may be
  activated any time the controller has priority, including during combat after
  attackers are declared.

### Ability 1 — tap, pump an attacker, gain life (activated)
- Cost: tap this creature.
- Timing: instant speed, empty or non-empty stack.
- Target: **"target creature you control that's attacking alone."**
  - "You control" — the target must be controlled by the ability's controller.
  - "That's attacking" — it must be an attacking creature in the current combat.
  - "Attacking alone" — it must be the **only attacking creature** in the combat. This is
    a property of the whole combat, not just of the target: if there are two or more
    attacking creatures (by any player? "attacking alone" is defined as the only attacking
    creature in the combat), the target is illegal. The attack ledger must expose the
    total number of declared/currently-attacking creatures.
  - If there is no legal target (no attackers, more than one attacker, or the sole
    attacker isn't yours), the ability cannot be activated.
  - Target legality is checked at announcement and again at resolution. If, at
    resolution, the target is no longer attacking alone (a second attacker appeared), no
    longer attacking, no longer a creature, or no longer controlled by the activator, the
    ability is countered by game rules and does nothing.
- On resolution:
  - Target gets **+1/+0 until end of turn** (continuous, not a counter).
  - Its controller (the activator) **gains 1 life**.
  - If the target is illegal at resolution, neither part happens (the life gain is part
    of the same resolving ability).
- Note the ability can target a creature that is attacking alone but not controlled by
  the ability's controller only if that player is the controller — the wording is
  "creature you control".
- If Crowd itself is the lone attacker, it is tapped (attacking does not tap it unless it
  attacked — it does tap when attacking unless vigilance, and Crowd has no vigilance), so
  it cannot pay the {T} cost. The ability is therefore most often used when a different
  creature attacks alone while Crowd stays back untapped.

### Edge cases to encode
- Activating during the declare-blockers step or after blocks: the target is still
  "attacking alone" as long as it's the only attacker; the pump can change combat math.
- Activating after the target has been blocked: still legal if it is the only attacker.
- A second attacker is put onto the battlefield attacking later (via an effect): the
  target is no longer attacking alone at resolution → fizzle, no pump, no life.
- The tap cost means the ability cannot be activated twice with one Crowd unless it is
  untapped in between.
- Summoning sickness: a Crowd that just entered cannot activate on that turn.
- The +1/+0 is a continuous effect; it must layer with other pump and end at cleanup.

### Shared primitives required
- Tap-as-cost activated ability, instant speed, with summoning-sickness enforcement.
- Attack-event ledger exposing the number of currently attacking creatures and an
  "attacking alone" predicate, plus a recheck at resolution.
- Creature-you-control targeting constrained by combat state.
- Continuous +1/+0 until end of turn, layered.
- Life gain.
- All-or-nothing fizzle when the single target becomes illegal.
- Both seats must use the same attacker ledger; the bot currently has no declared-attacker
  count.

### Status
- `audited` only. `canActivateTapAbility` checks tap/untap but not the combat predicate;
  there is no "attacking alone" state, no `until-end-of-turn` pump registry in the shared
  rules path, and `parseCardEffects` cannot express this ability.

---

## 6. Generous Visitor

- **Name / id:** Generous Visitor — `d1066ccd-a932-4d05-98da-11ae4675364e` (NEO, uncommon)
- **Cost / type:** `{G}`; Creature — Spirit; green
- **P/T:** 1/1
- **Keywords:** none
- **Oracle text:**

  > Whenever you cast an enchantment spell, put a +1/+1 counter on target creature.

### Characteristics, zones and timing
- A 1/1 green Spirit creature. Nothing special about its own body.
- The ability is a **cast trigger**: it triggers when its controller casts an enchantment
  spell, i.e. when the spell is put on the stack. It triggers before the spell resolves.
- The trigger goes on the stack **above** the enchantment spell that caused it, so it
  resolves first.

### Ability 1 — cast an enchantment, add a +1/+1 counter (triggered, targeted)
- Trigger event: "you cast an enchantment spell" — the spell's controller must be
  Generous Visitor's controller, and the spell must be an enchantment (an enchantment
  creature counts; a spell that is an enchantment on the stack because of a type-changing
  effect counts). Tokens are not cast and do not trigger it. Copies of spells are not
  cast and do not trigger it. Casting via cascade or "without paying its mana cost" **is**
  a cast and does trigger it.
- The trigger fires even if the enchantment spell is later countered (the cast already
  happened).
- Target: "target creature" — any creature on any battlefield (yours or an opponent's).
  Chosen when the trigger is put on the stack.
  - If there are **no legal creature targets** when the trigger would be put on the
    stack, the trigger is **not put on the stack at all** (a triggered ability that
    requires targets and has none is removed). No counter is placed.
  - If a target is chosen and becomes illegal at resolution, the trigger does nothing
    (countered on resolution).
- Effect: put one **+1/+1 counter** (typed) on the target. This is a counter, not a
  continuous pump, and it is permanent.
- Multiple enchantments cast in a turn → multiple separate triggers, each targeting a
  creature (they may target the same or different creatures).
- The trigger is mandatory; the controller must put it on the stack if a legal target
  exists and must choose a target.
- If Generous Visitor leaves the battlefield after the trigger is on the stack, the
  trigger still resolves (the source is not needed).
- If the trigger resolves and the target creature has since left, no counter (illegal
  target → fizzle).

### Edge cases to encode
- Casting an enchantment with no creatures on the battlefield: no trigger, no counter.
- Casting an enchantment creature: triggers (it is an enchantment spell).
- Casting an enchantment via cascade during Call Forth the Tempest: triggers, and the
  counter is placed before Call Forth the Tempest resolves.
- Copying an enchantment spell: no trigger (copies aren't cast).
- Trigger ordering with the enchantment spell on the stack: both cascade triggers (if
  any) and this trigger must be ordered by the controller; the APNAP/stack machinery
  already exists in `trigger-stack.ts` but the cast-event source does not.
- The counter is a typed +1/+1 counter, distinct from loyalty and fuse counters.

### Shared primitives required
- A shared cast-event stream (cast, not copied; spell type line at cast time; controller)
  feeding cast triggers.
- Triggered ability targeting with mandatory target, "not put on stack if no legal
  target", and resolution legality recheck.
- Typed +1/+1 counters (add).
- Trigger ordering with the spell on the stack.
- Both seats must emit and consume the same cast events; the bot has no cast events at
  all.

### Status
- `audited` only. `parsePhaseTriggers` has no cast trigger; `battlefield-entries.ts` has a
  single +1/+1 counter effect but only for The Great Henge's ETB path. No cast-event
  stream exists in either seat.

---

## 7. Giant Oyster

- **Name / id:** Giant Oyster — `2dab7498-c574-4ea6-8dee-e3e0991af018` (TSB, special)
- **Cost / type:** `{2}{U}{U}`; Creature — Oyster; blue
- **P/T:** 0/3
- **Keywords:** none
- **Oracle text:**

  > You may choose not to untap this creature during your untap step.
  > {T}: For as long as this creature remains tapped, target tapped creature doesn't untap during its controller's untap step, and at the beginning of each of your draw steps, put a -1/-1 counter on that creature. When this creature leaves the battlefield or becomes untapped, remove all -1/-1 counters from the creature.

### Characteristics, zones and timing
- A 0/3 blue creature. It can attack and block (though 0 power). It can be tapped by
  attacking, by its own ability, or by other effects.
- The untap-step choice is a **static permission** that lets the controller skip this
  creature's untap during their untap step.

### Ability 1 — choose not to untap (static, untap-step choice)
- During each of the controller's untap steps, the controller may choose **not** to
  untap Giant Oyster. If they choose not to, it stays tapped (if it was tapped).
- This is a special action available during the untap step; it is not an ability that
  uses the stack. The untap step normally has no priority; this permission is an
  exception that must be offered to the controller as a per-permanent choice.
- The choice is made per untap step, for this permanent only. Declining is the default
  (it untaps normally).
- If an effect says "untap all permanents" or "untap target creature", it still untaps
  Giant Oyster (the choice applies only to the normal untap-step turn-based action, not
  to explicit untap effects).
- The bot must have a policy for this choice (e.g., keep it tapped if a lock is active
  and useful).

### Ability 2 — tap to lock a creature (activated + linked continuous effect)
- Cost: `{T}` — tap this creature. Requires it to be untapped and not summoning sick.
- Timing: no timing restriction → instant speed.
- Target: **"target tapped creature."** Chosen at announcement.
  - Must be a creature that is **tapped** at announcement.
  - Legality is rechecked at resolution: if the target is no longer tapped (untapped in
    response), or no longer a creature, the ability is countered on resolution and no
    lock is created.
- On resolution, a **linked continuous effect** is created:
  1. For as long as Giant Oyster **remains tapped**, the target creature **doesn't untap
     during its controller's untap step** (an untap restriction, per creature, checked in
     every untap step of that creature's controller).
  2. At the beginning of **each of Giant Oyster's controller's draw steps**, put a
     **-1/-1 counter** (typed) on the target creature, for as long as Giant Oyster
     remains tapped.
  3. When Giant Oyster **leaves the battlefield** or **becomes untapped**, remove **all
     -1/-1 counters** from that creature.
- The effect is tied to the source's tapped state, not to a fixed duration. It ends the
  moment the source leaves or untaps.
- The draw-step trigger is part of this linked effect: it is a (delayed/continuous)
  triggered ability that fires on the controller's draw step while the condition holds.
  It uses the stack and can be responded to. If the target has left the battlefield at
  that moment, the trigger does nothing.
- Removing "all -1/-1 counters" removes only -1/-1 counters, not +1/+1, fuse, loyalty or
  any other kind. Other counters (and +1/+1 counters) remain.
- The "doesn't untap" restriction prevents the normal untap-step untap only; explicit
  "untap target creature" effects can still untap the locked creature (they bypass the
  restriction).
- If the source untaps (e.g., an opponent untaps it, or it untaps because the controller
  declined to keep it tapped), the lock ends and all -1/-1 counters on the target are
  removed.
- If the target creature is a 0-toughness creature after counters, it dies from SBA; the
  counters are removed later only if it is still on the battlefield when the source untaps
  or leaves (if it is in the graveyard, removing counters has no effect, but the removal
  instruction is a no-op on a nonexistent permanent).
- Multiple activations: because the {T} cost taps the source, it can normally only lock
  one creature. If it is untapped by an effect, it can activate again on a second
  creature, creating a second linked effect. Each linked effect tracks its own target and
  its own counter removal. When the source becomes untapped, **all** linked effects end
  and each removes all -1/-1 counters from its own target.
- If the source leaves the battlefield, all linked effects end and remove counters.

### Edge cases to encode
- Target untapped in response → ability fizzles, no lock.
- Target is tapped, lock created, then target becomes untapped by an effect (not the untap
  step): the lock's untap restriction is irrelevant while it is untapped, but the
  draw-step counter trigger still applies (the lock is tied to the source, not the
  target's state), and the counters remain until the source untaps/leaves.
- Source untaps while a draw-step trigger is on the stack: the trigger still resolves
  (it does not need the source), placing a counter; then the "remove all -1/-1 counters"
  from the untap also applies. Ordering must be well-defined; the remove happens as part
  of the untap event, and the trigger resolves after. Whichever resolves last wins for
  the counters; document the chosen ordering.
- Two locks on two creatures; source untaps once → both lose all -1/-1 counters.
- The draw-step trigger only on the **controller's** draw step, not each player's.
- The source attacking (tapping) is not an activation; it does not create a lock. But a
  source that is tapped by attacking still satisfies "remains tapped", and if a lock was
  created earlier (e.g., it was untapped by an effect and re-tapped by attacking), the
  lock persists. This interacts with the untap-step choice.

### Shared primitives required
- Untap-step choice ("you may choose not to untap this creature") offered per permanent
  to the human and a bot policy for the bot.
- Tap-as-cost activated ability with summoning-sickness enforcement.
- Targeted "tapped creature" with legality recheck.
- Linked continuous effects tied to a source state ("for as long as ~ remains tapped")
  with explicit end conditions (leaves battlefield, becomes untapped).
- Untap-step untap restrictions per creature, consulted by the shared untap engine.
- Draw-step trigger window and delayed/continuous triggered abilities that persist while
  a condition holds.
- Typed -1/-1 counters: add one per draw step, remove all of that type on end.
- Counter removal by type only (not all counters).
- Source-state event hooks (on untap, on leave battlefield) to fire end-of-effect cleanup.
- Both seats must share the untap engine, the restriction registry and the link
  registry.

### Status
- `audited` only. The untap step is unconditional in both seats; there is no "doesn't
  untap" flag, no untap-step choice, no draw-step trigger, no typed -1/-1 counter and no
  linked continuous effect. `parsePhaseTriggers` cannot express the draw-step trigger.

---

## 8. Aetherjacket

- **Name / id:** Aetherjacket — `0a29c8a5-fd98-422c-9518-2db0993495e5` (DFT, common)
- **Cost / type:** `{3}`; Artifact Creature — Thopter; colorless
- **P/T:** 2/1
- **Keywords:** Flying, Vigilance
- **Oracle text:**

  > Flying, vigilance
  > {2}, {T}, Sacrifice this creature: Destroy another target artifact. Activate only as a sorcery.

### Characteristics, zones and timing
- A colorless 2/1 artifact creature. It is both an artifact and a creature; it can be
  targeted by artifact removal and creature removal.
- Flying: can only be blocked by creatures with flying or reach; it can block only
  creatures with flying or reach? (Flying affects blocking: a creature with flying can't
  be blocked except by flying/reach; and it can't block non-flying? No — a flying
  creature can block a non-flying attacker normally; flying only restricts what can block
  it. Reach lets a creature block flyers. The exception: a creature with flying can block
  any creature; it is only the "can't be blocked except by..." part that matters.) It
  must be enforced in both combat paths.
- Vigilance: attacking doesn't cause it to tap. `doesAttackTapCard` already returns false
  for Vigilance by text match, but combat must not tap it and must still allow it to
  block.

### Ability 1 — mana + tap + sacrifice, sorcery timing (activated)
- Cost: `{2}` + `{T}` + sacrifice this creature. All paid at activation.
  - Requires mana `{2}`, the creature untapped, and the creature on the battlefield.
  - It is a creature, so `{T}` requires it to have been under its controller's control
    since their most recent turn began (or have haste).
  - The sacrifice is a cost; the creature is gone before resolution.
- Timing: "Activate only as a sorcery" → main phase, empty stack.
- Target: **"another target artifact."**
  - "Another" excludes Aetherjacket itself. Targets are chosen before costs are paid, so
    the exclusion is evaluated while Aetherjacket is still on the battlefield.
  - Any artifact on the battlefield controlled by any player (including your own other
    artifacts). It need not be a creature.
  - If there is no other artifact, the ability cannot be activated.
  - Protection/hexproof: an opponent's artifact with hexproof cannot be targeted by you;
    your own artifacts with hexproof can (you control the ability). Protection from
    colorless can stop targeting by a colorless source.
- On resolution: destroy the target artifact.
  - Indestructible artifacts are not destroyed.
  - A regeneration shield applies only if the artifact is also a creature with
    regeneration; a noncreature artifact cannot regenerate (regeneration is a creature
    ability). If it is an artifact creature with a regeneration shield, the shield
    replaces the destruction.
  - If the target is illegal at resolution (left the battlefield, gained protection),
    the ability does nothing.

### Edge cases to encode
- Only artifact on the battlefield is Aetherjacket: cannot activate ("another").
- Target artifact becomes a creature after announcement: still a legal target (it is
  still an artifact).
- Target is an artifact creature that regenerates: destruction is replaced.
- Target gains indestructible: destroy does nothing.
- Activating with exact mana: `{2}` must be payable; `{T}` needs it untapped.
- Flying/vigilance must be enforced; the current combat is ad hoc and the bot does not
  enforce flying.

### Shared primitives required
- Activated ability with three costs: mana, tap, sacrifice; sorcery timing.
- Artifact targeting with "another" exclusion.
- Destroy effect with indestructible and regeneration handling for artifacts and artifact
  creatures.
- Flying enforcement (blocking legality) in both combat paths.
- Vigilance enforcement (attack does not tap; can still block) in both paths.
- Generic sacrifice-as-cost action (shared with Kingpin's sacrifice trigger and other
  cards).
- Both seats must call the same combat legality hooks.

### Status
- `audited` only. `isEquipment`/`isTreasure` exist but there is no artifact-targeting
  spec, no destroy-with-indestructible/regeneration path, no generic sacrifice cost, and
  no central flying/vigilance enforcement in combat or in `defendAgainst`.

---

## 9. Kingpin, Wilson Fisk

- **Name / id:** Kingpin, Wilson Fisk — `f4f16314-d2eb-4117-8b28-4404c82e7343` (MSC, rare)
- **Cost / type:** `{3}{B}`; Legendary Creature — Human Villain; black
- **P/T:** 3/6
- **Keywords:** Menace (and "Treasure" tag)
- **Oracle text:**

  > Menace
  > Whenever you sacrifice Kingpin or another creature, create two Treasure tokens. This ability triggers only once each turn. (They're artifacts with "{T}, Sacrifice this token: Add one mana of any color.")

### Characteristics, zones and timing
- A legendary 3/6 black creature. Legend rule applies: if a player controls two or more
  legendary permanents with the same name, that player chooses one and the rest go to the
  graveyard (an SBA).
- Menace: it can't be blocked except by two or more creatures. Must be enforced in both
  combat paths.

### Ability 1 — Menace (static)
- Enforced at block declaration: an attacker with menace is either blocked by two or more
  creatures or not blocked at all. A single blocker is illegal.
- The bot's `defendAgainst` assigns at most one blocker; it must learn the menace rule.
- Menace does not prevent being targeted or damaged.

### Ability 2 — whenever you sacrifice Kingpin or another creature (triggered)
- Trigger event: **"you sacrifice Kingpin or another creature."**
  - "You" = Kingpin's controller. Only sacrifices performed by that player trigger it;
    an opponent sacrificing their own creature does not.
  - "Kingpin or another creature": the sacrificed permanent must be a creature at the
    time it was sacrificed. This includes Kingpin itself (it is a creature) and any other
    creature the controller sacrifices.
  - Sacrifices as a **cost** (e.g., Aetherjacket, Living Lectern) and sacrifices as an
    **effect** (e.g., Goblin Bomb's activated cost includes a sacrifice, Yet Another
    Night in Vegas mode 5) both trigger. Any "sacrifice" instruction controlled by the
    player counts, including sacrificing a token.
  - State-based-action "sacrifices" (legend rule, planeswalker uniqueness) are not
    "you sacrifice" and do not trigger; only explicit sacrifice instructions.
- The trigger goes on the stack after the sacrifice event. If Kingpin itself was
  sacrificed, it is already in the graveyard when the trigger resolves; the trigger still
  resolves (it does not need the source).
- Effect: create **two Treasure tokens**.
  - Each Treasure token is an artifact token with name "Treasure", type "Token Artifact —
    Treasure", and "{T}, Sacrifice this artifact: Add one mana of any color."
  - Two separate tokens, created simultaneously.
  - They enter untapped and are controlled by the player who sacrificed.
  - The token's mana ability is a mana ability: it doesn't use the stack and can't be
    responded to; it can be activated any time the player has priority (including while
    casting a spell) and requires the token untapped and sacrificed as part of the cost.
  - If the tokens can't be created (e.g., a replacement effect), the instruction is
    modified accordingly; there is no "may".
- **"This ability triggers only once each turn."** — the ability has a per-turn cap.
  - The first qualifying sacrifice in a turn triggers it; any later qualifying sacrifice
    in that same turn does not trigger it.
  - The cap is per source instance per turn and resets at the beginning of each turn.
    With multiple copies of the ability (e.g., a non-legendary copy effect), each instance
    has its own cap; the legend rule usually prevents two Kingpins, but a copy that is
    explicitly non-legendary would still have its own ability instance.
  - The cap should be marked when the trigger is put on the stack (or triggers), so a
    second sacrifice while the first trigger is still on the stack does not add a second
    trigger.
- If the sacrifice happens during the resolution of a spell or ability, the trigger goes
  on the stack above the remaining resolution and resolves afterward.
- If Kingpin is sacrificed, the trigger's controller is the player who controlled Kingpin
  at the moment of the sacrifice (last known controller), which is the sacrificing
  player.

### Edge cases to encode
- Sacrificing Kingpin to its own... it has no sacrifice ability, but another effect can
  sacrifice it; the trigger fires.
- Sacrificing a creature to Aetherjacket's cost: both Aetherjacket's ability and
  Kingpin's trigger go on the stack; Kingpin's trigger resolves after.
- Sacrificing yet another Night in Vegas (mode 5): triggers Kingpin's ability.
- Sacrificing a Treasure token (not a creature) does not trigger.
- Two qualifying sacrifices in one turn: only one trigger total.
- Reset of the once-per-turn flag at the start of each turn (not each upkeep).
- Treasure tokens entering: two separate permanents, each with its own mana ability;
  sacrificing one for mana does not trigger Kingpin (Treasure is not a creature).
- Menace in combat for both seats.
- Legend rule if a second Kingpin is created.

### Shared primitives required
- Menace enforcement in both combat paths (block legality).
- Shared sacrifice-event ledger (who, what, whether it was a creature, when) emitted by
  costs, effects and SBA-awareness (exclude SBA sacrifices).
- Triggered ability on sacrifice filtered by controller and creature-ness.
- Per-source, per-turn "triggers only once each turn" cap with correct reset timing.
- Treasure token creation (existing `buildTokenCard` Treasure is usable, but tokens must
  be real permanents with the mana ability and be creatable in multiples).
- Treasure mana ability (mana ability, no stack, sacrifice as cost) shared by both seats.
- Trigger ordering with the stack.
- Legend rule SBA.
- Both seats must share the sacrifice ledger and the once-per-turn flags.

### Status
- `audited` only. There is no sacrifice event, no sacrifice trigger, no once-per-turn
  trigger cap, and no menace enforcement; `parseCardEffects` has no create-two-treasure
  shape tied to a sacrifice trigger. `buildTokenCard` can build the Treasure but nothing
  creates it here.

---

## 10. The Dogronmaster

- **Name / id:** The Dogronmaster — `e1c87a1b-cb0f-4235-b597-8efd0ce50c5c` (UNK, rare)
- **Cost / type:** `{2}{W}{R}{G}`; Legendary Creature — Dragon Dog; white/red/green
- **P/T:** 3/2
- **Keywords:** Flying
- **Oracle text:**

  > Flying
  > Whenever The Dogronmaster or another Dragon or Dog enters the battlefield under your control, create a token that's a copy of the card Armadillo Cloak and attach it to that creature.

### Characteristics, zones and timing
- A legendary 3/2 Dragon Dog. Legend rule applies.
- Flying enforced in combat.
- The ability is an **ETB trigger** (a triggered ability, uses the stack) that fires for
  this card itself and for other Dragons/Dogs entering under its controller's control.

### Ability 1 — Flying (static)
- Blocking legality: can't be blocked except by creatures with flying or reach. Enforce in
  both combat paths.

### Ability 2 — Dragon/Dog ETB → token copy of Armadillo Cloak attached (triggered)
- Trigger event: "The Dogronmaster or another Dragon or Dog enters the battlefield under
  your control."
  - It triggers when **The Dogronmaster itself** enters the battlefield under its
    controller's control (it is a Dragon Dog). The ability's source is the entering
    permanent; the trigger goes on the stack after it enters.
  - It also triggers when **another** Dragon or Dog enters the battlefield under its
    controller's control. "Another" means a Dragon or Dog other than The Dogronmaster.
  - A creature that is both a Dragon and a Dog (including Dogronmaster itself) triggers
    it **once** per entering event, not twice.
  - "Under your control": only creatures entering under the controller's control. A
    Dragon entering under an opponent's control does not trigger.
  - The creature must actually have the Dragon or Dog subtype at the moment it enters.
    A creature that becomes a Dragon later does not trigger; a Dragon that loses the
    subtype before it enters does not trigger.
  - Tokens that enter as Dragons/Dogs trigger it (they are permanents entering the
    battlefield, even though not cast).
  - Multiple Dragons/Dogs entering simultaneously (e.g., a spell creating several or a
    board wipe returning several) trigger it once per entering creature; each trigger is
    separate.
- Effect: "create a token that's a copy of the card Armadillo Cloak and attach it to that
  creature."
  - "A token that's a copy of the card Armadillo Cloak" — a **token copy of a card**, not
    of a permanent. It copies Armadillo Cloak's copiable values (name, mana cost, color,
    type line, rules text) and has no relationship to any Armadillo Cloak permanent in
    the game. It is created directly on the battlefield.
  - Armadillo Cloak (catalog `fa232c65-dbb4-4414-bd95-b3bbd321c653`): `{1}{G}{W}`;
    Enchantment — Aura; "Enchant creature / Enchanted creature gets +2/+2 and has
    trample. / Whenever enchanted creature deals damage, you gain that much life."
  - The token is an Aura. On creation it is **attached to "that creature"** — the
    creature whose entering triggered the ability.
  - The Aura token is controlled by the player who controls the trigger (Dogronmaster's
    controller).
  - It grants +2/+2 and trample (continuous static effect) to the enchanted creature.
  - It has the triggered ability "Whenever enchanted creature deals damage, you gain that
    much life." This is a triggered ability of the Aura, controlled by the Aura's
    controller; it triggers on **any** damage dealt by the enchanted creature (combat
    damage, fight, ping), for the amount dealt, and gains that much life. If the enchanted
    creature deals damage simultaneously to multiple recipients, the trigger fires once
    per damage event? Per rules, "whenever enchanted creature deals damage" triggers once
    per damage event; if it deals combat damage to multiple blockers simultaneously, it is
    one damage event with multiple recipients and the ability triggers once (the total
    life gained equals the total damage dealt). Implement consistently.
- Attachment edges:
  - If the creature that triggered the ability has left the battlefield by the time the
    trigger resolves, the token copy is still created but cannot be attached to it. An
    Aura that would enter the battlefield attached to an illegal object instead enters
    unattached and is then put into its owner's graveyard by SBA (and, being a token,
    ceases to exist). Net effect: no lasting Aura.
  - If the creature is on the battlefield but has shroud/hexproof by resolution, the Aura
    can still be attached because the attach is not a targeted activation? The Aura's
    "Enchant creature" restricts what it can be attached to; an Aura entering attached
    ignores targeting but must still be able to enchant the permanent. If it cannot
    (e.g., the creature has protection from the Aura's colors — the Armadillo Cloak token
    is green and white), the attachment is illegal and the Aura goes to the graveyard.
  - If another Aura is already attached to the creature, both stay (Auras stack; only
    Roles overwrite each other).
  - If the enchanted creature later leaves the battlefield, the Aura token goes to the
    graveyard and ceases to exist.
  - If the Aura token is destroyed/exiled, it ceases to exist; the creature loses the
    bonuses.
- If Dogronmaster leaves the battlefield before the trigger resolves, the token is still
  created (the trigger does not need the source).
- If the ability is copied, the copy also creates a token copy (triggered ability copies
  resolve independently).

### Edge cases to encode
- Dogronmaster entering: triggers itself, creates an Armadillo Cloak attached to itself.
- A second Dragon entering: one trigger; a Dragon Dog entering: one trigger (not two).
- A Dog entering under an opponent's control: no trigger.
- A non-Dragon, non-Dog entering: no trigger.
- Multiple simultaneous entries: multiple triggers, resolved one at a time, each attaching
  to its own creature.
- Triggered creature dies before resolution: token created, fails to attach, ceases to
  exist.
- Triggered creature has protection from green and/or white at resolution: the Aura
  cannot enchant it; it goes to the graveyard.
- The token copy is a token (ceases to exist if it leaves), not a card; it must not be
  placed in a graveyard as a card for later recursion.
- The Aura token's damage trigger and life gain must work for combat damage and
  noncombat damage.
- Legend rule if a second Dogronmaster is created.
- Flying in combat.

### Shared primitives required
- ETB trigger filtered by subtype (Dragon or Dog) and controller, firing for the source
  itself and for others.
- Simultaneous multi-permanent ETB event handling and trigger collection.
- Token copy of a **card**: copy copiable values from the catalog (name, cost, colors,
  types/subtypes, rules text, P/T), with no link to any real card in the game.
- Token Aura creation attached to a specific entering creature, with attach legality
  (enchant creature, protection, shroud not relevant to attach but "can't be enchanted"
  is), and the unattached/illegal Aura SBA (goes to graveyard, token ceases to exist).
- Aura static grants (+2/+2, trample) layered correctly.
- Aura triggered ability "whenever enchanted creature deals damage, you gain that much
  life" with a damage-event ledger carrying source and amount (and correct handling of
  simultaneous multi-recipient damage).
- LKI for a creature that left before the trigger resolves.
- Flying enforcement.
- Legend rule SBA.
- Both seats must share the copy factory, the Aura/attachment store, the damage ledger and
  the trigger stack.

### Status
- `audited` only. There is no ETB-by-subtype trigger, no token copy of a card, no Aura
  model or attach-on-entry, no damage-event ledger for the granted lifegain trigger, and
  no flying enforcement. `buildTokenCard` cannot produce this token.

---

## Slice primitive matrix

| Card | Counters | Static/continuous | Replacement/SBA | Triggered | Activated costs | Targeting | Combat |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Goblin Bomb | typed fuse add/remove | — | — | upkeep, optional coin flip | remove-5-counters + sacrifice, instant | player or planeswalker | — |
| Living Lectern | — | Role +1/+1; granted attack trigger | Role overwrite SBA; unattached-Aura SBA | granted "on attack, scry 1" | mana + sacrifice, sorcery | up to one other creature you control | — |
| Call Forth the Tempest | — | — | — | cascade x2 (cast) | alternative "without paying" | — | mass damage to opponents' creatures |
| Yet Another Night in Vegas | — | +1/+0 & menace until EOT | linked exile until leaves; self-sacrifice | upkeep modal with persistent chosen set | — | creature (mode 2) | menace |
| Crowd of True Believers | — | +1/+0 until EOT | — | — | tap | creature you control attacking alone | attacking-alone ledger |
| Generous Visitor | +1/+1 add | — | — | cast enchantment (you) | — | any creature | — |
| Giant Oyster | -1/-1 add, remove-all-by-type | untap restriction; "for as long as tapped" | end-on-leave/untap cleanup | draw-step delayed trigger | tap | tapped creature | — |
| Aetherjacket | — | flying, vigilance | destroy w/ indestructible/regeneration | — | mana + tap + sacrifice, sorcery | another artifact | flying, vigilance |
| Kingpin, Wilson Fisk | — | menace | legend rule | on-sacrifice, once per turn | — | — | menace |
| The Dogronmaster | — | flying; Aura +2/+2 & trample | Aura attach SBA; legend rule | ETB Dragon/Dog; damage→lifegain | — | — | flying, trample |

## Cross-cutting implementation order implied by this slice

1. **Shared event stream** (cast, enters-battlefield, sacrifice, damage, untap, leave
   battlefield) emitted by both seats. This is the backbone for Call Forth the Tempest,
   Generous Visitor, Kingpin and The Dogronmaster, and it is absent today.
2. **Typed counters** (`+1/+1`, `-1/-1`, fuse, loyalty) with add, remove-one,
   remove-all-of-type, and the separation of loyalty from +1/+1. Needed by Goblin Bomb,
   Generous Visitor and Giant Oyster; the one Great Henge path is not enough.
3. **Generic sacrifice** as an action, as a cost, and as a trigger (with a once-per-turn
   cap). Needed by Living Lectern, Yet Another Night in Vegas, Aetherjacket and Kingpin.
4. **Aura/Role attachment model** with attach-on-entry, static grants, granted triggered
   abilities, the Role-overwrite SBA and the unattached/illegal Aura SBA. Needed by
   Living Lectern and The Dogronmaster.
5. **Token system** beyond Treasure/Spirit Soldier: Role token, token copy of a card,
   token Aura, Treasure in multiples. Needed by Living Lectern, Kingpin and The
   Dogronmaster.
6. **Cascade + alternative costs + cast ledger.** Needed by Call Forth the Tempest.
7. **Untap-step engine** with per-permanent "doesn't untap", "choose not to untap", and a
   draw-step trigger window. Needed by Giant Oyster.
8. **Continuous-effect durations and layering** ("until end of turn", "for as long as ~
   remains tapped") plus a per-creature untap-restriction registry. Needed by Crowd,
   Yet Another Night in Vegas, Giant Oyster.
9. **Linked exile "until source leaves"** with return-to-battlefield. Needed by Yet
   Another Night in Vegas.
10. **Modal triggered ability with persistent per-mode state and reset.** Needed by Yet
    Another Night in Vegas.
11. **Combat enforcement**: flying, vigilance, menace, attacking-alone ledger, destroy
    with indestructible/regeneration, and the same hooks in `defendAgainst`. Needed by
    Crowd, Aetherjacket, Kingpin and The Dogronmaster.
12. **Coin-flip RNG.** Needed by Goblin Bomb.
13. **Player/planeswalker targeting and damage** with loyalty counters and source color.
    Needed by Goblin Bomb.
14. **Randomized library-order operations and library-empty handling.** Needed by call
    cascade.

None of this is implemented by this audit. The rows remain `pending` in
`coverage.csv`; this document only records what 100% rules support requires for the
human and bot seats.
