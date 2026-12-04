# Rules Engine

The authoritative rules core is a pure Rust module: `src/game/mod.rs`, re-exported by
`src/lib.rs`. Card data lives beside it in `src/game/cards/mod.rs` and the mechanic-group
library under `src/game/cards/library/`. The engine owns deterministic state transitions,
per-seat views, legal-action enumeration, atomic command application, revisions and a simple
bot policy.

It is deliberately bounded. The executable subset is basic lands, creatures with supported
keywords, artifacts, activated mana/utility abilities, and instants or sorceries with one
simple effect. Anything else is `Unsupported` and is rejected instead of falling back to
heuristics.

## Data model

| Type | Purpose |
| --- | --- |
| `PlayerId` (`u8`) | Seat identity. The starter uses 1 and 2. |
| `ObjectId` (`u64`) | Identity of a card object. Zone changes allocate a new id. |
| `ManaColor` | `White`, `Blue`, `Black`, `Red`, `Green`, `Colorless`. |
| `Cost` | Printed cost: `generic` plus W/U/B/R/G pips; `parse`, `total`, `is_affordable`, `pay`. |
| `Keywords` | Bit set of combat keywords the engine enforces. |
| `CardDefinition` | `BasicLand`, `Creature`, `Artifact`, `Spell` or `Unsupported`. |
| `SpellEffect` | One-shot effect for an instant/sorcery. |
| `TriggeredEffect` | ETB effect: `GainLife` or `Draw`. |
| `ActivatedAbility` / `ActivatedEffect` / `ManaKind` | Tap/mana/utility abilities and their effects. |
| `CardObject` | `{ id, definition, tapped, entered_turn, damage, pump_power, pump_toughness }`. |
| `Player` | `id`, `life`, `hand`, `library`, `battlefield`, `graveyard`, `mana`, `land_played`. |
| `StackSpell` / `StackTrigger` / `StackEntry` | Spells and triggered abilities on the stack. |
| `Game` | Full server state, including `turn`, `phase` and `combat`. |
| `GameView` / `PlayerView` | Per-seat projections that hide private zones. |
| `Command` | A client action. |
| `Event` | What a successful transition produced. |
| `GameError` | Rejection reason. |

### Definitions

```rust
enum CardDefinition {
    BasicLand { oracle_id: String, name: String, mana: ManaColor },
    Creature {
        oracle_id: String,
        cost: Cost,
        power: i32,
        toughness: i32,
        keywords: Keywords,
        enters: Option<TriggeredEffect>,
        activated: Vec<ActivatedAbility>,
    },
    Artifact { oracle_id: String, cost: Cost, activated: Vec<ActivatedAbility> },
    Spell { oracle_id: String, cost: Cost, effect: SpellEffect },
    Unsupported { oracle_id: String },
}
```

`SpellEffect` supports `Damage`, `Destroy`, `Draw`, `GainLife`, `Pump` and `SearchLand`.
`TriggeredEffect` supports `GainLife` and `Draw`. `ActivatedEffect` supports `AddMana`,
`LoseLife`, `GainLife` and `Draw`. Cards needing any other shape stay out of the library.

### Costs

`Cost` splits a printed cost into generic mana and colored pips. `Cost::parse` accepts symbols
such as `{4}{G}{G}` and rejects hybrid, phyrexian, `X`, snow, colorless `{C}`, malformed
symbols, and symbols longer than one character that start with `0`.

`is_affordable` requires every colored pip to be covered in its color, then enough remaining
mana of any color for the generic part. `pay` pays colored pips first, then removes the generic
count; a failed check leaves the pool unchanged.

### Game state

```rust
struct Game {
    schema_version: u32,        // currently 4
    revision: u64,
    seed: u64,
    players: Vec<Player>,
    active: PlayerId,
    priority: PlayerId,
    consecutive_passes: usize,
    stack: Vec<StackEntry>,
    next_object_id: ObjectId,
    turn: u32,
    phase: Phase,               // Main or Blockers
    combat: Combat,
}
```

