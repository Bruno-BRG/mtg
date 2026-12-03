# Batch 10, slice 3 — rules audit (data rows 921–930)

Read-only audit. No application code, ledger row, test or parser was changed. Each section
records what 100% rules support would require for both the human tabletop seat and the bot
seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 921–930 excluding the
  header (batch 10, slice 3). Exactly these ten rows; no neighbouring rows are included.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite` from a Node script kept in the session scratchpad. Name, mana cost, mana
  value, type line, Oracle text, colours, keywords, P/T, loyalty, rarity and printing were
  read from that table by `scryfall_id`.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human and
  bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- The README's parity rule applies to every item below: the human and bot seats must call
  the same resolver, never two approximations.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 921 | 10 | Elspeth, Sun's Champion | a91d9163-c1f2-4eae-acab-5dabbc71d7d4 | FRC, mythic, #24 |
| 922 | 10 | Roost of Drakes | ba1240d4-dbd0-483b-934a-5f7c505fad42 | ZNR, uncommon, #74 |
| 923 | 10 | Rampaging War Mammoth | dc13dbf0-c0ff-4c76-96c6-d3ee88ab2fce | LTC, rare, #34 |
| 924 | 10 | Nicol Bolas, Planeswalker | 9e80f2fc-06d4-4ce9-b23b-3e4af1208fa5 | E01, mythic, #85 |
| 925 | 10 | Flame Jab | e227f18f-7260-4066-bae2-01db4fd1abdd | EMA, uncommon, #131 |
| 926 | 10 | Feline Sovereign | 84a9485a-d356-4cbe-b257-b62008a21328 | M21, rare, #180 |
| 927 | 10 | Cactusfolk Sureshot | 318b8c5d-9fb0-488f-9b32-c2e29d1f1dbb | OTJ, uncommon, #199 |
| 928 | 10 | Every Dream a Nightmare | 0cf5227a-36ca-4c4c-8e61-e37bf92d41fd | OE01, common, #6★ |
| 929 | 10 | Merfolk Coralsmith | a7f6a79c-aa2f-47d2-a929-1606a61f9341 | WOE, common, #60 |
| 930 | 10 | Revenant | 307a8465-9e33-4441-b512-a112e8524328 | CMR, uncommon, #147 |

This slice is deliberately broad: two planeswalkers (one with an emblem, one with control
change and a three-part ultimate), a kicker enchantment with a cast trigger, an X-cost
cycling creature with a linked trigger, a retrace burn spell, a Cat lord with protection and
a combat-damage trigger, a Reach/Ward creature with a beginning-of-combat keyword grant, an
Archenemy scheme, a self-pumping creature with a dies trigger and scry, and a
characteristic-defining-ability Spirit. Between them they force most of the engine's
remaining rules surface.

## Shared primitive inventory (what exists today)

### Existing, reusable as a starting point

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed`, `getManaCostTotal`, `canPayMana`, `spendMana` — mana-cost
    parsing and payment by total mana with a colour check; not a full cost engine.
  - `cardHasKeyword` — text/keyword matcher, not enforcement.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus a **single numeric**
    counter value; assumes `+1/+1`, has no typed counters or continuous modifiers, and
    clamps to 0 (so it cannot represent negative power).
  - `isInstantSpeed`, `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`,
    `isTokenCard`.
  - `entersTappedInfo`, `hasSummoningSickness`, `doesAttackTapCard`, `canCreatureAttack`,
    `canActivateTapAbility`, `canPlayCardNow`.
  - `getTargetingSpec` — destroy/exile/bounce/damage to **battlefield permanents only**;
    one target; no subtype/characteristic filter, no multi-target, no
    protection/ward/hexproof/shroud.
  - `parsePhaseTriggers` — upkeep/end only, limited to draw/life/scry/proliferate; no
    beginning-of-combat step, no intervening-if, no optional triggers.
  - `parseCardEffects` — a text tagger (`draw`, `gain_life`, `lose_life`, `scry`, `surveil`,
    `tutor`, `create_token`, `proliferate`, `destroy_or_exile_target`, `counter_spell`,
    `damage`); zone-, target- and condition-blind. It is a tagger, not a resolver.
- `resources/js/lib/cardRules/trigger-stack.ts` — pure pending-trigger/APNAP/LIFO core
  (`putTriggersOnStack`, `resolveTop`, `resolveAll`). Its header explicitly excludes
  targets, intervening-if rechecks, copies, delayed triggers, replacement effects and the
  mana-ability exemption — all of which this slice needs.
- `resources/js/lib/cardRules/battlefield-entries.ts` — The Great Henge entry-trigger
  pattern (`checkGreatHengeEntryTrigger`, `collectGreatHengeEntryTriggers`,
  `resolveGreatHengeEntryTrigger`, typed `plus_one_plus_one` counter constant). A model for
  one card, not a general ETB system.
- `resources/js/lib/cardRules/equipment.ts` — `getTargetLegality` for **shroud and hexproof
  only** (no protection/ward), keyword grants (haste/shroud/hexproof), equip timing and
  cost. A good shape for the Feline Sovereign / Cactusfolk Sureshot target checks, but it
  must be extended.
- `resources/js/lib/cardRules/fixed-mana.ts`, `chosen-mana.ts`, `filtered-mana.ts`,
  `mana-activation.ts`, `restricted-mana.ts` — fixed mana, chosen colours, filtered mana,
  activation transactions, and one restricted-mana unit
  (`ManaRestriction = 'none' | 'legendary-spell-only'`). The restriction vocabulary must
  grow; no X-cost or kicker cost support.
- `resources/js/lib/cardRules/rhonas.ts`, `xenagos.ts`, `recursion-power.ts`,
  `land-search.ts`, `bloom-tender.ts` — effective-power helpers, a `+X/+X` until-end pump,
  graveyard return, library land search, and colour-set computation from controlled
  permanents. Reusable shapes, not layers.
- `resources/js/pages/Tables/Show.tsx`
  - Zones `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`;
    `stack: StackItem[]` (spells only), `pendingTarget`, `commanderUids`,
    `commanderCastCount`, `commanderDamageTaken`.
  - `applyEffectsBatch` — draw, gain/lose life, scry/surveil (both open the reorder-only
    `ScryModal`), tutor, token creation, proliferate, damage. Damage always hits the first
    living opponent; `destroy_or_exile_target` only logs until a manual target is clicked.
  - `buildTokenCard` supports only the fixed Spirit Soldier and Treasure tokens; arbitrary
    token specs (Soldier, Drake, etc.) do not exist.
  - `counters` is one numeric field per `CardInstance`, reused as loyalty for
    planeswalkers; no counter type, no `-1/-1`, no named counters, no emblem object.
  - Combat exists for the human attacking bots (via `defendAgainst`), with lifelink only.
    There is no UI for the human to block bot attackers; bot attacks on the human are
    applied as direct `damage_you` events without consulting the human's creatures.
  - `canCreatureAttack` enforces Defender and summoning sickness for the human; the bot
    `runCombat` filter does **not** check Defender, flying, landwalk or first strike.
- `resources/js/lib/botEngine.ts`
  - Deterministic per-opponent `library`, `hand`, `graveyard`, `exile`, `command`,
    `battlefield`, `commanderKey`/`commanderCasts`/`commanderDamage`, floating mana.
  - Coloured payment via `payMana`; `availableMana`; `sendFromBattlefield` (commander to
    command zone); `defendAgainst` (blocker selection with lifelink and deathtouch only);
    `SPELLS` is a hard-coded per-card effect map.
  - **No stack, no priority, no triggered-ability machinery.** `BotPermanent.counters` is
    one numeric value. Cards are stored by name, so identity and "another"/"target" are
    name/key approximations.

### Missing shared primitives forced by this slice (build once, both seats)

Each card section references these identifiers.

- **M1 — Generic stack, priority and resolution.** Wire `trigger-stack.ts` into both seats:
  spell casts and non-mana activations on the stack, targets chosen when an object is put
  on the stack, APNAP ordering, LIFO resolution, triggered abilities that fire during
  resolution, reflexive/linked triggers, responses to activated abilities, and countering a
  spell or an ability. Nothing in this slice works without it.
- **M2 — Activated abilities with costs, X and responses.** Non-mana activated abilities
  (`{1}`, `{X}{2}{R}`, loyalty abilities), the cost chosen/paid on activation, X fixed as
  the ability is put on the stack, and the ability removable from the stack. Cost payment
  is atomic and precedes the ability going on the stack.
- **M3 — Triggered-ability event hooks.** Cast (spell or copy, kicked or not), cycle,
  dies/leaves-the-battlefield, beginning of combat, combat damage ("one or more"), and
  enters-the-battlefield, with intervening-if rechecks at trigger and resolution, linked
  values (X), and APNAP ordering with multiple simultaneous triggers.
- **M4 — Continuous-effect / layer engine.** Layer 6 (add/remove abilities, protection,
  ward), layer 7a (characteristic-defining P/T), 7b (set P/T), 7c (modify P/T), timestamps
  and dependency; durations ("until end of turn", "for the rest of the game"); one-shot
  continuous effects whose affected set is fixed at resolution; dynamic effects whose set
  is evaluated continuously. Required by the lords, the emblems, the pumps and the CDA.
- **M5 — Typed counter store and state-based actions.** Loyalty, `+1/+1`, `-1/-1` and named
  counters with counter events, plus SBAs for lethal damage, toughness 0 or less, loyalty
  0, 0/0, the legend rule and drawing from an empty library.
- **M6 — Planeswalker subsystem.** Enters with loyalty counters; loyalty abilities at
  sorcery timing, once per turn per permanent; +N/−N costs; cannot activate a −N it cannot
  pay; damage to a planeswalker removes loyalty; attacking a planeswalker; the legend rule;
  a planeswalker with 0 loyalty is put into its owner's graveyard.
- **M7 — Emblem / command-zone non-permanent objects.** An emblem is not a permanent, has no
  characteristics other than its abilities, can't be interacted with, and its static
  ability applies for the rest of the game. Also covers non-permanent scheme objects (M17).
