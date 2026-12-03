# Batch 11, slice 04 — rules audit (data rows 1031–1040)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows **1031–1040**
  excluding the header (batch 11, slice 04).
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, keywords,
  P/T and printing were read from that table by `scryfall_id`. For the one Dungeon card,
  the printed room graph was also read from the card's image, because arrows are not
  stored in the catalog. Every `scryfall_id` below is reproduced verbatim from the CSV /
  catalog row.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human
  and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- Nothing below may be implemented as a second, bot-only approximation. The human and
  bot seats must call the same resolver.

Rows covered:

| row | batch | name | scryfall_id | printing | status |
| --- | --- | --- | --- | --- | --- |
| 1031 | 11 | Dragonkin Berserker | e7f22fe4-2390-4c3d-8b5e-0cf398d97f6a | KHM, rare, #131 | pending |
| 1032 | 11 | Eradicator Valkyrie | d00edda3-ddbc-44ee-a14b-47a701445bb0 | KHM, mythic, #94 | pending |
| 1033 | 11 | Pale Wayfarer | f852508e-7087-42e1-ad9b-c84708e92de7 | SHM, uncommon, #17 | pending |
| 1034 | 11 | Baldur's Gate Wilderness | a9d56324-8293-4500-a9ad-fed351ccf966 | TCLB, common, #0 | pending |
| 1035 | 11 | Tangle Kelp | 497bc42d-ab81-4d84-bdf7-e3a05a7c984d | DRK, uncommon, #37 | pending |
| 1036 | 11 | One with the Multiverse | 1c85ae22-ccd0-4649-a736-1915043daae7 | DSC, mythic, #121 | pending |
| 1037 | 11 | Arbalest Engineers | df343bf9-f535-42c7-a2d0-8adfd068b354 | BRO, uncommon, #206 | pending |
| 1038 | 11 | Druid of Horns | 19ca91ea-dffd-44a9-a54a-c664d83c357b | M19, uncommon, #176 | pending |
| 1039 | 11 | Traumatic Critique | 2a812fa7-4599-4e25-97db-20ffc6bc0b26 | SOS, rare, #239 | pending |
| 1040 | 11 | The Cyber-Controller | 3cab0df1-d53f-4208-9ff9-d015aac20141 | WHO, rare, #119 | pending |

## Shared primitive inventory (what exists today)

