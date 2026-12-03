# Batch 9, slice 3 — rules audit (data rows 821–830)

Read-only audit. No application code, ledger row, test or parser was changed. Each section
records what 100% rules support would require for both the human tabletop seat and the bot
seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 821–830 excluding the
  header (batch 9, slice 3). Exactly these ten rows; no neighbouring rows are included.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colours, keywords,
  P/T, rarity and printing were read from that table by `scryfall_id`.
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
| 821 | 9 | Bejeweled Warg | e95eba5c-e0d6-46b4-a0be-8e373b2185ea | HOB, rare, #117 |
| 822 | 9 | Segmented Krotiq | dcdbe824-f9c7-4f4d-af92-438b16057d99 | DTK, common, #202 |
| 823 | 9 | Shy Town | f167ffc1-8957-4c3d-ba7a-7ad86360a51e | OUNK, common, #20240206 |
| 824 | 9 | Head of the Hunt | 3ffe34d4-72f4-4562-a948-8909b9321e59 | HOB, rare, #75 |
| 825 | 9 | Queen Brahne | c38c98bb-74c9-460f-9997-ea5c5f922347 | FIN, uncommon, #149 |
| 826 | 9 | Dazzling Ramparts | ce43a2df-4305-4ab1-ae45-96cca597650e | KTK, uncommon, #6 |
| 827 | 9 | Una Chin-Riley, Number One | 5585c90d-3fe7-41f4-9728-36b9410ecc53 | TRK, uncommon, #42 |
| 828 | 9 | Rankle's Prank | e8a9bdcf-160a-48c9-9750-778c910b805d | WOE, rare, #102 |
| 829 | 9 | Goblin Spelunkers | 6c3889c5-3321-486c-b03c-8607f2393a75 | RAV, common, #128 |
| 830 | 9 | Pileated Provisioner | ae442cd6-c4df-4aad-9b1d-ccd936c5ec96 | BLB, common, #25 |

## Shared primitive inventory (what exists today)

The slice covers a trample/combat-damage modal creature, a megamorph creature, a
Planechase plane, a flash death-replacement creature, a prowess creature with a granted
token trigger, a defender with an activated tap ability, an attack trigger with an
intervening-if total-power condition and a first-strike grant, a three-mode "choose one or
more" sorcery, a mountainwalk creature, and a flying ETB creature. Between them they
exercise nearly every subsystem the table still lacks.

### Existing, reusable as a starting point

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed`, `getManaCostTotal`, `canPayMana`, `spendMana` — mana-cost
    parsing (with hybrid solving) and payment by total mana with a colour check; not a
    full cost/layer engine.
  - `cardHasKeyword` — text/keyword matcher (not enforcement).
  - `getEffectiveCreaturePower(card, counters)` — printed power plus a **single numeric**
    counter value; assumes `+1/+1`, has no typed counters or continuous modifiers, and
    clamps to 0 (so it cannot represent negative power).
  - `getGreatestCreaturePower`, `hasGreatestPowerCostReduction`,
    `applyGreatestPowerCostReduction` — greatest-power helpers for one known card.
  - `isInstantSpeed`, `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`,
    `isTokenCard`.
  - `entersTappedInfo`, `hasSummoningSickness`, `doesAttackTapCard`, `canCreatureAttack`
    (tap, Defender and summoning-sickness checks), `canActivateTapAbility`,
    `canPlayCardNow`.
  - `getTargetingSpec` — destroy/exile/bounce/damage to **battlefield permanents only**;
    one target; no subtype or characteristic filter, no multi-target, no
    protection/ward.
  - `parsePhaseTriggers` — upkeep/end, limited to draw/life/scry/proliferate; no
    intervening-if, no optional triggers.
  - `parseCardEffects` — text tagger (`draw`, `gain_life`, `lose_life`, `scry`, `surveil`,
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
  cost. A good shape for the Dazzling Ramparts target check, but it must be extended.
- `resources/js/lib/cardRules/fixed-mana.ts`, `chosen-mana.ts`, `filtered-mana.ts`,
  `mana-activation.ts`, `restricted-mana.ts` — fixed mana, chosen colours, filtered mana,
  activation transactions, and one restricted-mana unit
  (`ManaRestriction = 'none' | 'legendary-spell-only'`). Treasure and "any colour" can
  build on the chosen/restricted shape; the restriction vocabulary must grow.
- `resources/js/lib/cardRules/rhonas.ts` — `getControlledPower` (clamps to 0),
  `getGreatestControlledPower`, `isFerociousActive`, and an optional `effectivePower`
  input. Reusable effective-power pattern, but it computes the **greatest single**
  creature's power, not a total, and clamps negatives.
- `resources/js/lib/cardRules/xenagos.ts` — devotion counting plus `+X/+X` until end of
  turn resolution (`resolveXenagosCombatTrigger`); a model for a pump effect.
- `resources/js/lib/cardRules/recursion-power.ts`, `land-search.ts`, `bloom-tender.ts` —
  graveyard return, library land search, and colour-set computation from controlled
  permanents (`normalizePermanentColors`, `getBloomTenderColors`).
- `resources/js/pages/Tables/Show.tsx`
  - Zones `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`;
    `stack: StackItem[]` (spells only), `pendingTarget`, `commanderUids`,
    `commanderCastCount`, `commanderDamageTaken`.
  - `applyEffectsBatch` — draw, gain/lose life, scry/surveil (both open the reorder-only
    `ScryModal`), tutor, token creation, proliferate, damage. Damage always hits the first
    living opponent; `destroy_or_exile_target` only logs until a manual target is clicked.
  - `buildTokenCard` supports only the fixed Spirit Soldier and Treasure tokens; arbitrary
    token specs (green Wolf, black Wizard, red Warrior) do not exist.
  - `counters` is one numeric field per `CardInstance`, reused as loyalty for
    planeswalkers; no counter type, no `-1/-1`, no named counters.
  - Combat exists for the human attacking bots (via `defendAgainst`), with lifelink only.
    There is no UI for the human to block bot attackers: a bot attack on the human is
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

### Missing primitives that this slice forces (build once, both seats)

1. **Generic stack, priority and triggered/activated-ability resolver.** Wire
   `trigger-stack.ts` into both seats: spell casts and activations on the stack, targets
   chosen when an object is put on the stack, APNAP ordering, LIFO resolution, triggers
   that fire during resolution, reflexive triggers ("when you do"), and the mana-ability
   exemption. Every card below needs it.
2. **Modal triggered abilities.** "Choose one" (Bejeweled Warg) and "choose one or more"
   (Rankle's Prank), with modes locked as the object is put on the stack, mode legality
   checked (a mode with a required target cannot be chosen without a legal target), and
   modes/instructions performed in printed order.
3. **Replacement-effect framework.** "Would die → exile instead", commander to the command
   zone, enters-tapped, and replacement ordering. Replacement effects apply as events
   occur, are ordered by the affected player, and are not triggers. Head of the Hunt's
   reflexive "When you do" is a separate triggered ability.
4. **Typed counter store.** `+1/+1`, `shy`, loyalty and other named counters, with counter
   events, proliferation and state-based annihilation. Replaces the single numeric field in
   `CardInstance` and `BotPermanent`.
5. **Continuous-effect / layer system.** P/T bonuses (`+1/+1`, `+X/+X`, `+2/+0`) and
   keyword grants (`first strike`, `haste`) with durations ("until end of turn",
   indefinite); type-changing ("becomes a Coward in addition to its other types"); flying
   addition/removal; effective power/toughness including negative power; evaluated on
   demand in the correct layer. No layer system exists.
6. **Combat rules layer.** First/double strike damage steps, trample assignment with lethal
   thresholds and damage-assignment order, flying/reach block legality, landwalk
   (`mountainwalk`) with a resolved "defending player", defender attack restriction,
   "can't be blocked" and blocking restrictions (`Cowards can't block Warriors`), attacking
   planeswalkers/battles, and the different evasion interactions. Both seats and a human
   blocker UI must call it.
