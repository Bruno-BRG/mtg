# Card rules coverage

`coverage.csv` inventories the local catalog by printing ID (34,070 rows, 33,965 distinct names at snapshot time). Batches follow local card-ID order with 100 cards per batch: each of 10 parallel agents takes a slice of 10 consecutive cards (batch N, slice k = rows (N-1)*100 + (k-1)*10 + 1 to +10). Earlier notes below that mention "batch 1" with 20 cards predate this change; the same first 20 cards are now the first two slices of batch 1. `pending` does not imply unsupported: it means no complete verification is recorded.

Use `audited` after reading Oracle text and documenting the required mechanics; use `verified` only after the matching rules are implemented and automated behavior tests cover all the card's abilities, choices and relevant edge cases. Printings may share the same implementation and tests only after their rules and faces are confirmed equivalent. A batch is complete only if all its rows are verified. Never count an audit, partial parser match or generated description as implementation.

## First audit wave

Twenty DeepSeek Flash workers reviewed batches 1–20 (400 rows). No implementation or verification was done by the audit. Coverage: 400 audited, 33,670 pending audit, zero verified; no batch is complete.

The first batch alone needs shared primitives for colored and restricted mana, cost modifiers, attachments, continuous effects, zone changes and triggered abilities. For example, The Great Henge needs three separate tests: generic cost reduction from current power, its combined mana/life activation, and its nontoken-creature trigger. Both human and bot actions should use the same resolver rather than separate approximations.

## Implementation and independent verification

For each batch, implement the rules and add behavioral tests first. Use `implemented` only when all abilities on that card are present and the implementation tests pass. A separate reviewer then reruns the tests and checks both human and bot behavior, card faces, costs, choices, timing, and relevant edge cases before promoting a row to `verified`. Leave partial cards at `audited` and record their missing behavior explicitly.

Run `node database/card-rules/check-coverage.mjs` for overall totals. Pass the batch number (for example, `node database/card-rules/check-coverage.mjs 1`) for the batch gate: it exits nonzero until every listed printing in the batch is verified. The gate validates the ledger, not the game implementation; it does not replace independent review or the behavior tests.

### Batch 1: The Great Henge

Partial tabletop implementation: generic cost reduction from printed creature power plus counters, tap for two green mana and two life, and the nontoken entry effect on cast, manual sandbox moves, and tutor-to-battlefield. The six tests in `resources/js/lib/mtgRules.henge.test.mjs` and the TypeScript check passed independently.

Keep the row at `audited`: bot behavior, stack and priority, multiple Henges, token-copy identity, continuous power modifiers, and other battlefield entry paths are not covered. The tests cover rules helpers, not full in-match resolution.

### Batch 1: Parallel modules and fixed mana

The ten implementation lanes added rule modules and targeted tests under `resources/js/lib/cardRules/`. The table now calls the fixed-mana resolver for the covered sources, and bots use it to determine available mana. Bot tests confirm that Sol Ring's unused mana remains available in the same phase and empties on phase change, and that summoning-sick Llanowar Elves cannot contribute mana. The bots still pay costs by total mana rather than color, and the other nine modules are not wired into both seats. Do not promote the batch on module-level results.

### Batch 1: Colored payment

Bot casts now use the shared colored mana cost parser and spending rules. Source selection chooses no more than one output per activation, leaves impossible casts unchanged, and stores unused mana by color until the phase ends. Human card inspection now offers legal mana choices for Arcane Signet, Fellwar Stone and Birds of Paradise. This does not certify an entire card: priority, broader mana abilities and effects, and end-to-end parity remain open.

### Batch 1: Filtered mana (Gruul Signet, Talisman of Impulse)

Bots now pay through `mana-activation.ts`: Gruul Signet spends generic mana from the pool before producing {R}{G} (colorless first, so it never funds itself), and Talisman of Impulse's colored ability deals 1 damage to the bot, which refuses it if that would leave it below 2 life. Four new bot tests in `botEngine.mana.test.mjs` cover Talisman payment and damage, the low-life refusal, Signet fuel order with leftover floating mana, and the no-self-fund case. The human card inspector offers the legal activations in rules mode (Signet's cost, Talisman's colorless and red/green choices with the damage noted) and applies the effects atomically.

Neither card is promoted: the human inspector path is typechecked and linted but has not been exercised in a browser match, bots only use these cards if they are on their battlefield (no bot deck contains them), and priority, cost modifiers and restricted mana are still absent. Both stay `audited`.

### Batches 10–11: ledger verification

All twenty slice notes were checked against the ledger before marking: every one of the 200 rows has its `scryfall_id` present in its own slice note, and no expected row is missing. The only extra ids found are prose cross-references inside other cards' sections (Armadillo Cloak in batch 10 slice 6; Ashiok, Sculptor of Fears in batch 11 slice 5), not misattributed audit rows. Both batches were marked `audited`; the `coverage.csv` totals after that check were 1,100 audited, 32,970 pending, 0 implemented, 0 verified.

### First implemented card: Hill Giant Herdgorger

Row 903 (`b69315cc-c230-4704-9d66-411f624f3e49`) moved to `implemented` after the Rust engine was taught the card as data in `src/game/cards/library.rs` and the test `an_audited_card_plays_through_the_engine_from_the_library` (in `tests/game_core.rs`) built a game from that Scryfall id with `Game::from_library`, paid `{4}{G}{G}` from six green mana, resolved the creature, and confirmed the ETB life gain (20 → 23) happens only after both players pass priority again. The row stays short of `verified`: independent review of human/bot parity and the wider game loop is still pending. The ledger after this promotion was 1,099 audited, 1 implemented, 32,970 pending, 0 verified.
