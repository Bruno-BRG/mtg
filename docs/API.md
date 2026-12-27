# ManaForge HTTP API

The Spring Boot backend serves this JSON API under `/api` and the built React app from `/`.
The React app is the one in `resources/js`; the shapes below match `resources/js/types/mtg.ts`.

## Conventions

- JSON keys are **snake_case** (Jackson `SNAKE_CASE`), matching the existing front-end types.
- Session auth: an HttpOnly `JSESSIONID` cookie. Unsafe methods (POST, PUT, PATCH, DELETE) need the
  `X-XSRF-TOKEN` header, copied from the readable `XSRF-TOKEN` cookie (the same convention the app used before).
- Errors: `{ "message": "…", "errors"?: { "field": ["…"] }, "unresolved"?: ["Card name", …] }`
  - 401 not signed in · 403 not yours · 404 unknown · 409 stale · 422 invalid or unsupported · 429 too soon (emotes) · 503 engine loading
- Times are ISO-8601 UTC strings.

## Auth and profile

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/auth/me` | — | `200 { user: User \| null }` |
| POST | `/api/auth/register` | `{ name, email, password, password_confirmation }` | `201 { user }` |
| POST | `/api/auth/login` | `{ email, password }` | `200 { user }` |
| POST | `/api/auth/logout` | — | `204` |
| GET | `/api/auth/mobile/google?challenge=&app=` | — | `302` to Google sign-in, opened in the phone's browser by ManaForge Mobile. `challenge` is the SHA-256 of a secret the app keeps, URL-safe base64 without padding. `app` is the app's Android package, `com.manaforge.app` or `com.manaforge.mobile` (the default, and the only one up to version 1.0.11); any other answers `422`. `404` when Google sign-in is not set up. |
| GET | `/api/auth/mobile/finish?code=&verifier=` | — | `302` to `/` with the session and remember-me cookies, opened in the app's web view; `302` to `/login?error=google_failed` for an unknown, used or expired code or a secret that does not match. |
| PATCH | `/api/profile` | `{ name?, title?, avatar_icon?, avatar_color?, default_sleeve?, default_playmat?, card_art_mode? }` | `200 { user }`. `default_sleeve` and `default_playmat` must be ids the app offers, or `422` with `errors`. |

Google refuses sign-in inside an app's web view, so ManaForge Mobile signs in with Google in the phone's browser. When
the sign-in began on `/api/auth/mobile/google`, the browser is not signed in after Google: it gets a page that opens the
app through `intent://auth?code=…#Intent;scheme=manaforge;package=<app>;end`, and the app trades the code
and its secret on `/api/auth/mobile/finish`. A code is single use and lasts two minutes.

`User` is the interface in `types/mtg.ts`. Password hashes stay BCrypt. Laravel `$2y$` hashes are accepted.

## Cards

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/cards/search?q=&page=&per_page=&lang=` | `200 { data: Card[], meta: { page, per_page, total } }`. One row a card, its first printing; `total` counts cards. A name matches the card's own name or a name a printing carries instead (flavor or printed name), and with `lang=pt` its printed name in Portuguese. A card found only by the name a printing carries ("Pain Box") is that printing, with the name in `flavor_name`; other rows and routes leave the field out. An ellipsis matches however it is written (`...`, `. . .` or `…`). `q` may also hold filters, in Scryfall's syntax; see [Card search filters](#card-search-filters). |
| GET | `/api/cards/{scryfall_id}/printings` | `200 { data: Card[] }`: every printing of that card in the catalog, for picking an art. |
| GET | `/api/cards/{scryfall_id}` | `200 Card`, including `mana_cost`, `type_line`, `oracle_text`, `colors`. `404` if unknown. Used by the card inspector. |
| GET | `/api/cards/{scryfall_id}/image?size=normal\|art_crop` | Image bytes, cached on disk. `404` if the card is unknown or Scryfall has no such file. `502` if Scryfall cannot be reached or answers with an error. A printing with no stored URL uses Scryfall's file for its id. |
| GET | `/api/cards/{scryfall_id}/image?size=normal\|art_crop\|large&lang=pt` | The same printing in Portuguese, or another Portuguese printing of the card by the same artist, or else the card's own image. `large` answers `302` to Scryfall's file. `Cache-Control: max-age=86400, public`. |
| GET | `/api/cards/translations/names?lang=pt` | `200 { names: { "<English name>": ["<printed name>", "<printed type line>"] } }` for every card printed in the language, with an `ETag` that changes when the server reads the language again. `422` for another language. |
| GET | `/api/cards/translations?lang=pt&name=&name=` | `200 { data: [{ name, printed_name, type_line, oracle_text }] }` for up to 60 English names. A card never printed in the language is left out. |
| GET | `/api/cards/image?name=<card name>&size=normal\|art_crop` | The same bytes as the id route, for a client that knows the name: case-insensitive exact name or a front face, resolved to its catalog printing. `Cache-Control: max-age=86400, public` (not immutable: the name-to-printing choice can change). `404` if the name is unknown. |

### Card search filters

Filters and words of a name go together in `q` and must all hold: `t:dragon r:mythic`. A `-` before a filter excludes, and quotes keep words together (`o:"draw a card"`). They read the printing the search lists. Filters alone list the most reprinted cards first, and leave out tokens, emblems and other game pieces. A term that is not in this table is looked for in the name. ManaForge Mobile answers the same filters offline.

| Filter | Matches |
| --- | --- |
| `t:` `type:` | Text in the English type line |
| `o:` `oracle:` | Text in the English rules text |
| `c:` `color:` | Colours, as letters (`ur`), a name (`red`), `colorless`, `multicolor` or how many (`c=2`). `:` is at least these; `=`, `<=`, `>=`, `<` and `>` compare |
| `id:` `identity:` | The same for the colour identity, where `:` is within these |
| `r:` `rarity:` | `common`, `uncommon`, `rare` or `mythic`, or its first letter; also with `<=`, `>=`, `<` and `>` |
| `mv` `cmc` `manavalue` | The mana value: `mv:3`, `mv<=2` |
| `is:commander` | Cards that can be a commander |

`Card` is the interface in `types/mtg.ts`. `image_normal` and `image_art_crop` are API-relative URLs.

## Decks

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/decks` | — | `200 { decks: DeckSummary[] }`: the caller's own decks |
| GET | `/api/decks?scope=public` | — | `200 { decks: DeckSummary[] }`: public decks of all users (`is_public = true`), newest first, at most 200 |
| POST | `/api/decks` | `{ name, format, description? }` | `201 { deck: Deck }`. The deck starts private (`is_public: false`). `422` for a format ManaForge does not offer. |
| POST | `/api/decks/import` | `{ name, format, text, list_format? }` (`list_format`: `text` (default), `moxfield`, `archidekt`, `mtggoldfish`, `arena`; MTGGoldfish reads a blank line as the start of the sideboard) | `201 { deck, imported: number, unresolved: string[] }`. The deck starts private (`is_public: false`). `422` with `errors.cards` when a card breaks the format; nothing is saved. |
| GET | `/api/decks/{id}` | — | `200 { deck, cards: DeckCardWithCard[], power: DeckPower, owner_name, can_edit, legality, value, cover }` |
| GET | `/api/decks/{id}/profile` | — | `200 DeckProfile`: the deck read the way a player reads one. Same access as `GET /api/decks/{id}`. See below. |
| POST | `/api/decks/{id}/copy` | — | `201 { deck }`: a private copy of a deck the caller can see (their own or a public one), owned by the caller, named `<name> (copy)`, with every card line (zone, finish, art), format, description and look kept. `404` for a private deck of someone else. |
| PATCH | `/api/decks/{id}` | `{ name?, format?, description?, is_public?, sleeve_style?, playmat_style? }` | `200 { deck }`. A format change answers `422` with `errors.cards` when the cards break the new format. `sleeve_style` and `playmat_style` must be ids the app offers, or `422` with `errors`. |
| DELETE | `/api/decks/{id}` | — | `204` |
| POST | `/api/decks/{id}/cards` | `{ scryfall_id, quantity, zone, finish? }` | `201 { card: DeckCardWithCard }`. `422` with `errors.cards` when the card is over its format's copy limit or outside its card pool; nothing is saved. |
| PATCH | `/api/decks/{id}/cards/{deck_card_id}` | `{ quantity?, zone?, finish?, custom_art_seed? }` | `200 { card }` |
| DELETE | `/api/decks/{id}/cards/{deck_card_id}` | — | `204` |