7. **Cast-event hooks.** "Whenever you cast a noncreature spell" per player, cast vs copy,
   triggered abilities above the cast spell, and granted triggered abilities printed on
   tokens (Queen Brahne's Wizard). No cast-event system exists.
8. **Attack-declaration hooks.** "Whenever you attack" once per combat (Una) distinct from
   "whenever this creature attacks" per creature (Queen Brahne), with an intervening-if
   total-power check evaluated at trigger and resolution.
9. **"Each player" fan-out instructions.** Simultaneous discard, life loss and sacrifice
   with per-player choices, APNAP ordering, mode order, and SBAs checked only after the
   whole spell resolves. Rankle's Prank needs all of it.
10. **Token specification system.** Arbitrary token name, colours, types, P/T, keywords and
    granted abilities (green 2/2 Wolf; black 0/1 Wizard; red 2/2 Warrior with haste and a
    static ability), plus predefined Treasure; tokens that cease to exist on leaving;
    token static/triggered abilities; copies of tokens.
11. **Face-down/morph subsystem.** Face-down card identity hidden from opponents; a
    face-down spell/permanent with no name, no types, no abilities, colourless, mana value
    0, 2/2; the `{3}` face-down cast; the special action to turn face up at any priority;
    megamorph cost and the `+1/+1` counter (only when turned up via megamorph); reveal on
    leaving; summoning sickness, damage, counters and attachments retained.
12. **Planechase subsystem.** Plane cards, planar deck, planar controller, current plane in
    the command zone, planar die (blank/chaos/planeswalker), sorcery-speed rolling with an
    increasing per-turn cost, planeswalk (turn the current plane face down to the bottom of
    its owner's planar deck and reveal the next), chaos ensues, "planeswalk here" and
    "chaos ensues" triggers, plane abilities functioning from the command zone, and control
    by the planar controller. Shy Town cannot be represented in the current engine at all.
13. **Targeting/legality layer.** Subtype filters (`Wolf`), characteristic filters
    (`without flying`), control filters (`you control`, `they control`), "up to one" per
    opponent, `target attacking creature`, hexproof/shroud/protection, and rechecking the
    restriction on resolution. `getTargetingSpec` and `equipment.getTargetLegality` are
    starting points only.
14. **Zone-change and last-known-information events.** Dies/leaves-the-battlefield/exiled
    events, replacement ordering, commander replacement choice, token cease-to-exist, and
    last-known information for reflexive triggers and damage sources.
15. **State-based actions and timing.** Lethal damage, 0 toughness, life 0, commander
    damage, legend rule, token cleanup, and checking SBAs only when a player would receive
    priority (not mid-resolution), so Rankle's Prank's modes all complete.
16. **Damage events.** Combat vs noncombat damage, damage to players vs permanents,
    prevention/replacement, lifelink, deathtouch, trample overflow, and "deals combat damage
    to a player" triggers.
17. **Special actions and priority.** Turning a face-down permanent face up and rolling the
    planar die are special actions that don't use the stack; the engine needs an explicit
    priority/special-action loop for both seats.
18. **Tap/untap events.** Tap as a cost vs tap as an effect, "becomes tapped" triggers, and
    tapping an already-tapped permanent as a no-op.

---

## 1. Bejeweled Warg

- **Name / id:** Bejeweled Warg — `e95eba5c-e0d6-46b4-a0be-8e373b2185ea` (HOB, rare, #117)
- **Cost / type:** `{1}{G}` (mana value 2); Creature — Wolf; green
- **P/T:** 3/2
- **Keywords:** Trample (the catalog's `Treasure` keyword field is a token tag from the
  Oracle text, not a keyword ability)
- **Oracle text:**

  ```
  Trample
  Whenever this creature deals combat damage to a player, choose one —
  • Put a +1/+1 counter on target Wolf you control.
  • Create a Treasure token. (It's an artifact with "{T}, Sacrifice this token: Add one mana of any color.")
  ```

### What must be implemented

Characteristics and static abilities:
- A green 3/2 Wolf creature with Trample. Trample is a static ability that affects only
  combat damage assignment: if it is blocked, it must assign lethal damage to each blocker
  (in the attacker's chosen order) before assigning excess damage to the player,
  planeswalker or battle it is attacking. It does not help it attack, block or be blocked.
- Trample's "lethal damage" uses the blocker's toughness minus damage already marked on it
  and treats one point from a source with deathtouch as lethal. Protection and damage
  prevention can make damage impossible; the combat layer must decide assignment
  explicitly, not by a single damage number.
- If a trampling attacker is blocked but all its blockers leave the battlefield before the
  combat damage step, it is still "blocked", but trample lets it assign its combat damage
  to the player/planeswalker/battle it is attacking. Without trample it would deal no
  combat damage to the player in that case.
- If the Warg attacks a planeswalker or battle, excess trample damage goes to that
  permanent, not to its controller.

Combat-damage trigger `Whenever this creature deals combat damage to a player, choose one`:
- Triggers only for **combat** damage dealt to a **player**. Damage to a planeswalker,
  battle, or non-player is not a trigger. Noncombat damage is not a trigger. Damage that is
  fully prevented is not dealt and does not trigger.
- Triggers once for each player dealt combat damage. In normal play a creature deals its
  combat damage to a single player/planeswalker/battle, so one event; a second combat damage
  step from double strike (not on this card, but the engine must be correct) would trigger
  again.
- If the Warg deals combat damage and dies in the same damage event, the trigger still
  happens: the damage was dealt. Trample overflow to the player counts; damage to blockers
  does not.
- The trigger is mandatory (no "may"), and the mode is chosen **as the trigger is put on
  the stack**, together with any target. It is a modal triggered ability with exactly two
  modes and "choose one" (not "choose one or more"), so exactly one mode is chosen and the
  same mode cannot be chosen twice.
- Mode 1 needs a legal `target Wolf you control` at the moment it is put on the stack. If
  there is no legal Wolf (including the Warg itself if it is still on the battlefield), mode
  1 cannot be chosen; the controller must choose mode 2. If the Warg itself is the only Wolf
  and is still on the battlefield, it may target itself (it is a Wolf its controller
  controls).
- Mode 2 needs no target and is always legal. The Treasure token is created on resolution.
- The controller of the trigger is the Warg's controller when it dealt the damage. "You"
  in both modes refers to that player.

Mode 1 — `Put a +1/+1 counter on target Wolf you control.`:
- The target must be a Wolf creature on the battlefield controlled by the trigger's
  controller at targeting time. It can be the Warg, another Wolf, a Wolf token, or a
  creature that is a Wolf in addition to other types. It must be a creature; a non-creature
  permanent with the Wolf subtype is not a legal target.
- On resolution, if the target is still a legal Wolf controlled by that player, put one
  `+1/+1` counter on it. It is a typed, permanent counter, not a pump until end of turn. It
  modifies power and toughness in the layer system and persists.
- If the target left the battlefield, stopped being a creature/Wolf, or (for the targeting
  restriction) is no longer controlled by the trigger's controller at resolution, the
  target is illegal and the mode does nothing; the trigger fizzles that mode. Control is a
  targeting restriction: a control change after targeting generally does not make an
  already-legal target illegal under 608.2b, but the implementation must choose and test one
  consistent reading (the recommended reading is that control at targeting is what matters
  for "you control"; only zone/type/characteristic changes are rechecked). This distinction
  must be decided centrally, not per card.
- The counter is placed once, on resolution, not when the trigger is put on the stack.

Mode 2 — `Create a Treasure token.`:
- Creates one predefined Treasure token: a colourless artifact with the subtype Treasure,
  no mana cost, mana value 0, and the mana ability `{T}, Sacrifice this token: Add one mana
  of any color.` (The parenthetical in the Oracle text is reminder text; the token's real
  characteristics are defined by the Treasure rules.)
- The token enters the battlefield untapped under the trigger controller's control. It is
  not a creature, so it has no summoning sickness.
- Its mana ability is a mana ability: it does not use the stack, cannot be responded to,
  can be activated while paying costs, and requires the token to be untapped. Tapping and
  sacrificing the token are costs paid on activation; the token is sacrificed as part of
  the activation and can therefore be used only once. "Any color" means one of the five
  colours (`W`, `U`, `B`, `R`, `G`); it cannot produce colourless. The controller chooses
  the colour on activation.
- If the token is animated into a creature with summoning sickness, the `{T}` cost is
  subject to the summoning-sickness rule; normally this does not arise.
- Two Treasures are independent; each can be sacrificed once. The token ceases to exist
  when it leaves the battlefield.

Choices, seats and edge cases:
- **Human seat:** after combat damage, show the modal choice with mode 1 disabled (and an
  explanation) when there is no legal Wolf; if mode 1 is chosen, open a target picker
  filtered to Wolves the human controls; if mode 2 is chosen, create the Treasure with the
  shared token factory. Do not let the player choose both modes or choose mode 1 with an
  illegal target. The Treasure's mana ability must be offered from the artifact and must
  use the same "any colour" choice as the bot.
- **Bot seat:** evaluate the modes with the same rules helper. Prefer the `+1/+1` counter on
  its best Wolf when a useful Wolf exists (including itself), otherwise create the Treasure;
  never choose mode 1 without a legal target. Use the same counter helper and token factory
  as the human; do not special-case the card by name.
- Edges that must be decided and tested:
  - The Warg deals trample damage to the player and dies to the blocker in the same damage
    step: the trigger still happens; mode 1 may fizzle if the Warg was the only legal Wolf.
  - The Warg is the only Wolf and targets itself; it dies before the trigger resolves: mode
    1 fizzles, no counter.
  - Mode 1 targets a Wolf that gains protection from the ability/source in response: use the
    shared protection/hexproof/shroud check; an illegal target fizzles the mode.
  - The Warg deals combat damage to a planeswalker or battle: no trigger.
  - Combat damage is prevented or the Warg is fogged: no trigger.
  - Two Wargs deal combat damage: two separate triggers, each with its own mode and target.
  - A Treasure token created by the trigger is sacrificed for mana in the same turn; the
    mana empties at the appropriate phase end.
  - Double strike (from another effect) gives a second combat-damage trigger; the engine
    must support it even though this card has no double strike.
  - Trample assignment with multiple blockers, deathtouch, protection, and "all blockers
    gone before damage" must use the shared combat layer.

### Shared primitives needed

- **Existing to reuse:** creature/P-T data, `isTokenCard`, `cardHasKeyword` (recognition
  only), `getEffectiveCreaturePower` (needs typed counters and layers), the zone model,
  `buildTokenCard` spirit (must be generalised), `defendAgainst`'s damage plumbing (must be
  rebuilt with trample).
- **Missing:** a combat damage-assignment engine with trample; a combat-damage-to-player
  event; a modal triggered ability with per-mode target requirements; subtype-filtered
  targeting; typed `+1/+1` counters; a general token factory with the predefined Treasure
  and its "any colour" mana ability; a shared target-legality check (control, subtype,
  protection/hexproof/shroud) and a resolution recheck rule.

---

## 2. Segmented Krotiq

- **Name / id:** Segmented Krotiq — `dcdbe824-f9c7-4f4d-af92-438b16057d99` (DTK, common,
  #202)
- **Cost / type:** `{5}{G}` (mana value 6); Creature — Insect; green
- **P/T:** 6/5
- **Keywords:** Megamorph `{6}{G}`
- **Oracle text:**

  ```
  Megamorph {6}{G} (You may cast this card face down as a 2/2 creature for {3}. Turn it face up any time for its megamorph cost and put a +1/+1 counter on it.)
  ```

### What must be implemented

Characteristics and the face-down state:
- The card has no printed abilities other than megamorph. Megamorph is a variant of morph
  and is a static ability that allows two things: (a) casting the card face down for `{3}`
  as a 2/2 creature, and (b) turning the face-down permanent face up at any time its
  controller has priority by paying the megamorph cost `{6}{G}`.
- A face-down spell/permanent created this way has **no name, no mana cost, no colours**
  (it is colourless), **no types other than creature**, no creature subtypes, no abilities
  (except the morph/megamorph ability that lets it be turned face up), power 2, toughness
  2, and mana value 0. It is still a creature for all rules purposes. It has no keywords.
- The controller may look at the face-down card; opponents may not. The engine must store
  the real card and a face-down presentation, and the bot/human opponent must not learn the
  identity until it is revealed. When the permanent leaves the battlefield, it is revealed
  (its identity becomes public) as it changes zones. If it is exiled face down by some
  effect, the card is face down in exile and only its owner may look at it.

Casting face down:
- The controller may cast the card face down for `{3}` (generic, colourless) at any time
  they could cast a creature spell. The card has no flash, so this is normally sorcery
  timing: the controller's main phase, with an empty stack. It is an alternative way to
  cast the same card; it is not an additional cost and it does not use the card's printed
  mana cost.
- The face-down spell uses the stack and can be countered. Its characteristics on the stack
  are the face-down characteristics above (colourless, no name, MV 0, 2/2). If it is
  countered, the card is revealed as it goes to the graveyard; no counter is created.
- If it resolves, it enters the battlefield face down, untapped, under the caster's
  control, with the face-down characteristics. It does not trigger "enters" abilities of
  the printed card (there are none here) and its printed characteristics do not exist while
  it is face down.
- If the card is cast face up normally, it enters as a green 6/5 Insect and no megamorph
  counter is added.
- Cost modifiers must be handled at the cost layer, not assumed: the `{3}` is the total
  cost to cast it face down (subject to any applicable effects that modify the cost to cast
  a spell), and the printed `{5}{G}` applies only to a face-up cast.

Turning face up and megamorph:
- Turning face up is a **special action**, not an activated ability: the controller may do
  it at any time they have priority, including during combat, on an opponent's turn, or
  while another spell/ability is on the stack. It does not use the stack and cannot be
  responded to. After it happens, players receive priority as normal.
- The controller pays `{6}{G}` and turns the card face up; the permanent becomes its
  printed green 6/5 Insect with its normal characteristics. Because it is being turned face
  up **using the megamorph ability**, put one `+1/+1` counter on it as part of the special
  action. Per the megamorph rulings, if the card is turned face up by any other route (for
  example an effect that says "turn target face-down creature face up"), **no** `+1/+1`
  counter is added. The engine must distinguish the megamorph special action from other
  turn-face-up effects.
- Turning face up is not an "enters the battlefield" event and does not trigger ETB
  abilities. It is not a new object: damage already marked, counters already on it, taps,
  control and attachments (Auras/Equipment) are retained. A face-down 2/2 with two damage
  marked that turns into a 6/5 keeps the damage marked; it does not heal.
- Summoning sickness is retained: if it was cast face down this turn, it still has
  summoning sickness after turning face up and cannot attack or use `{T}` abilities unless
  it gains haste. Turning face up does not grant haste.
- A face-down permanent has no abilities, so it cannot activate any ability; the only
  thing it can do is be turned face up via morph/megamorph. It can attack and block as a
  2/2. It can be targeted as a creature with no name, no types and no abilities.
- If it somehow becomes face down again later (e.g., "turn target creature face down"), it
  becomes the 2/2 colourless no-ability creature again; turning it up again via megamorph
  adds another `+1/+1` counter (each megamorph turn-up adds one).
- It can be turned face up only if it is face down and its controller has priority; the
  cost must be payable. It cannot be turned face up if it is already face up.

Choices, seats and edge cases:
- **Human seat:** expose a "cast face down for {3}" action on the card in hand when a
  creature spell could be cast, and a "turn face up (megamorph {6}{G})" special action on
  the face-down permanent whenever the human has priority and can pay. The face-down
  permanent must render as a vanilla 2/2 with no name/types/abilities to the opponent; the
  controller's own view may show the real card. The special action must not use the stack or
  ask for responses.
- **Bot seat:** the bot may cast its own Krotiq face down as a 2/2 and may turn it up as a
  special action when it has priority and the mana; it must use the same face-down
  characteristics and the same megamorph counter path as the human. The bot must not use
  the real card's identity for the opponent's decision-making; the deterministic engine must
  keep hidden information hidden even though the bot "knows" its own card.
- Edges that must be decided and tested:
  - Face-down cast is countered: card revealed in graveyard, no counter.
  - Face-down permanent dies in combat: revealed in graveyard, no megamorph counter (it was
    never turned up).
  - Damage marked on the face-down 2/2 then turned up: damage remains on the 6/5.
  - Turn up during combat after blockers are declared, before damage: the 6/5 with a
    `+1/+1` counter (7/6) deals damage; the timing must be a real priority window.
  - Turn up on an opponent's turn: legal if the controller has priority and pays.
  - Turn up with a cost reducer: only effects that actually reduce the cost apply; the
    engine must not assume `{6}{G}` is always paid.
  - Turn face up by another effect: no `+1/+1` counter.
  - Two face-down Krotiqs: independent identities, independent turn-up actions.
  - Face-down card in the command zone? It is not a commander here; no.
  - Summoning sickness: cast face down and turn up same turn; still cannot attack.
  - Mana value 0 while face down (matters to effects that care about MV/colour/name) and 6
    when face up.
  - Auras/Equipment attached to the face-down creature remain attached after turn-up and
    apply to the 6/5; the layer system must re-evaluate.

### Shared primitives needed

- **Existing to reuse:** the card model, zone model, mana payment, priority scaffolding (not
  complete), `buildTokenCard` pattern for constructing alternate card views.
- **Missing:** the entire morph/megamorph subsystem — face-down card storage and hidden
  information, face-down spell/permanent characteristics, the `{3}` face-down cast, the
  special-action turn-up with priority, megamorph cost payment, the megamorph counter (only
  for the megamorph route), reveal-on-zone-change, retained damage/counters/taps/attachments,
  and summoning-sickness retention. Neither seat has any of this today.

---

## 3. Shy Town

- **Name / id:** Shy Town — `f167ffc1-8957-4c3d-ba7a-7ad86360a51e` (OUNK, common,
  #20240206)
- **Cost / type:** no mana cost (mana value 0); **Plane — Chicago**; colourless
- **P/T:** none (not a creature)
- **Keywords:** none
- **Oracle text:**

  ```
  Whenever you planeswalk here and whenever chaos ensues, for each opponent, put a shy counter on up to one target creature they control. That creature becomes a Coward in addition to its other types.
  At the beginning of your upkeep, create a 2/2 red Warrior creature token with haste and "Cowards can't block Warriors."
  ```

### What must be implemented

This is a **Planechase plane card**, not a normal Magic card. It has no mana cost and is
never cast; it is never a permanent on the battlefield. The current engine has no
Planechase mode, no plane card type, no planar deck, no planar die and no planar controller,
so **all** of this is new. The audit records the rules that a correct Planechase
implementation must supply; the exact rule numbering should be checked against the
installed Comprehensive Rules (sections 311 and 901), because the wording of chaos abilities
has changed across versions.

Card type and zone rules:
- A plane card is a card type; it is not a permanent. It lives in a **planar deck** while
  face down and in the **command zone** while face up as the current plane. It has no mana
  cost, no power/toughness, and cannot be cast, destroyed, exiled, sacrificed or targeted
  like a permanent. Its abilities function from the command zone.
- Each player normally has a planar deck of at least ten plane cards with different names;
  the deck is shuffled at the start. The current plane is the single face-up plane card.
  The **owner** of a plane card is the player whose planar deck it started in. The
  **controller** of the face-up plane is the **planar controller**, which is normally the
  active player (and in Two-Headed Giant, the primary player of the active team). Control
  of the plane changes with the active player/planar controller, not with a control-change
  effect.
- In the shared/communal planar deck option, the planar controller is treated as the owner
  of all plane cards. The engine should model ownership and control separately.
- At the start of the game the top card of the planar deck is turned face up as the initial
  current plane. That initial reveal is **not** planeswalking, so "Whenever you planeswalk
  here" does not trigger for the initial plane.

Planeswalking and chaos:
- The **planar die** has four blank faces, one chaos face and one planeswalker face.
- Rolling the planar die is a special action (it does not use the stack). The active player
  may roll during their own main phase, with an empty stack, when they have priority. The
  first roll in a turn is free; each subsequent roll in the same turn costs an increasing
  amount (the standard rule is a mana cost equal to the number of earlier rolls that turn:
  the second roll costs `{1}`, the third `{2}`, and so on). The exact cost schedule must be
  implemented from the current CR, not assumed; the cost is paid as part of the roll.
- A blank result does nothing. A **chaos** result means chaos ensues, triggering chaos
  abilities. A **planeswalker** result means the active player planeswalks.
- **Planeswalking** turns the current plane face down and puts it on the bottom of its
  owner's planar deck, then turns the top card of the planar deck face up as the new current
  plane. The new plane's "planeswalk here" ability triggers if it has one. A player also
  planeswalks when the owner of the face-up plane leaves the game (per the current rules);
  handle that edge.
- "Whenever you planeswalk here" triggers when this plane becomes the current plane via
  planeswalking after the game starts. "Whenever chaos ensues" triggers when the chaos
  symbol is rolled while this plane is the current plane (and, per the current rules, chaos
  abilities are controlled by the planar controller). Both abilities are triggered
  abilities of the plane and are controlled by the planar controller; they go on the stack.
  If the plane stops being current before the trigger resolves, the trigger still resolves
  (it is already on the stack), because the ability's source need not still be current.

Shared trigger `Whenever you planeswalk here and whenever chaos ensues, for each opponent,
put a shy counter on up to one target creature they control. That creature becomes a
Coward in addition to its other types.`:
- This is one triggered ability with two trigger events. It is mandatory. "You" is the
  ability's controller (the planar controller).
- **"For each opponent"** means every player who is an opponent of the ability's controller
  (all other players in a multiplayer game; the single opponent in a two-player game).
  Eliminated players are not opponents. For each opponent independently, the controller
  chooses **up to one** target creature that opponent controls. "Up to one" means zero or
  one per opponent; the controller may decline for any opponent, and must decline for an
  opponent who controls no creatures. The targets are chosen when the trigger is put on the
  stack, not on resolution.
- On resolution, for each chosen target that is still a legal creature controlled by that
  opponent, put one **shy counter** on it and it **becomes a Coward in addition to its
  other types**. If a target is illegal (left the battlefield, changed controller,
  protection/shroud/hexproof, stopped being a creature), that opponent's portion does
  nothing; the other opponents' portions still apply. If every chosen target is illegal,
  the ability resolves and does nothing (it is not countered).
- The **shy counter** is a named counter with **no rules meaning**. It does not change P/T,
  does not grant abilities, and does not expire. It must be tracked per permanent, can
  accumulate (multiple shy counters on one creature are allowed and legal), and can be
  proliferated. It is distinct from `+1/+1` and loyalty counters.
- The **type change** is a separate part of the same instruction. "Becomes a Coward in
  addition to its other types" adds the creature type `Coward` without removing any
  existing types or supertypes. It is a continuous effect with **no stated duration**, so
  it lasts until the permanent leaves the battlefield (a new object if it returns) or the
  game ends; it does not wear off at end of turn. It is applied in the type-changing layer
  and must be visible to subtype checks (including the token's blocking restriction below
  and any other "Coward"/"Warrior" interactions).
- If the same creature is somehow targeted twice (not normally possible because each
  opponent controls different creatures), it would get two shy counters and remain a Coward;
  handle it as two independent one-shot effects.
- If the creature already has the Coward type, the type change is redundant but the counter
  is still placed.

Upkeep trigger `At the beginning of your upkeep, create a 2/2 red Warrior creature token
with haste and "Cowards can't block Warriors."`:
- This is a triggered ability of the plane, controlled by the planar controller. Because
  the planar controller is normally the active player, "your upkeep" is the active player's
  upkeep; it triggers at the beginning of that player's upkeep (normally once per turn).
  If planar control changes (the active player changes or the owner leaves), the ability is
  controlled by the new planar controller and triggers on that player's upkeep. The trigger
  goes on the stack and resolves normally. If the plane stops being current before
  resolution, the trigger still resolves.
- On resolution, create one token with the following characteristics: a **red** creature
  token with the subtype **Warrior**, power 2, toughness 2, keyword **haste**, and the
  static ability **"Cowards can't block Warriors."** It has no mana cost and mana value 0.
  It is a token, so it ceases to exist when it leaves the battlefield.
- **Haste** means it can attack and use `{T}` abilities on the turn it is created,
  ignoring summoning sickness. It does not otherwise change its characteristics.
- **"Cowards can't block Warriors"** is a static ability on the token. While the token is
  on the battlefield, it generates a continuous blocking restriction that applies to all
  creatures (not only the token): no creature with the **Coward** type can be declared as a
  blocker for an attacking creature with the **Warrior** type. This is a global restriction
  for as long as the ability exists (i.e., while the token is on the battlefield); multiple
  such tokens are redundant. It does not prevent Cowards from blocking non-Warriors, and it
  does not prevent non-Cowards from blocking Warriors. A creature that is both a Coward and
  a Warrior cannot block a Warrior (it is a Coward). Blocking restrictions are checked when
  blockers are declared; if a Coward is forced to block a Warrior by another effect, the
  restriction wins and it cannot block that Warrior (it may still block a different,
  non-Warrior attacker). If a Warrior has "must be blocked if able", a Coward cannot satisfy
  it.
- The token is not itself a Coward (it is only a Warrior). The Shy Town trigger can make
  opponents' creatures Cowards, and then the token's restriction prevents those Cowards from
  blocking the token (and any other Warrior).
- If the token leaves the battlefield, the restriction ends. If the token is copied, the
  copy has the same static ability; multiple copies are redundant. If the token loses all
  abilities (face down, etc.), the restriction ends.

Choices, seats and edge cases:
- **Human seat:** this needs a full Planechase UI (planar deck, current-plane card, planar
  die, roll button with escalating cost, chaos/planeswalker results, planeswalk animation)
  plus the two trigger prompts: a per-opponent "up to one" target picker for the
  counter/type change, and the upkeep token creation. The target picker must show only
  creatures controlled by each opponent, allow zero or one per opponent, and reject illegal
  choices. The token must be created with the exact red Warrior/haste/static profile, not a
  Spirit Soldier approximation.
- **Bot seat:** the bot must share the planar-controller and trigger machinery, choose zero
  or one target per opponent with the same legality helper, add shy counters and type
  changes through the same layer system, and create the same token. The bot must not treat
  the plane as a permanent or put it on its battlefield. The bot must also model the
  planar die and its escalating roll cost if it ever rolls; if that is out of scope for the
  bot, the trigger path must still work when the human rolls.
- Edges that must be decided and tested:
  - Initial plane reveal: no "planeswalk here" trigger.
  - Planeswalk to Shy Town: one "planeswalk here" trigger; the ability's controller is the
    planar controller; targets are chosen then.
  - Chaos roll while Shy Town is current: one chaos trigger; repeated chaos rolls produce
    repeated triggers.
  - Planeswalk away while a trigger is on the stack: the trigger still resolves.
  - Zero targets for one opponent, one target for another: only the chosen targets get
    counters/type changes.
  - A chosen creature leaves before resolution: that portion does nothing; other portions
    still apply.
  - Multiple shy counters accumulate; proliferate adds one to a permanent with a shy
    counter (the current proliferate code only increments a single numeric value and must be
    extended to typed counters).
  - Type change persists through end of turn and through untap; it ends only when the object
    leaves the battlefield (new object) or the game ends.
  - A creature made a Coward can no longer block any Warrior while a Warrior token with the
    restriction is on the battlefield; it can still block non-Warriors.
  - A creature that is both Coward and Warrior cannot block a Warrior.
  - The restriction is global, not per token; two tokens do not stack differently.
  - The token leaves: the restriction ends immediately; blocked/declared blocks already
    legal are not undone retroactively.
  - Haste lets the token attack the turn it is created; it can be declared as an attacker
    in the same turn.
  - The plane's abilities are controlled by the planar controller, not necessarily the owner;
    model control and ownership separately.
  - If the planar controller changes, the upkeep trigger follows the new controller.
  - `shy` counters have no intrinsic effect; do not merge them with the `counters` numeric
    field.

### Shared primitives needed

- **Existing to reuse:** the zone/command-zone model (as a starting namespace), token factory
  shape (must be generalised), the type line/card model, and the bot's deterministic seat
  model.
- **Missing:** the entire Planechase subsystem — plane card type, planar deck, current plane
  in the command zone, planar controller/ownership, planar die and escalating roll cost,
  planeswalk/chaos events, "planeswalk here"/"chaos ensues" trigger hooks, plane abilities
  functioning from the command zone; plus typed named counters (`shy`), indefinite
  type-changing continuous effects, global blocking restrictions, and a general token
  specification with a static ability.

---

## 4. Head of the Hunt

- **Name / id:** Head of the Hunt — `3ffe34d4-72f4-4562-a948-8909b9321e59` (HOB, rare, #75)
- **Cost / type:** `{2}{B}{B}` (mana value 4); Creature — Wolf; black
- **P/T:** 4/3
- **Keywords:** Flash
- **Oracle text:**

  ```
  Flash
  If a creature an opponent controls would die, exile it instead. When you do, create a 2/2 green Wolf creature token.
  ```

### What must be implemented

Characteristics and Flash:
- A black 4/3 Wolf creature with Flash. Flash is a static ability that lets the card be
  cast at instant timing (any time the controller has priority), in addition to normal
  creature timing. It is a creature spell with mana value 4 and can be countered normally.
  It enters the battlefield untapped with summoning sickness (no haste), so it cannot attack
  or use `{T}` abilities the turn it enters.
- Flash matters here because the replacement effect only works while Head of the Hunt is on
  the battlefield; the controller can flash it in before a creature dies to apply the
  replacement, but cannot flash it in after the death has already happened to retroactively
  exile the card.

Replacement effect `If a creature an opponent controls would die, exile it instead.`:
- This is a **static ability that generates a replacement effect**, not a triggered ability.
  It does not use the stack, cannot be responded to, and is mandatory (no "may").
- It applies to a creature controlled by an **opponent of Head's controller** (in
  multiplayer, any player other than Head's controller; teammates are not opponents) that
  **would die**. "Die" means "would be put into a graveyard from the battlefield" (rule
  700.4-style definition). It applies to destruction from lethal damage, sacrifice, 0
  toughness, the legend rule, and any other battlefield→graveyard move.
- It does **not** apply to a creature card put into a graveyard from anywhere other than the
  battlefield (mill, discard, resolving from the stack, etc.), and it does not apply to a
  permanent that is not a creature (a non-crewed Vehicle destroyed as an artifact does not
  "die").
- When it applies, the creature is exiled instead of being put into the graveyard. The
  creature therefore **does not die**: "whenever a creature dies" and "when this creature
  dies" abilities do not trigger for it. "Leaves the battlefield" and "is exiled" events do
  happen. This is a common source of bugs and must be tested explicitly.
- The replacement is not a target and does not care how the creature would die. It applies
  to each creature separately; a board wipe that would kill several opponents' creatures
  applies the replacement to each.
- If Head of the Hunt is not on the battlefield at the moment the creature would die, the
  replacement does not apply. If it is on the battlefield, it applies even if Head is
  tapped, attacking, or otherwise limited.
- **Replacement ordering:** if more than one replacement effect applies to the same
  "would die" event, the affected player (the controller of the creature, and for a
  commander the owner for the commander replacement) chooses the order in which they apply.
  Examples that must be handled:
  - Head's exile vs. another "exile instead of dying" effect: only one applies; the
    affected player chooses; only the applied one produces its result.
  - Head's exile vs. a commander replacement ("if a commander would be put into a graveyard
    or exile, its owner may put it into the command zone instead"): the owner may apply the
    commander replacement first (the commander goes to the command zone, Head never applies,
    no Wolf), or let Head replace the graveyard move with exile and then, if the owner
    chooses, apply the commander replacement to the resulting exile (the commander goes to
    the command zone instead of exile, so it was never exiled and Head's "When you do" does
    not trigger; no Wolf). If the owner declines the commander replacement, the commander is
    exiled and one Wolf is created. Only an outcome that actually exiles the commander
    produces a Wolf. This must be modelled as replacement-effect ordering, not as a
    hard-coded special case.
  - Head's exile vs. a "regenerate" or "return to the battlefield instead" effect: the
    affected player orders them; only the applied replacement resolves.
- If a creature would die but is instead exiled by a different effect, Head's replacement
  does not apply and its reflexive trigger does not happen.

Reflexive trigger `When you do, create a 2/2 green Wolf creature token.`:
- "When you do" is a **reflexive triggered ability** (rule 603.12-style): it triggers when
  the replacement effect actually exiles a creature. It is a separate triggered ability
  controlled by Head's controller, put on the stack after the current event/resolution
  finishes, and it can be responded to and countered like any triggered ability.
- The "you" is Head's controller; that player creates the token. The token is a green
  creature with the subtype Wolf, power 2, toughness 2, no abilities, no mana cost, mana
  value 0. It is a token and ceases to exist if it leaves the battlefield.
- It triggers once per creature exiled this way. If several creatures are exiled
  simultaneously, each exile produces its own reflexive trigger, so multiple Wolf tokens
  (not one token with a count). The triggers are put on the stack after the event that
  caused the exiles.
- If the reflexive trigger is countered, no token. If Head of the Hunt leaves the
  battlefield after the replacement but before the reflexive trigger resolves, the token is
  still created: the trigger is already on the stack and does not need its source.
- If the exiled creature was a token, it still counts: it was exiled (then ceases to exist
  as a state-based action), and the reflexive trigger still creates a Wolf. If the exiled
  creature was a commander and the command-zone replacement was applied instead, there is
  no exile by Head and no reflexive trigger.
- If multiple Head of the Hunts are on the battlefield, each applicable one is a separate
  replacement effect. Only the one(s) that actually apply exile and trigger. If two
  different players each control a Head and the dying creature is an opponent of both, the
  affected player chooses which replacement applies; only that Head's reflexive trigger
  fires. If the same player controls two Heads, both replacement effects are applicable but
  only one can apply to a single event; the affected player chooses which.
- "When you do" triggers on the exile, not on the death; a creature that is exiled instead
  of dying never "dies" and never triggers dies abilities. The Wolf is created by the
  reflexive trigger, not by the replacement itself.

Choices, seats and edge cases:
- **Human seat:** show the replacement effect as automatic (no prompt) and log the exile and
  the Wolf token; when a commander is involved, present the owner's command-zone choice as a
  replacement-order choice, not as an optional trigger. The Wolf token must be the real green
  2/2 Wolf, not a Spirit Soldier. Flash must be offered as an instant-speed cast option.
- **Bot seat:** the bot must apply the same replacement logic to the human's and other bots'
  creatures, use the same replacement-order policy (affected player chooses; for the bot,
  pick the choice that is rules-legal and consistent with its strategy), and create the same
  Wolf token. The bot must not treat "exiled instead" as a dies trigger, and must not create
  a Wolf when its replacement did not apply.
- Edges that must be decided and tested:
  - A creature an opponent controls is destroyed: exiled, no dies trigger, one Wolf.
  - Two opponents' creatures die simultaneously: two exiles, two Wolves.
  - A creature an opponent controls is exiled by another effect: no Head replacement, no
    Wolf.
  - A commander would die and its owner chooses the command zone: no exile by Head, no Wolf.
  - A commander would die and Head's exile applies, and the owner does not apply the
    command-zone replacement to the exile: the commander is exiled, one Wolf. If the owner
    applies the command-zone replacement to the exile, the commander goes to the command
    zone and was never exiled, so there is no Wolf — the order and choice must be modelled.
  - A token creature would die: exiled then ceases; one Wolf.
  - Head is flashed in after the creature has already died: no replacement, no Wolf.
  - Head leaves the battlefield before the creature would die: no replacement, no Wolf.
  - Head leaves before the reflexive trigger resolves: Wolf still created.
  - Two Heads controlled by different players: affected player chooses; only one Wolf.
  - A board wipe exiles several creatures: one reflexive trigger per creature.
  - A creature with indestructible dies to sacrifice: the replacement still applies (it
    would die from sacrifice); it is exiled, no dies trigger, one Wolf.
  - A non-creature permanent is destroyed: not a death, no replacement.
  - A creature card milled/discarded: not a death, no replacement.
  - The replacement effect applies to the human's creatures when a bot controls Head; and to
    bots' creatures when the human controls Head. Both seats must share the helper.

### Shared primitives needed

- **Existing to reuse:** `sendFromBattlefield` shows the commander→command-zone move but is
  not a replacement framework; zone model; `buildTokenCard` (must be generalised);
  `defendAgainst`/combat death plumbing.
- **Missing:** a replacement-effect framework with event matching, affected-player ordering,
  commander replacement interaction, "exile instead of dying" and the dies/leaves/exiled
  event distinction; reflexive triggered abilities ("when you do"); a general token
  specification for the green 2/2 Wolf; and Flash integrated into instant-speed casting.

---

## 5. Queen Brahne

- **Name / id:** Queen Brahne — `c38c98bb-74c9-460f-9997-ea5c5f922347` (FIN, uncommon,
  #149)
- **Cost / type:** `{2}{R}` (mana value 3); Legendary Creature — Human Noble; red
- **P/T:** 2/1
- **Keywords:** Prowess
- **Oracle text:**

  ```
  Prowess (Whenever you cast a noncreature spell, this creature gets +1/+1 until end of turn.)
  Whenever Queen Brahne attacks, create a 0/1 black Wizard creature token with "Whenever you cast a noncreature spell, this token deals 1 damage to each opponent."
  ```

### What must be implemented

Characteristics and Prowess:
- A legendary red 2/1 Human Noble with Prowess. Prowess is a triggered ability: **Whenever
  its controller casts a noncreature spell**, Queen Brahne gets +1/+1 until end of turn.
- It triggers on **cast**, per spell, not on resolution, and not for copies (copies are not
  cast). It triggers for any noncreature spell cast from any zone (hand, graveyard via
  flashback, exile, command zone) and whether or not its mana cost was paid. A spell that
  is a creature spell (even if it is also an artifact or enchantment) is not a noncreature
  spell and does not trigger. Lands are not cast and never trigger.
- The trigger is put on the stack **above the cast spell** and resolves before the spell
  (assuming no other responses). The pump happens even if the spell is later countered. If
  Queen Brahne is no longer on the battlefield when the trigger resolves, the pump cannot
  apply to it (the source object is gone); if it left and returned, the new object is not
  affected. If control of Queen Brahne changed after the trigger, the trigger's controller
  is fixed (the controller at trigger time), and the pump applies to Queen Brahne itself.
- Multiple Prowess triggers accumulate; each is a separate `+1/+1 until end of turn`
  continuous effect and they stack with each other, with counters and with other pumps. The
  pump ends at end of turn in the cleanup step. It is a layer-7c effect and must be
  evaluated on demand, not baked into the permanent's numeric counters.

Attack trigger `Whenever Queen Brahne attacks`:
- Triggers when Queen Brahne is **declared as an attacker** (the declare attackers step).
  It does not trigger if Queen Brahne is put onto the battlefield attacking without being
  declared (e.g., "enters the battlefield tapped and attacking"); "attacks" triggers require
  the declaration. It triggers once per combat in which it is declared, including additional
  combat phases.
- It triggers even if Queen Brahne is removed from combat or dies after being declared; the
  trigger is already on the stack. It creates one token on resolution. The token is created
  after attackers are declared, so it is not attacking and was not declared as an attacker.
- The token is a **0/1 black Wizard** creature with no mana cost and mana value 0, and the
  granted triggered ability: `Whenever you cast a noncreature spell, this token deals 1
  damage to each opponent.` The ability is part of the token's copiable characteristics; a
  copy of the token has it.

Granted token ability:
- It is a triggered ability of the token. "You" is the token's controller. It triggers
  whenever **that player** casts a noncreature spell (same cast gate as Prowess: per cast,
  not copies, creature spells excluded). It triggers independently of Queen Brahne's
  Prowess; both trigger on the same cast and are put on the stack in the order their
  controller chooses among simultaneous triggers.
- On resolution, the token deals 1 damage to **each opponent** (all opponents of the
  token's controller; not the controller). It is not targeted. Damage to each opponent is
  simultaneous. If the token has left the battlefield before the trigger resolves, the
  ability still resolves and deals the damage (using last-known information for the source
  where relevant); if the token's controller has no opponents, nothing happens. If an
  opponent has protection from the token's colour(s) (the token is black by default) or a
  damage-prevention/replacement effect, apply it. The damage source is the token; if the
  token is a copy with different colours, use the copy's colours.
- If the token is removed in response to the trigger, the trigger still resolves (it does
  not require the source to be on the battlefield). If the token's controller changes, the
  ability's controller is fixed at trigger time; "you" is the controller at that time.
- Multiple Wizard tokens each have the ability, so three tokens produce three separate
  triggers (three damage events) for one noncreature spell. Each deals 1 to each opponent.
- Damage triggers such as "whenever a source deals damage to a player" and life-total
  changes must be emitted; the damage is not life loss and is not combat damage.
- The token can be created and then a noncreature spell cast in the same turn; the token has
  summoning sickness but that does not affect triggered abilities. The token cannot attack
  the turn it is created (no haste) and can block only if untapped (it is a creature).

Choices, seats and edge cases:
- **Human seat:** Prowess must trigger and visually pump; the attack trigger must create the
  exact black 0/1 Wizard token with the granted ability, not a stand-in. The token's
  triggered ability must fire from the human's noncreature casts and deal 1 to each bot;
  the damage must not be redirected to a single opponent or treated as damage to a creature.
  The human's cast event must be the same event the bot uses.
- **Bot seat:** the bot must trigger its own Prowess on its noncreature spells, create the
  same token when Queen Brahne attacks, and have the token's ability deal 1 to each opponent
  (including the human) on the bot's noncreature casts. The bot must not hard-code Queen
  Brahne by name beyond recognizing the card; the trigger and token must flow through shared
  cast/token/damage helpers. The bot must handle multiple tokens and multiple triggers per
  cast.
- Edges that must be decided and tested:
  - Casting a noncreature spell with Queen Brahne on the battlefield: one Prowess trigger and
    one trigger per Wizard token; all go on the stack, then resolve.
  - Casting a creature spell: no Prowess and no token trigger.
  - Casting a spell that is both an artifact and a creature: creature spell, no trigger.
  - A copied noncreature spell: no cast, no trigger.
  - A noncreature spell cast without paying its mana cost: still cast, triggers.
  - Queen Brahne leaves before the Prowess trigger resolves: no pump (source gone).
  - Queen Brahne is put onto the battlefield attacking: no attack trigger.
  - Queen Brahne attacks in an extra combat phase: another token.
  - Multiple Wizard tokens: one damage trigger each per noncreature cast.
  - The token is destroyed before its trigger resolves: damage still dealt.
  - The token changes controller: the new controller's casts trigger it; the old controller's
    pending trigger still resolves for the old controller.
  - An opponent with protection from black: the black token's damage is prevented. (If the
    token is a copy with a different colour, use the copy's colour.)
  - Damage triggers and life-total changes are emitted correctly for each opponent.
  - `+1/+1` pumps from Prowess are until end of turn and separate from counters; multiple
    triggers stack; they do not persist.

### Shared primitives needed

- **Existing to reuse:** `xenagos.ts` is a model for an until-end-of-turn pump; the zone and
  token model; `getTargetingSpec` is not relevant (no targeting); `cardHasKeyword` for
  recognition only.
- **Missing:** a per-player "cast a noncreature spell" event (cast vs copy, any zone), a
  generic triggered-ability stack and APNAP ordering, a layer-7c pump with a duration, a
  general token factory that can attach a triggered ability to a token, and "each opponent"
  damage fan-out.

---

## 6. Dazzling Ramparts

- **Name / id:** Dazzling Ramparts — `ce43a2df-4305-4ab1-ae45-96cca597650e` (KTK,
  uncommon, #6)
- **Cost / type:** `{4}{W}` (mana value 5); Creature — Wall; white
- **P/T:** 0/7
- **Keywords:** Defender
- **Oracle text:**

  ```
  Defender
  {1}{W}, {T}: Tap target creature.
  ```

### What must be implemented

Characteristics and Defender:
- A white 0/7 Wall creature with Defender. Defender is a static ability: the creature
  **can't attack**. It can still block normally, use activated abilities, and be tapped,
  untapped, destroyed, etc. Defender does not prevent it from being declared as a blocker
  or from using its `{T}` ability.
- The Wall subtype is a creature subtype and can matter to other effects; expose it. The 0
  power means it deals no combat damage unless its power is modified.

Activated ability `{1}{W}, {T}: Tap target creature.`:
- This is an **activated ability**, not a mana ability. It uses the stack and can be
  responded to. Its costs are the mana `{1}{W}` and tapping Dazzling Ramparts (the source);
  both are paid as part of activation. It targets one creature.
- Timing: the controller may activate it any time they have priority, on any player's turn,
  including during combat. It is not restricted to sorcery timing. The source must be
  untapped at activation; the `{T}` cost is part of activation. If the source is tapped, the
  ability cannot be activated. If the source is a creature that entered this turn and has no
  haste, summoning sickness prevents the `{T}` activation; Dazzling Ramparts has no haste.
- The target is **any creature on the battlefield**, controlled by any player, including
  the source itself, the controller's other creatures, and opponents' creatures. It is not
  restricted to "you control" or to "attacking"/"blocking". It may be a creature that is
  already tapped; tapping an already-tapped permanent is a legal resolution and simply does
  nothing (it does not become tapped again and does not trigger "becomes tapped").
- The target may be a token or a land animated into a creature (current type matters, not
  printed type). A non-crewed Vehicle is not a creature and cannot be targeted. A permanent
  that is a creature only while a condition holds is targetable only while it is a creature.
- Target legality: apply shroud (can't be targeted at all), hexproof (can't be targeted by
  opponents of its controller), protection (the source is a white creature; protection from
  white or from creatures stops the targeting and also prevents the effect), and any
  "can't be targeted" effects. `equipment.ts`'s `getTargetLegality` handles only
  shroud/hexproof; it must be extended or a shared target layer must replace it.
- On resolution, tap the target if it is still a legal creature; tapping is the effect, not
  a cost. If the target is illegal (left the battlefield, stopped being a creature, gained
  protection/shroud/hexproof), the ability does not resolve (it is countered by game
  rules); the source stays tapped and the mana is spent. If the target is a creature that
  "can't be tapped" or is already tapped, the tap does nothing but the ability still
  resolves.
- If the source leaves the battlefield after activation, the ability still resolves (the
  source is not needed on resolution). If control of the source changes, the ability still
  resolves; its controller is fixed at activation.
- Tapping as an effect: tapping an attacking creature after attackers are declared does not
  remove it from combat; it remains attacking and will deal damage (unless it was already
  tapped before being declared and therefore couldn't attack). Tapping a blocking creature
  after blockers are declared does not remove it from combat; it remains blocking. Tapping a
  creature before the declare blockers step prevents it from being declared as a blocker
  (tapped creatures can't block). Tapping a creature before the declare attackers step
  prevents it from being declared as an attacker (unless it has vigilance? vigilance only
  prevents the attack from tapping it; it does not stop this effect). Tapping a creature
  with vigilance taps it normally.
- The ability can be activated repeatedly if the source is untapped each time (e.g.,
  untap effects). It can tap the same creature multiple times, but only the first tap (from
  untapped to tapped) is a state change.
- The `{1}{W}` mana must be paid from the controller's mana pool; if it can't be paid, the
  ability can't be activated. The source taps as part of the cost; this is not a mana
  ability, so it uses the stack and opponents may respond.

Choices, seats and edge cases:
- **Human seat:** offer the ability whenever the source is untapped, not summoning-sick, the
  controller has `{1}{W}`, and there is a legal creature target; open a target picker over
  all battlefield creatures; if the target is already tapped, the picker should still allow
  it (and log that nothing changes). Enforce the target legality layer and the source's tap
  cost. Do not allow activation if the source is tapped or summoning-sick.
- **Bot seat:** the bot must use the same ability, target selection and legality helper. It
  should tap the most useful creature (e.g., a potential blocker or attacker) and must not
  target a creature with shroud/hexproof/protection illegally. It must pay `{1}{W}` through
  the shared mana payment and tap the source. It must not activate if the source is tapped
  or summoning-sick.
- Edges that must be decided and tested:
  - Activate during the opponent's declare blockers step to tap a blocker before blocks:
    legal, but the opponent can respond.
  - Target an already-tapped creature: legal, no state change, no "becomes tapped" trigger.
  - Target a creature that gains shroud/hexproof/protection in response: fizzle.
  - Source is destroyed in response: the ability still resolves and taps the target.
  - Source is tapped in response (before activation? it's already tapped as a cost, so the
    cost is paid; a response cannot prevent the tap of the source because it is a cost).
  - Target is a creature with "can't be tapped": legal target, no effect.
  - Target is a creature with vigilance: it taps normally; vigilance does not prevent this.
  - Target is a token: legal.
  - Target is a land animated into a creature: legal while it is a creature.
  - Target is a non-crewed Vehicle: illegal.
  - Summoning sickness: the ability cannot be used the turn Dazzling Ramparts enters.
  - Defender does not stop the ability or blocking.
  - Tapping an attacker/blocker after declaration does not remove it from combat.

### Shared primitives needed

- **Existing to reuse:** `canActivateTapAbility` and `hasSummoningSickness` (source timing),
  `equipment.ts`'s `getTargetLegality` (shroud/hexproof shape, must be extended to
  protection), mana payment, the zone model, `canCreatureAttack`'s Defender check (for
  recognition).
- **Missing:** an activated-ability stack object with mana + tap cost, instant-speed
  activation, a shared target-legality layer over all creatures with protection/ward, a tap
  effect that respects "can't be tapped" and already-tapped, and tap/untap events. The bot
  currently has no activated-ability machinery outside hard-coded mana abilities.

---

## 7. Una Chin-Riley, Number One

- **Name / id:** Una Chin-Riley, Number One — `5585c90d-3fe7-41f4-9728-36b9410ecc53`
  (TRK, uncommon, #42)
- **Cost / type:** `{4}{W}` (mana value 5); Legendary Creature — Illyrian Officer; white
- **P/T:** 4/5
- **Keywords:** none
- **Oracle text:**

  ```
  Whenever you attack while creatures you control have total power 8 or greater, target attacking creature gets +2/+0 and gains first strike until end of turn.
  ```

### What must be implemented

Text and trigger form:
- The wording is the Star Trek templating of the **Formidable intervening-if** clause. It is
  equivalent to "Whenever you attack, if creatures you control have total power 8 or
  greater, ..." and is a triggered ability with an **intervening-if** condition (compare
  Sabertooth Outrider and Gimli's Reckless Might, which use the older "if" wording). The
  condition is checked **both** when the ability would trigger and again as it resolves. If
  it is false at trigger time, the ability does not trigger; if it is true at trigger time
  but false at resolution, the ability does nothing. It does not "wait" to trigger later in
  the same combat if the total power rises after attackers are declared.
- "Whenever you attack" is a **single trigger per combat**, not one per attacker. It triggers
  when its controller declares at least one attacker in the declare attackers step. If the
  controller attacks with zero creatures, there is no "you attack" event and no trigger. In
  additional combat phases, it triggers again.
- "You" is Una's controller (the controller of the source at trigger time). If Una is not on
  the battlefield when the attack is declared, no trigger.
- The condition "creatures you control have total power 8 or greater" uses all creatures
  that player controls, not just the attackers: attackers, non-attackers, tokens,
  face-down creatures (2/2), and creatures with characteristic-defining power. Compute each
  creature's **effective power** (printed + counters + continuous modifiers) and sum them.
  Use the **actual** power of each creature, including negative power (e.g., powers 4, 4 and
  -2 total 6), per the Formidable rulings; do not clamp each creature to 0. Non-creature
  permanents contribute 0. The total is checked after attackers are declared, so the
  attackers' current power counts.
- The trigger is mandatory. Its target is `target attacking creature` — **any** attacking
  creature, not only ones you control and not only your attackers. In normal play these are
  the active player's attackers; if another player's creature is somehow attacking in the
  same combat (special effects), it is a legal target. The target is chosen as the trigger
  is put on the stack. If there is no attacking creature at that moment, the ability cannot
  be put on the stack; if the target becomes illegal before resolution (left the
  battlefield, stopped being a creature, was removed from combat), the ability does nothing.
- On resolution (with the intervening-if still true), the target gets `+2/+0` and gains
  **first strike** until end of turn. Both are continuous effects with an until-end-of-turn
  duration. The power boost is a layer-7c modification; first strike is a layer-6 keyword
  grant. If the target already has first strike, the grant is redundant. If it has double
  strike, it already has first strike; the grant is redundant.

First strike:
- First strike creates an additional combat damage step. Creatures with first strike (and
  double strike) assign and deal combat damage in the first strike damage step; creatures
  without first strike do not. Then the normal combat damage step happens for creatures
  without first strike and for double strike (which deals again). Damage assignment, lethal
  damage, deathtouch, trample, lifelink and state-based actions all apply per step.
- If the target gains first strike and its blocker does not, the target deals damage first;
  if that kills the blocker, the blocker never deals damage in the normal step (it is dead).
  If both have first strike, both deal damage simultaneously in the first step. If the
  blocker has first strike and the target did not before the grant, the target would
  normally take damage first; after the grant both are in the first step.
- The grant must be visible to the combat layer before the first strike damage step, and it
  must persist through both steps until end of turn.

Choices, seats and edge cases:
- **Human seat:** after declaring attackers, evaluate the condition and, if true, show the
  trigger with a target picker over all attacking creatures (normally the human's own
  attackers). If the condition is false, do not show it. After targeting, recheck the
  condition on resolution; if it has fallen below 8, fizzle. Apply the pump and first strike
  visibly. The total-power calculation must include non-attacking creatures, tokens,
  face-down creatures and negative powers.
- **Bot seat:** the bot must trigger on its own attack declaration, evaluate total power
  with the shared helper, choose a legal attacking target (usually its best attacker), and
  apply `+2/+0` and first strike through the same layer helpers. It must recheck the
  condition on resolution. It must not trigger if the condition is false at declaration, and
  must not use a per-creature "attacks" trigger.
- Edges that must be decided and tested:
  - Total power exactly 8: condition true.
  - Total power 7: no trigger.
  - Total power 8 at declaration, drops to 7 in response (e.g., a creature dies): the
    ability fizzles (no pump, no first strike).
  - Total power includes non-attacking creatures and tokens.
  - Negative power reduces the total (4 + 4 + -2 = 6): no trigger.
  - Face-down creatures count as 2/2.
  - A creature with a characteristic-defining `*` power uses its current computed power.
  - The trigger is once per combat, even with many attackers.
  - Additional combat phases produce another trigger.
  - Una is not on the battlefield at declaration: no trigger.
  - Una enters after attackers are declared: no trigger (the event has passed).
  - The target is removed from combat in response: the target is illegal; the ability
    fizzles.
  - The target leaves the battlefield: fizzle.
  - The target gains first strike; combat uses two damage steps correctly; a first-strike
    blocker kills it before the normal step.
  - The target already has first strike/double strike: redundant, no error.
  - `+2/+0` stacks with other pumps and counters, and ends at end of turn.

### Shared primitives needed

- **Existing to reuse:** `rhonas.ts` for the effective-power input pattern and the
  `Formidable` recognition idea, but **not** its greatest-single-creature/`max(0, …)`
  behaviour; `xenagos.ts` for pump resolution; `cardHasKeyword` for first-strike recognition
  only.
- **Missing:** an attack-declaration event (once per combat) distinct from per-creature
  attack triggers; an intervening-if trigger with a resolution recheck; a total-power
  computation over all controlled creatures including negative powers; a layer-7c `+2/+0`
  pump and a layer-6 first-strike grant with until-end-of-turn duration; first strike/combat
  damage steps; and targeting any attacking creature.

---

## 8. Rankle's Prank

- **Name / id:** Rankle's Prank — `e8a9bdcf-160a-48c9-9750-778c910b805d` (WOE, rare, #102)
- **Cost / type:** `{2}{B}{B}` (mana value 4); Sorcery; black
- **P/T:** none
- **Keywords:** none
- **Oracle text:**

  ```
  Choose one or more —
  • Each player discards two cards.
  • Each player loses 4 life.
  • Each player sacrifices two creatures of their choice.
  ```

### What must be implemented

Casting and modes:
- A black sorcery with mana value 4. Cast only at sorcery timing: the controller's main
  phase, with an empty stack. It can be countered normally. It has no targets, so it can be
  cast even when there are no cards to discard, no life to lose and no creatures to
  sacrifice; modes that do nothing still resolve.
- It is a **modal spell** with "Choose one or more". As part of casting, the controller
  chooses **at least one and up to all three** modes; the same mode cannot be chosen twice.
  There is no additional cost to choose more modes (unlike escalate/spree). The modes are
  fixed as the spell is cast and cannot be changed later. A copy of the spell copies the
  mode choice; the copy's controller cannot choose different modes.
- The modes are separate instructions and are performed **in the order printed**: first
  discard, then life loss, then sacrifice. This order matters for triggers and replacement
  effects and must not be rearranged.
- "Each player" means the caster and every other player still in the game (both players in
  a two-player game; all non-eliminated players in multiplayer). The caster is included in
  every chosen mode: the caster discards, loses life and sacrifices too. Do not skip the
  caster.

Mode 1 — `Each player discards two cards.`:
- Each player chooses two cards from their hand (or all the cards in their hand if fewer
  than two) and discards them. All players' discards happen as one simultaneous event; each
  player makes their choice, with choices made in APNAP order, and the discards occur
  simultaneously. A player with zero cards discards nothing. A player with one card discards
  that one (they cannot "choose" to discard zero when they have cards to discard).
- Discarding is a game action, not a cost. Effects that replace discarding (e.g., "if you
  would discard a card, exile it instead") apply. Discard triggers ("whenever you discard a
  card", "whenever an opponent discards") wait until the whole spell finishes resolving and
  are then put on the stack. The caster also discards.

Mode 2 — `Each player loses 4 life.`:
- Each player loses 4 life simultaneously. This is **life loss, not damage**: damage
  prevention does not apply; effects that replace or prevent life loss do. Life-loss
  triggers ("whenever a player loses life", "whenever you lose life") wait until the spell
  finishes resolving. If a player's life total reaches 0 or less, state-based actions are
  checked only after the whole spell resolves, so the remaining modes still happen first.
- The caster loses 4 life too. In multiplayer, every player loses 4. Eliminated players are
  not players and are skipped.

Mode 3 — `Each player sacrifices two creatures of their choice.`:
- Each player chooses two creatures they control (or all their creatures if fewer than two)
  and sacrifices them. "Of their choice" means each player chooses for themselves; the
  caster does not choose opponents' sacrifices. All sacrifices happen simultaneously; each
  player makes their choices in APNAP order, then the sacrifices occur. A player with zero
  creatures sacrifices none. A player with one creature sacrifices that one (they cannot
  choose to sacrifice zero if they control a creature).
- Sacrifice is not destruction: indestructible does not prevent it, regeneration does not
  prevent it, and protection does not prevent it. It is a real battlefield→graveyard move
  unless a replacement sends it elsewhere. It triggers "dies", "leaves the battlefield" and
  "whenever you sacrifice" abilities. A commander that is sacrificed may be moved to the
  command zone by its owner's commander replacement instead of the graveyard; it was still
  sacrificed.
- If a player controls creatures that "can't be sacrificed", they cannot choose those; they
  choose legal creatures. If all their creatures can't be sacrificed, they sacrifice none.
- Replacement effects for sacrificing (e.g., "if you would sacrifice a permanent, ...")
  apply.

Resolution timing:
- The spell resolves mode by mode in printed order. Triggered abilities that fire during
  resolution are not put on the stack until the spell has finished resolving (they wait).
  State-based actions (life 0, 0 toughness, commander damage, legend rule, token cleanup)
  are checked after the spell finishes resolving, not between modes. Therefore:
  - a player who reaches 0 life in mode 2 still performs mode 3's sacrifice before leaving
    the game;
  - a creature that would die from the discard? (discarding doesn't kill creatures) etc.
  - all discards, all life loss and all sacrifices complete before any SBA is applied.
- If the spell is countered, none of the modes resolve. If a mode's instruction is
  impossible for a player, that player does as much as possible (discard all they have,
  sacrifice all they have, lose the life).
- The spell has no targets, so hexproof/protection/shroud are irrelevant to casting or
  resolution. The controller chooses modes only; there are no target choices.

Choices, seats and edge cases:
- **Human seat:** present the mode picker with at least one and up to all three modes; the
  human must also make the caster's own discard/sacrifice choices for the chosen modes, and
  each bot makes its own choices through the shared resolver. Show the effects in printed
  order and do not apply SBAs until all modes are done. The caster losing life/discarding/
  sacrificing must not be skipped. Simultaneous discards/sacrifices must be atomic.
- **Bot seat:** the bot must choose modes consistently (at least one; usually all three when
  profitable), use the same per-player discard/life/sacrifice helpers, choose its own
  discards and sacrifices with the same legality checks, and apply all modes in order
  without mid-resolution SBAs. The bot must also resolve the human's choices when the human
  casts it, and the human must resolve the bot's choices when the bot casts it; the same
  code path must serve both.
- Edges that must be decided and tested:
  - Choose all three modes: discard, lose 4 life, sacrifice two — in that order, all before
    SBAs.
  - Choose one mode only: only that mode happens.
  - Choose two modes: no duplicates, in printed order.
  - A player with fewer than two cards/creatures: discards/sacrifices all they have.
  - A player with zero cards/creatures: does nothing for that mode.
  - The caster is affected by every chosen mode.
  - A player at 3 life loses 4 and still sacrifices in mode 3 before SBAs; then loses the
    game.
  - A player at 0 life from mode 2 with a "you don't lose the game" effect remains and still
    sacrifices.
  - A commander sacrificed: commander replacement to the command zone is applied (owner's
    choice); it was still sacrificed.
  - Indestructible creatures are still sacrificed.
  - "Can't be sacrificed" creatures are skipped; if all are unsacrificable, none.
  - Discard/life/sacrifice triggers wait until the whole spell resolves, then go on the
    stack in APNAP order.
  - A copy of the spell keeps the chosen modes; the copy's controller performs all "each
    player" instructions (including the copy's controller) — note the copy is not cast, so
    cast triggers do not fire.
  - The spell is countered: nothing happens.
  - In multiplayer, every non-eliminated player is included; eliminated players are not.
  - No targets, so the spell can be cast with an empty board/hand.

### Shared primitives needed

- **Existing to reuse:** mana payment and sorcery-timing checks (`canPlayCardNow`), the
  zone/hand/graveyard/battlefield model, and the bot's per-seat state.
- **Missing:** a modal-spell mode chooser ("choose one or more", no duplicates, fixed at
  cast, copied with the spell); an "each player" instruction executor with simultaneous
  choices and APNAP ordering; discard and sacrifice helpers with replacement effects;
  life-loss events; and a resolution/SBA boundary that defers triggered abilities and SBAs
  until the whole spell resolves.

---

## 9. Goblin Spelunkers

- **Name / id:** Goblin Spelunkers — `6c3889c5-3321-486c-b03c-8607f2393a75` (RAV, common,
  #128)
- **Cost / type:** `{2}{R}` (mana value 3); Creature — Goblin Warrior; red
- **P/T:** 2/2
- **Keywords:** Landwalk (Mountainwalk)
- **Oracle text:**

  ```
  Mountainwalk (This creature can't be blocked as long as defending player controls a Mountain.)
  ```

### What must be implemented

Characteristics and the keyword:
- A red 2/2 Goblin Warrior with **mountainwalk**, a variant of the landwalk keyword
  ability. Landwalk is a **static ability** that affects blocking; it does not use the stack
  and does not affect attacking, damage or targeting.
- The rule: this creature **can't be blocked** as long as the defending player controls a
  Mountain. It is an absolute "can't be blocked" condition while true: no creature can be
  declared as a blocker for it, regardless of that creature's abilities (flying, reach,
  "can block any number of creatures", etc.), unless a specific effect says it can block as
  though the creature didn't have landwalk.
- "Defending player": if the creature is attacking a player, that player. If it is attacking
  a planeswalker, the planeswalker's controller. If it is attacking a battle, the battle's
  protector/controller as defined by the rules. Resolve this per attacker and per combat;
  do not assume the active player's opponent is always the defending player in multiplayer.
- "Controls a Mountain": the defending player controls at least one **land with the
  Mountain subtype**. The subtype check must use current types (layer 4), not the printed
  type line:
  - basic `Mountain` and snow-covered `Mountain` count;
  - nonbasic lands with the Mountain subtype (e.g., a dual land with "Land — Mountain
    Forest") count;
  - a land creature with the Mountain subtype counts (it is a land);
  - a non-land permanent with the Mountain subtype does not count (the rule requires a
    land);
  - a face-down permanent has no types (only creature) and is not a land, so it does not
    count;
  - a phased-out Mountain is treated as not existing and does not count;
  - the Mountain may be tapped or untapped; that does not matter.
- Timing: the condition is checked when blockers are declared (the declare blockers step).
  If the defending player controls a Mountain at that moment, the creature can't be
  declared as blocked. If the Mountain enters after blockers are declared, the block is not
  undone. If the Mountain leaves before blockers are declared, the creature can be blocked
  normally. If the creature gains/loses mountainwalk before blockers are declared, use its
  current abilities.
- Effects that say "creatures with [landwalk] can be blocked as though they didn't have
  [landwalk]" (and similar "can block as though" effects) override this evasion; the shared
  combat layer must support that modifier rather than hard-coding "Mountain ⇒ unblockable".
- The ability is not "flying"; it does not restrict what the creature can block and does not
  interact with reach. A creature with both flying and mountainwalk can be blocked only by a
  creature that can block a flyer (flying/reach) and only if the defending player does not
  control a Mountain; if the defender controls a Mountain, it cannot be blocked at all by
  normal means.
- The creature can still block normally (mountainwalk is an evasion ability for attacking,
  not a restriction on blocking). It can be targeted, destroyed, etc.

Choices, seats and edge cases:
- **Human seat:** when the human attacks with Goblin Spelunkers, the blocker UI must consult
  the shared landwalk check for each attacker and each defending player, and must not offer
  it as blockable when the defending player controls a Mountain. The check must use current
  land subtypes, include nonbasic Mountains, land creatures and tokens, exclude face-down and
  phased-out permanents, and respect "can block as though" effects.
- **Bot seat:** the bot must not declare blockers against a mountainwalk attacker when the
  defending player controls a Mountain; it must use the same defending-player resolution and
  subtype check. Conversely, the bot's Goblin Spelunkers must be unblockable against a human
  who controls a Mountain, and the bot's blocking decisions must reflect that. Today the bot
  has no landwalk check at all and the human cannot block bot attackers, so both paths are
  missing.
- Edges that must be decided and tested:
  - Defending player controls a basic Mountain: unblockable.
  - Defending player controls a nonbasic land with the Mountain subtype: unblockable.
  - Defending player controls a Mountain creature token: it is a land? Only if the token is
    also a land; a creature token with the Mountain subtype but not the land type does not
    count. A land creature token with Mountain counts.
  - Defending player controls no Mountain: blockable normally.
  - Mountain enters after blockers declared: the block stands.
  - Mountain leaves before blockers declared: blockable.
  - The attacker loses mountainwalk before blockers: blockable.
  - Attacking a planeswalker: the defending player is the planeswalker's controller; check
    that player's Mountains.
  - Phased-out Mountain: does not count.
  - Face-down permanent: does not count (not a land).
  - "Can block as though it didn't have landwalk": the evasion is ignored.
  - Multiple attackers: each attacker's evasion is checked independently; a Mountain makes
    all mountainwalk attackers unblockable, not all attackers.
  - The creature's other evasion (flying, fear, etc.) combines with landwalk; the most
    restrictive applicable rule wins.
  - The creature can block normally.

### Shared primitives needed

- **Existing to reuse:** the combat/blocker plumbing in `defendAgainst` (blocker selection)
  and the subtype/type-line data; `isPermanentCard`/zone model.
- **Missing:** a landwalk keyword implementation (at least `mountainwalk`/`landwalk` and a
  table of variants), current-subtype lookup for "controls a Mountain", defending-player
  resolution per attacker (player/planeswalker/battle), a "can't be blocked" evasion check
  at declare blockers, a "can block as though" override, and a human blocking UI that shares
  the combat layer with the bot.

---

## 10. Pileated Provisioner

- **Name / id:** Pileated Provisioner — `ae442cd6-c4df-4aad-9b1d-ccd936c5ec96` (BLB,
  common, #25)
- **Cost / type:** `{4}{W}` (mana value 5); Creature — Bird Scout; white
- **P/T:** 3/4
- **Keywords:** Flying
- **Oracle text:**

  ```
  Flying
  When this creature enters, put a +1/+1 counter on target creature you control without flying.
  ```

### What must be implemented

Characteristics and Flying:
- A white 3/4 Bird Scout with Flying. Flying is a static evasion ability:
  - It **can't be blocked** except by creatures with flying or reach (or effects that allow a
    creature to block as though it had flying).
  - It can **block** any creature (flying does not restrict what a flyer can block); a
    flyer can block ground creatures and other flyers.
  - Reach creatures can block flyers. Flying creatures can block flyers. A creature with
    both is redundant.
  - The block check is made at the declare blockers step using the blocker's current
    abilities (a creature that gains flying/reach before blockers can block; one that loses
    it cannot). Once a creature is blocked, gaining flying does not undo the block.
  - Flying combines with other evasion/restriction abilities; apply all of them.
- The ETB trigger requires a real cast/entry; if the creature spell is countered, it never
  enters and the trigger never happens. It enters with summoning sickness (no haste), so it
  cannot attack or use `{T}` abilities the turn it enters, but Flying still applies for
  blocking on later turns.

ETB trigger `When this creature enters, put a +1/+1 counter on target creature you control
without flying.`:
- It is a mandatory triggered ability that triggers when Pileated Provisioner enters the
  battlefield. It goes on the stack after entry. It targets exactly one creature the
  controller controls that **does not have flying** at the time the target is chosen.
- The target must be a creature (on the battlefield) controlled by the trigger's controller.
  "Without flying" is a characteristic restriction: creatures with flying, and creatures
  that have flying through a static/continuous effect (including granted flying), are not
  legal targets. A creature with reach but no flying is legal. A creature that has lost
  flying (e.g., via a continuous effect) is legal.
- Pileated Provisioner itself has flying (it prints Flying), so it is **not** a legal target
  for its own trigger unless it somehow lost flying before the trigger is put on the stack
  (the trigger is put on the stack immediately after entry, before any player receives
  priority, so a normal game cannot remove its flying in time; only a pre-existing continuous
  effect that removes flying could make it legal).
- If the controller controls no creature without flying when the trigger would be put on the
  stack, the ability has no legal target and is simply not put on the stack (it does not
  wait or trigger later). If the controller controls at least one legal creature, the
  controller must choose one (the ability is not optional).
- On resolution, recheck the target: it must still be a creature controlled by the trigger's
  controller and must still be "without flying" (target legality is rechecked at resolution
  under 608.2b-style rules; confirm against the current CR). If the target gained flying in
  response, it is no longer a legal target for "without flying" and the ability does nothing
  (the target is illegal). If the target left the battlefield, changed controller, stopped
  being a creature, or gained protection/shroud/hexproof, it is illegal and the ability does
  nothing. If it is still legal, put one `+1/+1` counter on it.
- The counter is a typed, permanent `+1/+1` counter (not a pump), applied in the layer
  system.
- The trigger is put on the stack after the creature enters and can be responded to; the
  controller chooses the target as the trigger is put on the stack. If the target becomes
  illegal, the ability fizzles; it does not retarget.

Choices, seats and edge cases:
- **Human seat:** on entry, if a legal target exists, open a target picker filtered to
  creatures the human controls **without flying**; exclude the Provisioner itself (it has
  flying) and any other flyer/reach? Reach is allowed. If no legal target, do not prompt.
  On resolution recheck the restriction and apply the typed counter. Flying must be enforced
  in the human blocking UI and when the human attacks into a bot's flyers/reach blockers.
- **Bot seat:** the bot must trigger its own ETB, choose a legal non-flying creature it
  controls (or none if none), and apply the same counter. It must respect flying when
  blocking/attacking: it cannot block a flyer without flying/reach, and its own flyers can
  be blocked only by flyers/reach. The bot must recheck the target on resolution and must
  not add the counter if the target gained flying. Both seats must share the flying and
  counter helpers.
- Edges that must be decided and tested:
  - Enter with a non-flying creature: counter placed.
  - Enter with only flyers (including itself): no legal target, no trigger.
  - Enter with a reach creature but no flying: legal target, counter placed.
  - Target gains flying in response: illegal on resolution, no counter.
  - Target leaves the battlefield in response: fizzle, no counter.
  - Target changes controller in response: illegal ("you control"), no counter (or decide
    the control-at-targeting reading consistently; use the shared targeting rule).
  - Target gains protection/shroud/hexproof in response: illegal, no counter.
  - The Provisioner is blinked and re-enters: a new object, a new ETB trigger.
  - The Provisioner is cast and countered: no entry, no trigger.
  - Flying blocking: a non-flying, non-reach creature cannot block the Provisioner; a
    flyer/reach can; the Provisioner can block ground creatures and flyers.
  - Granted flying/reach before blockers changes block legality; granted flying after a
    block does not undo it.
  - Multiple Provisioners: each ETB triggers separately.
  - The counter is `+1/+1` and persists; it is not a pump until end of turn.
  - The trigger is not optional; the controller must choose a legal target if one exists.

### Shared primitives needed

- **Existing to reuse:** `getEffectiveCreaturePower` and the counter field (must become
  typed), `cardHasKeyword` (flying recognition only), `battlefield-entries.ts` as an ETB
  trigger pattern (not a general ETB system), the zone/entry model.
- **Missing:** enforced flying/reach block legality in both seats and the human blocker UI;
  a general ETB trigger system; a targeting layer with characteristic filters (`without
  flying`), control filters and resolution rechecks; a typed `+1/+1` counter; and a shared
  combat layer so flying, reach and first strike are not ad hoc.