- **M8 — Token specification and factory.** Arbitrary token name, colours, types, P/T,
  keywords and granted abilities; predefined Treasure; tokens cease to exist on leaving the
  battlefield; token copies and token static abilities.
- **M9 — Kicker / additional-cost choice and "kicked" memory.** An optional additional cost
  chosen as the spell is cast, paid with the other costs, remembered for the permanent, and
  queried by ETB intervening-if and by cast triggers. Generalizes to other additional costs
  (M11, M20).
- **M10 — Cycling keyword action and X in a cost.** The cycling activated ability in hand
  (`{cost}, Discard this card: Draw a card`), instant timing, the discard-as-cost, and a
  linked trigger whose X equals the X paid for the cycling cost.
- **M11 — Retrace / cast-from-graveyard permission.** The static ability granting an
  alternative permission to cast the card from the graveyard, the additional "discard a land
  card" cost, normal timing, and return to the graveyard after resolution or countering so
  the card can be recast.
- **M12 — Protection and ward keywords.** Full protection (DEBT: damage, enchant/equip,
  block, target) against a quality, including a creature-type quality such as Dogs; ward as
  a triggered ability that counters the targeting spell/ability unless its controller pays.
- **M13 — Combat rules layer.** Flying/reach block legality, trample assignment with lethal
  thresholds and assignment order, attacking players/planeswalkers/battles, protection and
  ward in combat, first/double strike, and a human blocker UI that calls the same layer as
  the bot.
- **M14 — Zone-change and replacement events.** Enters, dies (battlefield to graveyard), and
  leaves-the-battlefield events; last-known information; replacement effects ("would die →
  exile instead", indestructible, regeneration, discard replacement, token-creation
  replacement); control-change effects and control-change summoning sickness.
- **M15 — "Each player" / "each opponent" fan-out.** Per-player discard, sacrifice and
  choice, APNAP order, simultaneous instructions, and "as many as possible" when a player
  has fewer than the stated number.
- **M16 — Characteristic-defining abilities and graveyard card-type queries.** A CDA that
  sets P/T in layer 7a and functions in all zones, counting only creature **cards** in the
  appropriate graveyard, recalculated continuously.
- **M17 — Archenemy / scheme subsystem.** Archenemy role, scheme deck, command zone, set-in-
  motion event at the format's timing, scheme triggered abilities functioning from the
  command zone, ongoing schemes, and returning a non-ongoing scheme to the bottom of the
  scheme deck after its trigger resolves.
- **M18 — Scry with both seats.** Human reorder UI (existing `ScryModal`) plus a
  deterministic bot scry that keeps the best cards on top and puts the rest on the bottom.
- **M19 — Damage event system.** Combat and noncombat damage to creatures, players,
  planeswalkers and battles; prevention/replacement; deathtouch/lifelink; "deals combat
  damage to a player" grouping; damage source identity and last-known information.
- **M20 — Target machinery.** "Any target" (creature, player, planeswalker, battle),
  "up to X" and "up to one" multi/single targeting, subtype and characteristic filters,
  control restrictions, protection/ward/hexproof/shroud, legal-target counting at cast/
  activation, and rechecks on resolution (illegal targets skipped; all-illegal fizzles).

---

## 1. Elspeth, Sun's Champion

- **Name / id:** Elspeth, Sun's Champion — `a91d9163-c1f2-4eae-acab-5dabbc71d7d4` (FRC,
  mythic, #24)
- **Cost / type:** `{4}{W}{W}` (mana value 6); Legendary Planeswalker — Elspeth; white
- **Loyalty:** 4
- **Keywords:** none
- **Oracle text:**

  ```
  +1: Create three 1/1 white Soldier creature tokens.
  −3: Destroy all creatures with power 4 or greater.
  −7: You get an emblem with "Creatures you control get +2/+2 and have flying."
  ```

### What must be implemented

Card characteristics:
- A white Legendary Planeswalker with mana value 6 and printed loyalty 4. It is a permanent
  but not a creature, so it is not affected by "destroy all creatures" and cannot attack,
  block or be blocked; it can be attacked in combat (M6, M13).
- It enters the battlefield with four loyalty counters (a replacement-style entry
  characteristic; not a triggered ability). This is the only counter type it uses; the
  current engine reuses a single numeric `counters` field and calls it loyalty, which is not
  a typed counter store (M5).

Loyalty-ability rules that apply to all three modes:
- Each mode is a **loyalty ability**: `[+N]`, `[−N]`. Activating one is an activated ability
  with a loyalty-counter cost. Adding counters is a cost; removing counters is a cost.
- Timing: the controller may activate a loyalty ability only when they could cast a sorcery
  (their main phase, the stack is empty, it is their turn, they have priority), only while
  this permanent is on the battlefield under their control, and only if no loyalty ability
  of **this permanent** has been activated this turn. The limit is per permanent and
  survives a change of controller; it resets at the start of each turn (M6).
- A `−N` ability can be activated only if the permanent has at least N loyalty counters; a
  cost can never reduce loyalty below 0. The `+1` always adds one counter (there is no
  upper limit).
- The loyalty cost is paid as the ability is activated (the counter change happens then),
  not on resolution; the effect is what resolves. The engine must model "pay the loyalty
  cost on activation, then resolve the effect" correctly; the effect can be responded to.
- If Elspeth leaves the battlefield before the ability resolves, the ability still resolves
  (the effect does not depend on the source for these modes, except the emblem's controller
  is fixed when the ability resolves).
- Damage dealt to Elspeth removes that many loyalty counters (combat or noncombat). When it
  has 0 loyalty, the state-based action puts it into its owner's graveyard. Noncombat damage
  to a planeswalker also removes loyalty, not life.
- Legend rule: two legendary permanents named Elspeth, Sun's Champion controlled by the same
  player are subject to the legend rule (M5, M14). Other Elspeth planeswalkers with a
  different name are a different legend.

Mode `+1: Create three 1/1 white Soldier creature tokens.`:
- Resolution creates **three** tokens simultaneously, each a white 1/1 Soldier creature
  token with no abilities. They enter untapped and under Elspeth's controller's control.
- Token creation is one event with three tokens; replacement effects that modify token
  creation (e.g., "create twice that many") apply to the whole event, and effects that
  trigger on tokens entering see three entering simultaneously (M8, M14).
- Tokens have summoning sickness (no haste); they may attack only from the controller's next
  turn, and their `{T}` abilities (none) are affected while sick.
- The tokens cease to exist when they leave the battlefield; they are not cards and do not
  count as creature cards in a graveyard (relevant to Revenant in this slice).
- The effect is not targeted and does not depend on any target.

Mode `−3: Destroy all creatures with power 4 or greater.`:
- A single one-shot effect destroying **every** creature on the battlefield, controlled by
  any player, whose **current power** is 4 or greater at resolution. It is not targeted and
  does not say "you control", so it includes Elspeth's controller's own creatures (and any
  creature that is also an artifact, enchantment, etc.).
- Power is the effective power in layer 7: printed power, `+1/+1` and `−1/−1` counters,
  continuous pumps, CDA values (`*`), and negative power. Damage already marked does not
  reduce power. A creature with power `*` uses the current value; a creature with power 4+
  because of a temporary pump is destroyed if the pump is still active at resolution.
- "Creatures" only. A noncreature permanent with the Soldier type, a Vehicle that is not
  crewed, or a planeswalker is not destroyed. A permanent that is a creature at resolution
  is.
- Destruction happens simultaneously for all qualifying creatures. Each destroyed creature
  is put into its owner's graveyard (not sacrificed), so dies triggers fire once per
  creature, after the whole effect resolves and SBAs are checked. Indestructible creatures
  are not destroyed; regeneration and other "would be destroyed" replacement effects apply
  (M14, M19).
- Protection, hexproof and shroud are irrelevant to a non-targeted "destroy all" effect.
  A creature with protection from white is still destroyed (protection does not stop
  untargeted destruction).
- If a creature's power changes between the choice of the ability and its resolution, use
  the value at resolution. There is no "intervening if" on this mode.

Mode `−7: You get an emblem with "Creatures you control get +2/+2 and have flying."`:
- Resolution creates an **emblem** owned/controlled by the activating player and puts it in
  the command zone. An emblem is not a permanent, has no card types or characteristics other
  than the abilities granted by the effect, can't be targeted or destroyed, and lasts for the
  rest of the game (M7). It can't be interacted with by any effect.
- The emblem has a static ability: "Creatures you control get +2/+2 and have flying." It is a
  continuous effect evaluated continuously: it applies to creatures the emblem's controller
  controls at any moment, including creatures that enter later and creatures that change
  controller (the bonus follows control, not the object). It stops applying to a permanent
  that stops being a creature or stops being controlled by that player.
- `+2/+2` is a layer 7c modification. `have flying` is a layer 6 ability grant. Both apply to
  all creatures the controller controls, including tokens and creatures that already have
  flying (redundant).
- Multiple emblems from multiple resolved `−7` abilities stack: each adds `+2/+2` and flying.
- The emblem's controller is the player who controlled Elspeth when the `−7` resolved (the
  ability's controller). If Elspeth has left the battlefield before resolution, the emblem is
  still created by the player who controlled the ability.
- There is no way to remove an emblem once created.

Choices, seats and edge cases:
- **Human seat:** the loyalty ability buttons must show the loyalty cost, be disabled during
  the opponent's turn or when the stack is non-empty, be disabled when another loyalty
  ability of this permanent was already activated this turn, and `−3`/`−7` disabled when
  loyalty is insufficient. `+1` opens no picker (three tokens). `−3` opens no target picker
  (global effect) and must show which creatures will die using the shared effective-power
  helper. `−7` creates the emblem and shows it in the command-zone/emblem area. All three
  must use the same resolver as the bot.
- **Bot seat:** use the same loyalty-ability timing and cost checks; choose a legal mode
  deterministically (a simple heuristic: `−3` when it kills at least two relevant creatures
  and does not kill more of its own than the opponent's, `−7` when affordable and the game is
  not immediately lost, otherwise `+1`). Never activate a mode it cannot pay, never activate
  twice in a turn, and apply the `−3` / emblem with the shared layer and token code.