Observed in this tree. These are the only reusable pieces the cards below may build on,
and several are narrower than their names suggest.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` / `canPayMana` / `spendMana` — colored, colorless, generic
    and two-color hybrid payment from a fixed pool. **Phyrexian symbols are collapsed to
    their colored half**, there is **no X announcement**, no "pay life instead", and no
    cost-modification pipeline. `getManaCostTotal` returns a single number after X is
    already folded in, so it cannot represent "X not yet announced".
  - `cardHasKeyword(card, keyword)` — a keyword-column / Oracle-prefix text matcher, not
    an enforcement engine. It cannot start a first-strike damage step, prevent a
    defender from attacking, restrict blockers for flying/menace/protection, or schedule
    lifelink. It would also not find "hexproof from planeswalkers" or "Boast" reliably
    (Boast is in the `keywords` column, but the reminder clause carries the restriction).
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`, `isInstantSpeed`, `isPermanentCard`,
    `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus **one unsigned
    numeric counter value**; the same `counters` number is reused as planeswalker
    loyalty. There is no typed counter store, no +1/+1 vs -1/-1 separation, no
    base-P/T setting, no layer ordering.
  - `parsePhaseTriggers` — upkeep/end step only, for `proliferate`, `draw`, `gain_life`,
    `lose_life`, `scry`. No attack trigger, no cast trigger, no enter trigger, no
    intervening-if, no optional "may".
  - `parseCardEffects` / `ParsedCardEffect` — a **text matcher, not a resolver**. It tags
    `draw`, `gain_life`, `lose_life`, `scry`, `surveil`, `tutor`, `create_token`,
    `proliferate`, `destroy_or_exile_target`, `counter_spell`, `damage`. It is zone-,
    trigger-, target-, cost- and condition-blind, and `create_token` carries only a name
    and an `isTreasure` flag. Concrete false results for this slice: it would turn
    Tangle Kelp's "tap enchanted creature" and Druid of Horns' triggered Beast into
    immediate effects, treat the Dungeon's nineteen room sentences as arbitrary instant
    effects, drop Traumatic Critique's "X damage" (the quantity pattern has no `X`),
    create a wrong "Powerstone"/"Dragon"/"Skeleton" token via `buildTokenCard`, and
    ignore The Cyber-Controller's mill/face-down/animation text entirely.
  - `getTargetingSpec(card)` — instant/sorcery only; only destroy/exile/bounce/damage;
    and only **permanents**. It has no player/planeswalker/battle "any target", no
    "up to N", no activated/triggered-ability targeting, no protection/hexproof checks.
- `resources/js/lib/cardRules/`
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`, `mana-activation`,
    `land-search` (land-only search for the existing cards), `battlefield-entries`
    (The Great Henge only), `recursion-power`, `equipment`, `rhonas`, `xenagos`,
    `bloom-tender`.
  - `restricted-mana.ts` — an existing starting point for "this mana can only be spent
    on X", but it is not wired to a Powerstone token, `{C}`, or the
    "nonartifact spell" restriction.
  - `trigger-stack.ts` — a real triggered-ability core (`PendingTrigger`, `StackEntry`,
    `TriggerStack`, `apnapOrder`, `putTriggersOnStack`, `resolveTop`, `resolveAll`). It
    does **not** model targets on triggers, modal triggers, intervening-if rechecks,
    optional "may" choices, delayed triggers, copies, replacement effects, or abilities
    on non-permanent sources (command-zone dungeons, emblems, cards outside the game).
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life`, `scry`/`surveil`, a
    generic `tutor` flag, `create_token`, `proliferate`, targeted destroy/exile/bounce/
    damage. There is no life-loss event bus, no "each opponent" primitive, no typed
    counters, no attachments, no layers, no reveal-then-hand effect, no dice, no
    face-down objects, no emblems, no dungeons.
  - `buildTokenCard(name, isTreasureToken, uid)` builds only a colorless Treasure or a
    white 1/1 Spirit Soldier; it ignores the parsed token's color, types, subtypes, P/T
    and keywords.
  - `ScryModal` is a reorder-only UI. It cannot put cards on the bottom and is not a
    complete scry.
  - Counters are one numeric `counters` field per permanent, reused as loyalty and as
    +1/+1. No `-1/-1`, no per-kind counters, no counters on players.
  - `equippedMap` is a UI-only `{ equipmentUid: creatureUid }` map; Auras and other
    attachments are not modeled at all.
  - `untapAll` untaps every permanent at the untap step. There is no per-permanent
    untap-step predicate, so Tangle Kelp's "doesn't untap" cannot be expressed.
  - Combat is attack-only on the human side: no declared blockers, no retained blocker
    identity, no flying/reach/first strike/trample/menace/protection enforcement, no
    "attacked this turn" history.
  - `castSpell` runs `parseCardEffects` on every **permanent** and treats the result as
    enters-the-battlefield effects. For this slice that is a false positive for Druid of
    Horns, Dragonkin Berserker (token), Arbalest Engineers (Powerstone), and any room
    text if the Dungeon were ever run through that path.
  - Opponents (`OpponentState` in `botEngine.ts`) carry `life`, `poison`,
    `commanderDamage`, and a per-opponent battlefield, but no per-player turn history,
    no attack history, no goad designations, no emblems, and no commander identity.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, a simplified combat model with
    `lifelink` on `IncomingAttacker`, a heuristic blocker (`defendAgainst`, no retained
    blocker identity, no flying/reach/trample/menace), and two narrow custom events
    (`damage_you`, `remove_your_permanent`). No stack, no priority, no triggered-ability
    machinery, no cost modifiers, no X, no dice, no attachments, no layers, no goad, no
    face-down permanents, no dungeons, no emblems, no copy effects.
- No code anywhere in `src` or `resources/js` mentions `dungeon`, `boast`, `aura`,
  `goad`, `powerstone`, `mill`, `emblem` (except a visual-only `SpellVfxLayer` match),
  `face down`, `prototype`, `vent`, or `commander` in a rules sense. Every mechanic in
  this slice is new gameplay work, not an existing implementation.

## Missing across both seats (required by at least one card in this slice)

- A **triggered-ability system with targets, modes and choices**: modal triggers (mode
  chosen on the stack), cast-trigger events for Aura spells, enters-the-battlefield
  triggers with X, attack history, and last-known-information resolution. `trigger-stack`
  is a core only; both seats need one dispatcher.
- A **layer/continuous-effect system** (source, timestamp, layer, duration, affected set
  fixed at resolution for one-shot effects, recomputed for static abilities): needed by
  protection (layer 6), trample/haste/menace grants, the Cyber-Controller anthem (7c),
  Temple of Bhaal (7c), Moonrise Towers cost reduction, One with the Multiverse
  permissions, and Tangle Kelp's untap restriction.
- **Typed counters** on permanents and players: +1/+1 distribution, loyalty, -1/-1,
  poison if needed, and a counter store separate from P/T.
- **A real attachment model** for Auras (attach on resolution, enchant legality,
  unattach/graveyard on illegal, Aura control vs enchanted-object control, Aura leaving
  before its trigger resolves).
- **Token infrastructure** with typed definitions and correct characteristics: Treasure,
  5/5 red Dragon with flying, 2/2 white Knight, two 1/1 blue Faerie Dragon with flying,
  Powerstone (with its mana ability and restriction), three 4/1 black Skeleton with
  menace, and copy tokens (with `except ... not legendary`).
- **Cost machinery**: reduced activation costs (boast, generic-only), {Q} untap cost,
  {X} announcement/payment/value propagation, "without paying its mana cost" as an
  alternative cost, "cost {3} less this turn", and restricted mana from Powerstone.
- **Zone machinery**: a library top-card visibility permission, play lands / cast spells
  from the top of the library, mill (track the milled set), reveal-then-hand, a
  dungeon card outside the game and in the command zone with a venture marker, emblems
  in the command zone, and face-down permanents (owner vs controller, no characteristics
  beyond those listed, no ETB triggers, reveal on zone change).
- **A dungeon subsystem** (venture action, room graph, marker movement, room triggers,
  completion state-based action) for Baldur's Gate Wilderness.
- **A copy-effect subsystem** (copiable values, current face, commander identity,
  not-legendary override) for Circus of the Last Days.
- **Player/format extensions**: opponents enumeration for "each opponent", life-loss
  events, commander designation, per-player turn history (attack history for Tangle Kelp
  and boast), goad designations with source and duration, emblems, and a dice roller
  (2d4).
- **Keyword enforcement as rules, not text**: first strike, flying, lifelink, hexproof
  from a quality, protection from a color (DEBT), menace, trample, haste.
- **One shared resolver** used by both seats for every action above.

---

## 1031. Dragonkin Berserker

- **Name / id:** Dragonkin Berserker — `e7f22fe4-2390-4c3d-8b5e-0cf398d97f6a`
  (KHM, rare, #131)
- **Cost / type:** `{1}{R}`; Creature — Human Berserker; 2/2; red; keywords
  `First strike`, `Boast`; mana value 2.
- **Oracle text:**
  > First strike
  > Boast abilities you activate cost {1} less to activate for each Dragon you control.
  > Boast — {4}{R}: Create a 5/5 red Dragon creature token with flying. (Activate only
  > if this creature attacked this turn and only once each turn.)

### What must be implemented

Characteristics and combat:

- Red 2/2 Human Berserker. Castable for `{1}{R}` at sorcery timing. Summoning sickness,
  can attack and block, deals/receives damage, dies to lethal damage or 0 toughness.
- **First strike** must be a real combat rule: in the first-strike damage step it deals
  damage before creatures without first strike; a first-striking blocker that kills an
  attacker prevents that attacker's normal damage; damage prevention/indestructible
  still apply. `cardHasKeyword` alone is not enough; the combat engine must split the
  damage step and remove dead creatures between steps.
- The card has no other combat keyword (the reminder text is not a keyword).

Boast keyword ability:

- Boast is **not an ability word with a separate trigger**; it is a special activated
  ability (CR 702.142a). "Boast — {4}{R}: Create a 5/5 red Dragon creature token with
  flying." means "{4}{R}: Create a 5/5 red Dragon creature token with flying. Activate
  only if this creature attacked this turn and only once each turn."
- The restriction is a **legal-activation condition**, checked when the ability is
  activated, not on resolution. It may be activated at any point **after this creature
  has been declared as an attacker** — before blockers, after blockers, after combat
  damage, in the postcombat main phase, in the end step, or in rare cases the cleanup
  step. It is not limited to a main phase and has no tap symbol.
- "attacked this turn" tracks the **specific permanent object** that was declared as an
  attacker. A creature **put onto the battlefield attacking** was not declared as an
  attacker and cannot boast that turn. A creature that attacked, left the battlefield and
  returned is a new object and did not attack this turn. If an opponent gains control of
  it after it attacked and it has not yet been activated this turn, that player may
  activate its boast ability (ruling).
- "only once each turn" is per boast ability per object, not per player. Additional
  combat phases do not grant a second activation. If the creature changes controllers,
  the activation count stays with the object: a player who gains control after an
  activation cannot activate it again that turn.
- Boast is a normal activated ability: it uses the stack and can be responded to. The
  mana and any other costs are paid on announcement; once announced, opponents cannot
  act to change the cost (in particular they cannot remove Dragons before payment).
  (For this card there is no additional non-mana cost.)

Boast cost reduction (static ability):

- "Boast abilities you activate cost {1} less to activate for each Dragon you control."
  is a **static cost-modification ability**. It applies to **every boast ability the
  controller activates**, not only Dragonkin Berserker's own boast (e.g., another boast
  creature controlled by the same player).
- It reduces **only generic mana** in the activation cost; it can never reduce a colored
  requirement. `{4}{R}` with N Dragons becomes `{max(0, 4−N)}{R}`; with 4+ Dragons it is
  `{R}`. A boast ability with a non-mana additional cost keeps that cost unchanged (it
  does not reduce a sacrifice or "pay life" cost).
- Count the **Dragons the player controls on the battlefield at the moment of
  activation** (current control, current subtypes, including token Dragons and
  type-changed Dragons). Count each Dragon permanent once; a "Dragon" is a permanent with
  the Dragon subtype (not a card named Dragon). If multiple cost reductions from multiple
  sources apply, they stack and are applied by the standard cost-modification order;
  none can push a cost below `{0}` generic.
- The token this card makes is itself a Dragon and therefore discounts later boast
  activations.

Token:

- Create exactly one **5/5 red Dragon creature token with flying**. It must be red, have
  creature type Dragon, 5/5, flying, summoning sickness unless it has haste (it does
  not), and be a token (ceases to exist if it leaves the battlefield). It must count as a
  Dragon for this card's own cost reduction and for other Dragon tribal effects.

Choices and edge cases to test:

- H: legal-activated highlighting must respect first strike (combat) and the boast
  conditions; the cost shown must already include the Dragon discount. The token must be
  creatable and must appear as a real Dragon.
- B: the bot must evaluate the discounted cost, attack first (the activation requires an
  attack), and use boast only once even if it has extra combat phases or casts it in the
  second main. The bot must not attempt boast if the creature entered attacking.
- Cases: 0–5 Dragons (including the newly made token); a Dragon that dies after
  announcement (cost locked); two Dragonkin Berserkers (two separate discounts stack);
  boast in the cleanup step; creature blinked after attacking; control change after the
  attack; first-strike blocker interactions; additional combat phase; activating a
  different boast creature while controlling Dragonkin Berserker.

### Shared primitives needed

Existing to reuse: mana payment, creature combat, token creation path.

Missing / [new]:

- Boast as a rules ability with per-object "attacked this turn" history and per-object
  "once each turn" counters, shared by both seats.
- A generic **static cost-modifier** pipeline (generic-only reduction, count "Dragons you
  control", applied at activation, stackable, never below `{0}`).
- A typed token definition for a 5/5 red Dragon with flying (buildTokenCard today cannot
  express color/size/type/keyword).
- First-strike combat step scheduling and damage removal between steps.
- [partial] `cardHasKeyword` finds "First strike" and "Boast" in the keyword column but
  enforces neither; `parseCardEffects` would miscreate the token on entry.

---

## 1032. Eradicator Valkyrie

- **Name / id:** Eradicator Valkyrie — `d00edda3-ddbc-44ee-a14b-47a701445bb0`
  (KHM, mythic, #94)
- **Cost / type:** `{2}{B}{B}`; Creature — Angel Berserker; 4/3; black; printed
  keywords `Flying`, `Lifelink`, `Hexproof from planeswalkers`, `Boast`; mana value 4.
- **Oracle text:**
  > Flying, lifelink, hexproof from planeswalkers
  > Boast — {1}{B}, Sacrifice a creature: Each opponent sacrifices a creature or
  > planeswalker. (Activate only if this creature attacked this turn and only once each
  > turn.)

### What must be implemented

Characteristics and keywords:

- Black 4/3 Angel Berserker, castable for `{2}{B}{B}`. Normal creature rules.
- **Flying**: can be blocked only by creatures with flying or reach; it can block only
  flying/reach? (Flying affects blocking by flying/reach on both sides as usual). Combat
  engine must enforce.
- **Lifelink**: damage dealt by this creature causes its controller to gain that much
  life **simultaneously with the damage**; it applies to combat damage and to any other
  damage this creature deals, not to non-damage effects. Gaining life is not a trigger
  and cannot be responded to; it uses the normal life-gain rules (replacement effects on
  life gain apply).
- **Hexproof from planeswalkers** (CR 702.11d): the permanent can't be the target of
  **planeswalker spells an opponent controls** or **abilities an opponent controls whose
  source is a planeswalker**. The official ruling states it can't be the target of
  abilities whose source is a planeswalker an opponent controls. This is **not** generic
  hexproof: it does not stop creature spells, sorceries, instants, or abilities from
  non-planeswalker sources. The catalog's `keywords` column lists both `Hexproof from`
  and `Hexproof`; the app must **not** grant full hexproof from that column. A
  "planeswalker" source is determined by the source object's types (a planeswalker
  permanent; its loyalty and triggered abilities). Non-targeted effects are unaffected.
- The card has no other abilities from the keyword column.

Boast activated ability:

- "Boast — {1}{B}, Sacrifice a creature: Each opponent sacrifices a creature or
  planeswalker." is a boast ability: it can be activated only after this creature was
  declared as an attacker this turn and only once each turn (same rules as 1031).
- **Cost:** pay `{1}{B}` plus sacrifice **a creature** you control. The sacrificed
  creature is chosen on activation as part of the cost; it can be Eradicator Valkyrie
  itself (the boast source), another creature, or a token. Sacrificing is not
  destruction and cannot be replaced by regeneration; it moves the permanent to its
  owner's graveyard. If the sacrificed creature is also the boast source, the ability is
  still on the stack and resolves normally after the source leaves.
- The cost is not a target; hexproof/shroud/ward do not stop it.
- **Effect (edict):** Each opponent sacrifices a creature or planeswalker. This is not
  targeted. As the ability resolves, in **turn order** starting with the next opponent
  (APNAP order after the ability's controller), each opponent chooses **one** permanent
  they control that is a creature **or** a planeswalker; each opponent after the first
  chooses knowing the prior choices; then all chosen permanents are sacrificed
  **simultaneously** (official ruling). An opponent with no creature or planeswalker
  sacrifices nothing; an opponent who controls only a creature must sacrifice it; an
  opponent who controls only a planeswalker must sacrifice it. A permanent that is both a
  creature and a planeswalker is one permanent, sacrificed once.
- If a chosen permanent has indestructible, it is still sacrificed (sacrifice is not
  destruction). If it is a token, it ceases to exist. If a chosen permanent leaves the
  battlefield before the simultaneous sacrifice (there is no priority window during the
  resolution, but replacement effects can apply), handle the zone change.
- Opponents include every opponent of the ability's controller in multiplayer; in a
  two-player game, the single opponent.
- The ability uses the stack and can be responded to before it resolves (after costs are
  paid and it is on the stack). The sacrifice of the cost happens before responses.

Choices and edge cases to test:

- H: activating the boast must offer the sacrifice cost, allow sacrificing the Valkyrie
  itself, then present each opponent's choice in turn order, then sacrifice all at once.
  The bot must make a legal choice and not stall when an opponent has no permanent.
- Cases: 0/1/many opponents; opponent with only a planeswalker; a permanent that is both
  creature and planeswalker; sacrifice the Valkyrie itself; opponent with an
  indestructible creature; hexproof creature (still sacrificed); flying/lifelink combat;
  hexproof from planeswalkers against a planeswalker loyalty ability (blocked) and
  against a creature's ping (allowed); the boost in a second main and in the end step;
  multiple combat phases; control change after attack; put onto battlefield attacking;
  first strike/lethal damage interactions.

### Shared primitives needed

Existing to reuse: mana payment, creature combat, graveyard zone, token zone-change.

Missing / [new]:

- Boast (per-object attack history + once-per-turn), as for 1031.
- A **hexproof-from-[quality]** model where the quality can be a card type
  ("planeswalker") and the check is on spell type and on ability source type.
- A **forced-sacrifice / edict** resolver with APNAP turn order, per-opponent choice of
  "creature or planeswalker", and simultaneous sacrifice.
- Non-targeted "each opponent" enumeration shared by both seats.
- [partial] `cardHasKeyword` sees the keyword column but cannot enforce flying/lifelink/
  hexproof; `parseCardEffects` ignores the edict sentence.

---

## 1033. Pale Wayfarer

- **Name / id:** Pale Wayfarer — `f852508e-7087-42e1-ad9b-c84708e92de7`
  (SHM, uncommon, #17)
- **Cost / type:** `{5}{W}{W}`; Creature — Spirit Giant; 4/4; white; no printed
  keywords; mana value 7.
- **Oracle text:**
  > {2}{W}{W}, {Q}: Target creature gains protection from the color of its controller's
  > choice until end of turn. ({Q} is the untap symbol.)

### What must be implemented

Characteristics:

- White 4/4 Spirit Giant, castable for `{5}{W}{W}`. Normal creature. It has an activated
  ability with an untap-symbol cost.

Activated ability — cost and timing:

- Cost is `{2}{W}{W}` **and** `{Q}`. `{Q}` means "Untap this permanent" (CR 107.6). The
  ability can be activated **only while Pale Wayfarer is tapped**; an untapped permanent
  cannot pay an untap cost. The untap happens as a cost, immediately and unrespondably
  (opponents may respond to the ability after it is on the stack, but not to the untap).
- Because the ability has `{Q}` in its cost, the **summoning-sickness rule** applies
  (CR 302.6 / 107.6): it can't be activated unless Pale Wayfarer has been under its
  controller's control continuously since that player's most recent turn began, or it
  has haste. This is true even though the ability untaps rather than taps.
- There is no other timing restriction: it can be activated at instant speed, in combat,
  during an opponent's turn (if the control/summoning-sickness condition is met), and
  while another spell/ability is on the stack.
- To activate it again in the same turn, Pale Wayfarer must be tapped again by some other
  effect. Multiple activations are allowed if the cost can be paid each time.
- If `{2}{W}{W}` cannot be paid, the ability cannot be activated; the `{Q}` part is not
  optional.

Target and color choice:

- "Target creature" — any creature on the battlefield, including Pale Wayfarer itself.
  The target is chosen when the ability is put on the stack and must be legal then. It
  does not require the target to be controlled by any particular player.
- On resolution, **the controller of the targeted creature chooses one color** (white,
  blue, black, red, or green) — not the controller of the ability. If the target's
  controller is an opponent, that opponent chooses; if the target has no controller
  (impossible while a permanent), no resolution. Colorless is **not** a color and cannot
  be chosen.
- If the target is no longer a legal creature (left the battlefield, stopped being a
  creature, gained protection from the ability's color) on resolution, the ability does
  nothing.
- The ability is white (its source is a white permanent). If the target already has
  protection from white, the ability cannot target it at all (protection prevents being
  targeted by white spells/abilities). If the target gains protection from white between
  targeting and resolution, the target is illegal and the ability does nothing.

Protection from the chosen color:

- Implement the full **DEBT** behavior of protection (CR 702.16), for the chosen color:
  - **D**amage: all damage that would be dealt to the creature by sources of that color
    is prevented.
  - **E**nchant: it can't be enchanted by Auras of that color; any such Auras already
    attached are put into their owners' graveyards as a state-based action.
  - **E**quip/fortify: it can't be equipped by Equipment of that color (or fortified);
    such Equipment become unattached and remain on the battlefield.
  - **B**lock: it can't be blocked by creatures of that color (if it is attacking).
  - **T**arget: it can't be the target of spells of that color or abilities from sources
    of that color. The check is on the spell's color or the ability source's color (this
    is why the ability itself is white).
- The protection lasts **until end of turn** (cleanup step).
- Multiple activations create multiple protection effects; they accumulate separately
  (protection from white and black, etc.). Protection from the same color is redundant.
  The chosen color is fixed per resolution.
- Protection from a color does not remove the creature from combat, does not prevent
  non-targeted effects, and does not stop colorless sources.

Choices and edge cases to test:

- H: the activation UI must require the creature to be tapped, pay `{2}{W}{W}`, untap
  first(as cost), and then prompt the **target's controller** for a color (which may be
  an opponent). The bot must do the same and choose sensibly.
- Cases: untapped Pale Wayfarer (illegal); tapped but summoning sick without haste
  (illegal); target controlled by an opponent who chooses the color; choosing colorless
  (illegal); targeting itself and choosing white (then future white-ability activations
  can't target it); target gaining the protected color from an Aura (Aura goes to
  graveyard); target blocked by a creature of the chosen color; damage from the chosen
  color prevented; multiple activations with different colors; end-of-turn expiry;
  target leaving/stopping being a creature; protection from white vs this white ability.

### Shared primitives needed

Existing to reuse: mana payment, target selection.

Missing / [new]:

- `{Q}` untap cost support: must-be-tapped check, untap as cost, summoning-sickness
  applicability, and no-respond untap.
- A **protection-from-[quality]** continuous effect (layer 6) with the full DEBT rules,
  including SBA Aura/Equipment removal.
- A "target's controller chooses" resolution choice, routed to the correct seat.
- The ability's color (source color) must be visible to protection targeting checks.
- [partial] `getTargetingSpec` does not model "target creature" on an activated ability,
  and no protection checks exist.

---

## 1034. Baldur's Gate Wilderness

- **Name / id:** Baldur's Gate Wilderness — `a9d56324-8293-4500-a9ad-fed351ccf966`
  (TCLB, common, #0; set name "Battle for Baldur's Gate Tokens"; oversized promo
  Dungeon card)
- **Cost / type:** no mana cost; type line `Dungeon`; no colors, no color identity,
  mana value 0, no P/T, no keywords (the `keywords` column contains the tags
  `Goad,Treasure,Crash Landing,Scry`, which are **not** abilities of the card).
- **Oracle text (19 rooms):**
  > Crash Landing — Search your library for a basic land card, reveal it, put it into
  > your hand, then shuffle.
  > Goblin Camp — Create a Treasure token.
  > Emerald Grove — Create a 2/2 white Knight creature token.
  > Auntie's Teahouse — Scry 3.
  > Defiled Temple — You may sacrifice a permanent. If you do, draw a card.
  > Mountain Pass — You may put a land card from your hand onto the battlefield.
  > Ebonlake Grotto — Create two 1/1 blue Faerie Dragon creature tokens with flying.
  > Grymforge — For each opponent, goad up to one target creature that player controls.
  > Githyanki Crèche — Distribute three +1/+1 counters among up to three target
  > creatures you control.
  > Last Light Inn — Draw two cards.
  > Reithwin Tollhouse — Roll 2d4 and create that many Treasure tokens.
  > Moonrise Towers — Instant and sorcery spells you cast this turn cost {3} less to
  > cast.
  > Gauntlet of Shar — Each opponent loses 5 life.
  > Balthazar's Lab — Return up to two target creature cards from your graveyard to your
  > hand.
  > Circus of the Last Days — Create a token that's a copy of one of your commanders,
  > except it's not legendary.
  > Undercity Ruins — Create three 4/1 black Skeleton creature tokens with menace.
  > Steel Watch Foundry — You get an emblem with "Creatures you control get +2/+2 and
  > have trample."
  > Ansur's Sanctum — Reveal the top four cards of your library and put them into your
  > hand. Each opponent loses life equal to those cards' total mana value.
  > Temple of Bhaal — Creatures your opponents control get -5/-5 until end of turn.

### What must be implemented

Card identity and the dungeon model:

- This row is a **Dungeon card**, not a permanent, not a spell, not castable, not
  shufflable into a deck. A dungeon card begins **outside the game** (CR 309.2). It is
  brought into the **command zone** only by the *venture into the dungeon* keyword action
  (CR 309.2a, 701.46). It has no mana cost, no color, no P/T, and is not an artifact/
  enchantment/creature. It must not be a legal target, must not be counted as a
  permanent or card in a graveyard/library, and must never enter the battlefield.
- A player can own only **one dungeon card in the command zone at a time** (CR 309.3).
  There is no card effect on this card that brings it into the game other than a venture;
  any other effect that tries to bring a dungeon card in from outside the game fails
  (CR 309.2d). The app must offer this dungeon as a choice when a player without a
  dungeon ventures, and must let a player choose it again after completing it (it is
  back outside the game).
- The dungeon uses a **venture marker** to track the player's current room (CR 309.4).
  On first entry the marker is placed on the topmost room (Crash Landing); the app's
  state must store `currentDungeon` and `currentRoom` per player.
- **Room abilities** are triggered abilities whose full hidden text is "When you move
  your venture marker into this room, [effect]" (CR 309.4c). They are controlled by the
  **owner of the dungeon card**, they use the stack, and they can be responded to. The
  room names are flavor text only (CR 309.4b) — never ability names and never triggers.
- **Venturing** (CR 701.46a–c, 309.5):
  - If the player owns no dungeon card in the command zone: choose one from outside the
    game, put it into the command zone, put the marker on the topmost room (Crash
    Landing), and its room ability triggers.
  - If the player owns this dungeon and the marker is **not** on a bottommost room: move
    the marker to an adjacent room following an arrow pointing away; if multiple arrows,
    the player chooses one. Then that room's ability triggers.
  - If the marker is on a **bottommost room** (Steel Watch Foundry, Ansur's Sanctum,
    Temple of Bhaal): remove the dungeon from the game (this **completes** it), then the
    player chooses a dungeon card from outside the game, puts it into the command zone and
    puts the marker on its topmost room; the new first room triggers. The same dungeon may
    be chosen again.
- **State-based completion** (CR 309.6): if the marker is on a bottommost room and that
  dungeon card is not the source of a room ability that has triggered but not yet left
  the stack, the owner removes it from the game; this is a state-based action and
  completes the dungeon. The "not the source of a pending room ability" clause must be
  modeled so a room ability can still resolve after the marker moved or after the
  bottommost room was reached.
- Completing a dungeon is an event ("you complete a dungeon") that other cards can
  trigger on (this card itself has no such trigger). The app must emit it.

Room graph (from the printed card; arrows, read from the card image):

Tier 1: `Crash Landing` → `Goblin Camp`, `Emerald Grove`, `Auntie's Teahouse`.
Tier 2: `Goblin Camp` → `Defiled Temple`; `Emerald Grove` → `Defiled Temple`,
`Mountain Pass`; `Auntie's Teahouse` → `Mountain Pass`.
Tier 3: `Defiled Temple` → `Ebonlake Grotto`, `Grymforge`; `Mountain Pass` →
`Grymforge`, `Githyanki Crèche`.
Tier 4: `Ebonlake Grotto` → `Last Light Inn`; `Grymforge` → `Last Light Inn`,
`Reithwin Tollhouse`; `Githyanki Crèche` → `Reithwin Tollhouse`.
Tier 5: `Last Light Inn` → `Moonrise Towers`, `Gauntlet of Shar`; `Reithwin Tollhouse` →
`Gauntlet of Shar`, `Balthazar's Lab`.
Tier 6: `Moonrise Towers` → `Circus of the Last Days`; `Gauntlet of Shar` →
`Circus of the Last Days`, `Undercity Ruins`; `Balthazar's Lab` → `Undercity Ruins`.
Tier 7: `Circus of the Last Days` → `Steel Watch Foundry`, `Ansur's Sanctum`;
`Undercity Ruins` → `Ansur's Sanctum`, `Temple of Bhaal`.
Tier 8 (bottommost, dungeon completes): `Steel Watch Foundry`, `Ansur's Sanctum`,
`Temple of Bhaal`.

