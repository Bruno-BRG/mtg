# Card Pipeline

The pipeline tracks every printing in the local catalog through four recorded states:
`pending`, `audited`, `implemented` and `verified`. A separate ledger records that progress;
it is not inferred from code.

```
Scryfall bulk data
      │ cards:sync
      ▼
cards table (one row per printing)
      │
      ▼
database/card-rules/coverage.csv  ── pending → audited → implemented → verified
      │                                  ▲            ▲             ▲
      │ audit notes                      │            │             │
      ▼                                  │            │             │
database/card-rules/audits/              │   src/game/mod.rs + tests
batch-NNN-slice-NN.md                    │            │
                                         └────────────┴── independent review
```

## 1. Catalog

- Table: `cards` (migration
  `database/migrations/2026_12_02_000002_create_cards_table.rs`, image URL columns added by
  `2026_12_02_000006_add_image_urls_to_cards_table.rs`).
- Model: `src/models/card.rs`.
- Import: `cards:sync` in `src/console/sync_cards.rs`, using `src/services/scryfall.rs`.
- Read paths: `src/http/handlers/cards.rs` (search page/API) and
  `src/http/handlers/card_images.rs` (cached image proxy).

Each row is one Scryfall printing identified by `scryfall_id`. The row stores name, mana
cost, CMC, type line, Oracle text, flavor text, colors, color identity, power/toughness/
loyalty, rarity, set metadata, artist, keywords and image URLs. `name`, `type_line`,
`oracle_text`, `colors` and `color_identity` are surfaced to decks, tables and the legacy
client.

Gap: the `cards` table does not persist Scryfall's `oracle_id`. Rules definitions carry an
`oracle_id` string by hand in `src/game/mod.rs`, so two printings of the same card are not
automatically linked. Confirm equivalence manually before sharing one implementation.

## 2. Coverage ledger

- File: `database/card-rules/coverage.csv`
- Header: `batch,scryfall_id,name,status`
- Rows: 34,070 data rows (plus the header), matching the catalog snapshot.

Statuses:

| Status | Meaning | Evidence required |
| --- | --- | --- |
| `pending` | No complete review recorded. **Not** a claim that the card is unsupported. | None |
| `audited` | Oracle text read and required mechanics documented in an audit note. | Audit note |
| `implemented` | Every ability implemented in the engine and behavior tests pass. | Definitions + passing tests |
| `verified` | Independent reviewer reran tests and checked human and bot parity, faces, costs, choices, timing and edge cases. | Review + tests |

Current totals (2026-12-04): run the checker for live numbers; at the last snapshot:

```json
{
  "pending": 30223,
  "audited": 963,
  "implemented": 2884,
  "verified": 0,
  "batches": 341,
  "completeBatches": 0
}
```

The checker prints the live numbers; do not edit this snapshot by hand.

## 3. Batches and slices

Batches follow local card-ID order. One batch is 100 cards; ten workers take ten
consecutive cards each.

For batch `N` and slice `k` (1-based):

```
first row = (N - 1) * 100 + (k - 1) * 10 + 1
last row  = first row + 9
```

Examples:

- Batch 1, slice 1 = rows 1-10.
- Batch 5, slice 3 = rows 411-420.
- Batch 341 (the last) contains rows 34,001-34,070, so only 70 rows exist.

A batch is complete only when all of its rows are `verified` and the batch gate exits 0.

## 4. Checker and gate

- Script: `database/card-rules/check-coverage.mjs`
- Its own tests: `database/card-rules/check-coverage.test.mjs`

```bash
node database/card-rules/check-coverage.mjs       # totals and complete-batch count
node database/card-rules/check-coverage.mjs 5     # gate batch 5
```

The checker validates:

- the exact header;
- contiguous batch numbering derived from row position (`floor(index / 100) + 1`);
- the Scryfall UUID shape `8-4-4-4-12` hex;
- quoted card names (doubled quotes escape a quote);
- one of the four statuses;
- no duplicate `scryfall_id`.

The gate prints JSON for the batch and exits nonzero until `pending`, `audited` and
`implemented` are all zero. It validates the ledger, not the game. Passing the gate does not
replace behavior tests or independent review.

## 5. Audit notes

- Directory: `database/card-rules/audits/`
- Name: `batch-NNN-slice-NN.md` (for example `batch-005-slice-01.md`).
- Current contents: ten notes each for batches 005 through 011 (70 notes).

A note records the Oracle text under review and the mechanics, choices, timing, costs and
edge cases the card needs. It is a specification, not evidence that anything works.

Batches 001-004 account for the remaining rows that have advanced past `pending` (the
audited total plus the one implemented row) but have no per-slice note in this directory; the
ledger is the only record available here for them.

## 6. From audit to implementation

1. **Identify the rules identity.** Use one definition per rules object. Two printings may
   share an implementation only after their rules and faces are confirmed equivalent.