- Edge: Elspeth can be attacked directly by creatures; damage removes loyalty; if it reaches
  0 it dies as an SBA. Combat damage to a planeswalker is not damage to its controller.
- Edge: a `−3` that destroys Elspeth's own creatures triggers their dies abilities; the
  order of those triggers is APNAP. The tokens from `+1` can be destroyed by the owner's own
  `−3` if they have been pumped to power 4+ (normally they are 1/1 and are not).
- Edge: activating a loyalty ability while another loyalty ability of the same permanent is
  already on the stack is illegal (the "once per turn" limit is checked on activation, not
  on resolution).

Shared primitives needed: M1, M2, M4, M5, M6, M7, M8, M13, M14, M19, M20 (targeting only
for the planeswalker as a noncreature permanent targetable by other cards).

---

## 2. Roost of Drakes

- **Name / id:** Roost of Drakes — `ba1240d4-dbd0-483b-934a-5f7c505fad42` (ZNR, uncommon,
  #74)
- **Cost / type:** `{U}` (mana value 1); Enchantment; blue
- **P/T / loyalty:** none
- **Keywords:** Kicker
- **Oracle text:**

  ```
  Kicker {2}{U} (You may pay an additional {2}{U} as you cast this spell.)
  When this enchantment enters, if it was kicked, create a 2/2 blue Drake creature token with flying.
  Whenever you cast a kicked spell, create a 2/2 blue Drake creature token with flying.
  ```

### What must be implemented

Card characteristics:
- A blue enchantment, mana value 1, no P/T, no loyalty, no other static ability. It is a
  permanent and can be targeted/destroyed as an enchantment.

Kicker:
- Kicker is a static ability that functions while the spell is on the stack and creates an
  **optional additional cost**. As the spell is cast, the controller chooses whether to pay
  the additional `{2}{U}`. Paying it is part of the total cost of the spell (with `{U}`,
  total `{3}{U}`) and must be paid at the same time as the other costs.
- The kicker cost can be paid at most once (this is "Kicker", not "Multikicker"). The spell
  is "kicked" iff the kicker cost was paid. If the spell is cast without paying its mana cost
  by some other effect, the additional cost can still be chosen and paid unless that effect
  forbids additional costs; the engine must decide this consistently for all kicker cards.
- The "kicked" status is remembered after the spell resolves: the resulting permanent is
  treated as having been kicked for effects that ask "if it was kicked" (M9). A token or
  copy that is not the result of casting the spell is not kicked; a copy of a kicked spell
  copies whether it was kicked (per the copy rules), but a copy is not "cast" (M3, M9).
- Kicker does not change the spell's mana value (still 1), colour, or type.

ETB trigger `When this enchantment enters, if it was kicked, create a 2/2 blue Drake
creature token with flying.`:
- A triggered ability with an **intervening-if** condition `if it was kicked`. The condition
  is checked when the trigger would go on the stack and again when it resolves (the kicked
  status cannot change, but the engine must implement the recheck pattern for correctness
  and for other cards).
- Triggers only if Roost of Drakes entered the battlefield as the result of a **kicked
  spell**. If it enters by any other means (put onto the battlefield, reanimated, copied by
  a token-making effect, etc.), it was not kicked, so the trigger does not fire.
- When it triggers, create one 2/2 blue Drake creature token with flying (a Drake creature,
  blue, flying, no other abilities). The token enters untapped and has summoning sickness.
- If the trigger is on the stack and Roost leaves the battlefield, the trigger still resolves
  (it is independent of the source once triggered); the token is still created.
- If the trigger is countered (e.g., Stifle), no token.

Cast trigger `Whenever you cast a kicked spell, create a 2/2 blue Drake creature token with
flying.`:
- A triggered ability that functions only while Roost of Drakes is on the battlefield. It
  triggers whenever **its controller** casts a spell that was kicked. "You" is Roost's
  controller at the time of the cast.
- It triggers for any kicked spell: creature, artifact, enchantment, instant, sorcery,
  planeswalker, battle, etc.; it does not need to share a colour or type with Roost. It
  triggers for a kicked spell cast from any zone (hand, graveyard via flashback/retrace if it
  has kicker, exile, command zone) as long as the spell is kicked.
- It triggers when the spell is **cast**, before the spell resolves, even if the spell is
  later countered. The trigger goes on the stack above the spell (so it resolves before the
  spell). A spell that is copied is not cast; copies do not trigger this ability. A spell
  cast without paying its mana cost but kicked triggers it.
- If Roost of Drakes itself is cast kicked, this ability is not on the battlefield yet while
  that spell is on the stack, so it does not trigger for its own cast (but the ETB trigger
  does, because the permanent was kicked). If a **second** Roost is already on the
  battlefield, that second Roost's cast trigger does see the first Roost's kicked cast and
  creates a Drake.
- Each kicked spell triggers each Roost on the battlefield separately; multiple Roosts create
  multiple Drakes.
- The trigger is mandatory (no "may") and has no target. It resolves even if the source
  Roost has left the battlefield in the meantime.

Choices, seats and edge cases:
- **Human seat:** at cast time, offer a clear "cast normally ({U})" / "cast kicked ({3}{U})"
  choice, with the additional cost paid through the same mana payer. Show the kicked status
  on the permanent (so the player understands why the ETB trigger did or did not happen).
  The cast trigger should create the token automatically; no target/choice is needed.
- **Bot seat:** use the same cast-cost decision path: with enough mana it may choose to kick
  based on a deterministic heuristic (e.g., kick when it can still develop and the extra
  Drake is worth the mana), otherwise cast unkicked; never pay a kicker cost it cannot
  afford. The ETB and cast triggers must use the same token factory as the human.
- Edge: if the spell is kicked but the permanent enters via a replacement effect that
  changes what enters (e.g., it enters as a copy of something else), the "was kicked" memory
  follows the spell that became the permanent; the engine must preserve the kicked flag
  through the permanent-entry pipeline.
- Edge: if an effect counters the kicked spell, the cast trigger still creates its Drake
  (the spell was cast), but the ETB trigger never happens (the permanent never enters). The
  kicker mana is spent.
- Edge: the Drake token is a 2/2 blue Drake creature with flying; it is not a card and does
  not count as a creature card in any graveyard. Token copies of the Drake are also Drakes
  with flying (M8).

Shared primitives needed: M1, M2, M3, M6 (only if a planeswalker is cast kicked), M8, M9,
M14, M15 (if an effect makes each player cast), M19, M20 (token creation is untargeted).

---

## 3. Rampaging War Mammoth

- **Name / id:** Rampaging War Mammoth — `dc13dbf0-c0ff-4c76-96c6-d3ee88ab2fce` (LTC, rare,
  #34)
- **Cost / type:** `{5}{R}{R}` (mana value 7); Creature — Elephant; red
- **P/T:** 9/7
- **Keywords:** Trample, Cycling
- **Oracle text:**

  ```
  Trample
  Cycling {X}{2}{R} ({X}{2}{R}, Discard this card: Draw a card.)
  When you cycle this card, destroy up to X target artifacts.
  ```

### What must be implemented

Card characteristics and static abilities:
- A red 9/7 Elephant creature with Trample. Trample is a static ability affecting only
  combat damage assignment: if it is blocked, it must assign lethal damage to each blocker
  (in the attacker's chosen order) before assigning excess damage to the player,
  planeswalker or battle it is attacking. Lethal damage accounts for damage already marked on
  the blocker and for deathtouch (one point is lethal from a deathtouch source). Trample does
  not help it attack, block, or be blocked (M13).
- If a trampling attacker is blocked but all its blockers leave the battlefield before the
  combat damage step, it is still "blocked", but trample still lets it assign its combat
  damage to the player/planeswalker/battle it is attacking. Without trample it would deal no
  combat damage in that case.
- If it attacks a planeswalker or battle, excess trample damage goes to that permanent, not
  to its controller.
- If the Mammoth is blocked by multiple creatures, the attacking player chooses a damage
  assignment order for the blockers; it must assign at least lethal to each in order before
  moving to the next and then to the player/planeswalker/battle. This is a player choice;
  the bot needs a deterministic assignment policy, and the human needs an assignment UI.

Cycling `{X}{2}{R}`:
- Cycling is an activated ability that functions only while the card is in the controller's
  hand: "`{X}{2}{R}, Discard this card: Draw a card.`" It is **not** a mana ability (it
  draws a card), so it uses the stack and can be responded to.
- X is chosen as the ability is activated and is part of the cost (X generic plus `{2}` plus
  `{R}`). X can be 0. The cost is paid on activation, and the card is discarded as part of
  the cost; the discard happens before the ability resolves and cannot be responded to.
- Timing: any time the controller has priority (instant speed), not only at sorcery speed.
  The card is in hand; the ability cannot be activated from any other zone.
- If the cycling ability is countered (e.g., Stifle), the draw does not happen, but the card
  was already discarded (cost) and the "when you cycle" trigger still happened (the cycling
  action was the activation).
- If the draw is replaced (e.g., "if you would draw a card, ..."), resolve the replacement.
- The card goes to the graveyard as part of the cost; after the ability resolves it stays
  there unless something else moves it. Unlike retrace/flashback, cycling does not exile it.

Linked trigger `When you cycle this card, destroy up to X target artifacts.`:
- This is a triggered ability that functions while the card is in the graveyard and triggers
  when the card is cycled. Under the rules, "when you cycle this card" triggers when the
  cycling ability is **activated** (i.e., when the card is discarded as the cost). The
  trigger goes on the stack above the cycling ability, so it resolves first (the destruction
  happens before the card is drawn).
- X in the trigger is the value of X chosen for the cycling cost that caused the trigger
  (linked ability). If the card is cycled without paying its cycling cost (e.g., an effect
  says "you may cycle this card without paying its cycling cost"), X is 0. If X is 0, "up to
  0 target artifacts" means no targets and the trigger does nothing.
- "Up to X target artifacts": the controller may choose any number from 0 to X of distinct
  artifacts on the battlefield, controlled by any player (including the Mammoth's
  controller). All targets are chosen as the trigger is put on the stack; the same artifact
  cannot be chosen twice. The trigger does not require there to be X artifacts; it may
  choose fewer.
- On resolution each still-legal target artifact is destroyed simultaneously. An illegal
  target (left the battlefield, stopped being an artifact) is skipped; if all chosen targets
  are illegal, the ability does nothing (it had targets, so it is not "countered" but it
  resolves with no effect; with multiple targets, 608.2b lets the legal ones be destroyed).
- "Artifacts" includes artifact creatures, artifact lands, Equipment, Treasures and
  artifacts that are also enchantments. It does not include nonartifact permanents.
  Indestructible artifacts are not destroyed; regeneration/replacement effects apply.
- The source of the trigger is the card in the graveyard (last known information). If the
  card leaves the graveyard in response to the trigger, the trigger still resolves (the
  destruction does not depend on the source).
- If the cycling ability is countered, the trigger still resolves as described above
  (because it triggered on activation). If the trigger itself is countered, no destruction.
- The trigger is mandatory and is controlled by the player who cycled the card (the card's
  owner/controller as it was discarded).

Choices, seats and edge cases:
- **Human seat:** when the card is in hand, show a "Cycle" action with an X input (X ≥ 0),
  the computed cost `{X}{2}{R}`, and require payment plus the discard. After activation, show
  the linked trigger and a target picker limited to artifacts, with at most X selections;
  allow zero. Use the same target-legality code as the bot. The draw from cycling and the
  destruction trigger must resolve in the correct order (trigger first).
- **Bot seat:** choose X deterministically (a simple policy: X = min(number of opposing
  artifacts worth destroying, affordable X), often 1 or 2, and 0 when there is nothing worth
  destroying but cycling for the card is still useful). Choose up to X targets: prioritize
  opposing mana rocks/Equipment/anthems, then any artifact; never choose more than X or the
  same artifact twice. Use the same linked-trigger and destruction resolver.
- Edge: cycling is instant speed; the bot may cycle on an opponent's turn if its policy
  allows, and the human must be able to respond to the cycling ability and to the trigger.
- Edge: the card is an Elephant creature, not an artifact, so its own trigger cannot target
  itself even if it were somehow an artifact (it isn't).
- Edge: if the controller has no artifacts worth destroying and X > 0, the trigger may choose
  zero targets and simply do nothing; this is legal.
- Edge: multiple "when you cycle" triggers and the cycling ability itself are separate
  objects; the stack order matters for responses.

Shared primitives needed: M1, M2, M3, M10, M13, M14, M19, M20.

---

## 4. Nicol Bolas, Planeswalker

- **Name / id:** Nicol Bolas, Planeswalker — `9e80f2fc-06d4-4ce9-b23b-3e4af1208fa5` (E01,
  mythic, #85)
- **Cost / type:** `{4}{U}{B}{B}{R}` (mana value 8); Legendary Planeswalker — Bolas;
  blue/black/red
- **Loyalty:** 5
- **Keywords:** none
- **Oracle text:**

  ```
  +3: Destroy target noncreature permanent.
  −2: Gain control of target creature.
  −9: Nicol Bolas deals 7 damage to target player or planeswalker. That player or that planeswalker's controller discards seven cards, then sacrifices seven permanents of their choice.
  ```

### What must be implemented

Card characteristics:
- A blue/black/red Legendary Planeswalker, mana value 8, printed loyalty 5, enters with five
  loyalty counters. All the general planeswalker rules from section 1 apply (loyalty-ability
  timing once per turn per permanent, +N/−N costs, damage removes loyalty, 0 loyalty → SBA,
  legend rule, can be attacked; M5, M6, M13).
- The card is multicoloured for colour checks; colour identity `{U}{B}{R}`.

Mode `+3: Destroy target noncreature permanent.`:
- Requires exactly one target that is a **noncreature permanent** on the battlefield,
  controlled by any player. Noncreature permanents include artifacts, enchantments, lands,
  planeswalkers, battles and any other permanent that is not currently a creature. It cannot
  target a creature (including a Vehicle that is currently a creature or an animated
  permanent).
- The target legality is checked as the ability is put on the stack. If the target becomes a
  creature before resolution, it is still the same permanent and is still destroyed (the
  "noncreature" restriction is a targeting restriction, not a resolution condition). If the
  target leaves the battlefield or otherwise stops being a permanent, it is an illegal
  target on resolution and the ability does nothing.
- Destroy: the permanent is destroyed (put into its owner's graveyard). Indestructible
  permanents are not destroyed; regeneration/replacement effects apply. Protection/hexproof/
  shroud/ward apply to targeting (a permanent with protection from the relevant quality
  cannot be targeted; ward triggers; hexproof/shroud prevent targeting by opponents). A
  planeswalker can be targeted by this mode (it is a noncreature permanent), including
  another Nicol Bolas.
- The controller of the ability chooses the target; it can target their own noncreature
  permanent.
- If the ability is countered, no destruction.

Mode `−2: Gain control of target creature.`:
- Requires exactly one target creature on the battlefield controlled by any player (including
  a creature the activating player already controls; gaining control of a creature you
  already control is legal and does nothing useful, but the ability still resolves).
- On resolution, if the target is still a legal creature, its controller becomes the
  activating player. This is an indefinite control-change effect; it lasts until the game
  ends or another control-change effect applies. It does not end at end of turn.
- The creature's controller changes, but its owner does not; it stays on the battlefield
  under the new controller. Attachments (Auras/Equipment) stay attached; control of the
  creature changes, not of the attachments. Summoning sickness/control-change rule: a
  creature that changes controller can't attack or use `{T}` abilities unless it has been
  under its controller's control continuously since that player's most recent turn began
  (or it has haste). So a creature stolen this turn cannot attack or tap for a cost unless
  it has haste; it can block normally (blocking is not restricted by summoning sickness).
  The engine must model "controlled since the beginning of your most recent turn" separately
  from "entered this turn".
- If the target leaves the battlefield before resolution, the ability does nothing (the
  control-change effect has no object to affect). If the target changes controller in
  response, the ability still resolves and the activating player gains control (applying the
  later effect).
- If the target is a token, the token is controlled by the new player; it still ceases to
  exist when it leaves the battlefield. If the target is a commander, control changes but it
  does not move to the command zone; it moves there only if it leaves the battlefield.
- If the target is a creature with "you control" restrictions in its own abilities, those
  refer to its new controller.

Mode `−9: Nicol Bolas deals 7 damage to target player or planeswalker. That player or that
planeswalker's controller discards seven cards, then sacrifices seven permanents of their
choice.`:
- Requires exactly one target that is a **player** or a **planeswalker** (any player, any
  planeswalker, including one controlled by the activating player). A player who has left the
  game and a planeswalker that is no longer on the battlefield are illegal targets. If the
  only target is illegal on resolution, the whole ability does nothing (no damage, no
  discard, no sacrifice).
- The ability resolves as three sequential instructions in printed order:
  1. Nicol Bolas deals 7 damage to the target. If the target is a player, that player loses 7
     life; if it is a planeswalker, remove 7 loyalty counters from it (if it has fewer than
     7, it goes to 0 and is put into its owner's graveyard by the SBA **after** the ability
     finishes resolving, not mid-resolution). Damage is dealt by Nicol Bolas; prevention/
     replacement effects apply; if the damage is prevented, no life is lost / no loyalty is
     removed.
  2. "That player or that planeswalker's controller discards seven cards." The player is the
     target player if the target was a player, or the target planeswalker's **controller at
     the time the ability resolves** if the target was a planeswalker. They discard seven
     cards from their hand; if they have fewer than seven, they discard all of them. The
     discards are mandatory; the player chooses which cards. If the player has no cards, they
     discard nothing. Discard replacement effects apply. A player who has lost the game can't
     discard (but if they left, the target would be illegal and the ability fizzles).
  3. "Then sacrifices seven permanents of their choice." The same player sacrifices seven
     permanents they control; if they control fewer than seven, they sacrifice all of them.
     They choose which permanents. "Permanents" includes lands, creatures, artifacts,
     enchantments, planeswalkers and battles; it does not include cards in other zones.
     Sacrifice is not destruction: indestructible permanents can be sacrificed; protection
     does not prevent sacrifice; replacement effects that replace sacrifice apply; dies
     triggers fire. The sacrifices happen after the discard, in the same resolution.
- The discard and sacrifice are not optional. If the player controls no permanents, nothing
  more happens.
- The damage, discard and sacrifice all happen even if the damaged planeswalker is put into
  the graveyard by the damage (the SBA waits until the ability finishes resolving, so the
  same player still discards and sacrifices; the target planeswalker's controller is
  determined before it leaves). If the target was a planeswalker and it left the battlefield
  in response, the ability fizzles; if it leaves during resolution (which can't happen from
  damage alone because SBAs don't run mid-resolution), the controller is the last known
  controller.
- If the target is a player with an effect that says "you have hexproof" or similar, targeting
  is restricted accordingly; if the target is a planeswalker with hexproof/shroud/protection,
  the ability can't target it (unless the ability's controller is allowed, e.g., their own
  hexproof? Hexproof means "can't be targeted by opponents"; the controller can target their
  own hexproof permanent).
- The discard count and sacrifice count are fixed at seven, not "up to seven". Fewer only
  when the player cannot do more.
- The ability is one effect; a player cannot respond between the damage, discard and
  sacrifice. It is all one resolution.

Choices, seats and edge cases:
- **Human seat:** show all three loyalty buttons with the same timing/cost gating as section
  1. `+3` needs a target picker filtered to noncreature permanents on all battlefields.
  `−2` needs a creature target picker. `−9` needs a player-or-planeswalker picker; after
  resolution, prompt the affected player (if the human is the affected player) to discard
  seven and then sacrifice seven, with the correct "as many as possible" behaviour. The
  discard and sacrifice prompts must be part of the same resolution, not separate stack
  objects.
- **Bot seat:** use the same target legality and the same resolution. Deterministic target
  heuristics: `+3` pick the most valuable opposing noncreature permanent (a mana rock, an
  anthem, a planeswalker) or a legal target if forced; `−2` steal the best opposing creature
  (prefer a large/utility creature), remembering the control-change summoning-sickness rule;
  `−9` aim at the opponent with the best board/hand or at a planeswalker that will die, then
  have the bot discard its worst seven and sacrifice its least valuable seven (or all it
  has). The same sacrifice/discard fan-out code must serve both seats (M15).
- Edge: `+3` can target Nicol Bolas itself (it is a noncreature permanent); the player may
  choose to destroy their own planeswalker, which is legal.
- Edge: `−2` on an opponent's creature with "can't be controlled by other players" or a
  protection effect that prevents it being targeted; apply those restrictions.
- Edge: if the `−9` target is a planeswalker with 7+ loyalty, the damage reduces it but does
  not immediately kill it; the controller still discards and sacrifices. If it has exactly 7
  loyalty, it goes to 0 and dies after the ability resolves, but the discard/sacrifice still
  happen.
- Edge: the legend rule can apply if the opponent also controls a Nicol Bolas, Planeswalker;
  the +3 can destroy one of them, etc.
- Edge: "target player or planeswalker" includes the activating player and their own
  planeswalker; the controller may choose themselves, which is legal (they then discard and
  sacrifice).

Shared primitives needed: M1, M2, M4, M5, M6, M13, M14, M15, M19, M20.

---

## 5. Flame Jab

- **Name / id:** Flame Jab — `e227f18f-7260-4066-bae2-01db4fd1abdd` (EMA, uncommon, #131)
- **Cost / type:** `{R}` (mana value 1); Sorcery; red
- **P/T / loyalty:** none
- **Keywords:** Retrace
- **Oracle text:**

  ```
  Flame Jab deals 1 damage to any target.
  Retrace (You may cast this card from your graveyard by discarding a land card in addition to paying its other costs.)
  ```

### What must be implemented

Card characteristics:
- A red sorcery with mana value 1. It has no permanent characteristics; it exists on the
  stack, in the graveyard, in hand, in exile, etc.

Spell effect `Flame Jab deals 1 damage to any target.`:
- "Any target" under the current rules means one target that is a creature, a player, a
  planeswalker, or a battle. The engine must not restrict this to battlefield permanents; it
  must also allow players, planeswalkers and battles. The target is chosen as the spell is
  cast; if there is no legal target, the spell cannot be cast.
- On resolution, if the target is still legal, Flame Jab deals 1 damage to it:
  - creature: mark 1 damage; if it has 1 or less toughness (accounting for existing damage
    and continuous effects), it dies as an SBA after the spell resolves;
  - player: that player loses 1 life;
  - planeswalker: remove 1 loyalty counter;
  - battle: remove one defense counter (and handle the battle's defeat condition).
  Damage is from Flame Jab (red); prevention/replacement effects, protection from red,
  deathtouch/lifelink (not on this card) and damage triggers apply. A creature with
  protection from red cannot be targeted by a red spell at all, so it is not a legal target.
  Hexproof/shroud/ward apply to targeting (ward triggers and may counter the spell; hexproof/
  shroud prevent targeting by opponents).
- If the target is illegal on resolution (left the battlefield, left the game, phased out,
  etc.), the spell does nothing; if the spell had only that target and it is illegal, the
  spell is countered by the rules (it resolves with no effect).
- The damage is dealt once, on resolution. The spell can be copied; a copy deals 1 damage
  with its own targets.

Retrace:
- Retrace is a static ability that functions in the graveyard. It grants a permission: "You
  may cast this card from your graveyard by discarding a land card in addition to paying its
  other costs." It is an alternative **permission**, not an alternative cost; the spell's
  mana cost is still `{R}` and any additional costs still apply.
- To cast via retrace: the card is in the controller's graveyard; the controller chooses to
  cast it; as part of casting, the controller discards a **land card** from their hand (the
  discard is an additional cost, paid at cast time) and pays the other costs (`{R}`). The
  card moves from the graveyard to the stack as the spell is cast. If the controller cannot
  discard a land card, they cannot cast it via retrace (the cost can't be paid).
- Timing: Flame Jab is a sorcery, so retrace can be used only when the controller could cast a
  sorcery (their main phase, empty stack, their turn). Retrace itself does not change the
  timing.
- The discarded land card must be a land card; any land card in hand qualifies (basic,
  nonbasic, artifact land, land creature, etc.). It cannot be a nonland card. The discard
  goes to the graveyard. Discard replacement effects apply; if the discard is replaced (e.g.,
  exile instead), the cost is still paid.
- If the spell is countered or otherwise leaves the stack without resolving, it goes to the
  graveyard (not exile). It can be retraced again later if the controller has another land
  card and mana. If it resolves, it also goes to the graveyard. Retrace does not exile the
  card.
- Retrace can be used any number of times per turn, limited only by mana and land cards in
  hand. The spell can also be cast normally from hand; both permissions coexist.
- If an effect lets the controller cast the card without paying its mana cost, the retrace
  additional cost (discard a land) is still an additional cost and must be paid unless the
  effect also waives additional costs. The engine must apply the same additional-cost policy
  to all alternative-cast effects.
- If the card is cast from the graveyard via retrace, it is a spell cast from the graveyard;
  effects that care about "cast from graveyard" or "cast a spell from anywhere other than
  your hand" apply.

Choices, seats and edge cases:
- **Human seat:** when Flame Jab is in the graveyard, show a "Retrace" cast option only when
  the timing is legal, the controller can pay `{R}`, and there is at least one land card in
  hand. The additional cost must be paid by choosing a land card from hand; the game must not
  silently pick one. Then open the normal any-target picker (creature/player/planeswalker/
  battle) and resolve damage. The normal hand cast option remains.
- **Bot seat:** use the same cast-permission and additional-cost code. A simple heuristic:
  retrace when it has spare mana and a spare land and the 1 damage is useful (finish a
  creature, a planeswalker, or a player), preferring to discard a land it does not need;
  otherwise hold. Never retrace without a legal target or a land to discard. The bot must
  use the same any-target legality as the human.
- Edge: retrace from the graveyard while an effect says "cards can't be cast from graveyards"
  (e.g., Grafdigger's Cage-like) is prohibited; the permission is not absolute.
- Edge: if the only land card in hand is the land the controller wants to keep, they can
  still choose not to retrace. The additional cost is mandatory once the retrace cast is
  chosen.
- Edge: a spell cast with retrace that is copied: the copy is not cast and does not require
  the land discard; the copy resolves normally.
- Edge: if the discarded land card is itself a land creature card, it is still a land card
  and legal to discard; it goes to the graveyard (it was in hand, so it is a card, not a
  permanent).
- Edge: if the target is a battle, the spell can target it; the engine needs battle support
  for "any target" (M20).

Shared primitives needed: M1, M2, M3 (cast triggers), M11, M14 (discard replacement), M19,
M20.

---

## 6. Feline Sovereign

- **Name / id:** Feline Sovereign — `84a9485a-d356-4cbe-b257-b62008a21328` (M21, rare, #180)
- **Cost / type:** `{2}{G}` (mana value 3); Creature — Cat; green
- **P/T:** 2/3
- **Keywords:** none printed (the static ability grants protection to other Cats)
- **Oracle text:**

  ```
  Other Cats you control get +1/+1 and have protection from Dogs.
  Whenever one or more Cats you control deal combat damage to a player, destroy up to one target artifact or enchantment that player controls.
  ```

### What must be implemented

Card characteristics:
- A green 2/3 Cat creature. It is itself a Cat, but the static ability says "Other Cats", so
  it does not grant itself the bonus or protection.
- It has no intrinsic keyword; the static ability grants abilities to other Cats.

Static ability `Other Cats you control get +1/+1 and have protection from Dogs.`:
- A continuous ability of Feline Sovereign that applies while it is on the battlefield. It
  affects each **other** Cat creature its controller controls. "Other" excludes Feline
  Sovereign itself; it does not exclude other Cat creatures named Feline Sovereign (a second
  copy is an "other" Cat relative to the first).
- `+1/+1` is a layer 7c modification. It is applied to the Cat's current power/toughness,
  stacking with counters, other lords and pumps. Multiple Feline Sovereigns each grant
  `+1/+1` to the other Cats, including to each other (each is a Cat), so with two Sovereigns
  each Cat gets `+2/+2` total and each Sovereign gets `+1/+1` from the other.
- `protection from Dogs` is a layer 6 ability grant. It gives the full protection rules
  against the quality "Dogs": a Dog source can't target the protected Cat with a spell or
  ability, can't deal damage to it, can't block it (if the Dog is a creature), and can't
  enchant/equip it with a Dog Aura/Equipment (the attachment rules). Protection is DEBT:
  **D**amage prevention, **E**nchant/equip restrictions, **B**lock restrictions, **T**arget
  restrictions.
  - A "Dog source" is a spell or permanent with the Dog creature type (for a spell, its card
    types; for an ability, its source permanent). A non-Dog spell cast by a player who
    controls Dogs is not a Dog source, so protection does not stop it. A Dog creature's
    triggered ability is a Dog source.
  - Protection from Dogs does **not** stop untargeted effects ("destroy all creatures",
    "each player sacrifices a creature", "exile all creatures"), and does not stop a
    non-Dog source from dealing damage.
  - Protection from Dogs does not remove the Dog type from any creature; a Cat that is also
    a Dog still has protection from Dogs (it is protected from itself as a Dog source; this
    rarely matters, but the engine must not self-exclude incorrectly).
- The static ability's effect ends immediately if Feline Sovereign leaves the battlefield or
  loses its abilities; the `+1/+1` and protection are then removed (layer recalculation).
- The effect is dynamic: a Cat that enters later while Feline Sovereign is on the battlefield
  gets the bonus/protection; a Cat that stops being a Cat or stops being controlled by the
  player loses them; a Cat that changes controller loses them.
- The engine must implement subtype-based continuous filters and effective power/toughness
  (M4).

Trigger `Whenever one or more Cats you control deal combat damage to a player, destroy up to
one target artifact or enchantment that player controls.`:
- This is a single triggered ability with an "one or more" batch condition. It triggers **once
  per player** per combat damage event if at least one Cat controlled by the trigger's
  controller dealt combat damage to that player. Multiple Cats dealing combat damage to the
  same player simultaneously produce one trigger, not one per Cat.
- "Cats you control" uses the controller of the Cats at the time combat damage is dealt. The
  trigger's controller is the controller of Feline Sovereign (if Feline Sovereign changed
  controllers, the ability's "you" is its controller at the time it triggers). All the Cats
  in the batch must be controlled by that same player to count for that player's trigger.
- Only **combat** damage to a **player** counts. Noncombat damage does not trigger.
  Combat damage to a planeswalker, battle, or another permanent does not trigger (even if the
  attacker is a Cat). Trample overflow that is assigned to the player does count as combat
  damage to that player.
- If the damage is fully prevented, it is not dealt and does not trigger. If the Cat is
  removed after damage is dealt, the trigger still happens.
- If Cats deal combat damage to multiple players in the same combat damage step (multiplayer
  or multiple attackers), there is one trigger per damaged player, put on the stack in APNAP
  order. If a Cat has double strike, it can deal combat damage in two separate combat damage
  steps, producing a separate trigger for each step.
- "Destroy up to one target artifact or enchantment that player controls." The controller may
  choose zero or one target. The target must be an artifact or enchantment (a permanent that
  is both is legal), controlled by the player who was dealt the combat damage, at the time
  the target is chosen. It can be an artifact creature or enchantment creature. It cannot be
  a nonartifact/nonenchantment permanent.
- "Up to one" means the trigger can be put on the stack with no target; if the player
  controls no artifact/enchantment, no target is available and the trigger does nothing. It
  cannot choose two targets.
- The control restriction is a targeting restriction evaluated when the target is chosen. If
  the target changes controller after being chosen, it remains a legal target (control change
  does not make an already-legal target illegal; only zone/type/characteristic changes are
  rechecked). The implementation must decide this centrally (M20). If the target leaves the
  battlefield or stops being an artifact/enchantment, it is illegal on resolution and is
  skipped; if it was the only target, the ability does nothing.
- Destroy: indestructible is not destroyed; regeneration/replacement applies. It is not
  sacrifice, so protection from the relevant colour/quality does not stop it (destruction is
  not targeting by a colour; the trigger's source is Feline Sovereign, green, but the target
  restriction is only "artifact or enchantment that player controls").
- The trigger is mandatory once it triggers; the "up to one" choice is made as the trigger is
  put on the stack, not on resolution.

Choices, seats and edge cases:
- **Human seat:** after combat damage, if the trigger applies, show the optional target picker
  filtered to artifacts/enchantments controlled by the damaged player; allow "decline". Show
  the `+1/+1` and protection in the Cat's effective characteristics (a rules overlay). The
  human combat layer must also enforce that Dogs can't block the protected Cats.
- **Bot seat:** use the same trigger batch and target legality. Deterministic target policy:
  destroy the most valuable artifact/enchantment the damaged player controls (mana rock,
  Equipment, anthem, enchantment engine), otherwise decline. Never choose a permanent not
  controlled by that player; never target more than one. The bot's combat layer must enforce
  protection from Dogs the same way (no Dog blockers, no Dog damage, no Dog targeting).
- Edge: the trigger fires only if the Cat is still a Cat **and** controlled by the player
  when damage is dealt; if it was a Cat at damage time and then stops being a Cat, the
  trigger still happened (damage was dealt by a Cat). The condition is checked at the damage
  event.
- Edge: if two Cats deal combat damage to the same player, one trigger; if one Cat deals
  damage to player A and another to player B, two triggers.
- Edge: the bonus from Feline Sovereign is not a trigger; it applies immediately and
  continuously. If Feline Sovereign is destroyed in response to an attack, the Cats lose the
  bonus and protection for the rest of combat.
- Edge: a Dog creature can't block a protected Cat, but it can block other creatures; a Dog
  can still attack (protection doesn't stop attacking) and the Cat can still block a Dog
  (protection from Dogs doesn't prevent the Cat from blocking a Dog). The Cat can't be dealt
  damage by the Dog (prevented), but the Cat's damage to the Dog is dealt normally unless the
  Dog has protection.
- Edge: if a Cat has protection from Dogs and is also a Dog, it can't be targeted/damaged by
  itself as a Dog source; this is a corner case for self-targeting abilities.

Shared primitives needed: M1, M3, M4, M12, M13, M14, M15, M19, M20.

---

## 7. Cactusfolk Sureshot

- **Name / id:** Cactusfolk Sureshot — `318b8c5d-9fb0-488f-9b32-c2e29d1f1dbb` (OTJ,
  uncommon, #199)
- **Cost / type:** `{2}{R}{G}` (mana value 4); Creature — Plant Mercenary; red/green
- **P/T:** 4/4
- **Keywords:** Reach, Ward
- **Oracle text:**

  ```
  Reach
  Ward {2} (Whenever this creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays {2}.)
  At the beginning of combat on your turn, other creatures you control with power 4 or greater gain trample and haste until end of turn.
  ```

### What must be implemented

Card characteristics:
- A red/green 4/4 Plant Mercenary creature with Reach and Ward {2}.

Reach:
- A static keyword: the creature can block creatures with flying. It does not allow it to
  attack a flying creature (there is no "attack flying" restriction; flying restricts
  blocking, not attacking). Reach has no effect on attacking or on being blocked. The combat
  layer must treat Reach as "can block flying" in addition to its normal blocking.

Ward {2}:
- Ward is a triggered ability: "Whenever this creature becomes the target of a spell or
  ability an opponent controls, counter it unless that player pays {2}." It is not a cost and
  does not prevent targeting.
- It triggers when Cactusfolk Sureshot becomes the target of a spell or ability controlled
  by an **opponent** of its controller. It does not trigger for its controller's own spells/
  abilities. It triggers once for each time it becomes a target: if a single spell targets it
  twice (two separate "target" instances), it triggers twice; if an ability targets it once,
  once.
- The trigger is controlled by Cactusfolk Sureshot's controller. On resolution, the
  controller of the spell/ability (the opponent) chooses whether to pay `{2}`. If they pay,
  nothing happens. If they don't (or can't), the spell or ability is countered. If it's a
  spell, it's countered and goes to its owner's graveyard; if it's an ability, it's removed
  from the stack. The countering happens on the ward trigger's resolution, so the original
  spell/ability can still be responded to before ward resolves.
- If the spell/ability can't be countered, ward's countering does nothing and the spell/
  ability continues. If the spell/ability has already left the stack (e.g., it was countered
  by something else), ward resolves and does nothing. Ward triggers even if the spell/ability
  is already doomed.
- Ward is generic mana; the opponent must have `{2}` available when the ward trigger
  resolves; they may activate mana abilities to pay at that time (normal triggered-ability
  payment rules). The payment is optional; declining means the spell/ability is countered.
- If multiple opponents' spells/abilities target it in one turn, each triggers separately.
- Ward does not trigger for "target" from a non-opponent (its controller, a teammate? In
  multiplayer, a teammate might not be an opponent; use the actual opponent relation).

Beginning-of-combat trigger:
- "At the beginning of combat on your turn, other creatures you control with power 4 or
  greater gain trample and haste until end of turn."
- It is a triggered ability that triggers at the beginning of the combat phase on the
  controller's turn (the beginning-of-combat step, before attackers are declared). It does
  not trigger on opponents' turns.
- "Other creatures you control" excludes Cactusfolk Sureshot itself. It includes every other
  creature the controller controls, including tokens, artifact creatures, and creatures that
  are also other types.
- "With power 4 or greater" uses the creature's **effective power** (layer 7: printed power,
  counters, pumps, CDAs) at the time the trigger resolves. A creature with power exactly 4
  qualifies; a 3/3 with a `+1/+1` counter qualifies; a 4/4 with a `−1/−1` counter does not.
- The effect grants **trample** and **haste** until end of turn. It is a one-shot continuous
  effect from the resolution of the trigger; the set of affected creatures is fixed at
  resolution. Creatures that enter later do not gain the keywords; creatures whose power
  later drops below 4 keep the granted keywords (the effect already applied to them), unless
  an effect removes the abilities.
- Trample affects combat damage assignment as in section 3. Haste allows the creature to
  attack and to use `{T}` abilities despite summoning sickness; it matters for creatures that
  entered this turn. The grant happens at beginning of combat, before attackers are declared,
  so a creature that entered this turn can attack.
- Multiple Cactusfolk Sureshots each trigger; each grants to the other creatures it sees.
  With two Sureshots (each power 4), each is an "other creature" to the other, so they grant
  each other trample and haste.
- If the trigger is countered (Stifle), no keywords are granted. If Cactusfolk leaves the
  battlefield before the trigger resolves, the trigger still resolves and grants to the
  appropriate creatures (the effect doesn't depend on the source staying).
- The ability is mandatory; the controller has no choice. The "you control" is the
  controller of the trigger (the controller of Cactusfolk when it triggered). If Cactusfolk
  changes controllers, the trigger's controller is fixed at trigger time.

Choices, seats and edge cases:
- **Human seat:** show Reach on the creature and enforce it in the blocker picker (can block
  flyers). Show Ward as a prompt to the opponent (if the human is the opponent) when their
  spell/ability targets it: "Pay {2} or the spell/ability is countered." The beginning-of-
  combat trigger is automatic; show the granted trample/haste in the creatures' effective
  characteristics. The human combat UI must use the same board-state evaluation.
- **Bot seat:** use the same Ward trigger and payment decision (a simple policy: pay `{2}`
  when the spell/ability is worth more than 2 mana or the creature is important, otherwise
  decline; the bot must not pay if it can't). Use the same beginning-of-combat trigger and
  the same effective-power filter; apply trample/haste with the shared layer code. The bot's
  combat must respect Reach when blocking flyers and Ward when targeting.
- Edge: Ward triggers on a spell that targets Cactusfolk and other things; if the opponent
  pays, the spell still targets and resolves normally. If they don't, the whole spell is
  countered (including its other targets/effects).
- Edge: if Cactusfolk is targeted by an opponent's ability that can't be countered, Ward
  triggers but cannot counter it; the ability resolves.
- Edge: the beginning-of-combat trigger is not an "intervening if" trigger; the power check
  is performed at resolution. A creature that is 3 power at trigger time but becomes 4 by
  resolution qualifies if the effect resolves after the pump; a creature that is 4 at
  trigger time but 3 at resolution does not.
- Edge: the grant is fixed at resolution; a creature that enters after the trigger resolves
  does not get trample/haste even if it has power 4+.
- Edge: if Cactusfolk itself has power 4 and another Cactusfolk is present, each grants the
  other; the source is excluded only from its own grant.
- Edge: `{2}` for Ward is generic; the opponent may use any colours.

Shared primitives needed: M1, M2, M3, M4, M12, M13, M14, M19, M20.

---

## 8. Every Dream a Nightmare

- **Name / id:** Every Dream a Nightmare — `0cf5227a-36ca-4c4c-8e61-e37bf92d41fd` (OE01,
  common, #6★)
- **Cost / type:** no mana cost (mana value 0); Scheme; colourless
- **P/T / loyalty:** none
- **Keywords:** none
- **Oracle text:**

  ```
  When you set this scheme in motion, each opponent discards a card. You draw a card for each land card discarded this way.
  ```

### What must be implemented

Card characteristics and format:
- A **scheme** card for the Archenemy format. It is not a permanent, not a spell, and not
  cast; it has no mana cost, mana value 0, no colour, no P/T or loyalty. It lives in the
  archenemy's scheme deck and, when set in motion, in the command zone (M17).
- Archenemy is a multiplayer variant: one archenemy plays against a team of opponents. The
  archenemy has a scheme deck (a separate deck of scheme cards). At the format's set-in-motion
  timing on the archenemy's turn (the beginning of the archenemy's turn, per the Archenemy
  rules), the archenemy reveals/sets the top scheme of their scheme deck in motion and puts
  it face up in the command zone. Its "when you set this scheme in motion" ability triggers.
  The exact step must match the format rules the engine adopts; it is not a normal card draw
  or cast.
- After the scheme's triggered ability resolves, if the scheme is still face up in the command
  zone and is not an ongoing scheme, it is put on the bottom of its owner's scheme deck.
  Every Dream a Nightmare has no "ongoing" supertype, so it goes to the bottom after its
  ability resolves.
- The scheme's triggered ability functions from the command zone; schemes are not permanents
  and can't be targeted, destroyed, exiled or interacted with as permanents. A scheme can be
  turned face down / moved only by the format's rules or effects that explicitly mention
  schemes.

Trigger `When you set this scheme in motion, each opponent discards a card. You draw a card
for each land card discarded this way.`:
- The trigger fires when the archenemy sets this scheme in motion. "You" is the archenemy
  (the scheme's controller). It is a single triggered ability that resolves from the command
  zone.
- "Each opponent discards a card": every opponent of the archenemy (in a multiplayer game,
  all of them; in a 1v1 Archenemy game, the single opponent) discards one card. Each opponent
  who can discard chooses a card and discards it. An opponent with no cards in hand discards
  nothing (the instruction does as much as possible). The discard is mandatory for those who
  can. The discards happen as part of the resolution; for determinism, the engine should
  collect each opponent's choice in APNAP order, then apply them simultaneously, or apply
  them in APNAP order with the rules-correct result (the game state after all discards is the
  same for this card; choices are independent).
- Discard replacement effects apply (e.g., "if you would discard a card, exile it instead");
  a card that is not actually put into a graveyard by the discard is not "discarded this
  way" and does not count for the draw. If an opponent's discard is replaced by a different
  action, the count changes accordingly.
- "You draw a card for each land card discarded this way": count, among all cards actually
  discarded by all opponents as part of this resolution, those that are **land cards**. A
  land card is a card with the land card type (basic land, nonbasic land, artifact land, land
  creature, etc.). The check is on the card's characteristics as it is discarded / in the
  graveyard; a card that is not a land card does not count even if it has a land-related name.
  A double-faced card uses the appropriate face for its characteristics in the graveyard
  (front face unless the rules for that card say otherwise); tokens are not cards and can't
  be discarded, so they never count.
- The archenemy draws one card per qualifying land card, so if two opponents discard one land
  each, the archenemy draws two cards. If no land cards are discarded, no cards are drawn.
  The draws happen after all discards, as part of the same resolution. If the archenemy's
  library has fewer cards than the number to draw, they draw as many as possible; drawing
  from an empty library causes a loss as an SBA after the resolution (M5).
- Each draw is a separate draw event for triggers like "whenever you draw a card"; the engine
  must fire draw events per card.
- If the scheme's triggered ability is countered (e.g., Stifle), no discard and no draw; the
  scheme still goes to the bottom after the (countered) ability leaves the stack, because the
  set-in-motion event happened and the cleanup rule applies.
- If the archenemy leaves the game before the trigger resolves, the trigger is removed with
  them (the game ends or the archenemy's objects leave); if the archenemy is still in the
  game, resolve normally.
- If a scheme is set in motion while another scheme's ability is on the stack, handle the
  stack normally; only the format's once-per-turn setting applies.

Choices, seats and edge cases:
- **Human seat:** if the human is the archenemy, show the scheme being set in motion, its
  Oracle text, and the resulting discard prompts for each opponent (the human doesn't choose
  for them). Then draw the appropriate number. If the human is an opponent, show a discard
  prompt (choose one card) when the archenemy's scheme resolves; the human's choice must be
  respected, and the archenemy draws based on what was actually discarded. The scheme should
  be visible in the command zone/emblem area with its set-in-motion status.
- **Bot seat:** if the bot is the archenemy, it sets the scheme in motion at the correct
  timing and resolves the trigger; it draws the counted cards. If the bot is an opponent, it
  chooses a card to discard with a deterministic heuristic: discard the least valuable card,
  preferring a nonland card (to deny the archenemy a draw) and, among nonlands, the least
  useful; if it has only lands, discard the least useful land. The bot and human must use the
  same "land card discarded this way" counting and the same scheme cleanup.
- Edge: the scheme is not a permanent and can't be targeted by "destroy target
  noncreature permanent" (it's not on the battlefield) or by any normal removal. It is not in
  a graveyard. The current engine has no scheme zone at all; this card cannot be represented
  until M17 exists.
- Edge: in a 1v1 game without Archenemy, the card has no legal way to be set in motion; it
  should not be put into a normal deck. If it is, the engine must reject it or treat it as a
  non-functional card, not as a normal spell.
- Edge: "each opponent discards a card" does not make the archenemy discard; the archenemy
  is not their own opponent.
- Edge: if an opponent has a replacement effect that causes them to discard additional cards,
  only the cards discarded due to this instruction ("this way") count; additional cards from
  other effects do not.
- Edge: if an opponent's hand is empty, they discard nothing and contribute no draw.
- Edge: the draw count is based on **land cards**, not the number of cards discarded; if both
  opponents discard nonlands, the archenemy draws nothing.

Shared primitives needed: M1, M3, M5 (draw from empty library), M14 (discard replacement),
M15, M17, M19 (resolution ordering), M20 (no targeting).

---

## 9. Merfolk Coralsmith

- **Name / id:** Merfolk Coralsmith — `a7f6a79c-aa2f-47d2-a929-1606a61f9341` (WOE, common,
  #60)
- **Cost / type:** `{2}{U}` (mana value 3); Creature — Merfolk; blue
- **P/T:** 2/3
- **Keywords:** Scry (the catalog keyword tag comes from the Oracle text; Scry is an action,
  not a keyword ability on this card)
- **Oracle text:**

  ```
  {1}: This creature gets +1/-1 until end of turn.
  When this creature dies, scry 2.
  ```

### What must be implemented

Card characteristics:
- A blue 2/3 Merfolk creature, mana value 3. It has no intrinsic keyword abilities; Scry
  appears only in the dies trigger.

Activated ability `{1}: This creature gets +1/-1 until end of turn.`:
- An activated ability with mana cost `{1}`, **not** a mana ability (it affects P/T), so it
  uses the stack and can be responded to. It has no tap symbol and no target; it can be
  activated any time the controller has priority (including during combat, on an opponent's
  turn, in response to spells), and it can be activated multiple times in a turn.
- Because it doesn't use `{T}` or `{Q}`, summoning sickness does not restrict it; it can be
  activated the turn the creature enters.
- The cost is paid on activation. The ability goes on the stack; the effect happens on
  resolution. If the creature leaves the battlefield before resolution, the effect does
  nothing (there is no object to affect); if it left and returned, the new object is not
  affected. Opponents can respond by destroying the creature, countering the ability, etc.
- Effect: +1 power and −1 toughness until end of turn. This is a continuous effect in layer
  7c with a duration ending at the cleanup step. Multiple activations accumulate: two
  activations give +2/−2, etc. It does not create counters; it is not removed by "remove all
  counters".
- The power/toughness change is applied to the creature's current values; it can make power
  larger and toughness smaller; toughness can become 0 or less. If toughness becomes 0 or
  less, the state-based action puts the creature into its owner's graveyard **after** the
  ability resolves (not mid-resolution). That triggers the dies ability. If the creature had
  damage marked, the reduced toughness can make the damage lethal as an SBA.
- The effect is not a counter and not a keyword; it can't be removed except by ending the
  turn, removing the creature, or an effect that removes continuous effects. If the creature
  gains indestructible, a 0-toughness creature is still put into the graveyard (indestructible
  does not prevent the 0-toughness SBA).
- If the creature's controller changes, the effect remains on the object (it does not say
  "you control").
- The ability can be activated even if the creature is tapped; tapping is irrelevant.
- If the ability is countered, no effect; if it resolves, the bonus applies. If the creature
  is a copy/token, the same rules apply.

Dies trigger `When this creature dies, scry 2.`:
- "Dies" means "is put into a graveyard from the battlefield." It triggers for any cause:
  lethal damage, 0 or less toughness, destroy, sacrifice, the legend rule, being put into the
  graveyard by an effect. It does not trigger if the creature is exiled, returned to hand,
  phased out, or otherwise leaves the battlefield without going to a graveyard. If a
  replacement effect changes "would be put into a graveyard" to exile, the creature did not
  die and the trigger does not fire.
- The trigger is controlled by the creature's controller at the time it died. It goes on the
  stack after the event and after state-based actions; in a combat damage step, it is put on
  the stack along with other dies triggers in APNAP order. If the creature dies during the
  resolution of a spell, the trigger waits until the spell finishes resolving.
- On resolution, scry 2: look at the top two cards of the controller's library; put any
  number of them on the bottom of the library in any order, and the rest on top in any order.
  If the library has fewer than two cards, look at all of them. If it has none, nothing
  happens. Scry is not a draw; "whenever you scry" triggers (if any) fire.
- If the creature dies and the trigger is countered (Stifle), no scry. If the player leaves
  the game before the trigger resolves, the trigger is removed with them.
- If the creature dies under a different controller (e.g., it was stolen and then died), that
  controller scries. The trigger's "you" is the controller of the creature when it died.
- If the creature dies from its own activation (toughness reduced to 0), the dies trigger
  fires and the player scries; the +1/−1 effect is irrelevant once it is in the graveyard.
- If multiple Merfolk Coralsmiths die simultaneously, each triggers separately; the scries
  resolve in the chosen/APNAP order.

Choices, seats and edge cases:
- **Human seat:** show the `{1}` activation on the creature with the cost; allow repeated
  activation; apply the +1/−1 overlay and recalculate toughness/lethality with the shared
  layer code. On death, open the scry dialog for 2 (existing `ScryModal` shape, but it must
  support putting any number on the bottom and ordering the rest; the current implementation
  is reorder-only). The UI must not let the player activate the ability without paying, and
  must not resolve it without priority.
- **Bot seat:** use the same activated ability and the same layer recalculation. A
  deterministic heuristic: activate when the extra power wins a combat/trades favourably and
  the toughness loss is safe (e.g., not lethal to a known blocker), otherwise hold; never
  activate into 0 toughness unless the death trigger is wanted. On death, use a
  deterministic scry: keep the best two cards on top (a simple card-value heuristic), put
  the rest on the bottom; if only one/two cards, keep them. The bot and human must call the
  same scry resolver.
- Edge: the ability can be activated at instant speed; the bot may pump in combat, and the
  human must be able to respond. The state-based 0-toughness death is checked after each
  resolution/priority, not mid-resolution.
- Edge: reducing toughness below the damage already marked kills the creature; the trigger
  then scries. If the creature is indestructible, it still dies from 0 toughness but not from
  lethal damage.
- Edge: the +1/−1 effect ends at end of turn even if the creature is still alive; it is not
  a permanent change.

Shared primitives needed: M1, M2, M3, M4, M5, M14, M18, M19.

---

## 10. Revenant

- **Name / id:** Revenant — `307a8465-9e33-4441-b512-a112e8524328` (CMR, uncommon, #147)
- **Cost / type:** `{4}{B}` (mana value 5); Creature — Spirit; black
- **P/T:** `*` / `*`
- **Keywords:** Flying
- **Oracle text:**

  ```
  Flying
  Revenant's power and toughness are each equal to the number of creature cards in your graveyard.
  ```

### What must be implemented

Card characteristics:
- A black Spirit creature with Flying and a characteristic-defining ability (CDA) that sets
  its power and toughness. The printed P/T is `*`/`*`, which has no numeric value without the
  CDA.

Flying:
- A static evasion keyword: the creature can't be blocked except by creatures with flying or
  reach; it can block creatures with flying (and, like any creature, can block nonflyers). It
  is not affected by "can't be blocked by flying" restrictions except as stated. The combat
  layer must implement flying/reach block legality for both seats (M13).

Characteristic-defining ability `Revenant's power and toughness are each equal to the number
of creature cards in your graveyard.`:
- A CDA (M16). It sets the creature's **base** power and toughness in layer 7a; other effects
  (counters, pumps, setting effects) apply in later layers. It is not a triggered or
  activated ability and does not use the stack.
- The value is the number of **creature cards** in the controller's graveyard. "Your
  graveyard" is the graveyard of the player who controls Revenant while it is on the
  battlefield; for a card in another zone (graveyard, hand, library, exile, command zone),
  the relevant player is the card's owner, because a card not on the battlefield has no
  controller (M16). The engine must define this per zone.
- Only **creature cards** count: cards with the creature card type in the graveyard. Tokens
  are not cards and never count. Noncreature cards (instants, sorceries, artifacts,
  enchantments, lands, planeswalkers, battles) do not count. A card that is a creature in
  addition to other types (e.g., an artifact creature, a land creature) counts because it has
  the creature card type. A double-faced card uses its front face's characteristics in the
  graveyard (unless a specific rule says otherwise); a card with a CDA in the graveyard still
  counts as a creature card.
- The ability is **dynamic**: the power/toughness are recalculated continuously as the
  graveyard changes. If a creature card is added to the graveyard, Revenant gets bigger; if a
  creature card leaves the graveyard (exiled, reanimated), it gets smaller. This is not a
  one-shot effect and not a counter.
- Revenant itself counts as a creature card only while it is in the graveyard, not while it
  is on the battlefield. If it dies, it becomes a creature card in the graveyard and its P/T
  as a card in the graveyard includes itself (and all other creature cards); effects that
  look at its P/T in the graveyard must use the CDA. If it is in the graveyard and its owner
  has zero other creature cards, it is a 1/1 card in the graveyard (itself counts).
- If the controller's graveyard has zero creature cards when Revenant is on the battlefield,
  it is 0/0 and is put into its owner's graveyard as a state-based action. If it enters with
  zero creature cards in the graveyard, it dies immediately (and then, once in the graveyard,
  it is a 1/1 card, but it is already dead; it does not return). If the graveyard later gains
  a creature card while Revenant is somehow still on the battlefield (it can't be, because it
  died), the value updates.
- If an effect causes Revenant to lose all abilities, the CDA is removed; the `*`/`*` has no
  defining ability, and the creature's power/toughness is 0/0 (the standard treatment for an
  undefined `*`). It then dies as an SBA unless another effect sets its P/T. The engine must
  handle this explicitly rather than leaving `NaN`.
- If an effect sets Revenant's base P/T (layer 7b) or adds counters/pumps (7c), those apply
  after the CDA. The CDA is not a replacement effect and cannot be "responded to."
- If Revenant changes controller, the CDA uses the **new** controller's graveyard (because
  "your" is the controller on the battlefield). This can change its P/T immediately and may
  cause it to die. The control-change event and the CDA recalculation must be consistent
  with M4/M14.
- If a card in the graveyard is a creature card but also has a characteristic-defining P/T,
  that does not affect the count; only the card type matters.
- If a replacement effect would exile a creature instead of putting it into the graveyard,
  that card is not in the graveyard and does not count.

Choices, seats and edge cases:
- **Human seat:** display Revenant's effective P/T computed from the graveyard, updating as
  the graveyard changes. Show flying and enforce it in combat. If it enters as a 0/0, it dies
  immediately and the UI must reflect that (no window to act on a 0/0). If an effect would
  set/remove abilities, recompute correctly.
- **Bot seat:** compute the same count from the bot's graveyard using the shared CDA helper;
  use the same effective P/T in combat and targeting decisions. The bot must not treat `*`
  as 0 or as a fixed number; it must recalculate. A deterministic combat policy can use the
  computed P/T.
- Edge: Revenant's P/T is a single number used for both power and toughness; it is not two
  separate counts.
- Edge: if the graveyard count changes between declaring attackers/blockers and combat damage,
  the P/T changes accordingly; combat damage uses the value at the time damage is dealt.
- Edge: if Revenant is in the graveyard and an effect returns "target creature card with
  power 3 or less," the CDA is evaluated in the graveyard with the current graveyard count,
  including Revenant itself.
- Edge: if two Revenants are in the graveyard, each counts itself and the other (and all
  other creature cards) for its own P/T in the graveyard; the count is the same for both
  unless owners differ.
- Edge: the CDA functions in all zones, but its "your graveyard" reference in a hidden zone
  (hand/library) is still defined by the owner; this matters for effects that reveal/check
  the card in those zones.

Shared primitives needed: M1 (combat/targeting), M4, M5, M13, M14, M16, M19.

---

## Cross-card verification notes

- None of these cards can be promoted to `verified` until the shared primitives above are
  implemented and covered by automated behavior tests for both seats. In particular:
  - Elspeth and Nicol Bolas require the planeswalker engine (M6), typed loyalty counters (M5)
    and, for Elspeth, emblems (M7).
  - Roost of Drakes requires kicker (M9) and cast-event triggers (M3).
  - Rampaging War Mammoth requires cycling with X (M10) and a linked trigger (M3).
  - Flame Jab requires retrace (M11) and any-target damage (M19, M20).
  - Feline Sovereign and Cactusfolk Sureshot require protection/ward (M12), subtype/effective-
    power filters and layered keyword grants (M4).
  - Every Dream a Nightmare requires the entire Archenemy scheme subsystem (M17); it is not
    representable in the current engine.
  - Merfolk Coralsmith requires dies triggers, a real layer pump and scry for both seats
    (M3, M4, M18).
  - Revenant requires a characteristic-defining ability and graveyard card-type counting
    (M16).
- The README rule stands: a partial parser match, a generated description, or an audit is
  never implementation. The ledger rows stay `pending`; this file records requirements only.
