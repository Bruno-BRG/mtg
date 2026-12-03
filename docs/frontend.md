# Frontend

The frontend is Inertia v3 + React 19 + TypeScript + Tailwind v4, built with Vite Plus.
`resources/js/app.tsx` boots Inertia; pages live under `resources/js/pages/` and are rendered
by Rust handlers through `inertia::render`.

## Page map

| URL | Page component | Handler |
| --- | --- | --- |
| `/` | `resources/js/pages/Lobby/Index.tsx` | `tables::index` |
| `/login`, `/register` | `resources/js/pages/Auth/Login.tsx`, `Register.tsx` | `auth` |
| `/profile` | `resources/js/pages/Profile/Edit.tsx` | `profile` |
| `/cards` | `resources/js/pages/Cards/Index.tsx` | `cards::index` |
| `/decks`, `/decks/{deck}` | `resources/js/pages/Decks/Index.tsx`, `Show.tsx` | `decks` |
| `/tables/{code}` | `resources/js/pages/Tables/Show.tsx` | `tables::show` |

`resources/js/layouts/AppLayout.tsx` provides the shell: brand, Play/Decks/Cards navigation,
avatar, flash toasts and optional art backdrop. Shared props (`auth.user`, `status`, app
name) come from `src/http/middleware/handle_inertia_requests.rs`.

Unwired files: `resources/js/pages/Welcome.tsx` and `src/http/handlers/welcome.rs` exist,
but `/` is routed to `tables::index`, so the lobby page is what renders. Do not assume the
Welcome page is part of the live flow.

## Legacy tabletop

`resources/js/pages/Tables/Show.tsx` (about 3,900 lines) is the play surface and the owner of
legacy game state.

- It parses `table.state_json` into zones (`library`, `hand`, `battlefield`, `graveyard`,
  `exile`, `commandZone`), life, poison, mana pool, turn, phase, opponents, stack, equipped
  map and per-turn counters.
- It keeps local React state for the match and renders `components/tabletop/*`.
- Every mutation is debounced by 450 ms and sent as a full-state `PATCH
  /tables/{code}` with `turn_number`, `active_seat`, `current_phase` and `state_json`.
- "Pull from server" reads `GET /tables/{code}/state`; there is an auto-sync toggle and an
  undo stack.
- The server validates only the request shape (`state_json` is required), not the game
  state. It is last-write-wins, which is why authoritative tables lock `PATCH` with `409`.

Rules helpers used by the page:

- `resources/js/lib/mtgRules.ts` — format rules, mana-cost parsing and spending, effective
  power, keyword checks, playability/timing, targeting specs, phase triggers and a
  text-based effect parser.
- `resources/js/lib/cardRules/` — per-card and per-mechanic pure modules.
- `resources/js/lib/botEngine.ts` — in-browser bots.
- `resources/js/components/tabletop/StackOverlay.tsx` — spell and trigger stack UI/model.

This path is a sandbox: it is useful for prototyping and play, but its outcomes are not
evidence for the coverage ledger and new rules must not be added here.

## Bot engine

`resources/js/lib/botEngine.ts` gives each bot a real `OpponentState`: library, hand,
graveyard, exile, command zone, battlefield, life, poison, commander, commander damage,
floating mana and elimination flag. Cards are stored by `key` and resolved through a static
blueprint catalog, keeping persisted state small.

Key behaviors:

- `createInitialOpponents(format, startingLife, seed)` builds deterministic seats from
  seeded randomness.
- Bots run phases (`untap`, `upkeep`, `draw`, `main1`, `combat`, `main2`, `end`) through
  `runBotStep`, which returns updated opponents, events, logs and the next phase.
- Mana payment uses the shared `cardRules` helpers rather than a separate approximation.
- Bots can cast, attack, block, remove permanents and deal commander damage; `defendAgainst`
  and `runCombat` handle combat against the human seat.
- Bot events (`damage_you`, `remove_your_permanent`) are applied by the table page.

This engine is client-only. The authoritative bot is a separate Rust policy
(`choose_bot_action`), not this code.

## Shared rules modules

`resources/js/lib/mtgRules.ts` is the general helper layer. It is pure and side-effect free:
it answers questions but does not own state.

