package com.manaforge.engine.internal;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * A boosted tree ensemble exported from XGBoost (tools/bot-model/train.py), read from a plain text file:
 *
 * <pre>
 * manaforge-position-model 1
 * features N, then N lines with the feature names in order
 * base B          margin before the first tree
 * scale S         board score points per unit of margin
 * trees T, then per tree: "tree K" and K nodes,
 *   "id split feature threshold yes no"   go to yes when the value is below the threshold, else to no
 *   "id leaf value"
 * </pre>
 *
 * The margin is the log-odds that the seat wins. Values are compared as floats, as XGBoost does.
 */
final class PositionModel {

    private final List<String> features;
    private final double base;
    private final double scale;
    private final Tree[] trees;

    private PositionModel(List<String> features, double base, double scale, Tree[] trees) {
        this.features = features;
        this.base = base;
        this.scale = scale;
        this.trees = trees;
    }

    List<String> features() {
        return features;
    }

    double scale() {
        return scale;
    }

    /** Log-odds that the seat whose features these are wins. */
    double margin(double[] x) {
        double sum = base;
        for (Tree tree : trees) {
            sum += tree.leaf(x);
        }
        return sum;
    }

    static PositionModel read(InputStream in) {
        try (var reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            expect(reader.readLine(), "manaforge-position-model 1");
            int count = intAfter(reader.readLine(), "features");
            var names = new ArrayList<String>(count);
            for (int i = 0; i < count; i++) {
                names.add(reader.readLine().trim());
            }
            double base = Double.parseDouble(after(reader.readLine(), "base"));
            double scale = Double.parseDouble(after(reader.readLine(), "scale"));
            Tree[] trees = new Tree[intAfter(reader.readLine(), "trees")];
            for (int t = 0; t < trees.length; t++) {
                trees[t] = Tree.read(reader, intAfter(reader.readLine(), "tree"));
            }
            return new PositionModel(List.copyOf(names), base, scale, trees);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static void expect(String line, String expected) {
        if (line == null || !line.trim().equals(expected)) {
            throw new IllegalStateException("Not a position model: expected \"" + expected + "\", got \"" + line + "\"");
        }
    }

    private static String after(String line, String key) {
        if (line == null || !line.startsWith(key + " ")) {
            throw new IllegalStateException("Position model: expected \"" + key + "\", got \"" + line + "\"");
        }
        return line.substring(key.length() + 1).trim();
    }

    private static int intAfter(String line, String key) {
        return Integer.parseInt(after(line, key));
    }

    /** One tree in arrays: node i splits on feature[i] (or is a leaf when feature[i] is -1). */
    private record Tree(int[] feature, float[] threshold, int[] yes, int[] no, double[] leaf) {

        double leaf(double[] x) {
            int node = 0;
            while (feature[node] >= 0) {
                node = (float) x[feature[node]] < threshold[node] ? yes[node] : no[node];
            }
            return leaf[node];
        }

        static Tree read(BufferedReader reader, int nodes) throws IOException {
            var feature = new int[nodes];
            var threshold = new float[nodes];
            var yes = new int[nodes];
            var no = new int[nodes];
            var leaf = new double[nodes];
            for (int i = 0; i < nodes; i++) {
                String[] part = reader.readLine().trim().split(" ");
                int id = Integer.parseInt(part[0]);
                if (part[1].equals("leaf")) {
                    feature[id] = -1;
                    leaf[id] = Double.parseDouble(part[2]);
                } else {
                    feature[id] = Integer.parseInt(part[2]);
                    threshold[id] = Float.parseFloat(part[3]);
                    yes[id] = Integer.parseInt(part[4]);
                    no[id] = Integer.parseInt(part[5]);
                }
            }
            return new Tree(feature, threshold, yes, no, leaf);
        }
    }
}
