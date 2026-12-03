# Batch 7, slice 10 — rules audit (data rows 691–700)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 691–700 excluding
  the header (batch 7, slice 10).
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, type line, Oracle text, P/T, colors, keywords and
  printing were read from that table by `scryfall_id`.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human
  and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- One row in this slice (`The Windy City`) is a **Plane**, not a standard Magic card: it
  has no mana cost, is never cast, and only functions inside the Planechase variant.
  Its section documents the whole missing game mode; it cannot be expressed as a card
  in the normal table without that subsystem.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 691 | 7 | Skyclave Shadowcat | b27fcfc5-a1a9-4b21-8240-2ed6346c64e1 | ZNR, uncommon |
| 692 | 7 | Cryptolith Rite | 0a4e707f-b760-434d-ba97-a0fe651f3f6a | INR, rare |
| 693 | 7 | Oran-Rief Recluse | 50032356-0eb1-4044-9843-d9b5d664b20e | DDM, common |
| 694 | 7 | Illuminated Folio | 73d473d9-f52e-4357-b25a-e8bdcc833f09 | SHM, uncommon |
| 695 | 7 | Showstopper | 2fd1f68b-3f16-484e-95c9-5cfa8da218c9 | DGM, uncommon |
| 696 | 7 | Saltwater Stalwart | ae11adef-57b1-4f39-951b-cd4d5c0a0b80 | BBD, common |
| 697 | 7 | The Windy City | 6a88e7e7-a6f9-4ef2-b817-710546d3e8be | OUNK, common |
| 698 | 7 | Flailing Manticore | 6eee8c2e-bda7-4bf9-80fe-87d96024ca8b | MMQ, rare |
| 699 | 7 | Junk Golem | c9410da0-5693-456f-afa8-cb92ac176847 | ODY, rare |
| 700 | 7 | Cardboard Carapace | 059fc73f-7a00-4014-9e92-75765798cf2d | UGL, rare |

## Shared primitive inventory (what exists today)

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (with hybrid solving), `getManaCostTotal`, `canPayMana`,
    `spendMana` — mana parsing/payment from a colored pool.
  - `cardHasKeyword` — matches the `keywords` column and standalone Oracle keyword
    lines. Usable to detect Flying, First strike, Reach, Kicker, Enchant. It is a text
    matcher, not an enforcement engine.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus a single numeric
    counter value. **Only +1/+1 counters are modeled**, and they are not typed.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`.
  - `isInstantSpeed`, `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `parsePhaseTriggers` (upkeep/end; draw/life/proliferate/scry only; no
    intervening-if, no optional/unless costs, no graveyard conditions).
  - `parseCardEffects` — text matcher producing `ParsedCardEffect[]`; **not a
    resolver.** It tags `surveil`, `create_token`, `proliferate`, `draw`, `gain_life`,
    `lose_life`, `scry`, `tutor`, `damage`, `destroy_or_exile_target`,
    `counter_spell`; it is zone-, trigger-, target- and condition-blind.
  - `getTargetingSpec` — destroy/exile/bounce/damage to **permanents only**, hard-coded
    for a few names and generic patterns; no "creature with flying" filter, no "opponent
    controls" filter, no "target player".
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries` (single
  The Great Henge helper), `recursion-power`, `equipment`, `rhonas`, `xenagos`,
  `bloom-tender`. The equipment module is the only attachment helper; it models
  Equipment, not Auras, and grants only a fixed keyword set.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch`, `buildTokenCard` (Treasure and a white 1/1 Spirit Soldier
    only), Scry/Surveil modal (reorder only), `LibrarySearchModal`.
  - Counters are **one numeric `counters` field per permanent**, reused as loyalty for
    planeswalkers and as +1/+1 for creatures. There is no typed counter store, no
    keyword-counter model, and no separate -1/-1 layer. `getInitialBattlefieldCounters`
    is planeswalker-specific.
  - Combat exists (attack/block/damage/dies), but keyword enforcement is ad hoc:
    flying, first strike, reach, menace, lifelink are not centrally enforced and not
    consulted by the combat resolver as a rules engine.
  - Mana pool is fractional/colored per player, with the phase-end emptying behavior
    described in the README; payment uses `parseManaCostDetailed`/`spendMana`.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, a simple combat model with `lifelink`
    on `IncomingAttacker`, and two narrow custom events (`damage_you`,
    `remove_your_permanent`). No stack, no priority, no triggered-ability machinery, no
    typed counters, no discard-as-cost, no "any player may activate", no Auras, no
    Planechase.
- **No Planechase support exists at all.** `planeswalk`/`planechase`/`chaos ensues` do
  not appear in the rules or table code; the only "Planeswalker" strings are the
  card type and a default player name.

