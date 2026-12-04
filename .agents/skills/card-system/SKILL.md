---
name: card-system
description: Explains ManaForge's card pipeline end to end — the printing catalog, coverage ledger, audit batches, Rust rules engine, authoritative online mode, legacy tabletop client, bots — and how to add and verify a card. Use when implementing or verifying cards, auditing a batch, changing the rules engine, or touching the authoritative game endpoints.
---

# ManaForge Card System

ManaForge is a Magic: The Gathering tabletop built as a Laravel for Rust application (`laravel-rust` 0.1.4) with an Inertia + React frontend. Two rules paths exist side by side:

- **Legacy tabletop** — client-owned state in `GameTable.state_json`, advanced by `PATCH /tables/{code}`. Rules and bots run in TypeScript in the browser.
- **Authoritative mode** — server-owned, deterministic Rust state in `authoritative_games`. Clients submit engine commands only; the server validates, applies, and persists atomically.

Authoritative mode is the future and is deliberately bounded. Do not extend the legacy path with new rules, and do not describe the catalog as complete based on audits or parser matches.

## What each part does

| Area | Path | Responsibility |
| --- | --- | --- |
| Printing catalog | `cards` table, `src/models/card.rs`, `src/http/handlers/cards.rs` | Scryfall printings and metadata used by decks, search, and images |
| Coverage ledger | `database/card-rules/coverage.csv` | One row per printing: `batch,scryfall_id,name,status` |
| Ledger checker | `database/card-rules/check-coverage.mjs` | Validates rows and reports totals or a batch gate |
| Audit notes | `database/card-rules/audits/batch-NNN-slice-NN.md` | Oracle-text review and the mechanics a card needs |
| Rules core | `src/game/mod.rs`, exported by `src/lib.rs` | Versioned state, definitions, commands, events, legal actions, views, errors, bots |
| Persistence | `authoritative_games` table, `src/models/authoritative_game.rs` | Owner, revision, `table_code`, `state_json`, `seats_json` |
| Atomic writes | `src/services/authoritative_games.rs` | `find_for_table`, `save_if_revision` (compare-and-update) |
| HTTP boundary | `src/http/handlers/authoritative_games.rs`, `src/routes/web.rs` | Seat-scoped view, command submission, bot step, legacy write lockout |
| Engine tests | `tests/game_core.rs`, `tests/authoritative_games.rs` | Deterministic transitions, hidden information, authorization, conflicts |
| Legacy client rules | `resources/js/pages/Tables/Show.tsx`, `resources/js/lib/cardRules/`, `resources/js/components/tabletop/` | Client-side sandbox rules, trigger stack, inspectors |
| Legacy bots | `resources/js/lib/botEngine.ts`, `mana-activation.ts` | Heuristic bot play for legacy tables only |

## Status model

`coverage.csv` uses four statuses, in order:

1. `pending` — no complete review recorded. **Not** a claim that the card is unsupported.
2. `audited` — Oracle text read and the required mechanics documented in an audit note.
3. `implemented` — every ability is implemented in the engine and behavior tests pass.
4. `verified` — an independent reviewer reran the tests and checked human and bot parity, card faces, costs, choices, timing, and relevant edge cases.

A batch is complete only when all 100 rows are `verified` and `node database/card-rules/check-coverage.mjs <batch>` exits 0. The gate validates the ledger, not the game: it never replaces review or behavior tests.

Never promote a row because the card was audited, a parser matched, an AI wrote a definition, or generated tests pass. Partial cards stay `audited` with the missing behavior recorded.

## Adding a card

1. **Identify the rules identity.** Use `oracle_id` for the rules object and `scryfall_id` for the printing. Two printings share one implementation only after their rules and faces are confirmed equivalent; otherwise they need separate definitions and tests. Nonplayable objects and incomplete metadata must be classified explicitly.

2. **Audit first.** Read the Oracle text and record the exact mechanics, choices, timing, costs, and edge cases in the current batch's slice note. Set the printing's row to `audited`. Oracle text and AI output are proposals; deterministic validation rejects anything unknown.

3. **Define it in the engine.** Extend `CardDefinition` in `src/game/mod.rs` (or the card-type data files under `src/game/cards/library/` as the subset grows) with the smallest representation the rules need. A definition the engine cannot execute must stay `Unsupported { oracle_id }`; it fails closed with `GameError::UnsupportedCard` instead of falling back to heuristics or the TypeScript rules engine.

4. **Implement commands and resolution.** Add the legal actions in `Game::legal_actions` and the transition in `Game::apply`. Keep every transition atomic: a rejected command must leave state unchanged. Zone changes create new object identities (`next_object_id`); hidden zones stay hidden. Persist a seed for random decisions so a game is replayable.

