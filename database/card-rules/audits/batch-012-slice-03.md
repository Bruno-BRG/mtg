# Batch 12, slice 03 — rules audit (data rows 1121–1130)

Read-only audit. No application code, ledger row, parser, test or coverage row was
changed. The only artifact produced is this file. Each section records what 100% rules
support would require for the human tabletop seat (**H**) and the bot seat (**B**). An
audit is not an implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1121–1130 excluding
  the header (batch 12, slice 3; CSV lines 1122–1131). Exactly these ten rows, no
  neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, color
  identity, P/T, loyalty, rarity, set and keywords were read from that table by
  `scryfall_id`. Every `scryfall_id` and name below is reproduced verbatim from the
  CSV/catalog row.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver for every ability, choice, target and timing
  gate. A divergence is a rules bug even when it produces plausible play.
- **Status note:** all ten rows are `pending` in the ledger. This audit does not
  promote any row, does not claim support, and does not change `coverage.csv`. `pending`
  only means no complete verification is recorded; it does not imply the card is
  unsupported, and `audited` would not imply it is supported.
- **Rulings:** the `cards` table has no rulings. Where an official ruling changes the
  required implementation (multi-player villainous choice, Blinding Beam's untap mode,
  devoid, ingest, graveyard-target fizzle, Rabid Gnaw partial resolution, warp rebuy),
  it is cited inline as an official ruling, not as catalog data.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 1121 | 12 | Command Mine | `2a404d12-08e2-496d-8ff7-61be03a9ff8f` | UNK 20230933, common |
| 1122 | 12 | Blinding Beam | `d0b15737-1026-407f-b2a8-4f7932b2bb18` | MMA 7, common |
| 1123 | 12 | Fathom Feeder | `b080ed31-db68-4e3c-8bf6-48b53d3ba622` | BFZ 203, rare |
| 1124 | 12 | Starbreach Whale | `8a1a0476-7145-4493-97e5-4fc05c85e476` | EOE 77, common |
| 1125 | 12 | Coliseum Behemoth | `900206f1-7dd6-4db9-a430-73e560fd196b` | FIN 181, uncommon |
| 1126 | 12 | Skeleton Shard | `ee0d0da7-70de-4174-8f71-3e8861270dfb` | HOP 127, uncommon |
| 1127 | 12 | Subversion | `50f1bca9-5831-4e8b-8920-f28ebb3ffb27` | ULG 68, rare |
| 1128 | 12 | Cemetery Recruitment | `34a80873-86d7-44a9-894b-65e8f77dd2ea` | FDN 517, common |
| 1129 | 12 | The Dalek Emperor | `e96e1793-cf1c-452d-9443-b0aad4475d50` | WHO 120, rare |
| 1130 | 12 | Rabid Gnaw | `2f815bae-820a-49f6-8eed-46f658e7b6ff` | BLB 147, uncommon |

## Catalog gaps and special-format caveats (recorded, not worked around)

- The `cards` table stores one row per printing with a single `oracle_text`,
  `type_line`, `power`, `toughness`, `loyalty`, `colors`, `color_identity` and
  `keywords`. It has **no** columns for layout, per-face data, rulings, token
  definitions, triggered-ability structure, mode lists, alternative costs, cost
  reductions, commander identity, or the "must sacrifice / or token" choice in The
  Dalek Emperor. Nothing below may be inferred from a card name or from the mana cost
  where the Oracle text contradicts it.
- **Command Mine** is an Unknown Event card (`UNK`, collector 20230933, `layout:
  normal`), not a set printing, and it has **no** Scryfall rulings. Its second sentence
  depends on two other named cards: **Command Tower** (two printings in this catalog:
  TRC and CMM) and **Command Power Plant** (one printing, `UNK`). That cross-card
  dependency is data the engine must resolve by current permanent name and control;
  the catalog stores no "Command Mine condition" field.
- **Commander color identity is not in the `cards` table.** `chosen-mana` takes it from
  the caller as a seat/deck property. `Command Mine`'s `color_identity` is empty while
  its ability produces the *controller's commander's* colors; the engine must never
  derive the output from Command Mine's own `color_identity` or `mana_cost`.
- **Blinding Beam** is a modal spell with **entwine**; the catalog's `keywords` field
  records `Entwine`, but no mode list or entwine cost. Its second mode is a rare
  step-scoped continuous effect (see the official ruling below).
- **Fathom Feeder** shows the catalog's separation of color and identity: `colors` is
  empty (devoid) while `color_identity` is `B,U`. The `keywords` field is
  `Devoid,Ingest,Deathtouch`. An engine that derives color from the mana cost `{U}{B}`
  will get the card wrong in every zone.
- **Starbreach Whale** carries the 2025 Edge of Eternities mechanic **Warp**. The
  `keywords` field says `Warp` but not its cost, and the rules are reminder text. The
  card's mana value is 5 whether it is hard-cast or warped, and the later cast from
  exile is at the printed `{4}{U}`, not the warp cost.
- **Coliseum Behemoth** is a modal **enters-the-battlefield triggered ability**. The
  catalog has no mode data. `parseCardEffects` tags both the destroy and the draw, so
  treating those tags as the whole card is wrong (see below).
- **Skeleton Shard** has **two alternative activation costs** (`{3}, {T}` or `{B},
  {T}`). The catalog has no cost-alternative field. The `{T}` is in both costs.
