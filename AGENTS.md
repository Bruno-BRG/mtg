# ManaForge: notes for coding agents

ManaForge is a browser Magic: The Gathering table. Forge is the only rules engine. A Spring Boot backend runs it in-process, serves the JSON API and the built React app, and keeps the match journal in PostgreSQL.

The Rust engine and the Laravel/Inertia server were removed. Git keeps them at tag `rust-laravel-final`. Do not restore them, and do not add rules work to the TypeScript client.

## Layout

- `forge/`: vendored Forge at `b1eebd8c` (GPL-3.0). Only `forge-core`, `forge-game`, `forge-ai`, `forge-gui` and the resources they load. The pin and trim list are in `forge/README.md`.
- `engine/`: the Maven module `com.manaforge.engine`, the Forge host. Its contract is in `engine/src/main/java/com/manaforge/engine/api/`. The match runtime, the controllers and the Forge wiring are in `.../internal/`.
- `backend/`: Spring Boot 3.5, Java 21, Maven. Packages: `auth`, `cards`, `config`, `decks`, `persistence`, `tables`, `web`. Flyway migrations are in `src/main/resources/db/migration`. `src/main/resources/static` is filled from `dist/` only during the Docker build. Do not commit built assets there.
- `resources/js/`: the React and TypeScript front end, using react-router and `fetch`. `resources/css/`, `index.html`, `vite.config.ts` and `package.json` sit at the root.
- `docs/`: `API.md` is the HTTP contract and the source for JSON shapes. `FORGE-JAVA-MIGRATION.md` holds the architecture, verification gates and open items.
- `Dockerfile`, `docker-compose.yml`, `.dockerignore`: the image and local stack. `.env.example` lists the environment variables.

## Commands

- Backend build and tests, from the repo root: `mvn -B -ntp verify`
- One backend test class: `mvn -B -ntp -f backend/pom.xml test -Dtest=ClassName`
- One engine test class: `mvn -B -ntp -pl engine -am test -Dtest=ClassName -Dsurefire.failIfNoSpecifiedTests=false`
- Backend with the local H2 database on port 8080: `mvn -f backend/pom.xml -Dspring-boot.run.profiles=local spring-boot:run`
- Front end: `npm ci`, then `npm run dev` (Vite on port 5173, proxies `/api`)
- Front end checks: `npm run types:check`; `npm run check` to lint and format, `npm run check:fix` to fix
- Front end build: `npm run build` (writes `dist/`)
- Stack: `docker compose up -d`. Catalog import, once: `docker compose --profile import run --rm catalog-import`

## Conventions

### Rules and the boundary

- The browser never computes outcomes. It renders the seat view it is sent and submits one option. Do not add rules, legality checks or board state to `resources/js`.
- Every player choice goes through `MatchEngine.submit(matchId, seat, revision, promptId, optionId)`. The request must echo the `revision` and `prompt_id` of the pending prompt, and the option must be one that prompt offered.
- Never trust client seats, revisions or prompt ids. The backend derives the seat from the session and checks each value against the stored match. A stale value gets `409`. An illegal option gets `422`.
- Hidden information never appears in a seat view. Opponent hand, libraries and face-down cards are reduced to counts or placeholders when the view is built. Any change to views needs a test that checks this.
- Forge's statics are shared, so every engine step runs under `EngineLock`. HTTP threads only complete futures. They never run Forge code.
- A choice is written to the journal before its future completes. If the write fails, the choice is rejected and the game does not change.
- Restart recovery replays the journal: seed, both decks, Forge revision and accepted choices with their `optionKey`. If a replayed prompt does not match its recorded `optionKey`, the match is marked `error`. Never resume a match on a different game.
- Deck checks run before any engine work. `EngineCatalog.unresolved` lists card names Forge cannot resolve, and `start` answers `422` with `unresolved`.
- Supported formats are 1v1 constructed and 1v1 Commander against the Forge bot. Add a format only after its checks and browser tests pass.
- Before calling a migration step done, run the verification gates in `docs/FORGE-JAVA-MIGRATION.md`.

### Code

- Check sibling classes and components before adding code, and match their patterns.
- Keep controllers thin and resource-oriented. Put logic in the domain package it belongs to.
- Write direct code with clear names. Avoid speculative repositories, interfaces and wrappers with a single implementation. Comment only where the why is not obvious.
- JSON keys are snake_case (Jackson `SNAKE_CASE`). Errors use `{ message, errors?, unresolved? }`. See `docs/API.md`.
- Schema changes are new Flyway migrations. Do not edit a migration that has already run.
- Tests are JUnit under `backend/src/test` and `engine/src/test`. Boundary and recovery changes need tests for a stale revision, a stale prompt, an unoffered option, hidden zones and journal replay. Test behaviour through the HTTP layer or the engine API, not framework internals.

### Secrets and configuration

- Configuration comes from environment variables. The names are in `.env.example` and `docker-compose.yml`.
- Never commit `.env`, real passwords, the SQLite catalog or card images.
- Do not print secrets in logs, tests or chat.

## Docs

- `README.md`: what ManaForge is, local development and Docker.
- `docs/API.md`: HTTP contract, auth, the `MatchView` shape and error codes.
- `docs/FORGE-JAVA-MIGRATION.md`: architecture, Forge trim policy, verification gates and open items.
- `CLAUDE.md` points to this file.
