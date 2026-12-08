# Repository layout

This page explains what each top-level folder is, how the three Java folders fit together, and where a change belongs. For the runtime picture (the choice flow, restart recovery, data) read [ARCHITECTURE.md](ARCHITECTURE.md).

## The short answer

- `forge/` is **Forge**, the open-source rules engine (GPL-3.0), vendored at a pinned commit. We did not write it. It knows the rules, the cards and the AI. It knows nothing about HTTP, users or databases.
- `engine/` is **our host for Forge**. It is the only code that starts Forge. It runs matches, turns Forge's questions into prompts for a person or a bot, hides what each seat must not see, and journals every choice. Its `api/` package is the contract. Forge types stay in `internal/`.
- `backend/` is **the web server**: the HTTP API, sign-in, decks, the card catalog, tables, and the match journal in PostgreSQL (H2 locally).

So `forge/` and `engine/` are not the same thing. `forge/` is the rules library. `engine/` is the adapter that lets a server drive it. `backend/` is the application that users reach through the browser.

Dependencies point one way: `backend` depends on `engine`, and `engine` depends on `forge`. The engine needs two things from storage and card data, `MatchJournal` and `PrintingIndex`. It defines both in `engine/api`, and the backend implements them. Spring wires the implementations in. So the engine never imports the backend.

## How the pieces depend on each other

```mermaid
flowchart LR
    subgraph BROWSER["Browser"]
        JS["resources/js<br/>React app"]
    end
    subgraph SERVER["backend (Spring Boot)"]
        BE["HTTP API<br/>auth · decks · tables"]
        PERS["persistence<br/>JdbcMatchJournal"]
        CARDS["cards<br/>CardPrintingIndex"]
    end
    subgraph ENGINE["engine (manaforge-engine)"]
        API["api/<br/>contract"]
        INT["internal/<br/>Forge host"]
    end
    subgraph FORGE["forge/ (GPL-3.0)"]
        FG["forge-core · forge-game<br/>forge-ai · forge-gui"]
    end
    DB[("PostgreSQL · H2")]

    JS -->|"JSON and SSE over /api"| BE
    BE -->|"calls"| API
    INT -->|"implements"| API
    PERS -->|"implements"| API
    CARDS -->|"implements"| API
    INT -->|"runs"| FG
    PERS --> DB
    BE --> DB
```

## Maven build

The root `pom.xml` (`com.manaforge:manaforge`) aggregates three modules, in this order: `forge`, `engine` and `backend`. The engine takes the root as its parent and depends on the four Forge modules. The backend depends on the `manaforge-engine` artifact and never on Forge directly.

```mermaid
flowchart TB
    ROOT["root pom.xml<br/>com.manaforge:manaforge"]
    subgraph FORGE["forge/ (packaging pom)"]
        FC["forge-core"]
        FGM["forge-game"]
        FA["forge-ai"]
        FU["forge-gui"]
    end
    ENG["engine/<br/>manaforge-engine"]
    BE["backend/<br/>manaforge-backend"]

    ROOT -->|"module"| FORGE
    ROOT -->|"module"| ENG
    ROOT -->|"module"| BE
    ENG -->|"depends on"| FC
    ENG -->|"depends on"| FGM
    ENG -->|"depends on"| FA
    ENG -->|"depends on"| FU
    BE -->|"depends on"| ENG
```

| Command | What it does |
| --- | --- |
| `mvn -B -ntp verify` (repo root) | Builds the three modules and runs their tests. This is what CI runs. |
| `mvn -B -ntp -pl engine -am install -DskipTests` (repo root) | Installs Forge and the engine into the local Maven repository. The backend needs this before it runs on its own, and again after each engine change. |

The local run and the Docker stack are described in the [project README](../README.md).

## Folders

