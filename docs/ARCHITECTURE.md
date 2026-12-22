# Architecture

ManaForge is a browser table for Magic: The Gathering. One Spring Boot process serves the React app and the JSON API, and runs Forge, the rules engine, inside the same JVM. PostgreSQL (H2 locally) keeps accounts, cards, decks, tables and the match journal.

For the HTTP contract see [API.md](API.md). For the Forge pin, trim policy and verification gates see [FORGE-JAVA-MIGRATION.md](FORGE-JAVA-MIGRATION.md). For the bots see [BOTS.md](BOTS.md). For the look of the app see [DESIGN.md](DESIGN.md).

## System

```mermaid
flowchart LR
    subgraph Browser
        UI["React app<br/>resources/js"]
    end
    subgraph JVM["Spring Boot process (backend/)"]
        WEB["Controllers<br/>auth · cards · decks · tables · brawl · draft"]
        SVC["Domain services<br/>DeckService · TableService · MatchService"]
        JRN["JdbcMatchJournal"]
        subgraph ENG["engine/ (Forge host)"]
            API["MatchEngine · EngineCatalog"]
            RT["MatchRuntime<br/>one virtual thread per match"]
            VP["ViewProjector"]
            FORGE["Forge 1e586452<br/>rules · card scripts · AI"]
        end
    end
    DB[("PostgreSQL / H2")]
    SCRY["Scryfall<br/>images · bulk data · prices"]
    EDH["EDHREC / metagame"]

    UI -- "JSON + SSE /api" --> WEB
    WEB --> SVC
    SVC --> API
    API --> RT --> FORGE
    RT --> VP
    SVC --> DB
    JRN --> DB
    RT -- "write-ahead choices" --> JRN
    WEB -- "image cache" --> SCRY
    SVC -- "deck ideas" --> EDH
```

The browser never computes rules. It renders the seat view it is sent and submits one of the options offered.

## Repository

For what each folder is, how `forge/`, `engine/` and `backend/` depend on each other, and where a change belongs, see [REPOSITORY.md](REPOSITORY.md).

| Path | What it holds |
| --- | --- |
| `forge/` | Vendored Forge (GPL-3.0): `forge-core`, `forge-game`, `forge-ai`, `forge-gui` and the resources they load. |
| `engine/` | Maven module `com.manaforge.engine`. `api/` is the contract the backend calls; `internal/` holds the runtime. |
| `backend/` | Spring Boot 3.5, Java 21. Domain packages, Flyway migrations, security. |
| `resources/js/` | React 19 + TypeScript, react-router, `fetch`. Pages, components, hooks. |
| `resources/css/` | `app.css` (Tailwind theme, table styles), `screens.css` (app screens), `stage.css` (table stage). |
| `docs/` | This folder. `design/` holds the approved design canvas boards and their generators. |

## Backend packages

```mermaid
flowchart TB
    config["config<br/>security · CSRF · Jackson · SPA routing"]
    auth["auth<br/>sessions · Google OAuth · users"]
    cards["cards<br/>catalog · search · image cache · Scryfall updater"]
    decks["decks<br/>CRUD · formats · wizard · analytics · power"]
    tables["tables<br/>tables · seats · bots · matches"]
    brawl["brawl<br/>packs · pool · deck builder"]
    draft["draft<br/>pods · picks · pool · deck"]
    prices["prices"]
    cosmetics["cosmetics"]
    persistence["persistence<br/>match journal"]
    web["web<br/>errors · shared API types"]
    engine[["engine module"]]

    tables --> decks
    tables --> engine
    tables --> persistence
    decks --> cards
    decks --> engine
    decks --> prices
    brawl --> decks
    brawl --> cards
    draft --> decks
    draft --> tables
    draft --> engine
    auth --> cosmetics
```

| Package | Main classes | Role |
| --- | --- | --- |
| `auth` | `AuthController`, `AuthService`, `GoogleOAuthSuccessHandler` | Sign-up, sign-in, session cookie, profile and cosmetics. |
| `cards` | `CardController`, `CardRepository`, `CardImageService`, `ScryfallCatalogUpdater`, `SqliteCatalogImporter` | Card search, printings, image proxy and cache, catalog import and daily update. |
| `decks` | `DeckController`, `DeckService`, `DeckFormats`, `DeckWizardController`, `DeckPower`, `DeckTuner` | Decks and their cards, format checks through Forge, wizard suggestions, power and bracket. |
| `tables` | `TableController`, `TableService`, `MatchService`, `IdleTables`, `BotPersonas` | Tables and seats, bot seats, starting a match, submitting choices, closing idle tables. |
| `brawl` | `BrawlController`, `BrawlService`, `BrawlBuilder` | Booster packs, the player's pool, building a Brawl deck from it. |
| `draft` | `DraftController`, `DraftService`, `DraftRepository` | Draft and sealed pods: boosters, picks, the bots' picks and decks through the engine's `DraftPod`, and tables between the pod's seats. |
| `persistence` | `JdbcMatchJournal` | Write-ahead journal of matches and choices. |
| `web` | error mapping | `{ message, errors?, unresolved? }` with the status codes in `API.md`. |