- **Subversion** is an upkeep trigger whose second clause ("You gain life equal to the
  life lost this way") is a computed total over all opponents, not a fixed amount. The
  catalog has no "gain equal to loss" field; `parseCardEffects` produces only a single
  `lose_life 1` tag.
- **Cemetery Recruitment** has a conditional draw based on the returned card's subtype
  ("If it's a Zombie card"). The condition is a card-type query, not a fixed effect;
  `parseCardEffects` emits the draw unconditionally.
- **The Dalek Emperor** uses **villainous choice**, an ability word whose multi-player
  resolution order and "may choose an impossible option" rule are not in the catalog.
  Its `keywords` field says only `Affinity`; "for Daleks" is in the Oracle text. Its
  3/3 black Dalek artifact creature token with menace is not defined anywhere in the
  catalog.
- **Rabid Gnaw** deals damage **from the pumped creature**, not from the spell, and
  uses the creature's power at resolution (after its own +1/+0). The catalog has no
  source-attribution or power-at-resolution data.
- These cards may be excluded by a format-legality flag (Command Mine is an Unknown
  Event card; The Dalek Emperor is from a Commander set). If they are dealt into a game
  they must behave as described here. A silent no-op is a rules bug.

## Shared primitives already present in this tree

Observed in this tree; these are the only reusable pieces the cards below may build on.
"Existing" means reusable, "Partial" means a card- or seat-specific approximation,
"Missing" must be built once and shared.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` parses generic, the five colors, `{C}` and hybrid pairs,
    and solves hybrid with `solveHybridExact`. It parses every printed mana cost in
    this slice (`{2}{W}`, `{U}{B}`, `{4}{U}`, `{5}{G}{G}`, `{3}`, `{3}{B}{B}`,
    `{1}{B}`, `{5}{B}{R}`, `{1}{R}`). It has **no** additional-cost, alternative-cost
    or X path, and no cost reduction.
  - `canPayMana`/`spendMana`/`trySpendMana` spend from a colored pool for a parsed
    printed cost. They cannot pay entwine, warp, either of Skeleton Shard's two
    alternatives, or an affinity-reduced cost.
  - `cardHasKeyword` is a text/`keywords`-column matcher. It can report `Entwine`,
    `Devoid`, `Ingest`, `Deathtouch`, `Flying`, `Surveil`, `Warp`, `Trample` and
    `Affinity`; it does not enforce any of them.
  - `isInstantSpeed` returns true for Blinding Beam and Rabid Gnaw (instants) and for
    anything whose Oracle/keywords include Flash. It is a classifier, not a timing
    engine.
  - `getEffectiveCreaturePower(card, counters)` adds one numeric `counters` field. A
    `"*"` power parses to 0. There is no layer system, no power-at-resolution
    evaluation and no typed counter store.
  - `getTargetingSpec(card)` returns a targeting spec only for instant/sorcery cards,
    and only for a flat destroy/exile/bounce/damage against **permanents**. It returns
    `null` for Blinding Beam, Rabid Gnaw, Cemetery Recruitment (the regex requires
    "to its owner's hand", not "to your hand") and every permanent/land in this slice.
  - `parsePhaseTriggers(card)` handles only upkeep/end and only `proliferate`, `draw`,
    `gain_life`, `lose_life`, `scry`. For Subversion it emits `upkeep` +
    `lose_life 1` (the caster losing life), not "each opponent loses 1" and not the
    equal-to-loss gain.
  - `parseCardEffects(card)` is a text tagger, not a resolver. In this slice it tags:
    Fathom Feeder `draw 1`; Starbreach Whale `surveil 2`; Coliseum Behemoth
    `destroy_or_exile_target` + `draw 1` (both modes at once); Subversion `lose_life 1`;
    Cemetery Recruitment `draw 1` (unconditional); The Dalek Emperor `create_token 1`.
    It tags nothing for Command Mine, Blinding Beam, Skeleton Shard or Rabid Gnaw.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` exist. Summoning sickness is applied
    to creatures only; `canActivateTapAbility` is not applied to granted abilities
    generally. `isPermanentCard`, `isPlaneswalker`, `isEquipment`, `isTreasure`,
    `isTokenCard` are classifiers only.
- `resources/js/lib/cardRules/`
  - `chosen-mana` models "Add one mana of any color in your commander's color
    identity" for a **fixed name list** (Arcane Signet, Fellwar Stone, Birds of
    Paradise), plus `parseCommanderColorIdentity`. Command Mine is not in the list and
    needs a second mana, the "instead" condition, and the two named cards; the module
    is a template, not support.
  - `recursion-power` models Eternal Witness's "return target card from your graveyard
    to your hand" and Goreclaw's cost reduction/attack pump. It is name-gated; neither
    Cemetery Recruitment nor Skeleton Shard is supported, and it has no
    artifact-creature-card or Zombie filter and no alternative cost.
  - `filtered-mana`/`mana-activation` model two-ability mana sources with filtered
    output and a `{T}` cost. They are close in shape to Skeleton Shard's two costs but
    produce mana, not graveyard recursion.
  - `trigger-stack` orders pending triggers APNAP but has no targets, no
    intervening-if rechecks, no control snapshots, no delayed triggers and no
    life-event bus.
  - `battlefield-entries` is The Great Henge-specific (nontoken entry, +1/+1 counter,
    draw) with an explicit "no replacement effects" disclaimer; not a general ETB
    resolver. `equipment` models only "equipped creature has <keyword>" grants.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch` handles `draw`, `gain_life` (caster only), `lose_life` (caster
    only), `scry`/`surveil` (a shared manual dialog that can put cards into the
    graveyard for either action), a generic `tutor`, `create_token` (only Treasure and
    a white 1/1 Spirit Soldier), `proliferate` (single numeric counter field), and
    targeted destroy/exile/bounce/damage (damage hits the first opponent). It cannot
    represent "each opponent", a computed life-gain amount, a modal choice, a token
    with menace, or a card returned from the graveyard to hand.
  - On casting a permanent, `castSpell` applies `parseCardEffects` to the entering
    permanent as if it were an ETB effect. This is a heuristic and it misfires for
    several rows here (see "Cross-cutting notes").
  - `executePhaseTriggers` runs `parsePhaseTriggers` for upkeep/end on the human's
    battlefield; its `lose_life` branch subtracts from the human's own life total.
  - Combat is attack-only: `attackingUids` plus one `selectedCombatTarget` opponent.
    There is **no** declared-blocker state, no blocking-creature identity, no
    planeswalker/battle attack target, no first-strike damage step, no trample, no
    flying, no reach and no menace enforcement.
  - No layer system, no continuous-effect object, no "until end of turn" duration, no
    Aura/attachment model, no modal-spell selection, no alternative-cost UI, no
    cost-reduction UI, no cast-from-exile permission, no villainous-choice UI and no
    multi-player turn-order choice routing.
  - `adjustCounter` and `adjustLoyalty` are manual sandbox helpers and return early in
    `strictRules`.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, a simplified combat model with
    `lifelink` on `IncomingAttacker`, and narrow custom events (`damage_you`,
    `remove_your_permanent`). Blocking is a heuristic (`defendAgainst`) with no
    blocking-creature identity retained. There is no stack, no priority, no
    triggered-ability machinery, no modal spells, no typed counters, no alternative or
    additional costs, no cost reduction, no X costs, no cast-from-exile, no graveyard
    recursion pipeline, no token with menace, no multi-player villainous choice and no
    layer system.
  - The bot's card support is a small `SPELLS` whitelist (Brainstorm, Expressive
    Iteration, Lightning Bolt, Chaos Warp, Cultivate, Kodama's Reach, Harmonize, Beast
    Within, Swords to Plowshares, Demonic Tutor, Anguished Unmaking, Night's Whisper).
    **None of the ten rows in this slice is on it.** Adding any of them as bespoke bot
    logic would be a parity bug.
- Rust engine `src/game/mod.rs`
  - Experimental and explicitly not connected to persisted tables or the UI. It models
    only `BasicLand`, `VanillaCreature` and `Unsupported`; zones are `hand`,
    `library`, `battlefield` and the stack (no graveyard, exile or command zone); mana
    is a `Vec<ManaColor>` with no chosen-color pool; commands are play land, tap land,
    cast vanilla creature and pass priority. There are no keywords, counters, layers,
    triggered abilities, alternative costs, combat, targeting or multi-player choices.
    All ten rows in this slice arrive as `Unsupported` and are rejected. That is the
    correct current behavior; nothing below exists there yet.

## Slice-level missing primitives (shared by both seats)

- **Modal engine for spells and triggered abilities.** Mode selection at cast (spell)
  or at put-on-the-stack (trigger), "choose one" and "choose one or more", entwine's
  "choose both", per-mode targets, target legality per mode, printed-order resolution,
  per-target partial resolution, and all-targets-illegal fizzle. Needed by Blinding
  Beam and Coliseum Behemoth.
- **Cost system.** Additional cost (entwine `{1}`), alternative cost (warp `{1}{U}`),
  two alternative activation costs (Skeleton Shard), and cost reduction with a
  generic-only floor (affinity for Daleks). Also the interaction with commander tax.
- **Commander identity lookup and conditional mana abilities.** Read the acting seat's
  commander identity (union over partners/backgrounds), restricted to WUBRG, and
  produce one or two mana of independently chosen colors, with the "instead" condition
  checked at resolution from current battlefield names/control. Needed by Command Mine.
- **Layer system.** Layer 5 color (devoid makes the permanent colorless in all zones),
  layer 6 ability grants (haste, menace, flying, first strike, deathtouch's rules
  behavior where applicable), and layer 7c P/T modification with durations
  (`+1/+0 until end of turn`). Needed by Fathom Feeder, Starbreach Whale, Coliseum
  Behemoth, The Dalek Emperor and Rabid Gnaw.
- **Triggered-ability engine with control snapshots and targets.** ETB from every entry
  path, upkeep, beginning of combat, combat-damage triggers; optional modes; targets
  chosen at put-on-stack; controller captured at trigger time; source leaving before
  resolution. Needed by Starbreach Whale, Coliseum Behemoth, Subversion, The Dalek
  Emperor and Fathom Feeder.
- **Step-scoped continuous effect with an untap-step hook.** "Creatures don't untap
  during target player's next untap step" affects all creatures present during that
  step (including other players' creatures and creatures that entered after the spell
  resolved) and prevents any untap during that step, including untaps from effects.
  Needed by Blinding Beam.
- **Combat model.** Declared attackers and blockers, blocking-creature identity,
  damage assignment/order, first-strike/regular damage steps, trample, flying/reach,
  menace, haste, deathtouch, lifelink, and attack targets beyond the single opponent.
  Needed by Starbreach Whale, Coliseum Behemoth, Fathom Feeder and The Dalek Emperor.
- **Damage and life engine, multi-player.** Damage from a spell (Blinding Beam taps, it
  does not damage) and from a permanent (Rabid Gnaw), noncombat damage, deathtouch/
  lifelink/infect/wither on the source, prevention and protection, marked damage,
  damage triggers; life loss as a separate event; life gain with "can't gain life" and
  replacement; computed "life lost this way" totals across all opponents. Needed by
  Fathom Feeder, Subversion and Rabid Gnaw.
- **Graveyard and exile zone model for cards (not tokens).** Target a card in a
  graveyard, "artifact creature card" and "Zombie card" type queries, return to hand,
  face-up exile, card-vs-token distinction, and owner-vs-controller destinations.
  Needed by Skeleton Shard, Cemetery Recruitment, Fathom Feeder and Starbreach Whale.
- **Delayed triggered ability and cast-from-exile permission.** "At the beginning of
  the next end step, exile this object" with object identity, then a permission to cast
  the exiled card on a later turn at its printed cost, ending when the card leaves
  exile or is cast. Needed by Starbreach Whale.
- **Villainous choice and cross-seat choice routing.** Each opponent chooses one option
  on resolution; the chosen option's actions are performed before the next opponent
  chooses; a player may choose an option that cannot be performed. The choice belongs
  to the opponent seat, never to the ability's controller. Needed by The Dalek Emperor.
- **Token definitions and creation.** A 3/3 black Dalek artifact creature token with
  menace, with haste from a static grant, summoning sickness and a Dalek subtype for
  affinity. The current `buildTokenCard` builds only Treasure and Spirit Soldier.
- **Targeting and protection.** "Target creature you control" / "target creature you
  don't control" (control-relative, rechecked at resolution), "target player",
  "target artifact or enchantment", hexproof/shroud/ward/protection from a color, and
  player hexproof. Needed by Blinding Beam, Coliseum Behemoth and Rabid Gnaw.
- **Affinity cost reduction.** Count permanents with the Dalek subtype you control at
  cast time (not the spell itself), reduce only the generic portion, floor at the
  colored pips, and combine with commander tax. Needed by The Dalek Emperor.
- **Legend rule, multi-player turn order, and "each opponent" sets.** Needed by
  Subversion and The Dalek Emperor.
- **Surveil-specific resolution.** Surveil is not scry: any number go to the graveyard
  and the rest go on top in any order. The current shared scry/surveil dialog permits
  graveyard placement for scry too and is manual. Needed by Starbreach Whale.

---

## 1121. Command Mine

- **scryfall_id:** `2a404d12-08e2-496d-8ff7-61be03a9ff8f`
- **Name:** Command Mine (UNK 20230933, common; Unknown Event)
- **Cost / CMC:** none / 0 (land; it has no mana cost and cannot be cast as a spell)
- **Type line:** Land (no basic land types)
- **Colors / identity:** colorless / empty (`colors` and `color_identity` are both
  empty in the catalog)
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > {T}: Add one mana of any color in your commander's color identity. If you control a Command Tower and a Command Power Plant, add two mana of any color in your commander's color identity instead.

### What must be implemented

1. **It is a land, played with the land drop.** It is not a spell: it cannot be
   countered, it does not use the stack, and it can be played only on the controller's
   own turn, during a main phase, with an empty stack, when the controller has not
   already used their land drop that turn. It has no "enters tapped" text, so it enters
   untapped. It has no mana cost and cannot be cast by any effect that casts spells.
2. **The `{T}` ability is a mana ability.** It costs tapping Command Mine, uses no
   stack, cannot be responded to, and can be activated whenever the controller has
   priority or is asked to pay mana. It cannot be activated while Command Mine is
   tapped. Lands are not creatures, so summoning sickness never applies to this `{T}`.
3. **"Any color in your commander's color identity" is a seat query, not a card
   query.** Read the activating player's commander identity:
   - The identity is the union of all of that player's commanders (partners,
     backgrounds, and any effect that adds a commander). Deduplicate to WUBRG.
   - Colorless (`{C}`) is not a color; an identity with no colored symbols offers no
     choice. With no commander (a non-Commander game or a deck without a designated
     commander) the identity is empty and the ability adds **nothing**.
   - The identity follows the commander card, not the battlefield: a commander that has
     changed controller, is in the command zone, graveyard or exile still contributes
     its identity. A non-commander card that shares its name does not.
   - Do not derive the color from Command Mine's own `color_identity` (empty), its set,
     or the lands in the deck.
4. **One mana, color chosen on activation.** Choosing the color is part of activating
   the mana ability. The mana is normal mana of that color and can be spent normally;
   there is no spend restriction.
5. **The "instead" clause is conditional on two named permanents you control.**
   - Check, as the mana ability resolves, whether the controller controls both a
     permanent named **Command Tower** and a permanent named **Command Power Plant**.
     Both must be on the battlefield under that player's control. Tapped status, type
     changes and other characteristics are irrelevant; only the current names and
     control matter. A copy or token copy with the copied name counts; a permanent
     whose name changed does not.
   - If both are present, add **two** mana instead of one. If either is missing, add
     one. It is a replacement of the one-mana effect ("instead"), not an addition; it
     does not add three.
   - The two mana are chosen from the commander's identity. Each of the two is chosen
     independently, so they may be the same color or two different colors. There is no
     official ruling for this Unknown Event card; the printed "two mana of any color"
     is implemented as two independent choices, not "two mana of any one color".
   - Because this is a mana ability, the condition cannot change in response once the
     ability is activated; check it at resolution.
6. **No other abilities.** The card has no ETB trigger, no static ability and no
   activated ability other than the mana ability. It does not produce mana by itself
   when played.

### Choices the seats must expose (H / B)

- **H:** whether to play Command Mine as the land drop; when to activate it; which
  color for the mana; when the condition is met, the color of each of the two mana; how
  to spend the mana.
- **B:** must use the same commander-identity lookup, the same "both named permanents
  controlled" check and the same one/two mana choice. The bot must not assume one
  color, assume two mana without the condition, or read its own deck/land colors
  instead of the commander identity.
- Neither seat may treat the ability as a spell, put it on the stack, produce colorless
  mana from an empty identity, or count an opponent's Command Tower/Command Power
  Plant.

### Edge cases

- No commander designated: identity empty; the ability adds no mana (it is still a
  legal activation that produces nothing, and the permanent becomes tapped).
- Colorless commander (identity has no colored symbols): no colored mana is available.
- Partner commanders: union the identities; choose among all colors in the union.
- Mono-colored commander: only that color.
- Controller has Command Tower but not Command Power Plant (or vice versa): one mana.
- Both are controlled but one is tapped: still both controlled; two mana.
- Opponent controls one of the two: does not count for "you control".
- One of the two is a copy/token copy named Command Tower: counts.
- Both are present, then one is destroyed before the mana ability resolves: because it
  is a mana ability, there is no response window; the state at activation/resolution is
  the same. If the ability is somehow copied or triggered later, recheck at that
  resolution.
- Command Mine is tapped by another effect: the `{T}` cost cannot be paid.
- Command Mine is untapped by an effect: it can be activated again (the land drop is
  separate from tapping).
- Two Command Mines: each is a separate land; each can be tapped; no combined effect.
- A format with no commander: correct behavior is no mana, not an error. If the format
  excludes the card, that exclusion must be explicit, not a silent assumption.
- The conditional two mana is not "add two mana of any one color"; the engine must
  allow two different colors.

### Shared primitives needed

- **[existing]** Land drop and `entersTappedInfo` (Command Mine enters untapped); the
  zone/battlefield model; `parseManaCostDetailed` is irrelevant because the card has no
  cost.
- **[partial]** `cardRules/chosen-mana` implements the commander-identity line for one
  mana and a fixed name list; Command Mine is not recognized, and the two-mana,
  "instead" and named-permanent checks are absent.
- **[partial]** `getTapAbilityMana` sees no `{W}`-style symbols in this Oracle text and
  returns `{}`, so the table cannot tap Command Mine for mana.
- **[new]** Commander-identity lookup for the activating seat (including partners and
  colorless handling).
- **[new]** Conditional mana ability producing one or two mana with per-point color
  choice, and a name-based control check for Command Tower and Command Power Plant.
- **[new]** Mana pool with per-color amounts that can accept two independently chosen
  mana from one activation.

---

## 1122. Blinding Beam

- **scryfall_id:** `d0b15737-1026-407f-b2a8-4f7932b2bb18`
- **Name:** Blinding Beam (MMA 7, common; Modern Masters)
- **Cost / CMC:** `{2}{W}` / 3 (plus the optional entwine `{1}`)
- **Type line:** Instant
- **Colors / identity:** white / `W`
- **P/T:** none
- **Keywords (catalog):** Entwine
- **Oracle text:**

  > Choose one —
  > • Tap two target creatures.
  > • Creatures don't untap during target player's next untap step.
  > Entwine {1} (Choose both if you pay the entwine cost.)

### What must be implemented

1. **Modal spell at cast time.** As part of casting, the controller chooses exactly one
   mode, or both modes if the entwine cost is paid. Modes are chosen before targets.
   - Entwine `{1}` is an optional additional cost. If paid, the controller chooses
     **both** modes (they cannot choose only one); if not paid, exactly one mode.
   - A mode that requires targets cannot be chosen unless a legal target for it exists
     at cast time. Therefore entwine is legal only if mode 1 can target two distinct
     creatures and mode 2 can target a player. With fewer than two creatures, entwine
     cannot be paid (the spell may still be cast with mode 2 alone).
   - The entwine cost is paid in addition to `{2}{W}` and only at cast time.
2. **Mode 1: "Tap two target creatures."**
   - Exactly two targets, and they must be **distinct** objects (the same creature
     cannot be chosen twice for the same target requirement).
   - Any creatures are legal targets, including tapped creatures (the tap is a no-op on
     an already-tapped creature), tokens, and creatures controlled by any player.
   - Targeting is subject to hexproof/shroud/ward and protection from white; the spell
     is white. The tap itself is an effect, not damage, so protection does not prevent
     it after targeting, and prevention does not apply.
   - On resolution, tap each still-legal target. If one target is illegal, the mode
     still taps the other. If both are illegal, mode 1 does nothing.
3. **Mode 2: "Creatures don't untap during target player's next untap step."**
   - Target player, any player (including the caster). Targeting is subject to player
     hexproof and "players can't be targeted"; the spell is white, so protection from
     white applies to a player target.
   - The effect is a continuous effect with a duration tied to that player's **next
     untap step**. It does not tap anything; it prevents untapping.
   - Official ruling (2013-06-07): the second mode affects **all creatures** during
     that player's next untap step, including creatures controlled by other players
     (for example, creatures that would untap because of Seedborn Muse) and creatures
     that were not on the battlefield when Blinding Beam resolved. Implement it as a
     step-scoped rule effect evaluated against every creature present during that
     step, not as a per-player "your creatures don't untap" flag.
   - It prevents the turn-based untap action and any other untap that would happen
     during that step. It does not prevent untapping outside that step.
   - Multiple "don't untap" effects active during the same step are redundant.
   - The duration ends when that untap step ends. If the target player's next turn is
     skipped, there is no untap step to modify; implement this against the next untap
     step that player actually has, and confirm the point with the official ruling if
     the case arises.
4. **Resolution order and partial fizzle.** Chosen modes resolve in the order printed:
   first tap the two creatures, then create the don't-untap effect. Per-mode targets
   are independent; a mode whose targets are illegal does nothing while the other mode
   still resolves. If **all** targets of the spell are illegal, the spell does not
   resolve at all. If the spell is countered (including by an unpaid ward trigger), no
   mode happens.
5. **Copies.** A copy of the spell has the same chosen modes (both if the original was
   entwined); the entwine cost is not paid again. New targets are chosen only if the
   copy effect allows it.

### Choices the seats must expose (H / B)

- **H:** whether to cast it; whether to pay entwine; which mode or modes; which two
  distinct creatures for mode 1; which player for mode 2; whether to target the
  caster's own creatures or an opponent's.
- **B:** must use the same modal chooser, the same entwine legality (both modes only if
  both are targetable), the same per-mode targets and the same printed-order
  resolution. The bot must not collapse the modes into one, tap a Human-only exception
  (there is none here), or add a bot-only "tap the biggest two" rule that ignores
  protection/hexproof.
- Neither seat may choose a mode with no legal target, pay entwine without both modes,
  or apply mode 2 only to the targeted player's creatures.

### Edge cases

- Only one creature on the battlefield: mode 1 cannot be chosen; entwine cannot be
  paid; mode 2 is the only option.
- No player can be targeted (all players have hexproof against this spell): mode 2
  cannot be chosen; only mode 1.
- Mode 1 targets an already-tapped creature: legal; the tap does nothing.
- One of the two mode-1 targets leaves or gains protection in response: the other is
  still tapped; mode 1 partially resolves.
- Both mode-1 targets become illegal and mode 2's player is legal (entwined): the
  spell resolves; only mode 2 applies.
- All targets illegal: the spell does not resolve.
- Mode 2 targets the caster: during the caster's next untap step, all creatures
  (including opponents' creatures that would untap that step) don't untap.
- Mode 2 plus Seedborn Muse: the Muse's untap during that step is prevented by the
  all-creatures wording.
- Mode 2 plus another "don't untap" effect: redundant.
- The target player is eliminated before their next untap step: no step; the effect
  ends with the player leaving.
- The target player's next turn is skipped: the effect waits for the next untap step
  they actually have (see above).
- The spell is countered: no tap, no don't-untap effect.
- A copy of an entwined Blinding Beam: both modes, new targets only if allowed.
- Protection from white on a creature: cannot be targeted by mode 1. Protection from
  white on a player: cannot be targeted by mode 2.
- Ward on a target: triggers on targeting; if unpaid, the spell is countered and no
  mode happens.
- Hexproof/shroud: an opponent's hexproof creature cannot be targeted by mode 1;
  shroud stops any targeting.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` parses `{2}{W}` and `{1}`; `isInstantSpeed`
  classifies it as an instant; `cardHasKeyword` can see `Entwine`.