Deck `zone` is `mainboard`, `commander`, `sideboard`, or `maybeboard`. The engine reads `mainboard` and `commander` for the game, plus the sideboard card with the companion keyword (if any), which Forge reveals as the deck's companion (CR 702.139). The rest of the sideboard and the maybeboard are not sent.
Deck power (`DeckPower`) is computed on the backend from the same rules as the old `deck_power.rs`. `value` (`{ usd, unpriced }`, in `DeckSummary` and `DeckDetail`) is what the mainboard and commander cost at Scryfall US dollar prices; `unpriced` counts the cards with no price. It is `null` when prices cannot be fetched.

The deck cover (`cover: { scryfall_id, name, is_commander }`, in `DeckSummary` and `DeckDetail`) is the card a deck is pictured by: its commander; else a legendary creature of the mainboard; else its rarest card (mythic, rare, uncommon, common), ties going to the higher mana value. It is `null` for a deck with no cards.

The deck profile (`DeckProfile`) is worked out from the cards' rules text and type lines: `{ archetype, archetype_blurb, themes, tribe, roles, mana, interaction, speed, core, weakest, notes }`. `themes` (at most five, strongest first) are `{ id, label, blurb, cards, strength (0–100), commander, examples, payoffs, enablers }` (payoffs reward the theme, enablers feed it; themes that only count card types, such as artifacts or instants, need payoffs to show) from a fixed list (tokens, aristocrats, +1/+1 counters, spellslinger, graveyard, reanimator, landfall, lifegain, artifacts, enchantress, voltron, blink, treasure, wheels, discard, mill, combat, superfriends, group hug, stax, big flyers); `commander` is true when the commander plays it. `tribe` is `{ type, creatures, payoffs }` or `null`. `roles` are `{ id, label, count, min, max, status, cards }` against the usual Commander counts (ramp 10–14, draw 10–15, spot removal 7–12, wipes 2–4…, scaled for smaller decks), `status` `low`, `ok` or `high`; roles only some plans need (sacrifice outlets, token makers, evasion) appear when the plan uses them. `mana` is `{ lands, land_min, land_max, nonlands, average_cmc, curve (8 counts, 7+ last), mana_rocks_and_dorks, colors: [{ color, pips, pip_share, sources, source_share, status }] }`, where the land range moves with the curve and the ramp. `interaction` is `{ total, cheap, instant_speed, rating }` and `speed` `{ label, score, early_plays, fast_mana, tutors, detail }`. `core` and `weakest` are `{ name, scryfall_id, synergy (0–100), themes, roles }`: the cards that carry the plan and the cards with no theme and no key role. `notes` are `{ level: good | tip | warn, text }`.

Deck legality (`legality: { legal, problems }`, in `DeckSummary` and `DeckDetail`) says whether a deck follows the official rules of its own format. It is `null` only while the card database loads for a format with rules. The formats are `commander`, `standard`, `pioneer`, `modern`, `pauper`, `casual` and `limited`. `casual` has no rules. `limited` is the format of a deck made in a draft or sealed pod: at least 40 cards, with any number of copies and no card pool. The app offers it only through a pod. The others use Forge's copy limits (basic lands excepted) and card pools, and Forge's commander, deck size, sideboard and colour identity rules. Card problems come first; deck problems are checked once every card passes, and a missing commander and a wrong deck size are reported together. A deck saved under a format name ManaForge does not know is `legal: false` with one problem naming the format. Migration `V3` moved the decks saved as `constructed` to `casual`. Card writes answer `422` when a card breaks the format, and a match refuses a deck that is not legal in its own format.

## Draft and sealed