Every seat starts at 20 life. `validate()` runs before every read or transition. It rejects a
missing game/seat, duplicate seat ids, `consecutive_passes >= players.len()`, duplicate or
out-of-range object ids, a revision or id at `u64::MAX`, a stack spell with an unknown
controller, and a trigger whose source id is out of range.

## Views and hidden information

`Game::view_for(viewer)` is the only state a client receives.

| Field | Viewer sees |
| --- | --- |
| `hand` | Own hand only |
| `players[].hand_count` | Every seat's hand size |
| `players[].library_count` | Every seat's library size |
| `players[].battlefield`, `graveyard`, `life`, `mana`, `land_played` | Every seat |
| `active`, `priority`, `stack`, `turn`, `phase` | Public |
| `seed` | Never |
| Opponents' hand contents, library contents | Never |

The seed is stored for replayability but is not part of `GameView`.

## Commands

Commands are serialized with a `type` tag and snake_case names:

```json
{ "type": "play_land", "card": 1 }
{ "type": "tap_land", "permanent": 41 }
{ "type": "cast_spell", "card": 4, "target": null }
{ "type": "activate", "permanent": 3, "ability": 0, "mana": null }
{ "type": "declare_attackers", "attackers": [3], "target": 2 }
{ "type": "declare_blockers", "blocks": [[5, 3]] }
{ "type": "end_turn" }
{ "type": "pass_priority" }
```

Rust variants: `PlayLand`, `TapLand`, `CastSpell`, `Activate`, `DeclareAttackers`,
`DeclareBlockers`, `EndTurn`, `PassPriority`.

## Legal actions

`Game::legal_actions(player)` validates state and returns `GameError::NoPriority` when the
player is not the priority seat. Otherwise it returns:

1. `PassPriority` always.
2. `TapLand` for each untapped basic land.
3. `Activate` for each legal activated ability on a creature or artifact. Tap abilities require
   an untapped source and, for creatures, no summoning sickness. Mana costs must be affordable.
   "Add one mana of any color" produces one action per color.
4. `DeclareBlockers { blocks: vec![] }` in the Blockers phase.
5. In the active player's Main phase with an empty stack: an empty `DeclareAttackers`,
   `PlayLand` if the land drop is unused, `CastSpell` for affordable creatures, artifacts and
   spells (one action per legal target for targeted spells), and `EndTurn`.

Instant-speed casting is not implemented: hand cards are only castable in the active player's
Main phase with an empty stack, even when the card's `Kind` is `Instant`.

## Transitions

`Game::apply(player, command)`:

1. Validates state.
2. Computes legal actions; a command not in that set is `NoPriority` or `IllegalAction`
   (combat declarations have their own validation).
3. Clones the state.
4. Applies the transition atomically.
5. Increments `revision`.
6. Returns `(new_state, events)`; the original state is untouched.

The test `illegal_or_unsupported_commands_do_not_mutate_state` in `tests/game_core.rs`
guards atomicity.

| Command | Effect |
| --- | --- |
| `PlayLand` | Moves a basic land from hand to the battlefield untapped, sets `land_played`, emits `LandPlayed`. |
| `TapLand` | Taps a basic land and adds its color to the mana pool, emitting `ManaAdded`. |
| `CastSpell` | Validates the target shape, pays the cost, moves the card to the stack with a new id, emits `SpellCast`. |
| `Activate` | Pays the ability cost, taps the source if required, applies effects immediately (mana abilities do not use the stack) and emits their events. |
| `DeclareAttackers` | Validates untapped, non-sick, non-defender creatures; taps them unless vigilance; stores combat state, moves to `Phase::Blockers`, gives priority to the defender. |
| `DeclareBlockers` | Validates blocks (attacker exists, blocker untapped, flying/reach and menace rules), resolves combat damage, clears combat and returns to Main. |
| `EndTurn` | Passes the turn, increments `turn`, untaps, clears marked damage/pumps/mana/land drop, resets phase and combat, emits `TurnStarted`. |
| `PassPriority` | Advances priority; when every seat has passed, resolves the top stack entry. |

### Stack resolution

The stack is LIFO and holds spells and triggers.

