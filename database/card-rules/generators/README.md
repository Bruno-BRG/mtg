# Card-rules generators

Tooling for moving printings through `database/card-rules/coverage.csv`:
`pending -> audited -> implemented -> verified`. The scripts read the ledger and
the local catalog (`storage/app/database.sqlite`, table `cards`) directly with
`node:sqlite`; they never infer status from code.

All commands run from the repository root.

| Script | Purpose |
| --- | --- |
| `pool.mjs` | Classify pending/audited printings by the engine primitives they need and write per-class JSON pools for sharding. |
| `promote-duplicates.mjs` | Promote pending/audited printings whose rules identity already has an implemented sibling **and** whose id the library knows. |
| `verify-card.mjs` | Print a review packet and, with reviewer and evidence, promote `implemented -> verified`. |
| `merge-library.mjs` | Merge two card-library files by rules id: keep the target's entries, append the source's new ones. Use it to integrate parallel worker batches instead of resolving append conflicts by hand. |
| `mark-implemented.mjs` | Legacy bulk promotion for every id already in `src/game/cards/library/*.rs`. |
| `lib.mjs` | Shared ledger/catalog/library helpers (no CLI). |

## Sources of truth and identity

- `database/card-rules/coverage.csv` — `batch,scryfall_id,name,status`, one row
  per printing.
- `storage/app/database.sqlite` — the replicated Scryfall catalog. `cards` uses
  `scryfall_id`; it does **not** currently persist Scryfall's `oracle_id`.
- `src/game/cards/library/*.rs` — executable definitions keyed by a stable
  `rules_id`, which today is the printing's `scryfall_id` (see the `CardDef`
  comment in `src/game/cards/mod.rs`).

Because the catalog lacks `oracle_id`, `lib.mjs` uses the column when a catalog
carries it and otherwise derives a stable identity from
`name | type_line | mana_cost | oracle_text`. Including the mana cost keeps
Un-set letter variants and same-named but different cards apart. A derived
identity is reported as `identity_source: "derived"`; it is a conservative
proxy, not Scryfall's real `oracle_id`. Re-sync a catalog with an `oracle_id`
column and the same scripts switch to the authoritative value automatically.

## pool.mjs — primitive pools

```bash
node database/card-rules/generators/pool.mjs
node database/card-rules/generators/pool.mjs --status=audited --class=flash
node database/card-rules/generators/pool.mjs --class=draw --limit=25 --shard=2/4
node database/card-rules/generators/pool.mjs --out=.card-pools --json
```

Options:

| Option | Meaning |
| --- | --- |
| `--status=<a,b>` | Ledger statuses to include. Default `pending,audited`. |
| `--class=<a,b>` | Emit only these classes. Default: every class present. |
| `--limit=N` | Keep at most `N` entries after sharding. `0` means unlimited. |
| `--shard=i/n` | Keep the `i`-th contiguous 1-based shard. |
| `--out=<dir>` | Output directory. Default `database/card-rules/pools`. |
| `--db=<path>` | Catalog path. Default `storage/app/database.sqlite`. |
| `--coverage=<path>` | Ledger path. |
| `--library=<dir>` | Library directory used for `library_id_present` hints. |
| `--json` | Print the summary as JSON. |

Entries are grouped by rules identity, so two printings of the same card are
offered once. A group whose sibling is already `implemented` or `verified` is
reported in the `duplicate-of-implemented` class and removed from primitive
work; use `promote-duplicates.mjs` for those rows instead. Cards matching no
primitive go to `unclassified`.

Shards are contiguous slices of the entries selected **after** the class
filter, sorted by batch then `scryfall_id`. `--shard=1/4`, `--shard=2/4`, ...
give disjoint sets; `--limit` then trims each shard.

Output shape per class (`<class>.json`) is an array of entries:

```json
{
  "oracle_id": "derived-00ca4e4bf43b967e",
  "identity_source": "derived",
  "name": "Sol Ring",
  "scryfall_id": "fc817e07-c1f3-469f-9cf7-0945dea7400f",
  "status": "pending",
  "batch": 1,
  "classes": ["mana"],
  "mana_cost": "{1}",
  "type_line": "Artifact",
  "oracle_text": "{T}: Add {C}{C}.",
  "printings": [
    { "scryfall_id": "...", "status": "pending", "batch": 1, "library_id_present": false }
  ]
}
```

