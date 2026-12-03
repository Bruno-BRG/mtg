# Batch 10, slice 2 — rules audit (data rows 911–920)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 911–920 excluding
  the header (batch 10, slice 2). Exactly these ten rows; no neighbouring rows are
  included (data row 910 and data row 921 are outside this slice).
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite` from a Node script kept in the session scratchpad. Name, mana cost,
  mana value, type line, Oracle text, colors, keywords, P/T and printing were read from
  that table by `scryfall_id`.
- **Rules references:** CR sections quoted from the rules snapshot consulted during this
  audit (notably 105, 110, 115, 120, 302, 311, 400, 500, 508, 509, 601, 605, 608, 701,
  702, 707, 712, 901). Re-verify rule numbers against the installed CR before writing
  code; the quoted behaviour is what matters.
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
| 911 | 10 | Unnatural Restoration | 4d4e6a91-59cc-4f7f-af25-16acabdafb1a | ONE, uncommon, #191 |
| 912 | 10 | Wastes | baf8f4f2-9f25-4cd2-8d78-1041e134aeac | EOC, common, #191 |
| 913 | 10 | Samut's Training Grounds | f76efc93-e5e0-4fd0-8086-89d5a9d5fde5 | OUNK, common, #20250607 |
| 914 | 10 | Bring Down | e18146f9-369c-41c8-8a1d-7737edd2c18e | BBD, uncommon, #26 |
| 915 | 10 | Twilight Diviner | 443b6f30-1493-4d48-93d9-a91e22a7ebb3 | ECL, rare, #122 |
| 916 | 10 | Ghirapur Aether Grid | 4ec852e9-bff8-4a07-8bc9-165484494c62 | MOC, uncommon, #281 |
| 917 | 10 | Mephitic Draught | adcae196-dbcc-44d5-b700-c57b0b646483 | LCI, common, #112 |
| 918 | 10 | Guild Pact | 9de3d263-d2b4-4324-b792-ba269a054965 | UNK, rare, #20240246 |
| 919 | 10 | Volcanic Offering | 4c30b821-09ec-4b66-9963-f97e3ef5005c | CM2, rare, #126 |
| 920 | 10 | Defiant Stand | 9cc37fd2-5c34-4522-8113-e6dd2181550b | POR, uncommon, #12 |

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (WUBRG plus `C` in a single `colored` bucket, generic,
    WUBRG/WUBRG hybrid, numeric hybrid, Phyrexian-as-colored, `X`), `getManaCostTotal`,
    `canPayMana`, `spendMana`. `ManaPool` has six buckets `W U B R G C`; `{C}` is kept
    separate and may pay generic, matching the bare essentials of CR 107.4c/d. There is
    no separate "must be colorless" cost category beyond the `C` bucket, and no
    snow/energy cost symbols.
  - `cardHasKeyword` — matches the `keywords` column and standalone Oracle keyword
    lines. It is a text matcher, not an enforcement engine.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus a **single numeric**
    counter value, assumed to be `+1/+1`. Counters are not typed and there is no separate
    continuous modifier.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`.
  - `isInstantSpeed`, `isPermanentCard` (front-face artifact/battle/creature/enchantment/
    land/planeswalker, matching CR 110.4a and 712.6a), `isEquipment`, `isPlaneswalker`,
    `isTreasure`.
  - `getTargetingSpec` — destroy/exile/bounce/damage to **battlefield permanents only**,
    one target, text-matched by card name or Oracle regex. No graveyard/card targets, no
    multi-target, no "any target" routing to players/planeswalkers/battles, no
    protection/hexproof/ward legality.
  - `parsePhaseTriggers` — upkeep/end only; only `proliferate | draw | gain_life |
    lose_life | scry`; no arbitrary triggers, no intervening-if, no delayed triggers, no
    "next upkeep / pay-or-lose".
  - `parseCardEffects` — a text tagger, **not a resolver**: `draw`, `gain_life`,
    `lose_life`, `scry`, `surveil`, `tutor`, `create_token`, `proliferate`,
    `destroy_or_exile_target`, `counter_spell`, `damage`. Zone-, trigger-, target- and
    condition-blind.
- `resources/js/lib/cardRules/`
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`,
    `mana-activation`, `land-search`, `battlefield-entries`, `recursion-power`,
    `equipment`, `rhonas`, `xenagos`, `bloom-tender`.
  - `fixed-mana` is name-gated to Sol Ring / Llanowar Elves / Elvish Mystic / Fyndhorn
    Elves; it parses `{C}` symbols but is not a general land-mana engine.
  - `filtered-mana` / `mana-activation` / `restricted-mana` model one activation as one
    atomic transaction with typed `ManaUnit`s and one hard-coded restriction
    (`'none' | 'legendary-spell-only'`). Correct shape, not a general mana engine.
  - `land-search` is name-gated (Sakura-Tribe Elder, Wood Elves), but its
    `isBasicLandCard(card)` is generic and explicitly true for a basic land with no
    basic land type, including Wastes (front-face types `land` + `basic`).
  - `recursion-power` is name-gated Eternal Witness return-to-hand and Goreclaw generic
    cost reduction/attack pump; useful shapes, not general.
  - `battlefield-entries` is name-gated The Great Henge entry trigger; it demonstrates
    entry-event collection/resolution, not a general ETB engine.
  - `trigger-stack` is a real APNAP/LIFO triggered-ability core
    (`PendingTrigger`, `StackEntry`, `putTriggersOnStack`, `resolveTop`, `resolveAll`).
    It is **not wired into** `Show.tsx` or `botEngine.ts` (only its own tests use it),
    and it explicitly does not model targets, intervening-if rechecks, copies, delayed
    triggers, replacement effects, or the mana-ability exemption.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch` — draw, gain/lose life, scry/surveil, tutor, token creation,
    proliferate, damage. Damage is applied to the first living opponent only. Scry and
    surveil share one reorder modal; it is a scry modal, not a full surveil action.
  - `buildTokenCard` supports only a Treasure and a white 1/1 Spirit Soldier; there is
    no arbitrary token-copy engine.
  - Counters are one numeric `counters` field per `CardInstance`, reused as loyalty for
    planeswalkers. There is no typed counter store, no separate `-1/-1`, no player
    counter store, and no continuous modifier separate from counters.
  - Combat exists (attack/block/assign/damage/dies), but keyword enforcement is ad hoc:
    flying, first strike, reach, menace, lifelink, trample and protection are not
    enforced by a shared combat rules layer.
  - Targeting is one battlefield permanent; no graveyard/card targeting, no multi-target
    selection, no opponent-chosen targets, no legality filter beyond the prompt text.
  - The format layer exposes only commander vs casual (starting life, commander
    tax/damage, mulligan, first draw, hand size). There is no Planechase flag, no planar
    deck and no planar die.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones and a floating-mana pool (`ManaPool`, including `C`). **No stack,
    no priority, no triggered-ability machinery.** Abilities are hard-coded per card;
    cards are keyed by name, so object identity, "another creature", copy identity,
    entry/cast origin and per-spell paid flags are name/keyed approximations.
  - Commander creates three bot opponents plus the human (a four-seat pod); other
    formats create one. This matters for "another player" (Assist), "an opponent's
    choice", and multiplayer-only effects.
  - `sendFromBattlefield` already applies the commander replacement (graveyard/exile ->
    command zone).
- `StackOverlay.tsx` is a display-only LIFO list of parsed spell effects. It is not a
  rules stack and cannot host arbitrary triggered abilities.

Missing across both seats (required by at least one card in this slice):

1. **Entry-origin and cast-origin tracking** (`entered_from` / `cast_from`) with
   last-known information, for Twilight Diviner's "entered or were cast from a
   graveyard".
2. **Batch ("one or more") trigger events**, intervening-if checks at trigger and
   resolution, and a per-ability "triggers only once each turn" counter.
3. **Arbitrary token-copy engine**: copiable values (CR 707.2), copy-of-a-copy, DFC
   faces, `X` = 0, ETB/enter-with abilities, token identity, legend rule.
   `buildTokenCard` is not it.
4. **Typed counters on permanents and players** (loyalty, poison, experience, energy,
   rad, oil, stun, shield, defense, etc.) and a real **proliferate engine** over any
   subset of permanents and players, including "Whenever you proliferate" events.
5. **Full surveil keyword action** (CR 701.25): look at top N, choose any subset to the
   graveyard, reorder the rest on top, hidden information, shared by human and bot.
6. **Graveyard card targeting** ("permanent card in your graveyard") with owner
   redirection to the owner's hand (CR 400.3), zone changes and legality rechecks.
7. **Multi-target spells** with 1..N targets, per-target legality at resolution,
   "all targets illegal -> spell doesn't resolve" (CR 608.2b), and "at least one legal
   -> resolve as much as possible".
8. **Opponent-chosen targets** ("target ... of an opponent's choice"), including
   choosing which opponent(s) during casting, the opponent's target-selection
   UI/policy, and the CR 115.3 / Volcanic Offering duplicate-target allowance.
9. **A destruction pipeline** with indestructible, regeneration shields, replacement
   effects, and a shared "dies"/leaves-battlefield trigger path with LKI.
10. **Damage to "any target"** routing: player, planeswalker (remove loyalty), battle
    (remove defense), creature (marked damage/lethal), with protection/prevention and
    red-source provenance.