- A spell that is a creature or artifact resolves onto the battlefield with a new object id,
  emits `CreatureEntered` or `ArtifactEntered`, and pushes its ETB trigger when present.
- An instant/sorcery resolves its `SpellEffect` and moves the card to its controller's
  graveyard. Damage, destroy, draw, life, pump and land search are supported.
- A trigger applies `GainLife` or `Draw` and emits `LifeGained` or `CardsDrawn`.
- An empty stack after all players pass emits `AllPassed`.
- After a creature enters, all players must pass again before its ETB trigger resolves.

### Combat

Combat runs in one `DeclareBlockers` resolution. It handles first strike, double strike,
deathtouch, trample, lifelink, flying/reach, menace, defender and vigilance. Damage is marked
on creatures; creatures with damage at least equal to effective toughness die unless
indestructible. Player damage reduces life. Once a successful command leaves any player at
zero or less life, `Game.finished` is set; a finished game has no legal actions and rejects
further commands with `GameError::IllegalAction`.

There is no full phase/step model beyond Main and Blockers, no upkeep/draw step, and no
upkeep/attack/dies trigger engine.

## Events

```rust
enum Event {
    LandPlayed { player, object },
    ManaAdded { player, color },
    SpellCast { player, object },
    PriorityPassed { player },
    CreatureEntered { player, object },
    ArtifactEntered { player, object },
    LifeGained { player, amount },
    LifeLost { player, amount },
    CardsDrawn { player, count },
    TurnStarted { player, turn },
    AttackersDeclared { player, attackers, target },
    BlockersDeclared { player, blocks },
    DamagedPlayer { player, amount },
    CreatureDied { player, object },
    PermanentDestroyed { player, object },
    LandSearched { player, object },
    AllPassed,
}
```

Events are returned to the caller and included in the HTTP response. They are informational;
persistence stores the new `Game` state, not an event log.

## Errors and HTTP status mapping

| `GameError` | Meaning | HTTP status |
| --- | --- | --- |
| `StaleRevision` | Expected revision does not match state revision, or the compare-and-update lost a race | `409` |
| `NoPriority` | Seat does not have priority | `422` |
| `IllegalAction` | Action is not in the legal set | `422` |
| `UnsupportedCard` | Action references an `Unsupported` hand card, or a library game contains one | `422` |
| `InvalidState` | Internal state failed validation | `500` |

Malformed command JSON maps to `422`, a missing body to `400`, and a negative
`expected_revision` to `StaleRevision` (`409`).

## Revisions

`Game::apply_at_revision(player, expected_revision, command)` returns
`GameError::StaleRevision` before applying anything when the expected value differs from
`self.revision`. A successful `apply` increments the revision by exactly one.

Client revision checks alone cannot stop races. Persistence performs an atomic
compare-and-update.

## Persistence

Table: `authoritative_games`.

- `database/migrations/2026_12_03_000002_create_authoritative_games_table.rs` creates
  `id`, indexed `owner_id`, `revision`, `state_json` (`long_text`) and timestamps.
- `database/migrations/2026_12_03_000003_add_mode_columns_to_authoritative_games_table.rs`
  adds nullable unique `table_code` and `seats_json` (default `"{}"`).
- Model: `src/models/authoritative_game.rs`.
- Service: `src/services/authoritative_games.rs`.

`seats_json` maps seat numbers to user ids, for example `{"1": 42}`. A seat absent from the
map is bot-controlled; an unparseable map is treated as "no bot seats" (`seat_is_human`
returns true), so the bot endpoint refuses rather than guessing.

### Compare-and-update

```rust
pub async fn save_if_revision(
    game_id: i64,
    owner_id: i64,
    expected_revision: i64,
    next: &Game,
) -> laravel::Result<bool>
```

It returns `false` without writing when `expected_revision` is negative, when
`next.revision != expected_revision + 1`, when serialization fails, or when the
`UPDATE ... WHERE id = ? AND owner_id = ? AND revision = ?` matches zero rows. The handler
passes the database row's revision, so the client's revision and the stored revision are both
checked.

## Authoritative endpoints

