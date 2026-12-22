package com.manaforge.engine.replay;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Packs the steps of a replay so what does not change is written once. A step is a plain JSON tree (maps, lists and
 * scalars). Every object and list in it becomes a node, equal ones share a node, and inside a node a child object or
 * list is written as a one-element list holding its node number. Children come before their parents, so a reader builds
 * the nodes in order and unchanged cards, players and logs come out as the same object in every step.
 */
final class StepPacker {

    private final List<Object> nodes = new ArrayList<>();
    private final Map<Object, Integer> known = new HashMap<>();
    private final List<Integer> steps = new ArrayList<>();
    private final List<Map<String, Object>> turns = new ArrayList<>();

    /** Adds a step. One that shows the same table as the step before it is dropped. */
    void add(Map<?, ?> step) {
        int node = pack(step);
        if (steps.isEmpty() || steps.get(steps.size() - 1) != node) {
            steps.add(node);
        }
    }

    /** The viewer's chances (percent per seat) as the turn ended. */
    void turnEnded(int turn, List<Integer> chances) {
        var ended = new LinkedHashMap<String, Object>();
        ended.put("turn", turn);
        ended.put("chances", chances);
        turns.add(ended);
    }

    /**
     * The packed replay: nodes, each step as the number of its root node, and the chances turn by turn. A spectator has
     * no chances, since they would say something about hands no spectator sees.
     */
    Map<String, Object> packed() {
        var out = new LinkedHashMap<String, Object>();
        out.put("nodes", nodes);
        out.put("steps", steps);
        out.put("turns", turns);
        return out;
    }

    private int pack(Object tree) {
        Object node;
        if (tree instanceof Map<?, ?> map) {
            var packed = new LinkedHashMap<Object, Object>();
            map.forEach((key, value) -> packed.put(key, child(value)));
            node = packed;
        } else {
            var packed = new ArrayList<>();
            for (Object value : (List<?>) tree) {
                packed.add(child(value));
            }
            node = packed;
        }
        Integer same = known.putIfAbsent(node, nodes.size());
        if (same != null) {
            return same;
        }
        nodes.add(node);
        return nodes.size() - 1;
    }

    private Object child(Object value) {
        return value instanceof Map<?, ?> || value instanceof List<?> ? List.of(pack(value)) : value;
    }
}
