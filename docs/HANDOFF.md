# Handoff — card implementation loop

Snapshot: 2026-12-03. This replaces any memory of the previous sessions; everything a new
agent needs to continue the card work is here or in the linked files.

## 1. Current state

| Ledger status | Count |
| --- | --- |
| implemented | **2,131** |
| audited | **1,012** |
| pending | **30,927** |
| verified | **0** |
| complete batches | **0** (of 341) |

- `cargo test` passes: 61 engine tests, 2 card-library harness tests, 5 lib tests, 3 HTTP
  tests and 4 other tests (profile) plus the welcome test.
- `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` are clean.
- If the dev server is running, a normal `cargo test` cannot replace the locked
  `target/debug/app.exe`. Use an isolated target dir for every cargo call:
  `$env:CARGO_TARGET_DIR='C:\Users\Chari\AppData\Local\Temp\cargo-target-mtg'`.
- The live numbers above come from `node database/card-rules/check-coverage.mjs`; treat the
  ledger file as the source of truth, not this document.

## 2. Engine architecture and the data-driven card layer

- `src/game/mod.rs` — the deterministic rules core: `CardDefinition`, `Game`, `Player`,
  `CardObject`, `Command`, `Event`, `StackSpell`/`StackTrigger`, `Cost`, `Keywords`,
  `Target`/`TargetKind`, `SpellEffect`, `TriggeredEffect`, `ActivatedEffect`, plus
  `apply`, `legal_actions`, `view_for`, `apply_at_revision` and `choose_bot_action`.
- `src/game/cards/mod.rs` — the data layer: `CardDef { rules_id, name, cost, kind, keywords,
  abilities }` with `Kind`, `Ability`, `Effect`, `Trigger`, `Keyword`. `CardDef::runtime()`
  converts data into a `CardDefinition`; if any part of the card needs a primitive the engine
  does not have it returns `None`, so cards fail closed and are never partially executed.
- `src/game/cards/library/` — one file per wave. `mod.rs` lists them in `all()` and builds
  the `INDEX` used by `from_library`. `basics/mana/etb/vanilla` are early groups;
  `wave_01…wave_70` are older manual tranches; `wave_101…wave_150` are generated or
  delegated waves. `wave_141…wave_150` added land auras, non-aura enchantment statics,
  optional "you may" triggers, basic-typed lands, and dies/graveyard recursion.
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
  spells resolving several effects in order (`CompoundSpell`), counterspells. The priority
  player may cast a counter while a spell is on the stack; `Target::StackSpell` targets a
  spell and removal goes to its controller's graveyard (`Event::SpellCountered`).
- **Combat keywords** — flying, reach, trample, first/double strike, vigilance, haste,
  deathtouch, lifelink, menace, defender, indestructible, shroud, hexproof, can't block
  (`CANT_BLOCK`), can't be blocked (`CANT_BE_BLOCKED`). Shroud/hexproof are enforced by
  caster-aware `can_target`/`legal_targets_for`; the grant bits are cleared at end of turn.
- **Counters** — `plus_one` on objects, `enters_with_counters`, `AddCounterSelf`,
  `SpellEffect::AddCounter` (targeted), `TriggeredEffect::AddCounterEachOther`.
- **Static effects** — `static_anthem`, `static_keywords`, `static_include_self`; auras and
  equipment contribute pump/keywords through `creature_stats`. Auras die with their host;
  equipment stays and uses `ActivatedEffect::AttachSelf` for the equip ability.
- **Non-aura enchantments** — `CardDefinition::Enchantment` carries the same static
  anthem/keywords fields as a creature plus its own triggers. `creature_stats` applies
  static bonuses from every permanent its controller controls (creatures and enchantments).
- **Land auras** — `Ability::LandAura` produces a `CardDefinition::Aura` with
  `AuraTarget::Land`, an optional ETB trigger, and a `{T}` activated ability granted to the
  enchanted land. `Game::activated_abilities_for` merges a permanent's own abilities with
  those granted by attached auras, and `Command::Activate` indexes that merged list.