A pod is two to eight seats that open boosters of one set together. In a `draft` each seat takes one card from its pack and passes the rest, for three packs; in `sealed` each seat opens six packs. Bots fill the seats nobody took. Each seat then builds a 40-card deck from its pool and any number of basic lands, and tables are opened between the pod's seats.

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/drafts/sets` | — | `200 { sets: [{ code, name, released }] }`: the sets whose boosters can be opened, newest first. The phone offline adds `solo: true`: nobody else can join its pods. `503` while the card database loads. |
| GET | `/api/drafts` | — | `200 { drafts }`: the caller's pods, newest first |
| POST | `/api/drafts` | `{ kind: draft \| sealed, set, seats }` | `201 { draft }`, waiting for people; the caller is its host |
| GET | `/api/drafts/{code}` | — | `200 { draft }`. Someone outside the pod sees only one that is still waiting, else `403`. |
| POST | `/api/drafts/{code}/join` | — | `200 { draft }`. The code is the invite. `409` once the pod has started or is full. |
| POST | `/api/drafts/{code}/start` | — | `200 { draft }`, host only: bots take the free seats and the packs are opened |
| POST | `/api/drafts/{code}/picks` | `{ card, taken }` | `200 { draft }`. `card` is a place in `pack`, `taken` the size of `pool` the choice was made with: `409` when it is no longer that size, so a repeated request never takes a second card. |
| GET | `/api/drafts/{code}/build` | — | `200 { build: { main, lands } }`: the deck ManaForge would build from the pool |
| PUT | `/api/drafts/{code}/deck` | `{ name?, main: [places in pool], lands: { Plains, Island, Swamp, Mountain, Forest } }` | `200 { draft }`: saves the deck, under the caller's decks too, in place of the one saved before |
| POST | `/api/drafts/{code}/tables` | `{ seats: [1 to 3 seats of the pod], level? }` | `201 { code }`: a table with those seats and their decks |
| POST | `/api/drafts/{code}/leave` | — | `204`. A bot takes the seat over. A waiting pod its host leaves, and a pod with no person left, is deleted. |

`draft` is `{ code, kind, set_code, set_name, status, host, seat, round, rounds, players: [{ seat, name, bot, cards, packs, deck_ready }], pack, pool, seconds_left, deck, tables }`. `status` is `waiting`, `drafting` or `building`; `seat` is the caller's own, or `null`. `pack` (the pack in front of the caller) and `pool` (what the caller took) are only ever the caller's own: of the other seats a view says how many cards they took and how many packs wait for them. `seconds_left` counts down only with more than one person in the pod; when it runs out ManaForge picks for them. `deck` is `{ id, name, main, lands }` once saved.

## Tables (lobby and ready room)

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/tables` | — | `200 { tables: TableSummary[] }`: `TableSummary` is a `GameTable` plus `seats: Seat[]` and `host_name` |
| GET | `/api/tables/stream` | — | `text/event-stream` for the lobby and the ready room. Event `table` carries `{ code }` whenever a table is created, edited, joined, seated, started, finished, conceded or closed. It never carries table data: the page reloads through `GET /api/tables` or `GET /api/tables/{code}`, which decide what each person may see. Nothing is replayed, so a client that reconnects reloads once. A `: connected` comment opens the stream and a `: keepalive` comment follows every 15 s. `401` when not signed in. |
| POST | `/api/tables` | `{ name, format?, starting_life?, max_players?, bracket_min?, bracket_max?, max_deck_price? }` | `201 { table }`. The caller is the host and holds seat 0. `max_players` is 2 to 4 (default 2) and cannot change later; `422` otherwise. The deck limits are optional: brackets 1 to 5 and a value cap in whole US dollars. `422` (`errors.bracket_min`) when the lowest bracket is above the highest. |
| GET | `/api/tables/{code}` | — | `200 { table, host_user_id, seats: Seat[], match_status: string \| null, last_match: LastMatch \| null, watching, watchers: string[], invite_token? }`. `watching` is true for a caller without a seat who may watch the matches, and `watchers` names everyone who may. `match_status` is set while a match is open. `last_match` is the newest match once it has finished or errored, until the next match starts: `{ status: "finished" \| "error", winner_seat: number \| null, winner_name: string \| null }`. A draw has no winner. `invite_token` is sent to the host only. |
| PATCH | `/api/tables/{code}` | `{ name?, format?, starting_life?, bracket_min?, bracket_max?, max_deck_price? }` | `200 { table }` (host only). A field left out keeps its value; `bracket_min: 1`, `bracket_max: 5` and `max_deck_price: 0` remove that limit. |
| POST | `/api/tables/{code}/join` | `{ invite_token }` | `200` with the table detail. The caller takes the first open seat. `403` for an unknown token; `409` when the caller already has a seat, the table is full, or a match is open. |
| POST | `/api/tables/{code}/watch` | `{ invite_token }` | `200` with the table detail. Lets the caller follow the table's matches without a seat, a match under way included. Asking again changes nothing, and taking a seat later ends it. `403` for an unknown token; `409` when the caller has a seat, the table is closed, or 20 people already watch. |
| POST | `/api/tables/{code}/invite` | — | `200` with the table detail and a new `invite_token`. The old link stops working, and whoever was watching no longer may. (host only) |
| POST | `/api/tables/{code}/close` | — | `204`. The host closes the table: it leaves `GET /api/tables`, takes no more players or changes (`409`), and its matches stay in the journal. `409` while a match is open, unless every seat besides the host's is a bot: then the host may close at any time and the open match is marked `abandoned`. Closing a closed table is harmless. `403` for anyone but the host. |
| PUT | `/api/tables/{code}/seats/{seat}/deck` | `{ deck_id }` | `200 { table, seats }`. The person in the seat chooses it; the host chooses a bot seat's deck. The deck must be the caller's own or public (`403` otherwise). `409` while a match is open. `422` (`errors.deck_id`) when the deck is not of the table's format, or with the reasons when the table's limits refuse it: see `tune`. `tune` refuses a deck of another format the same way. |
| POST | `/api/tables/{code}/tune` | `{ deck_id }` | `200 TunePlan`: `{ before: DeckFit, after: DeckFit, swaps: Swap[], reached, archetype, themes: string[] }`. The swaps that bring the deck within the table's limits; nothing changes. `DeckFit` is `{ bracket, bracket_label, value: { usd, unpriced }, problems: string[] }`; `Swap` is `{ out, in, reason, out_price, in_price, out_scryfall_id, in_scryfall_id, fit, synergy }`: `fit` says how the new card serves the deck (`On plan: Tokens · Same role: Spot removal`) and `synergy` is its fit with the deck's plan, 0–100. `archetype` and `themes` name the plan the swaps keep to: the cards that may come in are the curated pool and the catalog's best fits for the deck's themes and tribe, legal in its format; a card that goes out is replaced by one that does its job and serves the same themes, and the cards that carry the plan go last. `reached` is false when the card pool cannot make it fit. |
| POST | `/api/tables/{code}/seats/{seat}/tune` | `{ deck_id, name }` | `201 { deck_id, deck_name, table, seats }`. Makes the swaps on a copy of the deck named `name` and seats it; the original stays as it was. The copy belongs to the person in the seat, or to the bots (public) when the host tunes a bot seat. `422` when the swaps cannot make it fit. |
| POST | `/api/tables/{code}/seats/{seat}/bot` | `{ level? }` | `200 { table, seats }`. The host gives an open seat to a bot at `level` (`easy`, `medium`, `hard` or `expert`; `medium` when left out). The bot takes a name and a sleeve of its own, and a random ManaForge starter deck of the table's format that fits the table's limits (`deck_id` is `null` while none exists). When no starter fits, the closest one is tuned by force and kept as a public deck of the bots, reused by later tables with the same limits. For a seat the bot already holds, `level` changes how it plays and the deck stays. `409` when a person holds it, `422` (`errors.level`) for an unknown level. (host only) |
| DELETE | `/api/tables/{code}/seats/{seat}` | — | `200 { table, seats }`. The host empties any seat but seat 0; a person may leave their own seat. `409` for seat 0 and while a match is open. |
| POST | `/api/tables/{code}/start` | — | `201 { match: MatchView }` (host only). `422` unless every seat holds a person or a bot and has a deck, and the decks are all Commander or all without one. A bot whose deck no longer fits the table's limits takes one that does; a person's deck that does not fit answers `422` (`errors.deck_id`). |
| GET | `/api/play` | — | `200 { deck: DeckSummary \| null }`. The deck the next "Play now" takes: the one the caller sat down with last; else their own deck, the one changed last first; else a ready one, always the same for the same person. A deck that could not start a match (deleted, made private, not legal, too few cards) is passed over. While the cards load nothing is checked. `null` while the ready decks do not exist yet. |
| POST | `/api/play` | `{ deck_id? }` (optional) | `201 { table }`. A new two-seat table of the deck's format and named after it, whose match is already running: the caller in seat 0 against a medium bot. Without `deck_id` it takes the deck `GET /api/play` names. `403` for another person's private deck; `422` for a deck that cannot start a match, and no table stays open. `503` while the cards load or the ready decks are being prepared: ask again. |
| POST | `/api/tutorial` | — | `201 { table }`. A new table with `format: "tutorial"` whose match is already running: the caller in seat 0 against an easy bot, two fixed decks and always the same deal. It is an ordinary match in every other way, and `start` on the same table plays it again. It never shows in `GET /api/tables`, and the tutorial tables the caller left open close. No other table can take that format (`422`). `503` while the cards load. |

