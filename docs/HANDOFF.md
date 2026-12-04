# Handoff — card implementation loop

Snapshot: 2026-12-04. This replaces any memory of the previous sessions; everything a new
agent needs to continue the card work is here or in the linked files.

## 1. Current state

Run `node database/card-rules/check-coverage.mjs` for live totals; the ledger is the
source of truth. At the 2026-12-04 snapshot the ledger held **3,291 implemented**, **952
audited**, **29,827 pending**, 0 verified and 0 complete batches. That is about 9.6% of the
34,070 printings; the rest are blocked by the mechanics listed in section 6.

Primitives built in this stretch, each with a focused test in `tests/`:
- Flashback (`engine_flashback.rs`): cast from graveyard, exiled after. Casting from hand keeps
  the flashback wrapper into the graveyard.
- X counters (`engine_xcounters.rs`): any `{X}` creature is castable for any affordable X and
  enters with X counters (`Ability::EntersWithXCounters`).
- Creature kicker (`engine_kicker.rs`): `Ability::Kicker { cost, counters }` and
  `Ability::KickedTriggered { when, effect }` for "enters, if it was kicked" triggers.
- Leaves-the-battlefield (`engine_leaves_battlefield.rs`): `Trigger::LeavesBattlefield`,
  queued from a watch in `apply` that covers every removal path.

Yields per 20-candidate worker slice are low even for built primitives (about 0 to 10). The
leave-trigger wave returned 6 cards from 100 candidates. Most candidates need a second
unmodelled mechanic (evoke, convoke, champion, ward on non-creatures, multi-target).

Ranked-pool waves (`pick-batch.mjs --pool=all --type='^(Instant|Sorcery)$' --slice=k`) gave the
bulk of recent progress: waves 23 and 24 added about 90 cards. Yield falls with depth: waves 26
and 28 (slices 13 to 20) added 0 to 4 cards per wave. The expressible instants and sorceries
near the top are used up, so the next gains need the engine primitives listed in this file. The
most common skip reasons in those reports: modal "choose one" with an unsupported mode, "any
number of targets", "toughness N or greater" target filters, afterlife, rebound, retrace,
convoke, cipher, madness, mayhem, and "put on top of library".

Built in wave 35: the dig (`Effect::Dig`, `DigFilter`), covering "look at the top N, one card
matching a filter to hand, the rest on the bottom". It yielded only 2 cards. Most "look at the
top" printings are scry or surveil, or send the rest to the graveyard, or add riders. The
candidate count of 200 to 330 overstated the pool; count by the exact shape before planning.

Earlier note (kept for context): "look at the top N cards" (dig). Roughly 200 to 330 open
instants and sorceries mention it. The engine already has the decision flow for this: `PendingChoice` holds the
frozen top-first `cards`, and each card is decided with a `keep` flag (scry and surveil use it).
A dig effect would add a `ChoiceKind` whose decision puts the chosen card into hand, and sends
the rest to the bottom, in the same way. Read `apply_choice` near `PendingChoice` first.
Design for the dig: `begin_scry_or_surveil` (the frozen top-first `cards`) and
`resolve_topdeck_choice` (accept/decline) are the model. For a dig, accept moves the card into
the caster's hand, and decline moves it to the bottom (`library.insert(0, ..)`). A filtered dig
("put a creature card into your hand") should offer accept only for cards that pass the filter,
gated in the legal-action list for pending choices. Keep the first version to "any card" plus
one filter kind (creature or land), and add more only when a worker needs them.

Built in wave 29: `Effect::PutOnLibraryTop` (permanents only). Still open for it: graveyard cards
as targets (for example False Mourning), and "top or bottom" choices. Wave 29 added 12 cards.

Correction: multi-effect spells are not an engine gap. `CompoundSpell` already exists, and waves
after 21 used it with ordinary target kinds. An earlier single-effect rule for workers excluded
most candidates for no engine reason. Only `Ability::UpToOneTarget` is still single-effect.

