# ManaForge: notes for coding agents

ManaForge is a browser Magic: The Gathering table, also played on Android through ManaForge Mobile (see "Mobile app"). Forge is the only rules engine. A Spring Boot backend runs it in-process, serves the JSON API and the built React app, and keeps the match journal in PostgreSQL (H2 locally).

The Rust engine and the Laravel/Inertia server were removed. Git keeps them at tag `rust-laravel-final`. Do not restore them, and do not add rules work to the TypeScript client.

## Layout

- `forge/`: vendored Forge at `1e586452` (GPL-3.0). Four modules: `forge-core`, `forge-game`, `forge-ai` and `forge-gui`, with the resources they load. The pin and the trim list are in `forge/README.md`.
- `engine/`: Maven module `com.manaforge.engine`, the Forge host. `engine/src/main/java/com/manaforge/engine/api/` is the contract the backend calls (`MatchEngine`, `EngineCatalog`, `EngineExceptions`, `EngineTypes`). `.../internal/` holds the match runtime, the seat view projection, the engine lock and the Forge wiring.
- `backend/`: Spring Boot 3.5, Java 21, Maven. Packages: `auth`, `cards`, `config`, `decks`, `draft` (draft and sealed pods), `mobile` (what the phone app reads: its newest release and the card catalog), `persistence` (the JDBC match journal), `tables` (tables and matches), `web` (shared API types and error mapping). Flyway migrations are in `src/main/resources/db/migration`. `src/main/resources/static` is filled from `dist/` only during the Docker build. Do not commit built assets there.
- `resources/js/`: React and TypeScript front end, with react-router and `fetch`. `resources/css/` and `resources/images/` hold the styles and images. `index.html`, `public/`, `vite.config.ts`, `tsconfig.json` and `package.json` sit at the root.
- `docs/`: `ARCHITECTURE.md` explains the system with diagrams. `DESIGN.md` maps the design canvas in `docs/design/` to the CSS and pages. `API.md` is the HTTP contract and the source for JSON shapes. `FORGE-JAVA-MIGRATION.md` holds the architecture, the Forge trim policy, the verification gates and the open items.
- `mobile-release/`: the Android app the server hands out itself (`GET /api/mobile/apk`): `manaforge.apk`, its `manifest.json` and `notes.md`. A GitHub release of `mtg-mobile` with a higher version code wins over it. Each APK adds about 48 MB to the history, so replace it only when no release can be made.
- `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.env.example`: the image and the local stack. `.github/workflows/ci.yml` runs `mvn verify`, `npm run types:check`, `npm run i18n:check`, `npm run build` and a Docker build on pushes to `main`, `master` and `0.x`, and on pull requests.
- Local only, all gitignored: `import/database.sqlite` (the card catalog), `data/` and `backend/data/` (H2 files and the card image cache), and `dist/` (Vite output).

## Commands

Backend:

- All backend and engine tests, from the repo root: `mvn -B -ntp verify`. This is what CI runs.
- One backend test class: `mvn -B -ntp -pl backend -am test -Dtest=ClassName -Dsurefire.failIfNoSpecifiedTests=false`
- One engine test class: `mvn -B -ntp -pl engine -am test -Dtest=ClassName -Dsurefire.failIfNoSpecifiedTests=false`
- Backend on port 8080 with the local H2 database. `backend/pom.xml` resolves `manaforge-engine` from the local Maven repository, so install the engine first, and again after each engine change: `mvn -B -ntp -pl engine -am install -DskipTests`. Then run `mvn -f backend/pom.xml -Dspring-boot.run.profiles=local spring-boot:run`. Without the install, the run fails with "Could not find artifact com.manaforge:manaforge-engine".
- Card catalog into the local database: set `MANAFORGE_CATALOG_IMPORT_SQLITE=../import/database.sqlite` before starting. The path is relative to `backend/`, where `spring-boot:run` starts the app. The import runs at startup and can be repeated.

Front end, from the repo root:

