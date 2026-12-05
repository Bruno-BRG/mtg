"""Trains the learned position model for the bot's search and writes it for LearnedPositionValue.

Input: CSV files from PositionRecorder (engine/src/test/java/.../PositionRecorder.java). Training files come from
games between random decks (decks=random); the held-out file comes from the hand-built arena decks (decks=arena),
which training never sees. Each row is one seat's view of the position at the start of an end step, labelled with
whether that seat won the game.

    python train_position_model.py --train 'data/train-*.csv' --heldout data/heldout.csv \
        --out ../src/main/resources/bot/position-model.txt

Needs numpy, xgboost and scikit-learn. Prints the scores of the model and of two baselines (Forge's board score
alone, the life difference alone) on games the model never saw, and the features the model uses most.
"""

import argparse
import glob
import json

import numpy as np
import xgboost as xgb
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import log_loss, roc_auc_score

ID_COLUMNS = ["game", "turn", "seat", "deck", "opp_deck"]
LABEL = "won"

# More of these never hurts the seat (+1) or never helps it (-1). The search plays against this model, so a
# non-monotonic wiggle learned from noise (say, lower life looking better somewhere) would be found and used.
MONOTONE = {
    "my_life": 1, "opp_life": -1, "life_diff": 1,
    "my_poison": -1, "opp_poison": 1,
    "my_power": 1, "opp_power": -1, "power_diff": 1,
    "my_creature_value": 1, "opp_creature_value": -1, "creature_value_diff": 1,
    "my_lands": 1, "opp_lands": -1, "lands_diff": 1,
    "turns_to_kill": -1, "turns_to_die": 1,
    "board_score": 1,
}


def load(pattern):
    files = sorted(glob.glob(pattern))
    if not files:
        raise SystemExit(f"No files match {pattern}")
    header = None
    rows = []
    for name in files:
        with open(name, encoding="utf-8") as f:
            file_header = f.readline().strip().split(",")
            if header is None:
                header = file_header
            elif file_header != header:
                raise SystemExit(f"{name} has other columns than {files[0]}")
            for line in f:
                rows.append(line.rstrip("\n").split(","))
    # The identity columns come first and the label last; a feature may share a name with an identity column (turn).
    if header[:len(ID_COLUMNS)] != ID_COLUMNS or header[-1] != LABEL:
        raise SystemExit(f"Unexpected columns in {files[0]}")
    features = header[len(ID_COLUMNS):-1]
    x = np.array([[float(v) for v in r[len(ID_COLUMNS):-1]] for r in rows], dtype=np.float32)
    y = np.array([int(r[-1]) for r in rows], dtype=np.int32)
    games = np.array([r[0] for r in rows])
    return features, x, y, games


def report(name, y, p):
    return f"{name:<28} AUC {roc_auc_score(y, p):.4f}   log loss {log_loss(y, p):.4f}"


def baseline(x_train, y_train, x_test, column):
    model = LogisticRegression()
    model.fit(x_train[:, [column]], y_train)
    return model.predict_proba(x_test[:, [column]])[:, 1]


