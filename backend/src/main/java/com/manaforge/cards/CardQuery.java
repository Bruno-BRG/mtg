package com.manaforge.cards;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * A card search as typed: filters such as {@code t:dragon}, {@code c:ur}, {@code r:mythic} or {@code mv<=2}, and the
 * rest, which is looked for in the names. The filters follow Scryfall's syntax, and only the ones listed here exist: a
 * term this does not understand stays in the name, as "Circle of Protection: Red" does.
 *
 * <p>The phone reads the same filters offline (mtg-mobile's CardQuery). Change both together.
 *
 * @param name the words to find in the names, "" for none
 * @param conditions SQL conditions on the columns of {@code cards}, all of which must hold
 * @param params the named parameters of the conditions
 */
record CardQuery(String name, List<String> conditions, Map<String, Object> params) {

    private static final Pattern TERM =
            Pattern.compile("(?<!\\S)(-?)([a-z]+)(>=|<=|[:=<>])(\"[^\"]+\"|[^\\s\"]+)(?!\\S)");

    private static final String COLORS = "WUBRG";
    private static final Map<String, String> COLOR_NAMES =
            Map.of("white", "W", "blue", "U", "black", "B", "red", "R", "green", "G");
    private static final List<String> RARITIES = List.of("common", "uncommon", "rare", "mythic");

    private static final String COMMANDER = "(LOWER(type_line) LIKE 'legendary%creature%'"
            // A back face that is a legendary creature does not make its front face one.
            + " AND (type_line NOT LIKE '%//%' OR LOWER(type_line) LIKE 'legendary%creature%//%')"
            + " OR LOWER(oracle_text) LIKE '%can be your commander%')";

    static CardQuery parse(String lowerQuery) {
        String query = lowerQuery.replace('“', '"').replace('”', '"');
        List<String> conditions = new ArrayList<>();
        Map<String, Object> params = new LinkedHashMap<>();
        StringBuilder rest = new StringBuilder();
        Matcher term = TERM.matcher(query);
        while (term.find()) {
            String value = term.group(4).replace("\"", "");
            String condition = condition(term.group(2), term.group(3), value, params);
            if (condition != null) {
                conditions.add(term.group(1).isEmpty() ? condition : "NOT (" + condition + ")");
                term.appendReplacement(rest, "");
            }
        }
        if (conditions.isEmpty()) {
            return new CardQuery(lowerQuery, conditions, params);
        }
        term.appendTail(rest);
        return new CardQuery(rest.toString().strip().replaceAll("\\s+", " "), conditions, params);
    }

    /** The condition of one term, or null for a term that is not a filter. */
    private static String condition(String key, String op, String value, Map<String, Object> params) {
        boolean contains = op.equals(":") || op.equals("=");
        return switch (key) {
            case "t", "type" -> contains ? like("type_line", value, params) : null;
            case "o", "oracle" -> contains ? like("oracle_text", value, params) : null;
            case "c", "color", "colors" -> colors("colors", op, ">=", value);
            case "id", "identity" -> colors("color_identity", op, "<=", value);
            case "r", "rarity" -> rarity(op, value);
            case "mv", "cmc", "manavalue" -> {
                if (!value.matches("\\d{1,7}(\\.\\d)?")) {
                    yield null;
                }
                yield "cmc " + (op.equals(":") ? "=" : op) + " " + param(Double.valueOf(value), params);
            }
            case "is" -> contains && value.equals("commander") ? COMMANDER : null;
            default -> null;
        };
    }

    private static String like(String column, String value, Map<String, Object> params) {
        String escaped = value.replace("!", "!!").replace("%", "!%").replace("_", "!_");
        return "LOWER(" + column + ") LIKE " + param("%" + escaped + "%", params) + " ESCAPE '!'";
    }

    private static String param(Object value, Map<String, Object> params) {
        String name = "filter" + params.size();
        params.put(name, value);
        return ":" + name;
    }

    /**
     * Compares a card's colours with a set of them ("ur", "red") or with how many there are ("2", "multicolor",
     * "colorless"). A colon means {@code setOp} for a set: a card has at least these colours, or an identity within them.
     */
    private static String colors(String column, String op, String setOp, String value) {
        String count = "(" + COLORS.chars()
                .mapToObj(color -> "CASE WHEN " + column + " LIKE '%" + (char) color + "%' THEN 1 ELSE 0 END")
                .collect(Collectors.joining(" + ")) + ")";
        boolean contains = op.equals(":") || op.equals("=");
        if (value.matches("[0-5]")) {
            return count + " " + (contains ? "=" : op) + " " + value;
        }
        if (value.equals("m") || value.equals("multicolor")) {
            return contains ? count + " >= 2" : null;
        }
        if (value.equals("c") || value.equals("colorless")) {
            return contains ? count + " = 0" : null;
        }
        String wanted = COLOR_NAMES.getOrDefault(value, value.toUpperCase(Locale.ROOT));
        if (!wanted.matches("[" + COLORS + "]+")) {
            return null;
        }
        String compare = op.equals(":") ? setOp : op;
        List<String> all = new ArrayList<>();
        for (char color : COLORS.toCharArray()) {
            boolean named = wanted.indexOf(color) >= 0;
            if (named && !compare.startsWith("<")) {
                all.add(column + " LIKE '%" + color + "%'");
            }
            if (!named && !compare.startsWith(">")) {
                all.add(column + " NOT LIKE '%" + color + "%'");
            }
        }
        if (compare.equals("<") || compare.equals(">")) {
            all.add(count + " " + compare + " " + wanted.chars().distinct().count());
        }
        return all.isEmpty() ? "1 = 1" : String.join(" AND ", all);
    }

    /** Compares rarities in their order; a card's other rarities, "special" and "bonus", are never matched. */
    private static String rarity(String op, String value) {
        int wanted = -1;
        for (int i = 0; i < RARITIES.size(); i++) {
            if (RARITIES.get(i).equals(value) || RARITIES.get(i).substring(0, 1).equals(value)) {
                wanted = i;
            }
        }
        if (wanted < 0) {
            return null;
        }
        List<String> matching = new ArrayList<>();
        for (int i = 0; i < RARITIES.size(); i++) {
            boolean matches = switch (op) {
                case "<" -> i < wanted;
                case "<=" -> i <= wanted;
                case ">" -> i > wanted;
                case ">=" -> i >= wanted;
                default -> i == wanted;
            };
            if (matches) {
                matching.add("'" + RARITIES.get(i) + "'");
            }
        }
        return matching.isEmpty() ? "1 = 0" : "LOWER(rarity) IN (" + String.join(", ", matching) + ")";
    }
}