- `npm ci`, then `npm run dev`: Vite on port 5173, proxying `/api` to 8080.
- `npm run types:check`: TypeScript without emit.
- `npm run i18n:check`: every text of the pages has its Portuguese in `lib/locales/pt-BR.ts`, and no translation is left over.
- `npm run build`: writes `dist/`.
- `npm run check` lints and checks formatting; `npm run check:fix` fixes. On Windows with `core.autocrlf=true`, the working copies are CRLF and the formatter reports every file. Check only the files you changed, for example `npx vp check <files>`.

Stack:

- `docker compose up -d`. Catalog import, once: `docker compose --profile import run --rm catalog-import`.

## Conventions

### Rules and the boundary

- The browser never computes outcomes. It renders the seat view it is sent and submits one option. Do not add rules, legality checks or board state to `resources/js`. The deck statistics and suggestions in `resources/js/lib/deckAnalytics.ts` and `bracketGoal.ts` are advice for the player, not legality.
- Every player choice goes through `MatchEngine.submit(matchId, seat, revision, promptId, optionId)`. The request must echo the `revision` and `prompt_id` of the pending prompt, and the option must be one that prompt offered.
- Never trust client seats, revisions or prompt ids. `MatchService.choose` first finds the caller's own seat at the table (`seatedMatch`, `403` when they hold none), then submits as that seat. The engine rejects a stale revision or prompt with `StaleChoice` (409), and an option that was not offered, or a seat that does not owe the decision, with `IllegalChoice` (422).
- Hidden information never appears in a seat view. `ViewProjector` reduces opponent hands, libraries and face-down cards to counts or placeholders. Any change to views needs a test that checks this.
- Forge's statics are shared, so every engine step runs under `EngineLock`. HTTP threads only complete futures. They never run Forge code.
- A choice is written to the journal before its future completes. If the write fails, the choice is rejected and the game does not change.
- Restart recovery replays the journal: seed, every seat's deck and kind (person or bot), Forge revision and accepted choices with their seat and `optionKey`. If a replayed prompt does not match its recorded `optionKey`, the match is marked `error`. Never resume a match on a different game.
- Deck checks run before any engine work. `EngineCatalog.unresolved` lists card names Forge cannot resolve. The engine also requires 7 to 250 mainboard cards, one or two commanders in a Commander deck, two to four seats each with a deck, and decks of one kind (all Commander or none). Failures answer `422`.
- Deck formats follow the official rules through `EngineCatalog.formatReport`, which uses Forge's `DeckFormat` and `GameFormat`. `DeckService` refuses card writes that break copy limits or the card pool (`422`, `errors.cards`). `MatchService.start` refuses a deck that is not legal in its own format (size, sideboard, commander, colour identity). Basic lands count as Wastes in the colour check, because the rules give them no colour identity. `casual` has no rules.
- Supported formats are constructed, Commander and Limited (decks from a draft or sealed pod), with two to four seats. Each seat is a person or the Forge bot. The engine picks the game type from the commander zone, not from the format name. Add a format only after its checks and browser tests pass.
- Before calling a migration step done, run the verification gates in `docs/FORGE-JAVA-MIGRATION.md`.

### Known gaps

Check these before assuming a rule is enforced:

- Format card pools are the vendored Forge formats at `1e586452`. Standard rotation, bans and set legality are only as current as that pin.
- Pioneer is offered by the import form only. Create offers Commander, Standard, Modern, Pauper and Casual.
- Commander bracket and Game Changers text is shown for every format.

### Code

- Check sibling classes and components before adding code, and match their patterns.
- Keep controllers thin and resource-oriented. Put logic in the domain package it belongs to.
- Write direct code with clear names. Avoid speculative repositories, interfaces and wrappers with a single implementation. Comment only where the why is not obvious.
- JSON keys are snake_case (Jackson `SNAKE_CASE`). Errors use `{ message, errors?, unresolved? }`. Statuses: `401` not signed in, `403` not allowed, `404` not found, `409` stale choice or conflict, `422` invalid data, illegal choice or unsupported deck, `502` card image source unreachable, `503` engine not ready. See `docs/API.md`.
- Schema changes are new Flyway migrations. Do not edit a migration that has already run.
- Tests are JUnit under `backend/src/test` and `engine/src/test`. Boundary and recovery changes need tests for a stale revision, a stale prompt, an unoffered option, hidden zones and journal replay. The existing ones are `MatchBoundaryTest` and `JournalRecoveryTest` in the engine. Test behaviour through the HTTP layer or the engine API, not framework internals.
- Commit subjects are short and imperative, with the area as a prefix when one applies (`Engine:`, `Decks:`), as in `git log`.

