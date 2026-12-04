# Engine primitives: tracking list

The gap shapes the parser cannot express are in `engine-gaps.csv` (generated). This file tracks
the engine primitives behind them, with status. Update it when a primitive lands.

| # | Primitive | Status | Unlocks (open printings, approx.) | Notes |
| --- | --- | --- | --- | --- |
| 1 | Instant-speed casting of instants and sorceries | **OPEN, critical** | Every counterspell and instant trick; the four counterspells stay dropped | `legal_actions` only offers hand spells in the active player's main phase with an empty stack (`src/game/mod.rs`, near the sorcery-speed block around line 3561). Flash applies only to permanents. `CardDefinition::Spell` has no instant/sorcery flag, so the engine cannot tell them apart. Fix: add the kind to spell definitions (`#[serde(default)]`), then offer instants whenever their controller has priority. |
| 2 | Modal "Choose one" with multi-effect modes | Done (`898b484`) | 313 gap shape; parser emits 2 so far | Modes are `Vec<Vec<SpellEffect>>`; one shared target per mode. Most modes still use effects the parser does not match (fight, explore, manifest, and others). |
| 3 | Can't block / can't be blocked | Done (`181effd`) | About 100 | `Keyword::CantBlock` and `CantBeBlocked` map to existing combat bits. |
| 4 | Prowess | Done (`181effd`) | 74 | Noncreature-cast trigger plus self-pump, expressed with existing primitives. |
| 5 | "Enters with N +1/+1 counters" | Done (`181effd`) | Part of 76 | `Ability::EntersWithCounters`. |
| 6 | Enters with N -1/-1 counters; -1/-1 counter kind | In progress | Part of 76 | Worker branch `worktree-agent-a690d4f12f34f079a`; not merged. |
| 7 | "This spell can't be countered" | In progress | 79 | Worker branch `worktree-agent-a690d4f12f34f079a`; not merged. Depends on 1 to be castable in play. |
| 8 | Dynamic power/toughness (`*` cards) | Open | 256 | Needs an amount-based characteristic on creatures. |
| 9 | Devoid | Open, decision | 125 | Colorless flag. The engine does not track colors on permanents, so this needs a rules decision. |
| 10 | Changeling | Open, decision | 55 | Needs creature subtypes, which the engine does not model. |
| 11 | Convoke | Open | 83 | Creatures as an alternative payment source in cost planning. |
| 12 | "Look at the top N cards" | Open | 71 | `Effect::Dig` exists; the parser needs the variants and the filter forms. |
| 13 | Counterspell harness | Blocked by 1 | 4 | `tests/cards_library.rs` is correct; the engine cannot cast a counter in response. |

Priority order for the next engine work: 1, then 6 and 7 once 1 lands, then 8.
