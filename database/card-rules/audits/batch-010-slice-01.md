# Batch 10, slice 01 — rules audit (data rows 901–910)

Read-only audit. No application code, ledger row, parser or test was changed. The only
artifact produced is this file. Each section records what 100% rules support would
require for the human tabletop seat (**H**) and the bot seat (**B**). An audit is not an
implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 901–910 excluding
  the header (batch 10, slice 1). Exactly these ten rows, no neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, color
  identity, P/T, loyalty, rarity, set and keywords were read from that table by
  `scryfall_id`. Every `scryfall_id` below is reproduced verbatim from the CSV/catalog
  row.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver for every ability, choice, target and timing
  gate. A divergence is a rules bug even when it produces plausible play.
- **Status note:** `pending` in the ledger only means no complete verification is
  recorded. It does not imply the card is unsupported, and `audited` does not imply it
  is supported.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 901 | 10 | Humming- | `7cdb8d36-92e3-43b5-b9ce-79cb8d2bfd76` | UND 7, common |
| 902 | 10 | Redcap Raiders | `686cf5c4-6ba3-4fa0-9732-0a350c637c7a` | ELD 136, common |
| 903 | 10 | Hill Giant Herdgorger | `b69315cc-c230-4704-9d66-411f624f3e49` | AFR 187, common |
| 904 | 10 | Colossification | `c2cad902-ffd2-4bab-b114-b4b6df2ac6b3` | BLB 392, rare |
| 905 | 10 | Tuvok, Chief Tactical Officer | `9af25808-e7a9-42d6-be70-f985dfadc3c3` | TRC 53, rare |
| 906 | 10 | Flaming Sword | `17ecd9ff-8c30-4e17-8cff-dd40d653c4af` | MMQ 190, common |
| 907 | 10 | Kill! Maim! Burn! | `7c48e10d-2b70-4f87-b5ce-6fb0d56452eb` | 40K 128, rare |
| 908 | 10 | Pyromancy 101 | `70d1834c-c01a-44db-9368-fd285dbf08a7` | MB2 566, rare |
| 909 | 10 | Vraska, Betrayal's Sting | `9f1fa1c5-ff87-4bbc-89aa-dbebc91eada0` | ECC 88, mythic |
| 910 | 10 | Unruly Mob | `5f48622a-abf3-407f-921f-77c29d59ba8e` | MID 40, common |

## Catalog gaps and special-format caveats (recorded, not worked around)

- The `cards` table stores one row per printing with a single `oracle_text`,
  `type_line`, `power`, `toughness`, `loyalty`, `colors`, `color_identity` and
  `keywords`. It has **no** fields for layout, per-face data, host/augment pairing,
  metal-bar text fragments, combine recipes, room text, teach/lesson metadata, poison
  or loyalty counter state, attack-target state, or per-counter-type stores.
- **Humming-** is a silver-bordered **augment** card (`layout: augment` in Scryfall).
  Its printed P/T is the modifier `+2/+3`, it has no mana cost and cannot be cast, and
  its Oracle text is deliberately a fragment that only makes sense when physically
  combined with a **host** creature. The catalog cannot derive the combined name, type
  line, text split or P/T from the columns stored. The engine needs explicit
  augment/host combine data; it must not guess the merge from the Oracle string.
- **Pyromancy 101** is a Mystery Booster 2 **playtest** card. `Teach` is not a keyword
  in the Comprehensive Rules; it is defined by the card's reminder text and the
  Mystery Booster 2 playtest notes. The catalog's `keywords` column is empty for it.
- **Vraska, Betrayal's Sting** uses **compleated** and **proliferate**, neither of which
  is a resolved rule in the current table/bot layers. Compleated is a cast-time phyrexian
  payment plus an entering-with-loyalty replacement.
- **Kill! Maim! Burn!** is a modal spell ("choose one or more") whose three modes each
  have their own target. The current parser sees one flat `destroy` tag and one `damage`
  tag; it cannot represent the modes, per-mode targets or per-mode resolution.