### Secrets and configuration

- Spring and ManaForge settings are in `backend/src/main/resources/application*.yml`, with environment variable overrides. `.env.example` lists the variables the Docker stack reads.
- The Forge resource directory comes from `MANAFORGE_FORGE_RES_DIR`. It defaults to `../forge/forge-gui`, which is relative to the working directory. Start the backend from `backend/`, or set the variable to an absolute path.
- Never commit `.env`, real passwords, the SQLite catalog or card images.
- Do not print secrets in logs, tests or chat.

## Mobile app

ManaForge Mobile is the Android app in the sibling repository `../mtg-mobile`. It is this web UI and this engine on a phone, not a second app:

- The APK carries this repo's `dist/` build and the `engine/` sources, copied from `../mtg` at build time. `gradle.properties` (`manaforge.commit`) records the commit it was last verified against; `patches/engine-android.patch` makes the engine run on Android (no virtual threads, no `System.Logger`, no `Stream.toList`).
- A WebView loads the UI from a small server inside the app on `127.0.0.1` (`LocalServer`). Online, `/api` is passed on to the ManaForge server (`RemoteProxy`). Offline, or for a table made on the phone, the phone answers `/api` itself (`OfflineApi`) with Forge running on the device and a SQLite journal, under the same contract as `docs/API.md`. `/api/mobile/*` on the phone is the app's own (connection, sync, images, updates), drawn by `shell.js` as a chip and a panel over the page.
- `SyncService` copies the account's profile, decks and the public decks (for the offline bots) to the phone, and the catalog through `GET /api/mobile/catalog`. Google sign-in runs in the phone's browser (`/api/auth/mobile/google` and `/finish`), since Google refuses a web view.
- The app's package is `com.manaforge.app` since 1.0.12, signed with a new key. Up to 1.0.11 it was `com.manaforge.mobile`; both can be on one phone, and the new one copies the card images of the old one (`ImageImporter`). Google sign-in hands its code to the package that asked (`app` on `/api/auth/mobile/google`).
- The page knows it is in the app by `html[data-mobile-app]` and gets the server's address in `window.__manaforgeServer`; links for other people (table invites) use `shareOrigin()` in `resources/js/lib/origin.ts`, never `window.location.origin`, which is the phone's loopback there.

**Web and mobile are one UI.** What changes on the web changes on the phone, and the reverse:

- Make every table, page and style change here, in `resources/js` and `resources/css`. Never fork a component or a page for the phone, and never put UI in `mtg-mobile` beyond its shell.
- What differs on a phone or tablet is size and touch, not features: `html[data-device='phone'|'tablet'][data-orientation]` rules in `resources/css/mobile.css` (larger tap targets through `--hud-k`, the menu and panels grown from the settings button), and touch gestures that stand in for the mouse (holding a card opens the same zoom a mouse hover opens).
- The game is played in landscape on phones and tablets. Check every UI change on the desktop and in landscape at a phone size (844×390) and a tablet size (1280×800), with the device forced in `localStorage['manaforge.device']` when the browser has a mouse, in both board views (tilted and top-down).
- A change to the engine, to `docs/API.md` or to anything the phone answers offline needs the same change in `OfflineApi`. Build and test the app from `../mtg-mobile` (`gradlew :core:test`, `gradlew :app:assembleDebug`), then bump `manaforge.commit`. Its `PLAN.md` holds the phases, the build, the emulator notes and `release.sh`; publishing a release is a deliberate step, never a side effect.

## Docs

- `README.md`: what ManaForge is, local development and Docker.
- `docs/ARCHITECTURE.md`: system, packages, choice flow, recovery and data, with diagrams.
- `docs/DESIGN.md`: design system, `sx-*` classes and the board each page follows.
- `docs/API.md`: HTTP contract, auth, the `MatchView` shape and error codes.
- `docs/FORGE-JAVA-MIGRATION.md`: architecture, Forge trim policy, verification gates and open items.
- `CLAUDE.md` points to this file.