- **Optional "you may" triggers** — `Effect::May(SpellEffect)` and `Effect::MayGainLife(N)`
  become `TriggeredEffect::MaySpell`/`MayGainLife`. The target (if any) is chosen when the
  trigger goes on the stack; resolution pushes a `PendingChoice` whose accept answer applies
  the effect. Existing `MayDraw`/`MaySearchBasicLand`/`MayTapTarget` work the same way.
- **Trigger sources** — `definition_triggers` serves creatures, artifacts, equipment, auras,
  enchantments and lands, so ETB/upkeep/landfall/watcher triggers work on non-creature
  permanents too.
- **Death and destroy** — `destroy_permanent` and `send_permanent_to_graveyard` route destroy,
  sacrifice and combat deaths through one path that queues `Dies` triggers and watcher
  triggers, then cleans up orphaned auras. `SpellEffect::Destroy` now fires dies triggers.
- **Triggers** — `TriggerEvent::{EntersBattlefield, Dies, Attacks, Upkeep, Landfall,
  SpellCast, CombatDamage, AnotherCreatureEnters, AnotherCreatureDies, YouGainLife}`.
  Watchers are queued by `queue_watchers`; life gain always routes through `gain_life` so
  lifegain watchers fire. Trigger resolution supports targets: `StackTrigger.target`,
  `Command::TargetTrigger`, and `settle_trigger_priority` (gives priority to the trigger's
  controller and drops triggers with no legal target). Trigger effects include targeted
  `Spell(SpellEffect)` fallback, `PumpAndGrant`, `Drain`, `DrainTarget`, `DrawThenDiscard`,
  `DrawAndLoseLife`, `EachOpponentLoses`, `EachPlayerLoses`, `EachPlayerDraws`, `Discard`,
  token creation, and optional `MayDraw`/`MaySearchBasicLand`/`MayTapTarget`.
- **Targets** — `Any, Creature, Player, Permanent, Artifact, Enchantment, Land,
  ArtifactOrEnchantment, CreaturePowerAtLeast, FlyingCreature, TappedCreature,
  GraveyardCard, GraveyardPermanentCard, GraveyardCreatureCard, GraveyardArtifactCard,
  GraveyardInstantOrSorceryCard, Spell, Opponent, CreatureYouControl,
  CreatureOpponentControls`.
- **Spell effects** — damage, destroy, pump, bounce, tap/untap, draw, target-player
  draw/life, land search, creature tokens, mass damage/pump, tokens (creature, Treasure,
  Clue, Food), compound spells, counterspell, graveyard return, targeted counters, can't
  block/be blocked, draw-then-discard.
- **Discard** — `DiscardScope`, `TargetKind::Opponent`, `Player.pending_discards`, and
  `Command::Discard`: after an effect resolves, the affected player gets priority and must
  choose cards; empty hands clear automatically.
- **Optional "may" effects** — `PendingChoice { player, kind }` with `ChoiceKind::{Draw,
  SearchBasicLand, Tap}` in `Game.pending_choices`; `Command::AnswerChoice { accept }`
  answers it. Bots and the harness always accept.
- **Graveyard** — `Target::GraveyardCard` with type filters; `ReturnGraveyardToHand` moves
  the chosen card to its controller's hand.
- **Bot and views** — `choose_bot_action` (answers choices, discards, targets, attacks,
  plays simple cards) and `view_for` (hidden-info projection).

## 4. Workflow

- **Catalog**: `storage/app/database.sqlite`, table `cards` (34,070 printings; columns used:
  `scryfall_id, name, mana_cost, type_line, oracle_text, keywords, power, toughness`).
- **Ledger**: `database/card-rules/coverage.csv` — one row per printing with status
  `pending → audited → implemented → verified`. Batches are 100 cards, sliced 10×10;
  audit notes live in `database/card-rules/audits/`.
- **Generators**: `database/card-rules/generators/` (copies of the working scripts).
  Each `make-dsl-*.mjs` scans the catalog, skips ids already present in any other wave
  file (except its own outputs), and writes one or more `wave_NNN.rs` files. They are plain
  Node scripts run from the repo root; `root` is hardcoded to `C:/dev/pessoal/mtg`.
  `card-dsl.md` is the current DSL reference; `templates-triggers.mjs` and the `count-*.mjs`
  scripts produce frequency rankings used to decide the next mechanic.
