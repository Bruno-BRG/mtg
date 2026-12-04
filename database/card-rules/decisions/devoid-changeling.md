# Decision memo: devoid and changeling (w15)

Scope: read-only investigation of `src/game/mod.rs` and `src/game/cards/mod.rs`.
Counts are first-failing-shape printings from `database/card-rules/engine-gaps.csv`
("Devoid" 125, "Changeling" 55; agrees with `engine-primitives.md` #15). The
`storage/app/database.sqlite` catalog is not present in this repo, so no
independent oracle-text count was possible; true totals are likely higher since
cards failing on an earlier shape are counted elsewhere.

## Devoid — "This card has no color" (CR 105.2)

Engine today: colors are never stored on permanents. They are derived on demand
from the printed mana cost: `SourceInfo::from_definition` builds `color_mask`
from `cost.color_mask()` (`src/game/mod.rs` ~1631); "nonblack creature" checks
`cost.black == 0` (~3947, ~4074); the multicolored trigger uses
`distinct_colors() >= 2` (~5924). Protection reads that mask via
`protects_from_color_mask`. There is no color override and no color-changing
effect anywhere, so a devoid card with colored pips (e.g. Bearer of Silence,
{1}{B}) is wrongly treated as black: wrongly blocked by protection from black,
wrongly excluded from NonblackCreature, wrongly firing MulticoloredSpellCast.

Correct implementation: a static color override consulted at exactly those
read sites. Devoid is layer-independent (a devoid card is colorless, always),
so no continuous-effect machinery is needed.

Smallest honest implementation: add `devoid: bool` (or an explicit color mask)
to the relevant `CardDefinition` variants and force mask 0 / black-count 0 in
`from_definition` plus the three legality sites above. This is EXACT, not an
approximation: devoid has no edge cases beyond "colorless for all purposes",
which the override gives.

Recommendation: IMPLEMENT NOW. Small, exact, self-contained; unblocks 125
printings. No documented limit needed.

## Changeling — "This card is every creature type" (CR 702.73a)

Engine today: creature subtypes do not exist. `Kind::Creature` is only
`{ power, toughness }`; `TargetKind`, `Filter`, `DigFilter`, `LibraryFilter`
match by card kind (is-a-creature), never by subtype. No lord, tribal payoff,
"type matters" count, or subtype-targeted removal can be expressed, and none
is stubbed.

Correct implementation: a subtype set on every creature definition (plus the
tribal card type), subtype-aware filters/targets, "number of creature types
among..." counting, and changeling as match-all. That is the whole creature-
subtype primitive; changeling is one flag on top of it.

Smallest honest implementation: there is none without the subtype system.
A bare `changeling: bool` with nothing reading subtypes changes zero behavior
(vacuous, not an implementation). Treating changeling cards as having no
subtype is an APPROXIMATION and wrong in the common case ("target Sliver",
lords, "choose a creature type" effects would all miss).

What would break / be needed: new field on creature definitions and every
token/grant path; subtype vocabulary (enum or closed string set); plumbing
through Filter/TargetKind matching and counting; tribal type support. Large
surface, touches every tribal card, not just the 55 changeling printings.

Recommendation: DEFER until the engine models creature subtypes. Then
changeling is a one-flag match-all on top and is exact. Affects 55 printings
(first-failing-shape; tribal-adjacent shapes raise the real stake).