def export(booster, features, base, scale, path):
    """Writes the trees in PositionModel's text format."""
    dumps = booster.get_dump(dump_format="json")
    lines = ["manaforge-position-model 1", f"features {len(features)}", *features,
             f"base {base!r}", f"scale {scale!r}", f"trees {len(dumps)}"]
    for dump in dumps:
        nodes = []

        def walk(node):
            if "leaf" in node:
                nodes.append(f"{node['nodeid']} leaf {node['leaf']!r}")
                return
            feature = features.index(node["split"])
            nodes.append(f"{node['nodeid']} split {feature} {float(np.float32(node['split_condition']))!r} "
                         f"{node['yes']} {node['no']}")
            for child in node["children"]:
                walk(child)

        walk(json.loads(dump))
        lines.append(f"tree {len(nodes)}")
        lines.extend(nodes)
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def margins_like_java(path, x):
    """Reads the exported file back and scores rows the way PositionModel.java does, to check the export."""
    with open(path, encoding="utf-8") as f:
        lines = [line.strip() for line in f]
    count = int(lines[1].split()[1])
    at = 2 + count
    base = float(lines[at].split()[1])
    trees = int(lines[at + 2].split()[1])
    at += 3
    parsed = []
    for _ in range(trees):
        n = int(lines[at].split()[1])
        nodes = {}
        for line in lines[at + 1:at + 1 + n]:
            part = line.split()
            if part[1] == "leaf":
                nodes[int(part[0])] = (None, float(part[2]))
            else:
                nodes[int(part[0])] = (int(part[2]), np.float32(part[3]), int(part[4]), int(part[5]))
        parsed.append(nodes)
        at += 1 + n
    out = np.full(len(x), base)
    for nodes in parsed:
        for row in range(len(x)):
            node = nodes[0]
            while node[0] is not None:
                node = nodes[node[2]] if np.float32(x[row, node[0]]) < node[1] else nodes[node[3]]
            out[row] += node[1]
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--train", required=True, help="glob of training CSV files (random decks)")
    parser.add_argument("--heldout", required=True, help="CSV file from the arena decks")
    parser.add_argument("--out", required=True, help="model file to write")
    parser.add_argument("--seed", type=int, default=7)
    args = parser.parse_args()

    features, x, y, games = load(args.train)
    held_features, x_held, y_held, _ = load(args.heldout)
    if held_features != features:
        raise SystemExit("The held-out file has other features than the training files")

    # Split by game, so no position of a validation game (or its decks) is seen in training.
    rng = np.random.default_rng(args.seed)
    unique = np.unique(games)
    validation_games = set(rng.choice(unique, size=len(unique) // 7, replace=False))
    is_val = np.array([g in validation_games for g in games])
    x_train, y_train, x_val, y_val = x[~is_val], y[~is_val], x[is_val], y[is_val]
    print(f"training rows {len(y_train)} ({len(unique) - len(validation_games)} games), validation rows "
          f"{len(y_val)} ({len(validation_games)} games), held-out rows {len(y_held)}")

    constraints = tuple(MONOTONE.get(f, 0) for f in features)
    params = {
        "objective": "binary:logistic",
        "eval_metric": "logloss",
        "max_depth": 5,
        "eta": 0.05,
        "subsample": 0.8,
        "colsample_bytree": 0.8,
        "min_child_weight": 20,
        "lambda": 5.0,
        "monotone_constraints": "(" + ",".join(str(c) for c in constraints) + ")",
        "seed": args.seed,
        "nthread": 2,
    }
    train = xgb.DMatrix(x_train, label=y_train, feature_names=features)
    val = xgb.DMatrix(x_val, label=y_val, feature_names=features)
    booster = xgb.train(params, train, num_boost_round=2000, evals=[(val, "validation")],
                        early_stopping_rounds=50, verbose_eval=False)
    booster = booster[: booster.best_iteration + 1]
    print(f"trees {booster.num_boosted_rounds()}")

    held = xgb.DMatrix(x_held, feature_names=features)
    board = features.index("board_score")
    life = features.index("life_diff")
    for name, xs, ys, matrix in (("validation (unseen random decks)", x_val, y_val, val),
                                 ("held-out (arena decks)", x_held, y_held, held)):
        print(name)
        print("  " + report("learned model", ys, booster.predict(matrix)))
        print("  " + report("Forge board score alone", ys, baseline(x_train, y_train, xs, board)))
        print("  " + report("life difference alone", ys, baseline(x_train, y_train, xs, life)))

    # Board score points per unit of margin: the spread of Forge's board score over the spread of the margin, so the
    # search's other terms (held-up mana, risk, the heuristic's bonus) keep the weight they had against the board score.
    margin_train = booster.predict(train, output_margin=True)
    scale = float(np.std(x_train[:, board] * 100.0) / np.std(margin_train))
    # The margin before the first tree: XGBoost's margin minus the margin it gives with a base of zero.
    head = x_train[:1000]
    with_base = booster.predict(xgb.DMatrix(head, feature_names=features), output_margin=True)
    without = booster.predict(xgb.DMatrix(head, feature_names=features, base_margin=np.zeros(len(head))),
                              output_margin=True)
    base = float(np.mean(with_base - without))
    print(f"scale {scale:.1f} board points per unit of log-odds, base margin {base:.6f}")

    export(booster, features, base, scale, args.out)
    sample = x_val[:500]
    expected = booster.predict(xgb.DMatrix(sample, feature_names=features), output_margin=True)
    got = margins_like_java(args.out, sample)
    error = float(np.max(np.abs(expected - got)))
    print(f"export check: largest margin difference {error:.2e} over {len(sample)} rows")
    if error > 1e-4:
        raise SystemExit("The exported model does not reproduce XGBoost's margins")

    gain = booster.get_score(importance_type="total_gain")
    total = sum(gain.values())
    print("features by share of total gain:")
    for name, value in sorted(gain.items(), key=lambda kv: -kv[1])[:15]:
        print(f"  {name:<26} {100 * value / total:5.1f}%")


if __name__ == "__main__":
    main()