| Path | What it is | Built by |
| --- | --- | --- |
| `forge/` | Vendored Forge: `forge-core`, `forge-game`, `forge-ai`, `forge-gui`, and the resources they load. The pin and the trim list are in [`forge/README.md`](../forge/README.md). | Maven (`forge/pom.xml`, four modules) |
| `engine/` | Maven module `manaforge-engine`: the Forge host. `engine/tools/train_position_model.py` trains the learned bot model ([BOTS.md](BOTS.md)). | Maven |
| `backend/` | Maven module `manaforge-backend`: Spring Boot 3.5 on Java 21. | Maven |
| `resources/js/`, `resources/css/`, `resources/images/` | The React 19 and TypeScript front end, its styles and images. | Vite (`npm run build` writes `dist/`) |
| `index.html`, `public/`, `vite.config.ts`, `package.json` | Front-end root files. | npm, Vite |
| `docs/` | This documentation. | |
| `tools/` | Node scripts. `tools/catalog/scryfall-update.mjs` updates the SQLite card catalog from Scryfall. `tools/starter-decks/` writes the bot starter decklists. `tools/bracket/` builds the two-card combo list for the bracket estimate. | Node |
| `import/`, `data/`, `backend/data/`, `dist/` | Generated on your machine and gitignored: the SQLite card catalog, the H2 files and the card image cache, and the Vite output. | |
| `Dockerfile`, `docker-compose*.yml`, `.env.example` | The image and the Compose stacks. The Docker build copies `dist/` into `backend/src/main/resources/static`. | Docker |

Two names cause most of the confusion. **Forge** is the upstream rules engine in `forge/`. **ManaForge** is this project, the browser table and the server around Forge.

## Why `forge/` and `engine/` are separate

- Forge is someone else's code, and its static state is shared between threads. Every engine step therefore runs under one lock (`EngineLock`). Keeping all of Forge behind one module means the rest of the system never has to know this.
- `engine/api` has no Forge types. The backend compiles against that small contract, and its tests run against `FakeMatchEngine` instead of a real game.
- Forge's card database takes time to load. `ForgeRuntime` loads it once, in the background. `/api/health` reports `loading` until it is ready, so the web server starts before the rules are ready.
- A change to Forge's own rules or card scripts belongs in `forge/`, and only with a patch listed in `forge/README.md`. Everything else that looks like rules, such as what a seat sees, which decisions a person is asked, or how a bot chooses, lives in `engine/internal`.

## Why `backend/` is separate from `engine/`

The engine knows about matches, seats, prompts and journals. It does not know about HTTP, users, decks in a database or SQL. That is why the engine can be tested on its own, and why a restart can recover a match. `ReplayDriver` rebuilds a match from the journal entries, which the engine reads through `MatchJournal`.

## Engine: `api/` and `internal/`

```mermaid
flowchart LR
    subgraph API["engine/api  (the contract, no Forge types)"]
        ME["MatchEngine"]
        MJ["MatchJournal"]
        PI["PrintingIndex"]
        EC["EngineCatalog"]
    end
    subgraph INT["engine/internal  (imports Forge)"]
        FME["ForgeMatchEngine"]
        DR["DeckResolver"]
        MR["MatchRuntime"]
        RD["ReplayDriver"]
        HC["HumanController"]
        VP["ViewProjector"]
        LOCK["EngineLock"]
        RT["ForgeRuntime · HeadlessGui"]
        BOT["EngineBot · PositionModel"]
    end
    FORGE[["forge/"]]

    FME -.->|"implements"| ME
    DR -.->|"implements"| EC
    FME --> MR
    FME --> RD
    FME --> DR
    FME -->|"create the match record"| MJ
    MR -->|"append each choice"| MJ
    RD -->|"read the entries"| MJ
    VP -->|"card ids to printings"| PI
    MR --> HC
    MR --> VP
    MR --> BOT
    MR --> LOCK
    HC --> FORGE
    MR --> FORGE
    RT --> FORGE
```

| Class in `api/` | Role |
| --- | --- |
| `MatchEngine` | Start a match, read a seat's view, submit a choice, answer a step, search options, concede, wait for a change. |
| `MatchJournal` | Storage for match records and their accepted choices. `JdbcMatchJournal` in the backend implements it. |
| `PrintingIndex` | Maps card ids to printing data for the views. `CardPrintingIndex` in the backend implements it. |
| `EngineCatalog` | Checks decks: unresolved card names and the format report. `DeckResolver` implements it. |
| `EngineTypes` | Immutable records such as `MatchSpec`, `SeatSpec`, `DeckSpec` and `CardView`. |
| `EngineExceptions` | `StaleChoice` (409), `IllegalChoice` and `UnsupportedDeck` (422), `EngineUnavailable` (503), and `MatchNotFound`. |

