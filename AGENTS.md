# Laravel for Rust Application

This is a full-stack Laravel for Rust application with an Inertia + React + TypeScript + Tailwind frontend.

## Project Layout

- `src/app.rs` — Application configuration (`Application::configure()`), migrations, auth, routing, and middleware.
- `src/routes/` — Route definitions (`web.rs`, `api.rs`, `channels.rs`).
- `src/http/handlers/` — Request handlers organized by resource.
- `src/http/middleware/` — Application middleware (including `HandleInertiaRequests`).
- `src/models/` — Database models and factories.
- `src/config/` — Application configuration structs.
- `src/console/` — Console commands.
- `src/events/` & `src/listeners/` — Application events and listeners.
- `src/game/cards/library/` — Card data split by card type (`creatures.rs`, `spells.rs`, `artifacts.rs`, `equipment.rs`, `auras.rs`, `enchantments.rs`, `lands.rs`), indexed by stable id in `mod.rs`.
- `database/migrations/` — SQL migrations.
- `resources/js/pages/` — Inertia React page components.
- `tests/` — Feature and direct component tests (`#[laravel::test]`).

## Documentation

The full system documentation lives in `docs/` — start with [`docs/README.md`](docs/README.md). It covers the architecture map, local setup, the card pipeline, the Rust rules engine, the frontend and legacy tabletop, and testing. For continuing the card-implementation loop, read [`docs/HANDOFF.md`](docs/HANDOFF.md) first: it records the current ledger, engine mechanics, type-file/generator workflow and the next blocks.

## Commands

- Run tests: `cargo test` (filter by name, e.g. `cargo test posts`)
- Run app commands: `laravel <command>` (e.g. `laravel route:list`, `laravel list`, `laravel migrate`), or `cargo run -- <command>` if the `laravel` CLI is not installed
- Lint Rust: `cargo clippy --all-targets`
- Format Rust: `cargo fmt`
- Typecheck frontend: `npm run types:check`
- Lint/format frontend: `npm run check` / `npm run check:fix`
- Build frontend assets: `npm run build` (or `npm run build:ssr` for SSR)

## Conventions

- Check the installed framework docs first. Never guess Laravel for Rust APIs from Laravel PHP or other Rust frameworks—use the `writing-laravel-rust-apps` skill to locate and read the exact Markdown docs for the installed `laravel-rust` version.
- Check sibling files before adding new code and match the application's existing patterns. Be disciplined about creating new folders—organize cleanly by domain, keep a model's factory and policy in the same file as the model, and group small sets of events or listeners together rather than splitting every type into its own file.
- Keep handlers lean and resource-oriented, using standard CRUD actions (`index`, `show`, `create`, `store`, `edit`, `update`, `destroy`). When an operation doesn't fit those verbs, create a focused sub-resource handler module rather than adding custom verb functions to an existing resource.
- Write expressive, direct, idiomatic Rust. Favor clear domain names, short cohesive functions, and shallow structure over layers of indirection (no speculative repositories or abstract wrappers). Use comments sparingly—only for a non-obvious *why*, never to narrate what the code does.
- Keep tests straightforward and focused on app behavior. Write HTTP feature tests (`app.get`, `app.post`, etc.) with subsystem fakes (`queue::fake`, `mail::fake`, etc.), and test jobs, listeners, and scheduled logic directly in their own test files. Verify changes with real tests rather than throwaway scripts, and do not test framework behavior itself.

## Card System

The catalog holds 34,070 printings. Rules run on two paths: the legacy tabletop (client-owned `GameTable.state_json`) and the experimental authoritative mode (`authoritative_games`, server-owned deterministic Rust state). New rules work belongs in the authoritative path; do not extend the legacy path with new rules.

- Coverage ledger: `database/card-rules/coverage.csv` — one row per printing, statuses `pending` → `audited` → `implemented` → `verified`. Batches are 100 cards (10 slices of 10). Gate a batch with `node database/card-rules/check-coverage.mjs <batch>`; no argument prints totals.
- Rules core: `src/game/mod.rs` — definitions, commands, events, legal actions, per-seat views, atomic `apply`, `apply_at_revision`, and `choose_bot_action`.
- Persistence and boundary: `src/services/authoritative_games.rs` (compare-and-update) and `src/http/handlers/authoritative_games.rs` (seat-scoped view, commands, bot step, legacy PATCH lockout).
- Audit notes: `database/card-rules/audits/batch-NNN-slice-NN.md`.

To add a card: audit the Oracle text and set the printing to `audited`; extend `CardDefinition` (or a mechanic module) with a deterministic representation; add legal actions and resolution; add behavior tests; keep unknown primitives `Unsupported` so they fail closed; promote to `implemented` only when all abilities are implemented and tests pass, and to `verified` only after independent review of human and bot parity. Never trust client state, seat identity, or revisions, and never promote from an audit alone. See the `card-system` skill for the full pipeline.

## Skills

Load the relevant skill under `.agents/skills/` when working on these areas:

- `card-system` — The card pipeline: catalog, coverage ledger, audit batches, rules engine, authoritative mode, and how to add and verify a card.
- `writing-laravel-rust-apps` — Locating version-matched framework docs, application structure, resource handlers, action functions, and Rust style.
- `database-and-models` — Models, typed queries, relationships, forward-only migrations, schema builder, and factories.
- `validation-and-input` — Typed request bodies (`Valid<T>`), query structs (`Query<T>`), authorization hooks, and custom rules.
- `auth-and-authorization` — Session/request authentication, auth pages, `#[policy]` structs, and permission checks.
- `queues-and-workflows` — Queued jobs, durable workflows, events, listeners, and scheduled tasks.
- `testing-laravel-rust-apps` — Writing feature tests, database/factory/seeder setup, faking subsystems, and testing jobs and scheduled code directly.
- `inertia-frontend` — Building Inertia v3 + React + TypeScript pages, forms, shared props, and Vite Plus assets.
