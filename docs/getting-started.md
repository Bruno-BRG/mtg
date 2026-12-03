# Getting Started

## Requirements

| Tool | Version / notes |
| --- | --- |
| Rust | 1.99+ (`Cargo.toml` sets `rust-version = "1.99"`, edition 2024) |
| Node.js | `^22.18.0` or `^24.11.0` or `>=26.0.0` (`package.json` engines) |
| npm | Ships with Node |
| SQLite | Used through the `database-sqlite` feature; no separate server needed |
| Laravel CLI | Optional. If `laravel` is not installed, use `cargo run -- <command>` |

## 1. Install dependencies

```bash
npm install
cargo build
```

Frontend tooling is Vite Plus (`vp`) plus Tailwind v4 and Inertia v3. Rust builds are
configured to use a shared Cargo build directory through `.cargo/config.toml`.

## 2. Configure the environment

The app reads `.env`. The committed `.env.example` is a template; never commit your own
`.env`.

```bash
# Git Bash / macOS / Linux
cp .env.example .env

# PowerShell
Copy-Item .env.example .env
```

The repository's working configuration uses SQLite:

```dotenv
DB_CONNECTION=sqlite
DATABASE_URL=sqlite://storage/app/database.sqlite?mode=rwc
```

Set `APP_KEY` and the other values your environment needs. The example template defaults
to PostgreSQL (`DB_CONNECTION=postgres`), so change the two database lines above if you
want the local SQLite setup.

`storage/app/` is gitignored, so a fresh clone has no database file and no card images.
They are created by migrations, catalog sync and the image proxy.

## 3. Migrate the database

```bash
laravel migrate
# or, without the laravel CLI:
cargo run -- migrate
```

This creates the application tables, including `users`, `cards`, `decks`, `deck_cards`,
`game_tables` and `authoritative_games`. Migrations live in `database/migrations/` and are
forward-only.

## 4. Populate the card catalog

The catalog is imported from Scryfall's `oracle-cards` bulk data. This requires network
access and writes into the local `cards` table.

```bash
laravel cards:sync
# smoke-test import of the first 1,000 cards:
laravel cards:sync --limit 1000
# or:
cargo run -- cards:sync --limit 1000
```

The command lives in `src/console/sync_cards.rs`, downloads the bulk file (JSONL gzip or
JSON), filters out digital cards and token/art-series layouts, normalizes fields, and
upserts in 1,000-card chunks through `src/services/scryfall.rs`.

The catalog snapshot used by the coverage ledger has 34,070 printings. A fresh sync may
produce a different count as Scryfall changes.

## 5. Run the app

```bash
npm run dev
```

`npm run dev` starts three processes with `concurrently`:

- `npm run dev:server` — `cargo run` (the Rust HTTP server)
- `npm run dev:queue` — `cargo run -- queue:work`
- `npm run dev:vite` — `vp dev` (Vite dev server and asset pipeline)

Open `APP_URL` (default `http://localhost:8000`). To run only the server, use `cargo run`;
to run only Vite, use `npm run dev:vite`.

Useful console commands (all also available as `cargo run -- <command>`):

```bash
laravel route:list
laravel list
```

## 6. Verify your work

| Task | Command |
| --- | --- |
| All Rust tests | `cargo test` |
| One test or suite | `cargo test authoritative_games` / `cargo test --test game_core` |
| Rust formatting | `cargo fmt` (check with `cargo fmt --check`) |
| Rust lint | `cargo clippy --all-targets` |
| TypeScript typecheck | `npm run types:check` |
| Frontend lint/format | `npm run check` / `npm run check:fix` |
| Frontend build | `npm run build` (SSR: `npm run build:ssr`) |
| Client rule tests | `node --test resources/js/lib/cardRules/*.test.ts` |
| Component tests | `npx vitest run` |
| Coverage ledger totals | `node database/card-rules/check-coverage.mjs` |

CI (`.github/workflows/ci.yml`) runs `cargo fmt --check`, `cargo clippy --all-targets -- -D
warnings`, `cargo test`, then the frontend typecheck, lint/format check and build.

## 7. Card-system workflow in brief

1. Audit the card's Oracle text and record the mechanics in the current batch slice note.
2. Set the printing's ledger row to `audited` in `database/card-rules/coverage.csv`.
3. Implement the definition and behavior in the authoritative engine, with tests.
4. Promote to `implemented` only when every ability is implemented and tests pass.
5. Promote to `verified` only after an independent reviewer reruns tests and confirms
   human and bot parity, then pass the batch gate.

```bash
node database/card-rules/check-coverage.mjs 5   # gate batch 5
```

See [Card pipeline](card-pipeline.md) for the full rules and [Rules engine](rules-engine.md)
for the Rust side.

## Troubleshooting

- **`laravel` is not recognized** — use `cargo run -- <command>` instead.
- **`/decks` or `/cards` works but searches return nothing** — the catalog is empty. Run
  `cards:sync`.
- **`PATCH /tables/{code}` returns 409** — that table has an authoritative game. Legacy
  state writes are locked by design; use the authoritative endpoints.
- **Windows test database errors** — the test harness needs an absolute forward-slash
  SQLite URL; this is configured in `src/testing.rs`. See [Testing](testing.md).
- **Node version error** — upgrade to a version allowed by `package.json` engines.
- **Formatting flags the docs** — Vite Plus formatting ignores `**/*.md`
  (`vite.config.ts`), so this documentation set is not format-checked.