`_index.json` records the selected entry count and per-class counts.

The taxonomy lives in the single `PRIMITIVE_CLASSES` object at the top of
`pool.mjs`. Add `{ name, description, patterns: [/regex/i] }`, or provide
`match(card, text)` when the check needs the cost or type line. Patterns run
against `keywords + oracle_text`. Keep them stateless (no `g` flag).

## promote-duplicates.mjs — id aliases

```bash
node database/card-rules/generators/promote-duplicates.mjs           # dry run
node database/card-rules/generators/promote-duplicates.mjs --apply
```

A duplicate can only be promoted when both conditions hold:

1. another printing with the same rules identity is already `implemented` or
   `verified` in the ledger; and
2. the duplicate printing's own `scryfall_id` is present in
   `src/game/cards/library/*.rs`.

The second condition matters because `Game::from_library` resolves a card by the
id it is given. Adding an alias id to the library is the "id alias" work; this
script does not create definitions and refuses to mark a row the engine cannot
resolve. Missing aliases are listed as skipped. The default is a dry run; pass
`--apply` to rewrite the ledger. Statuses other than `pending`/`audited` are
never touched.

## verify-card.mjs — independent review

```bash
# Review packet only: no flags, no mutation.
node database/card-rules/generators/verify-card.mjs b69315cc-c230-4704-9d66-411f624f3e49

# Record verification.
node database/card-rules/generators/verify-card.mjs <scryfall_id|oracle_id> \
  --reviewer="Reviewer Name" --evidence=name_of_the_test
```

The packet prints the Oracle text, the `CardDef` source and line, the generic
harness hint (`tests/cards_library.rs`), every test/engine reference to the id,
and the evidence test hits. It also lists the other printings in the identity
group.

Mutation rules:

- only `implemented -> verified` is allowed; `pending`, `audited` and already
  `verified` rows are refused with a nonzero exit;
- `--reviewer` and `--evidence` are both required to mutate; without them the
  command is read-only;
- the ledger row is rewritten in place and a row is appended to
  `database/card-rules/verification-log.csv`
  (`verified_at,scryfall_id,name,oracle_id,reviewer,evidence`);
- a missing catalog or library entry produces a warning in the packet, not a
  silent pass. Missing evidence is also flagged, but the reviewer decides.

`oracle_id` input resolves to the single implemented printing of that identity
group; if several are implemented, pass the printing's `scryfall_id` instead.

## mark-implemented.mjs — legacy bulk pass

```bash
node database/card-rules/generators/mark-implemented.mjs
```

Scans `src/game/cards/library/*.rs` for UUIDs and sets every matching
`pending`/`audited` ledger row to `implemented`. It has no dry run and no
verification gate; prefer the pool plus a review for new work. It remains useful
after a generator has added a batch of definitions.

## One-off DSL scripts

The `count-*.mjs`, `make-dsl-*.mjs`, `classify-dsl.mjs`,
`templates-triggers.mjs` and `card-dsl.md` files are historical helpers from the
first implementation waves. They hard-code the canonical checkout root
(`C:/dev/pessoal/mtg`) and, in some cases, a scratch directory. They document how
the current `CardDef` vocabulary was derived and are not part of the supported
workflow. Reuse their shape, not their absolute paths.

`card-dsl.md` remains the quick reference for which Oracle forms the engine can
express.

## Tests

```bash
node --test database/card-rules/generators/__tests__
```

The tests use temporary SQLite catalogs and ledgers, so they do not need the
real catalog. Node 24 treats a positional test path as a module rather than
scanning a directory; `__tests__/package.json` maps the directory to
`__tests__/index.mjs`, which imports every test file. Run an individual file
directly if you prefer:

```bash
node --test database/card-rules/generators/__tests__/pool.test.mjs
```

## Catalog note

`storage/app/database.sqlite` is gitignored. A fresh worktree has an empty
placeholder; copy the catalog from the main checkout or run
`laravel cards:sync` before using `pool.mjs`, `promote-duplicates.mjs`, or the
catalog portion of `verify-card.mjs`.