The runtime classes in `internal/` are listed in the [Engine section of ARCHITECTURE.md](ARCHITECTURE.md#engine). Four that are easy to miss:

- `ForgeProperties` binds `manaforge.forge.*`: the resource directory and the pinned Forge revision that every view reports.
- `PromptedCosts` covers costs where a person chooses, such as which cards to exile. Forge's AI picks those for a bot seat. A person's seat is asked instead.
- `PositionFeatures` is what the learned bot model sees: life, cards, lands and the board score. It never sees a card name, so the model learns the game and not a deck.
- `GameFixture` is a test seam that arranges zones. Production matches never set one, so decks always start with Forge's own rules.

## Where to change what

```mermaid
flowchart TD
    Q{"What are you changing?"}
    Q -->|"a game rule or a card's behaviour"| F["forge/<br/>only with a patch listed in forge/README.md"]
    Q -->|"what a seat sees, or what a seat is asked"| E["engine/internal<br/>ViewProjector · HumanController"]
    Q -->|"a bot level"| B["engine/internal<br/>EngineBot · BotSettings"]
    Q -->|"an endpoint, sign-in, decks, tables, the database"| S["backend/ (the domain package)<br/>+ docs/API.md"]
    Q -->|"a page, a button, a style"| J["resources/js and resources/css<br/>never rules here"]
    Q -->|"how it works, for a reader"| D["docs/"]
```

| If you are changing | Look in | Keep in mind |
| --- | --- | --- |
| A game rule, a card's behaviour, or Forge's AI | `forge/` | Only with a patch listed in `forge/README.md`. The pin is `b1eebd8c`. |
| What a seat sees, or which decisions a seat is asked | `engine/internal`: `ViewProjector`, `HumanController` | Hidden zones stay hidden. Any view change needs a test that checks it. |
| A bot level or the learned model | `engine/internal`: `EngineBot`, `BotSettings`, `PositionModel`, and [BOTS.md](BOTS.md) | |
| An HTTP endpoint, sign-in, decks, tables, the database | `backend/src/main/java/com/manaforge/<package>`, and [API.md](API.md) | A schema change is a new Flyway migration. Never edit one that has run. |
| The table or the app screens | `resources/js`, `resources/css` | Never add rules, legality checks or board state here. |
| The card catalog or card images | `backend/src/main/java/com/manaforge/cards`, `tools/catalog` | Never commit the SQLite catalog or card images. |
| The explanation of how it works | `docs/` | |

The backend's packages are described in the [backend packages section of ARCHITECTURE.md](ARCHITECTURE.md#backend-packages).

## Checks you can run

These commands confirm the boundaries. Run them from the repo root.

```bash
# Neither command should print anything.
grep -rl "^import forge\." backend/src/main
grep -rl "com\.manaforge\.backend" engine/src

# Only the engine's internal package imports Forge (13 files when this was written).
grep -rl "^import forge\." engine/src/main/java/com/manaforge/engine/internal
```

## Glossary

| Term | Meaning |
| --- | --- |
| Forge | The upstream rules engine in `forge/`. |
| Engine | `engine/`, our host around Forge (`manaforge-engine`). |
| Seat | One player position in a match, a person or a bot. Two to four per match. |
| Prompt | A decision the engine is waiting for from one seat. It has a `prompt_id`. |
| Option | One answer that a prompt offers. Only an offered option is accepted. |
| Revision | The state counter in every view. A choice must echo the revision it was made against, or the engine refuses it with `StaleChoice` (409). |
| Choice | An accepted answer. It is written to the journal before the engine moves on. |
| Journal | The match record and its accepted choices, stored through `JdbcMatchJournal`. A restart replays it. |
| Seat view | `MatchView`, the state one seat is allowed to see. `ViewProjector` builds it. |
| Bot level | Easy, Medium, Hard or Expert. See [BOTS.md](BOTS.md). |

## History

The Rust engine and the Laravel/Inertia server were removed from the tree. Git keeps them at tag `rust-laravel-final`. If you find references to them, they are history.

## Related

- [ARCHITECTURE.md](ARCHITECTURE.md): the runtime picture, with the choice flow, recovery and data.
- [API.md](API.md): the HTTP contract and error codes.
- [FORGE-JAVA-MIGRATION.md](FORGE-JAVA-MIGRATION.md): why Forge runs on Spring Boot, the trim policy and the verification gates.
- [`forge/README.md`](../forge/README.md): the Forge pin and trim list.
- [`AGENTS.md`](../AGENTS.md): the rules for code changes.