5. **Test behavior, not prose.** Add deterministic engine tests in `tests/game_core.rs` (or a mechanic test file) for legal actions, transitions, rejection without mutation, object identity, and replay. Add HTTP tests in `tests/authoritative_games.rs` when the card is reachable through the command endpoint. Test the actual card behavior the audit note promises; do not test framework behavior.

6. **Verify independently.** Promote to `implemented` only when all abilities are present and the tests pass. Promote to `verified` only after a separate reviewer reruns the tests and confirms human and bot outcomes match. Update every affected printing row individually, then run the batch gate.

### Runtime wiring

`Game::experimental_starter(seed)` builds the fixed opening both seats share: three Forests and two vanilla creatures in hand, ten Forests and five creatures in the library, with globally unique object ids. `src/http/handlers/authoritative_games.rs::store` persists it and maps the table host to seat 1. Every other seat is bot-controlled until a seat claim exists.

## Authoritative mode boundary

- **Seat identity comes from the database, never the request.** `seats_json` maps seat numbers to user ids (for example `{"1": 42}`). The handler derives the acting `PlayerId` from the authenticated user; an unmapped user gets `403`.
- **Views are per seat.** `Game::view_for` exposes the viewer's hand, battlefield and mana, plus counts for opponents' hands and libraries. It never returns other hands, libraries, or the seed. `GameView` is the only state a client receives.
- **Revisions are compare-and-update.** Commands carry `expected_revision`; `apply_at_revision` rejects a stale value with `GameError::StaleRevision` (`409`), and `save_if_revision` performs an atomic `WHERE id = ? AND owner_id = ? AND revision = ?` update. A failed compare returns `409` and writes nothing.
- **Errors map deliberately.** Stale revision and lost races are `409`; no priority, illegal action, and unsupported cards are `422`; invalid internal state is `500`.
- **Legacy writes are locked.** While a table has an `authoritative_games` row, `PATCH /tables/{code}` returns `409`, including attempts to change status or mode.
- **Bots use the same engine.** `choose_bot_action` selects only from `legal_actions` of the bot's own view. The owner may advance one bot seat at a time through `POST /tables/{code}/authoritative/bot`; the endpoint refuses when the priority seat is human-controlled.

### Routes

```
POST /tables/{code}/authoritative           start the mode (host only, once)
GET  /tables/{code}/authoritative           the caller's view and legal actions
POST /tables/{code}/authoritative/commands  { expected_revision, command }
POST /tables/{code}/authoritative/bot       one engine action for a bot seat (owner only)
```

Commands are JSON, tagged by `type`: `play_land`, `tap_land`, `cast_creature`, `pass_priority`. The endpoint deserializes straight into `game::Command` from the raw body because the framework's validated-input structs cannot hold data-carrying enums.

## Batch audits

The catalog holds 34,070 printings. Batches are 100 consecutive local card IDs; ten agents each take a slice of ten: batch N, slice k = rows `(N-1)*100 + (k-1)*10 + 1` to `+10`.

```
node database/card-rules/check-coverage.mjs         # totals and complete batches
node database/card-rules/check-coverage.mjs 1       # gate for batch 1; nonzero until all rows verified
```

The checker enforces the header, contiguous batch numbering, duplicate ids, and valid statuses. When a worker returns ids from a neighbouring slice, correct the note rather than accepting it. Report the real counts; never round audits or implementations into "done".

## Testing

- `cargo test` — all suites; `cargo test --test game_core` and `cargo test --test authoritative_games` for the engine boundary.
- `cargo fmt --check`, `cargo clippy --all-targets`.
- `npm run types:check`, `npm run check` for frontend work.
- `node --test resources/js/lib/cardRules/*.test.ts` for the client rules modules; `npx vitest run` for component tests.
- The test application sets `DATABASE_URL` in `src/testing.rs` to an absolute, forward-slash SQLite URL under `storage/app/testing.sqlite`. `refresh_database` rebases relative paths onto the manifest directory, and sqlx 0.9 cannot rebuild a URL from a Windows path or the in-memory sentinel, so this form is required on Windows.

## Non-negotiables

- Unsupported cards fail closed; no heuristic or TypeScript fallback in authoritative games.
- Clients never submit authoritative state, seat identity, or revisions they did not receive.
- Hidden information never leaves the server.
- Rejections are atomic.
- Definitions and tests are evidence; audits, prose, and generated text are not.
- Human and bot must share one engine and one rules outcome before a card is `verified`.
