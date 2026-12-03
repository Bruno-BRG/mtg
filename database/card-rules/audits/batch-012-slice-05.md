# Batch 12, slice 05 — rules audit (data rows 1141–1150)

Read-only audit. No application code, ledger row, parser or test was changed. The only
artifact produced is this file. Each section records what 100% rules support would
require for the human tabletop seat (**H**) and the bot seat (**B**). An audit is not an
implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1141–1150 excluding
  the header (batch 12, slice 5). Exactly these ten rows, no neighbours.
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
| 1141 | 12 | Rend Flesh | `92b300a3-e6a8-4ca9-bb26-03f57b5ff6ec` | CHK 140, common |
| 1142 | 12 | Elder Auntie | `84678e98-2258-4ea1-aaf0-8ac4cc2ecf8d` | ECL 133, common |
| 1143 | 12 | Grave Sifter | `76e7bae6-8da3-4e9c-a3c9-dc4173334fca` | CMA 112, rare |
| 1144 | 12 | Kwia Vigorbloom | `2d6ff182-a853-4898-895b-072c89324ca7` | FRA 140, mythic |
| 1145 | 12 | Plunge into Darkness | `d21c74b4-dd9e-43d6-ad0a-06e026a8d672` | 5DN 57, rare |
| 1146 | 12 | Glorifier of Suffering | `7580ad36-7362-4dee-9511-d119173b70e8` | LCI 15, common |
| 1147 | 12 | Prosperity Tycoon | `f87824f3-aa9f-4d3d-99f7-0fbca43d8a51` | OTJ 25, uncommon |
| 1148 | 12 | Memory Bank | `3a876fad-032a-419c-b8e9-5ddc5e1afbb2` | CMB2 27, rare |
| 1149 | 12 | Temperamental Oozewagg | `6625df2e-7046-411a-ae86-c46ac0953a0b` | MH3 172, common |
| 1150 | 12 | Electrolyze | `5112af09-1305-4e00-8273-403eac40786f` | IMA 198, uncommon |

## Catalog gaps and special-format caveats (recorded, not worked around)

- The `cards` table stores one row per printing with a single `oracle_text`,
  `type_line`, `power`, `toughness`, `loyalty`, `colors`, `color_identity` and
  `keywords`. It has **no** fields for per-face data, token characteristics, granted
  abilities on tokens, counter kinds, attachments, match/session state, per-turn trigger
  bookkeeping, "modified" status, or format/match metadata.
- **Memory Bank** is a Mystery Booster Playtest Card (`CMB2`). `Bank` is not a
  Comprehensive Rules keyword; it is defined only by the card's reminder text and the
  playtest notes. It references a **match** spanning several games, which the catalog
  and the current engine do not model at all. The card cannot be fully supported inside
  a single-game engine.
- **Plunge into Darkness** uses **entwine**, an additional-cost modal mechanic. The
  catalog records `Entwine` in `keywords` but the parser has no modal or entwine
  concept; it will see only a flat `gain_life` and nothing for the second mode.
- **Kwia Vigorbloom** (set code `FRA`, set name "Reality Fracture") and **Elder Auntie**
  (set code `ECL`, set name "Lorwyn Eclipsed") carry set names that are not ordinary
  tournament sets in this data. The audit records the catalog values and must not infer
  format legality from them; if a format excludes these printings, that exclusion has
  to be explicit rather than a silent no-op.
- **Kwia Vigorbloom** is legendary and has **ward {2}**. The catalog `keywords` column
  contains the word `Ward` but not its cost; the cost `{2}` must be parsed from the
  Oracle text. Ward is a triggered ability, not a static keyword.
- **Temperamental Oozewagg** records `Adapt` in `keywords`, but Adapt is a keyword
  *action* performed by an activated ability, not a static keyword. The card also
  depends on the **modified** rules term, which is not represented anywhere in the
  catalog.
- **Prosperity Tycoon** creates a token with an intrinsic granted activated ability and
  has a second activated ability that sacrifices *a token*. The catalog stores the
  parent card's text only; token text is not a catalog field.
- **Electrolyze** uses divided damage. The catalog text is flat; the parser has no
  notion of a division, per-target amounts or the "each target gets at least 1"
  requirement.
