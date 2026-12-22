package com.manaforge.engine.replay;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class StepPackerTest {

    @Test
    void theStepsComeBackWholeAndWhatDidNotChangeIsWrittenOnce() {
        Map<String, Object> bear = Map.of("id", 7, "name", "Grizzly Bears", "tapped", false);
        Map<String, Object> forest = Map.of("id", 8, "name", "Forest", "tapped", false);
        Map<String, Object> tapped = Map.of("id", 8, "name", "Forest", "tapped", true);
        Map<String, Object> first = Map.of("turn", 1, "cards", List.of(bear, forest), "log", List.of());
        Map<String, Object> second = Map.of("turn", 1, "cards", List.of(bear, tapped), "log", List.of());

        var packer = new StepPacker();
        packer.add(first);
        packer.add(first);
        packer.turnEnded(1, List.of(60, 40));
        packer.add(second);
        Map<String, Object> packed = packer.packed();

        List<Object> steps = unpack(packed);
        assertThat(steps).isEqualTo(List.of(first, second));
        // Two forests, two card lists and two steps, but one bear and one empty log.
        assertThat((List<?>) packed.get("nodes")).hasSize(8);
        assertThat(packed.get("turns")).isEqualTo(List.of(Map.of("turn", 1, "chances", List.of(60, 40))));
    }

    private static List<Object> unpack(Map<String, Object> packed) {
        var built = new ArrayList<>();
        for (Object node : (List<?>) packed.get("nodes")) {
            if (node instanceof Map<?, ?> map) {
                var out = new LinkedHashMap<Object, Object>();
                map.forEach((key, value) -> out.put(key, value(value, built)));
                built.add(out);
            } else {
                var out = new ArrayList<>();
                for (Object value : (List<?>) node) {
                    out.add(value(value, built));
                }
                built.add(out);
            }
        }
        var steps = new ArrayList<>();
        for (Object step : (List<?>) packed.get("steps")) {
            steps.add(built.get((Integer) step));
        }
        return steps;
    }

    private static Object value(Object value, List<Object> built) {
        return value instanceof List<?> child ? built.get((Integer) child.getFirst()) : value;
    }
}