## Engine

| Class | Role |
| --- | --- |
| `ForgeMatchEngine` | Implements `MatchEngine`: start, view, submit, recover. |
| `ForgeRuntime`, `HeadlessGui`, `EngineConfig` | Load Forge's card database once, headless, in a background thread. `/api/health` reports `loading` until it is ready. |
| `MatchRuntime` | One match: its Forge `Game`, its virtual thread, the pending prompt. |
| `HumanController` | Turns Forge's questions to a person into prompts, and parks the match thread until a choice arrives. |
| `EngineLock` | Forge's statics are shared, so every engine step runs under one lock. A waiting person releases it. |
| `ViewProjector` | Builds the per-seat view. Opponent hands, libraries and face-down cards become counts or placeholders. |
| `DeckResolver` | Resolves deck card names to Forge cards; `EngineCatalog.unresolved` lists the ones it cannot. |
| `ReplayDriver` | Rebuilds a match from its journal after a restart. |
| `ReadOnlyJournal`, `engine/replay/BoardReplays` | Play a finished match again to be watched on the table, and pack its steps per viewer. |
| `EngineBot`, `BotSettings`, `LearnedPositionValue`, `PositionModel` | The bot levels and the learned position model ([BOTS.md](BOTS.md)). |
| `ForgeProperties` | Binds `manaforge.forge.*`: the resource directory and the pinned Forge revision reported in every view. |
| `PromptedCosts` | Costs where a person chooses, such as which cards to exile. Forge's AI picks them for a bot seat; a person's seat is asked. |
| `PositionFeatures` | What the learned model sees. Never a card name, so the model learns the game and not a deck. |
| `GameFixture` | A test seam that arranges zones. Production matches never set one. |

## A choice, end to end

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (useMatch)
    participant C as TableController
    participant M as MatchService
    participant E as MatchEngine
    participant J as Journal (DB)
    participant T as Match thread (Forge)

    T->>T: Forge asks the seat a question
    T-->>E: pending prompt (revision, prompt_id, options)
    E-->>B: SSE: new view for each seat
    B->>C: POST choice {revision, prompt_id, option_id}
    C->>M: choose(caller, table)
    M->>M: find the caller's own seat (403 if none)
    M->>E: submit(match, seat, revision, prompt_id, option_id)
    alt stale revision or prompt
        E-->>B: 409 StaleChoice
    else option not offered, or seat does not owe it
        E-->>B: 422 IllegalChoice
    else valid
        E->>J: write choice (seat, optionKey)
        J-->>E: ok
        E->>T: complete the future
        T->>T: Forge resumes under EngineLock
        E-->>B: SSE: next view
    end
```

Rules this flow keeps:

- The seat comes from the caller's place at the table, never from the request.
- A choice is written to the journal before the match thread sees it. If the write fails, the choice is rejected and the game does not change.
- HTTP threads only complete futures. They never run Forge code.

## Match lifecycle

```mermaid
stateDiagram-v2
    [*] --> Open: create table
    Open --> Open: join · pick deck · add bot · ready
    Open --> Checking: host starts
    Checking --> Open: 422 deck not legal / unresolved cards
    Checking --> Running: engine starts the match (seed journaled)
    Running --> Running: prompt → choice (journaled)
    Running --> Finished: a player wins / concedes
    Running --> Error: replay mismatch · bot or match budget spent
    Open --> Closed: host closes · idle timeout
    Finished --> [*]
    Closed --> [*]
    Error --> [*]
```

## Restart recovery

```mermaid
flowchart LR
    R["Backend restarts"] --> T["First request touches a match"]
    T --> L["Load journal: seed, decks, seat kinds,<br/>Forge revision, accepted choices"]
    L --> P["ReplayDriver plays the game again<br/>answering each prompt from the journal"]
    P --> Q{"Prompt matches the<br/>recorded optionKey?"}
    Q -- yes --> N["Next choice"] --> P
    Q -- "all replayed" --> OK["Match resumes where it was"]
    Q -- no --> X["Match marked error<br/>(never resumed on a different game)"]