Routes are defined in `src/routes/web.rs`; handlers in
`src/http/handlers/authoritative_games.rs`.

| Method and path | Behavior |
| --- | --- |
| `POST /tables/{code}/authoritative` | Host only. Starts the mode once per table, persists `Game::experimental_starter`, maps the host to seat 1, and returns its view. `404` unknown table, `403` non-host, `409` already started. |
| `GET /tables/{code}/authoritative` | Returns the caller's seat-scoped view and legal actions. `403` if the user holds no seat, `404` if no game. |
| `POST /tables/{code}/authoritative/commands` | Body `{ "expected_revision": n, "command": { ... } }`. Deserializes directly into `game::Command`, applies for the authenticated seat, saves. |
| `POST /tables/{code}/authoritative/bot` | Owner only. Advances exactly one action for the current priority seat when that seat is a bot. `409` when the priority seat is human or no action exists. |

All routes require authentication; an unauthenticated JSON request gets `401`.

The response `AuthoritativeView` carries `table_code`, `game_id`, `seat`, `revision`,
`view` (`GameView`), `legal_actions` and `events`.

### Legacy lockout

`PATCH /tables/{code}` in `src/http/handlers/tables.rs` returns `409` whenever an
`authoritative_games` row exists for the table. This blocks free-form state writes and status
or mode changes that would bypass the validated state.

## Data-driven card layer

`src/game/cards/mod.rs` defines compact card data:

```rust
struct CardDef {
    rules_id: &'static str,
    name: &'static str,
    cost: &'static str,
    kind: Kind,
    keywords: &'static [Keyword],
    abilities: &'static [Ability],
}
```

Supporting types:

- `Kind`: `Land`, `Creature { power, toughness }`, `Instant`, `Sorcery`, `Enchantment`,
  `Artifact`, `Planeswalker { loyalty }`, `Other`.
- `Keyword`: flying, trample, first/double strike, vigilance, haste, deathtouch, lifelink,
  reach, menace, defender, flash, hexproof, shroud, indestructible.
- `Trigger`: `EntersBattlefield`, `Dies`, `Attacks`.
- `Effect`: `GainLife`, `Draw`, `LoseLife`, `AddMana`, `Damage`, `Destroy`, `Pump`,
  `SearchLand`. `SearchLand` carries `count`, `tapped`, `LandFilter` (`Any`, `Basic`,
  `Forest`, `PlainsIslandSwampMountain`) and `LandDestination` (`Battlefield`, `Hand`, `Split`).
- `Ability`: `Triggered { when, effect }`, `Activated { tap, mana, effect }`,
  `Spell { effect }`.

`CardDef::runtime()` converts data into a `CardDefinition` only when the engine can execute
all of it:

- `Creature`: parseable cost, supported keywords (Flash, hexproof and shroud are rejected),
  at most one ETB gain-life/draw trigger, and any number of activated abilities whose effects
  are executable;
- `Artifact`: no keywords, parseable cost, executable activated abilities;
- `Instant` / `Sorcery`: parseable cost and exactly one `Ability::Spell` whose single effect is
  supported;
- `Land`: a basic land name (Plains, Island, Swamp, Mountain, Forest, Wastes) with no abilities.

Every other shape returns `None`, keeping the card out of the engine.

### Card-type library

`src/game/cards/library/mod.rs` defines `all()`, which concatenates the seven card-type
arrays, and `find(rules_id)`, which indexes them by stable `rules_id` (currently the
Scryfall printing id). The library is split by card type, not by work batch:

- `creatures.rs` — vanilla, triggered, activated, static and mixed-ability creatures.
- `spells.rs` — instants and sorceries.
- `artifacts.rs` — artifacts other than equipment.
- `equipment.rs` — equipment.
- `auras.rs` — creature and land auras.
- `enchantments.rs` — non-aura enchantments.
- `lands.rs` — basic and nonbasic lands.

Add new cards to the matching type file; no registration is needed. Do not create numbered
`wave_*.rs` files. The unit test `every_library_card_is_executable` in `library/mod.rs`
fails if any entry returns `None` from `runtime()`.

