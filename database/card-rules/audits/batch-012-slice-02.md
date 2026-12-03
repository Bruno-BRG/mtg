# Batch 12, slice 02 — rules audit (data rows 1111–1120)

Read-only audit. No application code, ledger row, parser or test was changed. The only
artifact produced is this file. Each section records what 100% rules support would
require for the human tabletop seat (**H**) and the bot seat (**B**). An audit is not an
implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1111–1120 excluding
  the header (batch 12, slice 2; CSV lines 1112–1121). Exactly these ten rows, no
  neighbours. All ten rows carry `batch = 12` and `status = pending` at audit time.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, CMC, type line, Oracle text, colors, color identity,
  P/T, loyalty, rarity, set, collector number and keywords were read from that table by
  `scryfall_id`. All ten resolved to exactly one row; no duplicates, no misses.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver for every ability, choice, target, replacement
  and timing gate. A divergence is a rules bug even when it produces plausible play.
- **Status note:** `pending` in the ledger only means no complete verification is
  recorded. It does not imply the card is unsupported, and `audited` does not imply it
  is supported. No row is promoted here.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 1111 | 12 | Rain of Rust | `13a6ecc6-83c8-408b-8600-687cdb383ca9` | 5DN 76, common |
| 1112 | 12 | Esoteric Duplicator | `3dbb2755-97d9-492e-8697-5548160678c8` | BIG 5, mythic |
| 1113 | 12 | Scholar of Stars | `5fc4498e-24e6-40e9-8cd5-f42220366664` | CMR 92, common |
| 1114 | 12 | Lilah, Undefeated Slickshot | `e21f90ea-5934-4757-8515-38ef116afac1` | OTJ 217, rare |
| 1115 | 12 | Fortress Crab | `324681da-a28e-47ec-9810-5678de53e494` | M20 60, common |
| 1116 | 12 | Protege's Awakening | `a08c7ec2-4c6a-4db2-85a7-41afe8731523` | FRA 37, common |
| 1117 | 12 | Lunarch Veteran // Luminous Phantom | `438e3302-daf9-436b-8b08-24b3f33295f6` | INR 32, common |
| 1118 | 12 | Dewdrop Cure | `666aefc2-44e0-4c27-88d5-7906f245a71f` | BLB 10, uncommon |
| 1119 | 12 | Battle at the Helvault | `0de0eaeb-9b62-427d-9873-d84de1740ddc` | CMM 719, rare |
| 1120 | 12 | Chorus of Might | `214dc9c1-154d-4c35-845d-dd2928f1e142` | RTR 119, common |

## Catalog gaps and special-format caveats (recorded, not worked around)

- The `cards` table stores one row per printing with a single `oracle_text`,
  `type_line`, `power`, `toughness`, `loyalty`, `colors`, `color_identity` and
  `keywords`. It has **no** columns for layout, per-face data, face identity, saga
  chapters, lore counters, plot metadata, gift metadata, token descriptors, loyalty
  ability costs, replacement-effect data or last-known information. Every card below
  that needs one of those must get explicit data or an engine model; none of it can be
  derived from the catalog text.
- **Lunarch Veteran // Luminous Phantom is a double-faced card stored as one row.**
  `type_line` merges both faces with ` // `, `oracle_text` merges them with a bare
  `—` separator line, and `keywords` merges both faces (`Flying,Transform,Disturb`).
  The front face (Lunarch Veteran) has no flying; the back face (Luminous Phantom)
  does. The catalog cannot tell the engine which face is up, which face is on the
  stack, or which face is in a graveyard. A per-face model is required; splitting the
  display string is not enough.
- **Battle at the Helvault is a Saga.** The catalog has no chapter list, no lore
  counter state, no "sacrifice after III" data and no chapter-trigger linkage. Its
  `keywords` column says `Vigilance`, which comes from the **Avacyn token's** text, not
  from the Saga. The engine must not grant vigilance to the Saga.
- **Protege's Awakening uses `Empower Jace`, which is not a Comprehensive Rules
  keyword.** It is defined only by the card's reminder text; `Surveil` is a keyword
  action, not an ability. The catalog records both strings in `keywords`, but neither
  is an ability the permanent has. The created Jace token's exact name, supertypes,
  planeswalker type and starting loyalty are not in the catalog; the reminder fixes
  only "blue" and the two loyalty abilities.
- **Lilah, Undefeated Slickshot grants "plotted" without a plot cost.** Normal plot is
  an activated-style special action that exiles a card face down from hand for a plot
  cost, then allows casting it as a sorcery on a later turn. Lilah instead turns a
  resolving multicolored instant/sorcery into a plotted card. The catalog has no plot
  field, no plotted status and no "cast without paying its mana cost" permission.
- **Dewdrop Cure uses `Gift a card`,** a Bloomburrow mechanic whose promise is made at
  cast and whose card draw happens before the spell's other effects. The catalog has no
  gift field. The reminder wording and the main effect must be modelled separately.
- **Esoteric Duplicator and Battle at the Helvault need token and copy descriptors**
  the catalog does not have: an arbitrary artifact token copy with last-known
  information, and an explicit Avacyn token (legendary 8/8 white Angel with flying,
  vigilance and indestructible).
- **Rain of Rust is modal with entwine.** The catalog records `Entwine` as a keyword
  but has no mode list, no entwine cost field and no "choose both" flag.
- The catalog cannot distinguish "destroy" from "exile" replacement, cannot express an
  additional cost, an optional payment, a replacement effect, a delayed trigger, or a
  control snapshot. Cards below that need those are marked **[new]** accordingly.
- These cards may be excluded by a format-legality flag, but if they are dealt into a
  game they must behave as described here. A silent no-op is a rules bug.

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.
"Existing" means reusable, "Partial" means a card- or seat-specific approximation,
"Missing" must be built once and shared.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` splits on `//`, parses the front face, and handles generic,
    the five colors, `{C}`, `{X}` (sets a flag but never chooses or spends X), ordinary
    hybrid `{W/U}`, two-brid (`{2/W}` folded into generic) and Phyrexian (`{W/P}`
    counted as one colored pip). There is no alternative cost, no additional cost, no
    chosen X payment and no entwine/gift/disurb payment hook.
  - `canPayMana` / `spendMana` / `trySpendMana` spend a parsed printed cost from a
    `ManaPool` by totals/colors. They do not tap creatures, discard cards, sacrifice
    permanents, remove counters or pay life as costs.
  - `cardHasKeyword` is a case-insensitive text/keyword-column matcher. It can answer
    "does the text mention this word", not "what is this permanent's current ability
    set", and it has no keyword taxonomy. It will report `Flying` for the merged
    Lunarch row and `Vigilance` for the Battle at the Helvault Saga row.
  - `getEffectiveCreaturePower(card, counters)` = parsed printed integer + one scalar
    `counters`, floored at 0. `*` parses to 0. There is no typed counter store, no
    layer system, no continuous "until end of turn" modifier list and no LKI.
  - `isInstantSpeed` / `isPermanentCard` / `isEquipment` / `isPlaneswalker` split on
    `//` and use the front face. `isPlaneswalker` is a type classifier only; there is
    no loyalty counter or loyalty-ability model behind it.
  - `getTargetingSpec` expresses only destroy/exile/bounce/fixed-damage for instants and
    sorceries against **permanents**. It cannot express "any target", "target player",
    "target creature card in your graveyard", "up to N targets", "for each player, up
    to one target", modal targets or entwine.
  - `parsePhaseTriggers` recognises upkeep/end-step sentences and extracts only fixed
    draw/life/scry/proliferate. It is display-only, is never put on the stack, and
    extracts none of the ETB/attack/dies/chapter/leaves triggers in this slice.
  - `parseCardEffects` is a text tagger, not a resolver: draw, gain/lose life, scry,
    surveil, tutor, create_token, proliferate, destroy/exile/bounce and counter_spell.
    It is zone-, trigger-, duration-, mode- and source-blind and scans reminder text
    too. It tags several cards in this slice wrongly or partially (detailed per card).
  - `canCreatureAttack` handles tapped, Defender and summoning sickness; it has no
    attack-requirement, modified-attacker or attack-target concept.
- `resources/js/lib/cardRules/` — narrow, card-specific modules (`battlefield-entries`,
  `bloom-tender`, `chosen-mana`, `equipment`, `filtered-mana`, `fixed-mana`,
  `land-search`, `mana-activation`, `recursion-power`, `restricted-mana`, `rhonas`,
  `trigger-stack`, `xenagos`).
  - `equipment` prices an Equip cost and models only "Equipped creature has <keyword>"
    grants; it does not model arbitrary attachment, Auras, control changes while
    attached or layer effects.
  - `trigger-stack.ts` models `PendingTrigger`/`StackEntry`/`apnapOrder`/
    `putTriggersOnStack` for triggered abilities only. It explicitly does not model
    targets, intervening-if, copies, delayed triggers or replacement effects, and is
    not wired into either seat.
  - `battlefield-entries.ts` is The Great Henge-specific with an explicit "no
    replacement effects" disclaimer.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `CardInstance` = `{ uid, card, finish, tapped, counters, summoningSick? }`; the one
    scalar `counters` is reused for +1/+1 counters and planeswalker loyalty. There is
    no counter kind and no way to keep lore, loyalty, +1/+1 and poison counters
    distinct.
  - `getInitialBattlefieldCounters` only initialises planeswalker loyalty; it ignores
    "enters with N +1/+1 counters" text.
  - `buildTokenCard(name, isTreasureToken, uid)` hardcodes either a Treasure artifact or
    a white 1/1 Spirit Soldier. Every other descriptor (0/3 blue Crab, Jace
    planeswalker, Avacyn Angel, arbitrary artifact copy) is discarded or turned into a
    white 1/1. This blocks every token-creating card in this slice.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (on the caster only),
    `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate` and a flat
    targeted destroy/exile/bounce/damage. Damage hits the first opponent, not a chosen
    player. `proliferate` only increments the single numeric `counters` field on
    permanents where `counters > 0`; it cannot proliferate players, poison, loyalty,
    lore or multiple counter kinds.
  - `castSpell` applies `parseCardEffects` to a permanent as one inline ETB; there is no
    trigger object and nothing can be responded to. Non-permanents go on a manual stack
    and `applyEffectsBatch` runs the tagged list on resolution. There is no mode
    selection, no additional cost, no optional payment and no replacement effect.
  - `moveCard` can move a card between zones manually, so a graveyard-to-battlefield
    move is possible as a **UI sandbox action**, but there is no spell-resolution path
    that returns cards, filters by mana value, or applies entry replacements.
  - Combat is attack-only: `attackingUids` plus one `selectedCombatTarget` opponent.
    There is no declared-blocker state, no blocking-creature identity, no
    planeswalker/battle attack target, no first-strike damage step and no trample
    enforcement. Trample grants are therefore inert.
  - No state-based-action pass, no owner-vs-controller tracking, no continuous-effect
    list, no durations, no layered P/T, no typed counters, no counter movement, no
    keyword grants, no delayed triggers, no saga chapters, no Aura attachment model, no
    transform/DFC state, no plot, no gift, no copy effects and no play-from-exile
    permission.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones (`library`, `hand`, `graveyard`, `exile`, `command`,
    `battlefield`) and `BotPermanent { key, tapped, sick, counters }`. `OpponentState`
    already has a `poison` number, but no poison-counter placement, replacement or
    10-poison loss path.
  - The bot plays from a fixed `CATALOG` of bot cards, not arbitrary catalog rows; its
    spells are reduced to `draw | ramp | removal | burn`. Combat is the aggregate
    `defendAgainst` heuristic (flying + lifelink only).
  - No trigger stack, no priority, no tokens, no keyword actions, no typed counters, no
    layers, no alternate/additional/optional costs, no replacement effects, no delayed
    triggers, no saga chapters, no transform/DFC, no plot, no gift, no copy effects and
    no play-from-exile. Any card here implemented bot-side as a direct life/pump/draw
    mutation would be a parity bug.
