# ManaForge Documentation

ManaForge is a Magic: The Gathering tabletop and rules-playtest application built as a
Laravel for Rust app (`laravel-rust` 0.1.4) with an Inertia v3 + React 19 + TypeScript +
Tailwind v4 frontend. It stores a local Scryfall printing catalog, builds and imports
decks, hosts playtest tables, and ships two rules paths: a client-owned legacy tabletop
and an experimental server-authoritative rules engine written in Rust.

## Architecture map

```
Browser (Inertia + React 19)
  Pages: Welcome, Lobby, Cards, Decks, Profile, Auth
  Tables/Show.tsx  ── legacy tabletop: all game state lives in the browser
        │  PATCH /tables/{code}  (full state_json, last write wins)
        │  GET   /tables/{code}/state
        │
        └─ no authoritative-mode UI yet

Rust server (src/main.rs → src/app.rs)
  routes/web.rs
    ├─ resource handlers  → models → SQLite
    ├─ tables handlers    → game_tables.state_json
    └─ authoritative handlers → services/authoritative_games.rs
                                  ↓
                              game/mod.rs (deterministic rules core)
                                  ↕
                              game/cards/library/ (CardDefs by card type)
                                  ↓
                              authoritative_games.state_json

SQLite: storage/app/database.sqlite
  users, cards, decks, deck_cards, game_tables, authoritative_games, ...
```

## Documentation index

| Page | What it covers |
| --- | --- |
| [Handoff](HANDOFF.md) | Current implementation state, engine mechanics, generator workflow and next blocks — read this to continue the card work |
| [Getting started](getting-started.md) | Local setup, database, catalog sync, run, test and lint commands |
| [Card pipeline](card-pipeline.md) | Catalog, coverage ledger, audit batches, implementation and verification |
| [Rules engine](rules-engine.md) | Rust definitions, state, commands, events, views, revisions, bots, persistence and endpoints |
| [Frontend](frontend.md) | Inertia pages, legacy tabletop, bot engine, card rule modules and the stack |
| [Testing](testing.md) | Test suites, commands, test database setup and conventions |

## The two rules paths

| Path | Owner of state | Where the rules live | Status |
| --- | --- | --- | --- |
| Legacy tabletop | Browser (`game_tables.state_json`) | TypeScript: `resources/js/lib/mtgRules.ts`, `resources/js/lib/cardRules/`, `resources/js/lib/botEngine.ts` | Working but heuristic; do not add new rules here |
| Authoritative mode | Server (`authoritative_games.state_json`) | Rust: `src/game/mod.rs` + `src/game/cards/` | Experimental; card-type library, 2,800+ cards implemented (live ledger) |

New rules work belongs in the authoritative path. The legacy tabletop remains useful as
the play UI and as a source of mechanics prototypes, but its rules are not trusted state.

## Current status (2026-12-04 snapshot)

See [HANDOFF.md](HANDOFF.md) for the live state and the continuation plan. The ledger holds
roughly 2,800 `implemented`, 970 `audited`, 30,300 `pending`, 0 `verified` and 0 complete
batches; the generic harness and all engine tests pass.

- Catalog: 34,070 printings in the local `cards` table / `database/card-rules/coverage.csv`.
- Authoritative engine: a data-driven card core covering mana and lands, combat keywords
  (including protection and ward), vehicles and crew, cycling, auras, equipment, modal and
  compound spells, hybrid/phyrexian/kicker/additional costs, X spells, dynamic amounts and
  conditions, counterspells, triggers with target selection, counters, tokens, discard,
  exile, scry/surveil/mill/tutors, optional choices and conditional static bonuses.
  Schema version 4, 20 life per seat, Main/Blockers phases and basic combat. Anything the
  engine cannot execute is `Unsupported` and fails closed. The full mechanic list lives in
  [HANDOFF.md](HANDOFF.md).
- Legacy tabletop: extensive client-side sandbox logic, including bots, but not
  independently verified card by card.
- Frontend: there is no authoritative-mode UI yet; the table page is the legacy client.

These numbers move as cards are implemented. Run the ledger checker for the live totals:

```bash
node database/card-rules/check-coverage.mjs
```

## Where to start

| I want to... | Read |
| --- | --- |
| Run the app and its checks | [Getting started](getting-started.md) |
| Understand how a card goes from audit to verified | [Card pipeline](card-pipeline.md) |
| Change or extend the server rules | [Rules engine](rules-engine.md) |
| Work on the table, bots or card inspectors | [Frontend](frontend.md) |
| Add or debug tests | [Testing](testing.md) |

## Repository landmarks

- `src/app.rs` — application configuration: migrations, session auth, web/api/channel
  routes, and the Inertia middleware.
- `src/routes/web.rs` — all browser-facing routes.
- `src/http/handlers/` — resource handlers for auth, profile, cards, decks, tables and
  authoritative games.
- `src/models/` — `Card`, `Deck`, `DeckCard`, `GameTable`, `AuthoritativeGame`, `User`.
- `src/services/` — Scryfall integration and the authoritative compare-and-update store.
- `src/game/` — the authoritative rules core (`mod.rs`) and the card-type card library
  (`cards/library/creatures.rs`, `spells.rs`, `artifacts.rs`, `equipment.rs`, `auras.rs`,
  `enchantments.rs`, `lands.rs`)
- `database/migrations/` — forward-only schema migrations.
- `resources/js/` — Inertia pages, components and client rule modules.
- `tests/` — Rust integration tests, including the generic card harness
  `tests/cards_library.rs`.
- `.agents/skills/card-system/SKILL.md` — the operational card pipeline skill.

## Non-negotiables

- Authoritative clients submit commands, never state, seat identity or revisions they did
  not receive.
- Hidden information never leaves the server.
- Rejected commands are atomic: state must not change.
- Unsupported cards fail closed; there is no TypeScript fallback in authoritative games.
- A card is `verified` only after implementation tests and independent review; audits,
  parser matches and generated prose are not evidence.