- **[partial]** `getTargetingSpec` returns `null` (no tap/untap/player targets), and
  `parseCardEffects` tags nothing; the table has no way to resolve either mode.
- **[new]** Modal-spell engine with entwine (additional cost, "choose both"), per-mode
  targets and printed-order resolution.
- **[new]** Multi-target single-mode resolution with per-target partial fizzle and an
  all-targets-illegal fizzle check.
- **[new]** Tap-as-effect (not a cost) with "already tapped" no-op and prevention.
- **[new]** Step-scoped continuous rule effect with an untap-step hook that applies to
  every creature present during the step, not just the targeted player's creatures.
- **[new]** Targeting by spell color (protection from white), hexproof/shroud/ward and
  player hexproof.
- **[new]** Spell-copy semantics for chosen modes and targets.

---

## 1123. Fathom Feeder

- **scryfall_id:** `b080ed31-db68-4e3c-8bf6-48b53d3ba622`
- **Name:** Fathom Feeder (BFZ 203, rare; Battle for Zendikar)
- **Cost / CMC:** `{U}{B}` / 2
- **Type line:** Creature — Eldrazi Drone
- **Colors / identity:** colorless (devoid) / `B,U`
- **P/T:** 1/1
- **Keywords (catalog):** Devoid, Ingest, Deathtouch
- **Oracle text:**

  > Devoid (This card has no color.)
  > Deathtouch
  > Ingest (Whenever this creature deals combat damage to a player, that player exiles the top card of their library.)
  > {3}{U}{B}: Draw a card. Each opponent exiles the top card of their library.

