# Batch 12, slice 10 — rules audit (data rows 1191–1200)

Read-only audit. No application code, ledger row, parser, test or catalog file was
changed. The only file produced is this one. Each section records what 100% rules
support would require for the human tabletop seat (**H**) and the bot seat (**B**). An
audit is not an implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1191–1200 excluding
  the header (batch 12, slice 10; CSV lines 1192–1201). Exactly these ten rows, no
  neighbours. All ten rows carry `batch = 12` and `status = pending` at audit time.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, color
  identity, P/T, loyalty, rarity, set, collector number and keywords were read from
  that table by `scryfall_id`. All ten resolved to exactly one row; no duplicates, no
  misses. Every `scryfall_id` below is reproduced verbatim from the CSV/catalog row.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver for every ability, choice, target, payment and
  timing gate. A divergence is a rules bug even when it produces plausible play.
- **Status note:** `pending` in the ledger only means no complete verification is
  recorded. It does not imply the card is unsupported, and an audit does not imply it
  is supported. All ten rows stay `pending` after this file.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 1191 | 12 | Stenchskipper | `c376fd5f-596a-4208-b173-0b2e5165f2e9` | MOR 79, rare |
| 1192 | 12 | Ty Lee, Chi Blocker | `308cc687-9cb2-4e3a-98db-c5ba2a7da115` | TLA 76, rare |
| 1193 | 12 | Jace's Bloomburrow | `af7799ce-03d9-4dbe-8851-97b31e640993` | OUNK 20261104, common |
| 1194 | 12 | Silverbluff Bridge | `8f14540a-479f-4a3c-8e5b-f482caf48451` | EOC 180, common |
| 1195 | 12 | Orochi Leafcaller | `f6c39031-1c49-4c1e-83df-66c3795ddc72` | CHK 234, common |
| 1196 | 12 | Shower of Coals | `b1e623a8-145e-4649-b2cc-d3bb8a93f0f3` | ODY 221, uncommon |
| 1197 | 12 | Tyrranax Atrocity | `157cf43c-f7f2-4362-bfc8-11682e94b747` | ONE 188, common |
| 1198 | 12 | Muddle the Mixture | `e69d760c-48fb-4e7f-8611-547b0c22928c` | RVR 50, uncommon |
| 1199 | 12 | Icewrought Sentry | `859419d3-cd15-4362-98b3-a7ff98e29692` | WOE 55, uncommon |
| 1200 | 12 | Tifa, Martial Artist | `31513afc-329c-4913-8fcd-945c39ec82b2` | FIC 6, mythic |

## Catalog gaps and special-format caveats (recorded, not worked around)

- The `cards` table stores one row per printing with a single `oracle_text`,
  `type_line`, `mana_cost`, `cmc`, `power`, `toughness`, `loyalty`, `colors`,
  `color_identity` and `keywords`. It has **no** fields for layout, planar deck or
  plane metadata, counter kinds, graveyard-scan bookkeeping, linked abilities, linked
  costs, face-down state, attack targets, blocking state, marked damage, attachment or
  duration data.
