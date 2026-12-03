# Testing

ManaForge uses Rust integration tests for the server and the rules engine, Node's built-in
test runner for pure TypeScript rule modules, and Vitest for React component tests.

## Test suites

| File | Kind | Covers |
| --- | --- | --- |
| `tests/game_core.rs` | `#[test]` plus one `#[laravel::test]` | Land/mana/cast/resolution, colored cost payment, ETB triggers through the stack, library-built games, illegal and unsupported commands without mutation, invalid state, hidden views, bot policy, stale revisions, persistence compare-and-update, deterministic replay |
| `tests/authoritative_games.rs` | `#[laravel::test]` | Starting the mode, host/seat authorization, legacy `PATCH` lockout, command revisions, illegal commands, bot-seat advancement |
| `tests/cards_library.rs` | `#[test]` | Generic harness: plays every library card, activates each ability and resolves every one-shot spell; keyword round-trip |
| `tests/decks.rs` | `#[laravel::test]` | Deck list bracket, game changers and combo scoring |
| `tests/profile.rs` | `#[laravel::test]` | Default card art mode, guest rejection, profile update and validation |
| `tests/api.rs` | `#[laravel::test]` | `/api/version` |
| `tests/welcome.rs` | `#[laravel::test]` | `/` renders |
| `database/card-rules/check-coverage.test.mjs` | `node:test` | Ledger header, ordering, duplicates, statuses |
| `resources/js/lib/cardRules/*.test.ts` | `node:test` | Pure per-card and per-mechanic modules |
| `resources/js/lib/botEngine.mana.test.mjs` | `node:test` | Bot mana payment, filtered mana and damage |
| `resources/js/lib/mtgRules.henge.test.mjs` | `node:test` | Great Henge cost/power helpers |
| `resources/js/components/tabletop/StackOverlay.test.ts` | Vitest | Stack normalization and Great Henge trigger items |

The Rust game-core tests are deterministic and construct `Game` values directly. The HTTP
tests go through real routes with real sessions and a real test database. The card harness
iterates `src/game/cards/library/` and does not grow per card.

Test counts at this revision: `tests/game_core.rs` has 21 tests, `tests/authoritative_games.rs`
has 3, `tests/cards_library.rs` has 2, and the library unit tests (`cargo test --lib`) have 5.
Treat those counts as a snapshot; the files are authoritative.

## Commands

```bash
cargo test                                  # all Rust suites
cargo test authoritative_games              # filter by test name
cargo test --test game_core                 # 21 tests
cargo test --test authoritative_games       # 3 tests
cargo test --test cards_library             # 2 tests; plays every library card
cargo test --lib                            # 5 card-layer unit tests

cargo fmt --check
cargo clippy --all-targets -- -D warnings

npm run types:check
npm run check
npm run build

node --test resources/js/lib/cardRules/*.test.ts
node --test database/card-rules/check-coverage.test.mjs
node --test resources/js/lib/mtgRules.henge.test.mjs
node --test resources/js/lib/botEngine.mana.test.mjs
npx vitest run
```

On a shell that does not expand `*` (for example Windows `cmd`), pass test files explicitly
or run them from Git Bash. Node's native TypeScript type stripping is what lets
`cardRules/*.test.ts` run without a build step.

On Windows, a running dev server can lock `target/debug/app.exe` and block a test build.
Stop the server first, or verify compilation with `cargo check --tests`, or point
`CARGO_TARGET_DIR` at a separate build directory.

## Test database

`src/testing.rs` builds the test application:

```rust
// src/testing.rs (abridged; TEST_DB_FILE is the test database name under storage/app/)
let database_url = format!(
    "sqlite://{}?mode=rwc",
    std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join(TEST_DB_FILE)
        .to_string_lossy()
        .replace('\\', "/")
);
```

It then applies `.for_testing(...)`, overrides environment values (`APP_ENV=testing`,
in-memory sessions/cache, `QUEUE_CONNECTION=sync`, `BCRYPT_ROUNDS=4`, and others) and calls
`.refresh_database()`.

Why the absolute, forward-slash URL: the framework rebases relative SQLite paths onto the
manifest directory, and sqlx 0.9 cannot rebuild a URL from a Windows path or the in-memory
sentinel. This form is required for the suite to run on Windows.

`refresh_database()` gives each test an isolated database in a rolled-back transaction. Do
not write manual table cleanup, do not create tables inside tests, and keep
`refresh_database()` enabled. The test runner leaves `storage/app/testing*.sqlite` files
behind; they are disposable, and `storage/app/` is gitignored.

## Conventions for Rust tests

- Start with `use laravel::testing::prelude::*;`.
- Feature test shape:

  ```rust
  #[laravel::test]
  async fn behavior(app: Application) -> laravel::Result<()> {
      let user = User::factory().create().await?;
      app.get("/decks")
          .acting_as(&user)
          .await
          .assert_ok()
          .assert_inertia()
          .component("Decks/Index");
      Ok(())
  }
  ```

- Use model factories and named states for records; create per-test data inline.
- Use `app.get/post/patch/delete`, `.acting_as(&user)`, `.json(...)`, `.form(...)`.
- Assert responses, database state and dispatched work with the framework assertions.
- Use subsystem fakes (for example `queue::fake`) when a test triggers side effects.
- Test application behavior, not framework behavior. Do not invoke `schedule:run`; call the
  scheduled command or job directly.
- Put tests by resource in `tests/`. Keep pure engine tests as plain `#[test]` where no
  application is needed.

## Conventions for engine tests

For a new command or card behavior, cover at least:

1. legal actions include it only when allowed;
2. the transition produces the expected state and events;
3. an illegal or unsupported attempt returns the right `GameError` and leaves state
   unchanged;
4. zone changes allocate a new object id;
5. replay is deterministic and the state round-trips through JSON.

A new card that reuses an existing engine block is covered by `tests/cards_library.rs`; only a
new primitive or interaction needs a new engine test.

Add HTTP tests in `tests/authoritative_games.rs` when a command can be submitted through
`POST /tables/{code}/authoritative/commands`: cover authorization, seat mapping, stale
revision, malformed input and the resulting view. Hidden information must be asserted absent
(for example `.assert_json_missing_path("view.players.1.hand")`).

## Conventions for frontend tests

- A pure module in `resources/js/lib/cardRules/` gets a colocated `*.test.ts` using
  `node:test` and `node:assert/strict`.
- A React component behavior gets a Vitest test, such as
  `resources/js/components/tabletop/StackOverlay.test.ts`.
- After frontend changes, run `npm run types:check` and `npm run check`; the typecheck is
  config-aware and does not allow implicit imports.

## What not to do

- Do not test framework routing, middleware, validation internals or scheduler plumbing.
- Do not promote a coverage row because tests exist; the ledger requires all abilities and
  an independent review.
- Do not use the coverage gate as a substitute for behavior tests. The gate validates the
  CSV, not the game.
- Do not rely on a throwaway script for verification; add a real test.

## CI

`.github/workflows/ci.yml` runs two jobs:

- Rust: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`.
- Frontend: `npm ci`, `npm run types:check`, `npm run check`, `npm run build`.

CI uses PostgreSQL for the Rust job, while local development and tests default to SQLite.
The test URL in `src/testing.rs` keeps local SQLite tests portable.
