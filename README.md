# ManaForge

ManaForge is a browser Magic: The Gathering table. The rules come from [Forge](https://github.com/Card-Forge/forge), vendored under `forge/` and pinned at `b1eebd8c`. The server runs Forge in-process. The browser renders each seat's view and sends one chosen option.

## Stack

- **Front end:** React, TypeScript and Vite in `resources/js`. `npm run build` writes `dist/`.
- **Back end:** Spring Boot 3.5 on Java 21, built with Maven in `backend/`. It serves the built UI at `/` and the JSON API at `/api`.
- **Engine:** Forge, in-process, with card data and AI.
- **Database:** PostgreSQL 17 in Docker. H2 for local development.

## Local development

Requirements: JDK 21 or later, Maven 3.9 or later, Node 24.

Back end on port 8080, with the local H2 database:

    mvn -f backend/pom.xml -Dspring-boot.run.profiles=local spring-boot:run

Front end on port 5173. The Vite dev server proxies `/api` to the back end:

    npm ci
    npm run dev

Import the card catalog into the local database. Put the SQLite catalog at `import/database.sqlite` (it is gitignored). With `MANAFORGE_CATALOG_IMPORT_ONLY=true` the back end runs the import and stops. The SQLite path is relative to `backend/`, where `spring-boot:run` starts the app.

Bash:

    MANAFORGE_CATALOG_IMPORT_SQLITE=../import/database.sqlite MANAFORGE_CATALOG_IMPORT_ONLY=true \
      mvn -f backend/pom.xml -Dspring-boot.run.profiles=local spring-boot:run

PowerShell:

    $env:MANAFORGE_CATALOG_IMPORT_SQLITE="../import/database.sqlite"; $env:MANAFORGE_CATALOG_IMPORT_ONLY="true"; mvn -f backend/pom.xml -Dspring-boot.run.profiles=local spring-boot:run

The back end keeps the catalog current by itself: three minutes after startup and then once a day it reads Scryfall's Oracle bulk file and adds every card the catalog lacks that Forge can play, Arena-only cards included, so a deploy with newer Forge card scripts brings their cards in. A second pass reads Scryfall's file of every printing and adds each card Forge has a script for that is still missing: by the printing Forge lists, by a name Scryfall spells differently, or, for Arena's rebalanced "A-" cards that no public source lists any more, from the Forge script alone with the original card's art. Printed names such as the Walking Dead Secret Lair cards' ("Rick, Steadfast Leader" is a Greymond printing) become search aliases. Every other printing Scryfall lists of a card the catalog has is added as well, so decks can pick any art and imports by set and collector number find their printing; search still shows one row a card. Vanguard avatars, planes, schemes and dungeons stay out: they are not cards of a deck. Existing rows are not changed. Set `MANAFORGE_CATALOG_SCRYFALL_UPDATE=false` to turn it off.

To add missing cards to the SQLite file instead, such as a new set, run `node tools/catalog/scryfall-update.mjs` from the repo root. It compares the catalog with Scryfall's Oracle bulk file and lists the cards that are missing and that Forge has a script for. Add `--write` to put them into `import/database.sqlite` (the old file is kept as `database.sqlite.bak`), then run the import above again. Existing rows are not changed.

Checks: `mvn -B -ntp verify` from the repo root for the back end; `npm run types:check` and `npm run build` for the front end.

## Docker

The image has three stages: the React build on Node 24, the Forge and backend build on Temurin 21, and a JRE runtime that runs as a non-root user. Docker Compose runs PostgreSQL and the app.

1. Copy `.env.example` to `.env` and set `POSTGRES_PASSWORD`.
2. Put the SQLite catalog at `import/database.sqlite`. Do this before step 3. If the file is missing, Docker creates an empty directory with that name.
3. Import the catalog once:

        docker compose --profile import run --rm catalog-import

4. Start the database and the app:

        docker compose -f docker-compose.yml -f docker-compose.local.yml up -d

The app is at http://localhost:8080, or the port set by `APP_PORT`. Card images are cached in the `card-images` volume.

## Licence

ManaForge is licensed under the GNU General Public License v3.0, in [`LICENSE.md`](LICENSE.md). It runs Forge, which is also GPL-3.0. The bundled third-party notices for tinylog, XStream and XPP3 are in `forge/forge-gui/res/licenses/` and must ship with any copy of the image or the source.

## More

- [`docs/README.md`](docs/README.md): index of the documentation
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): system, packages, choice flow and data, with diagrams
- [`docs/REPOSITORY.md`](docs/REPOSITORY.md): what each folder is, how `forge/`, `engine/` and `backend/` fit together, and where a change belongs
- [`docs/DESIGN.md`](docs/DESIGN.md): design system and how the screens map to the design canvas
- [`docs/API.md`](docs/API.md): the HTTP API
- [`docs/FORGE-JAVA-MIGRATION.md`](docs/FORGE-JAVA-MIGRATION.md): architecture, migration plan and open items
- [`AGENTS.md`](AGENTS.md): conventions for coding agents

The Rust and Laravel versions are kept at the git tag `rust-laravel-final`.