- **Jace's Bloomburrow is a Plane** (`type_line: Plane — Bloomburrow`, no mana cost,
  `cmc` 0, set `OUNK`, "Black Lotus Unknown Planechase"). It is not a normal permanent
  and is never cast; Planes live in the planar deck and the current plane is managed by
  the Planechase rules (planar controller, planar die, "chaos ensues"). The catalog
  holds no planar-deck or plane state, and the current layers have no plane zone at
  all. The card must not be silently treated as a normal permanent or a no-op. Its
  "bites" is a Bloomburrow keyword action defined by reminder text ("It deals damage
  equal to its power to that creature"), not by a catalog field.
- **Silverbluff Bridge is an Artifact Land** with no mana cost and no color. It is
  played as a land (one per turn, not cast), enters tapped, and has Indestructible and a
  `{T}` mana ability that chooses between `{U}` and `{R}`. The catalog records the
  keyword `Indestructible` but no land-play or mana-ability object.
- **Threshold** on Shower of Coals is an ability word whose condition ("seven or more
  cards in your graveyard") is checked when the spell resolves, not when it is cast;
  the catalog has no threshold field and no graveyard-count primitive is consulted by
  the parser.
- **Toxic** on Tyrranax Atrocity, **Transmute** on Muddle the Mixture, **Melee** on Tifa
  and **Prowess** on Ty Lee appear in the `keywords` column, but keyword presence is
  only a text match today; nothing enforces poison counters, the hand-only transmute
  ability, the opponent-attacked count, or the noncreature-spell trigger.
- These are all ordinary printings except the Plane. If a format-legality or
  planar-deck gate excludes a card, that exclusion must be explicit; a silent no-op
  when the card is dealt into a game is a rules bug.

## Shared primitive inventory (what exists today)

Observed in this tree. "Existing" means reusable as-is, "Partial" means a card- or
seat-specific approximation, "Missing" must be built once and shared. Every claim below
was read from the current tree, not assumed.

- `resources/js/lib/mtgRules.ts` (901 lines)
  - `parseManaCostDetailed` parses generic, the five colors, `{C}`, `{X}` (sets `hasX`
    but never chooses or spends X), ordinary hybrid pairs (solved with
    `solveHybridExact`), two-brid (`{2/W}` folded into generic) and Phyrexian (`{W/P}`
    counted as one colored pip). There is no alternative cost, no additional cost, no
    convoke/cycling payment hook and no cost-modifier application.
  - `canPayMana` / `spendMana` / `trySpendMana` spend a parsed printed cost from a
    `ManaPool` by totals/colors. They do not model tapping creatures, discarding cards,
    sacrificing permanents, removing counters or paying life as costs.
  - `getTapAbilityMana` scans a line of the form `{T}: Add ...` and returns a
    `Partial<ManaPool>`. For an "or" choice it deliberately keeps **only the first
    symbol** ("An 'or' choice cannot be resolved without the player"), and it returns
    `{}` for "Add one mana of any color" because there is no symbol to parse. It does
    not match a cost that is not `{T}`.
  - `cardHasKeyword` is a case-insensitive text/keyword-column matcher. It answers
    "does the text mention this word", not "what is this permanent's current ability
    set" and not "is this keyword enforced".
  - `getEffectiveCreaturePower(card, counters)` = parsed printed integer + one scalar
    `counters`, floored at 0. `*` parses to 0. There is no typed counter store, no layer
    system, no continuous "until end of turn" modifier list and no last-known
    information.
  - `isInstantSpeed` / `isPermanentCard` / `isEquipment` / `isPlaneswalker` / `isTreasure`
    split on `//` and use the front face. `isPlaneswalker` is a classifier only.
  - `getTargetingSpec` expresses only destroy/exile/bounce/fixed-damage for instants and
    sorceries. It cannot express "any target", "up to three targets", "target player",
    "target instant or sorcery spell", "target creature an opponent controls", or
    multiple distinct targets.
  - `parsePhaseTriggers` recognises upkeep/end-step sentences and extracts only fixed
    draw/life/scry/proliferate. It is display-only, is never put on the stack, and does
    not extract "if you control no Goblins".
  - `parseCardEffects` is a text tagger, not a resolver: draw, gain/lose life, scry,
    surveil, tutor, create_token, proliferate, destroy/exile/bounce and counter_spell.
    It is zone-, trigger-, duration-, mode- and source-blind and scans the whole Oracle
    text.
  - `entersTappedInfo` regex-detects "enters tapped"; `hasSummoningSickness` (creatures
    only, Haste-aware); `canCreatureAttack` (tapped/Defender/summoning sickness);
    `canActivateTapAbility`; `doesAttackTapCard` (Vigilance-aware). These are hints,
    not a timing/combat engine.
- `resources/js/lib/cardRules/` — narrow, name-gated mana and card modules:
  `fixed-mana` (Sol Ring, Llanowar Elves, Elvish Mystic, Fyndhorn Elves),
  `filtered-mana` (Gruul Signet, Talisman of Impulse), `chosen-mana` (Arcane Signet,
  Fellwar Stone, Birds of Paradise; supports "any color" but requires `{T}` and is
  name-gated), `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`, `trigger-stack`.
  - `filtered-mana` and `chosen-mana` explicitly leave land mana, arbitrary names,
    mana-cost (rather than `{T}`) abilities and conditional/scaling output unsupported.
  - `trigger-stack` models `PendingTrigger` / `StackEntry` / APNAP ordering, and
    explicitly does **not** model targets, intervening-if rechecks, copies, delayed
    triggers, replacement effects or the mana-ability stack exemption. It is not wired
    into either seat.
  - `equipment` prices an Equip cost and only keyword grants; `land-search` models a
    basic-land search and leaves the shuffle to the caller.
- `resources/js/pages/Tables/Show.tsx` (3862 lines)
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `CardInstance` = `{ uid, card, finish, tapped, counters, summoningSick? }`; the one
    scalar `counters` is reused for +1/+1 counters and planeswalker loyalty.
  - `getInitialBattlefieldCounters` only initialises planeswalker loyalty; it ignores
    "enters with N +1/+1 counters" text.
  - Player state carries a scalar `poison` number and the UI shows it with a `>= 10`
    danger state; `adjustOpponent`/`adjustCounter`/`adjustLoyalty` are manual sandbox
    helpers and return early in `strictRules`. Nothing in the effect pipeline produces
    poison counters (no toxic/infect), and there is no poison-counter replacement or
    trigger path.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (on the caster only),
    `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate` and targeted
    destroy/exile/bounce/damage. Damage in `applyEffectsBatch` subtracts life from the
    first opponent; a separate `pendingTarget` UI applies one manually chosen permanent
    for the narrow `getTargetingSpec` actions. That path is single-target and has no
    multi-target, any-target, player-target, per-target partial fizzle or condition at
    resolution.
  - `buildTokenCard` builds only a Treasure artifact and a white 1/1 Spirit Soldier.
  - `sacrificeTreasureForMana` and `sacrificeForLandSearch` exist; there is no general
    sacrifice resolver.
  - `untapAll` is a manual sandbox button; there is no untap-STEP restriction model and
    no "doesn't untap" continuous effect.
  - Combat is attack-only: `attackingUids` plus one `selectedCombatTarget` opponent.
    There is **no declared-blocker state**, no blocking-creature identity, no
    planeswalker/battle attack target, no attack-target reselection, no first-strike
    damage step, no trample enforcement and no power-comparison blocking restriction.
  - No layer system, no continuous-effect object, no "until end of turn" duration, no
    "as long as you control" duration, no Aura/attachment model, no modal-spell
    selection, no additional/alternative costs, no extra combat phase, no legend-rule
    SBA and no counterspell targeting of spells on the stack beyond the tag.
- `resources/js/lib/botEngine.ts` (1270 lines)
  - `OpponentState` has `library`, `hand`, `graveyard`, `exile`, `command`,
    `battlefield` (`BotPermanent { key, tapped, sick, counters }`), `life`, `poison`,
    `commanderDamage`, `floatingMana`. `poison` is checked at 10 for elimination, but
    nothing adds poison.
  - `botPower`/`botToughness` = parsed integer + scalar `counters`.
  - The bot plays from a fixed `CATALOG` of bot cards, not arbitrary catalog rows; its
    spells are reduced to `draw | ramp | removal | burn`. Combat is the aggregate
    `defendAgainst` heuristic (flying + lifelink only). There is no stack, priority,
    triggered-ability machinery, typed counters, layers, modal spells, alternate or
    additional costs, extra combat phases, land mana of any color, or player-targeted
    damage beyond the tag.
- `src/game/mod.rs` (473 lines) — experimental Rust rules core, explicitly "not yet
  connected to persisted tables or the user interface". `CardDefinition` is only
  `BasicLand`, `VanillaCreature` and `Unsupported`; `Command` is only `PlayLand`,
  `TapLand`, `CastCreature`, `PassPriority`; `Game` has players, a `Vec<StackSpell>`,
  priority and consecutive passes. It has no triggered abilities, no continuous
  effects, no counters, no keywords, no combat, no targeting and no sacrifice. Every
  card in this slice arrives as `Unsupported` in the Rust core.

## Slice-level missing primitives (shared by both seats)

- **Triggered-ability engine with events and the stack.** APNAP ordering exists only as
  an unwired helper. Needed cards: Stenchskipper (end step + intervening-if), Ty Lee
  (ETB, prowess), Jace's Bloomburrow (linked ETB bite, chaos), Icewrought Sentry
  (attack, reflexive, tap-event), Tifa (melee, combat-damage), and the death/damage
  events behind the others.
- **Intervening-if recheck and control snapshots.** Stenchskipper's "if you control no
  Goblins" is checked at trigger and again at resolution; Ty Lee's lock is "for as long
  as you control Ty Lee"; several triggers capture "you" at trigger time.
- **Continuous-effect / layer system.** Source, affected objects, layer, timestamp,
  duration ("until end of turn", "as long as you control …") and recomputation.
  Needed: prowess (+1/+1, layer 7c), melee (+1/+1, 7c), Icewrought (+2/+1, 7c), Ty Lee's
  "doesn't untap" restriction, Jace's base-P/T set (layer 7b), and keyword grants
  (flying, vigilance, haste, indestructible, toxic).
- **Typed counter store per permanent and player.** One scalar `counters` today.
  Poison exists as one integer per player with a 10-loss check but no producer,
  replacement or trigger path; +1/+1 and loyalty share one field. Needed by Tyrranax
  (poison) and any counter interaction with the pumps.
- **Keyword-action and keyword engine.** Enforced flying (evasion/blocking), vigilance
  (attack does not tap, can block), haste, indestructible, flash timing, toxic, prowess,
  melee, threshold and "bites". These are not enforceable from `cardHasKeyword`.
- **Combat model with real attackers, blockers and attack targets.** Declared blockers,
  blocking-creature identity, attack target (player/planeswalker/battle), current-power
  comparisons ("can't be blocked by creatures with lesser power"), combat damage
  events, first-strike/regular steps and double strike, trample, and combat-damage
  triggers that count opponents attacked. Needed by Jace's static, Tyrranax (toxic),
  Icewrought (vigilance/pump) and Tifa (melee + extra combat).
- **Mana-ability model.** A generic object for mana abilities with arbitrary costs
  (`{G}`, `{T}`), a color choice ("any color", "{U} or {R}"), the mana-ability stack
  exemption, the summoning-sickness gate only when a `{T}` cost is on a creature, and
  land mana. The existing `fixed-mana`/`filtered-mana`/`chosen-mana` modules are
  name-gated and incomplete for this slice.
- **Additional/optional cost plumbing on casts.** Jace's plane grants "you may pay
  `{3}`" to every creature spell and links the payment to a delayed ETB trigger. There
  is no additional-cost field, no linked ability and no "if you paid" marker carried
  from casting to entry.
- **Multi-target spell engine.** "up to three targets", distinct targets, per-target
  legality, simultaneous damage and partial fizzle. Shower of Coals needs it; the
  current targeting path is single-target and permanent-only.
- **Spell-on-stack targeting.** Muddle the Mixture counters an instant or sorcery
  spell, not a permanent; there is no spell-target/type check on the stack.
- **Library search by mana value with fail-to-find.** Muddle's transmute searches for a
  card with the same mana value; `land-search` models only basic lands.
- **Sacrifice and untap restrictions.** A general sacrifice resolver (Stenchskipper) and
  a real untap-step pipeline with "doesn't untap" effects (Ty Lee). `untapAll` is a
  sandbox button.
- **Turn-structure modification.** Tifa's "there is an additional combat phase after
  this phase" has no representation in either seat's phase loop.
- **Legend rule.** Ty Lee and Tifa are legendary; no legend-rule SBA exists.
- **Planechase framework.** Plane zone, planar deck, planar controller, planar die and
  chaos triggers for Jace's Bloomburrow. Nothing exists.

---

## 1191. Stenchskipper

- **scryfall_id:** `c376fd5f-596a-4208-b173-0b2e5165f2e9`
- **Name:** Stenchskipper (MOR 79, rare; Morningtide)
- **Cost / CMC:** `{3}{B}` / 4
- **Type line:** Creature — Elemental
- **Colors / identity:** black / `B`
- **P/T:** 6/5
- **Keywords (catalog):** Flying
- **Oracle text:**

  > Flying
  > At the beginning of the end step, if you control no Goblins, sacrifice this creature.

### What must be implemented

1. **Flying enforcement.** Stenchskipper can be blocked only by creatures with flying or
   reach, and it can block only creatures with flying (or be blocked by reach). Flying
   must affect the declare-blockers legality check, not merely be a text flag.
2. **End-step trigger on every end step.** "At the beginning of the end step" triggers
   at the beginning of **each player's** end step, not just its controller's. It is a
   triggered ability: it goes on the stack, can be responded to, and can be countered
   (e.g., Stifle). It triggers once per end step.
3. **Intervening-if, checked twice.** "if you control no Goblins" is an intervening
   "if" clause (CR 603.4). The ability triggers only if the ability's controller
   controls no Goblins at the moment the end step begins, and it checks the condition
   **again** when it resolves. If a Goblin is gained in response (for example a
   surprise Goblin at instant speed), the ability is removed from the stack and does
   nothing. If the controller controls a Goblin at the beginning of the end step, no
   trigger is created at all.
   - "You" is the controller of the ability, captured when it triggers. If
     Stenchskipper changes controller after triggering, the original controller still
     controls the trigger and checks their own Goblins.
4. **Goblin control check.** "Goblins" means Goblin permanents the ability's controller
   controls (normally creatures, including tokens). A changeling has every creature
   type, so it is a Goblin. Type-changing and animating effects must be honoured; a
   Goblin that is not currently a creature is still a Goblin permanent. Control is
   checked at trigger and resolution.
5. **Sacrifice as an effect.** If the trigger resolves and the condition still holds,
   the ability's controller sacrifices Stenchskipper. This is not a destruction and not
   a cost:
   - Indestructible does not prevent sacrifice; "can't be sacrificed" effects do.
   - The sacrifice happens as the trigger resolves, after responses.
   - If Stenchskipper has left the battlefield, or no longer exists as that object, the
     sacrifice does nothing.
   - If Stenchskipper changed controller before resolution, the ability's controller no
     longer controls it and cannot sacrifice a permanent they do not control; the
     ability does nothing.
   - "If it would be sacrificed, exile it instead" and similar replacements apply.
6. **No other trigger source.** The ability does not trigger on leaving the
   battlefield, on upkeep, or at the end of combat; only at the beginning of an end
   step. Extra end steps (extra turns) produce extra triggers.

### Choices the seats must expose (H / B)

- **H:** whether to keep a Goblin on the battlefield (or flash one in) so the trigger
  never fires or the intervening-if fails at resolution; whether to respond to the
  trigger; whether to sacrifice Stenchskipper voluntarily before the end step.
- **B:** must use the same end-step trigger, the same two Goblin checks, and the same
  sacrifice resolver. It must not sacrifice on its own end step only, must not skip the
  opponent's end steps, and must not treat a Goblin gained in response as irrelevant.
- Neither seat may sacrifice without rechecking the intervening condition, or sacrifice
  a Stenchskipper it does not control.

### Edge cases

- A Goblin is on the battlefield at the beginning of the end step: no trigger.
- No Goblin at the beginning of the end step: trigger; if still none at resolution,
  sacrifice.
- No Goblin at trigger, then a Goblin is flashed in before resolution: the intervening
  if is false; no sacrifice.
- No Goblin at trigger, then a Goblin token is created before resolution: same, no
  sacrifice.
- The trigger is Stifled: no sacrifice.
- Stenchskipper is destroyed in response: it is gone; nothing to sacrifice.
- Stenchskipper changes controller before resolution: the original controller's
  trigger cannot sacrifice a permanent they no longer control; nothing happens.
- It is an opponent's end step and its controller controls no Goblins: it still
  triggers and is sacrificed.
- A changeling controlled by its controller counts as a Goblin.
- A Goblin permanent that is not a creature (e.g., an animated artifact that lost the
  creature type but kept Goblin, if possible) still counts.
- Two Stenchskippers: each has its own trigger and its own Goblin count check.
- The sacrifice is replaced by exile: it is exiled instead.
- "Can't be sacrificed" while the trigger resolves: the sacrifice is skipped.
- The controller has a Goblin but it is phased out: phased-out permanents are treated
  as not on the battlefield, so it does not count.

### Shared primitives needed

- **[existing]** `cardHasKeyword` can find Flying; `hasSummoningSickness`/
  `canCreatureAttack` are incidental; `enterTappedInfo` is not relevant.
- **[new]** End-step trigger with an intervening-if that is rechecked at resolution.
- **[new]** Creature-type/type-query engine (Goblin, changeling, type changes).
- **[new]** General sacrifice resolver with replacement handling.
- **[new]** Control snapshot for the trigger's "you".
- **[new]** Flying enforcement in the blocking model.

---

## 1192. Ty Lee, Chi Blocker

- **scryfall_id:** `308cc687-9cb2-4e3a-98db-c5ba2a7da115`
- **Name:** Ty Lee, Chi Blocker (TLA 76, rare; Avatar: The Last Airbender)
- **Cost / CMC:** `{2}{U}` / 3
- **Type line:** Legendary Creature — Human Performer Ally
- **Colors / identity:** blue / `U`
- **P/T:** 2/1
- **Keywords (catalog):** Prowess, Flash
- **Oracle text:**

  > Flash
  > Prowess (Whenever you cast a noncreature spell, this creature gets +1/+1 until end of turn.)
  > When Ty Lee enters, tap up to one target creature. It doesn't untap during its controller's untap step for as long as you control Ty Lee.

### What must be implemented

1. **Flash.** Ty Lee can be cast any time its controller has priority, on any turn,
   including during combat and in response to sorcery-speed plays. It is a creature
   spell; it uses the stack and can be countered. This is what lets the ETB lock be used
   at instant speed.
2. **Prowess (triggered ability).** Whenever Ty Lee's controller casts a noncreature
   spell, Ty Lee gets +1/+1 until end of turn.
   - It triggers on the **cast**, not on resolution, and triggers even if the spell is
     later countered. One trigger per noncreature spell, including your own instants,
     sorceries, artifacts, enchantments, planeswalkers and battles.
   - It does not trigger for creature spells.
   - The bonus is a layer 7c continuous modification with duration "until end of turn";
     multiple triggers stack. It is not a +1/+1 counter and cannot be proliferated.
   - The +1/+1 survives Ty Lee leaving the battlefield (the trigger's effect has its own
     duration); it does not require the source to remain.
3. **Enter-the-battlefield trigger.** "When Ty Lee enters, tap up to one target
   creature." The trigger goes on the stack after entry and can be responded to.
   - "Up to one" means zero or one target. The target may be any creature, any
     controller, including Ty Lee herself.
   - Targets are chosen when the trigger is put on the stack and rechecked on
     resolution. With exactly one chosen target, if it is illegal on resolution the
     whole ability is removed from the stack: no tap and no untap lock.
   - The tap is an effect, not a cost and not targeting by the Aura-style rules; it is
     not stopped by hexproof/shroud/protection except that those restrict choosing the
     target in the first place. "Can't become tapped" prevents it.
   - Tapping an attacking creature does not remove it from combat.
4. **The "doesn't untap" lock.** "It doesn't untap during its controller's untap step
   for as long as you control Ty Lee."
   - It is a continuous effect created by the ETB trigger, applying to the targeted
     creature object for the duration "as long as [the ability's controller] controls
     Ty Lee".
   - It prevents only the untap **step**; other untap effects ("untap target creature")
     still untap it. It is not "can't become untapped".
   - It applies even if the creature was already tapped when targeted.
   - It ends immediately if the ability's controller loses control of Ty Lee, if Ty Lee
     leaves the battlefield, or if the locked creature leaves the battlefield (a new
     object is not the locked object).
   - If the locked creature changes controller, it still fails to untap during its new
     controller's untap step while the same player controls Ty Lee.
   - If Ty Lee changes controller, the ability's controller no longer controls Ty Lee, so
     the lock ends. If the original controller later regains control of Ty Lee, the
     effect does not restart.
   - If Ty Lee is blinked, the old object's lock ends and the new entry makes a new ETB
     with a new lock.
5. **Legend rule.** Ty Lee is legendary. If a player controls two or more legendary
   permanents named Ty Lee, that player chooses one to keep and the others go to the
   graveyard as a state-based action.

### Choices the seats must expose (H / B)

- **H:** when to flash Ty Lee in; whether to tap an opponent's key creature, a blocker,
  or a creature to enable the lock; whether to target Ty Lee herself; how to use
  prowess with instant-speed noncreature spells.
- **B:** must use the same flash window, the same up-to-one target legality, the same
  lock with its "as long as you control Ty Lee" duration, and the same prowess trigger.
  It must not model the tap as permanent removal, and must not forget that a later
  untap effect frees the creature.
- Neither seat may apply a bot-only "stunned for N turns" shortcut, lock a creature
  without keeping Ty Lee, or pump on a creature spell (prowess is noncreature only).

### Edge cases

- Zero targets chosen: the ability resolves doing nothing.
- The target leaves or becomes illegal before resolution: the ability is removed; no tap
  and no lock.
- The target is already tapped: tap is a no-op, but the untap lock still applies.
- The target is Ty Lee herself: she gets locked while her controller controls her.
- Ty Lee leaves or changes controller before the end of the turn: the lock ends and the
  creature untaps normally in its next untap step.
- The locked creature is untapped by an effect: it untaps; the lock only suppresses the
  untap step.
- Ty Lee is blinked: new object; the old lock ends; the new ETB triggers again.
- A second Ty Lee enters under the same controller: legend rule applies; the lock from
  the first entry ends when that object leaves, but the second entry creates its own
  lock if it targets.
- Prowess triggers on an instant cast in response to removal: Ty Lee gets +1/+1 before
  the removal resolves; if she survives, the bonus lasts until end of turn.
- Prowess triggers even if the noncreature spell is countered.
- Two prowess triggers in one turn: +2/+2 until end of turn.
- The +1/+1 from prowess still applies after Ty Lee dies.
- The targeted creature is a token: legal; the lock applies; if it leaves, the lock
  ends.
- The targeted creature has hexproof/shroud: it cannot be chosen; the ability resolves
  with no target.

### Shared primitives needed

- **[existing]** `isInstantSpeed` sees Flash; `cardHasKeyword` finds Prowess/Flash;
  `canActivateTapAbility`/`doesAttackTapCard` are incidental.
- **[new]** Flash timing windows.
- **[new]** Prowess trigger (noncreature-cast event) with layer 7c pump and an
  end-of-turn duration.
- **[new]** Up-to-one-target triggered ability with resolution-time target legality.
- **[new]** Tap-as-effect.
- **[new]** Continuous "doesn't untap during the untap step" restriction with an
  "as long as you control <source>" duration and control-change handling.
- **[new]** Legend rule state-based action.

---

## 1193. Jace's Bloomburrow

- **scryfall_id:** `af7799ce-03d9-4dbe-8851-97b31e640993`
- **Name:** Jace's Bloomburrow (OUNK 20261104, common; Black Lotus Unknown Planechase)
- **Cost / CMC:** none / 0 (Plane; never cast)
- **Type line:** Plane — Bloomburrow
- **Colors / identity:** none / none
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Creatures you control with power 4 or greater can't be blocked by creatures with lesser power.
  > As an additional cost to cast creature spells, you may pay {3}. If you do, when that creature enters, it bites target creature an opponent controls. (It deals damage equal to its power to that creature.)
  > Whenever chaos ensues, each creature your opponents control has base power and toughness 1/1 until end of turn.

### What must be implemented

1. **Plane card and Planeschase state.** Jace's Bloomburrow is a Plane, not a normal
   permanent and not a castable card.
   - It lives in the planar deck; the current plane is managed by the Planechase rules
     (the planar controller is normally the active player, with a defined handoff).
   - It is revealed/set as the current plane; it is not a permanent on the battlefield
     for effects that target or count permanents, and it is not cast (no mana cost).
   - The planar die has faces blank, planeswalk and chaos; "Whenever chaos ensues"
     triggers when the die shows chaos.
   - Planes can be replaced by planeswalking; the old plane leaves and the new one
     becomes current.
   - None of this exists in the catalog or either seat; it must be an explicit plane
     zone and planar-deck model, or the card is simply unsupported rather than silently
     played as a permanent.
2. **Static evasion ability.** "Creatures you control with power 4 or greater can't be
   blocked by creatures with lesser power."
   - "You" is the plane's controller (planar controller).
   - It is a blocking **restriction**, not a cost or trigger. A potential blocker with
     power strictly less than the attacking creature's power cannot be declared as a
     blocker for it.
   - It applies to any creature the planar controller controls with current power 4 or
     greater. The check uses current power at the time blockers are declared (counters,
     pumps, layer effects).
   - If the attacker's power drops below 4 before blockers are declared, the restriction
     does not apply. A blocker with power equal to or greater than the attacker's power
     is unaffected.
3. **Optional additional cost on every creature spell.**
   "As an additional cost to cast creature spells, you may pay {3}. If you do, when that
   creature enters, it bites target creature an opponent controls."
   - This is a game-wide static ability of the plane. It grants an optional additional
     cost to **every** creature spell, for every player (the plane's abilities apply to
     the whole game, not just its controller).
   - The caster chooses whether to pay `{3}` while casting; the payment is an additional
     cost, so it is paid even if the creature spell is later countered and cannot be
     paid later.
   - "If you do" links the payment to a delayed/reflexive enter-the-battlefield trigger
     for **that** creature: when that creature enters, it bites target creature an
     opponent controls. The trigger is linked to the permanent object created by that
     spell; if it never enters, there is no trigger.
   - "Bites" is a keyword action: the entering creature deals damage equal to its power
     to the target creature. The target is chosen when the trigger is put on the stack
     and must be a creature an opponent of the creature's controller controls; if no
     legal target exists, the trigger is not put on the stack (the cost is already
     spent).
   - The damage is noncombat damage from the entering creature, equal to its power as
     the trigger resolves (use last-known information if the source has left). It can be
     prevented; deathtouch/lifelink/infect on the source apply.
4. **Chaos ability.** "Whenever chaos ensues, each creature your opponents control has
   base power and toughness 1/1 until end of turn."
   - "Whenever chaos ensues" is a triggered ability of the current plane, controlled by
     the planar controller; it uses the stack and can be responded to.
   - On resolution, each creature an opponent of the planar controller controls has base
     power and toughness 1/1 until end of turn. This is a layer 7b base-P/T setting, not
     a pump and not a counter. It applies to creatures currently controlled by those
     opponents and to such creatures that enter later during the duration.
   - It changes only base P/T; types, abilities, colors, counters and other
     modifications remain. Counters and other layer 7c effects are applied after the
     base set.
   - Multiple chaos resolutions are redundant (base is already 1/1).

### Choices the seats must expose (H / B)

- **H:** whether and when to roll the planar die (planeswalk vs. chaos), whether to pay
  the `{3}` additional cost on each creature spell, which opposing creature the entering
  creature bites, and how to use the evasion restriction.
- **B:** must use the same planar-controller identity, the same power-comparison
  blocking restriction, the same optional additional cost and linked ETB bite, and the
  same base-P/T chaos effect. The bot must not treat the plane as a castable permanent,
  hardcode "unblockable" for a fixed set of creatures, or apply the bitten damage as a
  flat number.
- Neither seat may pay the additional cost after the creature is on the battlefield,
  apply the chaos effect as a pump, or count the plane as a permanent.

### Edge cases

- The plane is not a permanent: "destroy target permanent", "exile target permanent" and
  permanent counts do not touch it; it changes only through the planar rules.
- The current plane changes: Jace's static abilities stop applying; the chaos trigger
  belongs to the plane that was current when chaos ensued.
- Creature spell with insufficient mana for the `{3}`: the caster simply does not pay
  the additional cost; the creature still resolves.
- The additional cost is paid, then the creature spell is countered: no creature, no
  bite, the `{3}` is spent.
- The creature enters, but there is no opposing creature: the bite trigger has no legal
  target and is not put on the stack; the `{3}` is wasted.
- The bite target becomes illegal in response: the trigger is removed; no damage.
- The biting creature leaves before the bite resolves: the trigger still resolves; use
  last-known power for the damage.
- The biting creature has deathtouch: the bite damage is lethal.
- Attacker has power 4+; potential blocker has power 3: cannot block. Power 4: can block
  (not "lesser"). Power 5: can block.
- Attacker's power is 3 at declare blockers: the restriction does not apply.
- Attacker's power is 7 when blockers are declared: blockers with power 6 or less cannot
  block.
- The blocker's power changes after it is declared: blocking legality was already
  established; the restriction is checked when blockers are declared.
- Chaos with no opposing creatures: nothing happens.
- Chaos, then a creature enters later this turn: it is also base 1/1.
- Base 1/1 plus a +1/+1 counter: 2/2.
- Base 1/1 plus a later "base power and toughness X/X" effect: layer/timestamp order
  applies.
- Two chaos resolutions in one turn: still base 1/1.

### Shared primitives needed

- **[new]** Planechase framework: plane zone, planar deck, planar controller, planar
  die, planeswalk and chaos events.
- **[new]** Game-wide static ability granting an optional additional cost to a class of
  spells, with a payment flag carried to a linked ETB trigger for the resulting
  permanent.
- **[new]** "Bites" keyword action (damage equal to the source's power; noncombat
  damage; last-known information).
- **[new]** Layer 7b base power/toughness setting with an "until end of turn" duration
  that also covers later-entering objects.
- **[new]** Blocking restriction based on a power comparison at declare-blockers time.
- **[partial]** `cardHasKeyword` is not needed; `parseCardEffects` would mis-tag the bite
  as a flat damage and ignore the additional cost.

---

## 1194. Silverbluff Bridge

- **scryfall_id:** `8f14540a-479f-4a3c-8e5b-f482caf48451`
- **Name:** Silverbluff Bridge (EOC 180, common; Edge of Eternities Commander)
- **Cost / CMC:** none / 0 (land; played, not cast)
- **Type line:** Artifact Land
- **Colors / identity:** none (colorless permanent) / `R,U`
- **P/T:** none
- **Keywords (catalog):** Indestructible
- **Oracle text:**

  > This land enters tapped.
  > Indestructible
  > {T}: Add {U} or {R}.

### What must be implemented

1. **Artifact land and land play.** Silverbluff Bridge is a land and an artifact. It is
   played as a land (normally one per turn, during the controller's main phase with an
   empty stack), not cast and not countered. It has no mana cost and no color.
   - It is not a basic land and has no basic land types, so "search your library for a
     basic land" and "search for an Island" effects cannot find it by type.
   - It is not a colored permanent; its color identity `R,U` matters only for
     deck-building/commander legality, not for its battlefield color.
2. **Enters tapped (replacement).** "This land enters tapped" is a replacement effect
   on how it enters the battlefield. It applies on every entry path (land play, "put
   onto the battlefield", reanimation of an artifact-land) and does not use the stack.
   - If another effect also modifies how it enters ("enters untapped", "enters tapped
     or untapped"), replacement effects apply in the normal order and the controller
     follows the applicable result.
   - It can be untapped afterwards normally.
3. **Indestructible (static).** It cannot be destroyed by "destroy" effects (artifact or
   land removal) and lethal damage does not destroy it.
   - It can still be sacrificed, exiled, returned to hand/library, or put into a
     graveyard by a state-based action if it somehow has 0 toughness while animated.
   - Indestructible is not "can't be sacrificed".
   - If an effect says "destroy target artifact or land", it is a legal target but the
     destruction does nothing.
4. **Mana ability "{T}: Add {U} or {R}".** It is a mana ability: it does not use the
   stack, cannot be responded to, and is activated by tapping the land as the cost.
   - The controller chooses `{U}` or `{R}` on activation; it produces exactly one mana
     of the chosen color. It cannot produce colorless and cannot produce both.
   - Because the permanent is not a creature, summoning sickness does not apply and it
     can be used the turn it enters (after it is untapped; it enters tapped).
   - If it becomes a creature (animated), the `{T}` ability becomes subject to CR 302.6:
     it cannot be activated unless the permanent has been controlled since the turn
     began or has haste.
   - The mana is unrestricted and can be spent on any cost.
5. **No other abilities.** It has no enters-the-battlefield trigger beyond the tapped
   replacement, and no sacrifice or color-changing ability.

### Choices the seats must expose (H / B)

- **H:** which color to produce on each activation (blue vs. red), when to tap it, and
  whether to hold it up for an instant; whether to play it on a turn where the tapped
  entry is a cost.
- **B:** must use the same entered-tapped replacement, the same indestructible handling
  (never let a "destroy" remove it), and the same U/R choice driven by the shared mana
  evaluator. The bot must not treat it as a basic land, a colored permanent, or a source
  of both colors at once.
- Neither seat may use it as `{U}{R}` from one activation, skip the tapped entry, or let
  artifact/land destruction remove it.

### Edge cases

- Played normally: enters tapped.
- Put onto the battlefield by an effect: still enters tapped unless that effect or
  another replacement says otherwise.
- "Enters untapped" replacement: the applicable replacement determines the result;
  handle timestamp/order.
- "Destroy target artifact": legal target, no effect (indestructible).
- "Destroy target land": legal target, no effect (indestructible).
- Lethal damage while animated: damage is marked but it is not destroyed; if its
  toughness is 0, the state-based action still puts it into the graveyard.
- Sacrifice, exile, bounce: all work.
- Animated and summoning sick: its `{T}` mana ability cannot be activated (CR 302.6).
- Animated and controlled since turn start: the `{T}` ability can be activated.
- It produces U or R, one at a time; not C, not both.
- It has no basic land type: "search for an Island" cannot find it even though it can
  produce U.
- Two Bridges: each is a separate land drop and mana source.
- It does not have an ETB trigger; the tapped entry is a replacement, not a trigger.

### Shared primitives needed

- **[existing]** `entersTappedInfo` regex-detects "enters tapped" (a hint only);
  `getTapAbilityMana` matches `{T}: Add {U} or {R}` but deliberately keeps only the first
  symbol (U), so it is a partial approximation, not support; `isPermanentCard` is a
  classifier.
- **[new]** Artifact-land / land-play model and basic-land-type checks.
- **[new]** Enters-tapped replacement effect.
- **[new]** Indestructible enforcement in destruction and damage handling.
- **[new]** Generic mana-ability object with a `{T}` cost and an "or" color choice, plus
  the creature-only summoning-sickness gate.
- **[new]** (or extend `filtered-mana` beyond its name gate) an `{U}`-or-`{R}` choice;
  the current module is fixed to Gruul Signet and Talisman of Impulse.

---

## 1195. Orochi Leafcaller

- **scryfall_id:** `f6c39031-1c49-4c1e-83df-66c3795ddc72`
- **Name:** Orochi Leafcaller (CHK 234, common; Champions of Kamigawa)
- **Cost / CMC:** `{G}` / 1
- **Type line:** Creature — Snake Shaman
- **Colors / identity:** green / `G`
- **P/T:** 1/1
- **Keywords (catalog):** none
- **Oracle text:**

  > {G}: Add one mana of any color.

### What must be implemented

1. **Mana ability with a mana cost, not a tap cost.** "{G}: Add one mana of any color"
   is a mana ability: it does not use the stack, cannot be responded to, and can be
   activated any time its controller has priority or while paying a cost.
   - The cost is `{G}`, **not** `{T}`. Summoning sickness is therefore irrelevant: the
     ability can be activated the turn Orochi Leafcaller enters and even while it is
     tapped.
   - It can be activated repeatedly in the same turn as long as `{G}` can be paid each
     time; it does not limit itself.
   - Paying `{G}` uses the normal mana-pool rules; the produced mana is added to the
     pool and empties at the end of the step/phase.
2. **"Any color" choice.** On activation the controller chooses one of the five colors
   (`W`, `U`, `B`, `R`, `G`). It cannot produce colorless. The produced mana is
   unrestricted and can be spent on any cost, including costs of a color other than
   green.
3. **Activation legality.** It can be activated only if `{G}` can actually be paid (from
   the pool or by activating other mana abilities). It cannot be activated for a
   different cost. If the ability is removed from the permanent, it cannot be activated.
4. **No tap / no stack.** Because it is a mana ability, it cannot be countered and does
   not give opponents a priority window. It also does not tap the creature and does not
   care about summoning sickness or the creature being tapped.
5. **Permanent type/ability changes.** If the permanent stops being a creature but keeps
   the ability, the ability still works (no `{T}` gate). If it loses all abilities, the
   ability is gone.

### Choices the seats must expose (H / B)

- **H:** which of the five colors to produce on each activation, given the hand and the
  floating pool; when to hold up green mana for this ability versus spending it.
- **B:** must use the same cost check (`{G}`), the same five-color choice, and the same
  no-stack mana-ability timing. It must not require the creature to be untapped, must
  not impose summoning sickness, must not restrict output to green, and must not treat
  it as commander-identity or filtered mana.
- Neither seat may tap it as a cost, produce colorless, or produce more than one mana.

### Edge cases

- Enters this turn and is summoning sick: still usable (no `{T}` cost).
- Already tapped: still usable.
- Only `{G}` available: usable. No `{G}`: not usable.
- Produce `{W}`, `{U}`, `{B}`, `{R}` or `{G}`; never `{C}`.
- Activate while casting a spell to pay its cost: legal (mana ability).
- Activate multiple times in one turn: legal if each `{G}` is paid.
- The ability is a mana ability: it cannot be Stifled or countered.
- An opponent cannot respond to the mana production before it is used.
- The creature is a token copy: same ability.
- The permanent loses all abilities: no ability.
- The permanent is tapped by an attack: still usable (no tap cost).
- Mana produced is unrestricted; it can pay a blue or red cost.
- The creature is not a creature (type change) but keeps the ability: still usable,
  because there is no `{T}` cost and no summoning-sickness gate.

### Shared primitives needed

- **[existing]** `chosen-mana` supports "any color" but only for named cards and only
  with a `{T}` cost; `parseManaCostDetailed` can read `{G}`; `getTapAbilityMana` does
  not match a non-`{T}` cost and returns `{}` for "any color".
- **[new]** Generic mana-ability object whose cost is a mana cost (possibly plus other
  costs), with a free color choice.
- **[new]** Mana-ability stack exemption and activation-during-cost-payment path.
- **[new]** A shared mana producer used by both seats (the bot currently has only
  land/rock production).

---

## 1196. Shower of Coals

- **scryfall_id:** `b1e623a8-145e-4649-b2cc-d3bb8a93f0f3`
- **Name:** Shower of Coals (ODY 221, uncommon; Odyssey)
- **Cost / CMC:** `{3}{R}{R}` / 5
- **Type line:** Sorcery
- **Colors / identity:** red / `R`
- **P/T:** none
- **Keywords (catalog):** Threshold
- **Oracle text:**

  > Shower of Coals deals 2 damage to each of up to three targets.
  > Threshold — Shower of Coals deals 4 damage to each of those permanents and/or players instead if there are seven or more cards in your graveyard.

### What must be implemented

1. **Sorcery timing.** Cast only during the controller's main phase, on their turn, with
   an empty stack (unless another effect grants flash). It uses the stack and can be
   countered.
2. **Up-to-three targets, chosen at cast.** "Each of up to three targets" means zero,
   one, two or three targets, each chosen as part of casting.
   - Each target must be a legal damage target: a creature, a player, a planeswalker or
     a battle. A noncreature, nonplaneswalker, nonbattle permanent is not a legal target
     because damage cannot be dealt to it.
   - The targets must be distinct; the same object cannot be chosen twice.
   - You may choose fewer than three; you are not forced to find three.
3. **Damage amount and threshold.** The spell deals 2 damage to each target, or 4
   instead if its controller has seven or more cards in their graveyard **as the spell
   resolves**.
   - Threshold is not a cast-time choice. Count the graveyard on resolution; use the
     spell's controller's graveyard.
   - "Instead" replaces the 2 with 4 for **all** targets; it is not 2 plus 4 and not a
     per-target choice.
   - The damage is one event from one source, dealt simultaneously to all remaining
     legal targets.
4. **Target legality and partial fizzle.** On resolution:
   - A target that is illegal is simply not dealt damage; the others still are.
   - If **all** targets are illegal (or there were zero targets and the effect does
     nothing), the spell does not resolve (CR 608.2b) and no damage is dealt.
   - Protection from red makes a target illegal (the spell is red) even though damage is
     not combat damage; hexproof/shroud also prevent targeting. Ward triggers on
     targeting.
5. **Damage routing.** Damage is dealt by a red sorcery:
   - To a player: that player loses that much life unless prevented; damage/life-loss
     triggers apply.
   - To a creature: marked damage; deathtouch (if granted to the spell) makes any amount
     lethal; indestructible prevents destruction but not the damage.
   - To a planeswalker: remove that many loyalty counters; 0 loyalty is put into the
     graveyard as an SBA.
   - To a battle: remove that many defense counters; battle defeat rules apply.
   - Prevention shields, "damage can't be prevented", protection and replacement effects
     apply. If damage to one target is prevented, the other targets are unaffected.
6. **Copies.** A copy of the spell copies the chosen targets unless the copy effect says
   otherwise; threshold is evaluated for the copy's controller at its resolution.

### Choices the seats must expose (H / B)

- **H:** how many targets (0–3) and which objects/players; whether to spread damage or
  concentrate; whether to hold the spell until threshold is active.
- **B:** must use the same up-to-three chooser, distinct-target rule, per-target
  legality, resolution-time threshold check and partial fizzle. It must not collapse the
  spell to one target, check threshold at cast, or hardcode 2 damage.
- Neither seat may target the same object twice, deal damage to a target that has become
  illegal, or apply threshold per target.

### Edge cases

- Zero targets: the spell resolves doing nothing (no damage).
- One target; two targets; three targets: each gets 2 (or 4 with threshold).
- Six cards in the graveyard at resolution: 2 damage. Seven or more: 4 damage.
- Graveyard count changes between cast and resolution: use the resolution count.
- One target becomes illegal: the others are still dealt damage.
- All targets become illegal: the spell fizzles; no damage.
- A target has protection from red: it cannot be targeted; if protection is gained in
  response, the target is illegal for damage? Protection prevents the damage but does it
  make it an illegal target on resolution? Protection from red means it can't be
  targeted by red spells, so it would have been illegal at cast; if gained later, the
  damage is prevented (and the target stays legal but takes 0). Handle both.
- A target has hexproof/shroud: cannot be chosen.
- A creature with indestructible: takes the damage (marked), is not destroyed.
- A planeswalker target: loyalty decreases; 0 → graveyard.
- A battle target: defense counters decrease; defeat rules apply.
- A player at 2 life (or 4 with threshold) loses after state-based actions.
- Damage is prevented by a shield: no life loss/damage for that target; others resolve.
- "Damage can't be prevented": prevention is ignored.
- A target is a token: damage applies; if lethal, it is destroyed and ceases to exist.
- A copy with new targets: the copy uses its own targets and its controller's graveyard
  for threshold.
- The spell is countered: no damage, no threshold check.
- The source has lifelink (e.g., via an effect): the controller gains life for the
  damage dealt; infect would convert player damage to poison.

### Shared primitives needed

- **[existing]** `getTargetingSpec` has a flat `damage` spec but only for a single
  permanent target and no player/planeswalker/battle or multi-target; `parseCardEffects`
  tags `damage` but not threshold or per-target count.
- **[new]** Multi-target spell engine with distinct targets, per-target legality and
  partial fizzle.
- **[new]** Any-target damage routing (player/creature/planeswalker/battle) with
  prevention, protection, indestructible and replacement handling.
- **[new]** Threshold condition evaluated at resolution from the controller's graveyard.
- **[new]** Simultaneous damage event from one source.

---

## 1197. Tyrranax Atrocity

- **scryfall_id:** `157cf43c-f7f2-4362-bfc8-11682e94b747`
- **Name:** Tyrranax Atrocity (ONE 188, common; Phyrexia: All Will Be One)
- **Cost / CMC:** `{3}{G}{G}` / 5
- **Type line:** Creature — Phyrexian Dinosaur
- **Colors / identity:** green / `G`
- **P/T:** 4/4
- **Keywords (catalog):** Toxic, Haste
- **Oracle text:**

  > Haste
  > Toxic 3 (Players dealt combat damage by this creature also get three poison counters.)

### What must be implemented

1. **Haste.** Tyrranax Atrocity ignores summoning sickness: it can attack and activate
   `{T}` abilities the turn it enters. Summoning sickness still applies to any other
   creature without haste.
2. **Toxic 3 is a static combat-damage ability.** When Tyrranax Atrocity deals **combat**
   damage to a **player**, that player gets three poison counters in addition to the
   damage.
   - Only combat damage counts. Noncombat damage (fight, bite, ping, burn) does not add
     poison.
   - Only damage to a player counts. Combat damage to a planeswalker or battle adds no
     poison, even if the planeswalker/battle belongs to a player.
   - The ability is not a triggered ability; it is part of the combat damage event and
     does not use the stack.
   - If the creature deals combat damage in both a first-strike step and a regular
     step (double strike), toxic applies in each step, for six poison total.
   - If the creature has multiple instances of toxic (e.g., toxic 1 plus toxic 3), each
     instance applies; the counters are cumulative.
3. **Damage and poison are separate.** The player still loses life equal to the combat
   damage (unless prevented), and separately gets poison counters. Poison is not damage
   and not life loss; it does not trigger damage or life-loss triggers, but it does
   trigger poison-counter events.
   - If the damage is entirely prevented so that no combat damage is dealt, toxic does
     not add poison.
   - If the creature has infect, combat damage to a player is dealt as poison counters
     instead of life loss, and toxic adds its poison on top.
4. **Poison counters.** Add three poison counters to the player through the normal
   "gets counters" path so replacement effects apply (e.g., "if a player would get one
   or more poison counters, they get twice that many instead"; "instead of getting poison
   counters, …"). Ten or more poison counters is a loss as a state-based action. Poison
   persists and does not heal.
5. **No triggered-ability timing.** Because toxic is static, opponents cannot respond to
   the poison separately from the combat damage; they respond before damage is dealt,
   and the poison happens with the damage.

### Choices the seats must expose (H / B)

- **H:** attack/block decisions; whether to attack a player instead of a planeswalker to
  get poison; how to use haste.
- **B:** must feed the same combat damage event and the same poison-counter pipeline. It
  must not shortcut "unblocked → poison += 3" without checking prevention, planeswalker
  targets, double strike and infect, and must not add poison for noncombat damage.
- Neither seat may treat poison as life loss, add poison on planeswalker damage, or skip
  the 10-poison loss check.

### Edge cases

- Unblocked attack: 4 combat damage to the player and 3 poison.
- Blocked and the blocker survives: no player damage; no poison.
- Trample over a blocker to the player: the player takes combat damage; toxic adds 3
  poison.
- Attacks a planeswalker: loyalty damage; no poison.
- Attacks a battle: defense damage; no poison.
- Double strike: 3 poison in each damage step (6 total).
- First strike only: one poison application.
- Damage prevented in full: no combat damage dealt; no poison.
- Partial prevention (e.g., prevent 2 of 4): 2 combat damage dealt; toxic still adds 3
  poison (the creature dealt combat damage to the player).
- Infect plus toxic: player damage becomes poison, plus toxic's 3.
- Another toxic instance: cumulative.
- The player reaches 10 poison: loses as an SBA after the damage event.
- Poison counters are not removed at end of turn.
- Noncombat damage from the same creature (fight): no poison.
- Combat damage to a player from a copy/token: toxic applies to the token/copy's
  controller's creature.
- The creature has deathtouch/lifelink: those apply to the damage; toxic still adds
  poison.
- The player has "can't get poison counters" (if such an effect exists): replacement
  applies; no counters.

### Shared primitives needed

- **[existing]** `cardHasKeyword` finds Toxic/Haste; `hasSummoningSickness` honors Haste;
  a scalar `poison` exists per player with a `>= 10` elimination check, but nothing adds
  to it.
- **[new]** Combat damage event to a player with double-strike/first-strike step
  awareness.
- **[new]** Toxic static modifier on the combat damage event.
- **[new]** Poison-counter placement pipeline with replacements and the 10-poison SBA.
- **[new]** Distinction between combat and noncombat damage and between player and
  planeswalker/battle damage.

---

## 1198. Muddle the Mixture

- **scryfall_id:** `e69d760c-48fb-4e7f-8611-547b0c22928c`
- **Name:** Muddle the Mixture (RVR 50, uncommon; Ravnica Remastered)
- **Cost / CMC:** `{U}{U}` / 2
- **Type line:** Instant
- **Colors / identity:** blue / `U`
- **P/T:** none
- **Keywords (catalog):** Transmute
- **Oracle text:**

  > Counter target instant or sorcery spell.
  > Transmute {1}{U}{U} ({1}{U}{U}, Discard this card: Search your library for a card with the same mana value as this card, reveal it, put it into your hand, then shuffle. Transmute only as a sorcery.)

### What must be implemented

1. **Counterspell targeting a spell.** "Counter target instant or sorcery spell" can
   target only a spell on the stack whose current types include instant or sorcery.
   - It cannot target a permanent, an activated ability or a triggered ability.
   - It can target a copy of an instant or sorcery spell; a copy on the stack is a spell
     with the copied types.
   - The target is chosen at cast and rechecked on resolution. If the target has left
     the stack, the spell is removed with no effect.
   - If the target has "can't be countered", the spell resolves normally; the counter
     does nothing.
   - Ward does not apply to spells (ward is a permanent ability); other targeting
     restrictions/hexproof-on-spells effects apply if present.
2. **Transmute is a hand-only activated ability.** "Transmute {1}{U}{U}" is an activated
   ability that functions only while Muddle the Mixture is in its owner's hand.
   - Cost: pay `{1}{U}{U}` and **discard** Muddle the Mixture. The discard is part of
     the cost, so the card goes to the graveyard as the ability is activated, before it
     resolves; it cannot be countered as a spell afterwards.
   - Timing: "only as a sorcery" — the activator's main phase, their turn, empty stack,
     with priority.
   - It is not a mana ability. It uses the stack and can be responded to (e.g., Stifle);
     the cost is still paid.
   - On resolution: search your library for a card with mana value equal to Muddle's
     mana value (2), reveal it, put it into your hand, then shuffle.
   - The search is by a quality ("same mana value"), so you may fail to find even if a
     legal card exists; you shuffle regardless. An empty library is legal (find
     nothing, shuffle).
   - It can be activated even when there is no legal card to find; the search simply
     fails.
3. **Mana value.** Muddle's mana value is 2, regardless of what was actually paid.
   - The search compares to 2 exactly, not "2 or less".
   - A card with `{X}` in its cost has X = 0 in the library for mana-value purposes.
   - Split/adventure/etc. cards use their rules-defined mana value in the library
     (front/combined per the card's rules); the shared engine must compute the same
     value the search uses.
4. **Legality gates.** Transmute cannot be activated if Muddle is not in hand, if the
   mana cannot be paid, or outside the sorcery window. It does not tap anything and
   summoning sickness is irrelevant.

### Choices the seats must expose (H / B)

- **H:** whether to hold `{U}{U}` to counter an instant/sorcery; whether to discard
  Muddle for transmute and which mana-value-2 card to find (if any).
- **B:** must use the same spell-type target legality on the stack, the same discard
  cost and sorcery-only timing, and the same same-mana-value search with fail-to-find.
  It must not search for "2 or less", transmute at instant speed, or treat transmute as
  casting the card.
- Neither seat may let the counter hit a creature spell or an ability, or let transmute
  be responded to by countering Muddle (the card is already discarded).

### Edge cases

- Target is an instant or sorcery spell: counter it.
- Target is a creature/artifact/enchantment/planeswalker/battle spell: illegal target.
- Target is an activated or triggered ability: illegal target.
- Target is a copy of an instant/sorcery spell: legal; counter the copy.
- Target is countered/otherwise leaves the stack before resolution: Muddle does nothing.
- Target has "can't be countered": the counter does nothing; the spell resolves.
- Transmute at instant speed / on an opponent's turn / with a nonempty stack: illegal.
- Transmute with unpayable `{1}{U}{U}`: illegal.
- Transmute with Muddle not in hand: illegal.
- Transmute is Stifled: the card is already discarded; no search.
- Search finds a mana-value-2 card: reveal, put into hand, shuffle.
- Search finds nothing (empty library or fail to find): shuffle; no card.
- A mana-value-2 split card: handle its rules-defined mana value.
- A card with `{X}`: X = 0 in the library for mana value.
- The found card can be any type, not just instant/sorcery.
- Two Muddles: each can be transmuted separately; one discard per activation.
- The counter can target a spell that is also an instant/sorcery copy created by another
  effect.
- The counter is itself an instant; another Muddle can counter it.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` reads `{U}{U}` and `{1}{U}{U}`;
  `parseCardEffects` tags `counter_spell` but with no target-type check; `land-search`
  is basic-land-only.
- **[new]** Spell-targeting on the stack with a type predicate (instant/sorcery),
  including copies.
- **[new]** "Can't be countered" handling.
- **[new]** Activated ability from hand with a discard + mana cost and a sorcery-only
  timing gate, using the stack.
- **[new]** Library search by mana value with reveal, optional fail-to-find and shuffle.
- **[new]** Mana-value computation for split/`{X}` cards in the library.

---

## 1199. Icewrought Sentry

- **scryfall_id:** `859419d3-cd15-4362-98b3-a7ff98e29692`
- **Name:** Icewrought Sentry (WOE 55, uncommon; Wilds of Eldraine)
- **Cost / CMC:** `{2}{U}` / 3
- **Type line:** Creature — Elemental Soldier
- **Colors / identity:** blue / `U`
- **P/T:** 2/3
- **Keywords (catalog):** Vigilance
- **Oracle text:**

  > Vigilance
  > Whenever this creature attacks, you may pay {1}{U}. When you do, tap target creature an opponent controls.
  > Whenever you tap an untapped creature an opponent controls, this creature gets +2/+1 until end of turn.

### What must be implemented

1. **Vigilance.** Attacking does not tap Icewrought Sentry, so it can attack and still
   be available to block. The attack trigger still fires normally.
2. **Attack trigger with an optional resolution-time payment.** "Whenever this creature
   attacks, you may pay {1}{U}. When you do, tap target creature an opponent controls."
   - It triggers when Icewrought Sentry is **declared as an attacker**, once per combat
     (once per attack declaration; extra combat phases trigger again).
   - The trigger goes on the stack and can be responded to.
   - On resolution the controller may pay `{1}{U}`. This is an optional payment made on
     resolution, not an additional cost of attacking and not paid at trigger time.
   - "When you do" is a reflexive triggered ability. If the payment is made, a new
     triggered ability goes on the stack and targets a creature an opponent of the
     trigger's controller controls. The target is chosen when the reflexive trigger is
     put on the stack, not when the attack trigger resolves.
   - The reflexive trigger taps its target on resolution. The tap is an effect, not a
     cost and not targeting by the payment.
   - If the payment is declined, nothing happens.
   - If the payment is made but there is no legal target for the reflexive trigger, the
     reflexive ability is not put on the stack; the mana is still spent.
   - If the reflexive trigger's target becomes illegal before it resolves, the reflexive
     trigger is removed and no tap happens.
3. **Tap-trigger pump.** "Whenever you tap an untapped creature an opponent controls,
   this creature gets +2/+1 until end of turn."
   - It is a triggered ability that fires whenever the controller of Icewrought Sentry
     taps an untapped creature an opponent of that controller controls. This includes
     taps from the reflexive ability, from other spells/abilities/effects, and taps made
     as a cost.
   - The "untapped" condition is checked as the tap happens: if the creature was
     already tapped, no trigger; if the tap is prevented or replaced so the creature
     does not become tapped, no trigger.
   - One trigger per creature per tap event. An effect that taps several untapped
     opponent creatures simultaneously produces one trigger per creature.
   - The creature's controller must be an opponent of the trigger's controller at the
     time.
   - The pump is a layer 7c modification with duration "until end of turn"; it is not a
     counter and multiple triggers stack (+2/+1 each).
   - If Icewrought Sentry has left the battlefield before the pump trigger resolves, the
     pump cannot be applied. If it changed controller, the trigger's controller is the
     original player; the pump still applies to the same permanent object.
4. **Source and event ordering.** The attack trigger and the pump trigger are separate
   objects on the stack. The tap from the reflexive trigger happens during that
   reflexive trigger's resolution; the pump trigger then goes on the stack and resolves
   later (it cannot resolve while the reflexive trigger is still resolving).

### Choices the seats must expose (H / B)

- **H:** whether to pay `{1}{U}` on each attack; which opposing creature to tap (a
  potential blocker, a utility creature, or one whose tap is least valuable); how the
  +2/+1 changes combat.
- **B:** must use the same optional resolution-time payment, the same reflexive-target
  legality, and the same tap-event pump trigger (including its own tap and taps from
  other sources). It must not add a flat +2/+1 for attacking, must not pump when tapping
  its own creatures or an already-tapped creature, and must account for vigilance.
- Neither seat may apply the pump without an actual tap of an untapped opponent
  creature, or tap a creature without going through the shared tap-event path.

### Edge cases

- No `{1}{U}` available: decline; no reflexive trigger, no tap, no pump.
- Payment made with no opposing creature: reflexive trigger has no legal target and is
  not put on the stack; mana spent, no pump.
- Target is already tapped: reflexive trigger is legal (no "untapped" restriction), tap
  is a no-op, no pump (it was not untapped).
- Target becomes tapped in response: still a legal target; tap is a no-op; no pump.
- Target leaves in response: reflexive trigger fizzles; no tap, no pump.
- Target gains hexproof/shroud in response: illegal target; reflexive trigger fizzles.
- Target has "can't become tapped": tap is prevented; no pump.
- Tap two untapped opponent creatures with one effect: two pump triggers, +4/+2 until
  end of turn.
- Tap an opponent creature as a cost of another ability: the pump trigger fires.
- Tap a creature that is also being sacrificed: if it is gone before the tap, no tap
  and no trigger.
- Icewrought Sentry dies before the pump trigger resolves: no pump.
- Icewrought Sentry changes controller: the pump still applies to the same permanent,
  but the original controller's trigger controls it.
- Multiple attack triggers (extra combat): each can pay/tap/pump.
- Vigilance: attacking does not tap it; it can block later; the attack trigger still
  fires.
- The attack trigger fires only when declared as an attacker, not when put onto the
  battlefield attacking.
- The pump trigger does not fire for tapping a creature you control, even if it later
  changes controller.
- Tapping a phased-out or already-gone creature: no tap event.

### Shared primitives needed

- **[existing]** `canCreatureAttack` and `doesAttackTapCard` (Vigilance-aware);
  `canActivateTapAbility`; `hasSummoningSickness`.
- **[new]** Attack trigger with a resolution-time optional mana payment and a reflexive
  "when you do" trigger with its own target.
- **[new]** Tap-as-effect and a tap-event bus that distinguishes "tap an untapped
  creature an opponent controls".
- **[new]** Layer 7c +2/+1 until end of turn.
- **[new]** Control/opponent relationship snapshot at the tap event.
- **[new]** Reflexive-trigger no-legal-target handling and mana-spent behavior.

---

## 1200. Tifa, Martial Artist

- **scryfall_id:** `31513afc-329c-4913-8fcd-945c39ec82b2`
- **Name:** Tifa, Martial Artist (FIC 6, mythic; Final Fantasy Commander)
- **Cost / CMC:** `{1}{R}{G}{W}` / 4
- **Type line:** Legendary Creature — Human Monk
- **Colors / identity:** green, red, white / `G,R,W`
- **P/T:** 4/4
- **Keywords (catalog):** Melee
- **Oracle text:**

  > Melee (Whenever this creature attacks, it gets +1/+1 until end of turn for each opponent you attacked this combat.)
  > Whenever one or more creatures you control with power 7 or greater deal combat damage to a player, untap all creatures you control. If it's the first combat phase of your turn, there is an additional combat phase after this phase.

### What must be implemented

1. **Melee (triggered ability).** Whenever Tifa is declared as an attacker, it gets
   +1/+1 until end of turn for each opponent its controller attacked this combat.
   - It triggers when Tifa is **declared as an attacker**, not when it is put onto the
     battlefield attacking. Once per attack declaration; extra combat phases trigger
     again.
   - Count **opponents**, once each, regardless of how many creatures attacked them.
     "You attacked" is evaluated for the controller of Tifa at the time it attacks.
   - Opponents attacked by other creatures the controller controls this combat count,
     even if Tifa is not the one attacking that opponent.
   - Attacking a planeswalker or battle controlled by an opponent counts as attacking
     that opponent for melee (per the melee rules); the count is opponents, not
     permanents.
   - The bonus is a layer 7c modification with duration "until end of turn"; multiple
     melee triggers stack. It is not a counter.
2. **Combat-damage trigger (power 7 or greater).**
   "Whenever one or more creatures you control with power 7 or greater deal combat
   damage to a player, untap all creatures you control. If it's the first combat phase
   of your turn, there is an additional combat phase after this phase."
   - The trigger condition is one **or more** creatures you control with current power
     7 or greater dealing combat damage to a player. It triggers once per combat damage
     event/step if the condition is met, not once per creature.
   - Only combat damage to a **player** counts. Combat damage to a planeswalker or
     battle does not satisfy the condition.
   - Power is checked as the damage is dealt, using current power (melee pumps, counters,
     anthems, layer effects). A creature whose power is below 7 at that moment does not
     qualify.
   - If the combat damage is prevented so that no damage is dealt to the player, the
     condition is not met.
   - On resolution: untap all creatures you control (the resolving controller's
     creatures). This untaps attackers and blockers, including creatures that already
     dealt damage. Untapping does not remove a creature from combat, does not let it
     deal damage again this combat, and does not undo prior combat.
   - "If it's the first combat phase of your turn, there is an additional combat phase
     after this phase." This is a turn-structure modification. The check is made as the
     trigger resolves; if that combat phase is the first combat phase of the controller's
     turn, an additional combat phase is added after the current combat phase ends (after
     the end of combat step). If the trigger resolves during a later combat phase, the
     untap still happens but no extra phase is added.
   - If multiple qualifying damage events occur in the same combat phase (for example a
     first-strike damage step and a regular damage step), each trigger can add an
     additional combat phase if it resolves while the current phase is still the first
     combat phase. The shared engine must decide this by the same rule for both seats,
     not by a bot-only "one extra phase per turn" shortcut.
   - If Tifa leaves the battlefield before the trigger resolves, the trigger still
     resolves (the effect does not depend on the source remaining).
3. **Legend rule.** Tifa is legendary. If a player controls two or more legendary
   permanents named Tifa, that player chooses one to keep and the others go to the
   graveyard as a state-based action.

### Choices the seats must expose (H / B)

- **H:** how to spread attacks across opponents for melee; whether to pump Tifa to 7+
  (or use other 7+ creatures) to enable the untap and extra combat; how to sequence
  combat and instants around the extra phase.
- **B:** must use the same opponent-attacked count (not creature count or target count),
  the same current-power check at combat damage, the same untap-all effect and the same
  first-combat-phase extra-combat rule. It must not add +1/+1 per attacking creature,
  trigger the damage ability per creature, or grant the extra combat on a later phase.
- Neither seat may hardcode a fixed pump, skip the untap, or add extra combat outside
  the first combat phase.

### Edge cases

- Tifa attacks alone against one opponent: melee +1/+1.
- Two creatures attack the same opponent: still +1/+1 (one opponent).
- Creatures attack two different opponents (multiplayer): +2/+2.
- A creature attacks an opponent's planeswalker: that opponent counts as attacked.
- Tifa is put onto the battlefield attacking: no melee trigger.
- Extra combat phase: Tifa attacks again and melee triggers again.
- A creature you control with power 7+ deals combat damage to a player: trigger.
- Two such creatures deal combat damage simultaneously: one trigger.
- A 6-power creature becomes 7 with a pump before damage: it qualifies.
- A 7-power creature is shrunk below 7 before damage: it does not qualify.
- Combat damage to a planeswalker/battle: no trigger.
- Combat damage is prevented: no trigger.
- First-strike damage step qualifies, then the regular damage step qualifies: two
  triggers; each may add an additional combat phase if the phase is still the first
  combat phase.
- The trigger resolves during a later combat phase: untap happens, no extra phase.
- Tifa dies in combat but the damage trigger still resolves: untap and (if applicable)
  extra combat still happen.
- Tifa is not the 7+ creature; another creature is: the trigger still fires for the
  controller.
- The untap includes creatures that entered after combat began and tapped creatures;
  it does not untap noncreatures.
- Untapping a blocked creature does not remove it from combat or let it deal damage
  again.
- Two Tifas: legend rule; each has its own melee trigger.
- Melee bonus ends at end of turn, including across an added combat phase? It lasts
  until end of turn, so it persists into the additional combat phase.
- The extra combat phase gets its own beginning-of-combat, declare attackers, blockers
  and damage steps.

### Shared primitives needed

- **[new]** Melee trigger with an "opponents attacked this combat" count and layer 7c
  pump until end of turn.
- **[new]** Combat-damage trigger keyed on "one or more creatures you control with
  power 7 or greater" and a current-power check at damage time.
- **[new]** Untap-all-creatures effect that does not remove creatures from combat.
- **[new]** Turn-structure modification: insert an additional combat phase after the
  current combat phase when the current one is the first of the turn, with correct
  handling of multiple triggers.
- **[new]** Real combat model (attackers, blockers, attack targets, damage steps).
- **[new]** Legend rule state-based action.
- **[existing]** `getEffectiveCreaturePower`/`cardHasKeyword` are only hints; neither
  seat has a combat-damage event or an extra-phase loop.

---

## Cross-cutting notes for this slice

- **The human table cannot exercise most of this slice.** `Show.tsx` combat is
  attack-only with one opponent target and no declared blockers. Stenchskipper needs a
  real flying/blocking check, Ty Lee needs an untap-step lock, Jace's Plane needs a
  blocking restriction and a planar framework, Icewrought Sentry needs attack-trigger
  and tap-event plumbing, and Tifa needs a real combat-damage event and an extra combat
  phase. None of that exists.
- **The bot has no stack, priority or triggered abilities.** Stenchskipper,
  Ty Lee, Jace's Bloomburrow, Icewrought Sentry and Tifa all require the same trigger
  resolver for both seats. A bot-only "sacrifice at end of turn", "tap target",
  "poison += 3" or "+1/+1 per attack" shortcut is a parity bug.
- **Mana abilities are name-gated fragments.** `fixed-mana`, `filtered-mana` and
  `chosen-mana` cover a handful of named cards and explicitly leave land mana,
  mana-cost abilities, "or" choices and "any color" incomplete. Orochi Leafcaller and
  Silverbluff Bridge need a shared generic mana-ability object before either seat can
  use them, and `getTapAbilityMana` currently picks only the first "or" option and
  returns `{}` for "any color".
- **Poison exists only as a tracked number.** Both seats store a player poison total and
  the bot checks 10, but nothing produces poison, applies replacements or fires
  poison-counter events. Tyrranax Atrocity is therefore a no-op today.
- **Toxic, Threshold, Transmute, Melee, Prowess, Vigilance, Haste, Indestructible and
  Flash appear in the `keywords`/Oracle text but are not enforced.** Keyword presence in
  the catalog is not keyword support; each needs a real rules object.
- **Jace's Bloomburrow is the only Plane and needs a Planechase layer.** If plane cards
  are out of scope, the exclusion must be explicit. Playing it as a normal permanent or
  silently doing nothing would both be wrong.
- **The experimental Rust core cannot represent any of these cards.** `CardDefinition`
  is limited to basic lands, vanilla creatures and `Unsupported`, and `Command` has no
  ability, targeting, combat or counter action. Parity work must target the shared
  TS/table resolver first; the Rust core must not grow a separate card special case.
- **Verification discipline.** This is an audit, not an implementation. None of these
  rows should move out of `pending` until the shared primitives exist and behavioural
  tests cover both seats for the same inputs.