2. **Audit.** Read the Oracle text, write the slice note, set the row to `audited`.
3. **Define.** Add a `CardDef` entry in the matching card-type file under
   `src/game/cards/library/` (`creatures.rs`, `spells.rs`, `artifacts.rs`,
   `equipment.rs`, `auras.rs`, `enchantments.rs`, or `lands.rs`). Extend the data
   vocabulary in
   `src/game/cards/mod.rs` only when a new primitive becomes executable. Anything the engine
   cannot execute must stay out of the library or return `None` from `CardDef::runtime()`, so
   it remains `Unsupported`.
4. **Implement.** Add legal actions in `Game::legal_actions` and the transition in
   `Game::apply`. Keep each transition atomic. Zone changes create new object identities via
   `next_object_id`.
5. **Let the harness verify it.** `tests/cards_library.rs` plays every library entry: it
   lands basic lands, casts creatures and artifacts, activates each ability and resolves each
   one-shot spell. Add card-specific expectations only where behavior is not generic, and add
   engine tests in `tests/game_core.rs` for any new mechanic. Add HTTP tests in
   `tests/authoritative_games.rs` when the card is reachable through the command endpoint.
6. **Promote to `implemented`** only when all abilities are present and tests pass.
   When several workers implement cards in parallel, integrate their library changes with
   `node database/card-rules/generators/merge-library.mjs <main-file> <worker-file>`: it
   keeps the main entries, appends only new rules ids and unions the imports. Apply the
   worker's non-library changes with `git show <commit> -- ':!src/game/cards/library' |
   git apply --3way`, then run the full gate and promote.
7. **Verify independently.** A separate reviewer reruns tests and checks human and bot
   behavior, card faces, costs, choices, timing and edge cases. Only then set `verified`.
8. **Run the batch gate.**

The Rust engine is exported from `src/game/mod.rs` through `src/lib.rs`, with card data in
`src/game/cards/`. See [Rules engine](rules-engine.md) for its current vocabulary.

### First implemented card: Hill Giant Herdgorger

The library now holds 2,884+ executable cards, split by card type under
`src/game/cards/library/`. Hill Giant Herdgorger
(`b69315cc-c230-4704-9d66-411f624f3e49`) was the first card implemented end to end. Its audit
is in `database/card-rules/audits/batch-010-slice-01.md`; the ledger row is `implemented`, not
`verified`.

Evidence used for promotion:

- a `CardDef` entry in `src/game/cards/library/creatures.rs`: `{4}{G}{G}`, 7/6, no keywords, ETB
  gain 3 life;
- `CardDef::runtime()` converts it to an executable `Creature` with `Cost` and
  `Some(TriggeredEffect::GainLife { amount: 3 })`;
- the ETB trigger goes on the stack after the creature spell resolves and applies only after
  all players pass again;
- `an_audited_card_plays_through_the_engine_from_the_library`,
  `enters_trigger_uses_the_stack_and_resolves_after_all_players_pass` and
  `costs_pay_colored_pips_before_generic_mana` in `tests/game_core.rs`, plus the unit tests
  in `src/game/cards/mod.rs` and `src/game/cards/library/mod.rs`.

It stays at `implemented` until an independent reviewer confirms the card, cost, trigger,
timing and human/bot parity.

## 7. How to add a new card

Work from `database/card-rules/definitions/inventory.csv`, not from an arbitrary card idea.
Its columns are `batch,scryfall_id,name,category,primitives,notes`; the category tells you
which engine block the card needs. The file is a snapshot of the audited set, so re-check
`coverage.csv` before promoting a row.

### Worked example: Rampant Growth

1. **Pick the row.** Rampant Growth is
   `1,099c081d-06ae-4ca5-ab3b-f70d01509258,Rampant Growth,simple-spell,...` in the inventory;
   its `scryfall_id` is `099c081d-06ae-4ca5-ab3b-f70d01509258`.
2. **Read the Oracle text from the catalog.** In the local `cards` table
   (`storage/app/database.sqlite`), the row is:
   - `{1}{G}`, sorcery, "Search your library for a basic land card, put that card onto the
     battlefield tapped, then shuffle."
3. **Match the wording to a supported block.** It is one untargeted one-shot effect:
   search one basic land, put it onto the battlefield tapped. That is exactly
   `Effect::SearchLand { count: 1, tapped: true, filter: LandFilter::Basic, destination:
   LandDestination::Battlefield }` inside `Ability::Spell`.
4. **Add one data entry** to the matching card-type file. Rampant Growth is a sorcery, so
   it lives in `src/game/cards/library/spells.rs`:

   ```rust
   CardDef::spell(
       "099c081d-06ae-4ca5-ab3b-f70d01509258",
       "Rampant Growth",
       "{1}{G}",
       Kind::Sorcery,
       &[Ability::Spell {
           effect: &[Effect::SearchLand {
               count: 1,
               tapped: true,
               filter: LandFilter::Basic,
               destination: LandDestination::Battlefield,
           }],
       }],
   ),
   ```

   Adding a card to a type file needs no registration: `library/mod.rs` already includes
   all seven files in `all()`, which is what builds the lookup index.
5. **Use the generic harness.** `tests/cards_library.rs` resolves every library spell,
   including this one: it supplies a library land, casts the spell, resolves the stack and
   checks that the searched land reached the battlefield/hand and the spell reached the
   graveyard. No card-specific test is needed for this shape.
6. **Promote and check.**
   - Set the printing's ledger row to `implemented` only after the harness passes.
   - Run `cargo test --test cards_library`, `cargo test --lib` and the batch gate.
   - Keep the card at `implemented`, not `verified`, until independent review.

### Rule: never approximate

If the exact Oracle wording does not fit a supported `Kind`/`Effect`/`Ability` block, skip the
card and add the missing mechanic to the engine first. A modal card, a copy effect, a
multiface card, an extra clause, a target the effect type cannot express, or a choice the
engine cannot ask for must stay out of the library. Do not encode a card as a nearby simpler
effect; partial execution is a rules bug and makes the ledger dishonest.

### Authoring measurements

These are observed costs from this session, not targets:

| Card shape | Engine work | Data work | Verification |
| --- | --- | --- | --- |
| Simple card (vanilla creature, fixed mana ability, ETB life/draw) | 0 engine code | 1 `CardDef` entry, about 5-12 lines | Verified generically by the harness |
| Card needing one new effect (land-search ramp) | About 1 engine type block + about 60 lines of resolution + about 25 lines of data mapping | Then 7 cards at about 12 lines each, about a minute of worker time | Generic harness plays every entry |
| Exotic (modal, copy, multiface) | Per-mechanic engine work required | None accepted yet | Workers correctly skipped these instead of approximating |

The land-search block is representative: the engine side is the `Effect`/`SpellEffect`
variant, its conversion in `runtime_spell_effect`, its resolution in `apply_spell_effect` and
the matching harness branch. Once that block exists, each additional card of the same shape is
only its data entry.

### Format verdict

Keep the data-driven format. A simple card is a few lines, and the harness does not grow with
the library. The bottleneck is engine primitives, not card authoring. Prioritize mechanics by
their frequency in `inventory.csv` - targeting, triggered abilities, counters, tokens and
static effects - rather than pursuing individual cards.

## 8. Current limits that block promotion

The authoritative engine currently executes:

- basic lands;
- creatures with supported keywords, an optional ETB gain-life/draw trigger, and activated
  abilities;
- artifacts with activated abilities;
- instants and sorceries with one of: damage, destroy, draw, gain life, pump, or search land.

`Cost` pays colored pips before generic mana and rejects hybrid, phyrexian, `X`, snow and
`{C}` symbols. The data vocabulary includes more keywords and effects than `runtime()`
accepts; unsupported shapes are rejected rather than approximated.

Still missing: a general trigger engine (only ETB life/draw), counters, tokens, static or
replacement effects, modal choices, copy/control effects, multiface cards, alternative costs,
planeswalkers, multiple-effect spells, graveyard recursion and life-total game-over checks.
Until those primitives exist, the large majority of audited cards cannot honestly reach
`implemented`. Partial cards stay `audited` with the missing behavior recorded.

`Game::from_library` can build a game from executable library ids and rejects the whole game
if any card is unsupported, but the HTTP start endpoint still uses the fixed
`experimental_starter`. Wiring catalog or deck lists into authoritative games is unfinished.

The legacy TypeScript modules in `resources/js/lib/cardRules/` prototype several mechanics,
but they are client-side and are not evidence for the Rust ledger. Do not promote a row
because a TypeScript module or parser matches.

## 9. Operational rules

- Never promote from an audit, a parser match, an AI-written definition or generated prose.
- Update every affected printing row individually. Shared implementations still need each
  printing confirmed equivalent.
- When a worker returns ids from a neighbouring slice, fix the note; do not accept the ids.
- Report real counts. Do not round audits or partial implementations into "done".
- Keep unsupported cards failing closed with `GameError::UnsupportedCard`.

## 10. Commands

```bash
laravel cards:sync --limit 1000        # import a catalog slice
node database/card-rules/check-coverage.mjs
node database/card-rules/check-coverage.mjs 5
node --test database/card-rules/check-coverage.test.mjs
cargo test --test game_core
cargo test --test authoritative_games
cargo test --test cards_library          # plays every library card
cargo test --lib                         # CardDef/runtime and library invariants
```

The operational skill is `.agents/skills/card-system/SKILL.md`; read it before starting a
batch.