Nothing below may be implemented as a second, bot-only approximation. The human and
bot seats must call the same resolver (the README's parity rule).

---

## 1. Skyclave Shadowcat

- **Name / id:** Skyclave Shadowcat — `b27fcfc5-a1a9-4b21-8240-2ed6346c64e1` (ZNR, uncommon)
- **Cost / type:** `{3}{B}`; Creature — Cat Horror; 3/3; black
- **Keywords:** none
- **Oracle text:**

  > `{1}{B}`, Sacrifice another creature: Put a +1/+1 counter on this creature.
  > Whenever a creature you control with a +1/+1 counter on it dies, draw a card.

### What must be implemented

Characteristics:
- Black 3/3 Cat Horror. Cast at sorcery timing for `{3}{B}` (one black pip). Enters
  untapped with summoning sickness; no haste. Normal combat and death.

Activated ability `{1}{B}, Sacrifice another creature: Put a +1/+1 counter on this creature.`:
- Activated ability, **not** a mana ability: it uses the stack, can be responded to, and
  can be activated any time its controller has priority (instant speed, any turn), any
  number of times while the cost can be paid.
- Costs, paid at activation: `{1}` (generic) + `{B}` (one black) + **sacrifice another
  creature**.
  - "Another creature" means a creature its controller controls other than Skyclave
    Shadowcat itself. Shadowcat cannot be the sacrificed creature. If the controller
    controls no other creature, the ability is illegal to activate.
  - The sacrifice is a cost: it happens before the ability resolves and cannot be
    responded to, cannot be prevented/regenerated, ignores indestructible, and is a real
    battlefield→graveyard zone change. It fires the sacrificed creature's dies/leaves
    triggers, any "whenever a creature dies" triggers, and this card's own dies trigger
    if the sacrificed creature had a +1/+1 counter on it.
  - If the chosen creature is somehow no longer legal at the moment of payment, the
    activation is illegal; validate the sacrifice as part of activation.
- On resolution: put one +1/+1 counter on Skyclave Shadowcat (the source). This is the
  effect, not a cost. If Shadowcat has left the battlefield before resolution (for
  example sacrificed in response, or destroyed by a trigger caused by the sacrifice),
  the ability resolves and does nothing — no counter.
- Note the intentional synergy/ordering: sacrificing a creature that already has a +1/+1
  counter both pays the cost and triggers the draw ability; the counter on Shadowcat is
  added afterwards when this ability resolves.

Triggered ability `Whenever a creature you control with a +1/+1 counter on it dies, draw a card.`:
- A "dies" trigger (battlefield→graveyard). It is mandatory ("Whenever", no "may").
- Condition checks **at the moment of death using last-known information**: the
  permanent must have been a creature, controlled by this ability's controller, and it
  must have had at least one **+1/+1 counter** (any number ≥ 1; other counter types do
  not count) as it died. A creature with a -1/-1 counter only does not qualify; a
  creature with both qualifies only if at least one +1/+1 counter remains after the
  simultaneous counter annihilation (see edge cases).
- "dies" excludes leaving the battlefield by any other means: exile, bounce to hand,
  tuck to library, phasing, or a replacement effect that exiles instead of putting it
  into the graveyard. Those do not trigger.
- "you control" means the creature's controller at the moment it died is this card's
  controller. If control changed before death, the current controller's Shadowcat
  triggers, not the previous controller's.
- The trigger goes on the stack; drawing happens on resolution. Token creatures count
  (a token with a +1/+1 counter that dies triggers the draw; the token then ceases to
  exist in the graveyard, which does not affect the trigger).
- If Skyclave Shadowcat itself dies while carrying a +1/+1 counter, its own trigger
  fires (it is a creature its controller controls with a counter); the trigger belongs
  to the last-known information of the dying object.
- Multiple Shadowcats are separate sources; each triggers independently for the same
  death.
- Draw from an empty library: the draw is replaced by the state-based loss of the game
  for the drawing player.

Choices, seats and edge cases:
- Human: choose the sacrificed creature (must exclude Shadowcat), pay `{1}{B}`, then
  resolve the counter; the draw trigger must be surfaced as a stack object, not applied
  instantly.
- Bot: must evaluate sacrificing a creature against the value of a +1/+1 counter and a
  card; must not offer Shadowcat as its own sacrifice; must detect the draw trigger.
- Edge: sacrificing a creature whose death has a replacement effect that exiles it (for
  example a "dies, exile instead" effect) means the creature did not die, so no draw —
  the sacrifice is still paid.
- Edge: +1/+1 and -1/-1 counters annihilate as a state-based action. If a creature is
  destroyed simultaneously with (or because of) counter annihilation that removes its
  last +1/+1 counter, the last-known information at death may show no +1/+1 counter, so
  no draw. The engine must resolve counters as a state-based action before the dies
  trigger is evaluated, not by inspecting a single merged number.
- Edge: if the ability's only legal other creature is a token, the token can be
  sacrificed normally.
- Edge: a creature that is both an artifact and a creature, or a face-down 2/2, is still
  a creature for "another creature" and for the trigger (face-down cards have no +1/+1
  counters unless something put them there).

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`canPayMana`/`spendMana`, zone
  structures, combat/death handling, `isPermanentCard`.
- **Missing:**
  - A **typed counter model** differentiating `+1/+1` from `-1/-1` (and all other counter
    types), with state-based counter annihilation.
  - A generic **activated-ability resolver** with the stack, priority, mana + non-mana
    costs, and sacrifice-as-cost; shared by human and bot.
  - A **dies trigger** system that snapshots last-known information (types, controller,
    counters) and queues an independent trigger after state-based actions.
  - A "sacrifice another creature" cost filter (exclude the source; require a controlled
    creature).
  - A "draw a card" effect that handles an empty library as a loss.

---

## 2. Cryptolith Rite

- **Name / id:** Cryptolith Rite — `0a4e707f-b760-434d-ba97-a0fe651f3f6a` (INR, rare)
- **Cost / type:** `{1}{G}`; Enchantment; green
- **Keywords:** none
- **Oracle text:**

  > Creatures you control have "{T}: Add one mana of any color."

### What must be implemented

Characteristics:
- Green enchantment, cast at sorcery timing for `{1}{G}` (one green pip). No body; it is
  not a creature and never attacks or blocks.

Static continuous ability:
- This is a **continuous static ability** (layer 6, adding abilities) that grants every
  creature its controller controls the activated mana ability `{T}: Add one mana of any
  color.`
  - The set is **dynamic**, not locked at resolution: it applies to creatures already on
    the battlefield, creatures that enter later, and creatures that come under its
    controller's control later; it stops applying the instant a creature leaves the
    battlefield, stops being a creature, or changes controller. Re-derive it on every
    state change, not once on entry.
  - It includes **token creatures**: tokens are creatures and get the ability.
  - It includes creatures that are also artifacts, lands, or face-down 2/2s (a face-down
    creature is still a creature and gains the ability).
  - It does **not** apply to noncreatures (including Vehicles that are not currently
    creatures, and lands that are not animated) and does **not** apply to opponents'
    creatures.
- The granted ability is a **mana ability**: it has no target, adds mana, and does not
  use the stack; it cannot be responded to and can be activated while casting a spell or
  paying a cost. The controller of the creature is the player who activates it (only
  their own creatures).
- The `{T}` cost means the creature must be **untapped** and must **not be summoning
  sick** (rule 302.6 applies to any activated ability with `{T}`, including mana
  abilities). A creature that entered this turn under its controller's control, or that
  changed controller this turn, cannot use it until its controller's next turn begins,
  unless it has haste (haste removes the summoning-sickness restriction).
- On resolution/production, the activating player **chooses one of the five colors**
  (W/U/B/R/G) and adds exactly one mana of that color to their mana pool. The choice is
  part of producing the mana, not an additional cost; it is made at activation. The
  creature's own colors are irrelevant — a green creature can make black mana.
- The mana is normal mana: it can pay any cost of that color, it empties at the end of
  the step/phase per the existing pool rules, and it can be used to pay generic costs.
- If a creature currently has an effect that says it "loses all abilities" or "can't
  activate abilities", the granted ability is removed/illegal for as long as that effect
  applies (layer 6 timestamp ordering). This is a genuine interaction, not a display
  concern.
- Multiple copies of Cryptolith Rite are redundant in practice (each grants the same
  ability). Technically a creature could have two instances of the same mana ability;
  either can be activated, but the creature taps after the first, so the practical
  result is one mana per tap. The engine should not double-produce for two Rites.
- If Cryptolith Rite leaves the battlefield, the granted ability is removed immediately;
  mana already produced stays in the pool.

Choices, seats and edge cases:
- Human: every controlled creature's inspector/mana tray must offer "Add one mana of any
  color" with a color picker, grayed out when tapped or summoning sick; the produced
  mana must be available to the human payment flow for any colored cost.
- Bot: `availableMana` and the colored cost solver must enumerate every untapped,
  non-summoning-sick creature the bot controls as a source of **any** color. The current
  bot pool is a fixed set of colored sources; this card requires modeling creatures as
  flexible mana sources too. The bot must choose colors correctly to pay a specific
  cost, and must not use a summoning-sick creature.
- Edge: a creature that is also a land (e.g., an animated land) gets the ability while it
  is a creature; while it is only a land it does not.
- Edge: a creature with a native `{T}` mana ability (Llanowar Elves) gains a second,
  separate `{T}` ability. It still only has one body and one tap; both options should be
  offered, not merged.
- Edge: the granted ability can be used during an opponent's turn because mana abilities
  can be activated whenever the player has priority.
- Edge: a creature that untaps during the turn (untap effect) can use the ability again
  the same turn, as long as it is not summoning sick.

### Shared primitives needed

- **Existing to reuse:** the mana pool, `parseManaCostDetailed`/`canPayMana`/`spendMana`,
  `canActivateTapAbility`-style tap/summoning-sickness checks, zone structures.
- **Missing:**
  - A **continuous ability-granting layer** (layer 6) that is re-evaluated dynamically
    for "creatures you control have …", shared by both seats, with timestamp/layer
    ordering for "loses all abilities" effects.
  - A **mana-source enumeration** primitive that treats any qualifying permanent as a
    source of a chosen color, and a colored-payment solver that consumes it (currently
    only fixed lands/artifacts are sources).
  - A **"choose a color" mana-production step** in the shared activation resolver.
  - UI support for color choice on granted mana abilities, including on tokens and
    animated permanents.

---

## 3. Oran-Rief Recluse

- **Name / id:** Oran-Rief Recluse — `50032356-0eb1-4044-9843-d9b5d664b20e` (DDM, common)
- **Cost / type:** `{2}{G}`; Creature — Spider; 1/3; green
- **Keywords:** Reach, Kicker
- **Oracle text:**

  > Kicker `{2}{G}` (You may pay an additional `{2}{G}` as you cast this spell.)
  > Reach (This creature can block creatures with flying.)
  > When this creature enters, if it was kicked, destroy target creature with flying.

### What must be implemented

Characteristics and keywords:
- Green 1/3 Spider. Base cost `{2}{G}` (one green pip); cast at sorcery timing. Enters
  untapped with summoning sickness, no haste.
- **Reach** is a static blocking permission, not Flying: it may block creatures with
  flying and may block non-flying creatures normally. Reach does not let it attack
  fliers (attacking does not care about flying) and does not grant flying for any other
  check. Enforce in the blocking-legality engine for both seats.
- 1/3 body: normal combat, targeting, damage, death.

Kicker:
- Kicker `{2}{G}` is an **optional additional cost** chosen as the spell is cast
  (announce kicker, then pay costs). The player may choose **not** to kick it.
- If kicked, the total cost is `{2}{G}` + `{2}{G}` = `{4}{G}{G}`: two green pips plus
  four generic. The additional cost is paid at cast time (before the spell resolves) and
  is not refunded if the spell is countered or the creature is removed in response.
- The "kicked" status is a property of that cast. Track it on the spell/stack object and
  carry it to the resulting permanent long enough for the enters trigger's
  intervening-if. It is not a counter or an ability on the permanent.
- Cost reducers/increasers apply to each component; a player who cannot pay the kicker
  must cast it unkicked (or not at all).
- If the spell is cast **without paying its mana cost** by an effect, the player may
  still pay the additional kicker cost (rule 601.2b); the engine must offer that choice.
  If the permanent enters the battlefield without being cast (reanimation, flicker,
  blink, token copy, "put onto the battlefield"), it was not kicked, so the trigger does
  not fire. A blinked/reanimated Recluse is a new object with no kick memory.

Enters trigger `When this creature enters, if it was kicked, destroy target creature with flying.`:
- This is a triggered ability with an **intervening-if**: "if it was kicked". If the
  creature was not kicked, the ability does not trigger at all (do not put it on the
  stack). If it was kicked, it triggers on entering the battlefield.
- When the trigger is put on the stack, the controller **must choose a target: any
  creature with flying** (controlled by any player, including the controller's own).
  - If no creature with flying exists, the trigger has no legal target and is not put on
    the stack (it is simply removed).
  - If the only flying creature is a token, it is a legal target; destroying it moves it
    to the graveyard and it then ceases to exist.
- On resolution, target legality is re-checked: the target must still be a creature with
  flying. If it lost flying, left the battlefield, became a noncreature, gained
  protection/shroud/hexproof making it an illegal target, or was already destroyed, the
  destroy effect does not happen (it does nothing, not "destroy whatever is there now").
  The destroy is not a sacrifice and does not bypass indestructible; indestructible
  creatures survive the destroy.
- If the controller of the Recluse changes after the trigger is put on the stack, the
  trigger is still controlled by the player who controlled the Recluse when it entered;
  the target is unchanged.

Choices, seats and edge cases:
- Human: a kick/no-kick choice at cast time, then target selection on entry. The target
  picker must filter to "creature with flying" across all players.
- Bot: decide whether paying the extra `{2}{G}` is worth it, then choose a flying target
  (possibly its own, strategically, but usually an opponent's). Both decisions must go
  through the shared resolver.
- Edge: kicking requires `{G}{G}` total; the bot's colored solver must produce two green
  mana, not just the base one.
- Edge: a flying creature that gains flying from a **flying counter** or a granted
  ability is a legal target; the filter is "has flying", not "printed flying".
- Edge: destroy is not damage; it does not trigger lifelink/deathtouch; it does fire
  dies triggers of the destroyed creature.

### Shared primitives needed

- **Existing to reuse:** mana parsing/payment, `cardHasKeyword` for Reach/Kicker,
  `isPermanentCard`, zone/combat structures.
- **Missing:**
  - A **kicker/additional-cost casting flow** that offers the choice, tracks the "was
    kicked" flag through the stack, and carries it to the permanent.
  - An **intervening-if trigger** model (condition re-checked on trigger and resolution)
    with last-known information.
  - A **target filter system** supporting "creature with flying" across all players,
    with legality re-validation on resolution.
  - **Reach** enforcement in the shared blocking rules (currently keywords are not
    enforced centrally).
  - A "destroy target" effect that respects indestructible and fires dies triggers.

---

## 4. Illuminated Folio

- **Name / id:** Illuminated Folio — `73d473d9-f52e-4357-b25a-e8bdcc833f09` (SHM, uncommon)
- **Cost / type:** `{5}`; Artifact — Book; colorless
- **Keywords:** none
- **Oracle text:**

  > `{1}`, `{T}`, Reveal two cards from your hand that share a color: Draw a card.

### What must be implemented

Characteristics:
- Colorless artifact, cast at sorcery timing for `{5}` (all generic; any mana can pay it).
  It is not a creature, never attacks or blocks, and has no summoning sickness rule (the
  summoning-sickness rule only applies to creatures). It can be used the turn it enters.

Activated ability `{1}, {T}, Reveal two cards from your hand that share a color: Draw a card.`:
- Activated ability, **not** a mana ability (it does not produce mana and has an
  effect that can be responded to): it uses the stack and can be activated any time its
  controller has priority, on any turn, repeatedly while costs can be paid.
- Costs, paid at activation:
  - `{1}` — one generic mana (any color/colorless) from the activator's pool.
  - `{T}` — tap Illuminated Folio. It must be untapped. Because it is an artifact, no
    summoning sickness applies; a just-entered Folio can be tapped and used.
  - **Reveal two cards from your hand that share a color.** At activation the player
    chooses two **distinct** cards in their hand whose color sets intersect:
    - "share a color" means both cards have at least one color and they have at least one
      color in common. Two mono-colored cards of the same color qualify; two
      multicolor cards qualify if any color overlaps (e.g., a WU card and a WR card share
      white); a multicolor card and a mono-colored card qualify if the mono color is in
      the multicolor card's colors.
    - A **colorless card has no color** and therefore can never be one of the two
      revealed cards (it cannot "share a color").
    - The two cards must be different physical cards; the same card can't be revealed
      twice. You need at least two cards in hand and a legal pair; otherwise the ability
      cannot be activated (the cost can't be paid).
    - Revealing is **not** moving a card: both cards stay in hand, and the reveal is
      public information. The reveal happens as a cost; if a card leaves hand in response
      it does not undo the activation (the cost was already paid).
    - The colors are the cards' actual colors (`colors` characteristic), not color
      identity. For a modal/double-faced card, use the characteristics of the face that
      is currently relevant; for a split card, use its combined color characteristic.
  - If the Folio is already tapped (by another effect), the `{T}` cost can't be paid;
    untapping it later allows another activation.
- On resolution: draw one card. If the Folio has left the battlefield or changed
  controller in response, the ability still resolves (costs were paid; no target to
  invalidate) and the controller who activated it draws. If the library is empty, the
  draw is replaced by that player losing the game (state-based).
- The ability has no target and no choices on resolution; the pair is chosen only as a
  cost.

Choices, seats and edge cases:
- Human: a hand picker offering exactly two cards with a shared color, disabled when no
  legal pair exists or when the Folio is tapped or `{1}` is unpayable. The chosen pair
  should be shown/confirmed, then the draw resolves.
- Bot: must detect that it has a legal pair (at least two cards sharing a color) plus
  `{1}` plus an untapped Folio, then draw. It must not attempt a pair of two colorless
  cards or two different-colored cards.
- Edge: two different multicolor cards with no shared color (e.g., WU and BR) are not a
  legal pair.
- Edge: if the only two colored cards share a color but one is also a land, it is still a
  card with a color (lands are colorless unless colored by an effect, so normally not).
- Edge: the cost is `{1}` plus `{T}`; the ability is repeatable only if the Folio is
  untapped by some effect.

### Shared primitives needed

- **Existing to reuse:** mana payment, the hand zone, draw handling, tap state,
  `isPermanentCard`, `cardHasKeyword` (none needed here).
- **Missing:**
  - A **hand-selection cost** (choose N distinct cards matching a predicate) in the
    shared activation flow, with a "share a color" predicate over the `colors` field.
  - A **"reveal" action** that is public information but does not change zones.
  - A **tap-as-cost** for artifacts (no summoning-sickness gate; only the tapped state).
  - A robust **draw effect** with empty-library loss, shared by both seats.

---

## 5. Showstopper

- **Name / id:** Showstopper — `2fd1f68b-3f16-484e-95c9-5cfa8da218c9` (DGM, uncommon)
- **Cost / type:** `{1}{B}{R}`; Instant; black and red
- **Keywords:** none
- **Oracle text:**

  > Until end of turn, creatures you control gain "When this creature dies, it deals 2 damage to target creature an opponent controls."

### What must be implemented

Characteristics and casting:
- Black-and-red instant. Cast at instant timing for `{1}{B}{R}` (one black pip and one
  red pip). It is put on the stack and resolves like any instant.
- Showstopper itself has **no targets**. The target is chosen later by the granted
  triggered abilities.

Continuous effect:
- On resolution, it creates a **continuous effect that grants a triggered ability until
  end of turn** to "creatures you control". This is a one-shot continuous effect from a
  resolved spell, so it is applied to the set of creatures you control **as it resolves**
  (rule 611.2c): creatures that enter the battlefield later this turn do **not** get the
  ability, and creatures that were not creatures at resolution do not get it. The grant
  is attached to those specific objects until end of turn; if such a creature later
  changes controller, the granted ability remains on that object (the "you control"
  filter was only used to choose the initial set).
- The ability is removed during the cleanup step at end of turn; if the creature survived
  and leaves/re-enters it is a new object without the grant.
- This is layer 6 (adding abilities) plus a duration; it must not be mistaken for "all
  creatures you control have" as a static, dynamically updating ability.

Granted triggered ability `When this creature dies, it deals 2 damage to target creature an opponent controls.`:
- Each affected creature independently gains the triggered ability (each is a separate
  dies trigger tied to that creature).
- Trigger condition: that creature dies (battlefield→graveyard). Exile/bounce/tuck do not
  trigger.
- When the trigger is put on the stack, its controller (the controller of the dying
  creature) **must choose a target creature an opponent controls**. "An opponent
  controls" means a creature controlled by any opponent of the dying creature's
  controller. If no opponent controls any creature, the trigger has no legal target and
  is not put on the stack.
- On resolution, the source of the damage is the **dead creature**, using last-known
  information; the damage is dealt to the target. The target must still be a creature an
  opponent controls; if it is gone/illegal, the trigger does nothing.
- The damage is **not combat damage**; it is damage from a triggered ability sourced by
  the creature. It is dealt on resolution and can be prevented.
- Since the source has left the battlefield, last-known information matters: if the dead
  creature had **deathtouch** or **lifelink** (or infect/wither in a broader engine),
  those static abilities still apply to the damage it deals (deathtouch makes 2 damage
  lethal; lifelink causes its controller to gain life). The engine must read the dead
  creature's LKI characteristics when dealing this damage.
- Protection/hexproof/shroud: the trigger is an ability controlled by the dying
  creature's controller, targeting an opponent's creature. If that creature has hexproof,
  it cannot be targeted by an opponent's ability; if it has protection from the dead
  creature's color/type, the damage is prevented. If it has shroud, it cannot be
  targeted at all. These must be enforced by the target filter and the damage step.
- If two Showstoppers resolve, the creature gains **two instances** of the same triggered
  ability (rule: an object can have multiple instances of the same ability, and each
  triggers separately). Dying then deals 4 damage total (two independent triggers, each
  choosing a target). This is a real rules interaction, not a duplicate to dedupe.
- If the same creature dies and its controller controls another Showstopper-granted
  creature, each dying creature's own trigger fires independently.
- Tokens: tokens are creatures you control, so they gain the ability; a token that dies
  triggers it (the token then ceases to exist in the graveyard, which doesn't stop the
  trigger).
- If a creature gains the granted ability and then a second effect removes all its
  abilities before it dies (within the same turn), there is no trigger.

Choices, seats and edge cases:
- Human: cast at instant timing; no target at cast. On each affected creature's death a
  target picker must appear (opponent's creatures only), and the 2 damage resolves on the
  stack — not as a display/instant log line.
- Bot: must consider casting Showstopper before combat as a deterrent/removal engine,
  and must resolve the dies triggers with correct targets and damage.
- Edge: creatures that die **simultaneously** (e.g., in combat) trigger together; by the
  time triggers go on the stack, creatures that died in the same event are already in the
  graveyard and are not legal targets (they are not "creature an opponent controls" on
  the battlefield). The trigger can only target surviving opponent creatures.
- Edge: if the only opponent creatures are also dying simultaneously, the trigger has no
  target and is not put on the stack.
- Edge: the granted ability's damage can kill the target, which fires that target's own
  dies triggers (including its own Showstopper-granted ability if it was yours, in a
  mirror).
- Edge: the effect ends at cleanup; a creature that dies in the cleanup step itself (e.g.,
  from a cleanup-timed effect) after the grant is removed does not trigger.

### Shared primitives needed

- **Existing to reuse:** mana payment, `isInstantSpeed`, combat/damage plumbing, zone
  changes.
- **Missing:**
  - A **continuous effect with a duration** that grants an ability to a **snapshot set**
    of objects (rule 611.2c), removed at end of turn, with layer-6 timestamps.
  - A **generic dies-trigger system** attached to arbitrary creatures on the battlefield,
    using last-known information (including keywords like deathtouch/lifelink).
  - **Target filtering** by "creature an opponent controls", with hexproof/shroud/
    protection legality.
  - Damage from an ability sourced by an object no longer on the battlefield (LKI
    damage source).
  - The **stack and priority** in both seats (the bot engine currently has neither), so
    a dies trigger can be responded to and ordered.
  - Multiple-instance-of-same-ability handling (do not dedupe triggers).

---

## 6. Saltwater Stalwart

- **Name / id:** Saltwater Stalwart — `ae11adef-57b1-4f39-951b-cd4d5c0a0b80` (BBD, common)
- **Cost / type:** `{3}{U}`; Creature — Merfolk Warrior; 2/4; blue
- **Keywords:** none
- **Oracle text:**

  > Whenever this creature deals damage to an opponent, target player draws a card.

### What must be implemented

Characteristics:
- Blue 2/4 Merfolk Warrior. Cast at sorcery timing for `{3}{U}` (one blue pip). Enters
  untapped with summoning sickness; no haste, so it cannot attack the turn it enters.
- Normal combat: can attack and block; no evasion or restrictions; 4 toughness survives
  most early damage.

Triggered ability:
- **"Whenever this creature deals damage to an opponent"** is a damage-event trigger.
  It fires when this specific creature is the source of damage dealt to an opponent
  (a player who is an opponent of this creature's controller), including:
  - combat damage dealt to an opponent (creature attacking the player), and
  - noncombat damage this creature deals to an opponent from any effect (e.g., a fight,
    a ping, an activated ability that makes it deal damage).
- Key exclusions:
  - Damage dealt to a **planeswalker** is not damage to the opponent. Since a creature
    cannot attack a planeswalker directly and instead redirects combat damage to the
    planeswalker, attacking a planeswalker does **not** trigger this. Damage to a
    battle or another permanent likewise does not trigger.
  - If the damage is **prevented** or replaced, no damage is dealt, so no trigger.
  - If the creature deals **0 damage** (power 0), no damage is dealt, so no trigger.
- If a single damage event deals damage to **multiple opponents simultaneously** (possible
  in multiplayer or with "deals damage to each opponent" effects), the ability triggers
  once for each opponent dealt damage in that event. In a two-player game, at most one
  trigger per event.
- The trigger goes on the stack after damage is dealt. Its controller (the creature's
  controller at the time the damage is dealt) chooses **target player** as the trigger is
  put on the stack — any player in the game, including the controller or any opponent.
  This is not optional ("target player draws a card").
  - "Target player" always has at least one legal player, so the trigger is never removed
    for lack of a target in a normal game.
  - If the target player has an empty library when the draw resolves, that player loses
    the game (state-based). This can be used offensively against an opponent or
    defensively on yourself only if you have cards.
- If Saltwater Stalwart leaves the battlefield before the trigger resolves, the trigger
  still resolves (it is already on the stack and independent of the source).
- If the damage is dealt to an opponent who then leaves the game before the trigger
  resolves, choose a legal target among remaining players; an opponent who left is not a
  legal target.

Choices, seats and edge cases:
- Human: a player target picker appears on each damage-to-opponent event; drawing is on
  resolution. The UI must not auto-draw without the target choice.
- Bot: must resolve the trigger and normally target itself to draw, but the shared
  resolver must allow any player. It must handle an empty library as a loss, not a no-op.
- Edge: deathtouch/lifelink/trample do not change the trigger; they only affect the
  damage event. Lifelink life gain is simultaneous with the damage, then the trigger is
  put on the stack.
- Edge: first strike/double strike produce two separate damage events, so a Stalwart with
  double strike would trigger twice; the card itself has neither.
- Edge: if it deals combat damage to multiple blockers? Damage to creatures does not
  trigger; only damage to an opponent.
- Edge: a copy/token copy of Saltwater Stalwart has the same trigger; a token is not
  cast and has no mana cost.

### Shared primitives needed

- **Existing to reuse:** mana payment, `isPermanentCard`, combat damage plumbing, draw
  handling.
- **Missing:**
  - A **damage-event trigger system** that knows the source, the recipient type
    (player vs permanent), and the amount, and fires per opponent per event.
  - A **"damage to an opponent"** predicate that explicitly excludes damage to
    planeswalkers/battles/other permanents and zero/prevented damage.
  - A **target-player** choice (not just target-permanent) in the shared stack resolver.
  - A **draw effect with empty-library loss**, shared by both seats.
  - Correct handling of **first strike/double strike as separate damage events** (for
    the general system, even though this card does not have them).

---

## 7. The Windy City

- **Name / id:** The Windy City — `6a88e7e7-a6f9-4ef2-b817-710546d3e8be` (OUNK, common)
- **Cost / type:** *(none)*; Plane — Chicago; colorless, no P/T
- **Keywords:** none
- **Oracle text:**

  > When you planeswalk here and at the beginning of your upkeep, put a flying counter on target nontoken creature you control without flying.
  > Whenever chaos ensues, exile target creature with flying. For as long as it remains exiled, its owner may cast it by paying `{2}` rather than paying its mana cost.
  > When you planeswalk away from The Windy City, remove all flying counters from all creatures.

### What must be implemented

This is **not a Magic card**; it is a **Plane** for the Planechase variant (note the
`OUNK` "Black Lotus Unknown Planechase" printing). It has no mana cost, is never cast,
is never in a library/hand/graveyard, and does not enter the battlefield. It exists only
in a **planar deck** and functions from the **command zone** while it is the active
plane. The current application has **no Planechase mode, no planar deck, no planar die,
no planeswalk/chaos events, and no plane zone** — every reference below is missing.
"100% rules support" for this row means implementing the Planechase game mode (CR 901)
and the plane itself; it cannot be represented as a normal card in a constructed table.

Required Planechase subsystem (prerequisite for all three abilities):
- A **planar deck** per player (or the variant's shared planar deck, as the mode defines),
  separate from the library, with plane cards not in any normal zone. The active plane is
  face up in the command zone and is a shared object with no controller in the normal
  sense; the rules for "you" in a plane's abilities must be implemented exactly as CR 901
  defines (the player who controls the plane / the active player — confirm against the
  installed rules reference rather than guessing).
- A **planar die** with blank, planeswalk, and chaos faces, and the increasing generic
  cost per roll in a turn, rollable at sorcery timing.
- **Planeswalk event**: the active plane goes to the bottom of the planar deck and the
  next plane becomes active; every "when you planeswalk to/here" ability of the new plane
  triggers, and every "when you planeswalk away from" ability of the old plane triggers
  as it leaves. The **starting plane** is revealed at the beginning of the game and does
  **not** count as planeswalking there (its "when you planeswalk here" ability does not
  trigger at game start) — verify the exact starting-plane rule against CR 901.
- **Chaos event**: rolling the chaos symbol triggers the active plane's "Whenever chaos
  ensues" ability (the chaos ability resolves as a normal triggered ability).
- Plane abilities function from the command zone, not the battlefield; they are not
  permanents, cannot be destroyed/exiled/bounced, and are not affected by "leaves the
  battlefield" or "enters the battlefield" triggers.

Ability 1 — `When you planeswalk here and at the beginning of your upkeep, put a flying counter on target nontoken creature you control without flying.`
- Two separate triggered abilities (a planeswalk-here trigger and an upkeep trigger),
  each with the same effect:
  - Target: a **nontoken creature you control without flying**. Filters:
    - "nontoken": excludes token permanents (a token copy is still a token and is
      excluded).
    - "you control": the controller of the plane's ability (per the mode's "you"
      mapping).
    - "without flying": the creature must **not currently have flying** from any source
      (printed flying, granted flying, or a flying counter). Check at target selection and
      again on resolution.
  - On resolution, put a **flying counter** on the target. This is a **keyword counter**:
    a counter with the flying ability, distinct from +1/+1. It grants flying while it
    remains on the creature. The current single numeric `counters` field cannot represent
    it; a typed counter store is required.
  - If no legal target exists (no nontoken creature you control without flying), the
    trigger is not put on the stack / does nothing.
  - The upkeep trigger fires at the beginning of **your** upkeep; with the mode's "you"
    mapping this must be resolved per the active plane's controller.

Ability 2 — `Whenever chaos ensues, exile target creature with flying. For as long as it remains exiled, its owner may cast it by paying {2} rather than paying its mana cost.`
- Chaos trigger: fires when the planar die shows chaos while this plane is active (and
  only then). It goes on the stack as a normal triggered ability.
- Target: **any creature with flying** (any player's), must have flying at selection and
  on resolution. If the target loses flying, leaves, or becomes an illegal target, the
  exile does not happen.
- On resolution:
  - Exile the target creature (if still legal). Exile is not destroy and not sacrifice;
    it can exile an indestructible creature. The exiled card's owner is remembered.
  - Create a **persistent cast permission** tied to that exiled card: "for as long as it
    remains exiled, **its owner** may cast it by paying `{2}` instead of its mana cost."
    This requires:
    - a **cast-from-exile** permission model (per card, per owner, tracked across turns
      and across plane changes — the permission is not tied to this plane remaining
      active; it lasts exactly as long as the card remains exiled);
    - an **alternative cost** of `{2}` that replaces the mana cost, usable only by the
      card's owner, at the normal timing for that card type, with additional costs still
      payable and `{X}` handled (if the card has `{X}` and the alternative cost has no
      `{X}`, X is 0);
    - cleanup of the permission if the card leaves exile by any route (cast, returned to
      hand/library/graveyard, etc.).
  - If the exiled target was a **token**, it ceases to exist in exile and no cast
    permission exists (tokens can't be cast).
  - The exiled card keeps its colors/type; casting it for `{2}` does not change its
    color.

Ability 3 — `When you planeswalk away from The Windy City, remove all flying counters from all creatures.`
- Triggered ability that fires when the active plane changes **away** from this plane
  (planeswalking away), before/while the plane is replaced.
- On resolution, remove **all flying counters** from **all creatures** (all players'
  creatures currently on the battlefield). It removes only flying counters — not
  +1/+1 or other counters, and not flying from printed/granted sources. If a creature
  has multiple flying counters, all are removed.
- If the plane is left while other chaos/upkeep triggers are still on the stack, those
  triggers still resolve; the counter removal is a separate triggered ability.
- This is why the flying counters must be a typed, removable counter layer rather than
  merged into a numeric field.

Choices, seats and edge cases:
- Human/bot: this needs an entirely new mode and UI (planar deck, planar die, active
  plane display, chaos button/roll, target pickers for the triggers). Neither seat has
  any of it.
- Edge: at game start the starting plane is revealed but "planeswalk here" does not
  trigger; confirm the exact CR 901 starting-plane rule.
- Edge: if the active plane is turned face down / the mode ends, the "planeswalk away"
  trigger and counter removal must be handled.
- Edge: a creature that already has flying cannot be targeted by ability 1; a creature
  that gains flying in response to the trigger makes the target illegal on resolution.
- Edge: ability 2's cast permission survives the plane changing; it is tied to the exiled
  card, not to The Windy City.
- Edge: ability 3 removes flying counters from all creatures including opponents' and
  including ones granted by ability 1; creatures with printed flying are unaffected.

### Shared primitives needed

- **Existing to reuse:** essentially nothing card-specific; only the generic zone/draw/
  damage infrastructure could be reused, and there is no plane zone.
- **Missing (all of it):**
  - A **Planechase mode**: planar decks, command-zone active plane, planar die with
    planeswalk/chaos outcomes and increasing roll costs, and the full CR 901 event model.
  - A **typed counter model** with keyword counters (flying counter) and bulk
    counter-removal by type across all creatures.
  - **Plane event triggers**: "planeswalk here", "planeswalk away", "chaos ensues",
    with correct "you"/controller mapping and starting-plane semantics.
  - Target filters: "nontoken creature you control without flying" and "creature with
    flying".
  - A **cast-from-exile permission** model with an **alternative cost** (`{2}`), per
    owner, persisted across turns, with cleanup on zone change.
  - Both seats' UI/engine for the mode.

---

## 8. Flailing Manticore

- **Name / id:** Flailing Manticore — `6eee8c2e-bda7-4bf9-80fe-87d96024ca8b` (MMQ, rare)
- **Cost / type:** `{3}{R}`; Creature — Manticore; 3/3; red
- **Keywords:** Flying, First strike
- **Oracle text:**

  > Flying, first strike
  > `{1}`: This creature gets +1/+1 until end of turn. Any player may activate this ability.
  > `{1}`: This creature gets -1/-1 until end of turn. Any player may activate this ability.

### What must be implemented

Characteristics and keywords:
- Red 3/3 Manticore, cast at sorcery timing for `{3}{R}` (one red pip). Enters untapped
  with summoning sickness; no haste.
- **Flying** must be enforced: it can be blocked only by creatures with flying or reach;
  it can block any attacker (flying does not restrict what it blocks). Combat damage is
  normal. Flying is checked dynamically (if it loses flying, the restriction changes).
- **First strike** must be enforced in the combat damage step: it deals its combat damage
  in the first-strike damage step; a creature without first strike (or double strike)
  that receives lethal damage from it never deals damage back in the normal damage step.
  If the blocker also has first strike/double strike, both deal damage in the first-strike
  step. This requires a two-step damage model, not a single simultaneous exchange.

Activated abilities (two separate abilities):
- `{1}: This creature gets +1/+1 until end of turn. Any player may activate this ability.`
- `{1}: This creature gets -1/-1 until end of turn. Any player may activate this ability.`
- Each is an activated ability that is **not** a mana ability (it does not produce mana):
  it uses the stack, can be responded to, and can be activated any time a player has
  priority, on any turn, any number of times while `{1}` can be paid.
- **"Any player may activate this ability"** is the key permission: it overrides the
  default that only the controller may activate it. In a two-player game, **the
  opponent (bot) may also activate either ability**, paying `{1}` from the opponent's own
  mana pool. The player who activates controls the ability; the effect still applies to
  the Manticore.
  - The activator pays `{1}` from their own mana pool; the Manticore's controller pays
    nothing.
  - The ability can be activated by an opponent even though they don't control the
    Manticore, and even on the controller's turn.
  - If the activator cannot pay `{1}`, they cannot activate it.
- Because neither ability has `{T}` or `{Q}`, **summoning sickness does not apply**: the
  Manticore can be pumped/shrank the turn it enters, while tapped, while attacking,
  while blocking, during combat, and on any player's turn. No tap cost.
- Each activation creates an independent **continuous effect** "until end of turn"
  (layer 7c for +1/+1 and -1/-1). Multiple activations accumulate; +1/+1 and -1/-1
  effects apply in the same layer and sum algebraically. Track each as a separate effect
  with a timestamp/end-of-turn duration rather than mutating a single stat.
  - If total toughness drops to 0 or less, the creature dies as a state-based action
    immediately after the resolving effect (and after each activation). This is a real
    death: dies triggers fire, and it cannot be "saved" by later pumping once it's dead.
  - If total power is 0 or less, it deals 0 combat damage (negative power is treated as
    0 for damage assignment).
  - If the Manticore has an effect that prevents damage or gives indestructible, it still
    dies to 0 toughness (indestructible does not prevent 0-toughness death).
- On resolution, the effect applies to "this creature" (the Manticore). If it has left
  the battlefield before the ability resolves, the effect does nothing (the permanent is
  gone); the activation was still legal and the cost was paid.
- If the creature leaves and returns, it is a new object: all +1/+1 / -1/-1 effects are
  gone (they applied to the old object).
- A pump/shrink "war" is legal: because the abilities use the stack, players can respond
  to each other's activations, ordering matters, and the creature can die between
  activations.

Choices, seats and edge cases:
- Human: the inspector must offer both abilities (and the opponent/bot seat must be able
  to activate them on the human's Manticore). Each activation needs the shared stack.
- Bot: the bot must be able to (a) pump its own Manticore and (b) **shrink the human's
  Manticore**, paying from the bot's pool. It must understand that shrinking to 0
  toughness kills it and that pumping before combat changes combat math.
- Edge: `-1/-1` activation on a 1-toughness creature (after other effects) kills it; the
  activation still resolves and the death is a state-based action.
- Edge: activating the shrink ability multiple times in response to a pump; the net is
  the sum of all effects, ordered by timestamps (same layer, so order does not change the
  numeric result, but the total does).
- Edge: the +1/+1 effect is not a +1/+1 counter: it does not interact with counter
  removal, proliferate, or "with a +1/+1 counter" checks.
- Edge: first strike + flying + pump can let it trade or survive; both seats must use the
  same combat resolution.
- Edge: the ability can be activated even when the Manticore is tapped (no `{T}`), but a
  tapped creature still can't block, and an attacking tapped creature still deals damage
  normally once attackers are declared.

### Shared primitives needed

- **Existing to reuse:** mana payment, `isPermanentCard`, basic combat, `cardHasKeyword`.
- **Missing:**
  - A **stack + priority** model in both seats, with the ability for either player to
    activate an "any player may activate" ability (cross-seat activation, activator pays).
  - A **continuous-effect model** for "gets +N/+N / -N/-N until end of turn", stackable,
    in layer 7c, with end-of-turn cleanup and state-based death at toughness ≤ 0.
  - Centralized **flying** and **first strike** enforcement in combat (two damage steps,
    blocker legality).
  - Mana pool access for the **non-controller** activator in the bot seat.

---

## 9. Junk Golem

- **Name / id:** Junk Golem — `c9410da0-5693-456f-afa8-cb92ac176847` (ODY, rare)
- **Cost / type:** `{4}`; Artifact Creature — Golem; 0/0; colorless
- **Keywords:** none
- **Oracle text:**

  > This creature enters with three +1/+1 counters on it.
  > At the beginning of your upkeep, sacrifice this creature unless you remove a +1/+1 counter from it.
  > `{1}`, Discard a card: Put a +1/+1 counter on this creature.

### What must be implemented

Characteristics:
- Colorless artifact creature, 0/0 printed. Cast at sorcery timing for `{4}` (all
  generic). It is both an artifact and a creature: affected by artifact removal and
  creature removal; blocked/blocked as a creature; no color.
- Without counters it is a 0/0 and dies to the state-based action for toughness 0. It is
  only viable because it enters with three +1/+1 counters (a 3/3).

Static replacement effect `This creature enters with three +1/+1 counters on it.`:
- This is a **static ability that generates a replacement effect** (rule 614.1c), not a
  triggered ability. The counters are on it **as it enters**; there is no window to
  respond between entering and having the counters, and it does not use the stack.
- It applies whenever the object enters the battlefield from **any** zone (cast,
  reanimation, flicker, "put onto the battlefield"), and to token copies (the copiable
  values include this ability, so a token copy also enters with three counters).
- Multiple "enters with counters" replacement effects combine (e.g., a "Hardened Scales"
  style effect that adds one makes it four counters). Replacement effects are applied in
  the affected player's chosen order.
- If an effect causes it to enter without counters (e.g., an "enters with no counters"
  replacement), it is a 0/0 and dies immediately.
- The counters are +1/+1 counters and modify P/T in layer 7d; they are not a base P/T
  change and do not grant abilities.

Triggered ability `At the beginning of your upkeep, sacrifice this creature unless you remove a +1/+1 counter from it.`:
- An upkeep trigger ("your upkeep" = the controller's upkeep). It goes on the stack at
  the beginning of that player's upkeep.
- On resolution, the controller chooses: **remove a +1/+1 counter from this creature**,
  or **sacrifice it**. This is a "unless" choice, not a "may":
  - If the creature has at least one +1/+1 counter, the controller may remove one; if they
    do, it is not sacrificed. If they choose not to (or cannot), it is sacrificed.
  - If it has **no** +1/+1 counters, the "remove" option is impossible, so it must be
    sacrificed.
  - Sacrificing is a real battlefield→graveyard zone change; it is not destruction, cannot
    be prevented by indestructible/regeneration, and fires dies triggers.
- If the Golem has left the battlefield before the trigger resolves, nothing happens. If
  it changed controller, the new controller makes the choice (the trigger was put on the
  stack for the controller at the time the upkeep began; control changes are handled by
  the normal trigger rules).
- Removing the **last** +1/+1 counter leaves a 0/0, which dies as a state-based action
  after the trigger resolves. This is different from being sacrificed: it still goes to
  the graveyard and fires dies triggers, but it was not a sacrifice (so "whenever you
  sacrifice" triggers do not fire). The engine must not conflate the two.
- Opponents can respond to the trigger (e.g., add counters, remove them, destroy or exile
  the Golem) before it resolves.

Activated ability `{1}, Discard a card: Put a +1/+1 counter on this creature.`:
- Activated ability, not a mana ability: uses the stack, can be responded to, can be
  activated any time its controller has priority, any number of times while costs can be
  paid.
- Costs: `{1}` (generic) + **discard a card** from hand (a non-mana cost). You need at
  least one card in hand; discarding is a real hand→graveyard move that fires discard
  triggers and cannot be undone. The discarded card must be a card in your hand; it can
  be any card.
- On resolution: put one +1/+1 counter on this creature. If it has left the battlefield
  before resolution, no counter is added (the cost was still paid).
- Can be used the turn it enters (no `{T}`; summoning sickness does not apply).
- This can be used to keep the Golem alive through its own upkeep by adding a counter in
  response to the upkeep trigger, or to grow it.

Choices, seats and edge cases:
- Human: at each own upkeep, a remove-counter-or-sacrifice choice must be presented; the
  discard ability needs a hand picker.
- Bot: must understand the upkeep tax, must not accidentally sacrifice when it can remove
  a counter, must use the discard ability with spare cards, and must treat the 0-toughness
  death when the last counter is removed.
- Edge: with exactly one counter at upkeep, removing it is allowed but kills the Golem
  via state-based action anyway; the engine should still present it as "remove" (not a
  sacrifice) and then process the death.
- Edge: the Golem can be destroyed/exiled in response to the upkeep trigger; the trigger
  then does nothing and the Golem does not get sacrificed.
- Edge: an effect that adds counters in response lets the controller remove one and keep
  it alive.
- Edge: a token copy enters with three counters and has the upkeep/discard abilities; when
  it leaves the battlefield it ceases to exist.
- Edge: if the Golem's toughness is reduced to 0 by an effect while it has counters (e.g.,
  -1/-1 counters mixed in), set the P/T correctly with both counter types.

### Shared primitives needed

- **Existing to reuse:** mana payment, zone structures, combat, `isPermanentCard`.
- **Missing:**
  - A **typed counter model** for +1/+1 (and -1/-1) with layer-7 P/T recomputation and
    the 0-toughness state-based action.
  - **Enters-with-counters replacement effects** that apply on entering from any zone,
    including token copies.
  - A **"sacrifice unless you remove a counter"** resolution choice in the shared trigger
    resolver, distinguishing sacrifice from state-based death.
  - **Discard-as-a-cost** in the shared activation flow (with discard triggers).
  - An **upkeep trigger** path in the shared engine and in the bot step loop.

---

## 10. Cardboard Carapace

- **Name / id:** Cardboard Carapace — `059fc73f-7a00-4014-9e92-75765798cf2d` (UGL, rare)
- **Cost / type:** `{5}{G}`; Enchantment — Aura; green
- **Keywords:** Enchant
- **Oracle text:**

  > Enchant creature
  > For each other card named Cardboard Carapace you have with you outside the game, enchanted creature gets +1/+1.

### What must be implemented

Characteristics and casting:
- Green Aura, cast at sorcery timing for `{5}{G}` (one green pip). It enters the
  battlefield **attached** to a creature. It is not a creature and has no P/T of its own.
- "Enchant creature" is a targeting restriction: as the Aura spell is cast, it needs a
  target creature (any player's creature, subject to hexproof/shroud). On resolution, if
  the target is no longer a legal creature, the Aura is not put onto the battlefield —
  it is put into the graveyard instead (and it does not "enter").
- The Aura can enchant any creature, including one controlled by an opponent (the
  controller of the Aura and the controller of the creature can differ). The bonus applies
  to the enchanted creature regardless of who controls it.
- While attached, if the enchanted creature leaves the battlefield, the Aura is put into
  the graveyard as a state-based action; the Aura cannot remain attached to nothing. If
  the creature gains protection from green/enchantments (or from the Aura), the Aura is
  put into the graveyard. If the Aura itself leaves, the creature loses the bonus.

Static continuous ability:
- `For each other card named Cardboard Carapace you have with you outside the game,
  enchanted creature gets +1/+1.`
- This is a **static ability generating a continuous P/T effect** (layer 7c) on the
  enchanted creature. It is not a triggered ability and not counters.
- The bonus is `+1/+1 × N`, where N = the number of **other cards named Cardboard
  Carapace that the Aura's controller has with you outside the game**.
  - "other" excludes this Cardboard Carapace itself.
  - "you have with you outside the game" is a **physical / silver-bordered (acorn)
    concept from Unglued**: cards the player physically brought, not in the game. This is
    **not representable** by normal game state. In a digital implementation it requires a
    defined "outside-the-game collection" count per player (e.g., a configurable
    per-player integer, fixed for the game), or a documented house rule.
  - At minimum the engine must model a per-player count `otherCarapacesOutsideGame` and
    compute the bonus from it. With the default count 0, the Aura gives +0/+0 (and is
    effectively a blank Aura).
  - If two Carapaces are on the battlefield (on different creatures), cards on the
    battlefield are **in the game**, so they are not counted as "outside the game"; each
    Aura counts only other Carapaces that are outside the game. Two Auras on the same
    creature each count "other" Carapaces independently and each adds its own bonus.
- The bonus is a continuous effect, not a +1/+1 counter: it does not interact with
  proliferate, counter removal, or "with a +1/+1 counter" checks. It applies after
  counters in layer 7c/7d ordering.
- If the Aura's controller changes, "you" in the ability changes to the new controller;
  the count is that controller's outside-the-game collection. (This is an esoteric
  interaction; record it explicitly.)
- The ability is evaluated continuously; if the (house-rule) count changes, the bonus
  updates.

Choices, seats and edge cases:
- Human: an Aura target picker on cast; the +N/+N must be shown with its source count. A
  configuration/table option for the outside-the-game count is needed; without it the
  card cannot be faithfully implemented.
- Bot: must value an Aura that is often +0/+0 in the default configuration; must not
  assume a bonus; if a count is configured, use the shared computation.
- Edge: this is an **Unglued (silver-bordered/acorn) card** and is not legal in normal
  constructed play. A product decision is needed: either implement the acorn count as a
  house-rule setting, or mark the row unsupported for 100% rules support because the
  physical-card premise cannot be satisfied digitally. The audit should not claim
  implementation without an explicit count model.
- Edge: the Aura can enchant an opponent's creature and give it +N/+N; this is legal and
  sometimes used politically.
- Edge: protection from green or from enchantments causes the Aura to be put into the
  graveyard; the bonus ends.
- Edge: if the enchanted creature is a token, the Aura is still legal (tokens are
  creatures); when the token leaves, the Aura is put into the graveyard.
- Edge: if the same player controls multiple Carapaces, each is a separate Aura; "other"
  prevents self-counting.

### Shared primitives needed

- **Existing to reuse:** mana payment, `isPermanentCard`, `cardHasKeyword` (Enchant),
  basic zone changes.
- **Missing:**
  - An **Aura/attachment model** with "enchant creature" targeting, attached state,
    state-based unattach/destroy, and protection interactions (the existing equipment
    module is Equipment-only and not sufficient).
  - A **continuous P/T effect** in layer 7c, stackable across multiple Auras, separate
    from counters.
  - An **"outside the game" collection model** per player (a configurable count of other
    cards with the same name), because the printed ability depends on physical cards
    outside the game.
  - A product decision/flag for silver-bordered (acorn) cards; otherwise the row cannot
    reach `verified` for 100% rules support.

---

## Slice summary

| row | card | main missing mechanics |
| --- | --- | --- |
| 691 | Skyclave Shadowcat | typed +1/-1 counters, sacrifice-as-cost, last-known-info dies trigger |
| 692 | Cryptolith Rite | dynamic ability granting, creatures as any-color mana sources |
| 693 | Oran-Rief Recluse | kicker/additional-cost cast, intervening-if trigger, reach enforcement |
| 694 | Illuminated Folio | hand-selection cost ("share a color"), reveal, artifact tap cost |
| 695 | Showstopper | snapshot-duration ability grant, LKI dies-trigger damage, stack/priority |
| 696 | Saltwater Stalwart | damage-event trigger, target-player choice, empty-library loss |
| 697 | The Windy City | entire Planechase mode, keyword counters, cast-from-exile alt cost |
| 698 | Flailing Manticore | any-player activation, stackable P/T effects, flying/first strike |
| 699 | Junk Golem | enters-with-counters replacement, unless-remove-counter, discard cost |
| 700 | Cardboard Carapace | Aura model, continuous P/T, "outside the game" count (silver-bordered) |

No row in this slice can be promoted on an audit alone. Rows 692, 694, 696 are the most
tractable (they reuse the mana/zone/draw plumbing); row 697 requires a new game mode and
row 700 requires a product decision about a physical-card (acorn) mechanic.