- **Running a wave**:
  1. `node database/card-rules/generators/make-dsl-<group>.mjs`
  2. Wire every new file in `src/game/cards/library/mod.rs` (`pub mod wave_NNN;` and
     `wave_NNN::CARDS` in `all()`); trim unused imports the generator may add.
  3. `cargo test --test cards_library` — the generic harness plays every card: lands are
     played and tapped, creatures/artifacts/equipment are cast and their abilities
     activated, spells resolve, modal modes are tried, auras attach. It seeds dummy
     permanents and chooses trigger targets.
  4. `node database/card-rules/generators/mark-wave-implemented.mjs` promotes every id found
     in wave files from `pending`/`audited` to `implemented`; then
     `node database/card-rules/check-coverage.mjs` prints totals.
  5. `cargo fmt`, `cargo clippy --all-targets`, full `cargo test`.
- **Supervisor / parallel workers**: the session acts as supervisor. Independent card
  batches can be delegated to DeepSeek v4.1 Flash subagents
  (`ocx-deepseek-v4-1-flash`) running in parallel; each brief must name the exact wave file
  (or a disjoint batch of audited cards), the commands to run, and state that workers must
  not edit `src/game/mod.rs` or `src/game/cards/mod.rs` (engine changes stay with the
  supervisor to avoid collisions). Workers report the file and test result; the supervisor
  runs `cargo test`, `cargo clippy --all-targets` and the ledger scripts before accepting.
  In the recent loop the supervisor itself implemented the engine blocks and generated
  waves, using the harness as the acceptance gate.
- **Batch gate**: `node database/card-rules/check-coverage.mjs <batch>` (e.g. `1`) checks a
  batch's statuses; with no argument it prints totals. No batch is complete yet.

## 5. The rule

Add cards first. When a card needs a mechanic the engine does not have, add that mechanic
once, to `src/game/mod.rs` plus a small data-side enum in `src/game/cards/mod.rs`, with a
reusable effect/target/trigger — never a bespoke Rust function per card. Keep unknown
primitives unsupported so cards fail closed. After every engine change, add a focused test
in `tests/game_core.rs`; after every data change, the generic harness is the coverage gate.

## 6. Known issues and what comes next

Known gaps and risks:
- Auras can enchant creatures or lands; a land aura can grant one `{T}` ability. Auras that
  grant mana/life-costed abilities, static land-type changes, or abilities to creatures are
  not modelled.
- No exile zone, planeswalkers, Vehicles/Crew, protection, ward, flash timing, hybrid/X/
  phyrexian costs, kicker, scry, or mill beyond the few cards already covered.
- Optional "may" is limited to the supported spell effects, draw, basic-land search and
  tap-target; loot ordering and sacrifice-as-cost choices are not modelled.
- "Can't block"/"can't be blocked" and granted keywords reset at end of turn, which is
  correct for temporary effects but means longer-duration grants are unsupported.
- `verified` is always 0: the independent-review workflow does not exist yet.
- Generator keyword matching must stay case-insensitive (oracle text is lowercase); hybrid
  costs must be rejected for auras as well as other card kinds.
- `mark-wave-implemented.mjs` trusts the presence of ids in wave files; it is only a
  bookkeeping step after the harness passes.

Next candidate blocks, roughly in yield order: Blood tokens and a discard-as-cost activation
(38 known creators), sacrifice-another-creature activation costs (61 open), "counter target
spell unless its controller pays" (149 open), artifact/enchantment triggers combined with
activated abilities, end-step and beginning-of-combat triggers (hundreds of open cards but
need phase work), Vehicles (209), and auras that grant abilities to creatures. Verification
of implemented cards is a separate open workstream.

## 7. Commands

```powershell
cargo test
cargo test --test cards_library
cargo clippy --all-targets
cargo fmt
node database/card-rules/check-coverage.mjs
node database/card-rules/generators/make-dsl-triggers5.mjs
node database/card-rules/generators/mark-wave-implemented.mjs
```

If the dev server is running, Windows locks `target/debug/app.exe`; run cargo with an
isolated target directory (`$env:CARGO_TARGET_DIR='C:\Users\Chari\AppData\Local\Temp\cargo-target'`)
or stop the server.