11. **Casting/timing restrictions** ("cast only during the declare attackers step and
    only if you've been attacked this step") evaluated before the cast, plus a shared
    "attacked this step" predicate.
12. **Continuous-effect layer with durations** ("until end of turn"): layer 7c `+1/+3`,
    layer 6 haste grant, and rule-modifying blocking restrictions ("can't be blocked
    except by creatures with haste") that compose with other evasion.
13. **A global static-ability source outside the battlefield** (a face-up plane in the
    command zone) whose cost reduction and keyword grants affect the game, with the
    planar controller as "you".
14. **Planechase variant subsystem**: planar deck, planar die and its escalating cost,
    planeswalk, chaos-ensues event, planar controller, command-zone planes, and format
    gating. None of this exists.
15. **Assist** (CR 702.132a): choose another player before mana abilities, that player
    may pay generic mana only, targets are chosen first, and the payable amount tracks
    the total cost after modifications.
16. **Delayed triggered abilities** ("at the beginning of your next upkeep"),
    resolution-time mana payment via mana abilities (CR 605.3a), a persistent
    chosen-color record, and a **game-loss pipeline** ("you lose the game") with
    prevention/replacement.
17. **"Choose two colors"** persistent choice (two different colors; colorless is not a
    color) and "add one mana of each chosen color".
18. **Basic-land/deck-construction rules for Wastes**: any number in a Constructed deck,
    not a land type, colorless identity, and "basic land" vs "basic land type"
    predicates.
19. **Tap-two-permanents-as-one-cost** and non-`{T}` tap-cost legality (summoning-sick
    artifact creatures can be tapped to pay Ghirapur Aether Grid's cost).
20. **A triggered ability that watches both "enters" and "put into a graveyard from the
    battlefield"** (Mephitic Draught), including replacement-to-exile and commander
    replacement interactions.
21. **Full player-counter / planeswalker-loyalty handling**, including proliferate
    adding loyalty and defense counters and the `+1/+1` vs `-1/-1` state-based
    annihilation.
22. **A shared resolution-time choice protocol**: every prompt/choice must be
    expressible for both the human UI and the bot policy, with the same legality data.

---

## 1. Unnatural Restoration

- **Name / id:** Unnatural Restoration — `4d4e6a91-59cc-4f7f-af25-16acabdafb1a` (ONE,
  uncommon, #191)
- **Cost / type:** `{1}{G}` (mana value 2); Sorcery; green; keyword Proliferate
- **Oracle text:**

  > Return target permanent card from your graveyard to your hand. Proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)

### What must be implemented

Characteristics and casting
- Green sorcery, mana value 2, no flash. Cast only during a main phase of the caster's
  turn while the stack is empty (normal sorcery timing).
- "Proliferate" is a keyword action, not a keyword ability. The `keywords` column is
  metadata; it must not be parsed as a triggered/static ability or used to bypass the
  real resolution.

Target: a permanent card in your graveyard
- The spell has exactly one target, chosen at cast. It must be a card in the caster's
  graveyard that is a **permanent card**: an artifact, battle, creature, enchantment,
  land, or planeswalker card (CR 110.4a). Instant and sorcery cards are illegal. A
  card with a permanent type plus another type (artifact creature, enchantment
  creature, land creature) is legal.
- Card types in a graveyard are the front-face characteristics for a double-faced card
  (CR 712.6a). A modal double-faced card whose front face is a permanent is a permanent
  card; one whose front face is an instant/sorcery is not. Split cards are
  instant/sorcery cards and are illegal regardless of a half. A token is not a card and
  can never be in a graveyard.
- "Your graveyard" means the graveyard of the spell's controller. It can contain cards
  owned by other players. When the card moves to "your hand", CR 400.3 redirects it to
  **its owner's** hand, not the caster's. Ownership must be tracked across zones.
- There is no mana-value, color or subtype restriction.
- Targets are rechecked at resolution. Because this is a **single-target** spell, if the
  target left the graveyard (or is otherwise illegal) when the spell tries to resolve,
  all its targets are illegal and the spell **does not resolve at all** (CR 608.2b):
  neither the return nor **the proliferate happens**. It is wrong to resolve the
  proliferate half alone.
- Protection/hexproof/shroud/ward do not protect a card in a graveyard; there is no
  targeting restriction on graveyard cards here.

Return to hand
- Graveyard -> hand zone change; not a cast and not a separate stack object. The card
  becomes a new object in hand.
- It is not a draw, so draw triggers do not fire. It does trigger abilities that watch
  cards moving to hand.
- Replacement effects can change the destination ("if a card would be put into your
  hand, exile it instead"); apply them. The commander replacement (command zone instead
  of graveyard/exile) does not apply because the destination is hand.
- If the card is owned by another player, it goes to that owner's hand (CR 400.3).
- If the return is replaced, the spell still resolved; proliferate still happens.

Proliferate (CR 701.34)
- Performed after the return during the same resolution. It is a keyword action, not a
  target; all choices are made as it resolves, so no player can respond after the
  choices (they can respond to the spell before it resolves).
- Choose any number (including zero) of **permanents and/or players that each have at
  least one counter**. Cards in graveyards/hands/libraries/exile cannot be chosen even
  if they have counters; emblems are not permanents or players.
- For each chosen permanent or player, add one additional counter of **each kind it
  already has**. It never adds a kind it lacks, never removes counters, and cannot be
  made to add only some of the kinds present.
- Counter kinds include `+1/+1`, `-1/-1`, loyalty (planeswalker), defense (battle),
  charge, oil, stun, shield, and player counters: poison, experience, energy, rad.
  Player counters are a separate typed store; battles use defense counters.
- All chosen objects are processed as one proliferate event. "Whenever you proliferate"
  abilities trigger even if zero were chosen, and only once per proliferate instruction
  (official ruling). After state-based actions, `+1/+1` and `-1/-1` counters annihilate
  in pairs; a creature at 0 toughness dies; a planeswalker at 0 loyalty goes to its
  owner's graveyard; a player at 0 or less life or 10+ poison loses.
- The proliferate choice may include opponents' permanents and opponents themselves; it
  is not restricted to "you control".
- In Two-Headed Giant, only one player per team may receive an additional poison counter
  (CR 701.34b); the proliferating player chooses which. Do not assume a poison counter
  per player in team formats.

Choices the seats must expose
- **Human:** pick the graveyard target (only permanent cards); then, if the target is
  still legal at resolution, a proliferate picker listing every permanent and player with
  counters, grouped by kind, allowing any subset, with an explicit "choose none" and a
  preview of resulting counters/SBAs.
- **Bot:** choose the target that best advances its plan (not simply the first card in
  the graveyard); for proliferate, choose its own beneficial counters (its creatures'
  `+1/+1`, its planeswalkers' loyalty, its experience/energy, opponents' poison) and
  never give an opponent a beneficial loyalty/experience counter. It must be able to
  choose zero.
- Both seats must use the same legality list and the same resolution order (return
  first, then proliferate).

Edge cases
- Target legal, no permanents/players with counters: return happens; proliferate chooses
  zero; "Whenever you proliferate" still triggers.
- Target legal, a chosen creature has both `+1/+1` and `-1/-1`: add one of each, then SBA
  removes a pair.
- Target illegal at resolution: the spell is removed from the stack and neither effect
  happens.
- Target is a land card in the graveyard: legal; it returns to hand (not the
  battlefield).
- Target is an artifact creature card: legal.
- Target is a card owned by an opponent but in your graveyard: legal; it returns to that
  opponent's hand.
- Target is a modal double-faced card with a spell front face: not a permanent card.
- Proliferate chooses an opponent's battle: it gains another defense counter (legal but
  usually bad).
- Proliferate chooses a player with 0 poison: adds nothing for poison.
- A chosen permanent has a `+1/+1` counter and a loyalty counter? A permanent cannot
  normally be both a creature and a planeswalker, but if it is, it gets one of each kind
  it has.

Shared primitives
- Permanent-card predicate in a graveyard (`isPermanentCard` is the right shape; apply it
  to the graveyard card's front face).
- Graveyard -> hand zone change with ownership redirection (CR 400.3); `recursion-power`'s
  Eternal Witness helper is a starting shape but is name-gated.
- Typed counter store on permanents and players, proliferate engine, and proliferate
  event hook.
- Single-target resolution rule (CR 608.2b) and a shared resolution-time choice
  protocol.

---

## 2. Wastes

- **Name / id:** Wastes — `baf8f4f2-9f25-4cd2-8d78-1041e134aeac` (EOC, common, #191)
- **Cost / type:** no mana cost, mana value 0; Basic Land; colorless; no P/T; no
  keywords
- **Oracle text:**

  > {T}: Add {C}.

### What must be implemented

Card model
- Supertypes: `basic`. Card type: `land`. Subtypes: **none**. "Wastes" is the card's
  name, not a land type; a land-type choice can never be Wastes (official ruling).
  Represent supertypes, types and subtypes separately; do not treat the name as a
  subtype.
- Color: colorless. Color identity: colorless (empty), so it is legal in every Commander
  deck regardless of the commander's color identity.
- Mana value 0, no mana cost. It is a land card and a permanent card.
- It enters the battlefield untapped (no "enters tapped" text).

Deck construction
- Because it is a basic land, a Constructed deck may include **any number** of cards
  named Wastes (official ruling; the "any number of basic land cards" rule applies to
  all basic lands, not only the five types). The deck builder must exempt Wastes from
  the four-copy rule.
- In Limited, Wastes must actually be in the card pool; it cannot be added like a basic
  land from outside the pool (official ruling). If the app models Limited pools, enforce
  that.
- It is not a Plains/Island/Swamp/Mountain/Forest and has no basic land type, so it
  cannot be searched as a "Forest card", cannot enable domain (counts zero basic land
  types), and does not satisfy "control a Swamp" style checks.

Mana ability `{T}: Add {C}`
- It is an activated **mana ability** (CR 605): does not use the stack, cannot be
  responded to, resolves immediately, and may be activated whenever the player has
  priority or is asked to pay mana (CR 605.3a).
- Cost: tap this land; it must be untapped. It is not a creature, so summoning sickness
  does not apply. If it becomes a creature (animated), its `{T}` ability is subject to
  summoning sickness (CR 302.6) unless it has haste.
- Effect: add one colorless mana (`{C}`) to the controller's mana pool. `{C}` is a mana
  type, not a color (CR 107.4c). It can pay generic costs and costs that specifically
  require `{C}`; it cannot pay a colored pip. Conversely, "add one mana of any color"
  cannot produce `{C}`; "any color" means one of the five colors (CR 105.4).
- The mana pool must keep `{C}` in its own bucket. Unspent mana empties at the end of
  each step and phase (CR 500.4) and when a player leaves the game.
- The ability is not a triggered ability and not a spell; it does not use the stack and
  cannot be targeted/countered.

Land play
- Playing Wastes as a land drop is a special action: once per turn, only on your turn,
  only while the stack is empty and you have priority; not a cast and not respondable.
  It triggers landfall/land-enters abilities.
- If a spell or ability puts it onto the battlefield, it enters untapped.

Choices the seats must expose
- **Human:** a visible "tap for `{C}`" mana action; the deck builder must allow more
  than four Wastes; land search must be able to find it as a basic land; it must not be
  offered as a basic land type.
- **Bot:** `productionOptions`/`getBotLandManaColors` must treat Wastes as producing one
  `{C}`; mana payment must use `{C}` for generic and for `{C}` costs, and must not use
  `{C}` for colored costs; the bot's deck/library generation must allow more than four
  if the format allows it.

Edge cases
- An effect asks the player to name a land type: Wastes is not a legal choice.
- "Search your library for a basic land card": Wastes is legal (it is basic and a land),
  even though it has no land type.
- "Search your library for a Forest card": Wastes is not legal.
- Domain / "for each basic land type": Wastes contributes zero.
- "Add one mana of any color": cannot produce `{C}`.
- `{C}` in a cost must be paid with colorless mana specifically; generic can be paid
  with `{C}`.
- Tapped and then untapped in the same turn: activatable again.
- Animated Wastes with summoning sickness: `{T}` ability unavailable unless haste.
- Multiple Wastes: the rule is "any number", not four.
- Color identity: colorless, so it never restricts Commander deck building.

Shared primitives
- Land model with supertypes/types/subtypes; `land-search.isBasicLandCard` already
  recognises Wastes, but a separate "has a basic land type" predicate is needed.
- Mana-ability engine with `{C}` production (`ManaPoolBar`'s `BASIC_LAND_MAP` already maps
  `wastes` -> `C`; `botEngine.getBotLandManaColors` already parses `{T}: Add {C}`).
- Deck validation: basic-land any-number exemption and color-identity check.
- Mana-pool emptying and `{C}`-vs-generic payment rules.

Existing vs missing
- **Existing:** `ManaPool` `C` bucket; `ManaPoolBar` maps Wastes to `{C}`;
  `land-search.isBasicLandCard` explicitly includes Wastes/basic; `fixed-mana` parses
  `{C}`; the bot's land-mana parser handles `{T}: Add {C}`.
- **Missing/verify:** deck construction "any number" rule; an explicit "no basic land
  type" representation; "basic land" vs "basic land type" in every search/check;
  colorless-vs-generic cost semantics in all payment paths; the Limited card-pool rule.

---

## 3. Samut's Training Grounds

- **Name / id:** Samut's Training Grounds —
  `f76efc93-e5e0-4fd0-8086-89d5a9d5fde5` (OUNK, common, #20250607)
- **Cost / type:** no mana cost, mana value 0; Plane — Amonkhet; colorless; no P/T
- **Oracle text:**

  > Creature spells cost {1} less to cast.
  > Creatures you control have haste.
  > Whenever chaos ensues, until end of turn, creatures you control can't be blocked except by creatures with haste.

### What must be implemented

Variant gate
- This is a **plane card**, not a normal card. Plane is a card type seen only on
  nontraditional Magic cards; only the Planechase casual variant uses plane cards
  (CR 311.1, 901.1). It cannot be cast, cannot be in a normal library/deck, and is not a
  permanent. It remains in the command zone (CR 311.2, 400.4b), both while in the planar
  deck and while face up.
- Supporting this card at all requires a real Planechase mode: a planar deck (at least
  ten plane/phenomenon cards, unique English names, at most two phenomena), a planar die
  (six faces: one Planeswalker symbol, one chaos symbol, four blank), the planar
  controller concept, planeswalk, and the chaos-ensues event (CR 901). Without that
  mode, deck construction must reject the card rather than treating it as an
  enchantment.
- Planar controller: normally the active player; in Two-Headed Giant, the primary
  player of the active team; if the controller would leave the game, the next player in
  turn order becomes planar controller (CR 311.5, 901.6, 901.12b). The plane's
  controller is not necessarily its owner. "You" on a plane card means the planar
  controller (CR 311.5); in Two-Headed Giant it applies to both members of the planar
  controller's team (CR 901.12c).
- Plane abilities function from the command zone while face up (CR 311.4, 901.7): static
  abilities affect the game, triggered abilities can trigger, activated abilities can be
  activated. Turning the plane face down makes it a new object and stops its abilities
  (CR 311.6). It can never leave the command zone (CR 311.2, 400.4b).
- "Amonkhet" is the planar subtype (the words after the dash), not a card type or land
  type.

Static ability 1: `Creature spells cost {1} less to cast.`
- A game-wide static cost-modification ability, active while the plane is face up in the
  command zone, applying to **every player's** creature spells (there is no "you").
- It modifies the total cost to cast, not the mana cost or mana value. It reduces only
  the **generic** component, never colored pips or `{C}`-specific requirements; the
  generic reduction floors at zero.
- Order: additional costs and cost increases are applied before cost reductions. It
  applies to alternative costs (evoke, flashback, morph, etc.). If a spell has `{X}`, X
  is chosen before the total cost is calculated. Multiple reducers combine; sum them and
  apply once, rather than letting each reducer floor independently in a way that loses
  reductions.
- It applies to creature spells (any spell that is a creature card on the stack; artifact
  creatures included), not to noncreature spells, activated abilities, or costs paid
  outside casting.
- The cost layer must be consulted by both seats. `botEngine`'s current `CastOption.cost`
  is `botCard(ref.key).cmc` plus commander tax; there is no cost layer, so it cannot
  represent this reduction.
- No one can respond to a static cost modification.

Static ability 2: `Creatures you control have haste.`
- "You" = the current planar controller. This is a continuous ability-granting effect
  from the command zone applying to the planar controller's creatures dynamically:
  creatures that enter later, creatures that change control, and creatures that become
  creatures later are affected; creatures that leave the controller's control lose it.
  Treat it as a layer-6 ability grant; the practical check is "does this creature have
  haste now".
- Haste means the creature is not affected by summoning sickness: it can attack and use
  `{T}` abilities even if it has not been controlled continuously since its controller's
  most recent turn began (CR 302.6). Haste also matters for the chaos evasion exception.
- Because the planar controller changes with the active player, the set of hasted
  creatures changes each turn. If the plane changes or is turned face down, the grant
  ends.
- Static ability, never goes on the stack.

Chaos ability: `Whenever chaos ensues, until end of turn, creatures you control can't be blocked except by creatures with haste.`
- "Whenever chaos ensues" is the plane's **chaos ability** (CR 311.7). It triggers when
  the chaos symbol is rolled on the planar die, when a resolving spell or ability says
  chaos ensues, or when a resolving spell or ability states that chaos ensues for this
  plane (in which case it can trigger even if the plane is revealed but still in the
  planar deck). The ability is controlled by the current planar controller (CR 311.7),
  and its "you" refers to that controller.
- Planar die: any time the active player has priority and the stack is empty, but only
  during a main phase of their turn, the active player may roll the planar die; it is a
  special action that does not use the stack and costs mana equal to the number of times
  that player has previously rolled it that turn (CR 901.9). Chaos symbol -> chaos
  ensues; Planeswalker symbol -> the planeswalking ability triggers; blank -> nothing.
- The chaos ability uses the stack and can be responded to. Its controller is fixed at
  trigger time; if the planar controller changes before resolution, the ability still
  belongs to the player who controlled it when it triggered, and "you control" in the
  effect is that player's creatures.
- Effect: a continuous modification with duration "until end of turn". It creates a
  **blocking restriction**: the affected creatures can't be blocked except by creatures
  with haste. This is a restriction checked when blockers are declared (CR 509.1b), not
  a layer-7 P/T effect. It applies to the controller's creatures dynamically (creatures
  that enter later are affected; creatures that change control follow their current
  controller).
- The exception is "creatures with haste": a potential blocker must have haste at the
  moment blockers are declared. Note the synergy: the planar controller's own creatures
  have haste from the static ability, so they can block; opponents' creatures normally
  lack haste and cannot block.
- Compose with other evasion restrictions: a blocker must satisfy every applicable
  restriction (e.g., flying and haste, if both apply). A "can't be blocked" effect with
  no exception overrides all "except by" permissions. "Can't" beats "can".
- The effect is created by the resolution of the chaos ability and persists until end of
  turn even if the plane changes or the controller changes after resolution. Multiple
  chaos resolutions in one turn create multiple redundant effects.
- It does not remove creatures from combat, does not affect attacking, and does not
  modify power/toughness.

Choices the seats must expose
- The static abilities are automatic; the chaos ability has no target and no choice at
  resolution.
- **Human:** show the active plane and its controller, the planar-die action and its
  escalating cost, the chaos trigger on the stack, and the resulting evasion state on
  each creature.
- **Bot:** include the `{1}` creature-spell reduction in its cast-cost calculation for
  every player's spells; know which creatures currently have haste (its own if it is
  planar controller) for attacking and `{T}` abilities; decide whether to roll the
  planar die, accounting for the cost and the risk of planeswalking away from a
  favorable plane; apply the evasion correctly in combat. It must not hard-code haste
  for its own creatures without checking who the planar controller is. In a normal
  free-for-all, its creatures have the plane's haste only on its own turn (when it is
  the active player/planar controller), not on other players' turns.

Edge cases
- The plane is not a permanent: it cannot be destroyed, exiled, sacrificed, targeted as a
  permanent, or counted by "permanents you control". It is in the command zone.
- If the plane would leave the command zone, it stays there (CR 311.2, 400.4b).
- A plane turned face down becomes a new object; its abilities stop (CR 311.6).
- Chaos ensues from a spell/effect (not the die) still triggers the chaos ability; a
  chaos ability can trigger while the plane is revealed in the planar deck if the effect
  says chaos ensues for that object (CR 311.7).
- Planeswalking away does not end "until end of turn" effects; only effects that last
  "until a player planeswalks" end (CR 901.11).
- If the planar controller leaves the game, the next player becomes planar controller and
  the haste grant moves; the chaos effect already created still belongs to the player who
  controlled the ability when it triggered.
- In Two-Headed Giant, "you" applies to both teammates and the planar controller is the
  primary player of the active team; the bot must treat the team's creatures.
- Range of influence: plane abilities are exempt and affect all applicable objects and
  players (CR 901.13).
- The cost reduction is game-wide even on turns when the caster is not the planar
  controller.
- If multiple planes are face up (Grand Melee variant, CR 901.14), each contributes; the
  data model should not assume exactly one plane if it claims 100% support.
- Planar deck construction: no more than two phenomena; unique English names; at least
  ten cards (CR 901.3). A single communal planar deck option has different minimums
  (CR 901.15).

Shared primitives
- Planechase subsystem (missing entirely): plane card type, command-zone cards that are
  not permanents, planar deck, planar die and its cost, planeswalk, chaos-ensues event,
  planar controller tracking, 2HG variants, range-of-influence exemption.
- Global static abilities sourced from a non-battlefield card; "you" = planar controller.
- Full cost-modification layer (generic-only reduction, ordering, alternative costs, X,
  multiple reducers) shared by both seats.
- Layer-6 continuous ability grants (haste) with dynamic control changes.
- Duration-bound continuous rule-modifying effects (blocking restrictions) with correct
  composition and expiry.
- A shared combat-step/event model (also needed by Defiant Stand).

---

## 4. Bring Down

- **Name / id:** Bring Down — `e18146f9-369c-41c8-8a1d-7737edd2c18e` (BBD, uncommon,
  #26)
- **Cost / type:** `{3}{W}` (mana value 4); Sorcery; white; keyword Assist
- **Oracle text:**

  > Assist (Another player can pay up to {3} of this spell's cost.)
  > Destroy target creature with power 4 or greater.

### What must be implemented

Casting and characteristics
- White sorcery, mana value 4, no flash; normal sorcery timing (your main phase, stack
  empty).
- Assist is a static ability that modifies the rules of paying for the spell
  (CR 702.132a). The reminder text "up to `{3}`" is not a fixed cap independent of cost:
  per the official ruling, if an effect changes the spell's cost, the amount the
  assisting player may pay will be more or less than the reminder's `{3}`. The assist
  amount is the generic component of the spell's total cost at the moment of payment.

Assist (CR 702.132a; official Bring Down rulings)
- Sequence during casting: targets are chosen first; then, before activating mana
  abilities, the caster may choose another player to assist; the assisting player gets a
  chance to activate mana abilities, then the caster gets a chance to activate mana
  abilities; before paying the total cost, the assisting player may pay any amount of the
  generic mana in the total cost.
- Only the **generic** mana portion can be paid with assist. All colored mana must be
  paid by the spell's controller, even if the assisting player paid mana of that color.
  Cost increases/reductions change the amount the helper may pay (the generic portion
  changes). An effect that lets a player spend mana "as though it were mana of any
  color/type" does not turn colored costs into generic for assist.
- Only one other player may assist ("another player", singular). In a multiplayer pod the
  caster chooses which other player; in a two-player game the only possible helper is the
  opponent, who is never obligated and normally declines (but may pay in casual or
  team play). In Two-Headed Giant a teammate can assist; verify whether the app supports
  2HG.
- The assisting player is not the spell's controller; the caster still controls the
  spell, its targets and its effects. The mana is spent from the assisting player's pool.
  If the helper cannot pay, the caster pays the rest; if the total cannot be paid, the
  spell is not cast.
- The assist choice is made before mana abilities are activated and cannot be changed
  after the spell is cast. The bot must decide whether to accept help (never helping an
  opponent in a normal duel; possibly helping a teammate in 2HG). The human helper must
  get a real prompt with the payable amount and its own mana pool.

Target and effect
- One target: a creature on the battlefield with **power 4 or greater**. Power is the
  creature's current power including counters and continuous effects (layer 7c), not the
  printed power. It is checked at targeting and rechecked at resolution.
- If power drops below 4 before resolution, the target is illegal. Because it is the
  spell's only target, the spell does not resolve (CR 608.2b) and nothing is destroyed.
  If the target leaves the battlefield, the same result.
- The target can be any player's creature (including the caster's), as long as power is
  4 or greater. It is not restricted to "you don't control".
- Protection/hexproof/shroud/ward: the target must be legal for a white spell.
  Protection from white prevents targeting and is rechecked at resolution;
  hexproof/shroud prevent the caster from targeting; ward triggers and must be paid or
  the spell is countered.
- Destroy: use the shared destruction pipeline. Indestructible prevents destruction;
  regeneration shields replace it; "if it would die, exile it instead" replacements
  apply. Moving to the graveyard triggers dies abilities.
- If the creature is a token, it is destroyed and ceases to exist after the graveyard
  move.
- Power `*`/`1+*` uses the defined value; negative power is not 4 or greater.

Choices the seats must expose
- **Human:** during casting, choose the target first; then the assistant prompt
  ("another player may pay up to N generic"); then the caster's and helper's mana
  payment. The power filter must be visible.
- **Bot:** choose the best legal target (highest threat with power >= 4); decide whether
  to ask a teammate/opponent for assist. In a normal duel the opponent will not pay, so
  the bot must not rely on it; in a team format it must compute whether the teammate can
  cover generic mana and whether it is worth it. Never let an opponent "assist" it into
  an incorrect payment.

Edge cases
- A 4-power creature with protection from white: illegal target.
- A creature with power 4 due only to `+1/+1` counters: legal; if the counters are
  removed in response, it becomes illegal and the spell fizzles.
- Power `*`: use the current defined power.
- No legal target: the spell cannot be cast.
- Target is destroyed but has indestructible: it stays; the spell resolved but no
  destruction.
- Regeneration shield: destruction is replaced by tap/remove from combat/regenerate.
- Assisting player pays 3 generic, caster pays `{W}`: legal. Assisting player pays
  `{W}`: not allowed. Assisting player pays more than the generic portion: not allowed.
- Cost changes (Thalia, a `{1}` reduction, commander tax): recompute the generic
  portion; the helper's cap moves.
- Target is the caster's own creature: legal.
- Two-Headed Giant: a teammate is "another player"; verify 2HG support.

Shared primitives
- Cost layer with additional/alternative/increased/reduced costs and a "who pays" split;
  assist is a cost-sharing static ability, not a mana ability.
- Multi-seat mana pools and a helper decision protocol.
- Single-target resolution and legality recheck; power filter with current power.
- Destruction pipeline (indestructible/regeneration/replacement) shared with combat.

---

## 5. Twilight Diviner

- **Name / id:** Twilight Diviner — `443b6f30-1493-4d48-93d9-a91e22a7ebb3` (ECL, rare,
  #122)
- **Cost / type:** `{2}{B}` (mana value 3); Creature — Elf Cleric; black; 3/3; keyword
  Surveil
- **Oracle text:**

  > When this creature enters, surveil 2. (Look at the top two cards of your library, then put any number of them into your graveyard and the rest on top of your library in any order.)
  > Whenever one or more other creatures you control enter, if they entered or were cast from a graveyard, create a token that's a copy of one of them. This ability triggers only once each turn.

### What must be implemented

Characteristics
- Black creature, mana value 3, 3/3, Elf Cleric. Cast as a creature spell at sorcery
  timing (no flash); summoning sickness applies.
- It is a nontoken creature; the copy engine must copy its copiable values exactly
  (printed values plus any copy effects on it, not counters, damage, Auras/Equipment, or
  other continuous effects).

ETB surveil 2
- Triggered ability; goes on the stack when it enters the battlefield (cast, reanimation,
  blink, or a token copy entering as it). It triggers once per entry. It triggers even if
  the Diviner was cast from a graveyard.
- If the Diviner leaves before the trigger resolves, the surveil still happens (the
  ability does not need its source).
- Surveil 2 (CR 701.25): look at the top two cards of your library; put any number of
  them into your graveyard; put the rest back on top in any order. If the library has
  fewer than two, look at all available and surveil as much as possible. Surveilling 0
  does not create a surveil event and does not trigger "whenever you surveil"
  (CR 701.25c); surveilling 2 always does.
- The choice is hidden information: only the surveilling player sees the cards. The
  human UI must reveal only to that player; the bot must make a real decision (keep
  useful cards on top, bin unneeded ones, consider graveyard synergies — this set is
  graveyard-themed). The order of the kept cards matters.
- Cards put into the graveyard are "put into your graveyard" (not discarded, not
  milled); this can trigger graveyard-matters abilities. The remaining cards stay on
  top; the top order is chosen.
- Surveil is not scry: the current shared scry/surveil reorder modal must be split or made
  mode-aware, because scry can put cards on the bottom and surveil puts the rejected
  cards into the graveyard and the rest on top.
- "Whenever you surveil" abilities trigger after the surveil process completes, once per
  surveil instruction.

Second ability: `Whenever one or more other creatures you control enter, if they entered or were cast from a graveyard, create a token that's a copy of one of them. This ability triggers only once each turn.`
- A triggered ability with:
  - a **batch** trigger event: "one or more other creatures you control enter" (one
    trigger per entering event, not one per creature);
  - an **intervening-if** clause: "if they entered or were cast from a graveyard";
  - a **"triggers only once each turn"** frequency restriction;
  - a **token-copy** effect choosing "one of them".
- "Other creatures you control": the entering creatures must be creatures and controlled
  by the Diviner's controller at the time they enter; the Diviner itself is excluded.
  Tokens count. The event can include multiple creatures entering simultaneously; the
  ability triggers once for the batch.
- **Entry-origin tracking:** "entered ... from a graveyard" means the permanent's zone
  change had the graveyard as its origin (reanimation, "put onto the battlefield from a
  graveyard"). "were cast from a graveyard" covers a creature spell cast from a graveyard
  (flashback-like/graveyard-casting effects), which enters from the stack, not the
  graveyard. The engine must record, on each entering object, its entry origin and its
  cast origin (if cast) before the entry event is processed, and preserve that through
  the trigger's lifetime. A creature cast from hand/exile/library does not qualify; a
  creature put onto the battlefield from exile/hand/library does not qualify.
- **Intervening-if:** checked when the event occurs and again at resolution. The
  historical origin does not change, so the resolution check is normally still true;
  however, the event's creatures may have left the battlefield. Standard copy effects can
  copy a permanent that has left the battlefield using its last-known copiable values;
  implement LKI for the copy choice so a creature that dies in response can still be
  copied. (The official Twilight Diviner rulings describe copying what was printed; they
  do not require the creature to still be present.)
- **"one of them":** the controller chooses one of the creatures that entered in the
  qualifying batch. If only one qualifies, no choice. The chosen creature's copiable
  values are copied (CR 707.2):
  - Copy exactly what was printed (base characteristics) plus any other copy effect that
    made it a copy; if it is copying something else, the token enters as whatever that
    creature copied (official ruling).
  - Do not copy tapped/untapped, counters, damage, attached Auras/Equipment, or non-copy
    continuous effects (official ruling).
  - If the copied creature has `{X}` in its mana cost, X is 0 in the token (official
    ruling).
  - Enters abilities of the copied creature trigger when the token enters; "as enters"
    and "enters with" abilities work (official ruling).
  - The token is a token; it ceases to exist when it leaves the battlefield. It is
    created under the ability controller's control.
  - Legend rule: if the copy is legendary and the controller controls another legendary
    with the same name, the legend rule SBA applies.
  - The token's own entry can trigger this same ability's event, but the token did not
    enter from a graveyard and was not cast from a graveyard, so the intervening-if is
    false and it does not consume the once-per-turn trigger.
- **"This ability triggers only once each turn":** a per-ability-instance frequency
  restriction. The first time the event occurs in a turn with a true intervening-if, the
  ability triggers; further qualifying events that turn do not trigger. If the event
  occurs but the intervening-if is false, the ability did not trigger, so it does not
  consume the allowance. If the trigger is countered or removed from the stack, it still
  counts as having triggered. A new object with the same ability (the Diviner leaves and
  returns) is a new ability instance and gets its own once-per-turn allowance; key the
  counter to the ability instance/permanent identity, not the card name. The allowance
  resets at the start of each turn.
- **Control/controller:** the ability's controller is the player who controlled the
  Diviner when it triggered. If the Diviner changes control before resolution, the
  ability's controller does not change; the token is created by the trigger-time
  controller. "you control" in the event is evaluated at entry time.
- **Simultaneous entries:** if the Diviner and other creatures enter simultaneously
  (e.g., a mass reanimation includes the Diviner and others from graveyards), the Diviner
  is on the battlefield after the event and can see the other entering creatures; the
  batch includes them. The Diviner's own entry and the others are one event, subject to
  the once-per-turn limit and the origin condition.
- Surveil 2 and the copy ability are independent. Surveil can put creature cards in the
  graveyard, which can enable later graveyard entries, but does not itself trigger the
  copy ability.

Choices the seats must expose
- **Human:** the surveil 2 hidden-info modal with real reorder/graveyard choices; the
  "one of them" copy selection when multiple qualifying creatures entered; a visible
  once-per-turn indicator; a clear indication of which permanents' entry origins
  qualified.
- **Bot:** a real surveil policy (keep the best two, bin cards it can reanimate/use from
  the graveyard, considering the deck's graveyard theme); choose the best copy target
  among the batch (strong ETB/static abilities, not just the first), respecting
  legend-rule risk; track the once-per-turn usage; correctly identify entry/cast
  origins; never create a copy when the origin condition is false (including its own
  created token).

Edge cases
- The Diviner enters from the graveyard: its ETB surveil triggers; the second ability
  excludes itself ("other").
- A noncreature permanent enters from a graveyard: does not trigger (the event is
  creatures).
- A creature is cast from a graveyard but enters from the stack: qualifies via "were
  cast from a graveyard".
- A creature is put onto the battlefield from a graveyard by a replacement effect:
  qualifies via "entered from a graveyard".
- A creature is put onto the battlefield from exile by a reanimation-from-exile effect:
  does not qualify.
- Multiple creatures enter simultaneously, some from a graveyard and some from hand:
  the behavior for a mixed batch must be defined. The plain reading is that "they" refers
  to the event's creatures; the engine must adopt and document the official
  interpretation (at least one qualifying vs all qualifying) and be consistent for both
  seats. The safer implementation is to trigger if at least one entering creature
  satisfies the origin condition, and let the copy choice pick only among the qualifying
  creatures; if the official ruling requires all, follow it. Do not ship an unverified
  mixed-batch rule.
- The qualifying creature dies in response: the copy still happens using LKI and
  copiable values.
- The qualifying creature is a copy of another creature: the token copies what the copy
  copied.
- The copied creature has an "enters with" counter ability: the token enters with the
  counter.
- The copied creature is legendary and the original is still on the battlefield: legend
  rule; the controller chooses which to keep.
- A token copy enters: it does not qualify, so no chain.
- Two qualifying batches in one turn: only the first triggers (subject to once-per-turn).
- An event occurs with a false origin condition: no trigger, allowance not consumed; a
  later true event can still trigger.
- The Diviner leaves and returns in the same turn: new object, new ability instance; it
  can trigger again in the same turn (confirm the ability-instance interpretation; do
  not key the flag by card name).
- Library has 0 or 1 cards: surveil as much as possible; surveilling 0 if empty does not
  create an event.
- The surveil and copy choices are made by the controller, not an opponent.

Shared primitives
- Full surveil action (CR 701.25) with hidden information, both seats, and a "whenever
  you surveil" event hook.
- Batch ("one or more") trigger collection with intervening-if checks at trigger and
  resolution.
- Entry-origin/cast-origin tracking and LKI.
- Per-ability "triggers only once each turn" counter.
- Arbitrary token-copy engine (CR 707.2) with copiable values, copy-of-copy, DFC faces,
  X = 0, ETB/enter-with abilities, token identity, legend rule.
- A shared trigger-stack integration (the existing `trigger-stack` module is a start but
  is not wired in and lacks intervening-if).

---

## 6. Ghirapur Aether Grid

- **Name / id:** Ghirapur Aether Grid —
  `4ec852e9-bff8-4a07-8bc9-165484494c62` (MOC, uncommon, #281)
- **Cost / type:** `{2}{R}` (mana value 3); Enchantment; red; no keywords
- **Oracle text:**

  > Tap two untapped artifacts you control: This enchantment deals 1 damage to any target.

### What must be implemented

Characteristics
- Red enchantment, mana value 3; not a creature and not an artifact. Cast at sorcery
  timing (no flash), remains on the battlefield.
- It has an activated ability. The ability is not a mana ability (it targets and deals
  damage), so it uses the stack and can be responded to.
- The ability can be activated any time its controller has priority, at instant speed,
  including during combat and in response to other spells/abilities. It is not restricted
  to a main phase.
- If the enchantment leaves the battlefield after activation but before resolution, the
  ability still resolves and deals damage; the source's last-known information (including
  its red color) is used for the damage event, so protection from red still prevents it
  and effects that care about the source see the LKI.

Activation cost: `Tap two untapped artifacts you control`
- The cost is two separate artifacts, both untapped, both controlled by the ability's
  controller. They must be distinct permanents (two artifacts = two objects). They can be
  any artifacts: artifact creatures, Equipment, Treasures, Vehicles, etc. The Grid itself
  is not an artifact and cannot be one of the two.
- Tapping is paid as part of activation, before the ability is put on the stack; it
  cannot be undone if the ability is countered or the target becomes illegal. If one of
  the artifacts is already tapped, or no longer controlled by the activator, or no
  longer an artifact, the cost cannot be paid and the ability cannot be activated.
- **Summoning sickness does not prevent tapping an artifact creature to pay this cost:**
  summoning sickness only restricts attacking and `{T}` abilities of that creature, not
  tapping it as a cost of another ability. Official Ghirapur Aether Grid ruling: "You may
  tap any two untapped artifacts you control, including artifact creatures that haven't
  been under your control continuously since the beginning of your most recent turn."
  The engine must distinguish "tap as a cost of this ability" from "activate a `{T}`
  ability of the creature".
- A permanent with "can't be tapped" or a replacement effect that prevents tapping
  cannot pay. A permanent that is already tapped cannot be tapped again (CR 701.26a:
  only untapped permanents can be tapped). "Doesn't untap" does not prevent this cost
  (it only skips the untap step).
- The two artifacts are tapped simultaneously as one cost.
- The controller of the ability is the controller of the enchantment. If control of the
  Grid changes, the new controller activates it with their own artifacts.

Effect: `This enchantment deals 1 damage to any target`
- "Any target" (CR 115.4): a creature, player, planeswalker, or battle. It cannot target
  an artifact/enchantment/land that is not also a creature (unless it is a
  battle/planeswalker/creature). It can target the activator, any player, any creature,
  any planeswalker, any battle.
  - Creature: 1 damage marked; lethal damage SBA; prevention/replacement applies.
  - Player: 1 damage causes 1 life loss.
  - Planeswalker: remove 1 loyalty counter; at 0 loyalty it is put into its owner's
    graveyard as an SBA.
  - Battle: remove 1 defense counter; at 0 defense the battle is defeated/exiled/
    transformed per its rules.
- The source is the enchantment, which is red. Protection from red prevents damage from a
  red source; a target with protection from red is also an illegal target (protection
  prevents targeting) at targeting, and if it gains protection after targeting, the
  damage is prevented.
- If the target is illegal at resolution (left the battlefield, gained
  protection/hexproof/shroud, etc.), the ability does not resolve (single target;
  CR 608.2b). The artifacts remain tapped.
- The ability is always 1 damage; no variable.
- Damage can trigger "whenever a creature is dealt damage" / "whenever you deal damage"
  / "whenever an opponent loses life" (for a player) etc.
- The ability can be activated repeatedly as long as the controller can pay; there is no
  once-per-turn limit.
- Tapping does not sacrifice Treasures; a tapped Treasure can still be sacrificed later.

Choices the seats must expose
- **Human:** choose two untapped artifacts (multi-select with legality), then choose any
  target (creature/player/planeswalker/battle), with a clear prompt and the ability to
  cancel before paying (once paid, it is on the stack). Do not gray out artifact
  creatures that are summoning sick.
- **Bot:** choose the best target (lethal on a key creature, finish a planeswalker, or 1
  to the opponent's face) and choose which two artifacts to tap (prefer artifacts with
  no other use, avoid tapping mana artifacts it still needs, consider keeping artifact
  creatures as blockers). It must not assume targets must be creatures or opponents, and
  must not use a `{T}`-ability-style summoning-sickness check for the tap cost.

Edge cases
- Fewer than two untapped artifacts you control: cannot activate.
- Same artifact selected twice: illegal (two different objects).
- One artifact is a summoning-sick artifact creature: legal to tap.
- One artifact is already tapped: cannot pay.
- Target is a noncreature land: illegal.
- Target is a battle or planeswalker: legal; apply loyalty/defense counters.
- Target gains hexproof/shroud/protection from red in response: illegal at resolution;
  ability fizzles; artifacts stay tapped.
- The Grid is destroyed in response: ability still resolves (source LKI); its red color
  still matters for protection.
- The Grid's controller changes before resolution: the ability's controller is the
  activator; the damage is still dealt.
- Target is a creature with indestructible: 1 damage marked, survives.
- Damage prevention effects apply; a fully prevented damage event may not count as
  "dealt damage" for triggers.
- Target is a planeswalker/battle at 0 counters: already put into the graveyard by SBA;
  not a legal target.

Shared primitives
- Activated-ability engine with a multi-permanent tap cost and correct summoning-sickness
  exemption.
- "Any target" damage routing (player/planeswalker/battle/creature) with loyalty/defense/
  creature damage and prevention.
- Stack integration for non-mana activated abilities (the existing `StackOverlay` is
  display-only).
- Source LKI for damage source/color.
- Shared target legality (protection/hexproof/shroud/ward) at targeting and resolution.

---

## 7. Mephitic Draught

- **Name / id:** Mephitic Draught — `adcae196-dbcc-44d5-b700-c57b0b646483` (LCI,
  common, #112)
- **Cost / type:** `{1}{B}` (mana value 2); Artifact; black; no keywords
- **Oracle text:**

  > When this artifact enters or is put into a graveyard from the battlefield, you draw a card and you lose 1 life.

### What must be implemented

Characteristics
- Black artifact, mana value 2; not a creature. Cast at sorcery timing (no flash). It is
  a permanent; it can be destroyed/sacrificed/exiled.
- It has one triggered ability with two trigger conditions joined by "or": (a) it enters
  the battlefield; (b) it is put into a graveyard from the battlefield. Both use the same
  effect; implement one ability with two event subscriptions, but do not double-trigger
  for a single event.

ETB trigger
- Triggers when it enters the battlefield from anywhere (cast, reanimation, blink, etc.).
  It goes on the stack and can be responded to. If the artifact leaves before the trigger
  resolves, the effect still happens (the source is not needed for "you draw/lose life").
- The trigger's controller is the player who controlled the artifact when it entered.
  The effect "you" is that player.

"Put into a graveyard from the battlefield" trigger
- Triggers when the artifact moves from the battlefield to a graveyard. This is the
  artifact analogue of "dies"; use the same leaves-battlefield/LKI path. It triggers on
  destroy, lethal damage (only if it became a creature), sacrifice (as a cost or effect),
  state-based actions (e.g., it became a 0-toughness creature), and any other
  battlefield -> graveyard move.
- It does **not** trigger if the artifact is exiled from the battlefield, returned to
  hand/library, put into the command zone, or otherwise leaves the battlefield to a
  non-graveyard zone. It does not trigger if a replacement effect sends it to exile
  instead of the graveyard (the move never reaches the graveyard).
- Commander replacement: if the artifact is a commander (some artifacts can be), the
  owner may put it into the command zone instead of the graveyard; it never goes to the
  graveyard, so the trigger does not fire.
- If the artifact is destroyed/sacrificed while it is also a creature (animated), "put
  into a graveyard from the battlefield" is still the trigger; "dies" is equivalent for
  creatures.
- The trigger's controller is the player who controlled the artifact when it left the
  battlefield. If control changed, use the controller at the time of the move. The effect
  "you" is that player.
- If multiple Mephitic Draughts are put into graveyards simultaneously, each triggers
  separately.

Effect: `you draw a card and you lose 1 life`
- Both instructions are performed as the ability resolves, in order (draw first, then
  lose 1 life).
- "You draw a card": a real draw (not a "put into hand"), so draw triggers fire; if the
  library is empty, the draw attempt causes the player to lose the game (CR 104.3c),
  checked by SBA. The life loss still follows as part of resolution.
- "You lose 1 life": loss of life, not damage; it is not prevented by damage prevention
  and does not trigger "whenever a creature is dealt damage". It triggers "whenever you
  lose life" and can cause a player at 1 life to lose (SBA).
- If an effect says "you can't lose life" / "you can't lose the game", apply it; the draw
  still happens.
- If the ability's source has left the battlefield (dies trigger), the effect still
  resolves.
- If the player has left the game before resolution, the ability is removed with them.

Both triggers and the same object
- A single event should not trigger both: entering triggers only the ETB event; leaving
  triggers only the graveyard event. They are distinct events.
- If it enters and is immediately sacrificed, both triggers fire (ETB and leaves), each
  draws/loses life.
- If a token copy of Mephitic Draught is created, the token is an artifact with this
  ability; its ETB and graveyard triggers function. A token that leaves the battlefield
  goes to the graveyard and then ceases to exist; "put into a graveyard from the
  battlefield" is true, so the trigger fires even though the token ceases to exist. The
  copy engine must support this.

Choices the seats must expose
- There is no choice for the human: both triggers are mandatory; draw then lose 1. The UI
  must show the trigger on the stack, the draw, and the life change.
- **Bot:** no choice; it must not "may" the trigger. It must account for the life loss
  (lethal at 1) and the draw (decking risk), and must include the trigger on both ETB and
  death, including when the artifact is sacrificed as a cost.

Edge cases
- Artifact is exiled from the battlefield: no graveyard trigger.
- Artifact is returned to hand: no graveyard trigger.
- Artifact would go to the graveyard but a replacement exiles it: no trigger.
- Artifact is a commander and its owner uses the command-zone replacement: no trigger.
- Artifact is sacrificed to pay a cost: trigger fires.
- Multiple artifacts destroyed by one sweeper: each triggers.
- Player has 1 life and the trigger resolves: draw, then lose 1 -> 0 -> loses by SBA
  (unless a "can't lose" effect).
- Library empty: the draw attempt makes the player lose; the life loss also happens;
  order and SBA timing must be correct.
- Artifact enters from the graveyard: ETB trigger fires; later, if it goes to the
  graveyard again, the leaves trigger fires again. Its ETB does not care about origin.
- Token copy: its graveyard trigger fires when it leaves the battlefield for the
  graveyard (then it ceases to exist).

Shared primitives
- Dual-condition triggered ability (enters OR battlefield->graveyard) sharing one effect;
  do not double-subscribe a single event.
- Shared "dies"/leaves-battlefield event with LKI and the commander replacement.
- Draw action with empty-library loss, draw triggers, and life loss with loss
  triggers/loss prevention.
- Token-copy support for artifact tokens (if the copy engine is used).

---

## 8. Guild Pact

- **Name / id:** Guild Pact — `9de3d263-d2b4-4324-b792-ba269a054965` (UNK, rare,
  #20240246)
- **Cost / type:** `{0}` (mana value 0); Instant; colorless; no keywords
- **Oracle text:**

  > Choose two colors. Add a mana of each of the chosen colors.
  > At the beginning of your next upkeep, pay one mana of each of the chosen colors. If you don't, you lose the game.

### What must be implemented

Casting
- Colorless instant, mana value 0, cost `{0}`. It can be cast at instant timing (any time
  the caster has priority). `{0}` still requires a legal cast; it is not exempt from
  timing.
- It goes on the stack, can be countered, and resolves normally. If countered, no colors
  are chosen, no mana is added, and no delayed trigger is created.
- The card is from Unknown Event (UNK), a nontraditional/playtest card. If the app
  enforces format legality, gate it to the appropriate casual/unknown-event setting; but
  the rules must still be implemented.

Resolution: choose two colors
- The controller chooses two colors as the spell resolves. Each must be one of the five
  colors (WUBRG); colorless is not a color (CR 105.4). The two colors must be
  **different**. This is the established interpretation for "choose two colors": the
  official rulings for the analogous Seal of the Guildpact and Tablet of the Guilds are
  "You must choose two different colors" (Tablet adds "Colorless is not a color").
  Guild Pact's own rulings are empty; the engine must confirm with the card's official
  ruling if one is ever published, but the default must be two different colors, not two
  of the same.
- The choice is made once, at resolution, and is remembered by the delayed trigger. It
  is not a target and cannot be responded to at the moment of choice (players can respond
  to the spell before resolution; once resolution begins and the choice is made, it is
  too late).
- The choice is per-resolution. If the spell is copied, each copy resolves separately and
  chooses its own two colors (a copy is not cast; its controller makes the choice when
  the copy resolves). If the spell is cast again, a new choice.

Effect: `Add a mana of each of the chosen colors`
- Add one mana of each chosen color to the spell controller's mana pool. With two
  different colors that is one of each (e.g., `{W}` and `{B}`); it is two mana, not one.
- The mana is added as the spell resolves; it can be used later in the same step/phase
  while the player has priority. Unspent mana empties at the end of the step/phase
  (CR 500.4).
- The mana is not restricted; the chosen colors are not "spend only" restrictions.
- Replacement effects that modify mana added apply. "Whenever you add mana" effects, if
  any, see the addition.
- The mana is added even if the future payment is impossible.

Delayed trigger: `At the beginning of your next upkeep, pay one mana of each of the chosen colors. If you don't, you lose the game.`
- On resolution, create a delayed triggered ability controlled by the spell's controller
  that triggers at the beginning of that player's next upkeep.
- "Your next upkeep": the next upkeep step that begins for that player after the delayed
  ability is created. If the spell is cast during the player's own upkeep, the current
  upkeep's beginning has passed, so the next one is the following turn's upkeep. Extra
  turns count. If the player's next upkeep is skipped, the delayed ability triggers at
  the next upkeep that actually begins; distinguish skipped steps from steps that occur.
- If the player leaves the game before the trigger, the delayed ability is removed with
  them. If the game ends, it does not matter.
- The ability uses the stack and can be responded to. On resolution:
  - The player must pay one mana of each of the two chosen colors. The payment is made
    during resolution; the player may activate mana abilities as part of paying
    (CR 605.3a: a player may activate a mana ability whenever a rule or effect asks for
    a mana payment, even mid-resolution). The engine must offer a real payment prompt and
    allow mana abilities, not require pre-floated mana only.
  - The cost is two mana, one of each color. A hybrid unit usable as the chosen color can
    pay (CR 107.4e). Colorless/generic cannot substitute for a colored requirement.
    Restricted mana (e.g., "spend only to cast creature spells") must be checked and
    rejected if it cannot pay this cost. The two payments are simultaneous as one cost.
  - If the player pays both, nothing else happens.
  - If the player does not pay (cannot or chooses not to), the player **loses the game**.
    This is a game loss, not damage or life loss (CR 104.3). Route it through the
    game-loss pipeline so "you can't lose the game" (Platinum Angel, Angel's Grace) and
    "if you would lose the game, instead..." replacements apply. It does not reduce life
    or deal damage.
  - The player is not forced to pay against their will; if they choose not to, they lose.
- The chosen colors are locked in; the delayed trigger stores them as data (two different
  colors) and does not re-choose.
- If the delayed ability is countered, it does not resolve; the player does not lose and
  does not pay.
- If the player has "you don't lose the game" at the moment of the check, the loss is
  prevented; the player continues. The payment is still not made (they chose not to or
  could not); the "if you don't" clause triggers the loss, which is then prevented. This
  is a subtle but important interaction.
- If the player is already going to lose (e.g., 0 life), the loss from the card is
  redundant; the game ends.

Choices the seats must expose
- **Human:** choose two different colors (WUBRG picker; exclude colorless; prevent the
  same color twice); see the added mana in the pool; later, at the upkeep, a payment
  prompt with the two required colors, the player's mana pool, and available mana
  abilities, plus a clear "pay / don't pay (lose)" decision.
- **Bot:** choose the two colors that best fit its hand/plan (e.g., its two main colors,
  or colors it can pay next upkeep); record the liability; at the upkeep, compute whether
  it can pay (including mana abilities, tapped sources and restricted mana) and pay if
  possible; if it cannot pay, it loses (never silently skip the trigger or "forget" the
  liability). It must consider that using lands for the payment may affect its next
  turn, but losing is worse.
- Both seats must use the same two-different-colors legality and the same delayed-trigger/
  payment engine.

Edge cases
- Same color chosen twice: not allowed (two different colors). If the card's official
  ruling ever says otherwise, change both seats together.
- Colorless chosen: not allowed.
- Spell countered: no choice, no mana, no delayed trigger.
- Spell copied: each copy chooses its own two colors and creates its own delayed trigger;
  a copy is not cast but still resolves and creates the delayed ability.
- Caster's next upkeep is skipped: the trigger waits for the next upkeep that begins
  (confirm the exact rule for skipped steps).
- Caster takes an extra turn: the next upkeep is in that extra turn.
- Caster leaves the game before the upkeep: no trigger.
- Caster cannot pay: loses; "can't lose" effects prevent it.
- Caster pays with a hybrid unit usable as a chosen color: legal (CR 107.4e).
- Caster pays with restricted mana that cannot be used for this payment: illegal.
- Mana added by the spell empties before the upkeep (unless an effect says it does not
  empty).
- Multiple Guild Pacts: each has its own delayed trigger and colors; at the upkeep all
  trigger and must each be paid (or the player loses on the first unpaid one). Handle
  multiple delayed triggers and APNAP order.
- If the player pays the first but not the second, they lose on the second.
- The delayed trigger's controller is the spell's controller; in multiplayer each
  player's own pact triggers on their upkeep.
- If the spell resolves during an opponent's turn, the "next upkeep" is the caster's next
  turn's upkeep, not the current opponent's.

Shared primitives
- Choose-two-different-colors persistent choice and "add one mana of each chosen color".
- Delayed triggered abilities keyed to a player's next upkeep, including skipped steps and
  extra turns.
- Resolution-time cost payment with mana abilities (CR 605.3a), restricted/hybrid mana
  handling.
- Game-loss pipeline ("you lose the game") with prevention/replacement.
- Spell-copy support (for copied Guild Pacts) if the app claims 100% support.

---

## 9. Volcanic Offering

- **Name / id:** Volcanic Offering — `4c30b821-09ec-4b66-9963-f97e3ef5005c` (CM2, rare,
  #126)
- **Cost / type:** `{4}{R}` (mana value 5); Instant; red; no keywords
- **Oracle text:**

  > Destroy target nonbasic land you don't control and target nonbasic land of an opponent's choice you don't control.
  > Volcanic Offering deals 7 damage to target creature you don't control and 7 damage to target creature of an opponent's choice you don't control.

### What must be implemented

Casting and target structure
- Red instant, mana value 5, cast at instant timing.
- The spell has **four target instances**, in two pairs:
  1. a nonbasic land the caster does not control (caster chooses);
  2. a nonbasic land of an opponent's choice that the caster does not control (an
     opponent chooses);
  3. a creature the caster does not control (caster chooses);
  4. a creature of an opponent's choice that the caster does not control (an opponent
     chooses).
- All four are required targets (no "up to"). If the caster cannot choose a legal target
  for every required instance, the spell cannot be cast. In a two-player game this often
  makes the spell uncastable when the opponent has no nonbasic land or no creature.
- Official Volcanic Offering rulings (critical):
  - "Unlike the other Offerings, you choose the opponents for Volcanic Offering as you
    cast the spell because those players are involved in choosing the spell's targets."
    The caster chooses which opponent makes each "opponent's choice" selection, during
    casting.
  - "The chosen opponent for each effect may choose the same target nonbasic land or
    creature you don't control that you did." The opponent-chosen target may be the
    exact same object as the caster's target for that pair.
  - "You may choose the same opponent for each of the effects, or you may choose
    different opponents. None of the affected players are targets of the spell."
- CR 115.3: "The same target can't be chosen multiple times for any one instance of the
  word 'target' ... If the spell or ability uses the word 'target' in multiple places,
  the same object or player can be chosen once for each instance of the word 'target'."
  Volcanic Offering has four instances, so the same object may legitimately be chosen
  for more than one instance. Do not blanket-deduplicate targets.
- "You don't control" applies to the caster: the land/creature must not be controlled by
  the spell's controller. It does not require the target to be controlled by the choosing
  opponent; in multiplayer the opponent may choose another opponent's permanent.
- "Nonbasic" land: a land without the basic supertype. Wastes is basic and is excluded.
  Any nonbasic land is legal, including a land token or a land creature. A land that is
  also a creature can be chosen for a land instance and a creature instance (different
  target instances).
- "Creature" target: any creature permanent (artifact creatures, tokens, animated lands
  that are creatures) controlled by another player.
- Targets and opponent choices are locked at cast, not at resolution.
- Target legality is rechecked at resolution. If all four targets are illegal, the spell
  does not resolve (CR 608.2b). If at least one remains legal, the spell resolves and
  does as much as possible: it destroys each still-legal land target and deals 7 damage
  to each still-legal creature target.
- Protection/hexproof/shroud/ward: a red spell targeting permanents must respect them.
  Protection from red prevents targeting and is rechecked. Hexproof/shroud prevent the
  caster from targeting; if the opponent chooses a hexproof permanent the caster does not
  control, the spell still cannot legally target it, so the choice must be restricted to
  legal targets. Ward triggers for each target (the caster pays; if not, the spell is
  countered). Apply targeting restrictions to the opponent-chosen targets too, because
  the caster's spell is doing the targeting.

Effect 1: destroy the two lands
- Both destruction effects happen as the spell resolves, in the order written (lands
  first, then damage). For each legal land target, destroy it: use the shared destruction
  pipeline (indestructible, regeneration, replacement). A land with indestructible
  survives. A land that is a creature can be regenerated if it has regeneration. Destroy
  moves it to its owner's graveyard; dies/leaves triggers fire.
- If both land targets are the same object (allowed), the first destroy moves it to the
  graveyard; the second destroy instruction then cannot find it on the battlefield and
  does nothing. Do not error.
- If a land is a token, it is destroyed and ceases to exist after the graveyard move.
- If a land has protection from red, it was illegally targeted; if it gains protection
  after targeting, it becomes an illegal target at resolution and the destruction is
  skipped for it.
- Regeneration shields replace destruction (per destruction event).

Effect 2: deal 7 damage to each of the two creature targets
- For each legal creature target, deal 7 damage from Volcanic Offering (a red source).
  Damage is marked; if toughness <= 7 and no indestructible, the creature dies as an SBA
  after the spell resolves. A creature with 8+ toughness survives with 7 marked. If it
  has protection from red, the damage is prevented (and protection usually makes it an
  illegal target).
- Damage to an indestructible creature is marked but not lethal; it survives.
- Damage to a creature that is also a planeswalker/battle must be resolved using the
  permanent's types at the time damage is dealt (follow the CR for damage to
  planeswalkers/battles and creatures).
- The two "deals 7 damage" instructions are separate damage instructions. If both target
  the same creature (allowed), it is dealt 7 twice (14 total). Implement both; do not
  deduplicate. Confirm the damage-event granularity against the CR if a "whenever a
  creature is dealt damage" trigger depends on it.
- The spell is red; protection from red, damage prevention and "prevent all damage from
  red sources" apply.
- Damage is not dealt to players; the targets must be creatures.

Order and events
- The spell's effects resolve in written order: destroy the two lands, then deal the two
  damage instructions. Land-death and creature-damage/death triggers are put on the stack
  after the spell finishes resolving; they do not interrupt the spell's own instructions.
- If the same object is both a land target and a creature target, the land destruction
  happens first; after that the object is no longer on the battlefield, so the damage
  instruction cannot damage it. This is a key ordering edge.
- If the same object is targeted by both creature instances, both damage instructions
  apply (14 total).

Casting with opponent choices
- The caster must choose the opponent(s) for the two "opponent's choice" instances during
  casting. The engine needs a multiplayer target-selection flow:
  1. Caster selects the two "caster's choice" targets (nonbasic land, creature) and the
     opponent(s) for the two opponent-choice instances.
  2. Each chosen opponent selects their land/creature target (or the same opponent
     selects both), with the caster's choices visible (per the ruling, the opponent may
     choose the same target the caster did).
  3. The full four-target set is validated; if any is illegal or missing, the cast is
     illegal.
- The opponent's choices are made while casting, not on resolution. The opponent is not
  a target; effects that trigger on becoming the target of a spell do not trigger for the
  choosing player.

Choices the seats must expose
- **Human caster:** choose the two targets and the opponent(s); see the opponent's chosen
  targets; confirm.
- **Human opponent:** when chosen, choose a legal nonbasic land and/or creature the
  caster does not control, with the caster's targets visible, and the option to choose
  the same object.
- **Bot caster:** choose targets that maximize value (destroy key nonbasic lands, damage
  key creatures), choose opponents strategically (e.g., an opponent likely to choose the
  least harmful target, or the same opponent for both to simplify), and never attempt to
  cast without all four legal targets.
- **Bot opponent:** choose the least valuable legal nonbasic land it controls (or another
  legal land in multiplayer) and the least valuable/least damaging creature; consider
  that the same object may be chosen; usually choose a different, less valuable target to
  spread the damage rather than stacking 14 on the caster's already-chosen creature.
  Optimize; do not pick the first legal target.

Edge cases
- Only one nonbasic land the caster does not control and it is the opponent's only one:
  the caster and opponent may both choose it (allowed); the land is destroyed once; both
  destroy instructions target the same object.
- No nonbasic land not controlled by the caster: cannot cast.
- No creature not controlled by the caster: cannot cast.
- The only legal creature is also a land (animated): can be chosen for both instances if
  it is nonbasic; it is destroyed first (no damage).
- A creature targeted twice: 14 damage across two instructions; a 10-toughness creature
  dies, a 15-toughness creature survives with 14 marked.
- A land target is indestructible: not destroyed; both destroy instructions do nothing.
- A land target has one regeneration shield and is targeted twice: the first destruction
  is replaced; the second destruction (if still present and no more shields) destroys it.
- Protection/hexproof: target legality at cast and resolution; opponent choices limited
  to legal targets.
- The opponent may choose the same target the caster did; do not deduplicate.
- The spell is countered: no effects.
- All four targets illegal at resolution: spell does not resolve.
- Some targets illegal: resolve and do as much as possible.
- The caster controls a nonbasic land: it cannot be chosen.
- In multiplayer, the chosen opponent may choose another opponent's land/creature.
- The caster may choose different opponents for the land and creature.
- The chosen opponent is not a target.

Shared primitives
- Multi-target (four-instance) spells with required targets, per-instance legality, and
  the "all illegal -> no resolve / some legal -> partial" rule (CR 608.2b).
- Opponent-chosen targets with the caster choosing which opponent(s) during casting,
  opponent selection UI/policy, and the CR 115.3 duplicate-target allowance.
- Nonbasic land predicate, "you don't control" predicate, creature predicate.
- Destruction pipeline (indestructible/regeneration/replacement) and damage routing with
  red-source protection/prevention.
- Sequential resolution of a spell's instructions with per-instruction legality (destroy
  before damage) and event collection for triggers.
- Multiplayer pod support (Commander's three bots plus the human).

---

## 10. Defiant Stand

- **Name / id:** Defiant Stand — `9cc37fd2-5c34-4522-8113-e6dd2181550b` (POR, uncommon,
  #12)
- **Cost / type:** `{1}{W}` (mana value 2); Instant; white; no keywords
- **Oracle text:**

  > Cast this spell only during the declare attackers step and only if you've been attacked this step.
  > Target creature gets +1/+3 until end of turn. Untap that creature.

### What must be implemented

Casting restriction (a static ability of the card)
- The first line is a static ability that modifies casting rules: the spell cannot be
  cast unless (a) the current step is the declare attackers step and (b) the caster has
  been attacked this step.
- It is not a trigger and not an additional cost; the spell is simply illegal to cast
  outside the window. The UI must disable/refuse the cast and the bot must gate its cast
  decision. Empty-stack/priority and instant timing still apply.
- "Declare attackers step" is the step in the combat phase (CR 508) after attackers are
  declared. The step exists on every turn's combat phase, so the spell can be cast during
  an opponent's declare attackers step (the usual case) or, in principle, during your own
  if you were attacked (normally impossible because only the active player attacks, but
  multiplayer effects can create exceptions; the predicate must be event-based, not
  turn-owner-based).
- "You've been attacked this step": the caster must have been attacked during this
  declare attackers step. Using CR 508.3b's "attacked" model, this means one or more
  creatures were declared as attackers attacking that player this step. The predicate is
  historical: once an attack is declared against the player in the step, it remains true
  even if the attacker later leaves combat or is removed. It is not necessary that the
  attacker is still attacking at the moment of casting.
  - The precise treatment of an attack on a planeswalker or battle the player controls
    must follow the card's official ruling. CR 508.3b distinguishes "a player,
    planeswalker, or battle is attacked"; "you've been attacked" grammatically refers to
    the player. The shared predicate should be implemented as "creatures were declared as
    attackers attacking this player" and, if a ruling says otherwise, extended to "or a
    planeswalker/battle this player controls." Do not guess; verify the ruling. (The card
    has no Scryfall rulings.)
  - In a two-player game this means the opponent declared an attack against you. In a
    multiplayer pod any opponent's declaration against you counts. Attacks against other
    players do not.
  - If the player is attacked and then all attackers are removed before the cast, the
    condition is still true (the step's history).
- The restriction is checked continuously while the player has priority during the step.
  If the player has priority before attackers are declared, the condition is false; after
  the declaration it can become true. Evaluate the predicate at cast time, not at step
  start.
- Extra combat phases create additional declare attackers steps; the predicate is
  per-step.
- Flash or "cast as though it had flash" does not override this restriction; it only
  changes timing, not the step/attacked requirement.
- This exact wording appears on a family of Portal cards in the catalog (Warrior's
  Stand, Assassin's Blade, Rally the Troops, Champion's Victory, Remove, Scorching Winds,
  Command of Unsummoning, Treetop Defense, Kongming's Contraptions, Deep Wood). Build the
  restriction once, shared, not per card.

Target and effect
- One target: any creature on the battlefield (not restricted to attacking creatures, not
  restricted to your creatures). It can target the attacker that attacked you, another
  attacker, your own creature, or any other creature.
- If the target is illegal at resolution (left the battlefield, gained protection from
  white, gained shroud/hexproof relative to the caster, etc.), the spell does not resolve
  (single target; CR 608.2b): no `+1/+3` and no untap.
- The target is chosen at cast; the boost and untap happen at resolution in the order
  written.

`Target creature gets +1/+3 until end of turn`
- A layer-7c continuous effect: `+1` power and `+3` toughness applied to the creature's
  current characteristics. It is not counters, so it does not interact with proliferate,
  and it is removed at end of turn (cleanup). It stacks with counters and other boosts.
  It changes power for power-based checks and toughness for lethal damage.
- If the creature changes control, the effect remains on the object. If the creature
  stops being a creature, the `+1/+3` has no effect while it is not a creature; if it
  becomes a creature again before end of turn, the effect applies. The layer system must
  handle this.
- If the creature is a token, the effect applies.

`Untap that creature`
- Untap the same target. If tapped, it becomes untapped. If already untapped, nothing
  happens (no "becomes untapped" event). If it is attacking, untapping does not remove it
  from combat.
- If the creature has "doesn't untap during its controller's untap step," this one-shot
  untap still untaps it (that restriction only applies to the untap step). If it has
  "can't be untapped," the untap is prevented.
- Untapping can trigger "whenever this becomes untapped" abilities.
- The untap happens after the `+1/+3`; both are part of the same resolution. Apply in
  written order for triggers.
- The target cannot be a planeswalker; it is a creature.

Choices the seats must expose
- **Human:** the spell must be castable only in the legal window; the UI must show a
  clear indicator ("declare attackers step; you have been attacked") and allow the cast
  then. The target picker must allow any creature. The `+1/+3` and untap must be visible;
  the untap should refresh the creature's tapped state.
- **Bot:** evaluate the cast window and the "attacked" predicate; choose a target that
  benefits most (e.g., a blocker to survive, or a creature to untap for a block or a
  `{T}` ability); do not cast outside the window; do not target a creature that will be
  illegal; account for the boost ending at end of turn.
- Both seats must share the same "attacked this step" predicate and the same
  cast-restriction gate.

Edge cases
- Cast before attackers are declared (still in the declare attackers step but no attack
  yet): illegal; the predicate is false.
- Cast during the declare blockers step or later: illegal (wrong step).
- Cast during the declare attackers step of a turn where you were attacked, after the
  attacker left combat: legal (historical predicate).
- Cast when an opponent attacked a planeswalker you control but not you: depends on the
  verified predicate; do not assume it counts.
- Target is the attacking creature: legal; `+1/+3` and untap (untapping an attacker is
  usually irrelevant because attacking does not tap it, but it may have been tapped for
  another reason).
- Target is already untapped: the untap does nothing; the boost still applies.
- Target has "can't be untapped": the untap is prevented, the boost still applies.
- Target gains protection from white in response: illegal at resolution; spell fizzles;
  no boost/untap.
- Target is destroyed in response: illegal; spell fizzles.
- The creature already has lethal damage marked? Damage in combat happens later, but
  other effects could have dealt damage; if it would die by SBA, it dies before the spell
  resolves.
- The `+1/+3` can save a creature from later burn/combat damage this turn; it ends at end
  of turn.
- The untap can enable a blocker or a `{T}` ability; it does not grant haste.
- The spell is white; protection from white matters.
- The spell can target an opponent's creature (legal, though rarely beneficial).
- Multiple copies/extra combat phases: each declare attackers step is separate; the
  predicate resets per step.
- The restriction is a static ability, not a triggered ability; it does not use the
  stack and cannot be responded to.

Shared primitives
- Casting/timing restriction layer evaluated at cast time (also needed for the Portal
  family listed above; build once).
- A shared "attacked this step" predicate tied to the declare attackers event, with a
  ruling-backed planeswalker/battle decision.
- Layer-7c "until end of turn" continuous modifier (`+1/+3`) with expiry at cleanup and
  control/type changes.
- One-shot untap action and "becomes untapped" triggers, distinct from the untap step.
- Single-target resolution/legality and protection checks.

---

## Highest-risk items in this slice (for planning, not implementation)

1. **Planechase (Samut's Training Grounds)** is a whole variant subsystem, not a card
   implementation. Unless the product intends to support Planechase, this card cannot be
   honestly marked supported.
2. **Twilight Diviner** needs batch triggers, intervening-if, once-per-turn frequency,
   entry/cast origin tracking, LKI copies, and an arbitrary token-copy engine. It is the
   deepest single card here.
3. **Volcanic Offering** needs four-instance target selection, opponent-chosen targets
   during casting, CR 115.3 duplicate targets, and ordered partial resolution. It is the
   hardest targeting problem here.
4. **Guild Pact** needs a delayed trigger, a resolution-time pay-or-lose with mana
   abilities, and a real game-loss pipeline; "same color twice" must be resolved against
   the card's own ruling (default: two different colors).
5. **Wastes** looks trivial but touches deck construction, the basic/no-land-type model,
   and colorless-mana semantics shared by both seats.
6. **Ghirapur Aether Grid** exposes the missing distinction between tapping as a cost and
   `{T}`-ability summoning sickness, plus "any target" damage routing.
7. **Unnatural Restoration / Mephitic Draught / Bring Down / Defiant Stand** are smaller
   but each exposes a shared primitive (single-target fizzle + proliferate; dual
   leave/enter triggers; assist cost-sharing; cast-time step restrictions).