```

Bots stay replayable because Forge's AI runs in fixed-work mode and draws its randomness from the match seed ([BOTS.md](BOTS.md)).

## Watching a finished match again

The same journal plays a finished match again for its players, or for whoever has the link one of them shared.
`MatchEngine.replay` runs it in a game of its own, on a journal that ignores writes, so a replay that fails never touches
the finished match. It hands over the views of every step, one per seat and the spectator's, and gives up `EngineLock`
between decisions so live matches take their turns. `BoardReplays` keeps the newest results in memory, one match at a time
and each viewer's steps apart: a player gets their own seat's, a shared link gets the spectator's. The page draws the steps
with the live match's own table and computes nothing.

## Data

```mermaid
erDiagram
    users ||--o{ decks : owns
    decks ||--o{ deck_cards : contains
    cards ||--o{ deck_cards : "printing of"
    users ||--o{ game_tables : hosts
    game_tables ||--o{ table_seats : has
    users ||--o{ table_seats : sits
    decks ||--o{ table_seats : brings
    game_tables ||--o{ matches : plays
    matches ||--o{ match_choices : journals
    matches ||--o| match_shares : "shared by link"
    users ||--o{ drafts : hosts
    drafts ||--o{ draft_seats : has
    draft_seats }o--o| decks : builds
    drafts ||--o{ draft_tables : plays
    game_tables ||--o| draft_tables : "made for"
    users ||--o{ brawl_packs : opens
    users ||--o{ brawl_cards : pools
    cards ||--o| card_prices : priced
    cards ||--o{ card_name_aliases : "also named"
```

Migrations are in `backend/src/main/resources/db/migration` (`V1__init.sql` onwards). A schema change is always a new migration.

The card catalog comes from Scryfall printings. It is imported once from `import/database.sqlite` and topped up daily by `ScryfallCatalogUpdater` with every card Forge has a script for: from Scryfall's Oracle and all-printings files where they list it, from the Forge script itself where they do not (Arena's rebalanced cards). Card images are fetched from Scryfall on first use and cached under `data/`.

## Front end

```mermaid
flowchart TB
    app["app.tsx<br/>routes · session · theme"] --> layout["AppLayout<br/>sx-root shell, header, nav"]
    layout --> lobby["Lobby/Index<br/>/"]
    layout --> decks["Decks/Index<br/>/decks"]
    layout --> show["Decks/Show<br/>/decks/:id"]
    layout --> wizard["Decks/Wizard<br/>/decks/wizard"]
    layout --> cardsP["Cards/Index<br/>/cards"]
    layout --> brawlP["Brawl/Index<br/>/brawl"]
    layout --> draftP["Draft/Index · Draft/Show<br/>/drafts · /drafts/:code"]
    layout --> profile["Profile/Edit<br/>/profile"]
    app --> table["Tables/Show<br/>/tables/:code"]
    table --> ready["TableReadyRoom<br/>before the match"]
    table --> stage["tabletop/stage<br/>Hud · SeatField · StageDock · StageStack"]
    table --> useMatch["useMatch<br/>SSE match view + submit"]
    app --> replayP["Matches/BoardReplay<br/>/matches/:id/table · /replays/:token"]
    replayP --> table
```

- `lib/api.ts` wraps `fetch` with the CSRF cookie and the error shape. `useApi` loads data for a page.
- `lib/useMatch.ts` follows the match over `EventSource` and posts choices with the current `revision` and `prompt_id`.
- `lib/deckAnalytics.ts` and `bracketGoal.ts` give the player advice (curve, roles, bracket). They are not legality checks.
- The table page fills the screen in landscape. The other pages sit in `AppLayout`.

### Cards on the stage

The board (`BoardPlane`) holds one object per permanent, and that object is the only thing that moves the card:

- The spot (`.stage-spot`, keyed by card id) owns the card's place. `SeatField` lays out the spots, including the
  `ATTACK_STEP` an attacker takes toward its foe, and the spot slides there by its CSS transition.
- The card's footprint on the felt (`.stage-slot`, `data-slot-of`) is keyed by the same card id, so it slides with
  the spot instead of being remounted when the pile changes (tapping, attacking, becoming playable).
- The card body never moves on its own. Attackers, blockers and the selected card are marked by a glow, not a shift.
- The damage lunge (`Tables/Show.tsx`) animates the spot (`data-lunge`) toward its blocker or the defending portrait
  and mirrors the same keyframes on the footprint.
- `TableArrows` measures each card's rendered body every frame, so an arrow starts and ends on the card wherever it
  is, mid-slide or mid-lunge.

## Running it

See the [README](../README.md) for local development (`mvn verify`, `spring-boot:run`, `npm run dev`) and Docker.