Built but not yet unlocking anything: `Ability::UpToOneTarget` wraps single-effect spells only.
The open pool of 123 "up to one target" instants and sorceries has no single-effect spell that
the DSL can express, so waves 15 and 16 returned 0 cards. The next step is compound spells:
the wrapper must skip only the targeted effect when its target is absent, and it must accept
`CompoundSpell`. Read the wave-16 reports before reattempting.
`pick-batch.mjs` takes `--type='^(Instant|Sorcery)$'` to filter by type line.

Sagas are built (`Ability::Chapter`, `TriggerEvent::Chapter`; chapter I on entry, later chapters
at the controller's turn start, sacrifice after the last chapter; lore counter in `plus_one`),
covered by `tests/engine_saga.rs`. Waves 17 returned 0 cards: the plain saga chapters need
read-ahead, monarch, dynamic amounts, optional or restricted targets, and token copies. Those
are the next blockers, and they are the same ones that block the up-to-one-target spells.

- `cargo test` passes (83 engine tests plus the mechanic suites: protection, cycling,
  vehicles, amounts, costs, flash, scry, planeswalkers when merged), `cargo clippy
  --all-targets -- -D warnings` is clean, and `cargo fmt --check` is clean.
- The repo sets `build.build-dir` in `.cargo/config.toml`, which **overrides**
  `CARGO_TARGET_DIR`. To isolate a build, pass
  `--config build.build-dir="<absolute path>"` on every cargo invocation.
- The card library is split into seven card-type files. Add new cards to the matching
  type file; do not create numbered wave files.
- Card **pools** live in the (untracked) `.card-pools/` directory and are generated by
  `node database/card-rules/generators/pool.mjs`. Each JSON entry is one rules identity with
  Oracle text, cost, type line, status and primitive classes. Workers take disjoint class
  pools and never re-derive candidates by hand.

## 2. Engine architecture and the data-driven card layer

- `src/game/mod.rs` — the deterministic rules core: `CardDefinition`, `Game`, `Player`,
  `CardObject`, `Command`, `Event`, `StackSpell`/`StackTrigger`, `Cost`, `Keywords`,
  `Target`/`TargetKind`, `SpellEffect`, `TriggeredEffect`, `ActivatedEffect`, `Amount`,
  `Condition`, plus `apply`, `legal_actions`, `view_for`, `apply_at_revision` and
  `choose_bot_action`.
- `src/game/cards/mod.rs` — the data layer: `CardDef { rules_id, name, cost, kind, keywords,
  abilities }` with `Kind`, `Ability`, `Effect`, `Trigger`, `Keyword`. `CardDef::runtime()`
  converts data into a `CardDefinition`; if any part of the card needs a primitive the engine
  does not have it returns `None`, so cards fail closed and are never partially executed.
- `src/game/cards/library/` — card data split by card type: `creatures.rs`, `spells.rs`,
  `artifacts.rs`, `equipment.rs`, `auras.rs`, `enchantments.rs`, `lands.rs`. `mod.rs` builds
  the `INDEX` used by `from_library`.
- `src/services/authoritative_games.rs` and `src/http/handlers/authoritative_games.rs` —
  compare-and-update persistence and the seat-scoped HTTP boundary.

A card is usually a single data line:

```rust
CardDef::creature("scryfall-id", "Name", "{2}{G}", 3, 3, &[Keyword::Trample], &[
    Ability::Triggered { when: Trigger::EntersBattlefield, effect: &[Effect::GainLife(1)] },
])
```

State shape is versioned (`schema_version = 4`). New fields on serialized structs use
`#[serde(default)]`; changing existing meanings requires a schema bump.

## 3. Mechanics already built

All engine code is in `src/game/mod.rs` unless noted; the data-side enums are in
`src/game/cards/mod.rs`.

- **Mana and lands** — basic lands, nonbasic `Land { colors, enters_tapped, triggers }`,
  tapping for one chosen color, three-or-more-color lands, ETB triggers on land entry.
- **Casting** — creatures, artifacts, equipment, auras, modal spells (`CastModal`), compound
  spells resolving several effects in order (`CompoundSpell`), counterspells, flash timing.
- **Hybrid/phyrexian/kicker/additional costs** — `Cost` carries hybrid `{W/U}`, twobrid
  `{2/W}`, phyrexian `{W/P}`, colorless `{C}`, X, and cast keywords. `SpellWithCosts` covers
  kicker bonuses and additional costs (discard, sacrifice a creature, pay life). Payment
  planning is deterministic and life payment fires the life-loss watchers.
- **Dynamic amounts and conditions** — `Amount` (`Fixed`, `X`, `CountControlled`,
  `CountControlledOther`, `CountOpponentControlled`, `YourLife`, `OpponentLife`,
  `CardsInYourHand`, `CardsInYourGraveyard`, `TargetPower`, `SourcePower`) and `Condition`
  (`YouControl`, `OpponentControls`, `YourLifeAtLeast/AtMost`, `CardsInYourGraveyardAtLeast`,
  `ItIsYourTurn`, `SourceTapped/Untapped`). `Effect::Conditional`, `Ability::TriggeredIf`
  (intervening-if) and `Ability::StaticBonus` (conditional and per-count anthems) are wired.
- **Combat keywords** — flying, reach, trample, first/double strike, vigilance, haste,
  deathtouch, lifelink, menace, defender, indestructible, shroud, hexproof, can't block,
  can't be blocked, protection from a color/creatures/artifacts, ward. Shroud/hexproof and
  protection are enforced by caster-aware `can_target`/`legal_targets_for`; temporary grants
  reset at end of turn.
- **Vehicles and crew** — `CardDefinition::Vehicle { power, toughness, crew }`,
  `Command::Crew { vehicle, crew }`; a crewed Vehicle is an artifact creature until end of
  turn, uses its own P/T, attacks/blocks and dies to lethal damage.
- **Cycling** — `Ability::Cycling { cost }` and `Ability::LandCycling { cost }` are hand-only
  abilities. `Command::Cycle` discards the card, draws or searches a basic land, and fires
  `YouDiscard`/`YouCycle` watchers. `CardDefinition::Cycling { inner, .. }` keeps the normal
  card usable once cast.
- **Counters** — `plus_one` on objects, `enters_with_counters`, `AddCounterSelf`,
  `SpellEffect::AddCounter`, `TriggeredEffect::AddCounterEachOther`.
- **Static effects** — `static_anthem`, `static_keywords`, `static_include_self`, plus
  conditional/per-count `StaticBonus`. Auras and equipment contribute pump/keywords through
  `creature_stats`; auras die with their host.
- **Activation costs** — `ActivatedAbility` supports `sacrifice`, `discard`, `sacrifice_other`
  and combinations; `Command::Activate` carries the choices and legal actions enumerate them.
- **Counterspells** — `SpellEffect::CounterUnlessPays`, `ChoiceKind::PayCounter`, and typed
  spell-target filters. Ward reuses this path.
- **Graveyard/exile** — return to hand/battlefield, flicker (`ExileThenReturn`), O-Ring-style
  `ExileTargetUntilLeaves`, `ReturnExileToHand`, `ExileGraveyard`.
- **Mill, tutors, scry, surveil** — `Mill { count, scope }`, `SearchLibrary { count, filter }`,
  `Scry`/`Surveil` N with one-at-a-time topdeck choices.
- **Triggers** — ETB, dies, attacks, upkeep/end step/beginning of combat/each-upkeep,
  landfall, spell-cast (typed), combat damage, another-creature enters/dies, life gain/loss,
  artifact/enchantment entry, you draw/discard/cycle, global watchers. Trigger resolution
  supports targets and `settle_trigger_priority`.
- **Planeswalkers** — `CardDefinition::Planeswalker { loyalty, abilities }`,
  `Kind::Planeswalker`, `Ability::Loyalty`, `Command::ActivateLoyalty` and
  `TriggeredEffect::Loyalty`. Loyalty abilities go on the stack, are once-per-turn, enter
  with the printed loyalty, take damage as loyalty loss, and die at zero loyalty.
- **Tokens** — creature, Treasure, Clue, Food, artifact tokens, token copies.
- **Discard** — scopes, `pending_discards`, `Command::Discard`, discard-cost abilities.
- **Bot and views** — `choose_bot_action` and `view_for` (hidden-info projection).
- **Game over** — life `<= 0` or drawing from an empty library ends the game.

- **Flashback** (`Ability::Flashback { cost }`, `CardDefinition::Flashback`): a card cast from
  hand keeps the wrapper through the stack into the graveyard, where `CastFlashback` offers it
  for the flashback cost. A flashback cast is exiled instead of going to the graveyard. Only
  instants and sorceries qualify.
- **X counters** (`Ability::EntersWithXCounters`, `CardDefinition::XCounters`): a creature with
  `{X}` in its cost is offered for every affordable X, and enters with the X paid. Only one
  `{X}` per cost is supported; `{X}{X}` costs and artifact creatures are not.

## 4. Workflow

- **Catalog**: `storage/app/database.sqlite`, table `cards` (34,070 printings).
- **Ledger**: `database/card-rules/coverage.csv` — one row per printing with status
  `pending → audited → implemented → verified`. Batches are 100 cards, sliced 10×10;
  audit notes live in `database/card-rules/audits/`.
- **Pools**: `node database/card-rules/generators/pool.mjs` writes one JSON pool per engine
  primitive class into `.card-pools/`. Use `--class=<name>` to inspect one class. Entries
  include `oracle_text`, so a worker can decide exact fit without a database query.
- **Adding cards**:
  1. Pick a class pool and entries whose entire Oracle text fits the DSL in
     `database/card-rules/generators/card-dsl.md`. Never approximate.
  2. Append `CardDef` entries to the matching type file.
  3. `cargo test --test cards_library` — the generic harness plays every card.
  4. `node database/card-rules/generators/mark-implemented.mjs` promotes every id found in
     library files; `node database/card-rules/check-coverage.mjs` prints totals.
  5. `cargo fmt`, `cargo clippy --all-targets -- -D warnings`, full `cargo test`.
- **Parallel workers (current protocol, wave 6 on)**: the session is the supervisor. Workers
  are DeepSeek v4.1 Flash subagents (`ocx-deepseek-v4-1-flash`, `isolation: "worktree"`).
  - **Workers never run cargo.** Each worker first runs `git reset --hard <main sha>` in its
    worktree, then `node database/card-rules/generators/pick-batch.mjs --pool=<P> --slice=<k>
    --size=20` to get 20 open printings with their Oracle text. It implements up to 10 that
    the DSL expresses exactly, runs `rustfmt --edition 2024` on the files it changed, commits
    to its branch, and replies in six lines. Cargo per worker meant ten cold dependency
    builds at once, which made the old protocol slow.
  - **Supervisor integrates a batch in one pass:**
    1. `node database/card-rules/generators/integrate-wave.mjs <branch> [<branch> ...]`
       merges library files by rules id and applies everything else as a three-way patch.
       Nothing is committed yet.
    2. `cargo fmt`, then `cargo test --test cards_library`. Pass
       `--target-dir C:/Users/Chari/AppData/Local/Temp/cargo-target-mtg-main` if a dev-server
       `target/debug/app.exe` lock is present.
    3. If the harness reports failing cards, remove them from the library (the harness lists
       every failure in one run), then rerun.
    4. `node database/card-rules/generators/mark-implemented.mjs`, then commit once.
  - Slices are 20 open rows, claimed by pool and slice index, so parallel workers do not
    overlap. Duplicate ids across slices are dropped by the rules-id merge.
  - Workers may add a small reusable engine primitive only when the supervisor asks, with a
    focused test. They must not edit `coverage.csv` or `docs/HANDOFF.md`.
  - `generate-simple.mjs` adds every vanilla creature and keyword-only creature in the
    catalog without a model. Only 160 remained after earlier waves, so it is a finisher, not
    a pipeline.
- **Batch gate**: `node database/card-rules/check-coverage.mjs <batch>`; no argument prints
  totals. No batch is complete yet (verification is the separate open workstream).

## 5. The rule

Add cards first. When a card needs a mechanic the engine does not have, add that mechanic
once, to `src/game/mod.rs` plus a small data-side enum in `src/game/cards/mod.rs`, with a
reusable effect/target/trigger — never a bespoke Rust function per card. Keep unknown
primitives unsupported so cards fail closed. After every engine change, add a focused test
under `tests/`; after every data change, the generic harness is the coverage gate.

## 6. Known issues and what comes next

Known gaps and risks:
- `verified` is always 0: the independent-review workflow (`verify-card.mjs`) exists but has
  not been run. Promotion to `verified` requires a reviewer name and test evidence.
- No battles, dungeons, stickers, or planeswalker static/emblem effects. Loyalty abilities
  are supported; planeswalker-specific triggered abilities are not modelled yet.
- No replacement effects, copy-spell effects, extra turns/combat steps, or full layer system.
  Static bonuses are additive; type-changing and control-layer interactions are limited.
- Creature subtypes are not modelled, so "for each Elf", "another Goblin", tribal pumps and
  subtype-restricted tutors cannot be expressed.
- No general modal triggers, "choose a color/type" choices, or reveal-and-choose effects.
- Life payment, kicked costs and additional costs are implemented for spells; cost
  modifiers (reductions/increases) are not.
- Auras: creature and land auras only; land auras grant one `{T}` ability; no land-type
  changing or aura-granted mana/life-costed abilities.
- The legacy tabletop remains client-owned; do not add rules there.

Next engine primitives, ranked by how many open printings each would unlock on its own
(every other sentence already implemented). Counted with a scan of the open catalog on
2026-12-04; the counts for type-based mechanics such as sagas are estimates:

- Creature kicker is built (single kicker cost, `Ability::Kicker`, `CastKicked`), including
  kicked enter triggers (`Ability::KickedTriggered`). Still open: multikicker, two-cost
  "and/or" kickers, and kicked non-creature permanents.
- Sagas (chapter abilities, lore counters, sacrifice after the last chapter): about 250 saga
  printings. Needs a precombat-main trigger; check `TriggerEvent` first.
- Leaves-the-battlefield triggers: built for a permanent's own leave. Still open: "whenever
  another creature leaves", and evoke, convoke, champion, and ward on non-creatures, which
  block many leave-trigger cards.
- Convoke: about 46. Infect/toxic: about 50. Proliferate: about 39. Cascade: about 31.
- Morph, megamorph and manifest: about 74 (face-down state). Madness: about 23.
- "Activate only once each turn": about 20. Escape: about 8 alone, and it can reuse the
  graveyard cast path that flashback added.
- Two-X costs (`{X}{X}`, Walking Ballista, Marketback Walker) and artifact creatures with
  X counters.

Mechanics the DSL already expresses can be aimed at with
`pick-batch.mjs --pool=all --contains=<regex>`, ranked by known coverage. Good targets
include cycling, Clue/Investigate, Treasure/Food, surveil, mill, equip, crew, fixed
"enters with N counters", modal spells, and the flashback and X-counter wording above.

The remaining catalog is also dominated by conditions, replacement effects, copy and control,
multi-target text, and mechanics the engine still lacks (subtypes, cost reduction, type-changing
layers). About 300 ledger rows are non-deck objects (planes, schemes, emblems, stickers,
dungeons, vanguard, conspiracy, phenomena, battles, heroes). They have no "not applicable"
status, so they count as pending and cannot reach implemented.

## 7. Commands

```powershell
cargo test
cargo test --test cards_library
cargo clippy --all-targets -- -D warnings
cargo fmt
node database/card-rules/check-coverage.mjs
node database/card-rules/generators/mark-implemented.mjs
node database/card-rules/generators/pool.mjs
```

If the dev server is running or another worktree is building, pass
`--config build.build-dir="C:/Users/Chari/AppData/Local/Temp/cargo-build-mtg-<name>"` to
every cargo command (the repo's `build.build-dir` overrides `CARGO_TARGET_DIR`).
