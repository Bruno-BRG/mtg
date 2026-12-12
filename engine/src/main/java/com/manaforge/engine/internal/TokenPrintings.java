package com.manaforge.engine.internal;

import forge.StaticData;
import forge.card.CardEdition;
import forge.item.IPaperCard;
import forge.item.PaperToken;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Which printed token card a Forge token is, as Scryfall's token set code and collector number ("tdom", "1"), so the
 * table can show the real token card instead of a drawing. Forge's editions list their tokens by script name and
 * collector number in their token set. A token made by a card of an edition that lists it uses that printing; any
 * other uses the newest edition that prints a token of the same script.
 */
final class TokenPrintings {

    /** Script name to its newest printing; an empty value caches "no edition prints it". */
    private static final Map<String, Optional<Printing>> NEWEST = new ConcurrentHashMap<>();

    /** Full image key to its printing (or none), so a token's key is parsed once per match, not once per card view. */
    private static final Map<String, Optional<Printing>> BY_IMAGE = new ConcurrentHashMap<>();

    record Printing(String setCode, String collectorNumber) {}

    private TokenPrintings() {}

    static Optional<Printing> of(IPaperCard paper) {
        if (!(paper instanceof PaperToken token)) {
            return Optional.empty();
        }
        String imageKey = token.getImageKey(0);
        return BY_IMAGE.computeIfAbsent(imageKey, TokenPrintings::resolve);
    }

    /** Parses a token image key ("3|script|edition|number") without a regex split. */
    private static Optional<Printing> resolve(String imageKey) {
        String key = imageKey.length() > 2 ? imageKey.substring(2) : "";
        int first = key.indexOf('|');
        String script = first < 0 ? key : key.substring(0, first);
        int second = first < 0 ? -1 : key.indexOf('|', first + 1);
        if (second >= 0) {
            String editionCode = key.substring(first + 1, second);
            int third = key.indexOf('|', second + 1);
            String collectorNumber = third < 0 ? key.substring(second + 1) : key.substring(second + 1, third);
            Optional<Printing> own = printing(editionCode, collectorNumber);
            if (own.isPresent()) {
                return own;
            }
        }
        return NEWEST.computeIfAbsent(script, TokenPrintings::newest);
    }

    private static Optional<Printing> printing(String editionCode, String collectorNumber) {
        CardEdition edition = StaticData.instance().getEditions().get(editionCode);
        String number = plain(collectorNumber);
        if (edition == null || number.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(new Printing(edition.getTokensCode(), number));
    }

    private static Optional<Printing> newest(String script) {
        CardEdition best = null;
        String number = null;
        for (CardEdition edition : StaticData.instance().getEditions()) {
            if (best != null && !newer(edition, best)) {
                continue;
            }
            for (CardEdition.EditionEntry entry : edition.getTokens().get(script)) {
                String candidate = plain(entry.collectorNumber());
                if (!candidate.isEmpty()) {
                    best = edition;
                    number = candidate;
                    break;
                }
            }
        }
        return best == null ? Optional.empty() : Optional.of(new Printing(best.getTokensCode(), number));
    }

    private static boolean newer(CardEdition edition, CardEdition than) {
        if (edition.getDate() == null) {
            return false;
        }
        return than.getDate() == null || edition.getDate().after(than.getDate());
    }

    /** A collector number without Forge's back-face mark; the front face is the printing's picture. */
    private static String plain(String collectorNumber) {
        if (collectorNumber == null) {
            return "";
        }
        String number = collectorNumber.endsWith("☇")
                ? collectorNumber.substring(0, collectorNumber.length() - 1)
                : collectorNumber;
        return number.strip();
    }
}
