# ManaForge HTTP API

The Spring Boot backend serves this JSON API under `/api` and the built React app from `/`.
The React app is the one in `resources/js`; the shapes below match `resources/js/types/mtg.ts`.

## Conventions

- JSON keys are **snake_case** (Jackson `SNAKE_CASE`), matching the existing front-end types.
- Session auth: an HttpOnly `JSESSIONID` cookie. Unsafe methods (POST, PUT, PATCH, DELETE) need the
  `X-XSRF-TOKEN` header, copied from the readable `XSRF-TOKEN` cookie (the same convention the app used before).
- Errors: `{ "message": "…", "errors"?: { "field": ["…"] }, "unresolved"?: ["Card name", …] }`
  - 401 not signed in · 403 not yours · 404 unknown · 409 stale · 422 invalid or unsupported · 503 engine loading
- Times are ISO-8601 UTC strings.

## Auth and profile

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/auth/me` | — | `200 { user: User \| null }` |
| POST | `/api/auth/register` | `{ name, email, password, password_confirmation }` | `201 { user }` |
| POST | `/api/auth/login` | `{ email, password }` | `200 { user }` |
| POST | `/api/auth/logout` | — | `204` |
| PATCH | `/api/profile` | `{ name?, title?, avatar_icon?, avatar_color?, default_sleeve?, default_playmat?, card_art_mode? }` | `200 { user }` |

`User` is the interface in `types/mtg.ts`. Password hashes stay BCrypt. Laravel `$2y$` hashes are accepted.

## Cards

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/cards/search?q=&page=&per_page=` | `200 { data: Card[], meta: { page, per_page, total } }` |
| GET | `/api/cards/{scryfall_id}` | `200 Card`, including `mana_cost`, `type_line`, `oracle_text`, `colors`. `404` if unknown. Used by the card inspector. |
| GET | `/api/cards/{scryfall_id}/image?size=normal\|art_crop` | Image bytes, cached on disk. `404` if unknown. |

`Card` is the interface in `types/mtg.ts`. `image_normal` and `image_art_crop` are API-relative URLs.

## Decks

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/decks` | — | `200 { decks: DeckSummary[] }`: the caller's own decks |
| GET | `/api/decks?scope=public` | — | `200 { decks: DeckSummary[] }`: public decks of all users (`is_public = true`) |
| POST | `/api/decks` | `{ name, format, description? }` | `201 { deck: Deck }`. `422` for a format ManaForge does not offer. |
| POST | `/api/decks/import` | `{ name, format, text }` | `201 { deck, imported: number, unresolved: string[] }`. `422` with `errors.cards` when a card breaks the format; nothing is saved. |
| GET | `/api/decks/{id}` | — | `200 { deck, cards: DeckCardWithCard[], power: DeckPower, owner_name, can_edit, legality }` |
| PATCH | `/api/decks/{id}` | `{ name?, format?, description?, is_public?, sleeve_style?, playmat_style? }` | `200 { deck }`. A format change answers `422` with `errors.cards` when the cards break the new format. |
| DELETE | `/api/decks/{id}` | — | `204` |
| POST | `/api/decks/{id}/cards` | `{ scryfall_id, quantity, zone, finish? }` | `201 { card: DeckCardWithCard }`. `422` with `errors.cards` when the card is over its format's copy limit or outside its card pool; nothing is saved. |
| PATCH | `/api/decks/{id}/cards/{deck_card_id}` | `{ quantity?, zone?, finish?, custom_art_seed? }` | `200 { card }` |
| DELETE | `/api/decks/{id}/cards/{deck_card_id}` | — | `204` |

Deck `zone` is `mainboard`, `commander`, `sideboard`, or `maybeboard`. The engine reads `mainboard` and `commander` only.
Deck power (`DeckPower`) is computed on the backend from the same rules as the old `deck_power.rs`.

Deck legality (`legality: { legal, problems }`, in `DeckSummary` and `DeckDetail`) says whether a deck follows the official rules of its own format. It is `null` only while the card database loads for a format with rules. The formats are `commander`, `standard`, `pioneer`, `modern`, `pauper` and `casual`. `casual` has no rules. The others use Forge's copy limits (basic lands excepted) and card pools, and Forge's commander, deck size, sideboard and colour identity rules. Card problems come first; deck problems are checked once every card passes, and a missing commander and a wrong deck size are reported together. A deck saved under a format name ManaForge does not know is `legal: false` with one problem naming the format. Migration `V3` moved the decks saved as `constructed` to `casual`. Card writes answer `422` when a card breaks the format, and a match refuses a deck that is not legal in its own format.

## Tables (lobby and ready room)

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/tables` | — | `200 { tables: TableSummary[] }`: `TableSummary` is a `GameTable` plus `seats: Seat[]` and `host_name` |
| POST | `/api/tables` | `{ name, format?, starting_life? }` | `201 { table }` (caller is host) |
| GET | `/api/tables/{code}` | — | `200 { table, host_user_id, seats: Seat[], match_status: string \| null }` |
| PATCH | `/api/tables/{code}` | `{ name?, format?, starting_life? }` | `200 { table }` (host only) |
| PUT | `/api/tables/{code}/decks` | `{ player_deck_id, bot_deck_id }` | `200 { table, seats }` (host only, before start) |
| POST | `/api/tables/{code}/start` | — | `201 { match: MatchView }` (host only) |