Each room's rules:

1. **Crash Landing** — Search your library for a **basic land card**, reveal it, put it
   into your hand, then shuffle. The search is a hidden-zone tutor; the found card is
   revealed to all players, then put into hand (not onto the battlefield, not played).
   "Basic land card" means a land whose supertype includes basic (any basic land,
   including Wastes and snow basics), not merely a card named after a basic. If no
   basic land is found, the search fails and the player still shuffles. This is a real
   search and shuffle; it can trigger search/shuffle triggers. It does not use the land
   drop.
2. **Goblin Camp** — Create a **Treasure** token (CR 111.10a): a colorless Treasure
   artifact token with "{T}, Sacrifice this artifact: Add one mana of any color." The
   mana ability must be usable at mana-ability timing and empty with the pool; the
   sacrifice is part of paying the ability. It is a token and ceases to exist when it
   leaves the battlefield.
3. **Emerald Grove** — Create a **2/2 white Knight** creature token. White, creature,
   Knight subtype, 2/2, normal token rules.
4. **Auntie's Teahouse** — **Scry 3**: look at the top three cards of your library, then
   put any number of them on the bottom of your library in any order and the rest on top
   in any order. The player chooses the split and the order. If the library has fewer than
   three cards, scry as many as possible. This requires a real scry UI, not the current
   reorder-only modal.