- `src/game/mod.rs` — experimental Rust rules core, explicitly "not yet connected to
  persisted tables or the user interface".
  - `CardDefinition` is only `BasicLand { mana }`, `VanillaCreature { generic_cost,
    power, toughness }` or `Unsupported`. `generic_cost` is a `u8` with **no colored
    pip**, so even a vanilla `{3}{U}` 1/6 such as Fortress Crab cannot be represented;
    it arrives as `Unsupported` and is rejected rather than approximated.
  - `Game` has players, hand/library/battlefield, a `stack` of `StackSpell`, priority,
    passes and a minimal `Command` set (`PlayLand`, `TapLand`, `CastCreature`,
    `PassPriority`). There are no abilities, triggers, targets, counters, tokens,
    replacement effects, graveyard casting, sagas or planeswalker state.
  - `choose_bot_action` selects from engine-provided legal actions over a `GameView`
    with hidden-zone counts only. This is the right parity shape, but the card set it
    can express is empty for this slice.
- `resources/js/lib/botEngine.mana.test.mjs` and `mtgRules.henge.test.mjs` exercise mana
  and The Great Henge paths only; they add no reusable primitives for this slice.

## Slice-level missing primitives (shared by both seats)

- **Modal spell engine.** "Choose one" with an optional entwinement that switches to
  "choose both", per-mode targets, per-mode target legality, printed-order resolution,
  partial fizzle and all-targets-illegal fizzle. Needed by Rain of Rust.
- **Additional-cost / optional-payment bookkeeping.** A flag paid at cast (entwine,
  gift promise) that is carried to resolution and changes what the spell does. Nothing
  in either seat pays a non-mana optional cost or remembers the choice on the spell
  object. Needed by Rain of Rust and Dewdrop Cure.
- **Sacrifice event bus with last-known information.** "You sacrifice an artifact"
  must be a first-class event distinct from "an artifact is destroyed"; the sacrificed
  permanent's last-known characteristics must survive the zone change so a copy can be
  made later. Needed by Esoteric Duplicator.
- **Delayed triggers.** "At the beginning of the next end step" needs a scheduled
  trigger object, a "next end step" definition (current turn if not yet begun,
  otherwise the following turn), and a controller. Needed by Esoteric Duplicator.
- **Copy effects.** Copying an artifact's copiable values, including a token or a card
  that has since left the battlefield, and producing a token copy with the same
  characteristics (not counters, not commander designation). Needed by Esoteric
  Duplicator.
- **Intervening-if ETB trigger.** "When this enters, if you control an artifact" must
  check the condition both at trigger and at resolution, against the trigger's
  controller. `parsePhaseTriggers`/`parseCardEffects` cannot express an entry trigger
  with a condition. Needed by Scholar of Stars.
- **Cast-trigger pipeline with a real stack.** Prowess and Lilah's plot replacement both
  key off "when you cast". The bot has no stack and the table's inline ETB path never
  emits a cast trigger. Needed by Lilah.
- **Layer 7c/6 continuous effects with durations.** "Until end of turn" +N/+M and
  keyword grants (trample, prowess pumps) need a continuous-effect list, timestamps,
  duration cleanup and recomputation. The scalar `counters` field is not a substitute.
  Needed by Lilah, Chorus of Might and the prowess pump.
- **Replacement effects.** "Exile that spell instead of putting it into your graveyard
  as it resolves" and "If Luminous Phantom would be put into a graveyard from anywhere,
  exile it instead" are replacements, not triggers. There is no replacement-effect
  registry, no order/precedence, no applicability check and no modified event. Needed
  by Lilah and Lunarch Veteran // Luminous Phantom.
- **Plot status and play-from-exile permission.** Exiled-card status, "later turn"
  gating, cast-as-a-sorcery timing, and paying no mana cost while still paying
  additional costs. Needed by Lilah.
- **Typed counter store.** One collection per permanent/player with kinds (`+1/+1`,
  `−1/−1`, loyalty, lore, poison, etc.) and counts. Needed by Protege's Awakening
  (loyalty), Battle at the Helvault (lore) and Chorus of Might (pump, not counters).
- **Planeswalker framework.** Loyalty counters, entering with loyalty, sorcery-only
  timing for loyalty abilities, one loyalty ability per turn per permanent, loyalty
  costs, 0-loyalty SBA, damage removing loyalty, attackable planeswalkers and the
  legend rule. Needed by Protege's Awakening's Jace token and the Avacyn token's
  legend interaction.
- **Saga framework.** Lore counters added on entry and after the controller's draw
  step, chapter abilities I–III with per-chapter triggers, linked "until this Saga
  leaves the battlefield" exile, and the "sacrifice after III" state-based action.
  Needed by Battle at the Helvault.
- **Linked exile with a return trigger.** "Exile … until this Saga leaves the
  battlefield" needs a link from the exiled card to the source, a leave-the-battlefield
  watcher, simultaneous return under owners' control, and correct handling when the
  source leaves before the exile resolves (the card is exiled permanently). Needed by
  Battle at the Helvault.
- **Multi-target, grouped targeting and per-target fizzle.** "For each player, exile up
  to one target …" and "Return up to two/three target creature cards" need a target
  list with per-target legality and partial resolution. The current `getTargetingSpec`
  is single-target and permanent-only. Needed by Battle at the Helvault and Dewdrop
  Cure.
- **Graveyard-to-battlefield reanimation.** A spell path that can target cards in a
  graveyard, filter by mana value, return them under their owners' control, and apply
  entry replacements/summoning sickness. `moveCard` is a sandbox only. Needed by
  Dewdrop Cure.
- **Explicit token descriptors.** Name, supertypes, types/subtypes, colors, P/T,
  loyalty, abilities and starting counters for arbitrary tokens. `buildTokenCard`
  cannot build a Jace planeswalker, an Avacyn Angel or an arbitrary artifact copy.
  Needed by Protege's Awakening, Battle at the Helvault and Esoteric Duplicator.
- **Double-faced / transform model.** Per-face characteristics, face-up/face-down
  identity in every zone, casting a face from the graveyard transformed (disturb), and
  a graveyard card being front-face-up. Needed by Lunarch Veteran // Luminous Phantom.
- **"Would be put into a graveyard from anywhere" replacement.** The back face's
  self-exile replacement must function in every zone, including while the card is a
  spell on the stack. Needed by Lunarch Veteran // Luminous Phantom.
- **Gift promise.** Choosing an opponent at cast, the opponent drawing before the
  spell's other effects, and the promise switching the effect to "up to three".
  Needed by Dewdrop Cure.
- **"Number of creatures you control" snapshot.** A locked-in count at resolution for
  a continuous effect; later changes to the board do not change the bonus. Needed by
  Chorus of Might.
- **Steal/other-seat parity.** Every primitive above must be reachable by the bot
  through the same resolver; a bot-only branch that mutates `OpponentState` directly is
  a parity bug. The bot currently has no trigger stack at all.

---

## 1111. Rain of Rust

- **scryfall_id:** `13a6ecc6-83c8-408b-8600-687cdb383ca9`
- **Name:** Rain of Rust (5DN 76, common; Fifth Dawn)
- **Cost / CMC:** `{3}{R}{R}` / 5 (entwined total: 5 + 4 = 9 mana)
- **Type line:** Instant
- **Colors / identity:** red / `R`
- **P/T / loyalty:** none / none
- **Keywords (catalog):** Entwine
- **Oracle text:**

  > Choose one —
  > • Destroy target artifact.
  > • Destroy target land.
  > Entwine {3}{R} (Choose both if you pay the entwine cost.)

### What must be implemented

1. **Modal spell, "choose one", with an optional entwine that changes the count.**
   As the spell is cast the controller chooses exactly one mode. If and only if the
   controller also pays the entwine cost `{3}{R}`, the controller chooses **both**
   modes instead. Entwine is an optional additional cost paid at cast time (alongside
   the printed `{3}{R}{R}`), not at resolution, and not an X. Paying it is all-or-
   nothing: you cannot pay entwine and choose only one mode.
   - Mode 1: destroy target artifact.
   - Mode 2: destroy target land.
   - Each chosen mode has its own target. The same permanent may legally be targeted
     by both modes only if it is both an artifact and a land (an artifact land); the
     two targets are separate target instances.
   - A mode whose target set is empty cannot be chosen. Mode 1 needs at least one
     artifact on the battlefield; mode 2 needs at least one land.