`Game::from_library(seed, seats, hand_size)` builds a game from rules ids. The first
`hand_size` cards of each seat start in hand, the rest in the library. If any id is unknown or
cannot be converted by `runtime()`, the whole game is rejected with `UnsupportedCard`. It sets
20 life per seat, schema version 4 and validates the result.

`from_library` is exercised by tests but is **not** wired into the HTTP start endpoint yet:
`POST /tables/{code}/authoritative` still uses the fixed `experimental_starter`.

### Library verification

`tests/cards_library.rs` is one generic harness for every entry:

- basic lands are played and tapped;
- creatures and artifacts are cast, resolved, and each activated ability is exercised;
- one-shot spells are cast, resolved, and their effect is checked (for land search: searched
  lands reach the battlefield/hand, the library loses them, and the spell reaches the
  graveyard);
- a second test checks keyword data round-trips.

The library now holds 2,884+ executable cards. The first was Hill Giant Herdgorger
(`b69315cc-c230-4704-9d66-411f624f3e49`), whose audit is
`database/card-rules/audits/batch-010-slice-01.md`. Its ledger row is `implemented`, not
`verified`; the type-file additions are likewise `implemented` pending independent review.

## Bots

`choose_bot_action(view, legal)` is a policy over the bot's own view and the engine-provided
legal actions. It returns `None` when the viewer is not the priority seat. Otherwise it
declares no blockers in the Blockers phase, declares all legal attackers in Main when it can,
then picks `PlayLand`, `CastSpell`, `TapLand` (when a creature needs the mana) or
`PassPriority`. It never activates abilities or ends the turn; it casts the first legal spell,
which may carry a target supplied by `legal_actions`. Human play still exercises far more of
the engine than the bot.

The HTTP bot endpoint calls this, then `Game::apply` - the same transition path as a human
command. A bot step is one action, not a whole turn.

## Starter game

`Game::experimental_starter(seed)` builds a fixed two-player opening:

- Each hand: three Forests and two 2/2 creatures with `Cost::generic(1)`.
- Each library: ten Forests and five creatures.
- Globally unique object ids, `schema_version = 4`, `revision = 0`, 20 life per seat, active
  and priority seat 1, Main phase.

It is intentionally deterministic; `seed` is stored but not used for shuffling. Only the host
is mapped to a seat when the mode starts, so seat 2 is a bot.

## Extending the engine

1. Add or extend card data in a group file under `src/game/cards/library/`. Add a new `Kind`,
   keyword, trigger or effect only when the engine can execute it.
2. Extend `CardDef::runtime()` when a new data shape becomes executable.
3. Add legal actions in `Game::legal_actions` and/or transitions in `Game::apply`.
4. Keep every rejection atomic and every zone change on a new `ObjectId`.
5. Add tests in `tests/game_core.rs` for new mechanics and let `tests/cards_library.rs` cover
   every new library entry. Add HTTP tests in `tests/authoritative_games.rs` for reachable
   commands.
6. Never trust client state, seat identity or revision.
7. Keep unimplemented cards `Unsupported`; never approximate them.

## Known gaps

- No general trigger engine: only a self ETB gain-life/draw. `Dies` and `Attacks` are data
  vocabulary but rejected by `runtime()`.
- No counters, tokens, static/replacement effects, modal choices, copy/control effects,
  multiface cards, alternative costs or planeswalkers.
- No full phase/step model; only Main and Blockers. No upkeep or draw step, and instant-speed
  casting is unavailable.
- Life reaching zero ends the game (`Game.finished`); decking out is still not a loss
  condition (draws clamp to the library). No graveyard recursion.
- Combat is a single first-strike/second-strike pass with no planeswalker targets or extra
  combat steps.
- `Game::experimental_starter` is still the only game the HTTP boundary starts; the
  data-driven `from_library` is not connected to tables or the catalog.
- No seat claim or join flow: `seats_json` is written once at start with the host.
- There is no authoritative frontend; `resources/js/pages/Tables/Show.tsx` talks only to the
  legacy endpoints.
- `revision` is `u64` in the engine and `i64` in the database; conversions are guarded in
  `save_if_revision` and the handler.