- These cards may be excluded by a format-legality flag, but if they are dealt into a
  game they must behave as described here. A silent no-op is a rules bug.

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.
"Existing" means reusable, "Partial" means a card- or seat-specific approximation,
"Missing" must be built once and shared.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` parses generic, the five colors, `{C}`, hybrid pairs and
    phyrexian symbols. A hybrid pair is solved by `solveHybridExact`. **Phyrexian is
    parsed as its colored half** (`{B/P}` becomes one `B` in `colored`); there is no
    2-life alternative and no cast-time bookkeeping for life payment. `getManaCostTotal`
    counts a phyrexian symbol as one mana. This is sufficient for printed mana costs
    but not for compleated.
  - `canPayMana`/`spendMana`/`trySpendMana` spend colorless `C` first for generic and
    require `pool[color]` for a colored pip. They cannot announce or pay a life
    alternative, an additional cost, or an X.
  - `cardHasKeyword` is a text/keyword-column matcher; it detects `Flying`, `Flash`,
    `Enchant`, etc., but does not enforce them. It also does not know that a changeling
    has every creature type, or that "non-Human" is a type query.
  - `isInstantSpeed` returns true for instants and for cards whose `keywords`/Oracle
    lines include Flash. It is a classifier, not a timing engine.
  - `getEffectiveCreaturePower(card, counters)` adds one numeric `counters` field.
    There is no typed counter store, so +1/+1, −1/−1, loyalty, poison, charge, time and
    other counters cannot coexist unambiguously. The table layer likewise keeps one
    numeric `counters` per permanent and reuses it as loyalty for planeswalkers.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` (vigilance-aware) exist. Summoning
    sickness is applied to creatures only; `canActivateTapAbility` is not applied to
    granted abilities generally.
  - `parsePhaseTriggers` handles only upkeep/end and only `proliferate`, `draw`,
    `gain_life`, `lose_life`, `scry`; it has no combat-step trigger, no "when a creature
    dies" trigger, no attack trigger and no intervening-if.
  - `parseCardEffects` is a text tagger, not a resolver. It tags `draw`, `gain_life`,
    `lose_life`, `scry`, `surveil`, `tutor`, `create_token`, `proliferate`, a flat
    `damage`, a flat `destroy_or_exile_target`, and `counter_spell`. It is zone-,
    trigger-, target- and mode-blind and has no player targets, no "any target", no
    per-mode targets and no resolution-time choice.
  - `getTargetingSpec(card)` returns a targeting spec only for instant/sorcery cards,
    and only destroy/exile/bounce/damage against **permanents**. It has no player
    targets, no "any target" (player/planeswalker/battle/creature) and no activated or
    triggered-ability targeting.
  - `isPermanentCard`, `isPlaneswalker`, `isEquipment`, `isTreasure`, `isTokenCard` are
    classifiers only. `isTreasure` checks the type/name text, not a rules object.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`, `trigger-stack`.
  - `equipment` prices an Equip cost and models only "Equipped creature has <keyword>"
    grants (haste/shroud/hexproof); it deliberately does not model +N/+M modification,
    Auras, control changes while attached, or attaching through non-equip effects.
  - `land-search` models a basic-land search and leaves the shuffle to the caller.
  - `trigger-stack` orders pending triggers APNAP but has no targets, intervening-if
    rechecks, ability/spell copies, delayed triggers, replacement effects or
    mana-ability stack exemption.
  - `battlefield-entries` is The Great Henge-specific (nontoken entry → +1/+1 counter
    and draw) with an explicit "no replacement effects" disclaimer.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (on the caster only),
    `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate` and targeted
    destroy/exile/bounce/damage. Damage in `applyEffectsBatch` hits the first opponent,
    not a player target. `proliferate` only increments the single numeric `counters`
    field on permanents where `counters > 0`; it cannot proliferate players, poison,
    loyalty or multiple counter kinds.
  - `buildTokenCard` builds only a Treasure and a white 1/1 Spirit Soldier.
  - `adjustCounter` and `adjustLoyalty` are manual sandbox helpers; both return early
    in `strictRules`. There is no loyalty-ability timing gate, no once-per-turn gate
    and no planeswalker SBA.
  - Combat is attack-only: `attackingUids` plus one `selectedCombatTarget` opponent.
    There is **no declared-blocker state**, no blocking-creature identity, no
    planeswalker/battle attack target, no attack-target reselection, no first-strike
    damage step and no trample enforcement.
  - No layer system, no continuous-effect object, no "until end of turn" duration, no
    Aura/attachment model, no aura entry/legality SBA and no modal-spell selection.
  - `sacrificeTreasureForMana` exists for Treasure tokens; it is a table-side helper,
    not a general mana-ability resolver.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, a simplified combat model with
    `lifelink` on `IncomingAttacker`, and narrow custom events (`damage_you`,
    `remove_your_permanent`). Blocking is a heuristic (`defendAgainst`) with no
    blocking-creature identity retained. No stack, no priority, no triggered-ability
    machinery, no typed counters, no additional/alternative costs, no X costs, no
    poison, no loyalty, no modal spells, no attack-target model, no Auras, no copies.

## Slice-level missing primitives (shared by both seats)

- **Typed counter store.** One counter collection per permanent/player with counter
  kinds (`+1/+1`, `−1/−1`, loyalty, poison, charge, time, etc.) and counts. Needed by
  Redcap Raiders (pump, not counters), Unruly Mob (+1/+1), Vraska (loyalty, poison,
  proliferate) and any counter replacement effect.
- **Key/value card state.** Attack target (player / planeswalker / battle), attacking
  status, blocking status, blocked status, "attacked as declared" history, tapped,
  summoning-sick, entered-turn, controller, owner, attachments, counters, marked damage,
  and face/zone identity.
- **Continuous-effect / layer system.** Source, affected objects, layer, duration,
  timestamp and dependency handling, recomputed when control, types, attachments or the
  battlefield change. Needed by Colossification (+20/+20, layer 7c), Flaming Sword
  (+1/+0 layer 7c, first strike layer 6), Redcap Raiders (+1/+1 layer 7c, trample layer
  6, until end of turn), Vraska's −2 (layers 4 and 6, no duration), Teach's granted
  ability (layer 6) and augment combine (characteristics).
- **Attachment/Aura model.** Enchant target/legality, entering attached, attaching and
  unattaching, attachment SBA when the enchanted object stops being legal, protection
  from the Aura's color, Aura controller vs. enchanted permanent's controller, and
  Aura-leaves/creature-dies ordering. Needed by Colossification and Flaming Sword.
- **Triggered-ability engine with targets and conditions.** ETB, attack, dies, "when
  this Aura enters", step-conditioned ETB, optional resolution-time choices, intervening
  conditions, target legality per target, and per-target partial resolution. Needed by
  Redcap Raiders, Hill Giant Herdgorger, Colossification, Tuvok, Unruly Mob.
- **Combat model.** Declared attackers, declared blockers, attacking creatures with a
  real attack target (player, planeswalker or battle), blocking identity, damage
  assignment/order, first-strike and regular damage steps, trample, vigilance, reach,
  flying, and "reselect which player or permanent a creature is attacking". Needed by
  Redcap Raiders (trample/blocking), Tuvok (reselect), Flaming Sword (first strike) and
  Vraska (attacking a planeswalker).
- **Modal-spell engine.** "Choose one or more" at cast time, at least one mode, each
  mode once, per-mode targets, target legality per mode, and resolution in printed mode
  order. Needed by Kill! Maim! Burn!.
- **Damage and life engine.** Damage to players, creatures, planeswalkers and battles;
  prevention, protection, indestructible, regeneration, infect/lifelink on the source;
  damage events/triggers; life loss and life gain as separate non-damage events. Needed
  by Kill! Maim! Burn!, Pyromancy 101, Hill Giant Herdgorger and Vraska.
- **Zone-change / death event bus.** Battlefield→graveyard ("dies"), battlefield→exile
  (not a death), commander replacement, token cease-to-exist, simultaneous events, and
  "another creature you control" control snapshots. Needed by Unruly Mob and the
  multi-card permanent rules of Humming-.
- **Planeswalker framework.** Loyalty counters, sorcery-only timing, one loyalty
  ability per turn per permanent, loyalty costs, 0-loyalty SBA, damage to planeswalkers,
  being attacked, and legend rule. Needed by Vraska.
- **Cast-time cost bookkeeping.** Phyrexian/2-life alternative, compleated's
  "life was paid" flag carried from casting to entry, and replacement effects on
  entering-with-loyalty. Needed by Vraska.
- **Teach / copy / cast-from-exile.** Exile-on-resolution with a "taught to" association,
  a granted `{T}` activated ability on a creature, copy-the-exiled-card, cast the copy
  during resolution for its teach cost, ignore type-based timing, copy ceases to exist,
  and copies cannot be taught. Needed by Pyromancy 101.
- **Augment/host/combine.** An activated-from-hand, sorcery-timing ability that targets
  a host, combines two cards into one permanent, merges visible characteristics, tracks
  two owners, and handles zone changes of both cards. Needed by Humming-.
- **Special-card data.** Explicit host/augment combine records and the metal-bar text
  split; the catalog currently has neither. Needed by Humming-.

---

## 901. Humming-

- **scryfall_id:** `7cdb8d36-92e3-43b5-b9ce-79cb8d2bfd76`
- **Name:** Humming- (UND 7, common; Unsanctioned)
- **Cost / CMC:** none / 0 (augment card; the catalog `mana_cost` is empty and
  `cmc` is 0). It cannot be cast.
- **Type line:** Creature — Bird (augment layout)
- **Colors / identity:** white (color indicator) / `W`
- **P/T:** `+2/+3` (a modifier applied to the host, not a standalone base P/T)
- **Keywords (catalog):** Flying, Augment
- **Oracle text:**

  > Flying
  > Whenever you attack with two or more creatures,
  > Augment {3}{W} ({3}{W}, Reveal this card from your hand: Combine it with target host. Augment only as a sorcery.)

### What must be implemented

1. **It is a creature card but never a castable spell.** Humming- has no mana cost and
   cannot be cast. It can be revealed, discarded, milled, exiled, returned to hand,
   put into a graveyard, or affected as a creature card in any non-stack zone. If it is
   put onto the battlefield **without being combined with a host**, it is put into its
   owner's graveyard (state-based; it is not a battlefield permanent on its own).
2. **Augment is an activated ability that functions only from its owner's hand.**
   Exact activation: reveal Humming- from hand, choose one target **host creature** on
   the battlefield (any player's, including an opponent's), and pay `{3}{W}`. It can be
   activated only as a sorcery: the activator's main phase, own turn, empty stack, and
   priority. It is not a mana ability; it uses the stack and can be responded to.
   - The reveal is part of the activation/cost, not a discard; the card stays in hand
     until the ability resolves.
   - If `{3}{W}` cannot be paid, or there is no legal host, it cannot be activated.
   - The target must be a **host creature** (a creature with the Host marker) at
     activation. If the target stops being a host, leaves the battlefield, or becomes
     an illegal target before resolution, the ability does not resolve; Humming- stays
     in hand. It cannot retarget.
   - If Humming- leaves its owner's hand before resolution (discarded, exiled, etc.),
     the ability still resolves but does nothing; the card is not combined.
   - If the host leaves the battlefield in response, Humming- stays in hand; the player
     may activate augment again later, targeting a different host.
3. **Combination creates one permanent from two cards.** When the ability resolves,
   the host and Humming- become a single creature permanent. Control of the combined
   creature is the controller of the **host** (so augmenting an opponent's host gives
   the opponent the combined creature). The combined permanent is not a host; it cannot
   be augmented again. Humming- is no longer in hand and is not a separate permanent.
4. **The combined creature's characteristics are the physical merge.** The augment card
   covers the left portion of the host (everything left of the metal bar); covered text
   does not count. For Humming- the rules require:
   - **Name:** changed by the augment (the visible combined name; the exact visible
     merge is physical and must come from a combine record, not from the catalog).
   - **Types/subtypes/colors:** union of the augment's and the host's visible type
     line(s) and colors, with the Host marker removed. Humming- contributes white and
     the Bird subtype (plus any types its type line adds); a host of another color
     makes the combined creature multicolor.
   - **P/T:** the host's P/T plus the augment's `+2/+3` modifier. This is a continuous
     P/T modification (layer 7c) over the host's base P/T, not a replacement and not a
     counter.
   - **Abilities:** Humming- contributes **Flying**. The augment's text line
     `Whenever you attack with two or more creatures,` is the **trigger condition**;
     the host's visible right-of-bar text is the **effect**. The host's covered
     left-of-bar trigger (normally `When this creature enters the battlefield,`) does
     not exist on the combined creature.
   - **Augment** itself is not a usable ability on the battlefield (it functions only
     from hand), but the text remains on the combined card.
5. **The combined triggered ability.** It reads, in substance, "Whenever you attack
   with two or more creatures, [host's effect]." It triggers once per combat in which
   the combined creature's controller declares two or more attacking creatures. The
   combined creature counts toward the two if it is attacking; it need not be one of
   the attackers. The trigger goes on the stack and can be responded to. The "you" is
   the controller of the combined creature at the time the condition is met. If the
   combined creature leaves the battlefield before the trigger resolves, the trigger
   still resolves but the effect may fail if it references the source.
6. **Zone changes move both cards.** The combined permanent is one object made of two
   cards. If it dies, both cards are put into their owners' graveyards; it is one
   "dies" event for one creature, and two creature cards in the graveyard. If it is
   exiled, both cards are exiled. If it is returned to hand, each card goes to its
   owner's hand. If it is put into a library, each owner chooses the order of their own
   cards. If it is put into a graveyard or exile, each card goes to its owner's
   graveyard/exile. A "target creature card" effect can later target either card
   separately; a lone Humming- put onto the battlefield without a host is put into the
   graveyard.
7. **Copies and tokens.** A copy of the combined creature copies the merged
   characteristics as one object; it is not two cards. If a token host is augmented,
   the combined permanent is a token plus a card; if it leaves, the token ceases to
   exist and Humming- goes to its owner's graveyard. If an effect copies Humming- while
   it is in hand, the copy is an augment card with the same restrictions.

### Choices the seats must expose (H / B)

- **H:** whether to activate augment; which host to target (own or opponent's); whether
  to accept that augmenting an opponent's host gives that opponent the combined
  creature; which legal host to use when several exist.
- **B:** must evaluate the same trade (own host for a better body vs. giving an
  opponent the combined creature), use the same host legality check, and never treat
  the combined creature as controlled by the augment's owner.
- Neither seat may cast Humming- as a spell, treat its `+2/+3` as a standalone P/T, or
  ignore the host's ownership/control.

### Edge cases

- No host on the battlefield: augment cannot be activated.
- Host is destroyed in response: Humming- stays in hand; no combine; no retarget.
- Host stops being a host (e.g., another augment combined with it): target illegal, no
  combine.
- Humming- is discarded in response: ability resolves doing nothing; the card is in the
  graveyard.
- Augmenting an opponent's host: the opponent controls the combined creature and its
  triggered ability; the augment's owner does not.
- Combined creature is the only attacker: no trigger (fewer than two creatures).
- Two or more attackers, including the combined creature: one trigger, not one per
  attacker.
- Combined creature dies: both cards go to their owners' graveyards; "dies" triggers
  see one creature, not two.
- Combined creature is exiled: both cards are exiled; effects that count exiled cards
  see two cards.
- Combined creature is put into a library: each owner orders their own card.
- A clone copies the combined creature: the copy is a single object with the merged
  characteristics; it is not two cards and does not carry the two-card zone behavior.
- Humming- is put onto the battlefield without a host (reanimation, etc.): it goes to
  the graveyard.
- Host already has flying: Flying is redundant but still present.
- Host is colorless: combined colors include white from the color indicator.
- Host has a P/T-setting effect: apply the `+2/+3` after the base-P/T setting in layer
  7c; do not treat it as a counter.
- The trigger is countered (e.g., Stifle): no effect.
- The combined creature changes controller after the trigger triggers: the trigger's
  controller is the player who controlled it when it triggered; the effect uses that
  player's "you".

### Shared primitives needed

- **[new]** Augment/host model: host marker, activated-from-hand ability, reveal +
  mana + target, sorcery timing, combine on resolution, one augment per host, no
  casting, uncombined entry → graveyard.
- **[new]** Multi-card permanent: two owners, one permanent, merged characteristics,
  and per-owner zone destinations/order on leaving the battlefield.
- **[new]** Structured combine data per augment/host pair (name, type line, text split,
  P/T modifier, colors, abilities), because the catalog has only the augment's half and
  cannot derive the merge.
- **[new]** Layer 7c P/T modifier tied to a combined object; layer 6 Flying; trigger
  condition rewrite from `enters` to `Whenever you attack with two or more creatures`.
- **[new]** Attack-with-two-or-more trigger and control snapshot.
- **[partial]** `parseManaCostDetailed` handles `{3}{W}`; no general
  activated-ability/additional-cost path and no host targeting.

---

## 902. Redcap Raiders

- **scryfall_id:** `686cf5c4-6ba3-4fa0-9732-0a350c637c7a`
- **Name:** Redcap Raiders (ELD 136, common; Throne of Eldraine)
- **Cost / CMC:** `{2}{R}` / 3
- **Type line:** Creature — Goblin Warrior
- **Colors / identity:** red / `R`
- **P/T:** 3/2
- **Keywords (catalog):** none
- **Oracle text:**

  > Whenever this creature attacks, you may tap an untapped non-Human creature you control. If you do, this creature gets +1/+1 and gains trample until end of turn.

### What must be implemented

1. **Attack trigger (CR 508).** "Whenever this creature attacks" triggers when Redcap
   Raiders is **declared as an attacker** during the declare attackers step. It does
   not trigger when a creature is merely put onto the battlefield attacking, and it does
   not trigger when it blocks. The trigger goes on the stack after attackers are
   declared and can be responded to. It triggers once per attack declaration (once per
   combat); extra combat phases produce extra triggers.
2. **Resolution-time optional tap.** On resolution the controller may choose **one**
   untapped non-Human creature they control and tap it. The tap is not a cost paid at
   trigger time and is not a target; the choice is made on resolution, after responses.
   - Exactly one creature may be tapped. Tapping more than one does not give more than
     +1/+1 (official ruling).
   - If the controller controls no untapped non-Human creature at resolution, the
     "may" cannot be satisfied and no pump happens.
   - The chosen creature may be any untapped non-Human creature the controller
     controls, including a token, a creature that entered this turn (being tapped by an
     effect is not summoning-sickness-restricted), an attacking creature with
     vigilance, or Redcap Raiders itself if it is untapped (e.g., it has vigilance).
   - Tapping the chosen creature is an effect, not a cost. If the tap is prevented or
     the creature is already tapped at resolution, the "if you do" condition is not
     met and no pump happens.
3. **"Non-Human" is a type query.** The chosen creature must not have the Human
   creature type. A changeling has every creature type, including Human, so it is not
   a legal choice. A creature that is both Human and another type is Human and not
   legal. A Vehicle that is currently a creature is legal if it is non-Human.
4. **The pump.** If the tap happens, Redcap Raiders gets `+1/+1` and gains trample
   until end of turn.
   - `+1/+1` is a continuous P/T modification (layer 7c), not a +1/+1 counter. It does
     not trigger counter-placement triggers and cannot be proliferated.
   - Trample is a layer 6 ability grant with the duration "until end of turn". It
     applies to combat damage assignment: lethal damage to blockers first, excess to
     the player/planeswalker/battle being attacked.
   - Multiple triggers in one turn stack: each gives another +1/+1 (trample redundant).
   - The pump ends at end of turn (cleanup step of the current turn), not at end of
     combat.
5. **Tapping an attacking creature with vigilance does not remove it from combat.**
   The ruling is explicit: tapping it to pay the choice does not stop it attacking and
   does not remove it from combat. Tapping a creature with vigilance also does not
   change its "attacking" status.
6. **Source/control edge semantics.** The ability's controller is the player who
   controlled Redcap Raiders when it triggered. If Redcap Raiders changes controller
   before resolution, that original player still chooses and taps one of *their* own
   non-Human creatures, and the pump applies to Redcap Raiders (the same object, now
   under another player's control). If Redcap Raiders leaves the battlefield before
   resolution, the ability still resolves, but "this creature gets +1/+1" cannot apply
   because the source permanent is gone.

### Choices the seats must expose (H / B)

- **H:** on each attack trigger, choose whether to tap a non-Human creature and which
  one; the choice can change based on blocks and removal.
- **B:** must use the same resolution-time choice, prefer a spare non-Human creature
  (not a key blocker or a creature whose tap matters), and understand that tapping an
  attacking vigilance creature does not remove it from combat.
- Neither seat may tap more than one creature for more than +1/+1, tap a Human, or
  apply the pump before the tap.

### Edge cases

- No untapped non-Human creature you control: trigger resolves with no pump.
- Only untapped non-Human is Redcap Raiders itself and it is untapped (vigilance):
  legal; tap it, then it gets +1/+1 and trample.
- The chosen creature becomes Human or leaves/gets tapped in response: re-evaluate at
  resolution; choose another legal one or decline.
- Redcap Raiders is destroyed in response: trigger still resolves; the pump cannot
  apply to a permanent that is no longer on the battlefield.
- Redcap Raiders changes controller before resolution: original controller chooses and
  taps their own creature; the pump still applies to Redcap Raiders.
- Two attack triggers (extra combat): two +1/+1 bonuses; trample redundant; both end at
  end of turn.
- Blocked with trample: assign lethal damage to the blocker, excess to the defending
  player/planeswalker; requires a real blocking model.
- Unblocked: all damage to the defending player/planeswalker.
- Redcap Raiders has deathtouch/lifelink: trample damage assignment and lifelink apply
  normally.
- Chosen creature is a changeling: it has Human, so illegal.
- Chosen creature is a token: legal; tapping it is fine.
- Chosen creature is a Vehicle that is a creature: legal if non-Human.

### Shared primitives needed

- **[existing]** `canCreatureAttack`, `doesAttackTapCard`, `cardHasKeyword` as hints;
  `parseManaCostDetailed` for `{2}{R}`.
- **[new]** Attack-trigger emission with a resolution-time optional choice.
- **[new]** Creature-type query (Human vs. non-Human, changeling, type changes).
- **[new]** Tap-as-effect (not a cost) with prevention handling.
- **[new]** Layer 7c `+1/+1` until end of turn and layer 6 trample grant, with a real
  duration and a recomputation when the source/controller changes.
- **[new]** Blocking model and trample damage assignment.
- **[new]** Control snapshot for the trigger's "you" and "this creature".

---

## 903. Hill Giant Herdgorger

- **scryfall_id:** `b69315cc-c230-4704-9d66-411f624f3e49`
- **Name:** Hill Giant Herdgorger (AFR 187, common; Adventures in the Forgotten Realms)
- **Cost / CMC:** `{4}{G}{G}` / 6
- **Type line:** Creature — Giant
- **Colors / identity:** green / `G`
- **P/T:** 7/6
- **Keywords (catalog):** none
- **Oracle text:**

  > When this creature enters, you gain 3 life.

### What must be implemented

1. **Enter-the-battlefield trigger.** The ability triggers whenever Hill Giant
   Herdgorger enters the battlefield from any zone (cast, reanimated, blinked, token
   copy, put onto the battlefield), not only when cast. It does not trigger when it
   enters a non-battlefield zone. It goes on the stack after entry and can be
   responded to or countered (e.g., Stifle).
2. **Life gain is one event of 3 life.** The controller of the trigger (the player who
   controlled Hill Giant when it entered) gains 3 life. It is not damage, not life loss
   and not a lifelink event. It is affected by:
   - "You can't gain life" (no gain),
   - replacement effects ("if you would gain life, gain twice that much"; "instead
     draw that many cards"; etc.),
   - "whenever you gain life" triggers, which fire once for the single 3-life event,
   - effects that trigger on the amount of life gained.
3. **Control.** If Hill Giant enters under another player's control (e.g., "put it onto
   the battlefield under target player's control"), that player gains the 3 life. The
   ability's controller is the controller of the permanent at the time it entered.
4. **No targeting.** The ability has no targets; hexproof/shroud/protection and player
   hexproof are irrelevant. It resolves even if Hill Giant leaves the battlefield before
   resolution (the source leaving does not stop a triggered ability).

### Choices the seats must expose (H / B)

- **H:** none (automatic).
- **B:** none (automatic); the bot must use the same life-gain event and replacement
  pipeline, not a direct `life += 3` shortcut.
- Neither seat may skip the trigger when the creature is reanimated/blinked/token-copied.

### Edge cases

- Countered creature spell: it never enters; no trigger.
- Enters and dies simultaneously (e.g., to a state-based action): the trigger still
  goes on the stack and resolves; the controller gains 3.
- "Can't gain life": no life gained; "whenever you gain life" does not trigger.
- "If you would gain life, gain twice that much": gain 6; triggers see 6.
- "If you would gain life, instead draw that many cards": draw 3, no life; life-gain
  triggers do not fire.
- Trigger is countered: no gain.
- Hill Giant changes controller after entering but before the trigger resolves: the
  trigger's controller is the player who controlled it when it entered, so that player
  gains the life.
- Hill Giant is a token copy: the token's ETB triggers and the token's controller
  gains 3.

### Shared primitives needed

- **[existing]** zone model and triggered-ability stack; `parseCardEffects` already
  tags the `gain_life` amount for text, but it is not a resolver.
- **[new]** A first-class ETB trigger that fires from every entry path.
- **[new]** Life-gain event with "can't gain life" and replacement handling, feeding
  life-gain triggers.
- **[new]** Control snapshot for the trigger's controller.

---

## 904. Colossification

- **scryfall_id:** `c2cad902-ffd2-4bab-b114-b4b6df2ac6b3`
- **Name:** Colossification (BLB 392, rare; Bloomburrow)
- **Cost / CMC:** `{5}{G}{G}` / 7
- **Type line:** Enchantment — Aura
- **Colors / identity:** green / `G`
- **P/T:** none
- **Keywords (catalog):** Enchant
- **Oracle text:**

  > Enchant creature
  > When this Aura enters, tap enchanted creature.
  > Enchanted creature gets +20/+20.

### What must be implemented

1. **Aura spell and enchant target.** Cast as a sorcery-speed Aura (no flash), choosing
   one target creature that the Aura can enchant (any creature, any controller,
   including the caster's own). The target must be legal at cast; it is rechecked on
   resolution. If the target is illegal on resolution, the spell does not resolve and
   Colossification is put into its owner's graveyard (it does not enter the
   battlefield). Protection from green, shroud, hexproof, "can't be enchanted" and
   similar effects make the target illegal for the cast.
2. **Entering attached.** When the spell resolves with a legal target, the Aura enters
   the battlefield attached to that creature. An Aura entering the battlefield by any
   means other than resolving as an Aura spell (reanimation, "return target Aura card
   to the battlefield", etc.) must be attached to a legal permanent as it enters; if no
   legal permanent can be chosen, it is not put onto the battlefield (it stays in its
   previous zone). If an effect specifies the permanent it is attached to, that
   permanent must be legal.
3. **ETB trigger: tap enchanted creature.** "When this Aura enters, tap enchanted
   creature" is a triggered ability of the Aura. It triggers when the Aura enters the
   battlefield, not when it is cast. On resolution it taps the creature enchanted by
   this Aura **at that time**.
   - If the creature is already tapped, tapping it is a no-op (official ruling: the
     Aura can be attached to a tapped creature; the middle ability has no effect).
   - Tapping here is an effect, not a cost and not targeting. It is not stopped by
     hexproof/shroud/protection; only "can't become tapped" effects prevent it.
   - If the Aura has moved to a different creature before the trigger resolves, the
     trigger taps the current enchanted creature.
   - If the Aura is no longer attached or has left the battlefield, the trigger resolves
     with no enchanted creature and does nothing.
   - Tapping the creature triggers "when this becomes tapped" abilities. It does not
     remove an attacking creature from combat.
4. **Static ability: enchanted creature gets +20/+20.** This is a continuous layer 7c
   modification tied to the Aura's attachment.
   - It applies while the Aura is attached to a creature, regardless of who controls the
     Aura or the creature. It ends immediately if the Aura leaves the battlefield or
     becomes attached to something else.
   - It is not a counter and cannot be proliferated; it does not trigger counter
     placement.
   - If the creature's toughness would be 0 or less without the bonus, the bonus keeps
     it alive; if the Aura is removed and toughness drops to 0 or less, the creature
     dies to state-based actions. Marked damage is compared against the modified
     toughness.
   - If the creature stops being a creature (e.g., Vraska's −2 makes it a Treasure
     artifact), the Aura is attached to an illegal permanent and is put into its
     owner's graveyard as a state-based action, ending the bonus.
   - If the creature gains protection from green after attachment, the Aura is put into
     its owner's graveyard as a state-based action (a green Aura can't enchant a
     permanent with protection from green), ending the bonus.
   - If the creature phases out, the Aura phases out with it; the bonus resumes when it
     phases in. If the Aura is destroyed/exiled, the bonus ends.
5. **Attachment/control.** The Aura is controlled by the player who cast it (or the
   player who put it onto the battlefield), not by the enchanted creature's controller.
   If the creature changes controller, the Aura stays attached and the bonus continues.
   If the Aura changes controller, the bonus continues for the creature.

### Choices the seats must expose (H / B)

- **H:** which creature to enchant (own or opponent's), and whether to cast it on a
  tapped creature (the ETB is then a no-op).
- **B:** choose a target with the same legality check (protection/hexproof/shroud),
  value the +20/+20 body and the downside of tapping it, and use the same
  attach/entry pipeline. The bot must not apply a bot-only "big creature" shortcut or
  skip the tap.
- Neither seat may treat the +20/+20 as counters, apply it before attachment, or tap a
  creature other than the enchanted one.

### Edge cases

- Aura is countered: no entry, no ETB, no bonus.
- Target becomes illegal in response (protection, leaves, stops being a creature):
  Aura does not enter; it goes to the graveyard.
- Aura is attached to an already tapped creature: ETB does nothing.
- Creature is tapped in response to the ETB trigger: the trigger resolves with the
  creature already tapped; no additional tap.
- Aura enters attached via a non-cast effect with no legal creature: it is not put onto
  the battlefield (it remains in the graveyard/exile/etc.).
- The enchanted creature stops being a creature: Aura is put into the graveyard as a
  state-based action.
- The enchanted creature gains protection from green: Aura is put into the graveyard
  as a state-based action.
- The Aura is destroyed after the creature has lethal damage marked: the +20/+20 ends
  and the creature dies before the Aura's controller can respond further.
- The creature is a token: legal; if it leaves, the Aura goes to the graveyard.
- The creature is a commander: legal; the +20/+20 applies; if it dies, command-zone
  replacement applies to the creature, not the Aura.
- Two Colossifications on the same creature: +40/+40, two ETB taps (the second is a
  no-op if already tapped).
- The Aura is attached to a creature with shroud via a non-targeting effect: legal
  (shroud only prevents targeting); the ETB taps it and the bonus applies.
- The Aura is cast on an opponent's creature: the caster controls the Aura, the
  opponent controls the creature; the bonus applies and the ETB taps the opponent's
  creature.
- The creature phases out: the Aura phases out too; no bonus until it phases in.

### Shared primitives needed

- **[new]** Aura/attachment model: enchant target, cast-time and resolution-time
  legality, entering attached, non-cast entry attachment choice, attach/unattach,
  attachment SBA, controller vs. enchanted permanent's controller.
- **[new]** ETB trigger on an Aura with a resolution-time "enchanted creature"
  reference (not a target).
- **[new]** Tap-as-effect with prevention and "already tapped" no-op.
- **[new]** Layer 7c `+20/+20` continuous effect tied to attachment and source.
- **[partial]** `cardHasKeyword` can identify Enchant; `parseManaCostDetailed` handles
  `{5}{G}{G}`; no Aura or layer engine.

---

## 905. Tuvok, Chief Tactical Officer

- **scryfall_id:** `9af25808-e7a9-42d6-be70-f985dfadc3c3`
- **Name:** Tuvok, Chief Tactical Officer (TRC 53, rare; Star Trek Commander)
- **Cost / CMC:** `{2}{U}` / 3
- **Type line:** Legendary Creature — Vulcan Officer
- **Colors / identity:** blue / `U`
- **P/T:** 2/3
- **Keywords (catalog):** Flash
- **Oracle text:**

  > Flash
  > When Tuvok enters during the declare attackers step, choose up to two target attacking creatures. For each of them, you may reselect which player or permanent that creature is attacking. (A creature can't attack its controller.)

### What must be implemented

1. **Flash.** Tuvok can be cast any time its controller has priority, on any turn,
   including during the declare attackers step and during combat. It is a creature
   spell; it uses the stack and can be countered. Casting it during the declare
   attackers step is the primary use.
2. **Step-conditioned ETB trigger.** The trigger has the condition "Tuvok enters during
   the declare attackers step." It triggers only if Tuvok enters the battlefield during
   that step:
   - It triggers on any entry path during the step (cast with flash, reanimated,
     blinked, token copy, put onto the battlefield).
   - It does not trigger if Tuvok enters during the beginning of combat step, the
     declare blockers step, the combat damage step, or any other step/phase.
   - The declare attackers step's turn-based action (declaring attackers) happens
     before players receive priority in that step, so by the time Tuvok can be cast
     there are normally attacking creatures (or the active player attacked with zero).
   - If the trigger is countered (e.g., Stifle), no reselection.
3. **Targets.** On triggering, choose **up to two target attacking creatures**. The
   targets are chosen when the trigger is put on the stack; they must be distinct
   creatures. "Up to two" means 0, 1 or 2 targets:
   - Any attacking creature is legal, regardless of who controls it or what it is
     attacking.
   - The trigger is put on the stack even with zero targets (if there are no attackers,
     choose zero and it resolves doing nothing).
   - Each target must still be an attacking creature on resolution. If one target is
     illegal, the ability still resolves for the other legal target(s). If both are
     illegal, the ability does not resolve.
4. **Reselection on resolution.** For each legal target, the controller may optionally
   reselect which player or permanent that creature is attacking. The choice is made on
   resolution, per target, and may be declined per target.
   - The new choice must be a **player** or a **permanent that can be attacked**
     (planeswalker or battle). It cannot be an arbitrary non-planeswalker permanent.
   - The creature cannot attack its controller. That is the only express prohibition in
     the card's parenthetical and is a hard rule.
   - The reselection ignores all requirements, restrictions and costs associated with
     attacking (official rulings). It does not require paying an attack cost, does not
     care about "must attack"/"can't attack" restrictions, and does not trigger
     "whenever this creature attacks" abilities.
   - The creature is still considered to have attacked the player or permanent it was
     declared against, but it is now attacking the new player or permanent (official
     ruling). Combat damage will be dealt to the new target.
   - Reselecting does not tap/untap the creature, does not remove it from combat, does
     not change whether it is blocked, and does not give it a new "attacks" trigger.
   - The reselection happens during the declare attackers step, before the declare
     blockers step. The new defending player can block normally; the original
     defending player is no longer the defending player.
   - In a two-player game the legal new targets are limited to the defending player and
     that player's planeswalkers/battles: the attacking creature's controller cannot be
     attacked, so the only legal player is the defender, and the only legal permanents
     are the defender's planeswalkers/battles. In multiplayer the creature can be
     reselected to attack a different opponent or that opponent's planeswalkers/battles.
5. **Battle/planeswalker attack targets.** If the new target is a planeswalker, combat
   damage is dealt to the planeswalker (removing loyalty); if the planeswalker leaves
   before damage, the creature is still attacking a nonexistent permanent and deals no
   damage to the player. If the new target is a battle, damage removes defense
   counters and the battle's defeat rules apply.
6. **Legend rule.** Tuvok is legendary. If a player controls two legendary permanents
   named Tuvok, that player chooses one to keep and the others go to the graveyard as a
   state-based action.

### Choices the seats must expose (H / B)

- **H:** whether to hold up mana and cast Tuvok during the declare attackers step; which
  up to two attacking creatures to target; for each, whether to reselect and to which
  legal player/permanent.
- **B:** must use the same flash timing window, the same "up to two" target selection,
  and the same legal new-target set. The bot must not reselect to an illegal target
  (its own controller, a non-attackable permanent), and must not add a bot-only
  restriction.
- Neither seat may trigger the ability on entry outside the declare attackers step,
  reselect before resolution, or cause an "attacks" trigger from the reselection.

### Edge cases

- Tuvok is cast during the declare attackers step after attackers are declared: trigger
  fires; targets are the attacking creatures.
- Tuvok enters during the declare blockers step or later: no trigger.
- Tuvok enters during the declare attackers step with zero attackers: trigger fires with
  zero targets and does nothing.
- One target is destroyed/removed from combat in response: the other still resolves; if
  both are gone, the ability does not resolve.
- A target stops being attacking but is still on the battlefield: it is an illegal
  target for this ability.
- The trigger is countered: no reselection.
- Tuvok leaves before the trigger resolves: the trigger still resolves; reselection
  still happens.
- Reselect to a different player in multiplayer: that player becomes the defending
  player and may block; the original defender does not.
- Reselect in a two-player game: only the defender and the defender's
  planeswalkers/battles are legal; the attacker's own controller is not.
- Reselect to a planeswalker that is destroyed before combat damage: no damage to the
  player; the creature is attacking a gone permanent.
- Reselect to a battle: defense counters are removed by combat damage; battle defeat
  rules apply.
- Reselect a creature that is attacking a planeswalker to attack the player: legal;
  damage goes to the player.
- Reselect a creature with "must attack" or "can't attack": the reselection ignores the
  requirement/restriction.
- The creature has "whenever this attacks" triggers: they do not trigger again from the
  reselection; the original attack trigger already happened.
- Two Tuvoks: legend rule; the trigger of the one that entered still happened.
- Tuvok enters during the declare attackers step via a non-cast effect: the trigger
  still fires (the condition is entry during the step, not casting).

### Shared primitives needed

- **[existing]** `isInstantSpeed` sees Flash; `parseManaCostDetailed` handles
  `{2}{U}`; legend-rule handling is missing.
- **[new]** Flash timing windows, including the declare attackers step.
- **[new]** Step-conditioned ETB trigger ("enters during the declare attackers step").
- **[new]** Real attack-target model: player / planeswalker / battle, with a defending
  player and combat-damage destination.
- **[new]** "Reselect which player or permanent a creature is attacking" operation:
  no attack triggers, ignore requirements/restrictions/costs, still counts as having
  attacked the declared target, new target must be attackable and not the controller.
- **[new]** Up-to-two-target trigger with per-target resolution and partial fizzle.
- **[new]** Battle support (defense counters/defeat) if battles are in scope.

---

## 906. Flaming Sword

- **scryfall_id:** `17ecd9ff-8c30-4e17-8cff-dd40d653c4af`
- **Name:** Flaming Sword (MMQ 190, common; Mercadian Masques)
- **Cost / CMC:** `{1}{R}` / 2
- **Type line:** Enchantment — Aura
- **Colors / identity:** red / `R`
- **P/T:** none
- **Keywords (catalog):** Enchant, Flash
- **Oracle text:**

  > Flash
  > Enchant creature
  > Enchanted creature gets +1/+0 and has first strike.

### What must be implemented

1. **Flash Aura.** Flaming Sword can be cast at instant speed (any time the caster has
   priority, including during combat), choosing one target creature it can enchant
   (any creature, any controller). It can be cast after attackers or blockers are
   declared. It uses the stack and can be countered. The target is rechecked on
   resolution; if illegal, the Aura does not enter and goes to its owner's graveyard.
2. **Entering attached.** As a cast Aura it enters attached to the target. If it enters
   by a non-cast effect, it must be attached to a legal creature as it enters; if none,
   it is not put onto the battlefield. Attachment SBA: if the enchanted permanent stops
   being a creature or gains protection from red, the Aura is put into its owner's
   graveyard.
3. **Static ability: +1/+0.** A layer 7c continuous modification to the enchanted
   creature. It is not a counter; it ends when the Aura leaves or changes attachment.
   It is +1/+0, so it raises power only and does not raise toughness; it cannot save a
   creature whose toughness is 0 or whose marked damage already equals its toughness.
4. **Static ability: first strike.** A layer 6 ability grant to the enchanted creature.
   First strike is enforced by the combat damage step, not by a text flag:
   - If the creature has first strike when the **first combat damage step begins**, it
     assigns and deals combat damage in that step and, because it does not have double
     strike, does not deal damage in the regular (second) combat damage step.
   - If it gains first strike **during** the first combat damage step (after the step
     began), it does not deal damage in that first step; it still deals damage in the
     regular step because it had neither first nor double strike when the first step
     began (CR 510.4/510.5 and first-strike rulings).
   - If it gains first strike **after** the first combat damage step has ended, it still
     deals damage in the regular step for the same reason.
   - If it had first strike and loses it before the regular step, it does not deal
     damage in the regular step (it did not have double strike).
   - If it has double strike, first strike is redundant; it deals damage in both steps.
   - First strike does not affect blocking, targeting or noncombat damage.
5. **Flash timing in combat.** The relevant use is to grant first strike before the
   first combat damage step. The engine must apply the Aura's layer 6/7c effects
   immediately on entry so the creature's characteristics are correct when the damage
   step checks. If Flaming Sword is cast during the declare blockers step, the creature
   has first strike for the upcoming first-strike damage step. If it is cast after the
   first-strike step, the creature still deals damage in the regular step (as above),
   which is the counter-intuitive case the implementation must get right.
6. **Attachment/control.** The Aura's controller is the caster; the bonus applies to the
   enchanted creature regardless of who controls either. If the creature changes
   controller, the Aura stays and the bonus continues.

### Choices the seats must expose (H / B)

- **H:** which creature to enchant, and when to flash it in (before blockers, before
  the first-strike damage step, or later).
- **B:** must use the same enchant legality and flash timing, and must evaluate first
  strike for combat. The bot must not apply a bot-only constant "first strike" flag that
  ignores the damage-step timing rules.
- Neither seat may apply +1/+0 as a counter, grant first strike as a permanent keyword
  without a duration/attachment source, or skip the Aura attachment legality.

### Edge cases

- Aura is countered: no entry, no bonus.
- Target becomes illegal in response: Aura does not enter.
- Creature stops being a creature: Aura is put into the graveyard as an SBA.
- Creature gains protection from red: Aura is put into the graveyard as an SBA.
- Cast before combat: first strike damage in the first step; no damage in the regular
  step (unless double strike).
- Cast during the first-strike damage step after it began: no first-strike damage, but
  regular-step damage still happens.
- Cast after the first-strike step: regular-step damage still happens.
- Creature already has first strike: redundant; still one first-strike damage step.
- Creature has double strike: deals damage in both steps; first strike grant changes
  nothing.
- Creature loses first strike after the first-strike step (e.g., Aura destroyed): it
  does not deal damage in the regular step (it had first strike at the start of the
  first step and no double strike).
- Aura is destroyed between damage steps: the +1/+0 and first strike end; if the
  creature already dealt first-strike damage, it deals no regular damage.
- Creature with trample and first strike: trample assignment in the first-strike step.
- Enchant an opponent's creature: the caster controls the Aura, the opponent controls
  the creature; the bonus applies and the opponent attacks/blocks with it.
- Two Flaming Swords: +2/+0, first strike redundant.
- Enchanted creature is a token: legal; if it leaves, the Aura goes to the graveyard.
- Enchanted creature is a Vehicle that is a creature: legal if it is a creature at the
  time; if it stops being a creature, the Aura is put into the graveyard.

### Shared primitives needed

- **[new]** Aura/attachment model (shared with Colossification): enchant target,
  entering attached, non-cast entry attachment, attachment SBA, protection.
- **[new]** Flash timing and instant-speed Aura casting.
- **[new]** Layer 7c `+1/+0` and layer 6 first strike tied to attachment.
- **[new]** Two-step combat damage engine with a first-strike step, the
  "had first/double strike when the first step began" check, and the interaction with
  Auras entering mid-combat.
- **[partial]** `isInstantSpeed` sees Flash; `cardHasKeyword` can find Enchant/Flash;
  `parseManaCostDetailed` handles `{1}{R}`; no layer or attachment engine.

---

## 907. Kill! Maim! Burn!

- **scryfall_id:** `7c48e10d-2b70-4f87-b5ce-6fb0d56452eb`
- **Name:** Kill! Maim! Burn! (40K 128, rare; Warhammer 40,000 Commander)
- **Cost / CMC:** `{3}{B}{R}` / 5
- **Type line:** Instant
- **Colors / identity:** black and red / `B,R`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Choose one or more —
  > • Destroy target artifact.
  > • Destroy target creature.
  > • Kill! Maim! Burn! deals 3 damage to target player.

### What must be implemented

1. **Modal spell with "choose one or more".** The controller chooses the modes as part
   of casting the spell, before targets are chosen. At least one mode must be chosen;
   all three may be chosen. Each mode may be chosen at most once (the card does not
   say "you may choose the same mode more than once"). A mode that requires a target
   cannot be chosen unless a legal target for it exists at cast time.
   - Mode 1: destroy target artifact.
   - Mode 2: destroy target creature.
   - Mode 3: deal 3 damage to target player.
   - Mode 3 can always target a player (including the caster) unless every player is
     untargetable by the spell; in a normal two-player game it is always available.
2. **Per-mode targets.** Each chosen mode has its own target instance. The same
   permanent may be targeted by both mode 1 and mode 2 if it is an artifact creature
   (they are separate target instances); the modes are not merged. Targets are chosen
   at cast and rechecked on resolution.
3. **Resolution in printed order.** The chosen modes resolve in the order printed:
   destroy artifact, then destroy creature, then damage to the player. The caster does
   not choose the order. This matters when the same artifact creature is targeted by
   both destroy modes:
   - If mode 1 destroys it, mode 2's target is no longer on the battlefield, so mode 2
     does nothing.
   - If the artifact creature is indestructible, mode 1 does nothing and mode 2 also
     does nothing.
   - If mode 1's destroy is replaced by regeneration, the creature is tapped, its
     damage is removed and it is removed from combat, but it remains on the
     battlefield; mode 2 can then destroy it if it has another regeneration shield or
     no shield left.
   - If mode 1's destroy is replaced by exile, mode 2's target is illegal.
4. **Target legality and partial fizzle.** On resolution:
   - If a chosen mode's target is illegal, that mode does nothing; other modes still
     resolve.
   - If **all** targets of the spell are illegal, the spell does not resolve at all
     (CR 608.2b); none of the modes happen.
   - If the spell is countered (including by an unpaid ward triggered by one of its
     targets), none of the modes happen.
5. **Destroy semantics.** "Destroy" is not "remove from the battlefield":
   - Indestructible or "can't be destroyed" → the destroy does nothing.
   - Regeneration replaces the destroy (tap, remove all damage, remove from combat).
   - "If it would be destroyed, exile it instead" replaces the destroy with exile.
   - Protection from black or red makes the permanent an illegal target for the
     destroy modes (the spell is both black and red; protection prevents targeting by
     spells of that color), even though destroy is not damage.
   - Hexproof (opponent's permanent) and shroud (any permanent) make the target
     illegal. Ward triggers on targeting; if unpaid, the spell is countered.
   - Tokens are destroyed and then cease to exist.
   - A commander destroyed this way may be moved to the command zone instead of the
     graveyard; if so, it does not "die" and dies-triggers do not fire.
6. **Damage semantics.** Mode 3 deals 3 damage to a player:
   - Damage to a player causes that player to lose 3 life (unless prevented). It is
     damage, not life loss directly; damage prevention, protection from black/red, and
     "damage can't be prevented" effects apply.
   - It is not combat damage; it does not trigger combat-damage-only effects.
   - It triggers "whenever a source deals damage to you", "whenever you're dealt
     damage", "whenever a player loses life" (from the resulting life loss), and
     similar.
   - If the spell has lifelink from another effect, the caster gains 3 life.
   - If the spell has infect from another effect, damage to a player is dealt as poison
     counters instead (3 poison counters), not life loss.
   - A player at 3 or less life loses as a state-based action after the spell resolves;
     the other modes still resolved first.
   - The caster may target themselves; doing so can lose them the game.
7. **Copy behavior.** If the spell is copied, the copy has the same chosen modes and
   targets (unless the copy effect allows new targets). A copy is not cast; it resolves
   as a copy. The copy's modes/targets are fixed by the copy effect.

### Choices the seats must expose (H / B)

- **H:** which modes to choose (at least one, each at most once), and the target for
  each chosen mode; whether to target the same artifact creature with both destroy
  modes; whether to damage themselves.
- **B:** must use the same mode chooser, the same per-mode target legality, and the
  same printed-order resolution. The bot must not collapse the spell into a single
  "destroy or damage" choice, must not choose a mode with no legal target, and must not
  damage itself unless the shared evaluator says it is legal and chosen.
- Neither seat may resolve the damage before the destroys or reorder the modes.

### Edge cases

- Only mode 3 chosen: 3 damage to a player; no destroys.
- Modes 1 and 2 target the same artifact creature: mode 1 destroys it; mode 2 fizzles.
- Artifact creature is indestructible: both destroy modes do nothing.
- Artifact creature has one regeneration shield: mode 1 regenerates it; mode 2 destroys
  it (no second shield).
- Artifact creature has two regeneration shields: both destroys are replaced; it
  survives (tapped, damage removed, removed from combat twice/redundantly).
- Mode 1 target is exiled by the destroy replacement: mode 2 fizzles.
- Mode 2 target is sacrificed in response by its controller: it leaves; mode 2 fizzles;
  mode 1/3 still resolve.
- All targets become illegal: the spell fizzles; no modes.
- One target has ward and the caster does not pay: the whole spell is countered; no
  modes.
- Player target gains protection from black or red in response: mode 3's target is
  illegal; other modes still resolve (if legal).
- Player target has hexproof ("you have hexproof") and the caster is an opponent:
  mode 3 cannot be chosen/targeted.
- Caster targets themselves at 3 life: they lose after resolution; the destroys still
  happened.
- Caster has "can't lose life": damage is dealt but life loss is prevented; no loss
  from that damage.
- Spell has lifelink: caster gains 3 life from the damage.
- Spell has infect: 3 poison counters instead of life loss; at 10 poison the player
  loses.
- Damage is prevented: no life loss; damage triggers that care about prevention may
  apply.
- Creature is a commander: command-zone replacement may prevent the death; no dies
  trigger.
- Artifact/creature is a token: destroyed, then ceases to exist.
- Artifact is a noncreature artifact: mode 1 legal, mode 2 not applicable to it.
- Creature is an artifact creature: both modes 1 and 2 legal.
- The spell is copied with new targets: the copy resolves with its own targets.

### Shared primitives needed

- **[new]** Modal-spell engine: "choose one or more", at least one, each mode once,
  per-mode targets, per-mode target legality, printed-order resolution, partial fizzle,
  all-targets-illegal fizzle.
- **[new]** Destroy resolver with indestructible, regeneration, replacement-to-exile,
  protection, hexproof/shroud/ward, tokens and commander replacement.
- **[new]** Player-targeted damage with prevention, protection, lifelink/infect on the
  source, damage triggers and life-loss triggers.
- **[new]** Targeting by spell color for protection and by hexproof/shroud/ward.
- **[partial]** `parseManaCostDetailed` handles `{3}{B}{R}`; `getTargetingSpec` returns
  a flat destroy/damage spec but has no modes or player targets; `parseCardEffects`
  tags the destroy and 3 damage but not per-mode.

---

## 908. Pyromancy 101

- **scryfall_id:** `70d1834c-c01a-44db-9368-fd285dbf08a7`
- **Name:** Pyromancy 101 (MB2 566, rare; Mystery Booster 2 playtest card)
- **Cost / CMC:** `{R}` / 1
- **Type line:** Sorcery — Lesson
- **Colors / identity:** red / `R`
- **P/T:** none
- **Keywords (catalog):** none (the catalog does not record `Teach`)
- **Oracle text:**

  > Pyromancy 101 deals 1 damage to any target.
  > Teach {1}{R} (Then exile this spell taught to a creature you control. For as long as this card remains exiled, that creature has "{T}: Copy the exiled card. You may cast the copy for its teach cost.")

### What must be implemented

1. **Sorcery with a Lesson subtype.** Cast at sorcery timing (main phase, own turn,
   empty stack) unless another effect grants flash. It uses the stack and can be
   countered. The `Lesson` subtype matters for effects that search for or reference
   Lesson cards; the engine must keep the subtype.
2. **"Any target" damage.** "Any target" means any player, any creature, any
   planeswalker, or any battle. It does not mean any permanent: a noncreature artifact,
   enchantment or land that is not a creature/planeswalker/battle is not a legal target,
   and a spell is not a legal target.
   - The caster may target themselves or their own creature/planeswalker.
   - Hexproof/shroud/protection/ward apply as usual: hexproof (opponent's permanent or
     player) and shroud make the target illegal; protection from red does not make it
     illegal but prevents the damage; ward triggers on targeting.
   - The damage is 1. It is dealt by the spell:
     - to a creature: marked damage; deathtouch (if granted to the spell) makes it
       lethal; damage triggers fire;
     - to a planeswalker: remove that many loyalty counters; at 0 loyalty it is put into
       the graveyard as an SBA; damage to a planeswalker is not damage to its
       controller;
     - to a battle: remove that many defense counters; battle defeat rules apply;
     - to a player: lose 1 life unless prevented; damage/life-loss triggers fire.
   - Damage prevention, "damage can't be prevented", protection, lifelink/infect on the
     source apply normally.
3. **Teach (keyword action).** After the damage, as part of the same resolution, the
   spell is exiled "taught to a creature you control":
   - The creature is chosen as the spell resolves, after the damage. Teach does **not
     target** that creature.
   - If the caster controls at least one creature, they must choose one of those
     creatures; they cannot decline to teach.
   - If the caster controls no creatures as the spell resolves, the spell is exiled but
     taught to nobody.
   - The card goes directly from the stack to exile; it never goes to the graveyard
     (unless the spell fails to resolve, see below).
   - If the spell is countered or otherwise fails to resolve (for example, its damage
     target became illegal), none of its effects happen, including Teach; the card goes
     to its owner's graveyard and is not exiled.
   - If the damage is prevented, the spell still resolves (the target was legal) and
     Teach still happens.
4. **The taught relationship.** While the card remains exiled, the chosen creature has
   the granted activated ability:
   `{T}: Copy the exiled card. You may cast the copy for its teach cost.`
   - The ability exists only while **that same card** remains exiled and the creature
     is the same object. If the creature leaves the battlefield, the card stays exiled
     but is no longer taught to any creature; the ability is gone. If the creature
     later returns, it is a new object and does not have the ability. If the card
     leaves exile, the ability ends.
   - If the creature changes controller, the ability stays with the permanent; the new
     controller can activate it.
   - If the creature loses all abilities, the granted ability can be removed depending
     on layer 6 timestamp order; the engine must apply the layer system, not a special
     case.
   - If the creature stops being a creature but remains the same permanent, the grant
     continues on the object; the `{T}` ability can still be activated (summoning
     sickness applies only while it is a creature).
5. **The granted activated ability.** It is an activated ability, not a mana ability:
   - `{T}` is the cost: tap the creature. It uses the stack and can be responded to.
   - Summoning sickness applies while the permanent is a creature and lacks haste
     (`canActivateTapAbility` is the right gate).
   - It can be activated any time its controller has priority (no additional timing
     restriction), on any turn.
   - On resolution, create a **copy of the exiled card** and you may cast that copy for
     its **teach cost** (`{1}{R}`). You make the choice during resolution.
6. **Casting the copy.**
   - The copy is created in exile and cast from exile during the resolution of the
     granted ability; ignore timing restrictions based on its type (so the sorcery copy
     can be cast at instant speed, during combat, etc.).
   - You pay the teach cost `{1}{R}`; the copy's mana value remains 1 (copied from the
     card), and its color/type/name/abilities are the card's copiable values. Cost
     modifiers apply to the cost actually paid.
   - You choose the copy's "any target" as you cast it.
   - The copy goes on the stack and can be responded to. If it resolves, it deals 1
     damage to its target. Its own Teach ability does nothing: a copy is not a card, it
     cannot be exiled taught, and it ceases to exist (it is not put into a graveyard or
     exile).
   - If the copy is countered, it ceases to exist (does not go to a graveyard).
   - If you choose not to cast the copy, or cannot cast it (no mana, no legal target),
     it ceases to exist the next time state-based actions are checked.
   - A copy created this way cannot be taught after it resolves (official ruling).
7. **Mana value and zone semantics.** The original card's mana value is 1, even though
   the teach cost is `{1}{R}`. The original card remains in exile while copies are made;
   the copy is a separate object. If the original card is moved out of exile, the
   granted ability ends.

### Choices the seats must expose (H / B)

- **H:** the "any target" for the 1 damage; at resolution, which creature you control
  to teach (mandatory if any); for each activation, whether to tap the taught creature
  and cast the copy, and the copy's target.
- **B:** must use the same any-target chooser, the same mandatory teach choice, the
  same tap/summoning-sickness gate, and the same copy-and-cast flow. The bot must not
  skip Teach when it controls a creature, must not make Teach target, and must not
  treat the copy as a card that goes to the graveyard.
- Neither seat may teach on a failed/countered spell, teach to a creature it does not
  control, or activate the granted ability without tapping.

### Edge cases

- Damage target is illegal on resolution: spell does not resolve; card goes to
  graveyard, not exile; no teach.
- Spell is countered: no damage, no teach; card goes to graveyard.
- Caster controls at least one creature: must teach; cannot choose "teach nobody".
- Caster controls no creatures: exile taught to nobody; no granted ability.
- Caster's only creature is the damage target and dies to the 1 damage: after damage,
  the caster controls no creatures, so exile taught to nobody.
- Damage is prevented (protection, prevention shield): target legal; damage 0/less;
  Teach still happens.
- Target is a planeswalker: damage removes loyalty; Teach still happens.
- Target is a battle: damage removes defense; battle defeat rules apply; Teach still
  happens.
- Target is a player at 1 life: they lose after resolution; Teach still happens as part
  of resolution (the game ends after SBAs).
- Taught creature leaves the battlefield: card stays exiled, no granted ability; it is
  not taught to another creature.
- Taught creature is blinked and returns: new object, no granted ability.
- Taught creature changes controller: new controller can activate.
- Card leaves exile: granted ability ends.
- Taught creature loses all abilities: the grant may be removed by layer 6 timestamp
  order.
- Taught creature is no longer a creature: the grant remains on the object; the `{T}`
  ability can be activated (summoning sickness only while a creature).
- The granted ability is activated while the creature is tapped or summoning sick:
  illegal.
- The copy is not cast: it ceases to exist; the original card remains exiled.
- The copy is cast and countered: it ceases to exist; the original card remains exiled.
- The copy resolves: 1 damage; its Teach does nothing; it ceases to exist.
- Two Pyromancy 101s taught to the same creature: two granted abilities, each copying
  its own exiled card; tapping for one prevents the other until untapped.
- A copy of Pyromancy 101 created by another effect: its Teach does nothing (not a
  card).
- The original card is cast from exile by another effect: its Teach exiles it taught
  again (and it is no longer "the exiled card" for the old grant, so that grant ends).

### Shared primitives needed

- **[new]** "Any target" target set: player, creature, planeswalker, battle; damage
  routing (life loss / marked damage / loyalty / defense).
- **[new]** Damage from a spell with prevention/protection/lifelink/infect and damage
  triggers.
- **[new]** Teach keyword action: exile-on-resolution, "taught to" association,
  mandatory choice at resolution, no targeting, failed-resolution handling.
- **[new]** Granted activated ability on a creature, `{T}` cost, summoning-sickness
  gate, layer 6 grant with timestamp interactions.
- **[new]** Copy-the-exiled-card, cast-the-copy-during-resolution, teach-cost payment,
  type-timing override, copy-ceases-to-exist, copy-cannot-be-taught.
- **[partial]** `parseManaCostDetailed` handles `{R}` and `{1}{R}`;
  `getTargetingSpec` would classify the damage but has no any-target/player/battle
  routing; `parseCardEffects` tags 1 damage but not Teach.

---

## 909. Vraska, Betrayal's Sting

- **scryfall_id:** `9f1fa1c5-ff87-4bbc-89aa-dbebc91eada0`
- **Name:** Vraska, Betrayal's Sting (ECC 88, mythic; Lorwyn Eclipsed Commander)
- **Cost / CMC:** `{4}{B}{B/P}` / 6 (the phyrexian symbol counts as 1; mana value is
  always 6)
- **Type line:** Legendary Planeswalker — Vraska
- **Colors / identity:** black / `B`
- **Loyalty:** 6
- **Keywords (catalog):** Proliferate, Compleated
- **Oracle text:**

  > Compleated ({B/P} can be paid with {B} or 2 life. If life was paid, this planeswalker enters with two fewer loyalty counters.)
  > 0: You draw a card and lose 1 life. Proliferate.
  > −2: Target creature becomes a Treasure artifact with "{T}, Sacrifice this artifact: Add one mana of any color" and loses all other card types and abilities.
  > −9: If target player has fewer than nine poison counters, they get a number of poison counters equal to the difference.

### What must be implemented

1. **Compleated (cast-time payment + entry replacement).** The `{B/P}` symbol may be
   paid with one black mana or with 2 life. The choice is made while casting.
   - Paying 2 life is a cost, not damage and not "losing life"; it does not trigger
     life-loss/damage triggers. It is legal only if the player has at least 2 life;
     paying down to 0 is legal and the player then loses as a state-based action.
   - If life was paid for at least one phyrexian symbol, Vraska enters with **two fewer
     loyalty counters** (6 → 4 for this card). This card has one symbol. If a card had
     multiple compleated symbols paid with life, the reduction is two per such symbol
     (general compleated rule).
   - If the spell is countered or leaves the stack, the life is still spent and no
     planeswalker enters.
   - If Vraska enters without being cast (reanimation, blink, "put onto the
     battlefield"), no life was paid, so she enters with the printed 6 loyalty.
   - A copy of the spell was not cast; it did not pay life, so the copy enters with 6.
   - Other replacement effects that change the number of loyalty counters she enters
     with apply normally (in replacement order). Cost modifiers apply to the mana
     portion; the phyrexian choice remains.
   - Mana value is always 6, even if life was paid; the symbol contributes 1.
2. **Planeswalker framework.**
   - She enters with loyalty counters (6 or 4).
   - Loyalty abilities are activated only as a sorcery: the controller's main phase,
     their turn, empty stack, with priority. She can activate the turn she enters (no
     summoning sickness).
   - Only **one loyalty ability of this permanent** may be activated per turn (CR
     606.3), regardless of which one.
   - Loyalty costs are paid on activation: `0` adds nothing, `−2` removes two, `−9`
     removes nine. She must have at least that much loyalty to activate. If the cost
     brings her to 0, she is put into her owner's graveyard as a state-based action,
     but the ability is already on the stack and still resolves.
   - Damage dealt to Vraska removes loyalty counters. At 0 loyalty she is put into the
     graveyard as an SBA; indestructible does not prevent this (it is not destruction).
     Combat damage to a planeswalker is not life loss to its controller.
   - She can be attacked by creatures; the attacking player chooses her or the player;
     blockers can block; if unblocked, combat damage removes loyalty. A planeswalker
     whose loyalty reaches 0 is put into the graveyard.
   - Legend rule: if a player controls two legendary permanents named Vraska, that
     player chooses one to keep and the others go to the graveyard as an SBA.
3. **0: "You draw a card and lose 1 life. Proliferate."**
   - Pay 0 loyalty (no change). The sequence is draw, lose 1 life, proliferate.
   - Draw: apply draw replacements ("if you would draw, instead..."); if the library is
     empty, the draw fails, the player loses as an SBA after the ability finishes
     resolving, but the lose 1 life and proliferate still happen first.
   - Lose 1 life: life loss, not damage; "can't lose life" and life-loss replacements
     apply; it triggers life-loss triggers.
   - Proliferate: choose any number of permanents and/or players that have counters,
     then give each another counter of each kind already there. It chooses on
     resolution, does not target, and can choose Vraska (loyalty), creatures with
     +1/+1 or −1/−1 counters, players with poison counters, etc. It cannot choose a
     permanent/player with no counters. It applies counter-placement replacements and
     triggers counter-placement triggers. A player reaching 10 poison loses as an SBA.
   - If the draw or life loss causes a trigger, the trigger waits until the ability
     resolves.
4. **−2: "Target creature becomes a Treasure artifact with '{T}, Sacrifice this
   artifact: Add one mana of any color' and loses all other card types and abilities."**
   - Target any creature (any controller). Target legality is checked at activation
     and resolution; if illegal at resolution, the ability does not resolve.
   - The effect is a continuous effect with **no duration**: it lasts until the
     permanent leaves the battlefield or another effect changes it. It is not "until
     end of turn".
   - Layer 4: the permanent's card types become Artifact; its subtypes become Treasure;
     it loses all other card types and subtypes. It retains supertypes it had
     (legendary, snow, etc.).
   - Layer 6: it loses all abilities, then gains the mana ability
     `{T}, Sacrifice this artifact: Add one mana of any color`. It has only that
     ability (plus any abilities granted later by newer effects).
   - It retains its name, colors, counters and token/commander status. It is no longer
     a creature, so its P/T is irrelevant while it is an artifact; if it becomes a
     creature again, its printed/copied P/T (modified by counters) applies.
   - Auras that enchant a creature and Equipment attached to it become illegal
     attachments: Auras are put into the graveyard as an SBA, Equipment becomes
     unattached but remains. Effects that grant bonuses through those attachments end.
   - The mana ability is a mana ability: it does not use the stack and can be activated
     when paying costs. It can be activated immediately (it is an artifact, not a
     creature; if it later becomes a creature, summoning sickness may apply to a
     creature's `{T}` ability).
   - It loses all abilities, including indestructible, hexproof, flying, "can't be
     sacrificed", dies-triggers, etc. It can then be destroyed/sacrificed normally.
5. **−9: "If target player has fewer than nine poison counters, they get a number of
   poison counters equal to the difference."**
   - Target any player (including Vraska's controller). If the target is illegal at
     resolution, the ability does not resolve.
   - Compute at resolution: if the player has fewer than 9 poison counters, they get
     `9 − current` poison counters; if they have 9 or more, they get none. The check
     is at resolution, not activation.
   - "Gets" poison counters: poison-counter replacement effects apply (for example,
     Melira, the Living Cure replaces any number with one; a doubling effect doubles
     the number). Poison counters are not damage or life loss; they trigger poison
     counter events and the 10-poison loss SBA.
   - The ability sets a player below 9 to exactly 9 poison counters (absent
     replacements), so it never reaches 10 by itself. A subsequent proliferate effect
     (Vraska's 0 ability if she survived with loyalty, or another source) or another
     poison effect is needed for the 10th counter. A replacement that increases the
     number can reach 10 and lose the player the game.
   - If the player has 10+ poison but has not lost (e.g., Platinum Angel), the ability
     gives none.
6. **Stack/source edge semantics.** If Vraska leaves the battlefield before a loyalty
   ability resolves, the ability still resolves (the source is not required): the 0
   ability still draws/loses/proliferates; −2 still turns the target into a Treasure;
   −9 still gives poison. If the ability is countered (e.g., Stifle), the loyalty cost
   is still paid and no effect happens.

### Choices the seats must expose (H / B)

- **H:** whether to pay `{B}` or 2 life for compleated; which loyalty ability to
  activate (only one per turn); targets for −2/−9; the proliferate set; whether to
  target themselves with −9; whether to sacrifice the Treasure for mana.
- **B:** must make the same compleated payment choice with life-total safety, the same
  one-loyalty-ability-per-turn choice, the same target legality, and the same
  proliferate selection (including poison and loyalty). The bot must not treat
  proliferate as a flat `counters++` on permanents, must not ignore players/poison, and
  must not resolve a loyalty ability outside the sorcery window.
- Neither seat may pay a loyalty cost it cannot afford, activate two loyalty abilities
  in one turn, or apply −2's type change as temporary.

### Edge cases

- Pay `{B}`: enters with 6 loyalty.
- Pay 2 life: enters with 4 loyalty; life is spent even if the spell is countered.
- Pay 2 life at 1 life: illegal; must pay `{B}`.
- Pay 2 life at 2 life: legal; goes to 0 and loses as an SBA after the spell resolves.
- Vraska enters without being cast: 6 loyalty; no compleated reduction.
- A copy of the spell: 6 loyalty (not cast; no life paid).
- Other "enters with additional loyalty" effects: apply with compleated in replacement
  order.
- 0 ability: draw, lose 1, proliferate; proliferate Vraska's loyalty +1, or poison a
  player, or add +1/+1 counters.
- 0 ability with an empty library: draw fails; still lose 1 and proliferate; then lose
  the game as an SBA.
- 0 ability at 1 life: lose 1 → 0; proliferate first; then lose as an SBA.
- 0 ability cannot be activated if Vraska has 0 loyalty (she is already in the
  graveyard).
- −2 on a creature: becomes a Treasure artifact; loses all other types/abilities;
  retains supertypes, colors, name, counters; Auras fall off; Equipment unattaches.
- −2 on a token: becomes a Treasure artifact token; can be sacrificed for mana; if it
  leaves, it ceases to exist.
- −2 on a commander: it remains a commander; if it dies, command-zone replacement
  applies.
- −2 on a creature with protection from black: illegal target (the source is black).
- −2 on a creature with hexproof/shroud/ward: illegal or ward-triggered as usual.
- −2 on a creature that is also a planeswalker (animated): it loses planeswalker and
  creature types, becomes a Treasure artifact; loyalty counters remain but irrelevant.
- −2 on a creature with "can't be sacrificed": it loses that ability, so the granted
  sacrifice works.
- −2 on a creature with indestructible/hexproof: it loses those abilities.
- −2 on a creature with a dies-trigger: it loses the trigger.
- Vraska leaves before −2 resolves: the target still becomes a Treasure.
- −2 target becomes illegal in response: ability does not resolve.
- −9 on a player with 0 poison: gets 9; not lethal.
- −9 on a player with 1 poison: gets 8; total 9; not lethal.
- −9 on a player with 8 poison: gets 1; total 9; not lethal.
- −9 on a player with 9+ poison: gets none.
- −9 plus Melira: gets 1 regardless of difference.
- −9 plus a doubling replacement: can reach 10+ and lose the player.
- −9 plus a later proliferate (Vraska's 0 ability if she survived, or another source):
  the 10th poison counter can be added.
- −9 on the controller: they can give themselves poison; if a replacement makes it 10,
  they lose.
- Vraska at 2 loyalty activates −2: goes to 0, is put into the graveyard as an SBA, but
  the target still becomes a Treasure.
- Vraska at 9 loyalty activates −9: goes to 0 and dies, but the poison is still given.
- The ability is countered with Stifle: loyalty is still paid; no effect.
- Damage to Vraska: loyalty decreases; at 0 she is put into the graveyard; indestructible
  does not save her.
- Two Vraskas: legend rule; the extra goes to the graveyard.
- Vraska is attacked: combat damage to her removes loyalty; a creature blocked or
  removed before damage deals no damage to her. If she leaves before combat damage, the
  attacking creature was attacking her, not the player; the damage is not redirected to
  the player.

### Shared primitives needed

- **[new]** Planeswalker framework: loyalty counters, sorcery timing, one loyalty
  ability per turn per permanent, loyalty costs, 0-loyalty SBA, damage to
  planeswalkers, attacking planeswalkers, legend rule.
- **[new]** Compleated/phyrexian life payment at cast time, carried to entry, plus
  entering-with-loyalty replacement effects.
- **[new]** Typed counters on permanents and players, including loyalty and poison, and
  a real proliferate that chooses any number of permanents/players and adds one of each
  existing counter kind.
- **[new]** Poison counters and the 10-poison loss SBA, with replacement effects on
  "gets poison counters".
- **[new]** Counter-placement replacement/trigger pipeline.
- **[new]** No-duration continuous type/ability change: layers 4 and 6, retain
  supertypes/colors/name/counters, remove other types/subtypes, grant a mana ability,
  and trigger attachment SBA.
- **[new]** Draw/life-loss/proliferate resolution ordering and empty-library handling.
- **[partial]** `parseManaCostDetailed` parses `{B/P}` as `{B}` only; no life option,
  no compleated bookkeeping. `isPlaneswalker` classifies; `adjustLoyalty` is a manual
  sandbox helper without timing/once-per-turn gates.

---

## 910. Unruly Mob

- **scryfall_id:** `5f48622a-abf3-407f-921f-77c29d59ba8e`
- **Name:** Unruly Mob (MID 40, common; Innistrad: Midnight Hunt)
- **Cost / CMC:** `{1}{W}` / 2
- **Type line:** Creature — Human
- **Colors / identity:** white / `W`
- **P/T:** 1/1
- **Keywords (catalog):** none
- **Oracle text:**

  > Whenever another creature you control dies, put a +1/+1 counter on this creature.

### What must be implemented

1. **Death trigger with "another" and "you control".**
   - "Dies" means "is put into a graveyard from the battlefield". It is not any
     graveyard entry: discarding, milling, or exiling is not dying.
   - "Another" excludes Unruly Mob itself. If Unruly Mob dies, its own death does not
     trigger its ability. If Unruly Mob and another creature die simultaneously, the
     other creature's death still triggers (Unruly Mob was on the battlefield when the
     event happened), but Unruly Mob will not be on the battlefield to receive the
     counter.
   - "You control" is evaluated at the time the creature dies, for the controller of
     Unruly Mob. If Unruly Mob has changed controller, "you" is its new controller.
   - The trigger is mandatory and triggers once per qualifying death. If several
     creatures die simultaneously, one trigger per creature.
2. **What counts as dying.** A creature dies when it is destroyed (including by lethal
   damage or deathtouch), sacrificed, put into its owner's graveyard by a state-based
   action (0 toughness, legend rule, etc.), or otherwise moved from the battlefield to
   a graveyard. It does **not** die when:
   - it is exiled instead of being put into a graveyard (replacement effect),
   - a commander is moved to the command zone instead of the graveyard,
   - it is returned to hand/library,
   - it regenerates (the destroy is replaced; it stays on the battlefield),
   - it is phased out (it does not change zones).
   Tokens that leave the battlefield via the graveyard do die (they are put into the
   graveyard, then cease to exist as an SBA).
3. **The counter.** If the trigger resolves and Unruly Mob is still on the battlefield,
   put one +1/+1 counter on it. It is a real +1/+1 counter, not a pump:
   - it persists across turns and untaps;
   - it can be proliferated;
   - it triggers counter-placement triggers;
   - counter-placement replacements apply ("if you would put a +1/+1 counter on this
     creature, put two instead");
   - if Unruly Mob is no longer on the battlefield at resolution (including because it
     died simultaneously), no counter is put on it (official ruling: it can't be saved
     by the counter);
   - if Unruly Mob changed controller before resolution, the trigger's controller is
     the player who controlled it when it triggered; the counter is put on the same
     permanent object, even though another player now controls it.
   - if Unruly Mob left and returned before resolution, the returned permanent is a new
     object and is not the source; the counter is not put on it.
4. **Source liveness.** The trigger is put on the stack after the death event. It
   resolves even if Unruly Mob has left the battlefield, but the counter can only be
   put on the source object while it is a permanent on the battlefield. If Unruly Mob is
   phased out at resolution, it is treated as not on the battlefield; no counter.
5. **Non-creature/ability-loss cases.** If Unruly Mob somehow remains on the
   battlefield but is not a creature (and did not lose all abilities), the ability can
   still trigger; "another creature you control dies" still works, and a +1/+1 counter
   can be put on the non-creature permanent (it does nothing until it becomes a
   creature). If it lost all abilities (e.g., Vraska's −2), it has no trigger.

### Choices the seats must expose (H / B)

- **H:** none (mandatory trigger); the only "choice" is which creatures to sacrifice
  or trade in combat, which is part of normal play.
- **B:** must use the same death event bus, the same "another/you control" check, and
  the same counter-placement pipeline. The bot must not skip the trigger when a token
  dies, when a commander is put into the graveyard, or when deaths are simultaneous.
- Neither seat may trigger on Unruly Mob's own death, on an exile, or on a
  command-zone replacement.

### Edge cases

- Another creature you control dies: trigger; +1/+1 counter.
- Unruly Mob dies: no self-trigger.
- Unruly Mob and another creature die simultaneously: the other creature's death
  triggers, but Unruly Mob is not on the battlefield at resolution; no counter.
- Two other creatures die simultaneously: two triggers, two counters (if Unruly Mob
  survives).
- A token dies: trigger (it is put into the graveyard, then ceases to exist).
- A commander is destroyed and its owner moves it to the command zone: it does not
  die; no trigger. If the owner lets it go to the graveyard: it dies; trigger.
- A creature is exiled instead of dying: no trigger.
- A creature regenerates: no death; no trigger.
- A creature is sacrificed: it dies; trigger.
- A creature dies from lethal damage/deathtouch: trigger.
- A creature dies from a state-based action (0 toughness, legend rule): trigger.
- Unruly Mob is not on the battlefield when another creature dies: no trigger.
- Unruly Mob is put onto the battlefield after the death: no retroactive trigger.
- Unruly Mob changes controller before the trigger resolves: the original controller's
  trigger puts the counter on the same permanent (now controlled by another).
- Unruly Mob leaves and returns before the trigger resolves: new object; no counter.
- Unruly Mob is phased out at resolution: no counter.
- The counter placement is replaced/doubled: apply the replacement.
- A copy of Unruly Mob dies: it is another creature; the original triggers.
- A copy of Unruly Mob is on the battlefield and another creature dies: the copy
  triggers too (each Unruly Mob has its own trigger).
- Unruly Mob is a token copy: its trigger works; if it dies, no self-trigger.
- A creature dies during the resolution of a spell: the trigger waits until the spell
  finishes resolving.
- A creature dies at the same time as a board wipe: all deaths are simultaneous; one
  trigger per other creature; if Unruly Mob survives, it gets multiple counters; if it
  dies too, no counters.

### Shared primitives needed

- **[new]** Zone-change/death event bus with battlefield→graveyard detection, token
  handling, commander replacement, exile/regen exclusions, and simultaneous events.
- **[new]** "Another creature you control" filter using a control snapshot at the death
  event.
- **[new]** Typed +1/+1 counter placement with replacements/triggers and source-liveness
  checks.
- **[existing]** `parseCardEffects`/`parsePhaseTriggers` do not model dies triggers;
  `cardHasKeyword` and `parseManaCostDetailed` are only incidental.

---

## Cross-cutting notes for this slice

- **The human table cannot legally exercise most of this slice yet.** `Show.tsx` combat
  is attack-only with one opponent target and no declared blockers; there is no
  planeswalker/battle attack target, no first-strike damage step and no trample. Tuvok
  needs attack-target reselection, Flaming Sword needs first-strike steps and blocking,
  Redcap Raiders needs trample and blocking, and Vraska needs to be attackable. The
  human seat must be extended before these cards can be considered playable, let alone
  verified.
- **Attachments are entirely missing.** Colossification and Flaming Sword cannot be
  implemented as text tags; they need real Aura attachment, enchant legality, entering
  attached, attachment SBA, protection-from-color checks and layer effects. A bot-only
  "+20/+20" or "first strike" flag would be a parity bug.
- **Counters are one number today.** Unruly Mob (+1/+1), Vraska (loyalty, poison,
  proliferate) and Redcap Raiders (pump, not counters) all require typed counters and a
  proliferate that can choose permanents and players. The current `proliferate` only
  increments `counters > 0` on permanents and cannot touch players.
- **The stack/trigger layer is not shared.** The bot has no triggered abilities, no
  priority and no stack. Hill Giant, Redcap Raiders, Colossification, Tuvok and Unruly
  Mob all require the same trigger resolver for both seats; a bot-only direct life,
  pump or counter shortcut is not acceptable.
- **Compleated and Teach are cast-/resolution-time bookkeeping.** Vraska needs a
  phyrexian life-payment choice carried from casting to entry; Pyromancy 101 needs
  Teach's exile association, granted ability, copy and cast-from-exile flow. Neither
  can be inferred from the catalog text alone.
- **Humming- is a silver-bordered augment card.** It is not castable, its P/T is a
  modifier, and its rules text is a fragment that only makes sense combined with a host.
  The catalog has no host/augment combine data; the engine must add it or the card
  cannot be supported. If the format excludes it, that exclusion must be explicit, not
  a silent no-op.
- **Kill! Maim! Burn! is modal, not a flat destroy/damage.** The current parser sees one
  destroy and one damage tag. The engine needs mode selection, per-mode targets,
  printed-order resolution, partial fizzle and all-targets-illegal fizzle.
- **Special-format cards.** Pyromancy 101 is a playtest card and Humming- is
  silver-bordered; KMB is a Commander-only printing. A format-legality flag may keep
  them out of ordinary games, but the rules above remain the target if they are dealt
  in. The audit does not count as implementation, and none of these rows should be
  promoted to `verified` until the shared primitives exist and behavioral tests cover
  both seats.