2. **Target selection at cast, recheck at resolution.**
   - "Target artifact" is any artifact permanent, any controller, including artifact
     creatures, Equipment, Treasures and artifact lands.
   - "Target land" is any land permanent, any controller, including basic lands,
     nonbasic lands and artifact lands.
   - Targets are chosen as the spell is cast. Protection from red prevents the spell
     from targeting a permanent with protection from red (the spell is red), but does
     not prevent destruction by itself; hexproof (an opponent's permanent) and shroud
     also prevent targeting. Ward triggers on targeting; if unpaid, the whole spell is
     countered.
3. **Resolution order and partial fizzle.** With both modes chosen, they resolve in
   printed order: artifact first, then land. Resolution checks each target separately.
   - If one mode's target is illegal at resolution, that mode does nothing; the other
     still resolves.
   - If **all** chosen modes' targets are illegal, the spell is removed from the stack
     and does nothing (it does not get to destroy a stale or new target).
   - If the spell is countered (including by unpaid ward), neither mode happens.
4. **Destroy semantics.** "Destroy" is not "exile" and not "sacrifice":
   - Indestructible or "can't be destroyed" makes the destroy do nothing.
   - Regeneration replaces the destroy (tap, remove all marked damage, remove from
     combat).
   - "If it would be destroyed, exile it instead" replaces the destroy with exile.
   - A token is destroyed and then ceases to exist.
   - A commander destroyed this way may be moved to the command zone instead of the
     graveyard; if so, it does not die and dies-triggers do not fire.
   - Destroying an artifact that is also a creature is creature destruction for
     dies-trigger purposes; destroying a land is not a creature death.
5. **Color/timing.** It is an instant, so it can be cast any time the caster has
   priority, including in response to the artifact/land being sacrificed or to a
   land-drop trigger. It uses the stack and can be responded to. It is red for
   protection and color-matters effects.
6. **Mana value and copies.** Mana value is always 5, whether or not entwine was paid.
   A copy of the spell copies the chosen modes (and, if the copy is created with new
   targets allowed, new targets). A copy is not cast, so it pays no entwine; its modes
   are fixed by the copy effect.

### Choices the seats must expose (H / B)

- **H:** whether to pay entwine; which one mode to choose if not entwined; which
  artifact and/or land to target; whether to target the same artifact land with both
  modes.
- **B:** must use the same mode chooser, the same entwine payment decision, the same
  per-mode target legality and the same printed-order resolution. The bot must not
  collapse the card into a single "destroy artifact or land" choice, must not choose
  an entwine mode with no legal target, and must not pay entwine when it cannot afford
  the full `{3}{R}{R}{3}{R}`.
- Neither seat may destroy before targets are rechecked, reorder land before artifact,
  or treat entwine as "choose one or more" (it is "choose both or choose one").

### Edge cases

- Entwine not paid, only mode 1 chosen: one artifact destroyed; no land.
- Entwine not paid, only mode 2 chosen: one land destroyed.
- Entwine paid: both modes, artifact then land.
- Entwine paid but one target becomes illegal: the other still resolves.
- Both targets become illegal: spell fizzles; nothing happens.
- Target artifact is also a land (artifact land): it can be targeted by both modes;
  mode 1 destroys it, mode 2 fizzles (the permanent is gone). If it is indestructible,
  neither mode destroys it.
- Artifact has protection from red: illegal target; cannot be chosen. If it gains
  protection in response, that mode fizzles.
- Artifact is regenerated: destroy is replaced; it survives tapped with damage removed.
- Artifact is a token: destroyed, then ceases to exist.
- Land is a creature land: destroying it is a creature death; dies triggers fire.
- Artifact is an Equipment attached to a creature: it is destroyed; the Equipment goes
  to the graveyard and the bonus ends.
- Spell is countered: no modes.
- Opponent sacrifices the only artifact in response: that target is illegal; if mode 2
  is also chosen and legal, land still destroyed; if not, fizzle.
- Spell is copied: the copy has the same modes; a copy that allows new targets chooses
  them normally and does not pay entwine.

### Shared primitives needed

- **[new]** Modal spell engine: exactly-one vs entwined-both, per-mode targets,
  per-mode legality, printed-order resolution, partial and total fizzle.
- **[new]** Optional additional cost (`{3}{R}`) paid at cast, remembered on the spell
  object.
- **[new]** Destroy resolver with indestructible, regeneration, exile-replacement,
  protection, hexproof/shroud/ward, tokens and commander replacement.
- **[partial]** `parseManaCostDetailed` handles `{3}{R}{R}` and `{3}{R}`;
  `getTargetingSpec` returns a flat destroy spec but has no modes, no land-specific
  mode and no player targets. `parseCardEffects` tags one flat `destroy` and cannot
  represent "choose one".

---

## 1112. Esoteric Duplicator

- **scryfall_id:** `3dbb2755-97d9-492e-8697-5548160678c8`
- **Name:** Esoteric Duplicator (BIG 5, mythic; The Big Score)
- **Cost / CMC:** `{2}{U}` / 3
- **Type line:** Artifact — Clue
- **Colors / identity:** blue / `U`
- **P/T / loyalty:** none / none
- **Keywords (catalog):** none
- **Oracle text:**

  > Whenever you sacrifice this artifact or another artifact, you may pay {2}. If you do, at the beginning of the next end step, create a token that's a copy of that artifact.
  > {2}, Sacrifice this artifact: Draw a card.

### What must be implemented

1. **It is a noncreature artifact (Clue).** It has no P/T and is not a creature. It can
   be cast as an artifact spell at sorcery timing (no flash), enters untapped, can be
   sacrificed, destroyed, exiled, and is affected as an artifact. The `Clue` subtype is
   a normal artifact subtype and matters only to effects that reference Clues.
2. **Sacrifice trigger.** "Whenever you sacrifice this artifact or another artifact"
   triggers only when **you sacrifice** an artifact permanent, not when an artifact is
   destroyed, exiled, bounced or put into a graveyard by any other means.
   - "This artifact" covers Esoteric Duplicator itself; "another artifact" covers a
     different artifact permanent you control.
   - The trigger checks the controller at the time of the sacrifice. If you sacrifice
     an artifact, you control the trigger.
   - If Esoteric Duplicator is itself the sacrificed artifact, it is no longer on the
     battlefield when the trigger is put on the stack, but the trigger still exists and
     resolves (it uses the source's last-known information where needed). The ability
     is not a leaves-the-battlefield trigger; it is a sacrifice event trigger.
   - If several artifacts are sacrificed simultaneously, one trigger per artifact
     (including one for Esoteric Duplicator if it is among them), and each trigger is
     separate.
   - If you sacrifice an artifact as a cost of a spell or activated ability, the
     trigger fires after the cost is paid and goes on the stack above that spell or
     ability; it resolves before the spell/ability.
3. **Optional payment and the delayed trigger.** On resolution the controller may pay
   `{2}`. If they do, a delayed trigger is created: "at the beginning of the next end
   step, create a token that's a copy of that artifact."
   - Paying `{2}` is a resolution-time optional payment, not a cost of sacrificing and
     not a target. If the controller cannot or does not pay, no delayed trigger is
     created.
   - The delayed trigger's controller is the player who paid.
   - "The next end step" means the next end step that begins. If the trigger resolves
     before the current turn's end step, the copy is made in the current turn's end
     step. If it resolves during the end step (or after it began), the copy waits for
     the following turn's end step.
   - If the end step is skipped, the delayed trigger waits for the next end step that
     actually occurs.
   - If the player leaves the game before the delayed trigger resolves, nothing is
     created.
4. **Copy of "that artifact" with last-known information.** "That artifact" is the
   sacrificed permanent, identified by the sacrifice event, not by name. The copy uses
   the object's copiable values as it last existed on the battlefield:
   - If the sacrificed artifact was a token, it still had last-known copiable values;
     the created token is a token copy of those characteristics (a token copy of a
     token).
   - If it was itself a copy of something, copy the copy's copiable values.
   - Counters, marked damage, tapped status, attachments, control and commander
     designation are not copied. The token is not a commander even if the original was.
   - If the card left the graveyard before the end step (e.g., was exiled), the copy
     is still made from last-known information.
   - The created token enters the battlefield as a new object; it is not "the same
     artifact" and does not carry the original's history.
5. **Second ability: `{2}, Sacrifice this artifact: Draw a card`.** This is an
   activated ability, not a mana ability. It can be activated any time the controller
   has priority, on any turn, at instant speed (the permanent is an artifact, not a
   creature, so summoning sickness is irrelevant). Costs: pay `{2}` and sacrifice
   Esoteric Duplicator. On resolution, draw one card.
   - Sacrificing Esoteric Duplicator as the cost triggers the first ability (it is
     "this artifact"). The sacrifice trigger goes on the stack above the draw ability
     and resolves first: the controller may pay `{2}` and set up the delayed copy, then
     the draw ability resolves and the controller draws.
   - If the draw is replaced or the library is empty, the draw ability still resolves
     as far as possible; the sacrifice has already happened.
6. **Timing and interaction.** The first ability is a triggered ability and can be
   responded to (Stifle). If it is countered, no payment and no copy. The second
   ability uses the stack and can be responded to; destroying Esoteric Duplicator in
   response to the activation does not stop the draw (the cost was already paid).

### Choices the seats must expose (H / B)

- **H:** whether to sacrifice an artifact; whether to pay `{2}` for each sacrifice
  trigger; which artifact to sacrifice (when several are legal); whether to activate
  the draw ability (which also triggers the first ability).
- **B:** must use the same sacrifice event, the same optional payment and the same
  delayed trigger. The bot must not create the copy immediately, must not skip the
  `{2}` payment, and must not copy an artifact that was merely destroyed (only
  sacrificed).
- Neither seat may treat the copy as entering at the moment of sacrifice, copy
  counters/attachments, or make the copy a commander.

### Edge cases

- Sacrifice another artifact, pay `{2}`: token copy at the next end step.
- Sacrifice another artifact, decline to pay: no copy.
- Sacrifice Esoteric Duplicator itself with the draw ability: first ability triggers,
  then the draw resolves; pay `{2}` to copy Esoteric Duplicator at the end step.
- Sacrifice Esoteric Duplicator to something else (not its own ability): same trigger,
  same optional copy.
- Two Esoteric Duplicators, sacrifice one: the sacrificed one triggers for "this
  artifact"; the other triggers for "another artifact". Each may pay `{2}` separately;
  two delayed copies.
- Artifact is destroyed (not sacrificed): no trigger.
- Artifact is exiled from the graveyard before the end step: the copy still uses
  last-known information.
- Sacrificed artifact was a token: create a token copy of that token's last-known
  characteristics.
- Sacrificed artifact had +1/+1 counters: the copy does not get them (they are not
  copiable).
- Sacrificed artifact was a copy: copy the copiable values it had.
- Trigger is countered (Stifle): no payment, no delayed trigger.
- End step is skipped: copy waits for the next end step that occurs.
- The delayed trigger resolves after the player has lost: it does not happen.
- Sacrifice happens during the end step: the "next end step" is the following turn's.
- Multiple sacrifices in one turn: each trigger creates its own delayed trigger; all
  copies are made at the same end step.

### Shared primitives needed

- **[new]** Sacrifice event bus separate from destruction, with per-permanent triggers
  and last-known information.
- **[new]** Optional resolution-time payment (`{2}`) that gates a delayed trigger.
- **[new]** Delayed trigger scheduled for "the beginning of the next end step".
- **[new]** Copy effect over an artifact's copiable values, including a token or a card
  that has left the battlefield, producing a token that is not a commander.
- **[new]** Explicit token descriptor for the copied artifact (the engine cannot derive
  it from `create_token` names or `buildTokenCard`).
- **[partial]** `parseCardEffects` sees the "create ... token" text but would tag a
  generic token, and it cannot express the sacrifice condition, the `{2}` optional
  payment or the delayed timing. `parseManaCostDetailed` handles `{2}` and `{2}{U}`.

---

## 1113. Scholar of Stars

- **scryfall_id:** `5fc4498e-24e6-40e9-8cd5-f42220366664`
- **Name:** Scholar of Stars (CMR 92, common; Commander Legends)
- **Cost / CMC:** `{3}{U}` / 4
- **Type line:** Creature — Human Artificer
- **Colors / identity:** blue / `U`
- **P/T:** 3/2
- **Keywords (catalog):** none
- **Oracle text:**

  > When this creature enters, if you control an artifact, draw a card.

### What must be implemented

1. **Enter-the-battlefield trigger with an intervening "if".** The ability triggers
   whenever Scholar of Stars enters the battlefield from any zone (cast, reanimated,
   blinked, token copy, put onto the battlefield). The trigger goes on the stack after
   entry and can be responded to or countered.
   - The intervening-if "if you control an artifact" is checked **twice**: once
     immediately after the event, to decide whether the ability triggers at all, and
     again as the ability resolves. If the condition is false at trigger time, the
     ability does not trigger and does not "wait" for an artifact to appear. If the
     condition is true at trigger time but false at resolution, the ability does
     nothing (no draw). If it is true at both, the controller draws one card.
   - Artifact includes artifact creatures, Equipment, Treasures, Clues, Vehicles and
     any token artifact. It does not include a non-artifact permanent that merely has
     an artifact-related ability.
   - Scholar of Stars is normally not an artifact, so it does not satisfy its own
     condition unless another effect makes it an artifact.
2. **Controller.** The "you" is the controller of the trigger. The trigger's
   controller is the player who controlled Scholar of Stars when it entered. If it
   enters under another player's control, that player's artifacts are counted and that
   player draws. If the permanent changes controller before the trigger resolves, the
   original player still controls the trigger and still checks their own artifacts and
   draws.
3. **Draw semantics.** One card is drawn; draw replacement effects apply ("if you
   would draw, instead ..."), and drawing from an empty library loses the game as a
   state-based action after the ability finishes resolving. It is not a "may".
4. **No targeting.** The ability has no targets. Hexproof, shroud, protection and
   player hexproof are irrelevant. It resolves even if Scholar of Stars leaves the
   battlefield before resolution.
5. **Zone-change details.** If Scholar enters and leaves simultaneously (e.g., dies to
   a state-based action), the trigger still goes on the stack and resolves; the
   controller draws if they controlled an artifact at both check points. If the
   artifact that satisfied the condition leaves before resolution, no draw.

### Choices the seats must expose (H / B)

- **H:** none beyond whether to cast/blink Scholar and whether to keep an artifact;
  the trigger is mandatory.
- **B:** none; the bot must use the same intervening-if checks and the same draw event.
  It must not draw unconditionally on entry, and it must not skip the trigger when
  Scholar is reanimated, blinked or token-copied.
- Neither seat may check the artifact only at resolution, only at trigger time, or
  count another player's artifact for its own "you control".

### Edge cases

- Scholar enters with an artifact on the battlefield: trigger, draw.
- Scholar enters with no artifact: no trigger; an artifact appearing later does not
  cause a retroactive draw.
- Scholar enters with an artifact, artifact is destroyed in response: trigger resolves,
  condition false, no draw.
- Scholar enters with an artifact and another artifact appears in response: condition
  true at resolution, draw (the "if" is a state check, not an event count).
- Scholar enters under an opponent's control: that opponent's artifacts count; that
  opponent draws.
- Scholar changes controller before resolution: the original controller checks their
  own artifacts and draws.
- Scholar is a token copy: ETB triggers; its controller checks and draws.
- Scholar is blinked: it is a new object; the ETB triggers again.
- Scholar is countered: it never enters; no trigger.
- Scholar enters and dies simultaneously: trigger still resolves; draw if the
  condition was true.
- The only artifact is a Treasure token that is sacrificed for mana in response: no
  draw.
- The artifact is a Vehicle that is not currently a creature: it is still an artifact;
  condition true.

### Shared primitives needed

- **[new]** Real ETB trigger emitted from every entry path, with an intervening-if
  recheck at resolution.
- **[new]** Control state query ("do I control an artifact?") evaluated for the
  trigger's controller at two moments.
- **[new]** Draw event with replacement and empty-library handling shared by both
  seats.
- **[partial]** `parseCardEffects` tags the draw but ignores the intervening-if and the
  entry condition; `parsePhaseTriggers` does not model ETB triggers.

---

## 1114. Lilah, Undefeated Slickshot

- **scryfall_id:** `e21f90ea-5934-4757-8515-38ef116afac1`
- **Name:** Lilah, Undefeated Slickshot (OTJ 217, rare; Outlaws of Thunder Junction)
- **Cost / CMC:** `{1}{U}{R}` / 3
- **Type line:** Legendary Creature — Human Rogue
- **Colors / identity:** red and blue / `R,U`
- **P/T:** 3/3
- **Keywords (catalog):** Plot, Prowess
- **Oracle text:**

  > Prowess (Whenever you cast a noncreature spell, this creature gets +1/+1 until end of turn.)
  > Whenever you cast a multicolored instant or sorcery spell from your hand, exile that spell instead of putting it into your graveyard as it resolves. If you do, it becomes plotted. (You may cast it as a sorcery on a later turn without paying its mana cost.)

### What must be implemented

1. **Prowess (triggered ability, layer 7c pump).** Whenever Lilah's controller casts a
   noncreature spell, Lilah gets +1/+1 until end of turn.
   - It triggers on **cast**, not on resolution, and it triggers even if the spell is
     later countered or fails to resolve.
   - A noncreature spell is any spell whose types do not include creature: artifact,
     enchantment, instant, sorcery, planeswalker, battle (and kindred if present). A
     spell with multiple types is noncreature only if creature is not among them.
   - Copies are not cast, so copying a spell does not trigger prowess. Casting a card
     from any zone (hand, graveyard with flashback/disturb, exile with plot) does
     trigger if it is a noncreature spell.
   - The pump is a continuous +1/+1 until end of turn (layer 7c), not a +1/+1 counter.
     It cannot be proliferated and does not trigger counter-placement effects. Multiple
     prowess triggers stack; each is its own continuous effect.
   - The pump ends during the cleanup step of the current turn.
   - Lilah must be on the battlefield under the caster's control when the spell is
     cast for the trigger to exist. If Lilah enters after the cast, no retroactive
     trigger. If Lilah leaves before the prowess trigger resolves, the trigger still
     resolves but the permanent is gone and no pump applies.
2. **Plot replacement (the second ability).** This is a triggered ability that fires
   when the controller casts a multicolored instant or sorcery spell **from their
   hand**. It goes on the stack above the spell and resolves before the spell; on
   resolution it creates a replacement effect for that spell: "exile that spell
   instead of putting it into your graveyard as it resolves." If the spell is exiled
   this way, it becomes plotted.
   - Conditions, all required: (a) the spell is cast (not copied, not put onto the
     stack); (b) it is an instant or sorcery; (c) it is multicolored (two or more
     colors in its color); (d) it was cast from the caster's hand; (e) Lilah is on the
     battlefield under that player's control at the time of the cast.
   - If the trigger is countered (e.g., Stifle), the replacement effect is not created
     and the spell goes to the graveyard normally after resolving.
   - If Lilah leaves the battlefield after the trigger resolves, the already-created
     replacement effect still applies (it is independent of the source once created).
   - The replacement applies only "as it resolves". A spell that is countered, or that
     fails to resolve because all its targets are illegal, is put into the graveyard
     from the stack, not "as it resolves"; the replacement does not apply and the card
     is not plotted.
   - If another replacement effect also changes where the resolving spell goes, apply
     replacement ordering. Lilah's effect replaces the graveyard destination with
     exile; it does not prevent the spell from resolving.
   - "If you do" refers to the exile actually happening; if some other effect already
     exiled or otherwise moved the spell, it is not plotted by this ability.
3. **Plotted status and casting on a later turn.** A card that becomes plotted is in
   exile with a plot marker. Its controller may cast it **as a sorcery on a later
   turn** without paying its mana cost.
   - "Later turn" excludes the turn it became plotted; it cannot be cast in the same
     turn.
   - "As a sorcery" means the caster's own main phase, their turn, an empty stack, and
     they have priority.
   - "Without paying its mana cost" waives only the mana cost. Additional costs
     (kickers, "as an additional cost", life payments) still apply. If the card has
     `{X}` in its mana cost, X is 0 because no mana is being paid for it.
   - The plotted card is still the same card; its color, types, name, mana value and
     abilities are unchanged. Casting it triggers cast triggers (including prowess).
   - If the plotted card leaves exile by any other means, the plot permission ends.
   - If the card is an instant, it is still cast at sorcery timing because that is the
     permission plot grants; it cannot be cast at instant speed unless another effect
     allows it.
   - Plotting the same card twice is impossible while it stays exiled; if it is cast
     and later plotted again, it is a new plot instance.
4. **Legend rule.** Lilah is legendary. If a player controls two legendary permanents
   named Lilah, Undefeated Slickshot, that player chooses one to keep and the other is
   put into its owner's graveyard as a state-based action.

### Choices the seats must expose (H / B)

- **H:** which spells to cast to grow Lilah; which multicolored instant/sorcery to plot;
  when to cast a plotted card on a later turn; which targets the plotted spell gets.
- **B:** must use the same cast trigger, the same multicolored/from-hand test, the same
  replacement effect and the same "later turn, as a sorcery, no mana cost" permission.
  The bot must not plot a monocolored spell, a creature spell, a spell cast from exile
  or graveyard, or a spell that was countered, and must not treat the plotted card as
  castable immediately.
- Neither seat may apply prowess as a counter, apply it on resolution instead of cast,
  or re-plot a card that resolved from exile.

### Edge cases

- Cast a multicolored instant from hand, it resolves: trigger, replacement, exile it
  instead of graveyard, becomes plotted.
- Cast a monocolored instant from hand: no plot trigger (prowess still triggers if
  noncreature).
- Cast a multicolored creature spell from hand: no plot trigger; prowess does not
  trigger for a creature spell.
- Cast a multicolored instant from the graveyard (flashback) or exile: no plot trigger
  (not from hand).
- Cast a multicolored instant from hand and it is countered: the plot trigger resolves
  first and creates the replacement, but the spell is countered and goes to the
  graveyard; it is not exiled or plotted.
- Cast a multicolored instant from hand and all its targets become illegal: it is
  removed from the stack and goes to the graveyard; not plotted.
- Lilah is destroyed in response to the cast trigger: the trigger still resolves and
  creates the replacement; the spell is still exiled and plotted.
- Lilah leaves before the cast: no trigger.
- The plot trigger is countered: the spell resolves normally and goes to the
  graveyard.
- Plotted card is cast on a later turn: cast as a sorcery, no mana cost, additional
  costs still paid, triggers cast triggers.
- Plotted card is cast on the same turn: illegal.
- Plotted card has `{X}`: X = 0.
- Plotted card leaves exile: no longer plotted.
- Two multicolored instants from hand in one turn: two plot triggers, two plotted
  cards.
- Prowess with two noncreature spells: +2/+2 until end of turn; each pump is separate.
- Prowess pump then Lilah blocks/attacks: apply the pump in layer 7c; it is not a
  counter.
- Lilah is a copy or a token copy: prowess and plot work from the copy's text; legend
  rule applies if legendary.
- Two Lilahs: legend rule; the extra goes to the graveyard.

### Shared primitives needed

- **[new]** Cast-trigger pipeline with a real stack and a per-spell object that can
  carry a created replacement effect.
- **[new]** Layer 7c +1/+1 until end of turn with duration cleanup, stacking multiple
  triggers.
- **[new]** Replacement-effect registry: replace "put into graveyard as it resolves"
  with exile, with applicability and ordering.
- **[new]** Plot status on an exiled card, "later turn" tracking, cast-as-a-sorcery
  permission, and "without paying its mana cost" while still paying additional costs.
- **[new]** Multicolored spell test and "cast from hand" tracking on a spell object.
- **[new]** Legend-rule state-based action.
- **[partial]** `isInstantSpeed`, `cardHasKeyword` and `parseManaCostDetailed` are
  incidental only; `parseCardEffects` would tag the words "plot"/"exile" but cannot
  model the replacement or the permission.

---

## 1115. Fortress Crab

- **scryfall_id:** `324681da-a28e-47ec-9810-5678de53e494`
- **Name:** Fortress Crab (M20 60, common; Core Set 2020)
- **Cost / CMC:** `{3}{U}` / 4
- **Type line:** Creature — Crab
- **Colors / identity:** blue / `U`
- **P/T:** 1/6
- **Keywords (catalog):** none
- **Oracle text:** *(empty — no rules text)*

### What must be implemented

1. **A vanilla creature.** Fortress Crab has no abilities, no triggers, no activated
   abilities, no replacement effects and no choices. Its entire rules content is its
   printed characteristics: mana cost `{3}{U}`, mana value 4, blue, creature with the
   Crab subtype, base power 1, base toughness 6, no keywords.
2. **Normal creature rules still apply.** It is cast as a creature spell at sorcery
   timing, uses the stack, can be countered, enters with summoning sickness unless it
   gains haste, can attack (subject to tapped/summoning sickness/Defender), can block,
   can be targeted and affected by everything that affects creatures, and dies from
   lethal damage, 0 toughness or destruction. Its high toughness is the only practical
   feature.
3. **No text must not mean "unsupported".** An empty `oracle_text` and empty `keywords`
   are the correct catalog values. The engine must classify the card as a supported
   vanilla creature and read its P/T and cost from the row, not fall through to an
   "unknown card" path.
4. **Color and type relevance.** It is blue for color-matters effects and protection,
   and a Crab for subtype-matters effects. It is not an artifact, not a Human and not a
   token.

### Choices the seats must expose (H / B)

- **H:** no rules choices. The only decisions are ordinary play decisions (when to
  cast it, whether to attack or block with it).
- **B:** no rules choices; the bot must play it as a normal creature using the shared
  creature/combat resolver, not as a special case or an unsupported card.
- Neither seat may invent an ability, a keyword or a token/copy status for it.

### Edge cases

- Cast for `{3}{U}`: enters as a 1/6 blue Crab.
- Summoning sickness: cannot attack or use a `{T}` ability (it has none) the turn it
  enters unless it gains haste.
- Damage: 6 marked damage kills it; 5 does not. A deathtouch source kills it with 1
  damage.
- Toughness reduction: a −6/−6 or greater effect kills it; −5/−5 leaves it at 1
  toughness.
- Pump/counters: +1/+1 counters and continuous pumps raise power and toughness; the
  scalar counter model is enough for this card alone, but must still be the shared
  counter model, not a private shortcut.
- It can block a large attacker and survive if the damage is less than 6.
- It can be sacrificed, exiled, bounced, tucked, destroyed, or have its controller
  changed; nothing special happens.
- A copy or token copy is a 1/6 blue Crab with no abilities.
- It is not a Human, so "non-Human" effects can choose it.
- It is not an artifact, so "control an artifact" does not count it.
- It is a Crab, so Crab tribal effects apply.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` handles `{3}{U}`; `isPermanentCard`;
  `canCreatureAttack`; `getEffectiveCreaturePower` (with the shared counter store).
- **[new]** The shared creature model must accept a card with no abilities and still
  support blocking, damage, state-based actions and counters for both seats.
- **[new, Rust core only]** `src/game/mod.rs` `VanillaCreature { generic_cost: u8 }`
  cannot represent a colored pip such as `{U}`; Fortress Crab must either extend that
  definition or stay out of the experimental core. It must not be silently accepted as
  a generic-cost creature.
---

## 1116. Protege's Awakening

- **scryfall_id:** `a08c7ec2-4c6a-4db2-85a7-41afe8731523`
- **Name:** Protege's Awakening (FRA 37, common; Reality Fracture)
- **Cost / CMC:** `{3}{U}` / 4
- **Type line:** Sorcery
- **Colors / identity:** blue / `U`
- **P/T / loyalty:** none / none
- **Keywords (catalog):** Surveil, Empower Jace (neither is a keyword ability; `Surveil`
  is a keyword action and `Empower Jace` is defined only by the reminder text)
- **Oracle text:**

  > Empower Jace 6. (Put six loyalty counters on a Jace token you control. If you don't control one, first create a blue Jace planeswalker token with "[−1]: Surveil 1" and "[−3]: Draw a card.")
  > Draw a card.

### What must be implemented

1. **Sorcery timing and resolution order.** Cast at sorcery timing (main phase, own
   turn, empty stack) unless another effect grants flash. It uses the stack and can be
   countered. If it resolves, perform the empower instruction first, then "Draw a
   card." If it is countered or fails to resolve (no legal targets is irrelevant — it
   has no targets), nothing happens.
2. **"Empower Jace 6" is a keyword action defined by the reminder text.**
   - **If you control a Jace token:** put six loyalty counters on a Jace token you
     control. If you control more than one, choose one; the instruction does not affect
     all of them and is not optional. "Jace token" means a token permanent that is a
     Jace — the reminder treats it as a planeswalker token, so the engine must define
     the predicate from token data, not from a name substring on arbitrary permanents.
   - **If you control no Jace token:** first create a blue Jace planeswalker token with
     the two loyalty abilities `[−1]: Surveil 1` and `[−3]: Draw a card.`, then put six
     loyalty counters on it. The creating and the counter placement happen during the
     same resolution; state-based actions are not checked between them, so the token is
     not put into the graveyard for having 0 loyalty before the counters arrive.
   - "First create" means the creation is a prerequisite of the counter placement; if
     token creation is replaced or prevented and no Jace token results, there is no
     token to receive the counters and that part does nothing. The following draw still
     happens.
3. **The Jace token's characteristics.** The reminder fixes: token, blue, planeswalker,
   Jace, two loyalty abilities. It does **not** state the token's name, supertypes,
   starting loyalty, or whether it is legendary. The engine must take those from an
   explicit token descriptor and must not infer "legendary" from the reminder. If the
   descriptor is legendary and the controller already controls a legendary permanent
   with the same name, the legend rule applies as a state-based action when the token
   enters.
   - The token enters the battlefield as a planeswalker (not a creature). It can be
     attacked, targeted as a planeswalker, damaged (damage removes loyalty) and put
     into its owner's graveyard at 0 loyalty as a state-based action. Indestructible
     does not prevent the 0-loyalty SBA.
   - Its loyalty abilities are activated abilities with loyalty costs, not mana
     abilities. They may be activated only at sorcery timing (the controller's main
     phase, their turn, empty stack, priority), once per turn per permanent, and only
     if the token has at least the loyalty to pay.
     - `[−1]: Surveil 1` removes one loyalty counter, then surveil 1 (look at the top
       card; put it into the graveyard or leave it on top).
     - `[−3]: Draw a card` removes three loyalty counters, then draw one card.
     - If a cost brings the token to 0 loyalty, the token is put into the graveyard as
       a state-based action after the ability is on the stack, but the ability still
       resolves.
4. **Draw a card.** After the empower instruction, the controller draws one card. Draw
   replacement effects apply; drawing from an empty library loses the game as a
   state-based action after the spell finishes resolving. The draw is not conditional
   on the token existing or on any loyalty being placed.
5. **Copies and control.** A copy of the spell is controlled by the copy's controller;
   that player performs the empower and draws. The token is created under that
   player's control. "You control a Jace token" is evaluated at resolution for the
   spell's controller.
6. **Text-tagging hazard.** The reminder text contains "Surveil 1" and a second "Draw
   a card." The current text tagger scans the whole Oracle string, so a naive pass
   would add an extra surveil and a second draw that the spell does not perform. The
   engine must parse the actual instruction, not the reminder.

### Choices the seats must expose (H / B)

- **H:** if several Jace tokens are controlled, which one receives the six loyalty
  counters; otherwise none. Later, which loyalty ability to activate and when; whether
  to attack the token (for the opponent).
- **B:** must use the same token predicate, the same "choose one Jace token" choice,
  the same create-then-add-counters sequence, and the same loyalty timing and
  once-per-turn gate. The bot must not treat the reminder's surveil/draw as extra
  spell effects, must not put counters on all Jace tokens, and must not activate two
  loyalty abilities in one turn.
- Neither seat may create the token when a Jace token is already controlled, or add
  loyalty without choosing a single token.

### Edge cases

- No Jace token: create the token, put six loyalty counters on it, draw a card.
- One Jace token: put six loyalty counters on it, draw.
- Two Jace tokens: choose one; it gets six; the other is unchanged; draw.
- Jace token is phased out: it is treated as though it does not exist for effects, so
  it cannot receive the counters; whether it satisfies "you control a Jace token" for
  the create branch is an engine decision the phased-out model must make explicitly.
- Spell is countered: no token, no counters, no draw.
- Spell is copied: the copy's controller does the whole instruction for themselves.
- Token creation is replaced/prevented: no token receives counters; the draw still
  happens (if the spell resolves).
- Loyalty counter placement is replaced ("put twice that many"): the token gets 12, not
  6.
- The token is at 1 loyalty and activates `[−1]`: cost paid, token at 0, ability on the
  stack, token put into the graveyard as an SBA, surveil still resolves.
- The token is at 2 loyalty and tries `[−3]`: illegal; cannot activate.
- The token is attacked and takes 6 damage: six loyalty removed; at 0 it is put into
  the graveyard.
- The token is a planeswalker and not a creature: it cannot attack or block, and
  creature-only effects do not affect it.
- If the token descriptor is legendary and another legendary Jace is controlled: legend
  rule chooses one.
- The spell's own draw is replaced: apply the replacement; no extra draw from the
  reminder.
- Empty library after the empower: draw fails; the player loses as an SBA after the
  spell resolves.

### Shared primitives needed

- **[new]** Empirical "Empower Jace N" action: token predicate, choose one, create the
  token if none, then put N loyalty counters on it.
- **[new]** Explicit token descriptor for a blue Jace planeswalker with starting
  loyalty and the two loyalty abilities.
- **[new]** Planeswalker framework: loyalty counters, sorcery-only loyalty timing,
  one loyalty ability per turn per permanent, loyalty costs, 0-loyalty SBA, damage to
  planeswalkers and attackable planeswalkers.
- **[new]** Real surveil (choice of top/graveyard) and draw with replacement/empty-
  library handling.
- **[new]** Legend-rule SBA if the token descriptor is legendary.
- **[partial]** `parseCardEffects` tags the main draw and would also tag the reminder's
  "Surveil 1" and second "Draw a card"; it cannot model the empower at all.

---

## 1117. Lunarch Veteran // Luminous Phantom

- **scryfall_id:** `438e3302-daf9-436b-8b08-24b3f33295f6`
- **Name:** Lunarch Veteran // Luminous Phantom (INR 32, common; Innistrad Remastered)
- **Cost / CMC:** `{W}` / 1 (front face; the back face is cast with disturb for
  `{1}{W}`)
- **Type line:** Creature — Human Cleric // Creature — Spirit Cleric
- **Colors / identity:** white / `W`
- **P/T:** 1/1 (both faces)
- **Keywords (catalog):** Flying, Transform, Disturb (Flying belongs to the back face
  only; the front face has no flying)
- **Oracle text (front / back):**

  > Whenever another creature you control enters, you gain 1 life.
  > Disturb {1}{W} (You may cast this card from your graveyard transformed for its disturb cost.)
  > —
  > Flying
  > Whenever another creature you control leaves the battlefield, you gain 1 life.
  > If Luminous Phantom would be put into a graveyard from anywhere, exile it instead.

### What must be implemented

1. **Double-faced model.** The card has two faces with separate characteristics and
   separate ability sets. The engine must know which face is up on the battlefield,
   which face is on the stack, and that a card in a graveyard is front face up. The
   merged `oracle_text`/`type_line`/`keywords` catalog row is a display convenience
   only; using it directly would give the front face flying, both life triggers at
   once and the back face's self-exile replacement while the front face is up.
2. **Front face — Lunarch Veteran.** A 1/1 white Human Cleric with the triggered
   ability "Whenever another creature you control enters, you gain 1 life."
   - It triggers on any creature entering the battlefield under the controller's
     control, from any entry path, including tokens and token copies.
   - "Another" excludes Lunarch Veteran itself; its own entry does not trigger it.
   - If several creatures enter simultaneously, one trigger per creature.
   - The trigger goes on the stack after the entry event and can be responded to. Its
     controller is the player who controlled Lunarch Veteran when the creature
     entered. If Lunarch Veteran leaves before the trigger resolves, the trigger still
     resolves and that player gains the life.
   - Life gain is one event of 1 life per trigger: it is not damage and not life loss.
     "Can't gain life", life-gain replacements and "whenever you gain life" triggers
     apply.
   - If the entering creature is controlled by another player, no trigger.
3. **Disturb `{1}{W}` (front face).** Disturb is an alternative way to cast the card
   from its owner's graveyard, transformed, for `{1}{W}`.
   - It may be used only while the card is in its owner's graveyard, front face up, and
     the owner has priority at a time they could cast a creature spell (sorcery timing;
     the back face is a creature and neither face has flash). Another effect that
     grants flash would change the timing.
   - The spell on the stack is the back face, Luminous Phantom. If it resolves, it
     enters transformed. If it is countered, the card is put into its owner's graveyard
     front face up (unless the back face's own replacement applies — see below).
   - Disturb is an alternative cost, not an additional cost. Cost modifiers apply to it.
   - A card cast with disturb is still the same card: it can be exiled, returned to
     hand, etc. If it returns to a graveyard front face up, disturb can be used again.
4. **Back face — Luminous Phantom.** A 1/1 white Spirit Cleric with flying and two
   abilities.
   - **Flying:** evasion; enforced in combat, not just a text flag.
   - **"Whenever another creature you control leaves the battlefield, you gain 1
     life."** Triggers when another creature controlled by Luminous Phantom's
     controller leaves the battlefield for any zone (dies, is exiled, bounced, tucked,
     returned to command zone). It does not trigger for phasing out (phasing does not
     change zones) and does not trigger for Luminous Phantom itself ("another"). One
     trigger per creature leaving; simultaneous leaves produce multiple triggers. The
     trigger's controller is the player who controlled Luminous Phantom at the time;
     "you" at resolution is that player. Life gain is one event of 1 life per trigger.
   - **"If Luminous Phantom would be put into a graveyard from anywhere, exile it
     instead."** This is a replacement effect, not a trigger, and it functions from any
     zone in which the card is Luminous Phantom. It replaces the graveyard destination
     with exile:
     - If Luminous Phantom dies (battlefield to graveyard), it is exiled instead; it
       does not die, so dies-triggers do not fire for it.
     - If the Luminous Phantom spell is countered (stack to graveyard), the card is
       exiled instead of going to the graveyard.
     - If it would be discarded from hand, milled from library, or otherwise put into a
       graveyard from any zone, exile it instead.
     - If another replacement effect also applies, order the replacements correctly.
     - Exiling instead is not a death and does not trigger "dies" or "leaves the
       battlefield" for Luminous Phantom (though other creatures leaving still trigger
       its second ability).
5. **Transform/face state.** Transforming does not change control, tapped status,
   counters or attachments. A double-faced card that leaves the battlefield goes to its
   owner's graveyard front face up (subject to the back face's replacement). A token
   copy of a face copies that face's characteristics. A copy of Luminous Phantom copies
   its abilities including the self-exile replacement (it is a token, so it ceases to
   exist instead of being exiled when it leaves; the replacement is irrelevant for a
   token that would cease to exist).

### Choices the seats must expose (H / B)

- **H:** whether to cast the front face normally or use disturb from the graveyard;
  which face to use; ordinary attack/block choices for the back face.
- **B:** must use the same face model, the same ETB/leaves triggers, the same life-gain
  event, the same disturb cost and timing, and the same self-exile replacement. The
  bot must not give the front face flying, must not fire the leaves trigger while the
  front face is up, and must not let Luminous Phantom die to the graveyard.
- Neither seat may treat the merged catalog row as one face or sum the two life
  triggers into one card.

### Edge cases

- Lunarch Veteran enters: no self-trigger (it is not "another").
- Another creature enters under your control: gain 1 life.
- Two creatures enter simultaneously: two triggers, 2 life.
- A token creature enters: trigger, 1 life.
- An opponent's creature enters: no trigger.
- Lunarch Veteran is destroyed in response to a creature entering: the trigger still
  resolves; you gain 1 life.
- Cast Lunarch Veteran normally: front face, no flying, ETB trigger only.
- Cast it with disturb from the graveyard: back face Luminous Phantom, flying, leaves
  trigger, self-exile replacement.
- Disturb is used while the card is not in the graveyard: illegal.
- Disturb is used at instant timing without flash: illegal.
- Luminous Phantom dies: exiled instead; no dies trigger; its own leaves trigger does
  not trigger for itself.
- Another creature you control leaves: gain 1 life.
- Another creature is exiled instead of dying: it still left the battlefield; trigger,
  gain 1 life.
- Another creature is bounced: left the battlefield; trigger.
- Another creature phases out: it did not leave; no trigger.
- Luminous Phantom is countered as a spell: the card is exiled instead of going to the
  graveyard (replacement functions on the stack).
- Luminous Phantom is discarded from hand: exiled instead of graveyard.
- Luminous Phantom is milled: exiled instead of graveyard.
- Luminous Phantom is returned to hand: it goes to hand; the replacement does not
  apply (hand is not a graveyard).
- Luminous Phantom is put into the command zone: not a graveyard; replacement does not
  apply.
- A token copy of Luminous Phantom leaves the battlefield: it ceases to exist; the
  exile replacement is irrelevant for a token.
- Two Luminous Phantoms and a creature leaves: each triggers; 2 life.
- The front face's card is in the graveyard after being countered front-face-up: the
  front face can be disturbed again.
- A card cast with disturb and then exiled: it is no longer in the graveyard; disturb
  is unavailable until it returns.

### Shared primitives needed

- **[new]** Double-faced / transform model: per-face characteristics, face identity in
  every zone, cast-transformed from graveyard, front-face-up in graveyard.
- **[new]** Disturb alternative cost and the cast-from-graveyard permission, with
  normal creature timing.
- **[new]** ETB "another creature you control enters" trigger, and leaves-the-
  battlefield "another creature you control leaves" trigger, with control snapshots
  and simultaneous events.
- **[new]** Life-gain event with replacement and life-gain triggers.
- **[new]** Replacement effect "would be put into a graveyard from anywhere → exile",
  functioning in every zone including the stack.
- **[new]** Flying enforcement in combat.
- **[partial]** `parseCardEffects` tags two separate `gain_life` 1 effects from the
  merged row and cannot distinguish faces; `cardHasKeyword` reports `Flying` for the
  whole row; `parseManaCostDetailed` handles `{W}` and `{1}{W}`.

---

## 1118. Dewdrop Cure

- **scryfall_id:** `666aefc2-44e0-4c27-88d5-7906f245a71f`
- **Name:** Dewdrop Cure (BLB 10, uncommon; Bloomburrow)
- **Cost / CMC:** `{2}{W}` / 3
- **Type line:** Sorcery
- **Colors / identity:** white / `W`
- **P/T / loyalty:** none / none
- **Keywords (catalog):** Gift
- **Oracle text:**

  > Gift a card (You may promise an opponent a gift as you cast this spell. If you do, they draw a card before its other effects.)
  > Return up to two target creature cards each with mana value 2 or less from your graveyard to the battlefield. If the gift was promised, instead return up to three target creature cards each with mana value 2 or less from your graveyard to the battlefield.

### What must be implemented

1. **Gift a card is a cast-time optional promise.** As the controller casts Dewdrop
   Cure, they may promise a gift to an opponent (choose one opponent). This is not a
   mana cost, not a target and not an additional cost in the usual sense; it is a
   choice recorded on the spell. It does not change the mana cost or mana value (3).
   - If the gift is promised, the chosen opponent draws a card **before the spell's
     other effects** during resolution. The draw is part of the spell's resolution, not
     a separate trigger and not a cost.
   - If the gift is not promised, no one draws from the gift, and the spell returns up
     to two cards.
   - If the spell is countered, the promise has no effect and no one draws.
   - "Before its other effects" means the gift draw happens first, then the return. If
     the draw triggers abilities, those triggers wait until the spell finishes
     resolving.
2. **Target set depends on the promise.** The controller chooses targets as the spell
   is cast, after deciding whether to promise:
   - No gift: up to two target creature cards in **your** graveyard, each with mana
     value 2 or less.
   - Gift promised: up to three target creature cards in **your** graveyard, each with
     mana value 2 or less. The wording is "instead", so it is three, not two plus one.
   - "Up to" means 0, 1, 2 (or 3) targets; zero targets is legal. Each target must be a
     creature card (not a token, not a permanent on the battlefield), in your
     graveyard, with mana value 2 or less, at cast and again at resolution.
   - Mana value is the card's mana value. For a double-faced card, use the front
     face's mana value. `{X}` in the mana cost is 0 for mana value.
   - A card with mana value 3 or greater is not a legal target even if its cost was
     reduced.
3. **Resolution.** If at least one target is legal, the spell resolves:
   - First, if the gift was promised, the chosen opponent draws a card.
   - Then return each legal target creature card from your graveyard to the
     battlefield. Cards that are no longer in the graveyard (or otherwise illegal) at
     resolution are not returned; the others still are.
   - Returned cards enter under their owner's control. Since they are in your
     graveyard, they are normally yours; if a card is owned by another player, it
     enters under that owner's control.
   - The cards enter the battlefield as new objects: they are creatures, have summoning
     sickness unless they have haste, and their ETB abilities trigger. They are not
     tokens.
   - If **all** targets are illegal at resolution, the spell does not resolve at all
     (CR 608.2b), so the gift draw does not happen either. If the spell had zero
     targets, it still resolves and the gift draw happens (if promised).
   - If the spell is countered, no draw and no return.
4. **Gift draw details.** The chosen opponent draws one card. Draw replacement effects
   apply to that opponent. If their library is empty, they lose as a state-based
   action after the spell finishes resolving (the return still happens first, since it
   is part of the same resolution). The gift draw is not a may for the opponent; the
   promise already chose them.
5. **Copies.** A copy of the spell copies the promise choice and the targets (unless
   the copy effect allows new targets). A copy's controller is the copy's controller;
   the "your graveyard" for the copy is that player's graveyard. A copy is not cast, so
   it cannot promise a new gift; it copies the original's promise state.

### Choices the seats must expose (H / B)

- **H:** whether to promise a gift; which opponent (in multiplayer); whether to choose
  two or three targets and which cards; whether to choose zero targets (and still let
  the opponent draw if promised).
- **B:** must use the same promise decision, the same target count switch (2 vs 3), the
  same mana-value filter, the same "your graveyard" restriction and the same
  draw-before-return ordering. The bot must not return three without promising, must
  not promise and still return only two, must not target non-creature cards or cards
  with mana value 3+, and must not draw for itself.
- Neither seat may treat the gift draw as happening after the return, as a trigger, or
  as optional for the opponent.

### Edge cases

- No gift, two targets: return two.
- No gift, three targets: illegal (only two targets allowed).
- Gift promised, three targets: return three; opponent draws first.
- Gift promised, two targets: legal ("up to three"); opponent draws first; return two.
- Gift promised, zero targets: spell resolves; opponent draws; no return.
- No gift, zero targets: spell resolves; nothing happens.
- All targets leave the graveyard in response: spell does not resolve; gift draw does
  not happen.
- One target leaves: it is not returned; the others are; gift draw still happens.
- Target has mana value 2: legal. Mana value 3: illegal.
- Target is a token: tokens are not cards in a graveyard; illegal.
- Target is a double-faced card with front-face mana value 2: legal.
- Target is a card owned by another player but in your graveyard: legal; it enters
  under its owner's control.
- Gift promised in a two-player game: the only opponent draws.
- Gift promised in multiplayer: choose one opponent; only that player draws.
- Opponent's library is empty: they lose after the spell resolves; the return still
  happened.
- Spell is countered: no gift draw, no return.
- Spell is copied: the copy uses the original promise state and the copy controller's
  graveyard for its targets (new targets only if the copy effect allows).
- Returned creature has an ETB trigger: it triggers after the return; the spell must
  finish resolving first.
- Returned creature is a Human: no special rule; it is just a creature.

### Shared primitives needed

- **[new]** Gift promise: choose an opponent at cast, record the promise on the spell,
  opponent draws before the spell's other effects.
- **[new]** Spell-level target count that changes with the promise (2 vs 3), with
  per-target legality and partial fizzle.
- **[new]** Target set "creature cards in your graveyard with mana value ≤ 2" and mana
  value computation across card shapes.
- **[new]** Graveyard-to-battlefield reanimation under owner's control, with entry
  replacements and summoning sickness.
- **[new]** "All targets illegal → spell does not resolve" rule, including suppressing
  the gift draw.
- **[partial]** `parseCardEffects` would tag the reminder's "they draw a card" as a
  draw for the caster and cannot express the return or the gift; `getTargetingSpec`
  has no graveyard or up-to-N target set; `parseManaCostDetailed` handles `{2}{W}`.

---

## 1119. Battle at the Helvault

- **scryfall_id:** `0de0eaeb-9b62-427d-9873-d84de1740ddc`
- **Name:** Battle at the Helvault (CMM 719, rare; Commander Masters)
- **Cost / CMC:** `{4}{W}{W}` / 6
- **Type line:** Enchantment — Saga
- **Colors / identity:** white / `W`
- **P/T / loyalty:** none / none
- **Keywords (catalog):** Vigilance (from the Avacyn token text — the Saga itself has
  no vigilance)
- **Oracle text:**

  > (As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)
  > I, II — For each player, exile up to one target non-Saga, nonland permanent that player controls until this Saga leaves the battlefield.
  > III — Create Avacyn, a legendary 8/8 white Angel creature token with flying, vigilance, and indestructible.

### What must be implemented

1. **Saga framework.** Battle at the Helvault is an enchantment with the Saga subtype
   and three chapters:
   - As it enters, its controller puts a lore counter on it (chapter I).
   - After its controller's draw step, that player puts another lore counter on it
     (chapter II, then chapter III on subsequent turns).
   - When a lore counter is put on and the number of lore counters equals a chapter
     number, that chapter's ability triggers. Chapter I and II share one ability ("I,
     II —"); it triggers once when the first counter is added and once when the second
     is added, each with its own targets. Chapter III triggers when the third counter
     is added.
   - "Sacrifice after III": once the Saga has three or more lore counters and no
     chapter ability of it is on the stack, its controller sacrifices it as a
     state-based action. The chapter III ability still resolves even if the Saga is
     sacrificed (the sacrifice happens after the ability leaves the stack). If the
     Saga leaves the battlefield before chapter III resolves, the chapter III ability
     still resolves and creates Avacyn.
   - If lore counters are removed and then added again to the same number, the
     corresponding chapter ability triggers again (the trigger is tied to the counter
     being put on and the count matching, not to a once-ever flag). If multiple lore
     counters are added at once, all matching chapters trigger.
2. **Chapter I/II ability: linked exile.** "For each player, exile up to one target
   non-Saga, nonland permanent that player controls until this Saga leaves the
   battlefield."
   - "For each player" includes the Saga's controller and every opponent. For each
     player, the controller of the chapter ability may choose up to one target
     permanent that **that player controls**. In a two-player game there are two
     players, so up to two targets (one for each player); in multiplayer, one per
     player.
   - "Up to one" means zero or one per player; the ability can be put on the stack with
     zero targets.
   - The target must be a permanent (creature, artifact, enchantment, planeswalker,
     battle, etc.) that is neither a Saga nor a land. A land creature is a land and is
     illegal. A non-Saga enchantment (including another Saga? no, Sagas are excluded)
     is legal. A permanent that is both a land and another type is a land and illegal.
   - The target must be controlled by the player named by "that player controls" at
     target selection. It is not "target permanent an opponent controls"; the Saga's
     controller can target their own non-Saga, nonland permanent for their own slot.
   - Targets are chosen when the chapter ability is put on the stack and rechecked on
     resolution. If one target is illegal at resolution, that one is not exiled; the
     others still are. If all targets are illegal, the ability does not resolve.
   - "Until this Saga leaves the battlefield" creates a linked duration. The exiled
     card is linked to this Saga; when the Saga leaves the battlefield, the card is
     returned to the battlefield under its owner's control as a new object (summoning
     sick, ETBs trigger). All cards exiled by both chapter I and chapter II return
     simultaneously when the Saga leaves.
   - If the Saga leaves the battlefield **before** the chapter ability resolves, the
     targeted permanents are still exiled, and the "until this Saga leaves" return
     trigger has already been missed, so they are exiled permanently (the standard
     Banisher Priest ruling). The engine must not create a return trigger for a source
     that has already left.
3. **Chapter III ability: create Avacyn.** Create Avacyn, a legendary 8/8 white Angel
   creature token with flying, vigilance and indestructible.
   - This needs an explicit token descriptor: name Avacyn, legendary, creature, Angel,
     white, 8/8, flying, vigilance, indestructible.
   - The token is legendary. When it enters, if its controller controls another
     legendary permanent named Avacyn, the legend rule applies as a state-based action
     and that player chooses one to keep.
   - Flying, vigilance and indestructible are enforced: flying evasion; vigilance means
     attacking does not tap it; indestructible means it can't be destroyed by lethal
     damage or "destroy" effects, but it can still be exiled, sacrificed, have
     toughness reduced to 0 or less, or be bounced.
   - The token is a creature and can attack, block and be targeted normally.
   - Chapter III resolves even if the Saga has already left the battlefield (resolution
     does not require the source to exist).
4. **Saga destruction and exile.** If the Saga is destroyed, exiled, bounced or
   otherwise leaves the battlefield before chapter III, all cards exiled by chapters I
   and II return immediately, and no further chapters trigger. The Saga's controller
   sacrificing it after III also causes the return of all linked cards.
5. **Catalog keyword caveat.** The catalog's `Vigilance` belongs to the Avacyn token's
   text, not to the Saga. The Saga itself has no vigilance and is not a creature.

### Choices the seats must expose (H / B)

- **H:** for each player, whether to exile a permanent and which one (including the
  controller's own); whether to remove/counter the Saga to trigger the return; target
  choices for opponents.
- **B:** must use the same per-player target set, the same "non-Saga, nonland" filter,
  the same linked-exile duration and the same chapter triggers. The bot must not
  exile a land or a Saga, must not exile more than one per player, must not return the
  cards before the Saga leaves, and must create Avacyn with all four characteristics.
- Neither seat may apply vigilance to the Saga itself or create a generic 8/8 token.

### Edge cases

- Saga enters: chapter I triggers; choose up to one target per player.
- Lore counter added after draw step: chapter II triggers; choose new targets (or
  none). The chapter II targets are independent of chapter I's.
- Third counter: chapter III creates Avacyn; then the Saga is sacrificed as an SBA;
  all cards exiled by I/II return.
- Zero targets for a player: that player's slot does nothing.
- Target is a land or a Saga: illegal.
- Target is a non-Saga enchantment: legal.
- Target is a planeswalker: legal.
- Target is a battle: legal (it is a nonland, non-Saga permanent).
- Target is a token: legal; it is exiled and returns as the same token if the Saga
  leaves (a token that leaves the battlefield ceases to exist, so it does not return —
  important: a token exiled by the Saga ceases to exist once it leaves the
  battlefield, so it cannot be returned; the linked return finds nothing).
- One target becomes illegal: the other still exiled; if all are illegal, the ability
  does not resolve.
- Saga leaves before chapter I/II resolves: targets are exiled permanently (return
  trigger missed).
- Saga leaves after chapter I/II resolves: the exiled cards return.
- Saga is destroyed/bounced before chapter III: no Avacyn; exiled cards return.
- Saga is countered as a spell: it never enters; no chapters, no exile.
- A lore counter is removed and re-added: the matching chapter triggers again.
- Two lore counters are added at once (e.g., a counter-doubling effect): chapters I
  and II both trigger.
- Avacyn token enters while another legendary Avacyn is controlled: legend rule.
- Avacyn is destroyed: indestructible prevents it; it can be exiled or sacrificed.
- Avacyn attacks with vigilance: it does not tap.
- Avacyn blocks a flying attacker: legal (it has flying).
- The Saga is a noncreature enchantment: it can be destroyed/exiled; it is not a
  creature and cannot attack or block.
- The Saga's controller is also a player in "for each player": they may exile their own
  permanent.

### Shared primitives needed

- **[new]** Saga framework: lore counters added on entry and after the controller's
  draw step, chapter-number triggers, re-triggering after counter changes, and the
  "sacrifice after III" SBA.
- **[new]** Linked exile "until this Saga leaves the battlefield" with a per-source
  link, simultaneous return under owners' control, and the "source already left before
  exile resolved" case (permanent exile).
- **[new]** Multi-player grouped targeting: for each player, up to one target that
  player controls, with per-target legality and partial fizzle.
- **[new]** Explicit Avacyn token descriptor (legendary 8/8 white Angel with flying,
  vigilance, indestructible) and token creation with those abilities enforced.
- **[new]** Legend-rule SBA and indestructible/vigilance/flying enforcement.
- **[partial]** `parseCardEffects` tags the exile clause but not the per-player
  grouping, the linked duration or the chapter structure; it does not tag "Create
  Avacyn" as a token (the regex expects a quantity word after "Create").
  `getTargetingSpec` cannot express "for each player, up to one". `parseManaCostDetailed`
  handles `{4}{W}{W}`.

---

## 1120. Chorus of Might

- **scryfall_id:** `214dc9c1-154d-4c35-845d-dd2928f1e142`
- **Name:** Chorus of Might (RTR 119, common; Return to Ravnica)
- **Cost / CMC:** `{3}{G}` / 4
- **Type line:** Instant
- **Colors / identity:** green / `G`
- **P/T / loyalty:** none / none
- **Keywords (catalog):** none
- **Oracle text:**

  > Until end of turn, target creature gets +1/+1 for each creature you control and gains trample.

### What must be implemented

1. **Targeting.** One target creature, any controller (including the caster and an
   opponent). Chosen as the spell is cast, rechecked on resolution; if the target is
   illegal at resolution (left the battlefield, stopped being a creature, gained
   protection from green, gained shroud/hexproof as applicable), the spell does not
   resolve at all. Protection from green prevents targeting; hexproof (an opponent's
   creature) and shroud also prevent targeting; ward triggers on targeting.
2. **The bonus is a locked-in count.** "Gets +1/+1 for each creature you control"
   evaluates "you control" once, as the spell resolves, and the resulting +N/+N is
   fixed for the duration. Creatures entering or leaving after resolution do not change
   the bonus. The "you" is the caster (the spell's controller).
   - The count includes the target if the caster controls it and it is a creature at
     resolution.
   - It counts only creatures on the battlefield under the caster's control. Tokens
     count. Phased-out permanents are treated as though they do not exist and do not
     count. A permanent that is a creature only because of a temporary effect counts
     while it is a creature.
   - If the caster controls zero creatures at resolution, the bonus is +0/+0 and the
     target still gains trample.
3. **Continuous effect until end of turn.** The +N/+N is a layer 7c modification, not
   counters. The trample grant is a layer 6 ability grant. Both last until end of turn
   (cleanup step of the current turn). They are tied to the target object, not to the
   spell's source.
   - The bonus can save a creature from 0 toughness while it applies; when it ends, a
     creature with 0 or less toughness dies to a state-based action.
   - Marked damage is compared against the modified toughness.
   - If the target stops being a creature, the effect remains on the object but does
     nothing while it is not a creature; if it becomes a creature again before end of
     turn, the +N/+N and trample apply.
   - If the target gains trample from another source, the grant is redundant but still
     present.
4. **Trample enforcement.** Trample is a combat damage assignment rule, not a text
   flag: when the creature would assign combat damage to a blocker (or blockers), it
   assigns lethal damage to the blocking creatures, then may assign the excess to the
   player/planeswalker/battle it is attacking. If the creature is blocked but all its
   blockers are removed before damage, it deals no damage to the defending player
   unless it has trample and the blocker is still there? The standard rule: an
   unblocked creature with trample deals all damage to the player; a blocked creature
   whose blockers are gone deals no damage (it is still blocked). Trample does not
   change "still blocked" status.
5. **Copy/control.** A copy of the spell is controlled by the copy's controller; that
   player's creature count is used and that player's target choices apply. If the
   spell's controller changes (unusual), the count is the controller at resolution.
6. **Mana value and color.** Mana value 4; green for protection and color matters.

### Choices the seats must expose (H / B)

- **H:** which creature to target (own or opponent's); whether to hold the spell for a
  larger creature count; whether to target a creature that will not survive.
- **B:** must use the same target legality, the same locked-in count at resolution, the
  same layer 7c/6 effects and the same trample assignment. The bot must not recompute
  the bonus after resolution, must not treat the bonus as counters, and must not
  implement trample as a bot-only combat shortcut.
- Neither seat may apply the bonus without trample, apply trample without the bonus, or
  count creatures that entered after resolution.

### Edge cases

- Caster controls one creature, targets it: +1/+1 and trample.
- Caster controls three creatures, targets an opponent's creature: +3/+3 and trample
  for the opponent's creature.
- Caster controls zero creatures: +0/+0 and trample (the grant still happens).
- Target is the caster's only creature: it counts itself; +1/+1.
- A creature enters after resolution: the bonus does not change.
- A creature leaves after resolution: the bonus does not change.
- Target leaves the battlefield in response: spell does not resolve; no bonus, no
  trample.
- Target stops being a creature in response: illegal target; spell does not resolve.
- Target gains protection from green in response: illegal; spell does not resolve.
- Target is already tapped/attacking/blocking: legal; the bonus and trample apply
  immediately.
- Target is a token: legal; the bonus applies; if it leaves, nothing special.
- Two Chorus of Might on the same creature: two separate locked-in bonuses; they add
  (e.g., +1/+1 then +3/+3 = +4/+4); trample redundant.
- The caster controls a creature that is also a land: it counts as a creature.
- The caster controls a phased-out creature: it does not count.
- The target has trample already: redundant; still one trample instance.
- The target has deathtouch and trample: assign 1 damage (lethal with deathtouch) to
  each blocker, then excess to the player.
- The target is blocked by multiple creatures: assign lethal to each in order, then
  excess to the player/planeswalker/battle.
- The target is blocked but the blocker is destroyed before damage: it is still
  blocked; no damage to the player, and trample does not apply because there is no
  creature to assign excess over (the standard "still blocked" rule).
- The target attacks a planeswalker: trample excess goes to the planeswalker.
- The bonus ends at cleanup; a creature with 0 toughness then dies.
- The spell is copied: the copy's controller's creature count and target.

### Shared primitives needed

- **[new]** Layer 7c +N/+M until end of turn with a value locked at resolution, and
  layer 6 trample until end of turn.
- **[new]** Creature count snapshot for "each creature you control" at resolution.
- **[new]** Trample damage assignment in combat with blocker order and excess to the
  attacked player/planeswalker/battle.
- **[new]** Target legality with protection from green, hexproof/shroud/ward.
- **[partial]** `parseManaCostDetailed` handles `{3}{G}`; `getTargetingSpec` would tag
  the damage/target only poorly and has no +N/+N or trample; `parseCardEffects` tags
  nothing for this card (no draw/life/destroy), so it is silently a no-op today.

---

## Cross-cutting notes for this slice

- **The bot cannot legally play most of this slice.** `botEngine.ts` has no trigger
  stack, no priority, no tokens, no replacement effects and no typed counters. Every
  card except Fortress Crab needs at least one of those. A bot-side direct mutation
  (add life, pump, draw, create a generic token, move a card) is a parity bug, not an
  implementation. The shared resolver must be the only path for both seats.
- **The table's effect layer is text tags, not rules.** `parseCardEffects` would
  silently do the wrong thing for several cards: it would flatten Rain of Rust's two
  modes into two unconditional destroys; tag Esoteric Duplicator's draw but drop the
  sacrifice condition/payment/delay; tag Scholar's draw but drop the intervening-if;
  tag two `gain_life` events from the merged Lunarch row and give the front face
  flying; tag Dewdrop Cure's reminder draw for the caster and drop the return; and tag
  Battle at the Helvault's exile but drop the per-player grouping, linked duration and
  Avacyn token. It tags nothing for Chorus of Might. None of these cards may be wired
  through `parseCardEffects` as a shortcut.
- **Counters are one scalar today.** Protege's Awakening needs loyalty counters on a
  created planeswalker token; Battle at the Helvault needs lore counters; Chorus of
  Might needs a locked-in pump that is not a counter at all. The table's scalar
  `counters` and the bot's scalar `counters` cannot keep loyalty and lore distinct
  from +1/+1. Typed counters are a prerequisite for the planeswalker and Saga pieces.
- **Tokens are hardcoded.** `buildTokenCard` can make only a Treasure or a white 1/1
  Spirit Soldier. This slice needs a blue Jace planeswalker token with two loyalty
  abilities, a legendary 8/8 white Angel with flying/vigilance/indestructible, and an
  arbitrary artifact token copy. All three require explicit token descriptors.
- **Sagas, transform and plot are entirely absent.** Battle at the Helvault needs lore
  counters, chapter triggers, linked exile and the sacrifice-after-III SBA. Lunarch
  Veteran // Luminous Phantom needs per-face state, disturb and a from-anywhere
  graveyard replacement. Lilah needs plot status, a later-turn permission and a
  no-mana-cost cast. None of these can be approximated from the merged catalog strings.
- **Replacement effects are absent.** Lilah's "exile instead as it resolves" and
  Luminous Phantom's "would be put into a graveyard from anywhere, exile it instead"
  are replacements, not triggers. Without a replacement registry and correct ordering,
  the cards behave wrongly in exactly the cases that matter (countered spells, dying
  creatures, board wipes).
- **Last-known information is required in three places.** Esoteric Duplicator copies
  an artifact that has already been sacrificed; Luminous Phantom's leaves trigger and
  Battle at the Helvault's linked exile both reference objects that are no longer on
  the battlefield. The current table/bot model drops the object on the zone change.
- **Combat is attack-only and trample is inert.** Chorus of Might grants trample, but
  `Show.tsx` has no declared blockers, no blocking-creature identity and no damage
  assignment; the bot's `defendAgainst` has no trample. The grant cannot be verified
  until the shared combat model exists. Battle at the Helvault's Avacyn needs flying,
  vigilance and indestructible enforcement in the same model.
- **The experimental Rust core cannot represent even Fortress Crab.**
  `CardDefinition::VanillaCreature { generic_cost: u8 }` has no colored pip, so a
  `{3}{U}` 1/6 arrives as `Unsupported`; every other card here needs abilities, so it
  is also `Unsupported`. Nothing in `src/game/mod.rs` is a substitute for the JS
  resolver and nothing should claim these rows are supported because the Rust core
  exists.
- **Special-format caveats.** `Empower Jace` (FRA) and the Jace token are defined only
  by reminder text; the catalog has no token data. `Gift` (BLB) and `Plot` (OTJ) have
  no catalog fields. `Entwine` has no mode/cost field. `Disturb` has no face or
  cast-from-graveyard data. `Saga` has no chapter data. These cards may be excluded by
  a format-legality flag, but if dealt in they must behave as described here; a silent
  no-op is a rules bug.
- **None of these rows is promoted.** All ten remain `pending`. This audit records
  what would be required; it does not assert that any of it exists or works, and no
  behavioral test was run.

## Verification

- Rows were read with `sed -n '1112,1121p' database/card-rules/coverage.csv` (data rows
  1111–1120; header excluded), confirming exactly the ten names/scryfall_ids in the
  table above with no neighbours. All ten have `batch = 12` and `status = pending`.
- Each scryfall_id was resolved in `storage/app/database.sqlite` (table `cards`) via a
  read-only `node:sqlite` script; all ten resolved to exactly one row. Oracle text,
  type lines, costs, CMC, colors, color identity, P/T, loyalty, rarity, set and
  collector number quoted above are copied verbatim from those catalog rows. The
  catalog has no per-face, saga, plot, gift or token fields.
- This file is audit-only. The only file created or changed by this pass is this audit;
  `coverage.csv`, application code, parsers and tests were not modified, and no ledger
  row was promoted.