A table has two to four seats; seat 0 is the host's. `Seat` is `{ seat, user_id, deck_id, deck_name, owner_name, is_bot, bot_level, sleeve, avatar_icon, avatar_color }`. `avatar_icon` and `avatar_color` are the seated person's profile avatar, and `null` for a bot or an open seat. An open seat has `user_id`, `deck_id` and `deck_name` set to `null`, and `is_bot: false`. A bot seat has `is_bot: true`, its own name in `owner_name` and a `bot_level`; `sleeve` is the bot's own sleeve, or the seated deck's for a person; other seats have `bot_level: null`. The level is saved with the match, so a match replays with the bot it started with.
`GameTable` carries the deck limits as `bracket_min`, `bracket_max` and `max_deck_price` (`null` for no limit). A deck's value is the sum of its mainboard and commander at Scryfall's US dollar prices, cached for 14 days; basic lands are free.
`start` answers 422 with `unresolved` when a card has no Forge rules object, before any engine work happens. It also answers 422, with the problems in `message`, when a deck is not legal in its own format.

## Match (Forge)

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/tables/{code}/match` | — | `200 { match: MatchView \| null }`. Restores the match from the journal after a restart. For someone who watches, the spectator's view. `403` for anyone else without a seat. |
| POST | `/api/tables/{code}/match/choices` | `{ revision, prompt_id, option_id }` | `200 { match: MatchView }`. `409` stale, `422` illegal. |
| GET | `/api/tables/{code}/match/options?prompt_id=<id>&q=<text>&limit=<n>` | — | `200 { options: OptionView[] }`. The pending prompt's options whose label matches `q`, case-insensitively, names that start with `q` first. For a searchable name prompt only. `limit` defaults to 50 and is capped at 100; an empty `q` returns the first options of the prompt. `403` for anyone not seated, `404` with no open match, `409` when `prompt_id` is stale. Every returned option id may be submitted through `/choices`. |
| POST | `/api/tables/{code}/match/concede` | — | `200 { match: MatchView }`. Any person seated at the table gives up the open match: their seat loses through Forge, and the other seats play on (two seats: the other seat wins at once). It takes effect at the match's next decision, or at once while a decision waits. Asking again changes nothing. `403` for anyone not seated, `404` with no open match, `409` once the match is over. |
| POST | `/api/tables/{code}/match/emotes` | `{ emote }` | `204`. A quick emote from the caller's seat: one of `hello`, `nice`, `thinking`, `oops`, `good_game`, never free text. It reaches every open match stream of the match as an `emote` event and is not stored. `422` for another value, `403` for anyone not seated, `404` with no open match, `429` when the same seat sent one less than 1.5 s before. |
| GET | `/api/tables/{code}/match/stream?since=<revision>&gzip=1` | — | `text/event-stream`. The current view comes first when its revision is above `since` (`-1`: always), then event `match` carries a `MatchView` on every change. With `gzip=1` and an `Accept-Encoding` that allows it, the stream is compressed and flushed after every event; without it, or on a server that does not know it, the stream is plain. Event `emote` carries `{ seat, emote }` when a player sends one, the sender's own stream included. Someone who watches gets the spectator's view, and their stream ends when the host makes a new invite link. A `: connected` comment is sent as the stream opens, and a `: keepalive` comment every 15 s. |

Only the viewer's own seat view is ever sent, and `seat` names that seat. Someone who watches gets the spectator's view, with `seat: -1`: no prompt, no decklist, no private log line, and a hidden card (a hand, a library's top, a face-down card) only while every player of the match may see it. Every other seat is an opponent in `players`. An opponent's hand is never present; only its size is.
Clients must echo `revision` and `prompt_id` from the latest `prompt`. A `409` response means: refetch, then show the new prompt.

### `MatchView`

```json
{
  "match_id": "m_01J…",
  "seat": 0,
  "revision": 12,
  "turn": 4,
  "phase": "MAIN1",
  "active_seat": 0,
  "finished": false,
  "winner_seat": null,
  "status": "waiting",
  "forge_revision": "1e586452",
  "players": [
    {
      "seat": 0, "name": "You", "life": 37, "hand_size": 6, "library_size": 53,
      "hand": [{ "id": 101, "name": "Lightning Bolt", "set_code": "LEA", "collector_number": "161",
                 "scryfall_id": "…", "type_line": "Instant", "tapped": false, "summoning_sick": false,
                 "face_down": false, "stats": null, "counters": [], "goaded": false, "ring_bearer": false,
                 "attached_to": null, "controller_seat": 0, "commander": false }],
      "battlefield": [], "graveyard": [], "exile": [], "command": [],
      "mana_pool": { "R": 2 }, "library_top": null,
      "dungeon": null, "dungeon_room": null, "dungeon_rooms": [], "ring_level": 0, "combat_life": null,
      "commander_damage": [{ "card_id": 310, "name": "Muad'Dib, Prophet Foretold", "scryfall_id": "…", "owner_seat": 1,
                             "damage": 3, "lethal": 21 }]
    },
    { "seat": 1, "name": "Forge bot", "life": 40, "hand_size": 7, "library_size": 50,
      "hand": [], "battlefield": [], "graveyard": [], "exile": [], "command": [], "mana_pool": {}, "library_top": null,
      "dungeon": null, "dungeon_room": null, "dungeon_rooms": [], "ring_level": 0, "combat_life": 33, "commander_damage": [] }
  ],
  "stack": [{ "name": "Lightning Bolt", "scryfall_id": "…", "description": "Lightning Bolt → Grizzly Bears", "controller_seat": 0 }],
  "table": { "monarch_seat": null, "initiative_seat": null, "day_time": null },
  "prompt": {
    "prompt_id": 9, "revision": 12, "seat": 0, "kind": "priority",
    "title": "You have priority",
    "searchable": false, "option_count": 2, "source_card": null, "selection": null,
    "options": [
      { "id": 0, "kind": "pass", "label": "Pass priority", "card_id": null, "card": null },
      { "id": 1, "kind": "play_land", "label": "Play Plains", "card_id": 101, "card": { "id": 101, "name": "Plains", "…": "…" } }
    ]
  },
  "waiting_seat": 0,
  "combat": [{ "attacker_id": 204, "defender_seat": 0, "defender_card_id": null, "blocker_ids": [], "damage": 4, "blocker_damage": 0 }],
  "opening": { "rolls": [16, 3], "winner_seat": 0, "first_seat": 0 },
  "frame": 17
}
```

`frame` numbers the views a seat is sent, in order. `revision` changes only when a decision is taken, so a bot's turn can move through many frames under one revision: its upkeep, draw, each phase and each attack step. The stream sends each new frame as it is published. On reconnect a client passes the revision it last saw in `since`, and the server sends the current view at once when that revision is behind. Clients use `frame` to tell one view from the next and to pace them, so a bot's turn reads as a sequence.

`prompt` is `null` unless the seat owes a decision. `status` is `running`, `waiting`, `finished`, or `error`.
A `searchable` prompt (a card-name choice such as Pithing Needle or Meddling Mage) offers far more options than a view
carries: `option_count` is the real number (every legal name in the card database), `options` is a short default list
(the names the seat can see, then its own deck's, at most 40), and the rest are found with
`GET /api/tables/{code}/match/options`. Any option id the search returns may be submitted, whether or not it was in
`options`. For an ordinary prompt `searchable` is `false` and `option_count` equals `options.length`.
`source_card` is the card a decision is for, as the seat sees it: on a `target` prompt, the spell or ability choosing
its target; on a damage-assignment prompt, the attacker dealing the damage. It is `null` on other prompts and when
the seat cannot see that card.
`amount_bounds` is set when a prompt asks for one whole amount (damage to one blocker, a share of a prevention
shield): `{ min, max, step }`, one offered option per amount in that range, stepping by `step`. The table may let
the seat type a value in the range; it submits the offered option for that amount, never a number of its own. It is
display metadata only, like `source_card`, and null on every other prompt.
`selection` is the progress of a choice made one pick at a time (discards, several targets or modes, cards for an
effect or a cost, an order): `{ "chosen", "min", "max" }`, where `chosen` is how many picks are already made, `min`
how many must be made before the seat may confirm, and `max` the most it can make (already capped by what is left to
pick). Discarding two cards reads `{ "chosen": 1, "min": 2, "max": 2 }` after the first. It is `null` when the
decision is a single pick. It is for display only: the options are still the only answers.
`stack` lists the bottom first: its last item is the one that resolves next. Each item has a `kind` (`spell`, `ability` or `trigger`) and `targets` (names, empty when untargeted).
`log` is the last 80 groups of what happened, oldest first, each `{ "type", "text", "card_id", "count" }`: Forge's public game log (spells cast and resolved, land plays, combat, damage, life, deaths) plus lines only this seat sees (cards revealed to it). Phase changes and mana are left out. Consecutive identical lines fold into one with `count` saying how many it stands for. `card_id` is the card the line is about when this seat can still see it, else `null`, so the table can show it on a hover.
`effects` lists what changes the game right now, from the cards the viewer can see: each card whose static abilities
or replacement effects are in force (an anthem, a cost change, an attack restriction, Rest in Peace, a prevention
shield), as `{ card_id, name, controller_seat, zone, texts }`, `texts` being each ability's rules text. Forge decides
what is in force. Abilities about the card itself ("can't block", "enters tapped") are left out, and so is any card the
viewer cannot see, such as one in a hand or face down.
`clock` is the match's chess clock, identical in every seat's view: `{ enabled, server_now_ms, seats: [{ seat, remaining_ms, running }] }`.
A table sets it with `clock_seconds` (0 to 3600; 0 or absent is no clock), frozen into the match when it starts. Each
person has a bank that drains only while they owe a prompt, after 3 free seconds per prompt; bot seats have
`remaining_ms: null`. `running` marks the seat that owes the decision, and its `remaining_ms` is the bank at
`server_now_ms`, so the table counts down locally for display only. When a bank runs out the engine journals a
`__timeout__` entry and that seat loses, as if it conceded; a late answer to that prompt is stale (409). Each journaled
choice stores the bank after it, so a restart restores clocks exactly. With no clock, `enabled` is false and `seats` empty.
`decklist` is the viewer's own deck as the match began, never another seat's: each kind of card as
`{ name, scryfall_id, copies, in_library }`, `copies` being how many the deck started with and `in_library` how many
of those are still in the library. It covers the mainboard, the command zone and a companion, so a seat can plan for
what it may still draw. Empty in a fixture match, which has no saved decks.
`waiting_seat` is the seat whose decision the match waits on (any viewer sees it, the prompt itself only goes to that seat), or `null`.
`opening` is how the first player was decided: every seat rolls a d20 (ties are rolled again), `rolls` is indexed by seat, and `winner_seat` chooses to play or draw. A person is asked (prompt kind `play_or_draw`, options `play_first` and `draw_first`) and `first_seat` is `null` until they answer; a bot always plays first. The rolls come from the match's seeded random stream, so a replay from the journal rolls the same. `null` for a fixture match.
A player's `library_top` is the top card of that library when an effect lets the viewer look at it (Muad'Dib, Prophet Foretold; Lens of Clarity; Courser of Kruphix), and `null` otherwise. Forge decides who may look, so an opponent never gets your top card unless an effect reveals it to them.
`combat` lists each attacker with the seat it attacks (for a planeswalker or battle, that permanent's controller; `-1` if unknown), the `defender_card_id` of that planeswalker or battle (`null` when it attacks the player) and its blockers; it is empty outside combat. `damage` is what the attacker deals
to what it attacks if it stays unblocked, and `blocker_damage` what its blockers deal to it (0 while unblocked). A
player's `combat_life` is the life they would have after this combat with the blocks declared so far (unblocked
damage plus trample over blockers), and `null` while nothing attacks them. All three are Forge's prediction from the
public board, without pumps nobody has played yet; the table shows them, the damage step decides.
A player's `commander_damage` lists each commander that has dealt combat damage to them this game, by `owner_seat` (the seat
whose commander it is, whoever controls it). They lose once `damage` reaches `lethal`. It is empty in a format without
that rule, such as Brawl.
An option's `card` is the card it is about, as the viewer may see it, even when that card is in a library (a dig or scry
shows the cards looked at); it is `null` for an option about no card or a card hidden from the viewer.
An option's `uses` lists the ids of the viewer's own permanents that answer would use. Only `auto_pay` fills it, with the
sources Forge's auto-payer would tap; it is `[]` on every other option.
Option `kind` values: `pass`, `pass_turn` (pass every step until this seat's next main phase; offered only with an empty stack), `play_land`, `cast`, `activate`, `target`, `mode`, `choose_card`, `choose_player`,
`decline`, `confirm`, `keep`, `mulligan`, `play_first`, `draw_first`, `attack`, `no_attack`, `attack_pile`, `block`, `no_block`, `block_pile`, `auto_block`,
`top`, `bottom`, `graveyard` (where a card looked at in a library goes), `auto_pay`, `pay_pool`, `tap_mana`, `undo_mana`, `full_control` (toggles whether the seat is asked at every step; the prompt is asked again), `set_stop` (labelled `Stop at <step>: on` or `off`; toggles a stop at that step and the prompt is asked again), `other`.

Priority stops: with an empty stack a seat is only asked in its own main phases, in declare blockers when it is in the
combat, and in other seats' end steps; every other step passes for it. A stop the person set (`set_stop`, one of Beginning, Main 1, Attackers, Blockers, Combat Damage, Main 2, End Step) asks the seat at every step of that kind, even with nothing to play and while `pass_turn` is in force. While anything is on the stack every seat with
priority is asked, its first option being `pass` labelled `Resolve`, so each player can read the spell and respond.
A player about to lose to an empty library is a stop too: in the upkeep of a player whose library is empty, every seat
that can play something is asked, even while `pass_turn` is in force, with the title `<name>'s library is empty: they
lose when they draw` (or `Your library is empty: you lose when you draw`). It is the last moment to answer before that
draw, for Elixir of Immortality or Laboratory Maniac.

`table` carries the public table-wide states: `monarch_seat` and `initiative_seat` are null when nobody holds them,
and `day_time` is `"day"`, `"night"` or null. Each player also reports the `dungeon` they are exploring and its current
`dungeon_room`, both null outside a dungeon, and `dungeon_rooms`, the dungeon's whole map (empty outside one): each room
`{ name, text, next }`, the entrance first, `next` naming the rooms it leads to (empty for the last room). The map and
the room are public: every seat sees each player's. `goaded` marks a creature goaded by an opponent, `ring_bearer` marks
the Ring-bearer, and `ring_level` is how many times the Ring has tempted that player (0 when it has not). `summoning_sick`
is public: true for a creature on the battlefield its controller has not controlled continuously since their most recent
turn began and that lacks haste, false in every other zone and for every non-creature. `attached_to` is the id of the
permanent an Aura, Equipment or Fortification is attached to; `null` when it is attached to nothing or to a player, and
for every card off the battlefield. The table draws such a card tucked under that permanent. `commander` is true for a
player's commander, wherever it is. The command zone also holds the companion, emblems, The Ring and Forge's own effect
cards (such as "Commander Effect", or a spell's lasting effect on a creature), so the table finds the commander by this
flag, never by its zone.
Prompt `kind` values: `priority`, `target`, `mode`, `choose_card`, `choose_player`, `mulligan`, `play_or_draw`,
`attackers`, `blockers`, `confirm`, `pay_mana`, `arrange`, `room`, `other`.

Bot plays for me (`autopilot`): at a table where every other seat is a bot (the solo playtest), a priority prompt on the seat's own turn
ends with one more option, `Let the bot play this turn`. Choosing it hands the seat to Forge's own AI, which makes every
decision (plays, attackers, blockers, discards) until the turn that is the seat's again begins; then the person is
asked as before. The choice is journaled like any other, and the AI's decisions replay from the same seed and board, so a
restart resumes in the same place. Tables with another person never offer it. A decision the AI cannot make for the
seat is still asked of the person.

Venturing on (`room`): `Venture into <dungeon>: choose the next room`, one option of kind `room` per room the current
one leads to, labelled with the room's name as `dungeon_rooms` gives it. Which dungeon to enter is a `choose_card`
prompt whose options name the dungeons.

Arranging cards in a library (`arrange`): a scry or surveil first asks `Scry 3: choose the cards for the bottom` (or
`… for the graveyard`). Every card looked at is an option, top card first: `bottom` or `graveyard` (`Put on the bottom:
<name>`) while it stays on top, `top` (`Keep on top: <name>`) once sent away, so each answer moves one card and the
prompt is asked again. The first option, `confirm` (`Done: 2 on top, 1 to the bottom`), ends it. Then, when two or more
cards stay on top, and whenever cards are put on a library in an order of the person's choosing, `arrange` prompts
offer every card left, one pick each: `Choose the card for the top of the library`, then `Choose the next card from the
top` (or the same from the bottom). The table draws all of it as one spread and sends these answers in turn.

Paying mana: each mana cost a person pays opens a `pay_mana` prompt, asked again until the cost is paid. Its first option
is `auto_pay` (Forge's auto-payer pays the rest) whenever the rest can be paid that way. Then come `pay_pool` for each
floating colour that fits the cost, `tap_mana` for each mana ability of a permanent the seat controls that can pay part
of it (`card_id` is that permanent), and `decline`, which cancels the spell or ability and refunds what was paid.
`auto_pay` carries in `uses` the sources the auto-payer would tap, from a dry run of the same payer. Once a step of
this payment is made, the last option is `undo_mana` (`Undo Forest`; `card_id` is the source, or `null` for floating
mana spent): it takes that step back. The mana spent goes back to the pool, and a mana ability that can be reversed
(a plain tap, not a sacrifice or one that set off a trigger) is reversed, untapping its source; mana from one that
cannot stays floating. The cost is owed again as before the step, and each further `undo_mana` takes the step before.

Forge's AI never decides for a person's seat; it plays only the bots. Every choice of a person's play is a prompt:
spell and ability targets, the new targets of a copy (first whether to change any, then one target per slot),
modes, X, optional costs (kicker and the like), the cards paid as a cost (sacrifice, discard,
tap, return, exile), the cards exiled for delve and the permanents tapped for convoke, improvise and waterbend,
searches and digs, "you may" confirmations, colours and numbers, ordering (two copies of one card are told apart
in the answers by their card id, as `Grizzly Bears #123`; a name only one candidate has stays bare), the London mulligan
tuck, damage assignment, and attackers (one creature per answer, then a defender when there is a choice) and blockers
(one creature per answer, then the attacker it blocks). Two or more identical creatures (same name, power and
toughness, token or not, no counters, nothing attached, face up) also get one `attack_pile` or `block_pile` option
(`Attack with 12 × Squirrel`): the defender or the attacker is asked as for one creature, then how many of the pile go
(an `other` prompt of counts, the last `All <n>`). The rest of the pile stays ready for another answer. `auto_block` is
the person asking Forge's blocking AI to declare their blocks: it replaces the blocks declared so far, and the person
may change them before `Done blocking`; when it finds no block worth making, the prompt title says so. A cost or choice with no real alternative (the card itself,
the only legal card, "all of them") is not asked. Splitting a prevention shield, choosing who helps pay an assist
cost and that helper's share, life bids, picking a rolled die to ignore or to exchange with a creature's power
or toughness, the dice a "you may reroll" effect rerolls (Monitor Monitor), which die a result-changing effect
raises or lowers and in which direction (Xenosquirrels, Night Shift of the Living Dead), and the sector a creature
joins or an effect names (space sculptor, Space Beleren) are prompts too. Still automatic for a person's seat: paying
the mana (the engine taps lands itself, including the helper's share of an assist cost), the order
costs are paid in, and which interchangeable floating mana is spent. No other
reachable decision is silent: the Unfinity effects that need sticker sheets, contraptions or attractions cannot be
reached at all, because the match spec carries no deck section for them, and neither can Planechase, because a match
starts only as constructed or Commander and Forge's planar roll does nothing outside a planar game. A card can be
named by searching the whole card database, not only the names the seat can see.
Because a prompt's `option` key is its kind, label and card, a match in progress from before these prompts existed
may fail to replay.

## Match history

A person's matches, from the seat they played, newest first. The list holds the newest 50. A match is recorded with its
seats when it starts, so matches played before that record existed are not listed. A match is shown only to the people
who sat in it.

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/matches` | — | `200 { matches: [MatchSummary] }`. |
| GET | `/api/matches/{matchId}` | — | `200 { match: MatchSummary, log: [LogLine] }`. The log is the one the caller's seat saw, oldest first. `404` when the caller did not sit in the match, `409` until the match is over. |
| GET | `/api/progress` | — | `200 Progress`: the caller's level, from every match they finished. |
| GET | `/api/matches/{matchId}/progress` | — | `200 { gained, leveled_up, progress: Progress }`: the experience the match gave the caller, whether it brought a new level, and where they stand now. `404` when the caller did not sit in the match, `409` until it is over (an engine error ends a match without experience). |
| GET | `/api/matches/{matchId}/export?format=txt` or `?format=json` | — | `200`, sent as an attachment. `txt` is plain text: the match and its seats, then one line per entry. `json` has the same body as the replay. `422` for any other format. Same access as the replay. |
| GET | `/api/matches/{matchId}/replay` | — | `200 { match: MatchSummary, share_token: string \| null }`: the match, and the token of its link while it is shared. Same access as the log. |
| GET | `/api/matches/{matchId}/replay/steps` | — | `202 { percent }` while Forge plays the match again, then `200 ReplaySteps` as the caller's seat saw it. Ask again about once a second. `422` when the saved choices no longer lead through the same game, `503` while too many replays wait. |
| POST | `/api/matches/{matchId}/share` | — | `200 { share_token }`. Any player of a finished match may share it. A match has one link, so sharing again answers the same token. |
| DELETE | `/api/matches/{matchId}/share` | — | `204`. The link stops working. Any player of the match may take it back. |
| GET | `/api/replays/{token}` | — | Public. `200 { match: { created_at, seats, winner_seat } }`. `404` once the link is taken back. |
| GET | `/api/replays/{token}/steps` | — | Public. As the player's steps, but with the spectator's view: no hand, no decklist and no hidden card. |

`ReplaySteps` is `{ nodes, steps, turns }`: every step of the match as a `MatchView` without `revision`, `frame`, `prompt`,
`waiting_seat` and `clock`, packed so that what does not change is written once. Each object and list is an entry of
`nodes`, and inside a node a child object or list is written as `[n]`, the node it stands for; children come before their
parents. `steps` holds the node of each step's view, oldest first. `resources/js/lib/boardReplay.ts` unpacks it.
`turns` is `[{ turn, chances }]`: as each turn reached its end step, every seat's chance to win in percent, by seat. It is
the bots' position model (`docs/BOTS.md`) reading only what the caller's seat could know, so another player's hand never
shows through it. A shared replay's `turns` is empty.

ManaForge Mobile answers the same history for the matches played on the phone. Those have no link to share, so their
`/replay` carries no `share_token`.

`MatchSummary`: `match_id`, `table_code`, `created_at`, `status` (`running`, `waiting`, `finished` or `error`), `your_seat`,
`result` (`won`, `lost`, `draw`, `in_progress` or `stopped`), and `seats: [{ seat, name, human }]`.

`Progress`: `scope`, `level`, `xp`, `xp_in_level`, `xp_for_next` (the size of a level, 500), and `won`, `lost`, `drawn`:
all finished matches, without the limit of the list. A finished match gives each person 120 for a win, 70 for a draw and
50 for a defeat, a concession included; it is stored with the match when it ends, so a level never falls. `scope` is
`account` on the server. ManaForge Mobile answers `device` for the matches played on the phone, which count apart: they
are not added to the account.

`LogLine`: `type`, `text`, `card_id` and `count`, as the view's log. Public information only.

## Health

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/health` | `200 { status: "ok", engine: "loading" \| "ready", catalog_printings: number, forge_revision: "1e586452" }` |

## Mobile app

What ManaForge Mobile reads to stay current. Both are public: a phone asks whether or not its player is signed in.

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/mobile/manifest` | `200 { app: { version_code, version_name, apk_url, sha256, min_version_code, notes }, catalog: { printings, latest_id } }`. `404` while no app release is published. |
| GET | `/api/mobile/apk` | `200`: the newest app's APK, when the server carries it; `302` to the one on the release page otherwise. `404` while no app release is published. |
| GET | `/api/mobile/catalog?after=<id>&limit=<n>` | `200 { cards: CatalogCard[], next_after: number \| null, latest_id }`: the printings with an id above `after`, oldest first. `limit` defaults to 1000 and is capped at 2000. `next_after` is the id to ask after for the next page, `null` once the page is empty. |
| GET | `/api/mobile/aliases` | `200 { aliases: [{ alias, name, scryfall_id }] }`: every name a printing carries instead of the card's own, the card's name and that printing's id (`null` until the server's next daily read). |
| GET | `/api/mobile/translations?lang=pt&after=<name>&limit=<n>` | `200 { cards: [{ name, printed_name, type_line, oracle_text }], next_after, version }`: the cards printed in the language, by English name in lower case. `version` changes when the server reads the language again, and the phone then copies it anew. |
| GET | `/api/mobile/translated-printings?lang=pt&after=<id>&limit=<n>` | `200 { printings: [{ id, scryfall_id, translated_id }], next_after, version }`: the catalog printings that exist in the language and the id of that image, by catalog id. |

`app` describes the newest release of the mobile repository (`MANAFORGE_MOBILE_LATEST_RELEASE_URL`, GitHub's latest-release
API for `Bruno-BRG/mtg-mobile` by default), read again at most every ten minutes. A release counts once it carries an
`.apk` and a `manifest.json` asset: `{ version_code, version_name, sha256, min_version_code }`, the SHA-256 being the
APK's. `apk_url` is the APK's download address on the release, and `notes` is the release text. The server can also carry
an app itself, in `MANAFORGE_MOBILE_BUNDLED_DIR` (`mobile-release/` in this repository): `manaforge.apk`, `manifest.json`
and `notes.md`. It is offered, with `apk_url` `/api/mobile/apk`, unless the release page has a higher `version_code`. The phone offers the
update when `version_code` is above its own, checks the downloaded file against `sha256` before handing it to the system
installer, and treats a version below `min_version_code` as too old to play online.

`CatalogCard` is a printing as the phone stores it: `{ id, scryfall_id, name, mana_cost, cmc, type_line, oracle_text,
flavor_text, colors, color_identity, power, toughness, loyalty, rarity, set_code, set_name, collector_number, artist,
keywords }`, with no image addresses: the phone downloads images from Scryfall by id. Printings are only ever added, and
their ids never change, so a phone keeps the last id it read and asks for what came after it. The catalog also holds
script-only cards Forge has a script for but Scryfall has no printing of (Arena's "A-" cards, for one): their
`scryfall_id` is a name-made UUID v3 instead of a Scryfall UUID v4 they have no image for, so the phone skips them when
counting or downloading images.