- These cards may be excluded by a format-legality flag, but if they are dealt into a
  game they must behave as described here. A silent no-op is a rules bug.

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.
"Existing" means reusable, "Partial" means a card- or seat-specific approximation,
"Missing" must be built once and shared.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` parses generic, the five colors, `{C}`, hybrid pairs and
    phyrexian symbols. A hybrid pair is solved by `solveHybridExact`. **Phyrexian is
    parsed as its colored half** (`{B/P}` becomes one `B`); there is no 2-life
    alternative. `getManaCostTotal` counts a phyrexian symbol as one mana. It handles
    every cost in this slice (`{2}{B}`, `{2}{R}`, `{5}{G}`, `{3}{G}{W}{W}`, `{1}{B}`,
    `{2}{W}`, `{3}{W}`, `{1}{U}`, `{3}{G}`, `{1}{U}{R}`) plus additional-cost amounts
    only as raw numbers, not as cast-time choices.
  - `canPayMana`/`spendMana`/`trySpendMana` spend colorless `C` first for generic and
    require `pool[color]` for a colored pip. They cannot announce or pay a life
    alternative, an additional cost such as entwine, or an X.
  - `cardHasKeyword` is a text/keyword-column matcher; it detects `Flying`, `Lifelink`,
    `Vigilance`, `Ward`, `Adapt`, `Flash`, `Enchant`, etc., but does not enforce them.
    It also does not know that a changeling has every creature type, or that
    "non-Spirit" / "non-Human" / "modified" are rules queries.
  - `isInstantSpeed` returns true for instants and for cards whose `keywords`/Oracle
    lines include Flash. It is a classifier, not a timing engine.
  - `getEffectiveCreaturePower(card, counters)` adds one numeric `counters` field.
    There is no typed counter store, so +1/+1, −1/−1, loyalty, poison, charge, time,
    loyalty and other counters cannot coexist unambiguously. The table layer likewise
    keeps one numeric `counters` per permanent.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` (vigilance-aware) exist. Summoning
    sickness is applied to creatures only; `canActivateTapAbility` is not applied to
    granted abilities generally.
  - `parsePhaseTriggers` handles only upkeep/end and only `proliferate`, `draw`,
    `gain_life`, `lose_life`, `scry`; it has no combat-step trigger, no "when a creature
    dies" trigger, no attack trigger, no "whenever you gain life" trigger, no
    once-per-turn cap and no intervening-if.
  - `parseCardEffects` is a text tagger, not a resolver. It tags `draw`, `gain_life`,
    `lose_life`, `scry`, `surveil`, `tutor`, `create_token` (only `name`, `count`,
    `isTreasure`), `proliferate`, a flat `damage`, a flat `destroy_or_exile_target`, and
    `counter_spell`. It is zone-, trigger-, target- and mode-blind and has no player
    targets, no "any target", no per-mode targets, no divided damage and no resolution-
    time choice. For the cards in this slice it would mis-tag Plunge into Darkness
    (flat `gain_life` 3, nothing for the look/exile mode) and Electrolyze (flat
    `damage` 2, no division).
  - `getTargetingSpec(card)` returns a targeting spec only for instant/sorcery cards,
    and only destroy/exile/bounce/damage against **permanents** (the damage branch does
    not route to players). It has no player targets, no "any target", no divided
    damage, no "non-Spirit" filter and no activated or triggered-ability targeting.
  - `isPermanentCard`, `isPlaneswalker`, `isEquipment`, `isTreasure`, `isTokenCard` are
    classifiers only. `isTreasure` checks the type/name text, not a rules object.
  - `getTapAbilityMana`, `getTapAbilityLifeGain` parse a small set of `{T}` mana/life
    abilities; they are not a general activated-ability engine and do not sacrifice the
    source.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`, `trigger-stack`.
  - `chosen-mana` and `filtered-mana`/`mana-activation` are pure, engine-neutral
    payment primitives for "add one mana of any color", fixed output and choice-
    filtered mana. They are shared H/B helpers, but they are name/ability-scoped card
    modules, not a general mana-ability engine. They do not sacrifice the source and
    cannot add three mana of one chosen color as a `{T}, Sacrifice` ability.
  - `equipment` prices an Equip cost and models only "Equipped creature has <keyword>"
    grants (haste/shroud/hexproof); it deliberately does not model +N/+M modification,
    Auras, control changes while attached, or attaching through non-equip effects. It
    also states that protection and ward are not modelled.
  - `land-search` models a basic-land search and leaves the shuffle to the caller. There
    is no graveyard-to-hand recursion module.
  - `trigger-stack` orders pending triggers APNAP but has no targets, intervening-if
    rechecks, ability/spell copies, delayed triggers, replacement effects or
    mana-ability stack exemption. It has no reflexive "when you do" trigger and no
    once-per-turn trigger cap.
  - `battlefield-entries` is The Great Henge-specific (nontoken entry → +1/+1 counter
    and draw) with an explicit "no replacement effects" disclaimer.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (on the caster only),
    `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate` and targeted
    destroy/exile/bounce/damage. Damage in `applyEffectsBatch` hits the first opponent,
    not a player target, and has no division. `proliferate` only increments the single
    numeric `counters` field on permanents where `counters > 0`; it cannot proliferate
    players, poison, loyalty or multiple counter kinds.
  - `buildTokenCard` builds only a Treasure and a white 1/1 Spirit Soldier (or a generic
    white 1/1 token named after the parsed text). It cannot produce a black-and-red
    Goblin, a red Mercenary with a granted ability, a colorless Lotus artifact with a
    mana ability, or any token with typed counters/abilities.
  - `adjustCounter` and `adjustLoyalty` are manual sandbox helpers; both return early
    in `strictRules`. There is no loyalty-ability timing gate, no once-per-turn gate and
    no planeswalker SBA.
  - Combat is attack-only: `attackingUids` plus one `selectedCombatTarget` opponent.
    There is **no declared-blocker state**, no blocking-creature identity, no
    planeswalker/battle attack target, no first-strike damage step and no trample
    enforcement.
  - No layer system, no continuous-effect object, no "until end of turn" duration, no
    Aura/attachment model, no aura entry/legality SBA and no modal-spell selection. The
    only "until end of turn" pumps are ad-hoc UI helpers, not a duration engine.
  - `sacrificeTreasureForMana` exists for Treasure tokens; it is a table-side helper,
    not a general sacrifice or mana-ability resolver. There is no general "sacrifice a
    token" cost and no reflexive trigger.
  - There is no match object. Every table is a single game; there is no persistent
    cross-game exile.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones (`library`, `hand`, `graveyard`, `exile`, `command`,
    `battlefield`), a fixed colored-mana pool, and a small static spell catalog with
    only four effect kinds: `draw`, `ramp`, `removal` (destroy/exile) and `burn`.
  - A simplified combat model with `lifelink` on `IncomingAttacker`, and narrow custom
    events (`damage_you`, `remove_your_permanent`). Blocking is a heuristic
    (`defendAgainst`) with no blocking-creature identity retained. No stack, no
    priority, no triggered-ability machinery, no token creation, no activated
    abilities, no additional/alternative costs, no X costs, no modal spells, no typed
    counters, no poison mechanics (a `poison` field exists only for the 10-poison loss
    check), no loyalty, no attack-target model, no Auras, no copies, no match state.
- `src/game/mod.rs` (new experimental Rust engine)
  - Explicitly a subset: `CardDefinition` is only `BasicLand`, `VanillaCreature`
    (generic cost, power, toughness) or `Unsupported`. It has a hand/library/battlefield
    model, a stack for creature spells, priority passing, and a starter deck of Forests
    and "Grizzly Bears".
  - It has no abilities, no colored/phyrexian/hybrid mana, no graveyard/exile zone, no
    tokens, no counters, no enchantments/artifacts, no combat and no match state. It is
    not connected to persisted tables or the UI. It cannot express any card in this
    slice yet; it is listed only so the audit does not imply support.

## Slice-level missing primitives (shared by both seats)

- **Typed counter store.** One counter collection per permanent/player with counter
  kinds (`+1/+1`, `−1/−1`, loyalty, poison, charge, time, etc.) and counts. Needed by
  Temperamental Oozewagg (adapt's "no +1/+1 counters" check, modified), Kwia (loyalty
  not here, but modified/counters), and any counter replacement. The existing single
  numeric `counters` cannot represent adapt or modified correctly.
- **Counter-placement pipeline.** Replacement effects (double, prevent, "instead") and
  triggered abilities on counter placement, applied per placement, with the source and
  the affected permanent. Needed by Oozewagg, Glorifier of Suffering and Unruly Mob-like
  effects.
- **Triggered-ability engine with targets and conditions.** ETB, attack, dies, "when
  you gain life", "when you do" reflexive triggers, step-conditioned ETB, optional
  resolution-time choices, intervening conditions, target legality per target, and
  per-target partial resolution. Needed by Grave Sifter, Glorifier, Kwia, Elder Auntie,
  Prosperity Tycoon, Oozewagg and Plunge into Darkness (no triggers) as applicable.
- **Per-turn trigger cap.** A "triggers only once each turn" restriction tied to a
  specific permanent object and a turn counter, reset at the beginning of each turn,
  and spent at trigger time even if the trigger is later countered. Needed by Kwia.
- **Multi-player choice plumbing.** A resolution that requires every player to make a
  private/public choice (Grave Sifter) and a resolution where the targeting opponent
  chooses whether to pay ward (Kwia). H and each B seat must answer for itself; no seat
  may choose for another.
- **Reflexive trigger ("when you do").** A second triggered ability created by the
  performance of a resolution-time action, with its targets chosen when the reflexive
  trigger is put on the stack. Needed by Glorifier of Suffering.
- **Token factory with exact characteristics.** Name, colors, card types, subtypes,
  P/T, keywords, granted abilities, token flag, enters-untapped/controller. Needed by
  Elder Auntie, Kwia (Lotus artifact), and Prosperity Tycoon. The existing
  `buildTokenCard` cannot express any of them.
- **Token zone semantics.** Tokens enter, trigger ETB/dies, are sacrificed/destroyed/
  exiled, and cease to exist when they leave the battlefield; a token that is sacrificed
  still fills the "dies" condition if it is a creature and reaches a graveyard.
- **Life-gain event bus.** Source, amount, prevention/replacement, "can't gain life",
  and "whenever you gain life" triggers, with the distinction between one event of N
  life and N events. Needed by Kwia and by Plunge into Darkness mode 1's counting.
- **Destroy resolver.** Indestructible, regeneration, "exile instead", protection,
  hexproof/shroud/ward, tokens and commander replacement. Needed by Rend Flesh.
- **Sacrifice resolver.** Not destruction; indestructible does not stop it; replacement/
  prevention; dies triggers; tokens; commander replacement. Needed by Plunge into
  Darkness and Glorifier of Suffering.
- **Graveyard recursion filter.** "Return any number of cards of a chosen creature type
  from a graveyard to a hand" with a type query that works in a non-battlefield zone.
  Needed by Grave Sifter.
- **Targeted damage with routing and division.** Player/creature/planeswalker/battle
  routing, marked damage, loyalty, defense, prevention, protection, lifelink/infect,
  divided-as-you-choose with "each target at least 1", and partial fizzle. Needed by
  Electrolyze.
- **Modal-spell engine with entwine.** "Choose one" and an additional cost that turns it
  into "choose both", per-mode resolution order, no targets required for these modes,
  and cost payment independent of resolution. Needed by Plunge into Darkness.
- **Keyword enforcement layer.** Flying/reach blocking, vigilance (attack does not tap),
  lifelink as a life-gain event, ward {2} as a triggered payment-or-counter ability, and
  trample damage assignment. Needed by Kwia and Oozewagg.
- **Modified predicate and conditional layer-6 grant.** "Modified" = one or more
  counters, equipped, or enchanted by an Aura controlled by the same player; a
  continuous trample grant to modified creatures you control, recomputed whenever
  counters/attachments/control change. Needed by Oozewagg.
- **Attachment model.** Equipment and Aura attachment state, equip/enchant legality,
  entry attached, attachment SBA, and the modified query. Needed by Oozewagg's
  modified check and by several prior batches.
- **Activated-ability engine.** Costs (`{2}{G}`, `{T}`, `{2}` plus sacrifice a token),
  timing restrictions (none or sorcery-only), targets, summoning-sickness gating,
  resolution with the source possibly gone, and layer 6/7c durations. Needed by
  Prosperity Tycoon, Oozewagg and Kwia's Lotus.
- **Combat model.** Declared blockers, blocking identity, trample, flying/reach,
  vigilance, first strike and attack targets. Needed by Oozewagg's trample grant and
  Kwia's flying/vigilance/lifelink.
- **Match/session layer and cross-game exile.** A match object spanning games, a
  persistent match-exile keyed to the player who banked a card, a cast-from-exile path
  for a later game, a same-game recast prohibition, and deck-minimum accounting.
  Needed by Memory Bank.
- **Creature-type query in every zone.** Spirit/non-Spirit (Rend Flesh), creature-type
  membership in graveyards including changeling's all-types CDA (Grave Sifter). Needed
  by both.
- **Legend rule.** State-based action for two legendary permanents with the same name
  controlled by one player. Needed by Kwia.

---

## 1141. Rend Flesh

- **scryfall_id:** `92b300a3-e6a8-4ca9-bb26-03f57b5ff6ec`
- **Name:** Rend Flesh (CHK 140, common; Champions of Kamigawa)
- **Cost / CMC:** `{2}{B}` / 3
- **Type line:** Instant — Arcane
- **Colors / identity:** black / `B`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Destroy target non-Spirit creature.

### What must be implemented

1. **Instant timing.** Rend Flesh can be cast any time its controller has priority, on
   any turn, in any step including combat. It uses the stack and can be countered. It is
   not a mana ability and has no timing restrictions of its own.
2. **Single target with a type filter.** On casting, choose exactly one target creature
   that is not a Spirit. The target may be controlled by any player, including the
   caster. "Creature" means a creature permanent on the battlefield: not a creature card
   in a graveyard or library, not a spell, and not a noncreature permanent that is not
   currently animated.
   - The filter is a **creature-type query**, evaluated both when the target is chosen
     and again on resolution. A target that is a Spirit at cast time cannot be chosen.
   - A target that becomes a Spirit before resolution is an illegal target. Because
     this is the spell's only target, the spell does not resolve and is put into its
     owner's graveyard.
   - A target that stops being a creature (for example, a creature turned into a
     noncreature artifact) is also an illegal target.
   - A changeling creature has every creature type, including Spirit, so it is not a
     legal target. A creature that is both Spirit and another type is a Spirit and is
     not legal. A creature with "is every creature type" is likewise not legal.
3. **Targeting restrictions.** Rend Flesh is black, so protection from black makes a
   permanent or player an illegal target (protection prevents targeting by black
   spells; destroy is not damage, but protection's targeting prohibition still applies).
   Hexproof (an opponent's permanent), shroud (any permanent) and "can't be targeted"
   effects make the target illegal. Ward, if granted to the target, triggers on being
   targeted; if the ward cost is not paid, Rend Flesh is countered. A spell or ability
   that grants the target hexproof/shroud/protection in response also makes the target
   illegal on resolution.
4. **Destroy is not exile or sacrifice.** On resolution, the target is destroyed:
   - Indestructible or "can't be destroyed" → the destroy does nothing; the spell still
     resolves.
   - Regeneration replaces the destroy: tap the creature, remove all damage marked on
     it, and remove it from combat; it remains on the battlefield.
   - "If it would be destroyed, exile it instead" replaces the destroy with exile.
   - A token is destroyed and then ceases to exist as a state-based action.
   - A commander may be moved to the command zone instead of the graveyard; if so it
     does not die and dies-triggers do not fire. If its owner lets it go to the
     graveyard, it dies normally.
   - "Dies" triggers fire only when the permanent is actually put into a graveyard.
5. **Arcane subtype.** The card is Arcane. The subtype matters to splice-onto-Arcane,
   "Arcane spell" references and any effect that cares about Arcane cards. It has no
   intrinsic rules behavior, but the engine must preserve the subtype and expose it to
   those effects. Rend Flesh itself has no splice.
6. **No additional costs, no X, no modes, no alternative costs.** The only choices are
   whether to cast it and which legal creature to target.

### Choices the seats must expose (H / B)

- **H:** whether to cast Rend Flesh now, and which single legal non-Spirit creature to
  target (own or opponent's).
- **B:** must use the same Spirit/non-Spirit legality check, the same protection/
  hexproof/shroud/ward checks, and the same destroy resolver. It must not treat a
  Spirit as legal because "it looks like a creature", must not treat destroy as exile,
  and must not skip regeneration or indestructible.
- Neither seat may choose a target that is already illegal, retarget after casting, or
  resolve the destroy before the target is rechecked.

### Edge cases

- Target is a Spirit at cast time: illegal; Rend Flesh cannot be cast targeting it.
- Target becomes a Spirit in response: illegal on resolution; the spell fizzles (its
  only target is illegal) and goes to the graveyard.
- Target stops being a creature in response (for example, it becomes an artifact):
  illegal; the spell fizzles.
- Target gains protection from black in response: illegal; the spell fizzles.
- Target gains hexproof or shroud in response: illegal; the spell fizzles.
- Target has ward and the caster does not pay: Rend Flesh is countered; no destroy.
- Target is indestructible: the spell resolves; nothing is destroyed.
- Target regenerates: it is tapped, its damage is removed and it is removed from
  combat; it survives.
- A replacement effect exiles the creature instead of destroying it: it is exiled; no
  dies trigger.
- Target is a commander and its owner moves it to the command zone: it does not die; no
  dies trigger.
- Target is a token: it is destroyed and then ceases to exist; creature-dies triggers
  see the death before the token ceases to exist.
- Target is a changeling: it has Spirit, so it is illegal.
- Target is an animated land or animated artifact that is a non-Spirit creature: legal.
- Target is a copy of a Spirit: the copy's types include Spirit, so it is illegal.
- Target is sacrificed in response: it is no longer on the battlefield; the target is
  illegal and the spell fizzles.
- Rend Flesh is countered: no destroy.
- Rend Flesh is copied: the copy has its own target (fixed by the copy effect or
  reselected if the copy effect allows it), and the same filter applies.
- Two Rend Fleshes target the same creature: the first to resolve destroys it; the
  second's target is illegal and fizzles.

### Shared primitives needed

- **[partial]** `parseManaCostDetailed` handles `{2}{B}`; the catalog stores the type
  line and Oracle text. `cardHasKeyword` can recognize protection keywords but does not
  enforce them.
- **[new]** Destroy resolver with indestructible, regeneration, replacement-to-exile,
  protection, hexproof/shroud/ward, tokens and commander replacement.
- **[new]** Creature-type query evaluated at cast and resolution (Spirit/non-Spirit,
  changeling and all-types characteristic-defining abilities, animated permanents).
- **[new]** Single-target recheck with full fizzle when the only target is illegal.
- **[partial]** `getTargetingSpec` returns a flat destroy spec but ignores the
  non-Spirit filter and has no per-target legality pipeline.

---

## 1142. Elder Auntie

- **scryfall_id:** `84678e98-2258-4ea1-aaf0-8ac4cc2ecf8d`
- **Name:** Elder Auntie (ECL 133, common; Lorwyn Eclipsed)
- **Cost / CMC:** `{2}{R}` / 3
- **Type line:** Creature — Goblin Warlock
- **Colors / identity:** red / `R`
- **P/T:** 2/2
- **Keywords (catalog):** none
- **Oracle text:**

  > When this creature enters, create a 1/1 black and red Goblin creature token.

### What must be implemented

1. **Enter-the-battlefield trigger.** The ability triggers whenever Elder Auntie enters
   the battlefield from any zone: cast, reanimated, blinked, token copy, or put onto the
   battlefield by any effect. It does not trigger when the card enters a non-battlefield
   zone. The trigger goes on the stack after entry and can be responded to or countered
   (for example, by Stifle).
2. **Exact token characteristics.** The token is:
   - a **creature** token;
   - **1/1**;
   - **black and red** (two colors; not colorless, not red-only, not black-only);
   - creature type **Goblin** only (no other types or subtypes are granted);
   - with **no abilities or keywords** (no flying, haste, etc.);
   - not legendary, no mana cost, mana value 0, owned by the player who creates it.
   It enters the battlefield untapped under the control of the player who creates it.
3. **Summoning sickness.** The token is a creature and has no haste, so it cannot
   attack and cannot use a `{T}` ability until its controller's next turn (unless
   another effect grants haste or it is otherwise unaffected). Tapping it as an effect
   is not restricted by summoning sickness.
4. **Control and source liveness.** The trigger's controller is the player who
   controlled Elder Auntie when it entered. That player creates the token. If Elder
   Auntie changes controller after entering but before the trigger resolves, the
   original player still creates the token. If Elder Auntie leaves the battlefield
   before resolution, the trigger still resolves and the token is still created; token
   creation does not reference the source's continued existence.
5. **Token creation is an effect, not a cost or a cast.** It can be replaced ("if you
   would create a token, create twice that many", "instead create ...") or prevented
   ("can't create tokens"). The token entering is an entry event that can trigger ETB
   and other entry triggers. The token has no target.
6. **Token zone behavior.** If the token leaves the battlefield, it ceases to exist. If
   it is put into a graveyard as a creature, it "dies" and dies-triggers see it before
   it ceases to exist.

### Choices the seats must expose (H / B)

- **H:** none; the trigger is mandatory and has no choices.
- **B:** none; the trigger is mandatory. The bot must create the token through the same
  token factory and entry pipeline, not a direct "add a 1/1" shortcut, and must not
  substitute a white or red-only Goblin.
- Neither seat may skip the trigger when Elder Auntie is reanimated, blinked or copied,
  and neither seat may make the token colorless.

### Edge cases

- Elder Auntie is countered as a spell: it never enters; no token.
- Elder Auntie enters and dies simultaneously (for example, to a state-based action):
  the trigger still goes on the stack and creates the token.
- The trigger is countered (Stifle): no token.
- Token creation is replaced or doubled: apply the replacement; the trigger is still
  one trigger.
- "Can't create tokens": no token; the trigger resolves doing nothing.
- Elder Auntie changes controller before the trigger resolves: the original controller
  creates the token.
- Elder Auntie leaves before the trigger resolves: the token is still created.
- Elder Auntie is blinked: it re-enters as a new object, its ETB triggers again, and a
  second token is created.
- A token copy of Elder Auntie enters: the copy's ETB triggers and creates a Goblin
  token (the token is a vanilla 1/1 Goblin, not a copy of Elder Auntie).
- Two Elder Aunties enter: two separate triggers and two tokens.
- The token is black and red: effects that care about either color see it; effects that
  care about "a red creature" and "a black creature" both match.
- The token dies: dies-triggers fire; the token ceases to exist after the graveyard
  move.
- The token is exiled: it ceases to exist; no death.
- A "whenever a creature enters" effect sees the token enter.

### Shared primitives needed

- **[partial]** `parseCardEffects` tags `create_token` with a name and count; the table
  layer's `buildTokenCard` can create only a Treasure or a white 1/1 generic token, so
  it cannot express black-and-red, a Goblin subtype, or exact characteristics.
- **[new]** ETB trigger from every entry path, with a control snapshot.
- **[new]** Token factory with explicit name, colors, card types, subtypes, P/T,
  keywords, abilities and token flag.
- **[new]** Token entry/dies/cease-to-exist semantics and token-creation replacement.
- **[existing]** `hasSummoningSickness` and the creature model as hints; they do not
  cover token creation.

---

## 1143. Grave Sifter

- **scryfall_id:** `76e7bae6-8da3-4e9c-a3c9-dc4173334fca`
- **Name:** Grave Sifter (CMA 112, rare; Commander Anthology)
- **Cost / CMC:** `{5}{G}` / 6
- **Type line:** Creature — Elemental Beast
- **Colors / identity:** green / `G`
- **P/T:** 5/7
- **Keywords (catalog):** none
- **Oracle text:**

  > When this creature enters, each player chooses a creature type and returns any number of cards of that type from their graveyard to their hand.

### What must be implemented

1. **Enter-the-battlefield trigger.** Triggers from any entry path, goes on the stack
   after entry, and can be countered. It is not a cast trigger.
2. **Each player chooses for themselves.** On resolution, **every player** (Grave
   Sifter's controller and every opponent, including eliminated players' seats that are
   still in the game) makes two choices:
   - a **creature type** (exactly one creature type; a mandatory choice, even with an
     empty graveyard);
   - any number (zero or more) of cards of that type in **their own** graveyard, which
     are returned to their hand.
   The ability's controller does not choose for other players. The engine must solicit
   a separate answer from every seat, H and each B opponent, and must not let one seat
   inspect another seat's hidden hand when choosing. Graveyards and the chosen type are
   public information; the process is APNAP-ordered but each player only touches their
   own graveyard.
3. **What counts as "a creature type".** The choice is one of the creature types (for
   example Goblin, Elf, Brushwagg, Spirit). It is not a card type (Creature), not a
   supertype (Legendary), and not a noncreature subtype (Equipment, Aura, Vehicle). A
   player may choose a creature type that no card in their graveyard has; the choice is
   then simply ineffective for them.
4. **Which cards match.** "Cards of that type" means cards in that player's graveyard
   that have the chosen creature type. The type is evaluated on the card as it exists in
   the graveyard:
   - A creature card with the chosen subtype matches.
   - A card with multiple creature types matches if it has the chosen one.
   - A card with **changeling** has every creature type in every zone (characteristic-
     defining ability), so it matches any chosen creature type.
   - A noncreature card that nevertheless has the creature type (for example a Kindred
     card with a creature subtype) matches; the instruction says "cards", not "creature
     cards".
   - Type-changing continuous effects that applied on the battlefield generally do not
     apply in a graveyard; only the card's own copiable values and characteristic-
     defining abilities are used.
5. **Return any number.** Each player may return any subset of the matching cards,
   including zero and including all. The cards go from that player's graveyard to that
   player's hand. The selection is made on resolution; no player receives priority
   between the choices. Replacement effects ("if a card would be returned to your hand,
   exile it instead") apply per card. The cards are public while in the graveyard, so
   the choice and the returned cards are visible.
6. **No targeting.** The ability has no targets. Hexproof, shroud, protection and ward
   are irrelevant. It resolves even if Grave Sifter has left the battlefield.
7. **Commander nuance.** A commander card in a graveyard can be returned to its owner's
   hand normally; the command-zone replacement applies to a commander being put into a
   graveyard or exile, not to a graveyard-to-hand return.
8. **Multiplayer control.** If Grave Sifter changes controller before the trigger
   resolves, the trigger's controller changes, but the instruction still makes each
   player choose for their own graveyard. The controller never chooses for an opponent.

### Choices the seats must expose (H / B)

- **H:** which creature type to name, and which matching cards (any number, possibly
  zero) to return from the human graveyard.
- **B:** for each bot opponent's own seat, the same two choices, using that seat's own
  graveyard and hand. The bot must not choose for the human, must not choose a type for
  another opponent, and must not return cards that do not have the named type.
- Neither seat may skip a player with an empty graveyard (the type is still chosen) or
  force a player to return cards.

### Edge cases

- A player's graveyard is empty: they still choose a creature type; they return nothing.
- The chosen type has no matching cards: they return nothing.
- The chosen type matches several cards: they may return any subset, including zero.
- A changeling card in a graveyard: it matches every chosen creature type.
- A Kindred/noncreature card with the chosen creature subtype: it matches.
- A card with two creature types: it matches if either one is chosen.
- A Vehicle card in a graveyard: Vehicle is an artifact type, not a creature type, so it
  cannot be named; if the card also has a creature subtype, that subtype can be named.
- A card that was animated on the battlefield: in the graveyard it has its printed
  types, not the animated ones.
- "If a card would be returned to your hand, exile it instead": apply per card; it does
  not go to hand.
- Grave Sifter dies before the trigger resolves: it is in its owner's graveyard by
  resolution, so that owner may return it if its types match the chosen type.
- Grave Sifter is exiled in response: the trigger still resolves.
- Multiple Grave Sifters: each triggers separately; each player chooses again for each
  trigger, and cards already returned to hand are no longer in the graveyard for the
  later trigger.
- A player at maximum hand size: no immediate effect; hand-size cleanup happens later.
- A player returns a commander card to hand: legal; command-zone replacement does not
  apply.
- A player has a card with the chosen type but chooses not to return it: legal.
- A player names a type that another player has cards of: no effect on the other
  player's own choice.

### Shared primitives needed

- **[existing]** The zone model already has a graveyard and a hand; no shared helper
  performs graveyard-to-hand returns.
- **[new]** ETB trigger, plus a per-player choice prompt answered independently by H and
  every B seat, in APNAP order.
- **[new]** Creature-type membership query in a graveyard, including changeling's
  all-types characteristic-defining ability and Kindred cards.
- **[new]** "Return any number of cards matching a filter from a graveyard to a hand"
  multi-select with per-card replacement effects.
- **[new]** Multiplayer choice plumbing that keeps hidden hands hidden from other seats.

---

## 1144. Kwia Vigorbloom

- **scryfall_id:** `2d6ff182-a853-4898-895b-072c89324ca7`
- **Name:** Kwia Vigorbloom (FRA 140, mythic; Reality Fracture)
- **Cost / CMC:** `{3}{G}{W}{W}` / 6
- **Type line:** Legendary Creature — Elder Sphinx
- **Colors / identity:** green and white / `G,W`
- **P/T:** 6/6
- **Keywords (catalog):** Flying, Lifelink, Vigilance, Ward
- **Oracle text:**

  > Flying, vigilance, lifelink, ward {2}
  > Whenever you gain life, create a colorless artifact token named Lotus with "{T}, Sacrifice this token: Add three mana of any one color." This ability triggers only once each turn.

### What must be implemented

1. **Flying.** Enforced by the combat model: Kwia can be blocked only by creatures with
   flying or reach; it can block only creatures with flying or reach (unless an effect
   says otherwise). A text flag is not enough; the blocking legality check must use the
   keyword at the time blocks are declared.
2. **Vigilance.** Attacking with Kwia does not tap it (`doesAttackTapCard` already
   models this). It can still be tapped by costs and effects, and tapping it does not
   remove it from combat.
3. **Lifelink.** Damage dealt by Kwia causes its controller to gain that much life as
   part of the damage event. It applies to combat and noncombat damage. If the damage is
   prevented, there is no life gain. Lifelink's life gain is a life-gain event and can
   trigger Kwia's own "whenever you gain life" ability.
4. **Ward {2}.** Ward is a triggered ability:
   - It triggers whenever Kwia becomes the target of a **spell or ability an opponent
     controls**. It does not trigger for Kwia's controller's own spells or abilities.
   - It triggers **once per spell or ability**, even if that spell or ability targets
     Kwia more than once.
   - The controller of that spell or ability chooses whether to pay `{2}`. The payment
     is generic and may be paid with any mana. If they do not pay, the spell or ability
     is countered (unless it can't be countered, in which case it simply continues).
   - Ward triggers even if the spell or ability would be countered for another reason,
     and even if it has no effect on Kwia.
   - If the spell or ability also targets other permanents/players, not paying counters
     the whole spell or ability, affecting those other targets too.
   - Ward triggers for copies of spells/abilities as well; the copy's controller pays.
   - Ward is not hexproof and does not prevent targeting; it is a payment-or-counter
     trigger.
5. **Life-gain trigger.** "Whenever you gain life" triggers once per source/event that
   causes Kwia's controller to gain life:
   - A single effect that gains N life is one event; a single source that causes life
     gain is one event. Multiple sources causing life gain at the same time are multiple
     events (for example, several lifelink creatures dealing damage simultaneously).
   - Gaining 0 life is not a life-gain event. "Can't gain life" or a replacement that
     does not gain life produces no event. A replacement that gains more/double still
     produces one event of the modified amount.
   - The ability's controller is Kwia's controller when it triggers. If Kwia changes
     controller before the trigger resolves, the original controller creates the token.
6. **"This ability triggers only once each turn."** This is a self-restriction on the
   trigger:
   - At most one trigger of this ability per turn, no matter how many life-gain events
     occur. The first qualifying event in the turn triggers it; later qualifying events
     that turn do not.
   - "Each turn" resets at the beginning of every turn, including opponents' turns. The
     ability can trigger once during each turn of the game, so it can trigger on an
     opponent's turn and again on the controller's next turn.
   - If multiple life-gain events happen simultaneously, the ability triggers only once.
   - Once the ability has triggered, the once-per-turn allowance is spent even if the
     trigger is later countered or its effect does nothing. A new Kwia object (left and
     returned) is a new permanent with its own allowance for that turn.
7. **Lotus token.** On resolution, create a **colorless artifact** token named **Lotus**
   with the granted ability:
   - It is not a creature and has no creature types; its type line is Artifact. It is
     colorless and enters untapped under the trigger controller's control.
   - The ability `{T}, Sacrifice this token: Add three mana of any one color.` is a
     **mana ability** of the token. Tapping and sacrificing the token are costs; the
     ability does not use the stack and cannot be responded to. Choose one of the five
     colors when activating and add three mana of that one color (`{W}{W}{W}`,
     `{U}{U}{U}`, etc.). It cannot add colorless and cannot split the three mana across
     colors.
   - The token can be activated the turn it enters because it is not a creature; no
     summoning sickness applies. If it later becomes a creature, the `{T}` cost is
     subject to summoning sickness while it is a creature.
   - Sacrificing it is a cost, so it must be untapped and sacrificeable. It leaves the
     battlefield and ceases to exist as a token. If it leaves without being sacrificed
     (destroyed/exiled), it also ceases to exist; it is not a creature, so creature-
     dies triggers do not see it.
8. **Legend rule.** Kwia is legendary. If a player controls two legendary permanents
   named Kwia Vigorbloom, that player chooses one to keep and the other is put into its
   owner's graveyard as a state-based action.
9. **Keyword/trigger liveness.** If Kwia leaves the battlefield, triggers already on the
   stack still resolve (the Lotus is still created). If Kwia loses its abilities, its
   ward and life-gain trigger stop. A token copy of Kwia has the same keywords and
   trigger and can create Lotus tokens.

### Choices the seats must expose (H / B)

- **H:** for ward, the *caster* (an opponent) chooses whether to pay `{2}` or let the
  spell/ability be countered; Kwia's controller does not choose. For the Lotus, choose
  which color to add and when to sacrifice it for mana.
- **B:** must use the same ward trigger and payment prompt when the bot is the caster,
  the same flying/vigilance/lifelink enforcement, the same life-gain event feed, the
  same once-per-turn cap and the same Lotus mana ability. The bot must not give itself
  a bot-only "can't be targeted" shortcut, must not treat vigilance as tapping, and must
  not let a bot-only direct life-gain skip its own trigger.
- Neither seat may pay ward for the wrong player, add three mana of different colors,
  activate the Lotus while tapped, or trigger the ability more than once in a turn.

### Edge cases

- Kwia deals combat damage with lifelink: its controller gains life, and Kwia's own
  "whenever you gain life" ability triggers (once that turn).
- Two lifelink sources deal damage simultaneously: multiple life-gain events, but the
  once-per-turn cap produces only one Lotus trigger.
- The controller gains life from a noncombat source: one event, one trigger (if the
  allowance is unused).
- Gain 0 life: no event, no trigger.
- "You can't gain life": no life gain, no event, no trigger.
- "If you would gain life, gain twice that much": one event of the larger amount; the
  ability triggers once.
- "If you would gain life, instead draw that many cards": no life gain; no trigger.
- A second life-gain event later in the same turn: no second trigger (allowance spent).
- The trigger is countered (Stifle): the allowance is still spent; no Lotus.
- Kwia leaves and returns in the same turn: the new object has a fresh allowance and
  can trigger again that turn.
- Kwia changes controller before the trigger resolves: the original controller creates
  the Lotus.
- An opponent targets Kwia with a spell: ward triggers; they pay `{2}` → the spell
  continues; they decline → the spell is countered.
- An opponent targets Kwia with an ability: same ward flow; decline counters the
  ability.
- A spell targets Kwia and another permanent: paying `{2}` lets it continue; declining
  counters the whole spell, so the other target is also not affected.
- An opponent's spell is uncounterable: ward still triggers and can be paid; if not
  paid, the spell is not countered but continues.
- Two opponents each target Kwia separately: two ward triggers; each opponent pays
  separately.
- Kwia's controller targets Kwia: no ward.
- A copy of a spell targets Kwia: ward triggers for the copy; the copy's controller
  pays.
- The Lotus token is tapped: its mana ability cannot be activated.
- The Lotus is sacrificed for `{W}{W}{W}` (or another single color): legal; it ceases
  to exist.
- The Lotus is destroyed or exiled: it ceases to exist; no mana.
- The Lotus is somehow a creature when it would use `{T}`: summoning sickness applies.
- Two Kwias under one player: legend rule; the surviving one keeps its own allowance.
- Kwia is destroyed: its future triggers stop; Lotus tokens already created remain.
- Kwia is a token copy: it has the keywords and the trigger and can make Lotus tokens;
  if it leaves, it ceases to exist.

### Shared primitives needed

- **[partial]** `cardHasKeyword` detects the four keywords from the keywords column;
  `doesAttackTapCard` models vigilance. Neither is an enforcement engine, and the ward
  cost `{2}` is not stored.
- **[new]** Keyword enforcement: flying/reach blocking, vigilance, lifelink as a
  life-gain event, and ward as a triggered payment-or-counter ability.
- **[new]** Life-gain event bus with source, amount, prevention/replacement and
  "whenever you gain life" triggers.
- **[new]** Per-turn trigger cap keyed to a permanent object and a turn counter, reset
  each turn and spent at trigger time.
- **[new]** Token factory for a colorless artifact named Lotus with a granted mana
  ability.
- **[new]** Mana ability with `{T}` and sacrifice costs that adds three mana of one
  chosen color; the existing chosen-mana modules are card-scoped and do not sacrifice.
- **[new]** Legend rule state-based action.
- **[new]** Multiplayer ward payment prompt for the caster, shared by H and B.

---

## 1145. Plunge into Darkness

- **scryfall_id:** `d21c74b4-dd9e-43d6-ad0a-06e026a8d672`
- **Name:** Plunge into Darkness (5DN 57, rare; Fifth Dawn)
- **Cost / CMC:** `{1}{B}` / 2
- **Type line:** Instant
- **Colors / identity:** black / `B`
- **P/T:** none
- **Keywords (catalog):** Entwine
- **Oracle text:**

  > Choose one —
  > • Sacrifice any number of creatures. You gain 3 life for each creature sacrificed this way.
  > • Pay any amount of life, then look at that many cards from the top of your library. Put one of those cards into your hand and exile the rest.
  > Entwine {B} (Choose both if you pay the entwine cost.)

### What must be implemented

1. **Instant and modal.** Cast any time the caster has priority, on any turn, including
   combat. It uses the stack and can be countered. It has two modes and no targets in
   either mode.
2. **Entwine.** `Entwine {B}` is an optional additional cost chosen while casting:
   - If the entwine cost is **not** paid, choose exactly one mode.
   - If the entwine cost **is** paid, choose **both** modes; the caster cannot choose
     only one. Entwine is not a separate mode and not an alternative cost; it is an
     additional cost that expands the mode choice.
   - The entwine cost is paid even if the spell is countered or fails to resolve.
   - Each mode may be chosen at most once, and each chosen mode resolves in printed
     order: mode 1 first, then mode 2.
   - Both modes are always legal to choose because neither requires a target; the
     caster does not need a creature or a library to choose a mode.
3. **Mode 1, resolution: sacrifice any number of creatures.** Choose any number (zero
   or more) of creatures **you control** on resolution, and sacrifice them
   simultaneously. You cannot sacrifice creatures you do not control. Sacrificing is
   not destruction:
   - Indestructible does not prevent it; regeneration does not replace it.
   - "Can't be sacrificed" prevents that creature from being sacrificed; a replacement
     effect that changes the sacrifice to another zone means the sacrifice did not
     happen.
   - Tokens sacrificed cease to exist after leaving the battlefield.
   - A commander sacrificed may be moved to the command zone by its owner instead of
     the graveyard; the sacrifice still happened and it still counts for life under the
     card's "sacrificed this way" count.
   - Creature-dies triggers fire for creatures actually put into a graveyard (after the
     spell finishes resolving).
   - Then gain 3 life for each creature sacrificed this way. Count only creatures
     actually sacrificed; if zero were sacrificed, gain 0 (which is not a life-gain
     event). The life gain is a single instruction for the total (`3 × N`), not N
     separate gain events.
4. **Mode 2, resolution: pay any amount of life, then look.** Choose an amount of life
   from 0 up to your current life total and pay it. Paying life is not damage; it is its
   own life-payment operation and must not be routed through the damage pipeline. You
   cannot pay more life than you have; paying down to 0 is legal, and you lose as a
   state-based action only after the spell finishes resolving. "Your life total can't
   change" prevents the payment.
   - Then look at that many cards from the top of your library. If you paid N:
     - N = 0: look at no cards; there is no card to put into hand; nothing happens.
     - N > 0 and the library has at least N cards: look at the top N, put exactly one
       into your hand, and exile the rest.
     - N > library size: look at all remaining cards, put exactly one into your hand,
       and exile the rest.
     - Empty library: nothing to look at; nothing happens (you still paid the life).
   - "Look at" is not "draw": draw replacements do not apply. The cards are exiled face
     up by default. The choice of which card to keep is made on resolution.
   - The put-into-hand is mandatory if at least one card was looked at. If an effect
     replaces the exile, apply it per card.
5. **Ordering with both modes.** Mode 1 resolves first, including its life gain. Mode 2's
   life payment is chosen afterwards, so the life gained in mode 1 is available to pay
   in mode 2. Dies-triggers caused by mode 1's sacrifices wait until the whole spell
   finishes resolving, so any life they would gain is not available to mode 2.
6. **No targets.** Neither mode targets. Hexproof, shroud, protection and ward are
   irrelevant. The spell can be cast with no creatures and an empty library.

### Choices the seats must expose (H / B)

- **H:** whether to pay entwine; which mode(s) to choose; which creatures to sacrifice
  and how many; how much life to pay; which card to keep.
- **B:** must use the same entwine/mode chooser, the same sacrifice resolver, the same
  life-payment bounds, the same `N`-vs-library handling and the same look/keep/exile
  flow. The bot must not sacrifice creatures it does not control, must not choose both
  modes without paying entwine, must not pay more life than its life total, and must not
  treat "look at N" as drawing N.
- Neither seat may resolve mode 2 before mode 1 when both are chosen, or count
  dies-trigger life gain as available for mode 2.

### Edge cases

- Entwine not paid: exactly one mode; choosing both is illegal.
- Entwine paid: both modes, in printed order; choosing only one is illegal.
- Entwine is paid but the spell is countered: the entwine cost is still spent; no modes.
- Mode 1 with zero creatures: sacrifice nothing, gain 0; no life-gain event.
- Mode 1 sacrifices a token creature: it dies (dies-triggers fire) and then ceases to
  exist.
- Mode 1 sacrifices a commander: the owner may move it to the command zone; the
  sacrifice still happened and it counts for life; it does not die if moved.
- Mode 1 tries to sacrifice a creature with "can't be sacrificed": it is not
  sacrificed; no life for it.
- A replacement effect exiles a creature instead of it being sacrificed: it was not
  sacrificed; no life for it.
- Mode 1 sacrifices multiple creatures: one life-gain instruction of `3 × N`; count
  only actual sacrifices.
- A dies-trigger from a sacrificed creature would gain life: it waits until the spell
  resolves and is not available for mode 2.
- Mode 2 pays 0 life: look at 0; nothing; the spell still resolves.
- Mode 2 pays 1 life: look at 1; put it into hand; exile nothing.
- Mode 2 pays 2 life with a one-card library: look at the one card; put it into hand;
  exile nothing.
- Mode 2 pays 5 life with an empty library: nothing; the 5 life is still paid.
- Mode 2 pays down to 0 life: complete the look/hand/exile, then lose as a state-based
  action.
- Mode 2 tries to pay more than the current life total: illegal; the amount is capped
  at the life total.
- "Your life total can't change": the payment is prevented; the engine must follow the
  CR's pay-life rules rather than silently ignoring the amount.
- Both modes: mode 1 gains life, then mode 2 may use that life to pay; the amount is
  chosen after mode 1.
- The library has fewer cards than N: look at all; still put one into hand and exile the
  rest.
- The library is empty: mode 2 does nothing after the payment.
- A draw replacement does not apply to the "look" or the hand move.
- The spell is copied: the copy has the same modes and the same entwine status; it
  resolves with its own choices/targets (the modes have no targets).
- The spell is countered: no sacrifice, no payment, no look; attached costs (entwine)
  are still paid.

### Shared primitives needed

- **[new]** Modal-spell engine with "choose one", an entwine additional cost that turns
  it into "choose both", per-mode printed-order resolution, and cost payment independent
  of resolution.
- **[new]** Sacrifice resolver (not destroy) with prevention/replacement, tokens, dies
  triggers and commander replacement.
- **[new]** Life-payment operation with bounds (0..life total), paying to 0, "life total
  can't change" handling, and its own event distinct from damage.
- **[new]** Library look-at-N / put-one-in-hand / exile-the-rest primitive, including
  N = 0, N > library size and empty library.
- **[new]** Die-trigger deferral so sacrifices during a spell's resolution do not feed
  later modes.
- **[partial]** `parseManaCostDetailed` handles `{1}{B}`; `parseCardEffects` sees only a
  flat `gain_life` 3 and does not represent the modes, entwine, sacrifice or look.

---

## 1146. Glorifier of Suffering

- **scryfall_id:** `7580ad36-7362-4dee-9511-d119173b70e8`
- **Name:** Glorifier of Suffering (LCI 15, common; The Lost Caverns of Ixalan)
- **Cost / CMC:** `{2}{W}` / 3
- **Type line:** Creature — Vampire Soldier
- **Colors / identity:** white / `W`
- **P/T:** 3/2
- **Keywords (catalog):** none
- **Oracle text:**

  > When this creature enters, you may sacrifice another creature or artifact. When you do, put a +1/+1 counter on each of up to two target creatures.

### What must be implemented

1. **Enter-the-battlefield trigger.** Triggers from any entry path, goes on the stack
   after entry, and can be countered. It is not a cast trigger.
2. **First trigger, resolution: optional sacrifice.** On resolution, the controller may
   sacrifice **one** permanent they control that is **another creature or artifact**:
   - "Another" excludes Glorifier of Suffering itself. It may be a creature, an
     artifact, or an artifact creature (one permanent, one sacrifice).
   - The choice is made on resolution. It is not a target and not a cost; hexproof,
     shroud, protection and ward are irrelevant.
   - The controller may decline. Sacrificing is not destruction: indestructible does not
     prevent it; regeneration does not replace it; "can't be sacrificed" prevents that
     permanent; a replacement that changes the sacrifice to another zone means the
     sacrifice did not happen.
   - Tokens sacrificed cease to exist. A commander may be moved to the command zone
     instead; the sacrifice still happened.
   - The sacrifice happens while the first trigger resolves; dies-triggers go on the
     stack afterwards.
3. **Reflexive "when you do" trigger.** The second ability is a **reflexive triggered
   ability** that triggers when the sacrifice actually happens:
   - It goes on the stack after the first trigger finishes resolving (and after any
     other triggers that were waiting). Its controller is the player who sacrificed.
   - Its targets are chosen **when the reflexive trigger is put on the stack**, not when
     the ETB trigger was put on the stack. The sacrificed permanent is already gone and
     cannot be targeted.
   - If the controller declines, or if the sacrifice is prevented/replaced so that no
     sacrifice occurs, the reflexive trigger does not fire.
   - If the reflexive trigger is countered, the sacrifice already happened and is not
     undone.
4. **Reflexive trigger, resolution: up to two targets, one counter each.** Choose 0, 1
   or 2 target creatures when the reflexive trigger is put on the stack:
   - Targets must be distinct. They may be any creatures, any controller, including
     Glorifier of Suffering itself and the controller's own creatures; not the already-
     sacrificed permanent.
   - On resolution, put one +1/+1 counter on each still-legal target. If one target is
     illegal, the other still gets a counter. If all chosen targets are illegal, the
     trigger does not resolve. If zero targets were chosen, it resolves doing nothing.
   - The counters are real +1/+1 counters, not a pump. Counter-placement replacements
     and triggers apply per target.
   - Target legality uses the ability's source color for protection (Glorifier is white,
     so protection from white makes a creature an illegal target); hexproof matters only
     for targets controlled by an opponent of the ability's controller; shroud matters
     for any target; ward triggers on targeting.
5. **Source and control semantics.** The ETB trigger's controller is the player who
   controlled Glorifier when it entered. That player chooses whether/what to sacrifice
   and controls the reflexive trigger. If Glorifier changes controller before the first
   trigger resolves, the original controller still makes the choice and sacrifices their
   own permanent. If Glorifier leaves the battlefield before the first trigger resolves,
   the trigger still resolves; "another" now simply means a creature/artifact other than
   the (gone) source, so the controller may still sacrifice one of their permanents, and
   the reflexive trigger may still put counters on up to two creatures (Glorifier itself
   is gone and cannot be targeted).
6. **No other abilities.** Glorifier has no static or activated abilities.

### Choices the seats must expose (H / B)

- **H:** whether to sacrifice; which single other creature or artifact to sacrifice; then
  which 0–2 creatures receive counters.
- **B:** must use the same first-trigger sacrifice choice, the same reflexive-trigger
  timing, and the same target legality/partial-fizzle. The bot must not sacrifice
  Glorifier itself, must not sacrifice a permanent it does not control, must not choose
  the reflexive targets before the sacrifice happens, and must not skip the reflexive
  trigger after a successful sacrifice.
- Neither seat may treat the sacrifice as a cost paid at cast/entry, or apply counters
  when no sacrifice occurred.

### Edge cases

- Glorifier is countered: it never enters; no trigger.
- Glorifier enters with no other creature/artifact: must decline; no reflexive trigger.
- Decline: no sacrifice, no reflexive trigger.
- Sacrifice a Treasure token: reflexive trigger; the token ceases to exist; counters are
  placed.
- Sacrifice an artifact creature: one permanent, one sacrifice; reflexive trigger.
- Sacrifice a creature with a dies trigger: the dies trigger and the reflexive trigger
  both go on the stack; the same controller orders their own simultaneous triggers.
- Sacrifice is prevented ("can't be sacrificed"): no sacrifice, no reflexive trigger.
- A replacement effect exiles the permanent instead of sacrificing it: no sacrifice, no
  reflexive trigger.
- Glorifier leaves before the first trigger resolves: the sacrifice can still happen;
  the reflexive trigger can still target up to two creatures other than the gone
  Glorifier.
- Glorifier is destroyed in response to its own ETB trigger: same as above.
- Reflexive trigger targets Glorifier itself: legal while it is on the battlefield.
- One target becomes illegal in response: the other target still gets a counter.
- All chosen targets become illegal: the reflexive trigger does not resolve.
- Zero targets chosen: the reflexive trigger resolves doing nothing.
- Target has protection from white: illegal (the source is white).
- Target is an opponent's creature with hexproof: illegal; the controller's own
  creature with hexproof is legal.
- Target has ward: ward triggers; the controller must pay or the reflexive trigger is
  countered (no counters for any target).
- The reflexive trigger is countered (Stifle): the sacrifice already happened; no
  counters.
- Two targets are the same creature: illegal (targets must be distinct).
- A counter-placement replacement/doubler applies: put the modified number on each
  target.
- Glorifier changes controller before the first trigger resolves: the original
  controller sacrifices their own permanent and controls the reflexive trigger; the
  counters go on the chosen creatures.

### Shared primitives needed

- **[new]** ETB trigger plus an optional sacrifice choice of a filtered permanent (not a
  target, not a cost).
- **[new]** Reflexive "when you do" trigger created by the performance of a resolution
  action, with targets chosen when it is put on the stack.
- **[new]** Sacrifice resolver with prevention/replacement, tokens, dies triggers and
  commander replacement.
- **[new]** Up-to-two-target triggered ability with per-target legality and partial
  fizzle.
- **[new]** +1/+1 counter placement with replacement/trigger pipeline.
- **[partial]** `parseCardEffects` sees "put a +1/+1 counter" only as text, not a
  trigger; the table's `adjustCounter` is a manual sandbox helper; there is no general
  sacrifice.

---

## 1147. Prosperity Tycoon

- **scryfall_id:** `f87824f3-aa9f-4d3d-99f7-0fbca43d8a51`
- **Name:** Prosperity Tycoon (OTJ 25, uncommon; Outlaws of Thunder Junction)
- **Cost / CMC:** `{3}{W}` / 4
- **Type line:** Creature — Human Noble
- **Colors / identity:** white / `W`
- **P/T:** 4/2
- **Keywords (catalog):** none
- **Oracle text:**

  > When this creature enters, create a 1/1 red Mercenary creature token with "{T}: Target creature you control gets +1/+0 until end of turn. Activate only as a sorcery."
  > {2}, Sacrifice a token: This creature gains indestructible until end of turn. Tap it. (Damage and effects that say "destroy" don't destroy it.)

### What must be implemented

1. **Enter-the-battlefield trigger.** Triggers from any entry path, goes on the stack,
   and can be countered. On resolution, create the token.
2. **Exact token characteristics.** The token is:
   - a **creature** token;
   - **1/1**;
   - **red** (one color, not colorless);
   - creature type **Mercenary** only, no other types or subtypes;
   - with no keyword abilities;
   - with the granted activated ability below as an intrinsic ability.
   It enters untapped under the trigger controller's control, is summoning-sick, and
   has no mana cost / mana value 0. Token creation can be replaced or prevented, and its
   entry can trigger entry effects.
3. **The Mercenary's granted activated ability.**
   `{T}: Target creature you control gets +1/+0 until end of turn. Activate only as a
   sorcery.`
   - It is an activated ability of the token, not a spell. The token's controller
     activates it; "you" means that controller at activation. The target may be any
     creature that controller controls, including the Mercenary itself and Prosperity
     Tycoon.
   - The cost is `{T}`: tap the token. It is not a mana ability; it uses the stack and
     can be responded to or countered (for example, Stifle), with the tap still paid.
   - **Timing:** "Activate only as a sorcery" means only during the controller's main
     phase, on the controller's turn, with an empty stack, while the controller has
     priority.
   - **Summoning sickness:** while the token is a creature (it is), the `{T}` cost
     cannot be paid until its controller has controlled it continuously since their most
     recent turn began, unless it has haste. The token cannot use the ability on the
     turn it is created.
   - **Effect:** +1/+0 until end of turn is a layer 7c continuous effect, not a counter.
     Multiple activations stack. It ends during the cleanup step of the current turn.
     If the target leaves and returns, the new object does not have the bonus.
   - Target legality: protection/hexproof/shroud/ward apply as usual, keyed to the
     ability's source color (the Mercenary is red) and the ability's controller. "You
     control" excludes opponents' creatures. If the target becomes illegal on
     resolution, the ability does nothing.
   - If the token leaves the battlefield before the ability resolves, the ability still
     resolves if its target is legal (the bonus applies to the target); if the target is
     gone, it does nothing.
4. **The Tycoon's activated ability.**
   `{2}, Sacrifice a token: This creature gains indestructible until end of turn. Tap
   it.`
   - Activated ability, not a mana ability; uses the stack; any time the controller has
     priority, any turn (no sorcery restriction). Costs are paid on activation: `{2}`
     generic mana and the sacrifice of **a token** the controller controls. The token
     may be any token permanent (the Mercenary, a Treasure, any other token); it may be
     a creature or artifact token; it may not be a nontoken permanent even if it is a
     copy. If no sacrificeable token exists, the ability cannot be activated.
   - Sacrificing is a cost, so it happens at activation and cannot be responded to
     independently. The sacrificed token leaves the battlefield; if it is a creature it
     dies (dies-triggers fire); a token then ceases to exist.
   - On resolution: "This creature" = Prosperity Tycoon gains **indestructible until end
     of turn** (a layer 6 ability grant with a duration to cleanup), then **tap it** (a
     tap effect, not a cost; tapping an already tapped permanent is a no-op; tapping an
     attacking creature does not remove it from combat).
   - If the source leaves before resolution, the effect cannot find "this creature"; no
     indestructible and no tap.
   - If the ability is countered, the costs are still paid (mana spent, token
     sacrificed) and no effect happens.
   - Indestructible prevents destruction and lethal damage; it does not prevent
     sacrifice, exile, −X/−X, toughness 0, or being put into a graveyard by other state-
     based actions. It ends at cleanup.
   - Multiple activations: each costs `{2}` and a token; the indestructible grant is
     redundant, and each tap is a no-op if already tapped.
5. **No other abilities.** Prosperity Tycoon has no static abilities and is not
   legendary.

### Choices the seats must expose (H / B)

- **H:** which creature the Mercenary pumps and when; whether to activate the Tycoon's
  ability and which token to sacrifice.
- **B:** must use the same token characteristics, the same `{T}` + sorcery timing +
  summoning-sickness gate for the Mercenary, and the same `{2}` + sacrifice-a-token cost
  and indestructible/tap resolution for the Tycoon. The bot must not use the Mercenary's
  ability on the turn it is created, must not pump an opponent's creature, must not
  sacrifice a nontoken permanent, and must not treat indestructible as sacrifice
  protection.
- Neither seat may skip the ETB token, apply the pump as a counter, or resolve the
  Tycoon's tap before the ability resolves.

### Edge cases

- The ETB trigger is countered: no token.
- Token creation is replaced or doubled: apply the replacement.
- The token is red: effects keyed to red see it; effects keyed to white do not.
- The token is a Mercenary and has no other creature types.
- The token enters this turn: it cannot use `{T}` until its controller's next turn
  (unless it gains haste).
- The Mercenary's ability during an opponent's turn, or with a nonempty stack, or
  outside a main phase: illegal.
- The Mercenary's ability targets a creature with shroud: illegal. Hexproof on the
  controller's own creature: legal. Opponent's creature: illegal ("you control").
- The Mercenary's ability target becomes illegal: no pump.
- The Mercenary's ability targets itself: legal; +1/+0 until end of turn.
- Multiple pumps: +N/+0 until end of turn; ends at cleanup.
- The Mercenary is destroyed before the ability resolves: the ability still resolves
  for a legal target.
- The Tycoon's ability sacrifices the Mercenary token: legal; the Tycoon gains
  indestructible and is tapped; the Mercenary is gone.
- The Tycoon's ability sacrifices a Treasure token: legal.
- No tokens available: the Tycoon's ability cannot be activated.
- Sacrificing a nontoken permanent: illegal (the cost requires a token).
- A token with "can't be sacrificed": cannot be used.
- Activating the Tycoon's ability in response to a destroy spell: indestructible saves
  it from that destroy.
- Activating after lethal damage is already marked: too late; state-based actions kill
  the creature before the controller gets priority.
- Indestructible does not stop exile, sacrifice effects, −X/−X or 0 toughness.
- The Tycoon is attacked and blocked; the tap from its own ability does not remove it
  from combat.
- The Tycoon leaves before its ability resolves: no indestructible, no tap.
- The Tycoon's ability is countered: the token is still sacrificed and the mana is still
  spent.
- A copy of the Tycoon's ability resolves: it refers to the original source; no
  additional cost.
- The sacrificed token is a creature: its dies-triggers fire.

### Shared primitives needed

- **[partial]** `parseCardEffects` tags `create_token` with a name and count, but the
  token factory cannot express a red Mercenary with a granted activated ability.
- **[new]** Token factory with exact characteristics and intrinsic granted abilities.
- **[new]** Activated abilities with `{T}` cost, target selection, sorcery-only timing,
  summoning-sickness gating and layer 7c pumps until end of turn.
- **[new]** Activated ability with `{2}` plus "sacrifice a token" cost, layer 6
  indestructible until end of turn, and a tap effect.
- **[new]** Token predicate for the sacrifice cost and a general sacrifice resolver.
- **[existing]** `hasSummoningSickness`, `canActivateTapAbility`, `doesAttackTapCard`
  and `parseManaCostDetailed` (`{3}{W}`, `{2}`) are hints only.

---

## 1148. Memory Bank

- **scryfall_id:** `3a876fad-032a-419c-b8e9-5ddc5e1afbb2`
- **Name:** Memory Bank (CMB2 27, rare; Mystery Booster Playtest Cards 2021)
- **Cost / CMC:** `{1}{U}` / 2
- **Type line:** Sorcery
- **Colors / identity:** blue / `U`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Draw a card.
  > Bank (If you cast Memory Bank from your hand, exile it until the end of the match. You may cast it from exile during another game this match. It still counts toward your deck minimum.)

### What must be implemented

1. **Sorcery timing.** Cast during the controller's main phase, on their turn, with an
   empty stack, while they have priority, unless another effect grants flash. It uses
   the stack and can be countered.
2. **Draw a card.** Resolve a normal draw: draw replacements apply; if the library is
   empty, the draw fails and the player loses as a state-based action after the spell
   finishes resolving.
3. **Bank is a special match-level mechanic.** `Bank` is not a Comprehensive Rules
   keyword; it is defined only by the card's reminder text and the playtest notes. The
   engine must implement the text literally and must not guess a CR behavior:
   - The replacement applies only if the card was **cast from its owner's hand**. A
     cast from exile in a later game was not cast from hand, so Bank does not apply to
     that cast.
   - When a from-hand Memory Bank leaves the stack (whether it resolved or was
     countered), instead of going to the graveyard it is exiled **until the end of the
     match**. It is not returned at the end of the current game.
   - The exiled card is associated with the player who cast it from hand. That player
     may cast it from that match-exile during **another game of the same match**. It is
     not castable from that exile during the same game.
   - Casting it from match-exile is a normal cast for `{1}{U}` at sorcery timing (or
     with flash if granted); it can be countered. After that cast resolves, Bank does not
     apply (not from hand), so the card goes to the graveyard normally.
   - If an effect returns the banked card from exile to a hand, it can later be cast
     from hand again and bank again.
   - "It still counts toward your deck minimum" is a deck-construction rule: validate
     the deck as if the banked card were still in it. It is not a runtime zone effect.
4. **Match scope is required.** The current engine is a single game with no match
   object, no persistent exile across games and no "another game" concept. A single-game
   implementation can perform the draw and exile the card, but it cannot honor "another
   game this match". This is a hard architectural gap, not a UI detail. Until a match
   layer exists, the card is not fully supported, and that must be reported rather than
   presented as a no-op.
5. **Countered spell.** If a from-hand Memory Bank is countered, the draw never happens
   but the card is still banked (exiled until end of match), because Bank replaces where
   the card goes when it leaves the stack. If the card is cast from exile later and is
   countered, it goes to the graveyard.
6. **No targets and no in-game choices.** The only choices are whether to cast it
   (banking it for a later game) and, in a later game, whether to cast it from the
   match-exile and when (sorcery timing).

### Choices the seats must expose (H / B)

- **H:** whether to cast Memory Bank, accepting that it banks instead of going to the
  graveyard; in a later game, whether to cast it from match-exile and when.
- **B:** the same decision, using the same match-exile store. The bot must not treat a
  banked card as gone, must not put it in the graveyard on the first cast, must not
  recast it in the same game, and must not ignore it in deck-minimum accounting.
- Neither seat may cast a banked card during the same game, return it at end of game, or
  treat the bank as a graveyard move.

### Edge cases

- Cast from hand and resolves: draw, then bank (exile until end of match); not graveyard.
- Cast from hand and is countered: no draw; the card is banked (exiled), not graveyard.
- Cast from hand and the player loses from the empty-library draw: the card still left
  the stack and is banked; record it for the match.
- Cast from match-exile in a later game and resolves: draw, then goes to the graveyard
  (not re-banked).
- Cast from match-exile and is countered: graveyard (not re-banked).
- Returned from exile to hand by another effect, then cast from hand: banks again.
- Same game: cannot cast the banked card from exile.
- Match ends: banked cards return to the deck for deck construction; not a runtime
  action.
- Two players each bank a Memory Bank: each has their own banked card and may cast their
  own in later games.
- The banked card is in a public exile; the other seat can see that it is banked.
- The card is exiled by a different effect while banked: it leaves the bank; the grant to
  cast it is lost.
- Deck minimum: the banked card still counts toward the minimum in every game of the
  match.
- Playtest exclusion: if the card pool excludes playtest cards, the exclusion must be
  explicit; a silent no-op is a rules bug.

### Shared primitives needed

- **[partial]** `parseCardEffects` tags the draw; there is no Bank and no match object.
- **[new]** Match/session layer spanning games, with a persistent match-exile zone keyed
  to the player who banked the card.
- **[new]** Cast-from-exile during "another game", with normal cost/timing, plus a
  same-game recast prohibition.
- **[new]** Replacement effect on leaving the stack for a card cast from hand (to match
  exile instead of graveyard).
- **[new]** Deck-minimum validation that counts banked cards.
- **[new]** Explicit playtest/format exclusion path if the card is out of scope.

---

## 1149. Temperamental Oozewagg

- **scryfall_id:** `6625df2e-7046-411a-ae86-c46ac0953a0b`
- **Name:** Temperamental Oozewagg (MH3 172, common; Modern Horizons 3)
- **Cost / CMC:** `{3}{G}` / 4
- **Type line:** Creature — Ooze Brushwagg
- **Colors / identity:** green / `G`
- **P/T:** 4/4
- **Keywords (catalog):** Adapt
- **Oracle text:**

  > {2}{G}: Adapt 2. (If this creature has no +1/+1 counters on it, put two +1/+1 counters on it.)
  > Modified creatures you control have trample. (Equipment, Auras you control, and counters are modifications.)

### What must be implemented

1. **Activated ability `{2}{G}: Adapt 2`.**
   - It is an activated ability, not a mana ability. It uses the stack and can be
     responded to or countered (for example, by Stifle), with the `{2}{G}` still spent.
   - It has no timing restriction of its own: it can be activated any time the
     controller has priority, on any turn, including during combat.
   - On resolution, perform the **adapt 2** keyword action: if the permanent this
     ability is on has **no +1/+1 counters on it**, put two +1/+1 counters on it.
     Otherwise adapt does nothing.
   - The check is at resolution, after costs and responses, and it counts **+1/+1
     counters only**. −1/−1, loyalty, charge and other counters do not satisfy it.
   - Counter-placement replacements and triggers apply ("if you would put a +1/+1
     counter on it, put two instead" → four; "can't put counters" → none).
   - If the permanent has left the battlefield or left and returned, the ability cannot
     put counters on the new object; if it changed controller, the same permanent
     still receives the counters.
   - The Comprehensive Rules keyword action uses "permanent", not "creature". If
     Oozewagg is not currently a creature but still has the ability, adapt can still put
     +1/+1 counters on it; those counters are inert until it is a creature again. If it
     has lost all abilities, it cannot activate adapt.
2. **Static ability: modified creatures you control have trample.**
   - "Modified" is a rules predicate. A permanent is modified if it has one or more
     counters of any kind on it, or if it is equipped, or if it is enchanted by an Aura
     controlled by that permanent's controller. The reminder text's "Auras you control"
     means the Aura must be controlled by the same player who controls the permanent;
     being equipped does not depend on who controls the Equipment.
   - The ability grants **trample** to each **creature you control** that is modified.
     It is a layer 6 continuous ability grant, recomputed continuously:
     - gaining a counter, an Equipment or a controlled Aura grants trample immediately;
     - losing the last counter, the Equipment or the Aura removes it immediately;
     - a control change moves which player's creatures receive the grant;
     - if Oozewagg leaves the battlefield or loses the ability, the grant ends.
   - Oozewagg itself is included if it is modified. After adapt puts +1/+1 counters on
     it, it becomes modified and grants itself trample.
   - It applies only to creatures. A modified noncreature permanent (or a Vehicle that
     is not currently a creature) does not have trample, but gains it if it becomes a
     creature while still modified.
   - Trample is enforced in combat: when a trampling attacker is blocked, assign lethal
     damage to each blocker (in damage order) and the excess to the player, planeswalker
     or battle being attacked. A text flag is not enough.
3. **No other abilities.** Oozewagg has no triggered abilities or enters-the-battlefield
   ability.

### Choices the seats must expose (H / B)

- **H:** whether and when to activate adapt; how to spend `{2}{G}`; how to use the
  trample grant in combat.
- **B:** must use the same adapt check (no +1/+1 counters at resolution), the same
  counter-placement pipeline, the same modified predicate and the same trample
  enforcement. The bot must not treat adapt as an unconditional pump, must not grant
  trample to unmodified creatures or to noncreatures, and must not apply a bot-only
  permanent trample flag.
- Neither seat may activate adapt without paying `{2}{G}`, add counters when a +1/+1
  counter is already present, or ignore that losing counters/attachments removes
  trample.

### Edge cases

- Adapt with no +1/+1 counters: two +1/+1 counters; Oozewagg becomes modified and gains
  trample if it is a creature.
- Adapt with one or more +1/+1 counters: does nothing; the mana is still spent and the
  ability resolves.
- Adapt with only −1/−1 counters: it has no +1/+1 counters, so adapt puts two +1/+1
  counters; state-based actions then remove +1/+1/−1/−1 pairs. With one −1/−1 counter,
  one +1/+1 remains; with two −1/−1 counters, both pairs are removed and no counters
  remain (and if that was the last modification, trample is lost).
- Adapt at instant speed in combat: counters and trample apply immediately; it can be
  done before damage.
- Adapt after the permanent left the battlefield: no counters.
- Adapt on a noncreature permanent that still has the ability: counters can be placed
  (they are inert until it is a creature).
- Adapt after the permanent lost all abilities: the ability does not exist.
- Modified via a +1/+1 counter, a −1/−1 counter, any other counter, an Equipment, or an
  Aura controlled by the permanent's controller: trample.
- An Aura controlled by another player enchanting the creature: it does not make the
  creature modified for this ability (per the reminder's "Auras you control").
- A modified creature that is not a creature (Vehicle not animated): no trample until it
  becomes a creature.
- Oozewagg loses its counters and attachments: it loses trample if it was relying on
  itself.
- Oozewagg changes controller: only the new controller's modified creatures get the
  grant; the old controller's do not.
- Oozewagg leaves the battlefield: the grant ends immediately.
- Oozewagg loses all abilities (for example, via a type/ability-changing effect): the
  grant and adapt end.
- Two Oozewaggs: each grants trample; redundant, but both sources must be tracked so
  removing one does not remove the other's grant.
- A modified creature already has trample: redundant.
- Trample combat with first strike, deathtouch, multiple blockers: damage assignment and
  order require the real combat model.
- An unblocked trampling creature: all damage to the player/planeswalker/battle.
- A blocked trampling creature with a blocker that dies: assign lethal, excess tramples
  over.
- A blocker with protection or indestructible: lethal damage assignment still uses the
  blocker's toughness; excess tramples over only after lethal is assigned.

### Shared primitives needed

- **[partial]** `getEffectiveCreaturePower(card, counters)` uses one numeric counter;
  `cardHasKeyword` finds Adapt; `parseManaCostDetailed` handles `{3}{G}` and `{2}{G}`.
- **[new]** Typed counter store (+1/+1 and −1/−1 at minimum) and a counter-placement
  replacement/trigger pipeline.
- **[new]** Adapt keyword action implemented as a resolution check ("no +1/+1
  counters"), not an unconditional counter add.
- **[new]** Modified predicate (any counters, equipped, or enchanted by an Aura
  controlled by the same player).
- **[new]** Conditional layer 6 continuous grant ("modified creatures you control have
  trample"), recomputed on counter/attachment/control changes, with source tracking for
  multiple sources.
- **[new]** Equipment/Aura attachment state and the modified query; the existing
  `equipment` module is keyword-grant-only and does not expose attachment to this rule.
- **[new]** Trample enforcement in the combat damage step.

---

## 1150. Electrolyze

- **scryfall_id:** `5112af09-1305-4e00-8273-403eac40786f`
- **Name:** Electrolyze (IMA 198, uncommon; Iconic Masters)
- **Cost / CMC:** `{1}{U}{R}` / 3
- **Type line:** Instant
- **Colors / identity:** blue and red / `R,U`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Electrolyze deals 2 damage divided as you choose among one or two targets.
  > Draw a card.

### What must be implemented

1. **Instant timing.** Cast any time the caster has priority, on any turn, including
   combat. It uses the stack and can be countered.
2. **Divided damage targeting.** As part of casting:
   - Choose **one or two targets**. The targets must be distinct; the same player or
     permanent cannot be chosen twice.
   - The legal target set is the set of things this damage spell can target: any
     player, creature, planeswalker or battle (the modern "any target" set). A
     noncreature, nonplaneswalker, nonbattle permanent (artifact, enchantment, land),
     a spell, and a card in a non-battlefield zone are not legal targets for this
     damage.
   - Divide the 2 damage among the chosen targets. Each chosen target must receive at
     least 1 damage. With one target the assignment is 2; with two targets it is 1 and
     1. You cannot choose two targets and assign 0 to one, and you cannot split 2 as
     fractions.
   - The division is locked in as the spell is cast, not recomputed on resolution.
   - Protection from red or blue makes a target illegal (Electrolyze is both colors);
     hexproof (an opponent's permanent/player), shroud, "can't be targeted" and ward
     apply as usual. Ward triggers on targeting; if unpaid, Electrolyze is countered and
     its draw is lost.
3. **Resolution: damage.** On resolution, recheck each target:
   - A target that is still legal is dealt its assigned damage. Damage is dealt
     simultaneously to all remaining legal targets.
   - If one of two targets is illegal, the other still receives **its assigned**
     amount (1 when there were two targets), not the full 2, and the spell still
     resolves. The damage assigned to the illegal target is not reassigned.
   - If **all** targets are illegal, the spell does not resolve: no damage and no draw.
   - Damage routing:
     - player → lose that much life unless prevented; damage triggers fire;
     - creature → marked damage; lethal damage/deathtouch handling; damage triggers;
     - planeswalker → remove that many loyalty counters; 0 loyalty is put into the
       graveyard as a state-based action; damage to a planeswalker is not damage to its
       controller;
     - battle → remove that many defense counters; battle defeat rules apply.
   - Damage prevention, "damage can't be prevented", protection (which may prevent the
     damage even when targeting was legal), lifelink/infect granted to the spell, and
     damage triggers apply.
4. **Draw a card.** The draw is part of the same resolution and happens after the
   damage. It happens whenever the spell resolves (at least one target was legal), even
   if the damage was prevented or assigned to a target that survived. Draw replacements
   apply; an empty library causes a loss as a state-based action after the spell
   resolves. If the spell is countered or all targets are illegal, no draw.
5. **Copies.** If Electrolyze is copied, the copy has the same division and targets
   unless the copy effect lets the controller choose new targets; a copy is not cast.
6. **No other modes or costs.** There is no X, no additional cost, no alternative cost,
   and no other choice beyond targets and the division.

### Choices the seats must expose (H / B)

- **H:** choose one or two targets and the division (2 to one, or 1 and 1 to two).
- **B:** must use the same target set, the same distinctness and "each target at least
  1" rule, the same fixed division and the same partial-fizzle behavior. The bot must
  not always split 1+1, always hit the face for 2, assign 0 to one target, target the
  same creature twice, or recompute the division on resolution.
- Neither seat may draw without the spell resolving, reassign the illegal target's
  damage to the other target, or target a noncreature/nonplaneswalker/nonbattle
  permanent.

### Edge cases

- One target chosen and legal: it takes 2; draw.
- Two targets chosen: each takes 1; draw.
- One of two targets becomes illegal (leaves, gains protection, gains hexproof/shroud,
  stops being a legal type): the other still takes 1; draw.
- Both targets become illegal: the spell does not resolve; no damage; no draw.
- One target is a player at 1 life: they lose 1 and lose the game after the spell
  resolves; the draw still happened during resolution.
- One target is a 1-toughness creature and the other a player: the creature dies, the
  player loses 1, draw.
- Damage is prevented on one target: the other still takes its damage; draw.
- Target has ward and the caster does not pay: Electrolyze is countered; no damage, no
  draw.
- Target gains protection from red or blue in response: illegal on resolution; if the
  other target is legal it takes 1 and the spell still draws; if it was the only
  target, the spell fizzles.
- Target is a planeswalker: loyalty decreases; 0 loyalty is put into the graveyard as an
  SBA; draw.
- Target is a battle: defense counters decrease; battle defeat applies; draw.
- Target is a noncreature artifact, enchantment or land: not a legal target (this is a
  damage spell with the any-target set).
- Target is a spell or a card in a graveyard: not a legal target.
- The same creature is chosen twice: illegal (targets must be distinct).
- Two targets with 0 assigned to one: illegal (each must get at least 1).
- The spell is countered: no damage, no draw.
- The spell is copied with new targets: the copy's controller chooses its own targets
  and division; the original's choices do not carry over unless the copy effect fixes
  them.
- The library is empty on the draw: the player loses as an SBA after the spell
  resolves; the damage already happened.
- The spell has lifelink from another effect: its controller gains life equal to the
  damage dealt.
- The spell has infect from another effect: damage to a player is dealt as poison
  counters instead of life loss; damage to a creature is −1/−1 counters.
- A target is a creature with deathtouch? Deathtouch is on the source, not the target;
  the spell would need deathtouch granted to it for 1 damage to be lethal.
- A target is a token creature: marked damage; if lethal, it is destroyed and ceases to
  exist.
- A target is a commander creature: destroyed normally; command-zone replacement may
  apply if it would die.

### Shared primitives needed

- **[new]** Divided-damage targeting: one or two distinct targets, each assigned at
  least 1, division fixed at cast, stored per target.
- **[new]** Any-target damage routing to player, creature, planeswalker and battle, with
  marked damage/loyalty/defense and damage triggers.
- **[new]** Damage prevention/protection/lifelink/infect handling on a spell.
- **[new]** Partial-fizzle resolution where legal targets keep their assigned damage and
  the spell still draws if at least one target is legal.
- **[new]** Draw as a dependent effect of a damage spell, with the no-resolution/no-draw
  coupling.
- **[partial]** `parseManaCostDetailed` handles `{1}{U}{R}`; `getTargetingSpec` sees a
  flat 2 damage but has no division, no player/planeswalker/battle routing and no
  distinct-target rule.

---

## Cross-cutting notes for this slice

- **Two cards are effectively special-format and one is cross-game.** Memory Bank is a
  playtest card whose Bank mechanic spans games, and the engine has no match object;
  Elder Auntie and Kwia come from catalog set codes (`ECL`, `FRA`) that must not be
  read as ordinary tournament sets. A format flag may exclude them, but the exclusion
  must be explicit and a silent no-op is a rules bug.
- **The token factory is the single biggest blocker for this slice.** Elder Auntie,
  Kwia and Prosperity Tycoon need exact token characteristics (colors, types, P/T,
  abilities) that `buildTokenCard` cannot produce. A bot-only "add a 1/1" or a white
  generic token would be a parity bug.
- **Counters are still one number.** Temperamental Oozewagg needs typed counters and an
  adapt check that distinguishes +1/+1 from −1/−1; Glorifier needs counter-placement
  replacements; the existing single `counters` field cannot represent either. A
  bot-only "if counters === 0" adapt is wrong once −1/−1 counters exist.
- **Triggers are not shared.** The bot engine has no stack, priority or triggered
  abilities; the table has only ad-hoc entry triggers. Grave Sifter, Glorifier, Kwia,
  Elder Auntie, Prosperity Tycoon and Oozewagg all require the same trigger resolver for
  both seats. A bot-only direct life, token, counter or pump shortcut is not acceptable.
- **Keyword enforcement is missing.** Kwia's flying/vigilance/lifelink/ward and
  Oozewagg's trample grant are text matches today, not rules. Ward in particular is a
  triggered payment-or-counter ability with a caster choice, and it is easy to
  mis-implement as hexproof.
- **The combat model is attack-only.** Trample (Oozewagg) and flying (Kwia) cannot be
  enforced without declared blockers and damage assignment; the current table has one
  opponent target and no blocking identity, and the bot's blocking is a heuristic that
  does not retain blockers.
- **Modal/entwine and divided damage are absent.** Plunge into Darkness needs a real
  modal engine with an entwine additional cost and printed-order resolution; Electrolyze
  needs per-target damage amounts and partial fizzle. The flat `parseCardEffects` tags
  are actively misleading for both.
- **Modified depends on attachments.** Oozewagg's grant requires real Equipment/Aura
  attachment state, not the keyword-only `equipment` module. Until attachment exists,
  the modified predicate is only half-implementable.
- **None of these rows should be promoted.** The audit does not count as implementation.
  Every card above needs at least one `[new]` shared primitive, and several need
  architectural additions (match layer, typed counters, trigger stack, token factory,
  combat model) before behavioral tests can cover both seats.
