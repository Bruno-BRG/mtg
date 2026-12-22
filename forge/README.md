# Forge (vendored)

A trimmed copy of [Forge](https://github.com/Card-Forge/forge), the Magic: The Gathering rules engine, used by ManaForge as its only rules engine.

| | |
| --- | --- |
| Upstream | https://github.com/Card-Forge/forge |
| Pinned commit | `1e5864529ef3025f75979b49cd7f04449c575bca` |
| Licence | GPL-3.0 (`LICENSE`, unchanged) |
| Maven coordinates | Unchanged. Parent `forge:forge:2.0.17-SNAPSHOT`; modules `forge:forge-core`, `forge:forge-game`, `forge:forge-ai`, `forge:forge-gui`, all `2.0.17-SNAPSHOT`. |

Only tracked files from the pinned commit were copied (`git archive`). The Java sources and module POMs of the four modules match upstream file for file, except for the changes listed below. It was re-vendored from `b1eebd8c` to `1e586452` on 2026-12-18 with the same trim and the same ManaForge patches reapplied.

## Changes from upstream

- **Parent POM** (`pom.xml`): modules reduced to the four above. The `ios` profile is removed because it references `forge-gui-ios`, which is not vendored. The `flatten` execution moves from `deploy` to `process-resources`, so `install` writes resolved versions (`2.0.17-SNAPSHOT`) into `~/.m2` instead of the `${revision}` placeholder, which consumers cannot resolve.
- **Resources** (`forge-gui/res`): trimmed as described below.
- `checkstyle.xml` is kept because the parent POM's checkstyle execution reads it.
- **Fixed-work AI** (`forge-core` `AITimeoutTracker`, `forge-ai` `FlatMonteCarloPicker` and `StormSolver`): a switch, `AITimeoutTracker.setFixedWork(true)`, that stops every AI decision from reading the clock. AI deadlines never pass, the memory checks of the searches are skipped, and the Flat Monte Carlo budgets are counted in rollouts (15 ms of the profile's budget buys one rollout) instead of measured in time. Upstream, a slower or busier machine searches less and can choose differently; ManaForge replays matches from the human choices alone, so the bot must choose the same way every time. The engine switches it on at startup. Off, the code behaves as upstream.
- **Backstop and loop fix** (`forge-core` `AITimeoutTracker`, `forge-ai` `EffectAi` and `AiController`, `forge-game` `AbilityFactory`): in fixed-work mode, an AI decision that runs longer than 30 seconds is stopped. A daemon thread interrupts the deciding thread, and the next `AITimeoutTracker.check()` throws `AITimeoutTracker.Aborted`. That is an `Error`, so AI code does not catch it, and `AbilityFactory` lets it through. The host ends the match, because a cut decision does not replay. A loop that never calls `check()` ignores the interrupt; the backstop reports its stack once, but cannot end it. `EffectAi.cantRegenerateCheckStack` used a `while` loop whose `continue` skipped the advance, so a game could spin forever; it is now a `for` loop. In fixed-work mode the AI also evaluates spell candidates on the calling thread instead of starting a thread per decision. Off, the code behaves as upstream.
- **Ordered attack and block choices** (`forge-ai` `AiAttackController`, `PossibleBlocks`; added at `1e586452`): in fixed-work mode, `declareAttackers` runs its forced-attacker checks one after another on the calling thread instead of in a thread pool, so the attackers are added in the same order every run, and `choosePreferredDefenderPlayer` keeps its threat scores in the opponents' order, so each random draw goes to the same opponent. `PossibleBlocks` keeps each candidate block in the order its blockers were declared. Off, the code behaves as upstream.
- **Rollout score hook** (`forge-ai` `FlatMonteCarloPicker.PositionValue`, `Config.positionValue`, `AiController.setFlatMonteCarloPositionValue`): lets a host score the position at the end of a search rollout in place of `GameStateEvaluator` and the strategic terms. The terms for held-up mana, crack-back risk and card selection still apply on top. ManaForge sets its learned model here for the hard and expert bots (see `docs/BOTS.md`). Unset, the code behaves as upstream.
- **Rollout lookahead share** (`forge-ai` `AiController.setFlatMonteCarloLookahead`): lets a host set, per player, how much of the opponent's next turn counts in search rollouts (`Config.opponentLookaheadPercent`). ManaForge sets 50 for the hard and expert bots (see `docs/BOTS.md`). Unset (null), the profile's value applies, as upstream.
- **Payment restore** (`forge-game` `ManaCostBeingPaid.restore`): puts a cost being paid back to an earlier copy of itself, made with the copy constructor. ManaForge uses it to undo one step of a person's mana payment (a land tapped, floating mana spent) before the cost is fully paid. Nothing upstream calls it.
- **Print sheets on demand** (`forge-core` `PrintSheet`, `BoosterGenerator`, `StaticData.ensureEditionLoaded`): a print sheet is made when a booster first asks for it, instead of every sheet of every edition at the first booster. With lazy card loading (the phone), the upstream way read the whole card database, one card at a time, before the first pack opened. A booster slot that searches the database by set first reads that set's cards, which lazy loading leaves out until something names them. The sheets hold the same cards as upstream.
- **Kitesail Freebooter** (`forge-gui/res/cardsfolder/k/kitesail_freebooter.txt`): its exile choice has `Mandatory$ True`. Upstream leaves it optional, so a person may reveal the hand and exile nothing; the card's rules make the exile mandatory when a noncreature, nonland card is in that hand.

## Removed, and why

Modules not vendored: `forge-gui-desktop`, `forge-gui-android`, `forge-gui-ios`, `forge-gui-mobile`, `forge-gui-mobile-dev`, `forge-installer`, `forge-launcher`, `forge-lda`, `adventure-editor`. They are UI shells, installers and editors. `forge-launcher` is a new upstream module (installer/launcher); the engine host loads none of them.

`forge-gui/src` now contains upstream's `forge.update` (`IncrementalUpdater`) and `forge.download.Launcher` classes. They are kept because `forge-gui/src` is vendored whole, but nothing in ManaForge loads them.

Upstream files not vendored: `docs/`, `.github/`, `.mvn/` (points at upstream's local settings), the upstream `README.md`, `CONTRIBUTING.md`, `AppIcon.png`, `forge-gui/tools/` (scripts for card data, scrapers and translations; nothing reads them at build or run time) and `forge-gui/release-files/` (upstream release notes). `forge-gui/res/blockdata/printtags.txt` is generated upstream by `forge-gui/tools/printtags.py`. Regenerate it from the pinned commit if it has to change.

Resource folders removed from `forge-gui/res`: `adventure`, `conquest`, `quest`, `rogue`, `puzzle`, `tutorial`, `draft`, `sealed`, `cube`, `deckgendecks`, `geneticaidecks`, `skins`, `fonts`, `music`, `sound`, `effects`, and `howto.txt`. None of them is read by `FModel.initialize`, the AI, or the engine. A headless init with three card lookups loads without a missing-resource error.

Trimmed inside kept folders:

- `languages/`: only `en-US.properties`, the English bundle that `Localizer` requires. The other locales and the `cardnames-*.txt` translation files are removed.
- `lists/`: only the files that `FModel`, `forge-ai` and `CommanderBracketCalculator` read. Achievement, net-deck, image-list, skin, font and quest lists are removed.

## Kept in `forge-gui/res`

`cardsfolder` (all 34,485 entries), `editions`, `blockdata`, `formats`, `tokenscripts`, `defaults`, `ai`, `setlookup`, `licenses` (third-party notices for the bundled tinylog, XStream and XPP3 libraries, which must travel with any redistribution), and the engine and bracket lists in `lists/`.

Size of `forge-gui/res`: 315.4 MB in 56,612 files before the trim; 32.9 MB in 37,503 files after.

## Build

From the repository root:

```
mvn -B -ntp -f forge/pom.xml -DskipTests install
```

Maven 3.8.1 or newer and JDK 17 or newer. The modules compile at release 17.

## Assets directory

`ForgeConstants` appends `res/` to the assets directory, so a headless host must return the `forge-gui` directory (with a trailing separator), not `forge-gui/res`.

## Smoke test

Headless bootstrap: `GuiBase` set to a stub `IGuiBase`, then `FModel.initialize` with `UI_LANGUAGE=en-US`, `LOAD_CARD_SCRIPTS_LAZILY=false` and `DECKGEN_CARDBASED=false`. The lookups `Lightning Bolt` (SLZ 63), `Rest in Peace` (MAR 6) and `Grizzly Bears` (SLZ 77) resolve. The harness is not part of this tree.