### What must be implemented

1. **Devoid makes the permanent colorless in all zones.** The catalog correctly stores
   `colors` empty and `color_identity` `B,U`; the engine must preserve that separation.
   - Devoid is not "colorless plus blue and black": the card is just colorless. Other
     effects can give it a color; if one does, it is that new color, not that color
     plus colorless.
   - The `{U}{B}` mana cost still contributes blue and black to devotion and to color
     identity, even though the permanent is colorless. Do not count it as a blue or
     black creature for "target blue creature", "protection from black", etc.
   - Devoid works in all zones (hand, library, graveyard, stack, battlefield, exile).
   - Official ruling (2015-08-25): if a card loses devoid, it is still colorless,
     because the color-changing effect is applied before the ability is lost. The layer
     ordering must reproduce this.
2. **Deathtouch.** Any damage Fathom Feeder deals to a creature is lethal (amount does
   not matter), including combat damage and any noncombat damage it might later deal.
   It affects damage assignment/ordering (lethal first) and works with trample if
   granted. It does not affect players.
3. **Ingest is a combat-damage trigger.** Whenever Fathom Feeder deals **combat damage
   to a player**, that player exiles the top card of their library.
   - One trigger per player damaged (in a multi-player game, if it somehow deals combat
     damage to several players, one per player). It does not trigger on combat damage
     to a planeswalker or battle, and it does not trigger on noncombat damage.
   - The trigger uses the stack and resolves separately. The damaged player exiles on
     resolution, face up (official ruling 2015-08-25).
   - If the player's library is empty, nothing happens and the player does not lose.
   - If the damage is prevented or replaced, no damage was dealt, so no trigger. If
     the creature is blocked, it deals no combat damage to the player (no trample).
   - If Fathom Feeder leaves the battlefield before the trigger resolves, the trigger
     still resolves and the player exiles (the source is not required).
   - Extra combat-damage steps (first strike/double strike, if granted) produce one
     trigger per step in which it deals combat damage to a player.
4. **The activated ability `{3}{U}{B}: Draw a card. Each opponent exiles the top card of
   their library.`**
   - It is an activated ability, not a mana ability: it uses the stack, can be
     responded to, and can be activated at instant speed any time the controller has
     priority. It can be activated repeatedly as long as the cost can be paid.
   - Cost: three generic, one blue and one black, from the printed cost (devoid does
     not change the cost). No tap, so no summoning-sickness gate.
   - On resolution: the controller draws a card, then **each opponent** exiles the top
     card of their own library. The exiles are independent per opponent; an opponent
     with an empty library exiles nothing.
   - The draw is a real draw: if the controller's library is empty, the player loses as
     a state-based action after the ability finishes resolving, but the opponents'
     exiles still happen first (the ability resolves as much as possible).
   - Draw replacement effects and "you can't draw" effects apply. The exiles are
     mandatory and not optional.
   - If the ability is countered, no draw and no exiles. If the source leaves the
     battlefield, the ability still resolves (no target, so nothing fizzles).
5. **Colors and keywords must be data-driven.** The engine must read `colors` empty
   rather than infer color from `{U}{B}`; it must not assume a black/blue creature.

### Choices the seats must expose (H / B)

- **H:** whether and when to activate the draw/exile ability; how many times; whether
  to attack with it; whether to block with it (deathtouch).
- **B:** must use the same activated ability (cost, stack, draw + each-opponent exile)
  and the same devoid/deathtouch/ingest rules. The bot must not treat it as a colored
  creature, skip the opponent exiles, or apply a bot-only "draw a card" shortcut that
  omits the graveyard/exile consequences.
- Neither seat may resolve the draw before the exiles, trigger Ingest on noncombat or
  planeswalker damage, or count the card as blue/black for targeting.

### Edge cases

- Devoid: it is colorless for "target black/blue creature", protection, and color-based
  effects; it still contributes `U` and `B` to devotion via its cost and has identity
  `B,U` for deck construction.
- It loses devoid: it is still colorless (ruling); a color-granting effect can give it
  a color.
- Deathtouch blocker: any positive damage is lethal to the blocked/blocking creature.
- Deathtouch plus trample (if granted): assign lethal to blockers, excess to the
  player; the excess still triggers Ingest.
- Blocked with no trample: no combat damage to the player, so no Ingest.
- Combat damage to a planeswalker: no Ingest.
- Combat damage prevented: no Ingest.
- Empty library: Ingest exiles nothing and does not cause a loss.
- Multi-player: one Ingest trigger per damaged player.
- First strike/double strike (if granted): trigger in each damage step that deals
  combat damage to a player.
- Activated ability with an empty library for the controller: draw fails; lose as an
  SBA after resolution; opponents still exile.
- Opponent's library empty: that opponent exiles nothing.
- Draw replacement ("if you would draw, instead..."): apply; the exiles still happen.
- Ability countered: nothing happens.
- Source destroyed in response: the ability still resolves.
- Multiple activations: each draws and exiles separately.
- The opponent has a replacement effect on "exile the top card": apply it.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` parses `{U}{B}` and `{3}{U}{B}`;
  `cardHasKeyword` sees `Devoid`, `Ingest`, `Deathtouch`.
- **[partial]** `parseCardEffects` tags the draw but not the opponent exiles; the table
  has no activated-ability UI for this card and would instead apply a draw on entry
  through the ETB heuristic.
- **[new]** Layer 5 color effect for devoid, with the "loses devoid but stays colorless"
  ordering.
- **[new]** Combat-damage event with source creature, damaged player/planeswalker/battle,
  deathtouch and per-step triggers.
- **[new]** Ingest trigger with face-up exile from the top of a library and empty-
  library handling.
- **[new]** Activated ability with a colored+generic cost, instant timing, draw plus a
  per-opponent exile effect.
- **[new]** Multi-player "each opponent" iteration and face-up exile zone moves.

---

## 1124. Starbreach Whale

- **scryfall_id:** `8a1a0476-7145-4493-97e5-4fc05c85e476`
- **Name:** Starbreach Whale (EOE 77, common; Edge of Eternities)
- **Cost / CMC:** `{4}{U}` / 5 (warp `{1}{U}` is an alternative cost; mana value stays 5)
- **Type line:** Creature — Whale
- **Colors / identity:** blue / `U`
- **P/T:** 3/5
- **Keywords (catalog):** Flying, Surveil, Warp
- **Oracle text:**

  > Flying
  > When this creature enters, surveil 2. (Look at the top two cards of your library, then put any number of them into your graveyard and the rest on top of your library in any order.)
  > Warp {1}{U} (You may cast this card from your hand for its warp cost. Exile this creature at the beginning of the next end step, then you may cast it from exile on a later turn.)

### What must be implemented

1. **Flying.** It can be blocked only by a creature with flying or reach, and it can
   block only a creature with flying or reach. This is a combat restriction, not a
   keyword flag; it needs a real blocking model.
2. **ETB trigger: surveil 2.** "When this creature enters" triggers on entry from any
   zone and any entry path (cast, warp, reanimate, blink, token copy, put onto the
   battlefield), not just casting. It uses the stack and can be responded to or
   countered (Stifle). If Starbreach Whale leaves before the trigger resolves, the
   trigger still resolves.
   - Surveil 2: look at the top two cards of your library, put any number of them into
     your graveyard, and put the rest on top of your library in any order. It is not a
     draw. If the library has fewer than two cards, look at all of them.
   - The cards that stay on top are put there in an order chosen by the controller;
     the rest of the library is unchanged below them. Cards put into the graveyard are
     revealed to the controller only as part of the look.
   - This is a surveil, not a scry: the graveyard option is part of the keyword, and the
     shared scry dialog must not allow graveyard placement for a plain scry.
3. **Warp `{1}{U}` is an alternative cost available only from hand.**
   - The controller may cast this card from their hand for `{1}{U}` instead of
     `{4}{U}`. It is still a normal cast: it goes on the stack, can be responded to and
     can be countered. Warp grants no flash, so the normal timing rules apply (main
     phase, own turn, empty stack, for a creature).
   - You can use the warp cost only if you could cast the spell. Cost modifiers apply
     to the warp cost; the mana value of the spell remains 5 in both cases.
   - When the warp-cast permanent resolves, it enters normally and its ETB surveil
     triggers.
4. **The warp exile rider is a delayed triggered ability.** If the spell was cast for
   its warp cost, at the beginning of the **next end step** the permanent is exiled.
   - The delayed trigger is tied to the object that was warp-cast. If that permanent is
     no longer on the battlefield when the trigger resolves, nothing is exiled and the
     card stays where it is. If it was exiled by some other effect, it stays exiled
     there and the warp permission does not apply (official ruling: its owner won't be
     able to cast it on a future turn).
   - If the permanent was blinked and returned, the delayed trigger's object is gone;
     the returned permanent is a new object and is not exiled by warp.
   - If the permanent changed controller, the delayed trigger still exiles the object;
     the permission to cast from exile belongs to the card's owner.
   - The delayed trigger uses the stack and can be responded to; if the object is
     phased out at the beginning of the end step, it is treated as nonexistent and the
     trigger does nothing (it will not exile later).
5. **Cast from exile on a later turn.**
   - After the warp exile, the card's owner may cast it from exile on a later turn. It
     is a normal cast for the printed `{4}{U}` (the warp alternative applies only to a
     cast from hand). Mana value remains 5.
   - The cast can be countered; the card then goes to the graveyard. It does not exile
     itself again (warp's rider applies only to the hand cast).
   - The permission ends if the card leaves exile or is cast. Until then it remains
     exiled and may be cast later.
   - "On a later turn" is a real restriction: the owner cannot cast it during the turn
     it was exiled. Record the turn.
6. **No other abilities.** The card has no cost reduction, no flash, no other trigger.

### Choices the seats must expose (H / B)

- **H:** whether to hard-cast for `{4}{U}` or warp for `{1}{U}`; whether to keep it on
  the battlefield or let the end-step exile happen; whether and when to cast it from
  exile later; how to surveil (which of the two cards go to the graveyard, order of the
  rest).
- **B:** must use the same alternative cost, the same delayed exile and the same
  later-turn cast permission, and the same surveil selection. The bot must not warp a
  card and then treat the exiled card as gone, skip the end-step exile, recast it on
  the same turn, or recast it for the warp cost.
- Neither seat may use the warp cost from exile, use warp as flash, or draw instead of
  surveilling.

### Edge cases

- Warp-cast spell countered: the card goes to the graveyard; no permanent, no delayed
  trigger, no exile permission.
- Warped permanent destroyed before the end step: it goes to the graveyard; the
  delayed trigger does nothing.
- Warped permanent exiled by another effect before the end step: the delayed trigger
  does nothing; the card's owner cannot use the warp permission to cast it later.
- Warped permanent blinked: the delayed trigger loses its object; the returned
  permanent stays.
- Warped permanent phased out at the end step: the trigger does nothing; the permanent
  phases in later and stays.
- Warped permanent changes controller: the delayed trigger still exiles it; the owner
  may cast it later.
- End step timing: if cast during an end step (only possible with flash from another
  effect), the "next end step" is the following turn's; it does not trigger in the
  current, already-begun end step.
- Empty library or one card: surveil 2 looks at what is there.
- Surveil all to graveyard, all on top, or a split: all legal; the top order is chosen.
- Cast from exile on the same turn: illegal ("later turn").
- Cast from exile for the warp cost: illegal; pay `{4}{U}`.
- Cast from exile and countered: card goes to the graveyard; no re-exile.
- Cast from exile, it enters: surveil 2 triggers again.
- The card is exiled from exile by another effect: permission ends.
- The card is a copy/token: tokens are not cards and cannot be warp-cast; a copy of the
  spell is not warp-cast and does not get the rider.
- Extra turns/extra end steps: the "next end step" is the next one that begins after
  the warp permanent entered.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` parses `{4}{U}` and `{1}{U}`; `cardHasKeyword`
  sees `Flying`, `Surveil`, `Warp`; the table has a scry/surveil dialog and zone moves.