5. **Defiled Temple** — You may sacrifice a **permanent** you control. If you do, draw a
   card. The sacrifice is an optional choice on resolution (not a cost, not a target); it
   may be any permanent type, including a token, an Aura (which unattaches), a land, or a
   planeswalker. An opponent may respond to the room ability but not to the choice; the
   sacrifice and draw happen during resolution. If the player controls no permanent, they
   cannot sacrifice and cannot draw. If they sacrifice, the draw is a real draw (draw
   replacement, "whenever you draw", and empty-library loss apply). Death/sacrifice
   triggers go on the stack after the room ability finishes resolving.
6. **Mountain Pass** — You may put a **land card from your hand** onto the battlefield.
   This is optional on resolution; it is not playing a land, so it does **not** use the
   land drop and does not trigger "whenever you play a land"; it does trigger landfall
   ("whenever a land enters the battlefield under your control"). The land enters
   untapped unless it says otherwise; its own enters-tapped ability applies. Any land
   card (basic or nonbasic) is legal; if the hand has no land, nothing happens. Handle
   modal double-faced land cards by the normal "enter as the front face unless the effect
   says otherwise" rules.
7. **Ebonlake Grotto** — Create **two** 1/1 blue **Faerie Dragon** creature tokens with
   flying. "Faerie Dragon" is **two creature subtypes** (Faerie **and** Dragon); each
   token is blue, 1/1, flying, and counts as a Dragon. The two tokens are separate
   permanents. (This matters directly for Dragonkin Berserker's cost reduction and any
   Dragon tribal effects.)
8. **Grymforge** — For each opponent, **goad up to one target creature that player
   controls**. There is one target slot per opponent; each is "up to one", so any subset
   may be chosen. Targets are chosen as the room ability is put on the stack. Each goaded
   creature is goaded until the **next turn of the controller of the goad ability** (the
   dungeon owner) (CR 701.38a): it must attack each combat if able and must attack a
   player other than that controller if able. Goading is a designation, not an ability;
   it doesn't change copiable values. Multiple goad sources add requirements (for
   different players); the same player goading the same creature again has no effect. If
   a target is illegal on resolution (left the battlefield or changed controller,
   depending on the target condition), that part doesn't happen; other legal targets are
   still goaded. If all targets are illegal, the ability is removed from the stack with no
   effect.
9. **Githyanki Crèche** — Distribute **three +1/+1 counters** among **up to three target
   creatures you control**. Choose zero to three targets as the ability is put on the
   stack. Because the ability distributes among targets, the division is announced as it
   is put on the stack (CR 601.2d via 603.3d): each chosen target receives at least one
   counter, so one target gets 3, two targets split 2/1 or 1/2, three targets get 1/1/1.
   The counters are placed simultaneously on resolution. If a target becomes illegal
   before resolution, counters allocated to it are not reassigned (the division was fixed)
   and the rest are placed; if all targets are illegal, the ability doesn't resolve. The
   counters are true +1/+1 counters, separate from the legacy numeric `counters` field,
   and use layer 7d. Choosing the maximum (three targets) requires three separate legal
   creatures you control; you may choose fewer.
10. **Last Light Inn** — **Draw two cards**. Real draws, both through the draw pipeline;
    if the library has fewer than two, draw as many as possible and lose if a draw is
    attempted from an empty library. The draws are sequential; drawing from an empty
    library loses immediately.