`Seat` is `{ seat: 0 | 1, deck_id, deck_name, owner_name, is_bot }`. Seat 0 is the host's browser player; seat 1 is the Forge bot.
`start` answers 422 with `unresolved` when a card has no Forge rules object, before any engine work happens. It also answers 422, with the problems in `message`, when either deck is not legal in its own format.

## Match (Forge)

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/tables/{code}/match` | — | `200 { match: MatchView \| null }`. Restores the match from the journal after a restart. |
| POST | `/api/tables/{code}/match/choices` | `{ revision, prompt_id, option_id }` | `200 { match: MatchView }`. `409` stale, `422` illegal. |
| GET | `/api/tables/{code}/match/stream?since=<revision>` | — | `text/event-stream`. Event `match` carries a `MatchView` on every change. A `: connected` comment is sent as the stream opens, and a `: keepalive` comment every 15 s. |

Only the seat's own view is ever sent. The opponent's hand is never present; only its size is.
Clients must echo `revision` and `prompt_id` from the latest `prompt`. A `409` response means: refetch, then show the new prompt.

### `MatchView`

```json
{
  "match_id": "m_01J…",
  "revision": 12,
  "turn": 4,
  "phase": "MAIN1",
  "active_seat": 0,
  "finished": false,
  "winner_seat": null,
  "status": "waiting",
  "forge_revision": "b1eebd8c",
  "players": [
    {
      "seat": 0, "name": "You", "life": 37, "hand_size": 6, "library_size": 53,
      "hand": [{ "id": 101, "name": "Lightning Bolt", "set_code": "LEA", "collector_number": "161",
                 "scryfall_id": "…", "type_line": "Instant", "tapped": false, "face_down": false,
                 "stats": null, "counters": [], "controller_seat": 0 }],
      "battlefield": [], "graveyard": [], "exile": [], "command": [],
      "mana_pool": { "R": 2 }
    },
    { "seat": 1, "name": "Forge bot", "life": 40, "hand_size": 7, "library_size": 50,
      "hand": [], "battlefield": [], "graveyard": [], "exile": [], "command": [], "mana_pool": {} }
  ],
  "stack": [{ "name": "Lightning Bolt", "scryfall_id": "…", "description": "Lightning Bolt → Grizzly Bears", "controller_seat": 0 }],
  "prompt": {
    "prompt_id": 9, "revision": 12, "seat": 0, "kind": "priority",
    "title": "You have priority",
    "options": [
      { "id": 0, "kind": "pass", "label": "Pass priority", "card_id": null },
      { "id": 1, "kind": "play_land", "label": "Play Plains", "card_id": 101 }
    ]
  }
}
```

`prompt` is `null` unless the seat owes a decision. `status` is `running`, `waiting`, `finished`, or `error`.
Option `kind` values: `pass`, `play_land`, `cast`, `activate`, `target`, `mode`, `choose_card`, `choose_player`,
`decline`, `confirm`, `keep`, `mulligan`, `play_first`, `draw_first`, `attack`, `no_attack`, `block`, `no_block`, `other`.
Prompt `kind` values: `priority`, `target`, `mode`, `choose_card`, `choose_player`, `mulligan`, `play_or_draw`,
`attackers`, `blockers`, `confirm`, `other`.

## Health

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/health` | `200 { status: "ok", engine: "loading" \| "ready", catalog_printings: number, forge_revision: "b1eebd8c" }` |