- **[partial]** `parseCardEffects` tags `surveil 2`; the table would apply it through
  the permanent-entry heuristic rather than a real ETB trigger, and the shared dialog
  does not distinguish surveil from scry.
- **[new]** Alternative cost (hand-only) with normal cast timing and mana value
  unchanged.
- **[new]** Delayed triggered ability at the beginning of the next end step, tied to the
  warp-cast object, with object identity and phased-out handling.
- **[new]** Cast-from-exile permission with a "later turn" restriction, printed-cost
  payment and permission expiry on zone change.
- **[new]** ETB trigger from every entry path, with a surveil-specific resolver.
- **[new]** Flying/reach enforcement in a real blocking model.

---

## 1125. Coliseum Behemoth

- **scryfall_id:** `900206f1-7dd6-4db9-a430-73e560fd196b`
- **Name:** Coliseum Behemoth (FIN 181, uncommon; Final Fantasy)
- **Cost / CMC:** `{5}{G}{G}` / 7
- **Type line:** Creature — Beast
- **Colors / identity:** green / `G`
- **P/T:** 7/7
- **Keywords (catalog):** Trample
- **Oracle text:**

  > Trample
  > When this creature enters, choose one —
  > • Destroy target artifact or enchantment.
  > • Draw a card.

### What must be implemented

1. **Trample.** When Coliseum Behemoth assigns combat damage, lethal damage must be
   assigned to all blockers (in damage-assignment order), and any excess may be
   assigned to the player, planeswalker or battle it is attacking. This needs a real
   blocking/damage-assignment model; a keyword flag is not enough.
2. **ETB modal triggered ability.** "When this creature enters, choose one" triggers on
   entry from any zone and any path; it uses the stack and can be responded to or
   countered (Stifle). If the source leaves before resolution, the ability still
   resolves (neither mode needs the source).
   - The mode and its targets are chosen **as the ability is put on the stack**, not at
     resolution.
   - Exactly one mode must be chosen; the ability is not optional and cannot choose
     both.
3. **Mode 1: "Destroy target artifact or enchantment."**
   - One target permanent that is an artifact, an enchantment, or both. Any controller.
     An artifact creature, an enchantment creature, a noncreature artifact and a
     noncreature enchantment are all legal. A Vehicle that is an artifact is legal.
   - If no legal artifact/enchantment exists at put-on-stack, this mode cannot be
     chosen; the controller must choose "Draw a card."
   - On resolution, if the target is illegal, the mode does nothing (the controller does
     **not** get to draw instead). If the target is legal, destroy it: indestructible,
     "can't be destroyed", regeneration and "exile instead" replacements apply; a token
     is destroyed and then ceases to exist; a commander may be moved to the command
     zone instead and does not die.
   - Targeting is subject to hexproof/shroud/ward and protection from green (the spell
     is green? The ability is green because the source is green; protection from green
     prevents targeting by a green source). No damage is involved, so protection does
     not "prevent" the destroy after targeting.
4. **Mode 2: "Draw a card."** The controller draws one card on resolution. If the
   library is empty, the draw fails and the player loses as a state-based action after
   the ability finishes resolving. Draw replacement effects apply.
5. **Mode choice data.** The two modes are independent; the parser must not treat the
   card as a permanent with both a destroy and a draw. If the ability is countered, no
   mode happens. If the mode-1 target is illegal, the ability resolves and does
   nothing.
6. **Entry paths.** Token copies, reanimation and blink each trigger the ability. The
   trigger's controller is the player who controlled the permanent when it entered; if
   control changes before resolution, the original controller still chooses (the
   choices were made when it was put on the stack).

### Choices the seats must expose (H / B)

- **H:** which mode; for mode 1, which artifact/enchantment; whether to destroy a
  permanent or draw; whether to target the caster's own permanent.
- **B:** must use the same modal trigger, the same target legality and the same
  "destroy or draw" choice. The bot must not always draw when a legal artifact or
  enchantment exists, always destroy, or apply both modes. The same resolver must be
  used for the human and the bot.
- Neither seat may choose a mode with no legal target, draw when mode 1 fizzles, or
  treat the destroy as "remove from the battlefield" ignoring indestructible,
  regeneration, replacement and token rules.

### Edge cases

- No artifact or enchantment on the battlefield: mode 2 is the only legal choice.
- Artifact creature targeted: destroyed; it dies if it is a creature.
- Artifact enchantment targeted: legal; destroyed once.
- Noncreature artifact/enchantment: legal; destroyed.
- Land that is not an artifact/enchantment: illegal target.
- Indestructible target: the destroy does nothing; no draw.
- Regeneration shield: replaced; the permanent survives tapped, damage removed, removed
  from combat.
- "If it would be destroyed, exile it instead": replaced with exile; no death trigger.
- Token target: destroyed, then ceases to exist.
- Commander target: owner may move it to the command zone; it does not die.
- Target gains protection from green or hexproof in response: mode 1 does nothing.
- Ward on the target: triggers on targeting; unpaid, the ability is countered and no
  mode happens (including no draw if mode 1 was chosen).
- Mode 1 target is removed in response: no destroy and no draw.
- The ability is countered: no mode.
- Coliseum Behemoth leaves before the ability resolves: the ability still resolves.
- Control changes after entry before resolution: the original controller chooses.
- Empty library with mode 2: lose after resolution.
- Trample with a 7/7 blocked by a 2/2: assign lethal 2, excess 5 to the player (or
  planeswalker/battle).
- Trample with an indestructible blocker: assign what would be lethal; excess may go
  to the player.
- Trample with multiple blockers: assign in order; leftover after all lethal goes to
  the player.
- Trample with first strike (if granted): damage assignment in each step.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` parses `{5}{G}{G}`; `cardHasKeyword` sees
  `Trample`; the table can draw.
- **[partial]** `parseCardEffects` tags both the destroy and the draw; the table's
  permanent-entry heuristic would draw a card and only log a destroy. There is no
  modal trigger and no real destroy resolver.
- **[new]** Modal triggered ability with modes and targets chosen at put-on-stack.
- **[new]** A general destroy resolver with indestructible, regeneration, replacement,
  tokens and commander replacement.
- **[new]** Target query "artifact or enchantment" (any controller) and color/protection
  targeting.
- **[new]** Trample and a real blocking/damage-assignment model.

---

## 1126. Skeleton Shard

- **scryfall_id:** `ee0d0da7-70de-4174-8f71-3e8861270dfb`
- **Name:** Skeleton Shard (HOP 127, uncommon; Planechase)
- **Cost / CMC:** `{3}` / 3
- **Type line:** Artifact
- **Colors / identity:** colorless / `B`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > {3}, {T} or {B}, {T}: Return target artifact creature card from your graveyard to your hand.

### What must be implemented

1. **Two alternative activation costs.** The controller chooses exactly one cost when
   activating:
   - `{3}, {T}`: three generic mana and tap Skeleton Shard; or
   - `{B}, {T}`: one black mana and tap Skeleton Shard.
   The ruling is explicit (2004-10-04): you can pay either cost, but not both at the
   same time. The `{T}` is part of both costs, so Skeleton Shard must be untapped.
2. **Artifact timing.** Skeleton Shard is an artifact, not a creature; it has no
   summoning sickness. Its `{T}` ability can be activated the turn it enters. If it is
   somehow animated into a creature, summoning sickness applies to its `{T}` ability
   unless it has haste.
3. **Target: an artifact creature card in your graveyard.**
   - "Artifact creature card" requires both the artifact and creature types on the card
     (in the graveyard, read the card's type line). An artifact that is not a creature,
     a creature that is not an artifact, and a noncreature enchantment are illegal.
   - "Your graveyard" means the activator's graveyard, not any player's.
   - It must be a **card**, not a token. Tokens that died are not cards and cease to
     exist; they cannot be targeted.
   - The target is chosen at activation and rechecked at resolution.
   - If the target is illegal at resolution (moved, stopped being an artifact creature
     card, etc.), the ability does nothing; the cost is still paid and no other effect
     happens.
4. **Return to hand.** Move the card from the graveyard to its owner's hand. A card can
   only be returned to its owner's hand; if the card's owner is not the activator (an
   unusual case), it goes to its owner's hand. This is not a death, not a zone change
   from the battlefield and not a command-zone replacement (a commander card goes to
   hand normally).
5. **Stack and timing.** It is an activated ability, not a mana ability: it uses the
   stack, can be responded to (for example, the opponent exiles the target card from
   the graveyard), and can be activated at instant speed any time the controller has
   priority. Multiple activations require untapping between them. If the ability is
   countered, the cost remains paid and nothing is returned. The source leaving the
   battlefield does not stop the ability from resolving.

### Choices the seats must expose (H / B)

- **H:** which of the two costs to pay; which artifact creature card in the graveyard
  to return; when to activate.
- **B:** must choose between the same two costs using the same mana availability and
  target the same legal artifact creature card. The bot must not use a one-cost
  shortcut, ignore the tap, target a non-artifact or noncreature card, or recur a card
  from an opponent's graveyard.
- Neither seat may pay both costs, activate while tapped, or target a token.

### Edge cases

- Skeleton Shard is tapped: neither cost can be paid; no activation.
- Skeleton Shard is untapped but the chosen cost is unpayable: no activation.
- Skeleton Shard is animated and summoning sick: the `{T}` ability cannot be activated.
- Target is an artifact creature card: legal; return to hand.
- Target is an artifact only, or a creature only: illegal.
- Target is a token: illegal (not a card).
- Target is exiled from the graveyard in response: ability fizzles; cost stays paid.
- Target is returned to hand by another effect in response: fizzles.
- Target is a commander card: returns to hand; no command-zone replacement.
- Target's owner is another player: it goes to that player's hand (edge).
- Skeleton Shard is destroyed in response: the ability still resolves.
- Ability is countered: cost stays paid; nothing returned.
- Multiple activations: each requires an untap and a separate target.
- A double-faced card whose front face is an artifact creature: legal; use the front
  face's characteristics in the graveyard.
- A card that becomes an artifact creature only on the battlefield: in the graveyard
  it is not, so illegal.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` parses `{3}` and `{B}`; the zone model has a
  graveyard and a hand.
