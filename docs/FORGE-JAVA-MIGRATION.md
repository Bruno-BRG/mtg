# ManaForge on Forge and Spring Boot: migration plan

**Decision.** ManaForge keeps its React front-end and gets a Spring Boot backend. Forge, pinned at `b1eebd8c`, is the only rules engine. The Rust engine, the Laravel and Inertia server, and the old rules documentation are removed from the tree. Git keeps them: tag `rust-laravel-final` marks the last commit that contains them.

This plan replaces the earlier draft that kept the Rust app running beside the new one. That draft was written for a gradual cutover. The current direction is a full conversion, so the cutover gates are reduced to the checks that still matter.

## Architecture

```text
React (resources/js, Vite)  ──HTTP JSON + SSE──▶  Spring Boot (backend/)
                                                    ├─ auth, profile, cards, decks, tables   ──▶ PostgreSQL
                                                    ├─ match journal (write-ahead)           ──▶ PostgreSQL
                                                    └─ engine (in-process Forge host)
                                                          ├─ Forge rules, card scripts, AI   (forge/)
                                                          └─ HumanController: prompts ↔ browser choices
```

- **Forge owns game state and rules.** The browser renders the seat view and submits one option. It never sends board state.
- **The backend owns the boundary.** It derives the seat from the caller's place at the table, never from the request. It sends prompts only to the seat that owes the decision. It accepts a choice only if `revision` and `prompt_id` match the pending prompt, and the option was offered. Hidden zones (opponent hand, libraries, face-down cards) are never built into a view.
- **Forge runs in-process.** There is no child JVM. Forge's statics (`MyRandom`, `FModel`, `GuiBase`) are shared, so every engine step runs under one `EngineLock`. Each match sets its own RNG at the start of each locked step, and a waiting human releases the lock. The prototype's child-process bridge is not carried over.
- **Restart recovery is seeded replay.** The journal stores the seed, every seat's deck and kind, the Forge revision, and every accepted choice with its seat and `optionKey`. After a restart, the first touch of a match replays the journal. If a replayed prompt does not match its recorded `optionKey`, the match is marked `error`. It is never resumed on a different game.

Engine contract: `backend/src/main/java/com/manaforge/engine/api/`. HTTP contract: [`docs/API.md`](API.md).

## Repository after the migration

| Path | Contents |
| --- | --- |
| `forge/` | Vendored Forge at `b1eebd8c`, GPL-3.0. Only the Java modules the engine uses (`forge-core`, `forge-game`, `forge-ai`, `forge-gui`) and the resources they load. Pinned in `forge/README.md`. |
| `backend/` | Spring Boot 3.5 (Java 21), Maven. Packages: `engine` (Forge host), `auth`, `cards`, `decks`, `tables`, `web`, `persistence`. Flyway migrations in `src/main/resources/db/migration`. |
| `resources/js/`, `resources/css/`, `index.html`, `vite.config.ts`, `package.json` | The existing React app. Inertia and Laravel are removed; routing uses react-router and `fetch`. |
| `Dockerfile`, `docker-compose.yml`, `.dockerignore` | One image for the backend (serves the built React app) and PostgreSQL. |
| `docs/API.md`, `docs/FORGE-JAVA-MIGRATION.md`, `README.md`, `AGENTS.md` | The only documentation kept. |

## Forge trim policy

The pinned upstream has about 34k card scripts in `forge-gui/res/cardsfolder` (about 25 MB). They stay, because they are the card database.

Kept: `forge-core`, `forge-game`, `forge-ai`, `forge-gui` (Java for `FModel`, `StaticData`, deck and card loading, and the AI); `res/cardsfolder`, `res/editions`, `res/blockdata`, `res/formats`, `res/tokenscripts`, `res/defaults`, `res/ai`, `res/setlookup`, and any other resource the headless smoke test loads.

Removed: `forge-gui-desktop`, `forge-gui-android`, `forge-gui-ios`, `forge-gui-mobile`, `forge-gui-mobile-dev`, `forge-installer`, `forge-lda`, `adventure-editor`, the upstream `docs/` and `.github/`, and the resource folders for skins, fonts, music, sound, adventure, conquest, quest, rogue, puzzle, tutorial, draft, sealed, cube, deck generation, and genetic AI decks. Each removal is checked by a headless match: if a removed resource turns out to be needed, it is restored and recorded.

A headless `GuiBase` replaces `GuiDesktop`. It supplies only the asset directory and the preferences that `FModel` reads.

