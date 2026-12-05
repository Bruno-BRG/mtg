# Bots

A bot seat is Forge's own AI. The host chooses one of four levels for each bot seat in the table's ready room. This page says how each level plays, how strong it is, how it stays replayable, and how its learned model is trained.

## Levels

| Level | How it plays |
| --- | --- |
| Easy | Forge's AI, but each time it is about to cast a spell or activate an ability, it lets the chance go by 30% of the time, as a new player does. It always plays its land. |
| Medium | Forge's AI as it is. Every bot played like this before levels existed. |
| Hard | Thinks ahead. Before a main phase play or an attack, it plays the candidates out on copies of the game, then scores each end position with the learned model (below). |
| Expert | As Hard, with Forge's largest search: more candidates, more playouts per candidate, and a wider set of plays to compare. |

`BotSettings` in the engine maps a level to these switches. A bot seat with no level (a match journaled before levels existed) plays as Medium.

Measured strength: see [Strength](#strength).

## Replays

ManaForge rebuilds a match from its journal by playing the same seed and the same human choices again (see `docs/FORGE-JAVA-MIGRATION.md`). So a bot must choose the same way every time:

- **Fixed work.** Upstream Forge gives its search a time budget, so a busy server searches less and can choose differently. The engine turns on Forge's fixed-work mode at startup (a documented patch, see `forge/README.md`): every budget is counted in playouts, and no AI decision reads the clock.
- **Slips.** The Easy bot draws its slips from the match's random stream, so a replay makes the same slips.
- **Backstop.** No bot decision may run longer than 30 seconds. A decision that runs longer is stopped, and the match fails with an error instead of going on with a partial choice. The longest decision in one run of 332 self-play games took about 21 seconds, so 30 seconds leaves little room. A loop that never checks for the stop cannot be ended from Java; the engine reports where it is stuck instead. That is why the engine fixes known loops (see `forge/README.md`).
- **Match budget.** One step of a match may hold the engine for 2 minutes at most, and a whole match for 10 minutes. A step runs from the start of the match, or from a human's answer, to the next wait for a human. Time spent waiting for a human does not count. Each bot decision checks the budget first. When the budget is spent, the bot stops its match, and the match fails with an error. Other matches keep running. The budget is wall-clock time, so a replay on a slower machine can reach it where the live game did not. A loop that makes no bot decision does not check the budget.
- **Tests.** `JournalRecoveryTest` replays an Easy and an Expert match from the journal and checks that the rebuilt view is the same.

## The learned position model

Forge's search plays each candidate to the second main phase and then scores the position. Upstream scores it with `GameStateEvaluator`, a hand-written sum. It counts one point of life as about 2 points and a small creature as 150 or more, so it barely sees how close a player is to dying. The Hard and Expert bots score the position with a model that learned what wins games.

- **What it sees** (`PositionFeatures`): 73 numbers that mean the same in every deck. For each side: life, poison, hand and library sizes, lands, creatures, power and toughness, untapped creatures, evasion and other keywords, and other permanents. Its own hand and the make-up of its own library (it built the deck). Forge's board score, the turn, and how many attacks each side needs to win.
- **What it does not see:** card names, or anything a player at the table could not know. The opponent's hand and library count only by size. `LearnedPositionValueTest` checks that changing the opponent's hidden cards leaves the features unchanged.
- **What it outputs:** the log-odds that the seat wins. `LearnedPositionValue` multiplies it by a scale that puts it on the board score's scale, so the search's other terms (held-up mana, crack-back risk, the bonus for the heuristic's own choice) keep their weight.
- **Safety:** the model is monotonic in life, power, creature value, lands and the board score. More of your own never looks worse, and more of the opponent's never looks better. The search plays against the model, so a wiggle learned from noise would be found and used. `LearnedPositionValueTest` checks life from 1 to 30 for both sides.
- **Two players only.** In a game with three or four seats, the search keeps Forge's board score.

### Training data

`PositionRecorder` (engine tests) plays Medium against Medium. In each game both players get a new random deck of one to three colours from the Modern card pool (Forge's `DeckgenUtil`), so the model meets thousands of decks and learns the game, not a deck. At the start of each end step it writes one row per seat: the features, and whether that seat went on to win. Games without a winner (a draw, the 40-turn cap, or a Forge error) write nothing.

The held-out set comes from the ten hand-built decks of `BotArena`, which training never uses.

### Retraining

From `engine/`, after `mvn -B -ntp -pl engine -am test-compile` (the classpath is the engine's test classpath):

    java -cp target/test-classes:target/classes:<test classpath> com.manaforge.engine.internal.PositionRecorder \
        games=1000 firstSeed=1 decks=random pool=Modern out=train-0.csv
    java -cp ... com.manaforge.engine.internal.PositionRecorder games=400 firstSeed=100001 decks=arena out=heldout.csv
    python tools/train_position_model.py --train 'train-*.csv' --heldout heldout.csv \
        --out src/main/resources/bot/position-model.txt

The script needs numpy, xgboost and scikit-learn. It prints the model's scores against two baselines on games it never saw, and it checks that the exported file gives the same numbers as XGBoost. A new model changes how Hard and Expert bots play, so a match journaled with the old model may no longer replay. Replace the model only together with a release that may end such matches.

## Strength

`BotArena` (engine tests) plays bot against bot on the ten hand-built decks. Each deal is played twice, with the seats swapped, so the luck of the draw and of the decks cancels out. With 120 games, a 95% confidence interval is about ±9 points around a 50% rate.

Bigger search budgets alone, with Forge's board score (120 games each):

| Matchup | Win rate of the first |
| --- | --- |
| Search (Forge defaults) against no search | 51.7% |
| Largest search against default search | 49.2% |
| Largest search (Hardest profile) against no search | 53.3% |

None of these differences is significant. In a typical game the search keeps the heuristic's first choice in most decisions, so a bigger budget changes few plays.