11. **Reithwin Tollhouse** — **Roll 2d4** and create that many **Treasure** tokens. Roll
    two four-sided dice (each 1–4), sum 2–8; create that many Treasure tokens
    simultaneously. Dice rolls are public and need a deterministic test seam. Each token
    is a separate Treasure (CR 111.10a).
12. **Moonrise Towers** — **Instant and sorcery spells you cast this turn cost {3}
    less to cast.** This creates a continuous cost-modifier effect with duration until
    end of turn (it modifies the rules, so it affects spells cast later this turn, even
    from non-hand zones). It reduces only the generic portion of the cost by up to {3};
    it never reduces colored requirements, and the total generic reduction cannot exceed
    the generic cost (a `{1}{U}` spell becomes `{U}`, not free). It applies to the total
    cost the player pays, including additional costs' generic portion, and stacks with
    other reductions. It does not affect activated abilities or lands. It applies to
    spells cast from hand, graveyard, exile, and the top of the library (including via
    One with the Multiverse). A spell already on the stack is not affected.
13. **Gauntlet of Shar** — **Each opponent loses 5 life.** Each opponent (all opponents
    in multiplayer) loses 5 life simultaneously. This is life **loss**, not damage: it
    cannot be prevented by damage prevention, it doesn't trigger damage, and it triggers
    "whenever an opponent loses life". Players at 5 or less life lose the game by SBA.
14. **Balthazar's Lab** — Return **up to two target creature cards** from **your
    graveyard** to **your hand**. Targets are cards, not permanents: zero to two creature
    cards in your graveyard, chosen when the ability is put on the stack. "Creature card"
    means the card's type in the graveyard (front face for a double-faced card). The cards
    are in a public zone, so no reveal is needed. Returning to hand is not drawing. If a
    target leaves the graveyard before resolution, that part doesn't happen; if all
    targets are illegal, the ability doesn't resolve. You may choose zero targets.
15. **Circus of the Last Days** — Create a **token that's a copy of one of your
    commanders, except it's not legendary.** Requires commander identity and a copy
    effect:
    - The player chooses one of their commanders (their designated commander card; in
      formats without commanders the ability simply does nothing — there is no
      commander). The token copies the commander's **copiable values**: the current card
      face and any copy effects currently applied to it, including the current
      characteristics if it is on the battlefield. Counters, Auras, damage, taps and
      control changes are not copied.
    - The copy is a **token** (owned and controlled by the creating player), loses the
      **legendary** supertype (and is not a commander), and otherwise has the same name,
      types, subtypes, colors, mana cost, P/T, loyalty and abilities. If the copied
      commander is a planeswalker, the token enters with the printed loyalty number of
      loyalty counters (CR 306.5b). If it is a creature, it has summoning sickness
      normally. The token's own enters-the-battlefield abilities trigger when it enters.
    - Multiple copies can coexist with the original because the token is not legendary.
    - If the chosen commander is a double-faced card, copy its current face; if it is a
      modal double-faced card in the command zone, use the front face.
16. **Undercity Ruins** — Create **three** 4/1 black **Skeleton** creature tokens with
    **menace**. Three separate black Skeleton creature tokens, 4/1, menace (can't be
    blocked except by two or more creatures). Menace must be enforced in combat for both
    the human and the bot; it is not just text.
17. **Steel Watch Foundry** — You get an **emblem** with "Creatures you control get +2/+2
    and have trample." The emblem is put into the command zone, owned and controlled by
    the player (CR 114); it has no types, color, mana cost or name. Its static ability
    functions in the command zone and applies continuously to all creatures that player
    controls (including creatures that enter later); +2/+2 is layer 7c and trample is
    layer 6. Multiple emblems stack. The emblem is not a permanent and can't be
    destroyed/targeted; it persists even after the dungeon leaves the game. Trample must
    be enforced in combat (excess damage assignment).
18. **Ansur's Sanctum** — Reveal the top four cards of your library and put them into
    your hand. Each opponent loses life equal to those cards' total mana value.
    - Reveal the top four (or all remaining if fewer), then put them into hand. This is
      **not** a draw: it doesn't trigger "whenever you draw" and doesn't use draw
      replacement, but it does trigger "whenever you reveal" effects and is public.
    - Total mana value = sum of the mana values of the revealed cards, computed as cards
      in hand: `{X}` counts as 0, lands and cards with no mana cost count as 0, a split
      card's mana value is the sum of its halves, and a modal/transforming double-faced
      card uses the front face (or the current face if it was on the battlefield; here
      they are in the library, so front face).
    - Each opponent loses that much life simultaneously. This is life loss, not damage;
      zero is possible. If the library is empty, reveal nothing and opponents lose 0.
19. **Temple of Bhaal** — **Creatures your opponents control get -5/-5 until end of
    turn.** This is a one-shot continuous effect (layer 7c) whose affected set is fixed
    as it resolves: it applies to each creature your opponents control **at that
    moment**, even if control or color changes later, and it does **not** apply to
    creatures that enter later or that a creature becomes after resolution (CR 611.2c).
    "Your opponents" = opponents of the dungeon owner / ability controller; in
    multiplayer, all opponents. It stacks with other P/T modifications, can reduce
    toughness to 0 or less (SBA destroys, indestructible does not save from 0 toughness),
    and ends at end of turn.

Dungeon-wide edge cases:

- A room ability can be responded to while the dungeon card is in the command zone; the
  dungeon card is not a permanent and is not a legal target.