## Engine host (backend/engine)

- **Startup.** `FModel` loads the card database once, in a background thread. `/api/health` reports `engine: loading` until it finishes. Matches are refused with 503 until then.
- **Match execution.** Each match runs on its own virtual thread. A human decision parks the match thread: it releases `EngineLock`, waits on a future, and reacquires the lock when a choice arrives. The HTTP thread only completes that future. It never runs Forge code.
- **Choices.** A choice is journaled (write-ahead) before the future completes. A journal failure rejects the choice and leaves the game unchanged.
- **Deck checks.** Before any engine work, `EngineCatalog.unresolved` lists every card name Forge cannot resolve. Resolution prefers set code and collector number, then the name. Split and double-faced names resolve to the front face only when the back face matches.
- **Supported formats (first gate).** Constructed and Commander, with two to four seats. Each seat is a person or the Forge bot. Sideboards are ignored. Commander decks need one or two commanders. Other formats are added only after their checks and browser tests pass.
- **Views.** Built per seat from Forge objects. Opponent hand, libraries, and face-down cards are reduced to counts and placeholders. Stack items show public text only.
- **Prompt kinds the UI supports.** Priority (play land, cast, activate), targets, modes, choose-card, choose-player, confirm, opening hand, play or draw, attackers, blockers. A prompt the UI cannot show is not sent; Forge's default answers apply instead, and the match view says so.
- **Blocks.** Forge asks the defender to declare blockers only when one of their creatures can block (`PhaseHandler.declareBlockersFor`). A seat with no creatures gets no blockers prompt. That is Forge's behaviour, not a missing prompt.

## Data

- **Catalog.** `cards` holds Scryfall printings (34,070 in the current database). The one-off importer reads the SQLite catalog at `import/database.sqlite` into PostgreSQL. `ScryfallCatalogUpdater` reads Scryfall's Oracle bulk data after startup and daily, and adds the cards the catalog lacks that Forge resolves, then every scripted card still missing, matched to a Scryfall printing by set and collector number or name, or built from the script when no printing is listed (see `EngineCatalog.scriptedCards`). Printing ids are preserved, so deck contents and image URLs stay valid.
- **Accounts.** The existing `users` rows move over, with their BCrypt hashes. Laravel `$2y$` hashes verify under Spring Security. Cosmetic columns move unchanged.
- **Decks and tables.** `decks`, `deck_cards`, and `game_tables` keep their columns. `game_tables.state_json` and the legacy tabletop are removed. The new `matches` and `match_choices` tables hold the journal.
- **Card images.** Proxied from Scryfall and cached under `data/card-images/`. The cache is not in git.

## Front-end changes

- Inertia pages are replaced by route components that load their data with `fetch`. Shared props move into a small `useSession` hook.
- The legacy rules code is removed (`lib/botEngine.ts`, `lib/cardRules/`, `lib/mtgRules.ts` and their tests). The browser no longer computes outcomes.
- `Tables/Show` becomes the Forge table. It renders `MatchView`, sends `choices`, and follows the SSE stream. The existing components (`TableCard`, `StackOverlay`, `ManaPoolBar`, the modals, `OpponentSeat`) are kept where their props fit, and the visual style does not change.
- The Welcome page keeps its shader. The Laravel logo is replaced.

## Docker

- `Dockerfile`: stage 1 builds the React app with Node 24. Stage 2 builds the Forge modules and the backend with Maven on Temurin 21, copying `dist/` into the jar's static resources. Stage 3 is a JRE image that runs the jar as a non-root user.
- `docker-compose.yml`: `db` (PostgreSQL 17, volume) and `app` (port 8080, `SPRING_PROFILES_ACTIVE=prod`).
- Local development uses the `local` profile with an H2 file database and the Vite dev server proxying `/api`. Docker is not installed on the machine where this migration was written, so the image build is checked by review and by the CI workflow, not run locally.

## Removal inventory

Removed in this migration:

- Rust: `src/`, `tests/`, `Cargo.toml`, `Cargo.lock`, `build.rs`, `rustfmt.toml`, `.cargo/`, `target/`.
- Laravel: `database/` (migrations, seeders, the card-rules ledger, audits, generators, `engine-gaps.csv`), `resources/views/`, `public/build/`, `public/hot`, `.env`, `storage/app/testing_*.sqlite`, `bootstrap/`.
- Old docs: `docs/HANDOFF.md`, `docs/card-pipeline.md`, `docs/rules-engine.md`, `docs/testing.md`, `docs/frontend.md`, `docs/getting-started.md`, `.agents/skills/` (Laravel and Rust skills).
- Untracked card pools: `.card-pools/` (61 MB, generated by the old card-rules pipeline).
- Legacy client rules: `resources/js/lib/botEngine*`, `lib/cardRules/`, `lib/mtgRules*`.