- **[partial]** `cardRules/recursion-power` is a name-gated template for "return target
  card from your graveyard to your hand" (Eternal Witness); it has no artifact-creature
  filter, no alternative cost and no tap.
- **[partial]** `parseCardEffects`/`getTargetingSpec` tag nothing for this card (it is
  an artifact, and the text says "to your hand", not "to its owner's hand").
- **[new]** Alternative-cost choice (exactly one of two cost bundles) for an activated
  ability.
- **[new]** Graveyard card targeting with the "artifact creature card" type query and
  the card-vs-token distinction.
- **[new]** Return-to-hand zone move and owner-destination handling.
- **[new]** Tap cost with the artifact/no-summoning-sickness rule (and animated-creature
  exception).

---

## 1127. Subversion

- **scryfall_id:** `50f1bca9-5831-4e8b-8920-f28ebb3ffb27`
- **Name:** Subversion (ULG 68, rare; Urza's Legacy)
- **Cost / CMC:** `{3}{B}{B}` / 5
- **Type line:** Enchantment
- **Colors / identity:** black / `B`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > At the beginning of your upkeep, each opponent loses 1 life. You gain life equal to the life lost this way.

### What must be implemented

1. **"At the beginning of your upkeep" trigger.** It triggers at the beginning of the
   upkeep step of the turn of the player who controls Subversion at that moment. It
   uses the stack and can be responded to or countered (Stifle).
   - It does not trigger when Subversion enters during an upkeep after the beginning
     of the upkeep has passed; it must be on the battlefield at the moment the upkeep
     begins.
   - If Subversion changes controller, "your upkeep" follows the new controller.
   - The trigger's controller is the player who controlled Subversion when it triggered;
     if control changes before resolution, the original controller still controls the
     trigger and is the "you" for the life gain.
   - Multiple Subversions each trigger separately.
2. **"Each opponent loses 1 life."**
   - In a two-player game, the one opponent. In multi-player, every opponent of the
     trigger's controller loses 1 life.
   - It is **loss of life, not damage** (official ruling 2004-10-04). Damage
     prevention, protection and damage-triggered abilities do not apply. Life-loss
     prevention/replacement effects ("you can't lose life", "if you would lose life,
     instead ...") do apply.
   - Each opponent's loss is a separate life-loss event, so each opponent's life-loss
     triggers fire (once each for 1).
   - A player who has left the game is not an opponent; skip them.
3. **"You gain life equal to the life lost this way."**
   - Compute the **actual total life lost** by all opponents due to this ability. If a
     player's life loss was prevented or replaced so that they lost 0, they contribute
     0. If a replacement changes the amount lost, count the amount actually lost.
   - The controller gains that total as a single life-gain event (not one event per
     opponent). If the total is 0, no life is gained and no life-gain event occurs.
   - "You can't gain life" prevents the gain; "if you would gain life, gain twice that
     much" replaces the amount; other life-gain replacements apply.
   - Life-gain triggers ("whenever you gain life") fire once for the single total.
   - The loss events happen first, then the gain; triggered abilities that care about
     the losses or the gain wait until the ability finishes resolving.
4. **Source liveness and control.** If Subversion leaves the battlefield before the
   trigger resolves, the ability still resolves. If the controller changes before
   resolution, the trigger's original controller is still the "you" and the "each
   opponent" set is relative to that controller.
5. **No choices.** The ability is mandatory and automatic.

### Choices the seats must expose (H / B)

- **H:** none (automatic). The only choices are normal play choices around the upkeep.
- **B:** none (automatic). The bot must use the same opponent set, the same life-loss
  events, the same actual-loss sum and the same life-gain pipeline; a direct
  `opponent.life -= 1; me.life += 1` shortcut is a parity bug because it skips
  prevention/replacement and multi-player scope.
- Neither seat may make the controller lose life, gain 0 when an opponent actually lost
  life, or gain before the losses are computed.

### Edge cases

- Two-player: one opponent loses 1; controller gains 1 (if the loss happened).
- Three opponents: each loses 1; controller gains 3 in one event.
- One opponent has "you can't lose life": that opponent loses 0; controller gains only
  from the other opponents.
- An opponent's life loss is replaced by another effect: count the actual loss.
- Controller has "you can't gain life": no gain; life-loss triggers still fire.
- Controller has a life-gain doubling replacement: gain twice the total.
- Controller has a life-gain trigger: fires once for the total.
- An opponent is at 0 life or has left the game: skip.
- Subversion enters during the upkeep after the beginning: no trigger this turn.
- Subversion is destroyed in response: the trigger still resolves.
- Control changes after the trigger: original controller gains; opponents are the
  original controller's opponents at trigger time.
- Two Subversions: two separate triggers. Each opponent loses 1 life per trigger (two
  separate loss events) and the controller gains, per trigger, 1 per opponent that
  actually lost life.
- Trigger countered (Stifle): no loss, no gain.
- A player has a replacement that turns life loss into something else: the "life lost
  this way" is the life actually lost (possibly 0).
- Damage prevention or protection does not apply to the loss of life.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` parses `{3}{B}{B}`; `cardRules/trigger-stack`
  can order multiple upkeep triggers APNAP but has no targets, control snapshots or
  life events.
- **[partial]** `parsePhaseTriggers` tags `upkeep` + `lose_life 1`, and the table's
  `executePhaseTriggers` subtracts that from the **human's own life**, which is the
  opposite of "each opponent loses"; there is no equal-to-loss gain.
- **[new]** Upkeep trigger with a control snapshot and a multi-player "each opponent"
  set.
- **[new]** Life-loss event engine with prevention/replacement and per-opponent events;
  life-gain event engine with "can't gain life", doubling and triggers.
- **[new]** Computed "life lost this way" total and a single gain event from that total.
- **[new]** Resolution ordering of losses before the gain, with triggered abilities
  waiting.

---

## 1128. Cemetery Recruitment

- **scryfall_id:** `34a80873-86d7-44a9-894b-65e8f77dd2ea`
- **Name:** Cemetery Recruitment (FDN 517, common; Foundations)
- **Cost / CMC:** `{1}{B}` / 2
- **Type line:** Sorcery
- **Colors / identity:** black / `B`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Return target creature card from your graveyard to your hand. If it's a Zombie card, draw a card.

### What must be implemented

1. **Sorcery timing and single target.** Cast only at sorcery timing (own main phase,
   own turn, empty stack) unless another effect grants flash. It uses the stack and can
   be countered. It targets one **creature card in the caster's graveyard**; the target
   is chosen at cast and rechecked at resolution.
2. **Full fizzle if the target is illegal.** The official ruling (2024-11-08) is
   explicit: if the target is illegal as the spell resolves, it does not resolve and
   none of its effects happen; the caster does **not** draw, even if the card was a
   Zombie card. There is no partial resolution for this single-target spell.
3. **Return to hand.** Move the target card from the graveyard to its owner's hand. It
   must be a card (not a token). A commander card goes to hand normally (no command-zone
   replacement). If the card's owner is another player (unusual), it goes to that
   player's hand.
4. **Conditional draw: "If it's a Zombie card, draw a card."**
   - After returning the card, check whether the card is a Zombie card. The check is a
     subtype/type query on the card, not on its name and not on the spell.
   - A card with the Zombie creature subtype is a Zombie card. A card with changeling is
     every creature type in all zones, including the graveyard, so it is a Zombie card.
     A double-faced card in the graveyard uses its front face's characteristics.
   - If it is a Zombie card, the caster draws one card as part of the same resolution.
     The draw is not a separate trigger. If the library is empty, the draw fails and
     the caster loses as a state-based action after the spell resolves; the return still
     happened.
   - If it is not a Zombie card, no draw.
   - Draw replacement effects apply. If the return itself is replaced so the card does
     not go to hand, the "if it's a Zombie card" check is still a characteristic check
     on that card; the card's type line is unchanged by the move.
5. **No other choices.** There is no "may"; the draw is mandatory if the condition is
   met.

### Choices the seats must expose (H / B)

- **H:** which creature card in the graveyard to target; whether returning it is worth
  it (the draw is not optional).
- **B:** must target only a legal creature card in its own graveyard, use the same
  Zombie-card check and the same draw event. The bot must not skip the draw when the
  card is a Zombie, draw when it is not, or draw when the target became illegal.
- Neither seat may target a noncreature card, a token, or a card in another player's
  graveyard.

### Edge cases

- Target is a Zombie creature card: return; draw.
- Target is a non-Zombie creature card: return; no draw.
- Target is a Zombie card with changeling: it is every creature type, so Zombie; draw.
- Target is a double-faced card: use the front face; if the front is a Zombie creature,
  draw.
- Target is a creature card that is a Zombie only on the battlefield (not in the
  graveyard): no draw.
- Target is removed from the graveyard in response: the spell fizzles; no draw, even if
  it was a Zombie.
- Target is a token: illegal (not a card).
- Target is a commander card: return to hand; no command-zone replacement.
- Target's owner is another player: the card goes to its owner's hand.
- The return is replaced (rare): handle the replacement; the Zombie check is on the
  card.
- Empty library: draw fails; lose after resolution; the return already happened.
- Spell countered: no return, no draw.
- Spell copied: the copy resolves separately with its own target and its own draw.
- The card is a Zombie and the draw triggers "whenever you draw": the trigger waits
  until the spell finishes resolving.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` parses `{1}{B}`; the zone model has graveyard
  and hand.
- **[partial]** `cardRules/recursion-power` is a name-gated template for graveyard-to-
  hand; it does not handle Cemetery Recruitment's creature-card restriction or the
  Zombie conditional.
- **[partial]** `parseCardEffects` tags `draw 1` unconditionally (ignoring the Zombie
  condition and the return); `getTargetingSpec` returns `null` because the text says
  "to your hand".
- **[new]** Graveyard card targeting (creature card only), with full-fizzle semantics.
- **[new]** Zombie-card type query in the graveyard, including changeling and DFC front
  face.
- **[new]** Conditional draw as part of the same resolution, with draw events and
  empty-library handling.
- **[new]** Return-to-hand zone move and owner destination.

---

## 1129. The Dalek Emperor

- **scryfall_id:** `e96e1793-cf1c-452d-9443-b0aad4475d50`
- **Name:** The Dalek Emperor (WHO 120, rare; Doctor Who)
- **Cost / CMC:** `{5}{B}{R}` / 7 (affinity reduces the generic portion)
- **Type line:** Legendary Artifact Creature — Dalek
- **Colors / identity:** black and red / `B,R`
- **P/T:** 6/6
- **Keywords (catalog):** Affinity
- **Oracle text:**

  > Affinity for Daleks (This spell costs {1} less to cast for each Dalek you control.)
  > Other Daleks you control have haste.
  > At the beginning of combat on your turn, each opponent faces a villainous choice — That player sacrifices a creature of their choice, or you create a 3/3 black Dalek artifact creature token with menace.

### What must be implemented

1. **Affinity for Daleks is a cost reduction, not a mana ability.**
   - While The Dalek Emperor is a spell on the stack, its total cost is reduced by `{1}`
     for each permanent with the Dalek subtype that its controller controls. Count at
     the moment the total cost is determined, as part of casting. The spell itself is
     not on the battlefield, so it does not count itself; other Daleks you control do,
     including tokens and a second Emperor.
   - The reduction applies to the **generic** portion only. `{5}` can be reduced to 0;
     the `{B}{R}` colored pips cannot be reduced or replaced. With five or more
     Daleks, the cost is `{B}{R}`; extra Daleks do not reduce it below that.
   - Cost reductions apply after additional costs (including commander tax). If the
     Emperor is a commander, its commander tax is generic and can be reduced by
     affinity.
   - Affinity does not apply if the spell is cast without paying its mana cost. Cost
     increases/reductions from other effects combine normally; only generic is
     affected by affinity.
   - This is not a triggered ability and uses no stack; the reduced cost is what is
     actually paid, and the spell's mana value remains 7.
2. **Legendary artifact creature.** Apply the legend rule as a state-based action: if a
   player controls two or more legendary permanents named The Dalek Emperor, that
   player chooses one to keep and the others go to their owners' graveyards. Its
   artifact type matters for artifact removal and artifact-specific effects; its
   creature type matters for creature removal and for "Dalek".
3. **"Other Daleks you control have haste."** A static ability in layer 6.
   - It applies to each other permanent with the Dalek subtype controlled by the
     Emperor's controller. It excludes The Dalek Emperor itself.
   - Haste removes summoning sickness for attacking and for `{T}` abilities. It applies
     to a Dalek that entered this turn, including the 3/3 token created by the trigger
     (the token is another Dalek).
   - If The Dalek Emperor leaves the battlefield, the grant ends; if a Dalek is still
     summoning sick and has not been under its controller's control since their turn
     began, it loses haste and cannot attack or use `{T}`. If it has already attacked,
     losing haste does not undo the attack.
   - Multiple Emperors each grant haste to the others; redundant.
4. **Beginning-of-combat trigger.**
   - "At the beginning of combat on your turn" triggers at the start of the beginning
     of combat step of each of the controller's turns, including additional combat
     phases. It uses the stack and can be responded to or countered (Stifle).
   - The trigger's controller is the player who controlled The Dalek Emperor when it
     triggered. If the Emperor leaves the battlefield before resolution, the ability
     still resolves; the "you" is the trigger's controller.
5. **Villainous choice.**
   - On resolution, **each opponent** faces the choice. Each opponent chooses one of
     the two options; the chosen option's actions are performed before the next
     opponent chooses, in turn order. Official ruling (2023-10-13): the first player in
     turn order makes their choice and the action is performed, then the next player
     does the same, and so on.
   - A player facing a villainous choice can always choose either option, even if one
     or both options are impossible. Official ruling (2023-10-13): a player who controls
     no creatures can still choose the sacrifice option, and nothing happens.
   - Option A: "That player sacrifices a creature of their choice." The choosing
     opponent chooses which of their own creatures to sacrifice. If they control no
     creatures, the choice is legal and nothing is sacrificed.
   - Option B: "you create a 3/3 black Dalek artifact creature token with menace." The
     controller of the trigger creates the token. If several opponents choose option B,
     the controller creates one token per such opponent, sequentially.
   - The choice belongs to the opponent, not to the Emperor's controller. The engine
     must route each choice to the opponent seat. A controller-side auto-choice is a
     rules bug; a bot that chooses the controller-favorable option for itself is a
     parity bug.
   - "You" and "each opponent" are relative to the trigger's controller, fixed when the
     trigger was put on the stack (control changes before resolution do not change the
     "you" of "you create").
6. **The token.** 3/3 black Dalek artifact creature token with menace.
   - Menace: it can't be blocked except by two or more creatures. Enforce in the
     blocking model; a single blocker is illegal.
   - It is an artifact creature and a Dalek, so the Emperor's "Other Daleks you control
     have haste" grants it haste if the Emperor is on the battlefield when it is
     created. The trigger resolves during the beginning of combat step, before declare
     attackers, so a hasted token can attack in that same combat.
   - It has summoning sickness if it lacks haste. It is black and an artifact for
     color/type queries.
   - It counts as a Dalek for affinity on later Dalek spells and for "other Daleks".
7. **No other abilities.** No flash, no ward, no ETB.

### Choices the seats must expose (H / B)

- **H:** whether to cast it and with how many Daleks (affinity); which creatures to
  attack/block with; if the human is an opponent facing the choice, which option to
  choose; if the human controls the Emperor, the human must not choose for opponents.
- **B:** when the bot controls the Emperor, it must offer each opponent (including the
  human) the choice and must not decide for them; when the bot is the opponent, it must
  choose one of the two options using its own legal evaluator (including choosing the
  sacrifice option when it has no creatures, which is legal and gives the controller no
  token). The bot must use the same affinity count, the same generic-only reduction,
  the same haste grant and the same token definition. It must not auto-sacrifice
  opponents' creatures or auto-create tokens without the opponent's choice.
- Neither seat may apply affinity to colored pips, count the Emperor itself while it is
  on the stack, grant haste to the Emperor itself, or let the controller choose for an
  opponent.

### Edge cases

- No other Daleks: cost is full `{5}{B}{R}` (7 mana); no reduction.
- One to four other Daleks: reduce `{5}` by that many; pay the rest.
- Five or more Daleks: pay `{B}{R}`; no further reduction.
- The Emperor is a commander with commander tax: the tax is generic and can be reduced
  by affinity.
- Cast without paying its mana cost: affinity does not apply; mana value 7.
- The Emperor is on the battlefield and you cast another Dalek: the Emperor counts for
  that spell's affinity.
- A Dalek token: counts for affinity and is a Dalek.
- Two Emperors: legend rule; each grants haste to the other before the legend rule is
  applied; the surviving one keeps its grant.
- The 3/3 token is created at the beginning of combat and the Emperor is still on the
  battlefield: the token has haste and can attack that combat.
- The Emperor left before the trigger resolves: the ability still resolves; the
  controller creates tokens on option B, but the token has no haste (no Emperor to
  grant it) and cannot attack that turn if summoning sick.
- The Emperor changed controller before resolution: the original controller is "you"
  and creates the tokens; the opponents are the original controller's opponents.
- Opponent controls no creatures: may still choose sacrifice; nothing is sacrificed;
  the controller gets no token from that opponent.
- Opponent chooses sacrifice: they choose which creature; if they control more than
  one, their choice, not the controller's.
- Several opponents: choices are sequential in turn order; a token created by an
  earlier choice enters before the next opponent chooses.
- Trigger countered (Stifle): no choices, no token, no sacrifice.
- Menace with one blocker: illegal; with two or more, legal.
- Menace plus "can block only one creature" or "must be blocked": apply the normal
  blocking restrictions; menace adds the two-or-more requirement.
- The token is exiled/destroyed: normal.
- The token counts as a Dalek for "other Daleks" (it is not the Emperor).
- Affinity and a cost increase: apply increases and reductions; affinity reduces only
  generic.
- The Emperor is an artifact creature: artifact removal and creature removal both work;
  "destroy target artifact" and "destroy target creature" can both target it.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` parses `{5}{B}{R}`; `cardHasKeyword` sees
  `Affinity`; zone/battlefield model; token creation exists for Treasure/Spirit
  Soldier only.
- **[partial]** `parseCardEffects` tags `create_token 1` unconditionally; the table
  would create the token on entry (the permanent-entry heuristic), not on the
  beginning-of-combat choice, and `buildTokenCard` cannot build a 3/3 black Dalek
  artifact creature with menace.
- **[new]** Affinity cost reduction: count Daleks you control, generic-only, floor at
  the colored pips, combined with commander tax.
- **[new]** Layer 6 haste grant to other Daleks, with the "other" exclusion and loss of
  grant when the source leaves.
- **[new]** Beginning-of-combat trigger with a control snapshot.
- **[new]** Villainous choice resolver: per-opponent choice, turn-order sequencing,
  impossible-option legality, and cross-seat choice routing (opponent chooses, not the
  controller).
- **[new]** Token definition/creation for a 3/3 black Dalek artifact creature with
  menace, and menace enforcement in the blocking model.
- **[new]** Legend rule and artifact/creature type interactions.

---

## 1130. Rabid Gnaw

- **scryfall_id:** `2f815bae-820a-49f6-8eed-46f658e7b6ff`
- **Name:** Rabid Gnaw (BLB 147, uncommon; Bloomburrow)
- **Cost / CMC:** `{1}{R}` / 2
- **Type line:** Instant
- **Colors / identity:** red / `R`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Target creature you control gets +1/+0 until end of turn. Then it deals damage equal to its power to target creature you don't control.

### What must be implemented

1. **Two targets, both chosen at cast.**
   - Target A: a creature the caster controls.
   - Target B: a creature the caster does **not** control.
   - They are necessarily different objects (different control). Both are chosen as the
     spell is cast; targeting is subject to hexproof/shroud/ward and protection from red
     (the spell is red). A's control requirement and B's "don't control" requirement are
     part of target legality and are rechecked at resolution.
   - The spell can be cast at instant speed and can be countered.
2. **Resolution is sequential: pump, then damage.**
   - First, A gets `+1/+0` until end of turn. This is a layer 7c continuous effect with
     a duration ending at the current turn's cleanup. It is not a counter, so it cannot
     be proliferated and does not trigger counter-placement effects.
   - Then, A deals damage equal to **its current power** to B. "Its power" is evaluated
     when the damage is dealt, after the `+1/+0` and after any other continuous effects,
     counters or pumps that apply at that moment. It is not the printed power and not
     the power at cast time.
   - If A's power is 0 or negative, it deals 0 damage. If A's power is a
     characteristic-defining value (`*`), use the current value; the existing
     `getEffectiveCreaturePower` returns 0 for `"*"`, which must be fixed for this
     card's rule to be correct.
3. **The damage source is A, not the spell.** This is load-bearing:
   - If A has deathtouch, any positive damage is lethal to B.
   - If A has lifelink, its controller gains life equal to the damage dealt.
   - If A has infect or wither, damage to a creature is dealt as that many `-1/-1`
     counters instead of marked damage.
   - Protection from A's color/quality prevents the damage (once targeting has
     happened). Damage prevention and replacement apply.
   - "Whenever a creature you control deals damage" and similar source-based triggers
     see A as the source; the spell is not the source.
   - It is not combat damage, so combat-damage-only triggers do not fire.
4. **Partial resolution.** The official ruling (2024-07-26) is explicit:
   - If A is a legal target but B is illegal as Rabid Gnaw resolves, A gets `+1/+0` but
     no damage is dealt.
   - If A is an illegal target but B is still legal, nothing happens (no pump, no
     damage).
   - If both targets are illegal, the spell does not resolve at all.
   - If the spell is countered, nothing happens.
5. **Pump duration and object identity.** The `+1/+0` lasts until end of turn on the
   object A. If A leaves the battlefield, the effect ends; if A returns, it is a new
   object and does not have the pump. If A stops being a creature after resolution, the
   pump remains on the permanent but is irrelevant until it becomes a creature again
   (and it still ends at end of turn).
6. **No other effects.** No draw, no life loss to the caster, no fight back.

### Choices the seats must expose (H / B)

- **H:** which creature you control (A) and which creature you don't control (B) to
  target; whether to pump a small creature or a large one; whether the damage is worth
  the risk of losing A later in the turn.
- **B:** must use the same two-target selection, the same control-relative legality,
  the same pump-then-damage order, the same power-at-resolution (including the
  `+1/+0`), and the same damage-source semantics. The bot must not deal printed-power
  damage, deal damage from the spell, skip the pump when B is illegal, or apply a
  direct `-power` life shortcut.
- Neither seat may pump A without a legal A, deal damage when A is illegal, or ignore
  deathtouch/lifelink/infect on A.

### Edge cases

- A is a 0-power creature: +1/+0 makes it 1; deals 1 damage.
- A has 0 power and the pump is somehow removed in response: damage is 0.
- A has negative power: deals 0 (damage cannot be negative).
- A has `*` power: use the current value; this needs a real CDA/power function.
- A has deathtouch: any positive damage is lethal to B.
- A has lifelink: the controller gains life equal to the damage.
- A has infect/wither: B gets `-1/-1` counters instead of marked damage; if B's
  toughness reaches 0, it dies as an SBA.
- A has trample: irrelevant to noncombat damage.
- B has protection from A's color: damage is prevented; the spell was already legal
  unless protection from red also blocked targeting.
- B has protection from red: it cannot be targeted by this red spell.
- B has hexproof (opponent's creature) or shroud: illegal target.
- B is indestructible: damage is marked, but B is not destroyed.
- A is removed in response: A is an illegal target; B legal; nothing happens.
- B is removed in response: A legal; A gets +1/+0; no damage.
- Both removed: the spell does not resolve.
- A changes controller in response: A is no longer "a creature you control" and is an
  illegal target; if B is legal, nothing happens.
- B changes controller to the caster in response: B is no longer "a creature you don't
  control" and is an illegal target; A still gets +1/+0 (per the ruling pattern: A
  legal, B illegal).
- A stops being a creature in response (e.g., becomes an artifact): A is an illegal
  target; B legal; nothing happens.
- B stops being a creature: illegal target; A gets +1/+0 only.
- A is a token: legal; pump and damage work; if it leaves, the pump ends.
- B is a token: legal; damage; may die and cease to exist.
- The spell is copied: the copy resolves with its own targets and its own pump/damage.
- Damage is prevented: no damage; the pump still happened.
- A has double strike/trample: irrelevant to this noncombat damage.
- A's power changes after the pump (another instant): use the final power at the moment
  the damage is dealt.
- A is destroyed before the spell resolves: A is an illegal target; the spell resolves
  because B is still legal, but nothing happens — no pump and no damage.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` parses `{1}{R}`; `isInstantSpeed` classifies
  it as an instant; `parseCardEffects`/`getTargetingSpec` tag nothing (no numeric
  damage, no return clause), so the table cannot resolve it.
- **[partial]** `getEffectiveCreaturePower(card, counters)` adds one numeric counter
  and returns 0 for `"*"`; it is not a layer/power-at-resolution function.
- **[new]** Two-target spell with control-relative target legality ("you control" /
  "you don't control") rechecked at resolution and per-target partial resolution.
- **[new]** Layer 7c `+1/+0 until end of turn` with a cleanup-step duration.
- **[new]** Power-at-resolution evaluation after continuous effects and counters.
- **[new]** Noncombat damage dealt by a permanent source, with deathtouch, lifelink,
  infect/wither, prevention, protection and damage triggers.
- **[new]** Targeting by spell color (protection from red), hexproof/shroud/ward.

---

## Cross-cutting notes for this slice

- **The table's "ETB = parseCardEffects" heuristic is wrong for most of this slice.**
  `Show.tsx` applies `parseCardEffects` to an entering permanent as if those tags were
  an enters-the-battlefield effect. For these rows that means, among others: Fathom
  Feeder would draw a card on entry (its draw is an activated ability); Coliseum
  Behemoth would draw a card and log a destroy on entry (both modes, no choice);
  Subversion would make the caster lose 1 life on entry (its effect is an upkeep trigger
  against each opponent); The Dalek Emperor would create a token on entry (its token is
  a beginning-of-combat villainous-choice result); and Starbreach Whale would surveil
  on entry through the heuristic rather than as a real ETB trigger. These are not
  approximations of the right behavior; they are different behavior. The shared
  triggered-ability engine must replace the heuristic before any of these cards is
  treated as playable.
- **Subversion is actively mis-resolved by the existing upkeep path.**
  `parsePhaseTriggers` tags it as `lose_life 1`, and `executePhaseTriggers` subtracts
  that from the human's own life total. The card requires each opponent to lose 1 and
  the controller to gain the actual total. A bot that does `life += 1` per opponent is
  the same parity bug in the other seat.
- **No modal engine exists.** Blinding Beam and Coliseum Behemoth cannot be represented
  by the current taggers: Blinding Beam gets no tags at all, and Coliseum Behemoth gets
  both modes. Entwine and "choose one" need one shared resolver, including per-mode
  targets and partial fizzle. A bot-only "pick the best mode" shortcut is not
  acceptable.
- **Cost handling is missing in both directions.** Blinding Beam needs an additional
  cost (entwine); Starbreach Whale needs an alternative cost (warp); Skeleton Shard
  needs two alternative activation costs; The Dalek Emperor needs a generic-only cost
  reduction (affinity) that combines with commander tax. `parseManaCostDetailed` /
  `spendMana` only handle a printed cost. Any bot that ignores one of these costs is
  playing a different card.
- **Graveyard and exile are not first-class in the Rust engine.** Cemetery Recruitment
  and Skeleton Shard need graveyard card targets and return-to-hand; Fathom Feeder and
  Starbreach Whale need face-up exile and top-of-library movement. The Rust engine has
  only hand/library/battlefield and no graveyard or exile, so all ten rows in this slice
  (including these four) are `Unsupported` there today. The table has the zones but no
  general zone-move or card-target engine.
- **Combat is the largest shared gap.** Starbreach Whale (flying), Coliseum Behemoth
  (trample), Fathom Feeder (deathtouch/ingest) and The Dalek Emperor (haste/menace)
  all need a real blocking model, damage assignment and attack targets. The table is
  attack-only with one opponent target and no declared blockers; the bot has a
  heuristic `defendAgainst` that does not retain blocker identity. A bot-only flying,
  trample or menace approximation would be a parity bug.
- **Villainous choice is a cross-seat primitive.** The Dalek Emperor's choice belongs
  to each opponent, not to the controller, and the 2023-10-13 rulings fix the turn-order
  sequencing and the legality of choosing an impossible option. The engine must route
  the choice to the opponent seat (human or bot) and must not let the controller decide.
- **Commander identity is not catalog data.** Command Mine needs the acting seat's
  commander identity; `chosen-mana` already takes it as an input for Arcane Signet but
  is name-gated and one-mana-only. A bot that assumes all five colors or the color of
  its deck is a parity bug.
- **Special-format rows.** Command Mine is an Unknown Event card with no Scryfall
  rulings; Starbreach Whale's Warp is a 2025 mechanic; The Dalek Emperor's villainous
  choice is a Doctor Who Commander mechanic. A format-legality flag may keep them out
  of ordinary games, but if they are dealt in they must behave as described. The audit
  does not count as implementation, and none of these ten rows should be promoted to
  `verified` until the shared primitives exist and behavioral tests cover both seats.