- If a player ventures again while a room ability is on the stack, the marker moves (or
  the dungeon completes) but the old room ability still resolves (CR 309.6's "isn't the
  source of a room ability that has triggered but not yet left the stack").
- If the dungeon card is removed from the game (completion), its pending room ability may
  still resolve; then the player has a new dungeon.
- If the dungeon owner leaves the game, the dungeon card and marker leave with them.
- The card's `keywords` tags (`Goad`, `Treasure`, `Crash Landing`, `Scry`) must not be
  exposed as keyword abilities; room names must not be used as ability names in the
  engine (only as labels).
- H: a dungeon tracker UI with the 19-room map, movement choices, and per-room prompts;
  B: the bot must choose a dungeon, choose branches, choose modes/targets/colors for room
  abilities, and evaluate room effects (draw, tokens, sacrifices, life loss) with the
  same resolvers.
- Cases: each branch of the graph; every room once; completing and re-entering; multiple
  players each owning a dungeon; two players in the same dungeon; venturing with a room
  ability on the stack; empty libraries (Crash Landing, Auntie's Teahouse, Last Light
  Inn, Ansur's Sanctum); no basic land; no land in hand; no permanents; no commanders;
  multiplayer opponents; goad with zero/one/many targets; distribute with one/two/three
  targets; menace/trample combat; emblem after dungeon completion.

### Shared primitives needed

Existing to reuse: `trigger-stack` core (room triggers are ordinary triggered abilities),
mana payment, token creation path (for Treasure/Knight/Dragon/Skeleton), draw/scry
partial, graveyard.

Missing / [new]:

- A full **Dungeon subsystem**: dungeon card outside the game → command zone, venture
  marker, room graph with branching, room triggered abilities, completion SBA/event,
  one-dungeon-per-player rule, and the ability to choose this dungeon on venture.
- A **rules-event dispatcher** for room abilities with targets, modes, optional "may",
  APNAP, and LKI (already needed elsewhere).
- Typed **token definitions**: Treasure; 2/2 white Knight; 1/1 blue Faerie Dragon with
  flying; 4/1 black Skeleton with menace.
- Real **scry** with top/bottom choice; **mill** not used here; **basic-land tutor to
  hand + reveal + shuffle**; **reveal-four-to-hand + mana-value sum**.
- **Dice roller** (2d4) with test seam.
- **Goad designation** with source controller and duration.
- **Distributed counters** (choose target count and division on the stack).
- **Emblem** objects in the command zone with continuous static abilities.
- **Copy-token** subsystem with commander identity and "not legendary".
- **Cost reduction for spells cast this turn** and **emblem anthem**/trample.
- "Each opponent" life loss and forced sacrifice.
- A dungeon tracker in the table UI and a bot policy for room choices.
- [partial] `parseCardEffects` would fabricate instant effects from the room text and
  `buildTokenCard` cannot produce these tokens.

---

## 1035. Tangle Kelp

- **Name / id:** Tangle Kelp — `497bc42d-ab81-4d84-bdf7-e3a05a7c984d`
  (DRK, uncommon, #37)
- **Cost / type:** `{U}`; Enchantment — Aura; blue; keyword `Enchant`; mana value 1.
- **Oracle text:**
  > Enchant creature
  > When this Aura enters, tap enchanted creature.
  > Enchanted creature doesn't untap during its controller's untap step if it attacked
  > during its controller's last turn.

### What must be implemented

Aura and attachment model:

- Tangle Kelp is an **Aura** enchantment with **Enchant creature** (CR 303.4, 702.5).
  Cast as a spell targeting a creature; on resolution it enters the battlefield **attached
  to that creature**. If the target is illegal on resolution, the Aura is put into its
  owner's graveyard instead of entering. If it enters by any other means, the player
  putting it onto the battlefield chooses a legal creature as it enters (CR 303.4f); if
  none, it stays in its zone (CR 303.4g). An Aura that is enchanting an illegal object or
  whose enchanted object leaves the battlefield is put into its owner's graveyard by SBA
  (CR 303.4c).
- The Aura's controller is separate from the enchanted creature's controller; changing
  control of the creature does not change control of the Aura (CR 303.4e).
- Equipment/Aura state must be real and shared by human and bot, not a UI map.

Enter trigger — tap:

- "When this Aura enters, tap enchanted creature" is a **triggered ability** (not a
  static or replacement), controlled by the Aura's controller. It triggers when the Aura
  enters the battlefield attached (including via a non-cast "put onto the battlefield
  attached" effect). It does not target.
- On resolution, tap the **currently enchanted creature**. If the creature is already
  tapped, nothing changes. If the Aura is no longer on the battlefield or is no longer
  attached to a creature at resolution, there is no enchanted creature and the ability
  does nothing. It does not tap a creature the Aura used to enchant but no longer does.
- Tapping is a normal tap (triggers "becomes tapped" effects, removes it from being a
  legal blocker if it hasn't blocked, etc.). If the creature is untapped and is affected
  by "can't be tapped", the tap does nothing.

Static untap restriction:

- "Enchanted creature doesn't untap during its controller's untap step if it attacked
  during its controller's last turn" is a **static ability** applying during the untap
  step. It is not a trigger and does not use the stack. It must be evaluated for the
  creature this Aura currently enchants at the moment of that player's untap step.
- "Last turn" means the most recent turn of the creature's **current controller** that
  has already ended (the player's previous turn as that player's untap step begins). The
  engine needs per-turn attack history: for each creature object, record the turn
  identifiers in which it was declared as an attacker, and compare with the controller's
  previous turn. If the creature attacked during that controller's last turn, it does not
  untap during that untap step.
- The restriction prevents only the **normal untap** in the untap step. It does not stop
  "untap target creature" effects, does not stop untapping at end of turn, and does not
  tap the creature. It combines with other untap restrictions (each applies).
- If the Aura is attached after the creature attacked last turn, the restriction still
  applies (the condition is about the creature's history, not when the Aura was
  attached). If the Aura is removed before the untap step, no restriction.
- A creature with vigilance still "attacked" (it was declared as an attacker) even though
  it didn't tap; if it is somehow tapped, this restriction still stops its untap.
- If the creature's controller changed since the attack, use the current controller's
  last turn: if the creature did not attack during that player's last turn, it untaps
  normally. Track attacks per creature object and turn.
- If the player has not had a prior turn, there is no "last turn" and the creature untaps
  normally.

Choices and edge cases to test:

- H: casting requires a creature target; the ETB tap must fire; the untap step must skip
  the creature exactly when it attacked in the controller's previous turn. B: same
  resolver; the bot must not untap it.
- Cases: Aura cast on an opponent's creature; target dies in response (Aura goes to
  graveyard, no ETB); Aura put onto the battlefield attached; creature already tapped;
  creature attacked last turn (stays tapped); attacked two turns ago but not last turn
  (untaps); attacked with vigilance; control change since the attack; Aura removed before
  untap step; Aura enchanting an illegal object; multiple untap restrictions; untap
  effect on the creature.

### Shared primitives needed

Existing to reuse: mana payment, card zones.

Missing / [new]:

- A **real Aura/attachment model** (attach, enchant legality, SBA graveyard, control
  separation, per-object "enchanted creature").
- **Per-turn attack history** per creature and per player's turns (shared with boast and
  other "last turn" cards).
- A **per-permanent untap-step predicate** in the untap phase (`untapAll` today is
  unconditional).
- Typed continuous/static effects for the restriction (layer/rules modification) and a
  trigger dispatcher for the enters tap.
- [partial] `equippedMap` is UI-only; `parseCardEffects` would see "tap" text but not as
  an ETB trigger, and would not model any of the restriction.

---

## 1036. One with the Multiverse

- **Name / id:** One with the Multiverse — `1c85ae22-ccd0-4649-a736-1915043daae7`
  (DSC, mythic, #121)
- **Cost / type:** `{6}{U}{U}`; Enchantment; blue; no keywords; mana value 8.
- **Oracle text:**
  > You may look at the top card of your library any time.
  > You may play lands and cast spells from the top of your library.
  > Once during each of your turns, you may cast a spell from your hand or the top of
  > your library without paying its mana cost.

### What must be implemented

This is a static-permission enchantment with three separate static abilities. None of
them is a trigger; none uses the stack; all must be available to both seats.

1. Look at the top card:

- The controller may look at the top card of their library **at any time**, including
  during an opponent's turn, during resolution windows, and while they do not have
  priority. In a digital implementation this means the top card is **always visible to
  that player** (and only that player); it is not revealed to opponents, not a draw, and
  does not change the card's zone. If the top card changes (draw, mill, shuffle, placing
  cards on top), the visible card updates to the new top. If the library is empty, there
  is nothing to look at.

2. Play lands and cast spells from the top of the library:

- A static permission: the controller may **play** the top card if it is a land and may
  **cast** it if it is a spell, as though it were in their hand. This is not a free cast;
  all normal rules apply:
  - **Timing:** follow normal timing. Sorcery-speed spells/lands require the player's
    main phase with an empty stack, on their own turn. Instants and cards with flash can
    be cast when the player could cast them normally (including on other players' turns).
    A land is "played" using the normal land-drop action, so it is limited by the
    one-land-per-turn rule (and any additional land drops), the player's own turn, and
    sorcery timing. Playing the land from the library uses the land drop.
  - **Costs:** pay all costs normally, including alternative costs and optional
    additional costs (e.g., kicker, prototype as normal), and all mandatory additional
    costs. A card cast this way is revealed as it is cast (it came from the library).
  - **Restrictions:** the card is not in hand, so "discard a card" cannot choose it,
    "cards in hand" counts are unaffected, and effects that care about "from your hand"
    do not apply (e.g., a "cast from your hand" bonus is not satisfied; "cast from your
    library" is a different event). If the top card stops being the top card before the
    action (e.g., an effect moves it), the permission follows the new top.
  - The permission is continuous: once this enchantment is on the battlefield, the
    controller can use it repeatedly during the turn (each card that reaches the top),
    subject to normal limits. It does not itself limit how many cards are cast this way.

3. Once-per-turn free cast:

- "Once during each of your turns, you may cast a spell from your hand or the top of your
  library without paying its mana cost." This is a static ability granting a special
  action, not a trigger.
- The free cast may be used **once during each of the controller's turns**, at any time
  the controller could cast that spell (same timing rules as above for the spell; the
  clause restricts it to the controller's own turns, so even an instant can be free-cast
  only on their turn). It can be from **their hand or the top of their library**; the
  choice is made when they use it. If the top card is a land, it cannot be free-cast
  (only a spell); the free action does not let them play a land.
- It is an **alternative cost**: pay `{0}` instead of the mana cost. Rules:
  - You may still choose to pay any **optional additional costs** (e.g., kicker) and
    must pay all **mandatory additional costs**.
  - You **cannot** apply another alternative cost (e.g., overload, bestow, flashback,
    "pay X instead"); the "without paying its mana cost" alternative is the only one.
  - If the spell has `{X}`, X must be **0** (you can't pay for X).
  - If the spell has **prototype**, you may choose normal or prototyped; either way you
    don't pay its mana cost (official ruling).
  - The spell is still cast normally in all other respects (targets, modes, timing,
    legality, color restrictions, etc.). If it is countered, the once-per-turn use is
    consumed.
- The once-per-turn use is tracked **per enchantment object**. If this enchantment leaves
  and returns (or a second copy enters), it is a new object with its own permission; the
  controller may free-cast once for each such object in the same turn (official ruling).
  The engine must track which enchantment's permission was consumed, because one may
  leave before its permission is used.
- The free cast does not consume or bypass the normal "play from top" permission; they
  are independent.

Choices and edge cases to test:

- H: show the top card at all times; offer "play/cast from top"; offer a once-per-turn
  free-cast button from hand or top; enforce timing and costs; prevent a second free cast
  from the same object. B: use the same permissions and choose free casts sensibly.
- Cases: top card is a land (play only; uses the land drop); top card is an instant on an
  opponent's turn (normal cast allowed, free cast not, since not your turn); free cast a
  spell with kicker (optional additional cost); free cast a spell with `{X}` (X=0); free
  cast a modal/prototype spell; cast a card from top with a "from hand" bonus (should not
  apply); two copies of this enchantment (two free casts); it leaves and returns; the top
  card changes mid-turn; empty library; a spell that can't be cast (no legal target)
  cannot be free-cast; a free-cast spell that is countered still consumes the use.

### Shared primitives needed

Existing to reuse: mana payment, card zones, cast pipeline (partially).

Missing / [new]:

- A **library-top visibility permission** per player (and UI) that is not a draw/reveal.
- A general **"play from top of library"** permission integrated with land drops, timing,
  target selection, alternative/additional costs, and the cast pipeline.
- A **once-per-turn, per-object free-cast permission** using an alternative cost of
  `{0}`, with optional/mandatory additional costs, no other alternative costs, X=0, and
  prototype handling.
- Tracking "cast from hand" vs "cast from library" as distinct events.
- [partial] `canPlayCardNow` and `castSpell` only handle hand/land-drop basics; no top
  access, no free cast, no per-object once-per-turn state.

---

## 1037. Arbalest Engineers

- **Name / id:** Arbalest Engineers — `df343bf9-f535-42c7-a2d0-8adfd068b354`
  (BRO, uncommon, #206)
- **Cost / type:** `{1}{R}{G}`; Creature — Human Artificer; 2/2; red and green; no
  printed keywords; mana value 3.
- **Oracle text:**
  > When this creature enters, choose one —
  > • This creature deals 1 damage to any target.
  > • Put a +1/+1 counter on target creature. It gains trample and haste until end of
  > turn.
  > • Create a tapped Powerstone token. (It's an artifact with "{T}: Add {C}. This mana
  > can't be spent to cast a nonartifact spell.")

### What must be implemented

Characteristics:

- Red-green 2/2 Human Artificer, castable for `{1}{R}{G}`. Normal creature rules. No
  keywords.

Enter trigger — modal:

- "When this creature enters, choose one —" is a **modal triggered ability**. The mode is
  chosen **as the ability is put on the stack** (CR 603.3c, 700.2b), and any targets
  required by that mode are chosen then. A mode whose required targets cannot be legally
  chosen cannot be chosen; if no mode can be chosen, the ability is removed from the
  stack. The ability then resolves with the chosen mode. It triggers on any entry
  (cast, reanimation, token copy, etc.), even if not cast. If the creature leaves before
  resolution, the ability still resolves.
- The modal choice is announced; opponents can respond after the ability is on the
  stack. The choice is not re-choosable on resolution.

Mode 1 — 1 damage to any target:

- "Any target" includes a player, a creature, a planeswalker, or a battle (CR 115). The
  damage is dealt by Arbalest Engineers (a red-green creature source), so
  protection/hexproof/ward, damage prevention/replacement, deathtouch/lifelink (it has
  neither), and damage-to-planeswalker/loyalty rules apply. If the target is illegal on
  resolution, the ability does nothing (the other modes/effects are not involved). One
  damage to a player causes that much life loss via damage.
- The target may be Arbalest Engineers itself (it is a creature).

Mode 2 — +1/+1 counter and trample/haste:

- Target creature (any creature, including Arbalest Engineers itself) gets a **+1/+1
  counter** and **gains trample and haste until end of turn**. The counter is permanent;
  the keywords last until end of turn.
- Haste is rules-enforced: the creature can attack and activate `{T}`/`{Q}` abilities
  despite summoning sickness. Trample is rules-enforced: excess combat damage over the
  blocking creature's lethal toughness is dealt to the defending player/planeswalker;
  with multiple blockers, assignment follows trample rules; damage prevention applies.
- If the target is illegal on resolution, nothing happens.

Mode 3 — tapped Powerstone:

- Create a **tapped Powerstone token** (CR 111.10h): a colorless **Powerstone artifact**
  token with "{T}: Add {C}. This mana can't be spent to cast a nonartifact spell." It
  enters **tapped**.
  - The restriction is on **spending**: the `{C}` can be spent on artifact spells, on
    costs of abilities of artifact and nonartifact permanents, on ward costs, and on any
    other non-spell cost; it can't be spent to cast a **nonartifact** spell (official
    ruling). The restriction must be tracked per mana unit (or per source activation) and
    enforced against the spell being cast.
  - `{C}` is colorless mana; it can pay generic and `{C}` costs but not colored costs.
  - The mana ability does not use the stack and resolves immediately; the token taps as
    part of the ability cost.
  - Entering tapped is part of the **creation**, not the token's definition: a token that
    is a **copy** of a Powerstone token does not enter tapped (official ruling). The app
    must distinguish "create a tapped Powerstone" from "create a Powerstone".
- The token is a predefined token; its name/subtype is Powerstone (artifact creature?
  No — artifact only). It has no P/T and is not a creature.

Choices and edge cases to test:

- H: modal chooser at trigger time; mode 1 "any target" including players/planeswalkers/
  battles; mode 2 any creature (including itself) with counter and real trample/haste;
  mode 3 tapped Powerstone with restricted mana. B: same choice and resolution.
- Cases: choose mode 1 with a player target; mode 1 with a planeswalker (loyalty loss);
  mode 2 on itself (haste lets it attack); mode 2 on an already-hasty creature; mode 3
  Powerstone spent on an artifact spell (allowed) vs a nonartifact spell (illegal) vs an
  activated ability (allowed); ward paid with Powerstone mana; copy of Powerstone not
  tapped; entering via reanimation; trigger countered (no mode); all modes have legal
  targets or not; mode chosen on the stack and target removed.

### Shared primitives needed

Existing to reuse: mana payment, token creation path, damage pipeline (partial).

Missing / [new]:

- **Modal triggered abilities** with mode chosen on the stack and per-mode target
  legality (shared with other cards).
- A **typed Powerstone token** and the `{C}` production + "nonartifact spell" mana
  restriction, wired to every payment path in both seats.
- **+1/+1 counters**, and **trample/haste** grants enforced in combat/activation.
- "Any target" targeting that includes players, planeswalkers and battles.
- [partial] `buildTokenCard` cannot create Powerstone; `parseCardEffects` would create a
  wrong token and treats the modal text as unconditional; trample/haste/counters are not
  modeled.

---

## 1038. Druid of Horns

- **Name / id:** Druid of Horns — `19ca91ea-dffd-44a9-a54a-c664d83c357b`
  (M19, uncommon, #176)
- **Cost / type:** `{3}{G}`; Creature — Human Druid; 2/3; green; no printed keywords;
  mana value 4.
- **Oracle text:**
  > Whenever you cast an Aura spell that targets this creature, create a 3/3 green Beast
  > creature token.

### What must be implemented

Characteristics:

- Green 2/3 Human Druid, castable for `{3}{G}`. Normal creature rules. No keywords.

Triggered ability — cast event:

- The trigger event is **"you cast an Aura spell that targets this creature."**
  - "You" is the controller of the triggered ability (the controller of Druid of Horns
    at the time the ability triggers). Only that player casting the Aura spell triggers
    it; an opponent casting an Aura that targets this creature does **not** trigger it.
  - The spell must be an **Aura spell**: an enchantment spell with the Aura subtype. It
    must be **cast** (not copied, not put onto the battlefield, not an ability). A copy
    of a spell is not cast and does not trigger. A non-Aura spell that targets the
    creature does not trigger.
  - The Aura spell must **target this creature** at the time it is cast. If it targets a
    different creature, no trigger. If the target later becomes illegal, the trigger
    still resolves (ruling).
- The trigger goes on the stack **above** the Aura spell and resolves **before** the Aura
  spell resolves (official ruling), even if the Aura is countered. So the Beast exists
  before the Aura enters. If Druid of Horns leaves the battlefield before the trigger
  resolves, the trigger still resolves and creates the token (the ability does not depend
  on the source's continued existence).
- Create exactly one **3/3 green Beast creature token**. It is green, creature, Beast
  subtype, 3/3, a token.
- The trigger fires **once per Aura spell cast**, not once per target (an Aura has one
  target) and not once per Aura that resolves.
- If the caster casts an Aura spell with flash or from a non-hand zone, it still triggers.
- If multiple Druids of Horns are controlled by the same player, each triggers separately
  for the same Aura cast (each "this creature" is a different permanent; the Aura can
  only target one, so only the targeted one's controller's Druid triggers — the other
  Druid is not targeted and does not trigger).
- If the Aura spell is cast by the Druid's controller but targets a *different* creature,
  no trigger. If the Aura targets the Druid and the caster is not its controller, no
  trigger.

Choices and edge cases to test:

- H: casting an Aura on the Druid must create the Beast trigger above the Aura; show it
  even if the Aura is countered. B: same.
- Cases: Aura cast targeting the Druid (trigger); Aura cast targeting another creature
  (no trigger); opponent casts an Aura on the Druid (no trigger); Aura is countered
  (trigger still resolves); Aura copy (no trigger); non-Aura targeted spell (no trigger);
  Aura cast with flash/during an opponent's turn by the controller (trigger, since "you
  cast" and no turn restriction); two Druids; Druid dies before trigger resolves; Aura
  target becomes illegal.

### Shared primitives needed

Existing to reuse: token creation path.

Missing / [new]:

- A **"spell cast" event** carrying caster, card type/subtype (Aura), and targets, so the
  trigger can be evaluated at cast time.
- A **trigger dispatcher with LKI/source-independence**: the trigger must resolve after
  the source leaves and above the spell.
- A typed **3/3 green Beast** token definition.
- [partial] `parseCardEffects` would treat the triggered token creation as an immediate
  on-entry effect (false positive on cast); no cast event exists.

---

## 1039. Traumatic Critique

- **Name / id:** Traumatic Critique — `2a812fa7-4599-4e25-97db-20ffc6bc0b26`
  (SOS, rare, #239)
- **Cost / type:** `{X}{U}{R}`; Instant; blue and red; no keywords; mana value 2 before
  X is announced (X+2 on the stack).
- **Oracle text:**
  > Traumatic Critique deals X damage to any target. Draw two cards, then discard a card.

### What must be implemented

Casting and X:

- Castable at **instant speed** for `{X}{U}{R}`. X is announced as part of casting; the
  player pays `{X}` generic plus `{U}{R}`. X can be 0. The spell's mana value on the
  stack is X+2; as a card in other zones, X=0 so its mana value is 2.
- The spell has a single target; the target is chosen as it is cast.
- If `{X}` can't be paid or X is negative, not castable; X must be an integer ≥ 0.

Resolution:

1. **Deal X damage to any target.** "Any target" includes a player, a creature, a
   planeswalker, or a battle. The damage source is the spell itself (colors blue and
   red). Apply targeting legality, protection/hexproof/ward, damage prevention/
   replacement, deathtouch/lifelink (none), and damage-to-planeswalker/battle rules.
   Dealing 0 damage is not "dealing damage" for triggers that care about damage dealt.
2. **Draw two cards, then discard one card.** Draw both through the normal draw pipeline
   (draw replacement and "whenever you draw" triggers, empty-library loss). Then the
   spell's controller discards one card of their choice from their hand (not a cost;
   discard triggers apply). If their hand is empty after the draws, the discard does
   nothing ("do as much as possible"). The discard happens after the draws, and the
   damage happens before both.
- **Illegal target:** if the target is illegal as the spell tries to resolve, the whole
  spell doesn't resolve and **none** of its effects happen — including the draw and
  discard (official ruling). This is the all-targets-illegal/fizzle rule; the player does
  not draw or discard.
- Death triggers from the damage go on the stack after the spell has finished resolving
  (after the draw and discard), not between the damage and the draw.
- If the damage kills the last opponent, the game ends before the draw (state-based
  actions are checked after resolution; the player doesn't need to draw). The engine's
  SBA timing should handle this correctly.
- Discarding a card with a "when discarded" trigger fires it after the spell resolves.

Choices and edge cases to test:

- H: X prompt; any-target picker; damage application; draw 2 then discard 1 with a
  chooser. B: same.
- Cases: X=0; X large; target a player (life loss); target a planeswalker (loyalty);
  target a battle; target has protection from red/blue (illegal target); target removed
  in response (fizzle: no draw/discard); empty library on the draws (lose); hand empty
  after draws (discard nothing); damage kills a creature with a death trigger (trigger
  after draw/discard); the spell is countered; two targets are not possible (single
  target).
- Note: `getTargetingSpec` would parse "deals X damage" incorrectly (it requires a
  numeric/word quantity and does not support `X`), and would not allow player targets.

### Shared primitives needed

Existing to reuse: mana payment, damage path (partial), draw and discard paths (partial).

Missing / [new]:

- **X announcement and payment** with X propagated into resolution and mana value; a
  visible "X" cost in the cast UI.
- "Any target" including players/planeswalkers/battles (today targeting is
  permanents-only).
- A **fizzle rule**: a spell with no legal targets at resolution does nothing (including
  its non-targeted effects). This must be shared by all spells.
- A real **discard** effect with trigger dispatch, and the "draw then discard" order.
- Damage-as-spell with protection color checks.
- [partial] `parseCardEffects` recognizes the draws (from "Draw two cards") but not the X
  damage or the discard, and is not trigger/zone aware.

---

## 1040. The Cyber-Controller

- **Name / id:** The Cyber-Controller — `3cab0df1-d53f-4208-9ff9-d015aac20141`
  (WHO, rare, #119)
- **Cost / type:** `{X}{U}{U}{B}`; Legendary Artifact Creature — Cyberman; 3/3; blue
  and black; keyword column contains `Mill` (a Scryfall tag for the action, **not** a
  keyword ability); mana value 3 before X is announced (X+3 on the stack).
- **Oracle text:**
  > When The Cyber-Controller enters, each opponent mills X cards. Put all creature
  > cards milled this way onto the battlefield face down under your control. They're 2/2
  > Cyberman artifact creatures.
  > Other artifact creatures you control get +1/+1.

### What must be implemented

Characteristics:

- Legendary Artifact Creature — Cyberman, 3/3, blue-black. Castable for `{X}{U}{U}{B}`;
  X announced on cast. It is an artifact creature (relevant to the anthem and to
  artifact-spell mana), and it is legendary (the legend rule applies to multiple copies
  controlled by the same player). Summoning sickness, combat, damage, death all normal.
- The `Mill` entry in the keyword column is **not** a keyword ability; it is the mill
  action inside the ETB. Do not grant a "Mill" keyword.
- If it enters **without being cast** (reanimation, put onto battlefield, token copy of a
  permanent), X is **0** (there was no X announcement). If a **copy of the spell** is
  created, the copy has the same X as the original and its ETB uses that X.

Enter trigger — mill:

- "When The Cyber-Controller enters, each opponent mills X cards." The trigger goes on
  the stack when it enters; X is fixed at that time (the cast value, or 0 if not cast).
  It is controlled by the player who controlled The Cyber-Controller when it triggered;
  if control changes before resolution, the trigger's controller does not change. It
  resolves even if The Cyber-Controller has left the battlefield.
- Each opponent mills X: that player puts the top X cards of their library into their
  graveyard. Per CR 701.13b, if X is greater than their library, they mill as many as
  possible (they don't lose for milling; milling from an empty library does nothing).
  Each opponent mills independently; the milled cards from all opponents are remembered
  as "milled this way".
- The mill is not damage, not life loss, does not cause a draw, and does not trigger
  "whenever you draw".

Putting creature cards onto the battlefield face down:

- "Put all **creature cards** milled this way onto the battlefield **face down** under
  your control. They're 2/2 Cyberman artifact creatures." This is part of the same
  resolution, after the mills.
- Identify, among the cards actually milled by this instruction (across all opponents),
  each **creature card** (a card whose type in the graveyard is creature; for a
  double-faced card, use the appropriate face — front face for a transforming/modal card
  in the graveyard). Non-creature cards remain in their owners' graveyards. The set is
  "milled this way" — only cards milled by this trigger, not cards already in graveyards.
- Each such creature card is put onto the battlefield **face down under the controller's
  control**. Its **owner** is the opponent who milled it; its controller is the player who
  controls the trigger. Face-down rules (CR 708):
  - It has **no characteristics other than those listed** by this effect: it is a 2/2
    **Cyberman artifact creature** with **no name and no color** (official ruling). It has
    no abilities, no mana cost, no text, and no other types/subtypes. It is an artifact
    creature.
  - It is turned face down **before** it enters, so **its own enters-the-battlefield
    abilities do not trigger** (CR 708.3).
  - The controller may look at it at any time; the owner (the opponent) may not (CR 708.5,
    708.7). Other players can't look at it.
  - If it moves to another zone, its owner reveals it (CR 708.9). It goes to its owner's
    graveyard (not the controller's) if it dies; it is not a token, so it does not cease
    to exist when it leaves.
  - It can be turned face up only by an effect that allows it. Per the official ruling,
    if the card has a **morph** ability, its controller may turn it face up by paying the
    morph cost (and similarly other face-up mechanics). When it turns face up, the effect
    making it a Cyberman ends and it becomes its printed card (CR 708.8); no ETB triggers
    occur for turning face up.
  - If the chosen card is a double-faced permanent, it can be put onto the battlefield
    face down from the graveyard, but a face-up double-faced permanent already on the
    battlefield can't be turned face down by this effect (ruling).
- The face-down permanents enter **after** The Cyber-Controller is already on the
  battlefield (the trigger resolved from its entry), so its anthem applies to them as
  they enter (they are other artifact creatures you control).

Anthem:

- "Other artifact creatures you control get +1/+1." Static continuous ability (layer 7c),
  recomputed continuously:
  - Applies to every **artifact creature** you currently control **other than** The
    Cyber-Controller itself. Includes the face-down Cyberman permanents (they are artifact
    creatures) and any other artifact creatures (tokens, animated artifacts, etc.).
  - Does not apply to nonartifact creatures, to artifacts that are not creatures, or to
    artifact creatures controlled by other players.
  - Applies to artifact creatures that enter later; stops applying if they stop being
    artifact creatures or if you lose control; stops if The Cyber-Controller leaves the
    battlefield or loses the ability.
  - Multiple The Cyber-Controllers each grant their own +1/+1 (legend rule usually
    prevents two under one player, but control changes can produce it).
- The anthem is a static ability, not an ETB; it works before and after the ETB resolves.

Choices and edge cases to test:

- H: cast with X; ETB mills each opponent; flip creature cards face down under your
  control; show them as 2/2 Cyberman artifacts (no name/color); anthem updates. B: same.
- Cases: X=0; X greater than an opponent's library; an opponent with an empty library;
  no creature cards milled; multiple opponents; the trigger countered (no mill); The
  Cyber-Controller leaves in response (trigger still resolves; anthem gone); control
  change before resolution (controller of trigger fixed); entering without being cast
  (X=0); a copy of the spell (same X); face-down card dies (owner's graveyard, revealed);
  face-down card turned face up (morph cost, becomes printed card); a TDFC milled (face
  down allowed); a face-up DFC on the battlefield (not affected); anthem on tokens/other
  artifacts; two anthem sources (legend rule); face-down permanents are artifact
  creatures for other effects; mill vs "draw"; `Mill` keyword not granted.

### Shared primitives needed

Existing to reuse: mana payment, zones, token path (not for these cards — these are real
cards put onto the battlefield).

Missing / [new]:

- **X announcement/payment** (shared with 1039) and X propagation into an ETB.
- **Mill** action that records the milled set per opponent and supports "milled this
  way".
- **Face-down permanent** model: no characteristics except listed, no name/color, hidden
  from everyone but controller, no ETB triggers, reveal on zone change, owner vs
  controller, optional turn-face-up via morph-like costs, and "becomes its printed card".
- **"Creature card"** classification in a graveyard (front-face rules), including
  double-faced handling.
- A **static anthem** (layer 7c) keyed on card type "artifact creature", with continuous
  recomputation.
- A legend-rule/state-based-action check for legendary permanents.
- [partial] `parseCardEffects` ignores the mill and face-down sentences and cannot
  express the anthem; `buildTokenCard` is irrelevant (these are cards, not tokens);
  `counters` is unrelated.

---