`storage/` is removed. The catalog copy is `import/database.sqlite` (gitignored). The compose `catalog-import` profile and the local importer both read it.

Not touched: `.claude/worktrees/forge-headless-prototype/` (a separate worktree on branch `forge-headless-prototype`, with uncommitted prototype work). It can be removed with `git worktree remove` once its ideas are merged.

## Person decisions

`HumanController` extends Forge's `PlayerControllerAi`, so every `PlayerController` decision it does not override is silently answered by the AI for a person's seat. The table states, for each public decision method, whether a person is asked.

**Prompted** — `HumanController` overrides the method and offers the decision as a prompt of options:

| Area | Methods |
| --- | --- |
| Priority and casting | `chooseSpellAbilityToPlay`, `playChosenSpellAbility`, `getAbilityToPlay`, `playSpellAbilityNoStack`, `playSaFromPlayEffect`, `playTrigger`, `chooseModeForAbility`, `chooseTargetsFor`, `chooseNewTargetsFor` (a copy's new targets: first whether to change any, then one prompt per target, keeping the divided damage), `chooseTarget`, `chooseOptionalCosts` |
| Numbers, colours and names | `announceRequirements`, `chooseNumber` (min/max), `chooseNumber` (list), `chooseNumber` (with effect params), `chooseNumberForKeywordCost`, `chooseNumberForCostReduction`, `chooseColor`, `chooseColorAllowColorless`, `chooseColors`, `chooseSomeType`, `chooseCardName` (predicate), `chooseCardName` (list), `chooseSingleCardFace` (list), `chooseSingleCardState` |
| Confirmations | `confirmAction`, `confirmPayment`, `confirmBidAction`, `confirmTrigger`, `confirmReplacementEffect`, `confirmStaticApplication`, `chooseSingleReplacementEffect`, `chooseSingleStaticAbility`, `chooseBinary` (two-way), `chooseBinary` (with effect params), `chooseFlipResult`, `chooseProtectionType`, `chooseKeywordForPump`, `chooseCounterType`, `chooseCardsPile`, `vote` |
| Cards and entities for effects | `chooseCardsForEffect`, `chooseCardsForEffectMultiple`, `chooseSingleEntityForEffect`, `chooseEntitiesForEffect`, `chooseSpellAbilitiesForEffect`, `chooseSingleSpellForEffect`, `chooseSingleCardForZoneChange`, `chooseCardsForZoneChange`, `choosePermanentsToSacrifice`, `choosePermanentsToDestroy`, `chooseCardsToDiscardFrom`, `chooseCardsToDiscardUnlessType`, `chooseCardsToDiscardToMaximumHandSize`, `chooseCardsToDelve`, `chooseCardsForConvokeOrImprovise`, `chooseCardsForSplice`, `chooseCardsToRevealFromHand` |
| Costs and mana | `chooseCardsForCost`, `payManaCost`, `applyManaToCost`, `payCostToPreventEffect`, `payCostDuringRoll`, `payCombatCost`, `getCostDecisionMaker`, `choosePlayerToAssistPayment`, `helpPayForAssistSpell` |
| Order and libraries | `orderSimultaneousSa`, `orderAndPlaySimultaneousSa`, `orderMoveToZoneList`, `arrangeForScry`, `arrangeForSurveil`, `willPutCardOnTop`, `tuckCardsViaMulligan` |
| Combat | `declareAttackers`, `declareBlockers`, `orderBlockers`, `orderBlocker`, `orderAttackers`, `assignCombatDamage`, `divideShield`, `exertAttackers`, `enlistAttackers` |
| Opening and dice | `chooseStartingPlayer`, `mulliganKeepHand`, `chooseSaToActivateFromOpeningHand`, `chooseRollToIgnore`, `chooseRollToSwap`, `chooseRollSwapValue`, `chooseDiceToReroll`, `chooseRollToModify` |
| Sectors | `chooseSector` (the space sculptor assignment and Space Beleren's sector abilities) |
| Reveals | `reveal` (the card-collection overload; cards revealed to this seat) |

**AI by design** — no choice the player can make, or one the engine orders:

- `orderCosts`, `chooseManaFromPool`, `addKeywordCost`: the engine pays costs in a workable order and spends interchangeable floating mana. Forge's desktop does not ask either outside full control.
- `chooseCardsToDiscardFrom` (the convenience overload without a `DelayedReveal`): it forwards to the prompted overload.
- Identity, display and lifecycle methods are not decisions: `getGame`, `getMatch`, `getPlayer`, `getLobbyPlayer`, `isAI`, `isGuiPlayer`, `isOrderedZone`, `canPlayUnlimitedLands`, `getFullControl`, `isFullControl`, `getAnteResult`, `sideboardsByItself`, `getSideboardingReport`, `complainCardsCantPlayWell`, `cheatShuffle`, `resetAtEndOfTurn`, `autoPassCancel`, `awaitNextInput`, `cancelAwaitNextInput`, `tempShowCards`, `endTempShowCards`, `notifyOfValue`, `revealAnte`, `revealAISkipCards`, `revealUnsupported`, and the delegating `reveal` overloads.
- `sideboard` and `chooseCardsYouWonToAddToDeck` happen outside a match; decks are built before it starts.

**AI gap** — Forge's AI still answers these for a person. No deck or match this engine starts can reach them, so they stay listed rather than prompted:

- Stickers: `chooseSticker`, `chooseStickerNamePosition`, `chooseCardToKeepStickers`. Sticker sheets enter the game only from `DeckSection.Stickers`; the match spec carries a mainboard, commanders and a companion only, so no sheet is ever in play.
- Contraptions: `chooseContraptionsToCrank`, `chooseSprocket`. Contraptions enter the game only from `DeckSection.Contraptions`, which the match spec does not carry.
- Attractions: no controller decision at all (visiting is a die roll), and attractions enter from `DeckSection.Attractions`, which the match spec does not carry. Opening one is a no-op with an empty attraction deck.
- Planechase: `choosePDRollToIgnore`. `MatchRuntime` starts only `GameType.Constructed` or `GameType.Commander`, and Forge's `RollPlanarDiceEffect` does nothing outside a planar game, so even a card that rolls the planar die (Fractured Powerstone) never reaches the choice. Starting a planar game would be a new match mode, not a prompt.
- Extra starting hands: `chooseStartingHand`. Backup Plan enters from `DeckSection.Conspiracy`, which the match spec does not carry, so no extra hand is drawn.
- Unreached overload: `chooseSingleCardFace` (the predicate version is not called by any game effect; the list version is prompted).

A `ControllerCoverageTest` fails when a new `PlayerController` method arrives without a prompt or an entry here, and it checks the two overloads Forge's AI also overrides (`chooseNumber` and `chooseBinary` with effect params), which a name-only check would miss.

## Verification gates

1. **Engine.** Two overlapping matches from saved fixture decks run without a second catalog load. Each match keeps its own zones, RNG, and bot work. The Rest in Peace / Lightning Bolt fixture shows a real replacement effect.
2. **Boundary.** Stale revision, stale prompt, and unoffered option are rejected. Opponent hand and libraries never appear in a seat view. Two submissions from the same revision cannot both advance the match.
3. **Recovery.** Restarting the backend and touching a match replays the journal and reaches the same pending prompt. A replay mismatch marks the match `error`.
4. **Catalog.** The importer reproduces the row counts of the old SQLite database. A sample of imported decks resolves card by card.
5. **Front-end.** `tsc --noEmit` and `vite build` pass. In the browser against the local backend, these work: registration and login, the deck list, card search with images, deck import, a solo table, and the match start with play-or-draw. Still open: a full match played to the end in the browser. Through the API, full matches against the bot have finished, including a match where the bot attacks and the seat declares blockers.
6. **Container.** `docker compose up` starts the database and the app and serves the built UI. Not run here: see Docker above.

Performance targets (150 ms p95 for ordinary actions, 1/10/25 concurrent matches, cold-start measurements) are measured after the gates pass. They are not claimed here.

## Open items and risks

- **Licence.** ManaForge is GPL-3.0 (`LICENSE.md`), the same as the vendored Forge. The third-party notices in `forge/forge-gui/res/licenses/` ship with the image.
- **Card data.** Card scripts and images come from upstream sources. Their terms are not reviewed here.
- **Scale.** One JVM and one `EngineLock` serve every match. That is fine for a small group. More concurrency needs worker processes; the boundary in `MatchEngine` is designed so that can be added later.
- **Formats.** Only constructed and Commander, with two to four seats, are supported. The old Rust format list is not carried over.