| Area | Examples |
| --- | --- |
| Format rules | starting life, commander tax, commander damage, mulligan, hand size |
| Mana | parse costs, hybrid costs, X, colored/generic payment, spending |
| Board queries | effective power, keywords, tokens, equipment, planeswalkers, summoning sickness |
| Timing | can play now, instant speed, land drops, tap abilities |
| Effects | draw, life, scry/surveil, tutor, tokens, proliferate, removal, counters, damage |

The parser is regex/heuristic; it is not a complete Magic rules implementation.

## Per-card and per-mechanic modules

`resources/js/lib/cardRules/` contains pure, engine-neutral modules. Each has a colocated
`*.test.ts` run with `node --test`.

| Module | Cards / mechanic |
| --- | --- |
| `fixed-mana.ts` | Sol Ring, Llanowar Elves, Elvish Mystic, Fyndhorn Elves |
| `chosen-mana.ts` | Arcane Signet, Fellwar Stone, Birds of Paradise |
| `filtered-mana.ts` | Gruul Signet, Talisman of Impulse and costed/choice-filtered mana |
| `mana-activation.ts` | Shared activation and payment helper used by bots |
| `restricted-mana.ts` | Delighted Halfling |
| `bloom-tender.ts` | Bloom Tender |
| `rhonas.ts` | Fanatic of Rhonas |
| `xenagos.ts` | Xenagos, God of Revels |
| `equipment.ts` | Lightning Greaves, Swiftfoot Boots and equip/target legality |
| `land-search.ts` | Sakura-Tribe Elder, Wood Elves |
| `recursion-power.ts` | Eternal Witness, Goreclaw, Terror of Qal Sisma |
| `battlefield-entries.ts` | The Great Henge entry trigger |
| `trigger-stack.ts` | Triggered-ability stack core (APNAP ordering, LIFO) |

These modules are shared by the human inspector and bots where wired, but the wiring is
partial: bots only use modules reachable from their own battlefield and deck, and several
modules are not exercised in a browser match. Module-level tests do not promote a card.

## Stack overlay

`resources/js/components/tabletop/StackOverlay.tsx` models two stack item kinds:

- `SpellStackItem` — a spell cast from hand or the command zone, with parsed effects.
- `GreatHengeTriggerStackItem` — a triggered ability, which is not a spell and resolves
  even if its source has left the battlefield.

`normalizeStackItems` keeps older saved tables readable. `trigger-stack.ts` supplies the
ordering rules (active player's triggers first, so they resolve last; last-in-first-out) and
`battlefield-entries.ts` supplies the Great Henge entry primitive. The stack UI is part of
the legacy client, not the Rust engine.

## Other libraries and components

- `deckAnalytics.ts` — role classification, game changers, fast mana, known combos, opening
  hand stats and bracket analysis.
- `bracketGoal.ts` — bracket position and swap planning.
- `starterDeck.ts` — fallback Commander deck used by the ready room.
- `cosmetics.ts` — sleeves, playmats, finishes, avatars and colors.
- `cardArt.ts` / `cardMotion.ts` — art URL selection and motion preferences.
- `components/` — `ProxyCard`, `SleeveBack`, `TiltCard`, `ManaSymbols`, deck panels and the
  tabletop components (`TableCard`, `OpponentSeat`, `ManaPoolBar`, `LibrarySearchModal`,
  `ScryModal`, `TableReadyRoom`, `SpellVfxLayer`, `StackOverlay`).

Deck power and bracket scoring also exist on the server in `src/models/deck_power.rs`; the
frontend copy is for interactive analysis.

## Relationship to authoritative mode

The two paths currently do not meet in the UI:

- `Tables/Show.tsx` never calls `/tables/{code}/authoritative`; it saves through the legacy
  `PATCH`.
- The Rust handlers and `game/mod.rs` are reachable via HTTP and tested, but no React page
  consumes `AuthoritativeView`.
- When a table has an authoritative game, its legacy `PATCH` is locked with `409`, so a
  table page opened on such a table will show a sync error if it tries to save.

Building the authoritative client would mean rendering `GameView` and `legal_actions` from
`GET /tables/{code}/authoritative`, submitting `{ expected_revision, command }` to the
commands endpoint, and dropping local rules authority. Until then, treat
`Tables/Show.tsx` as a legacy-only play surface.
