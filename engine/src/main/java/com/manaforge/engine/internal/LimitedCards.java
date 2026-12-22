package com.manaforge.engine.internal;

import static java.util.stream.Collectors.toList;

import com.manaforge.engine.api.EngineTypes.CardRef;
import forge.card.CardAiHints;
import forge.card.CardRules;
import forge.card.ColorSet;
import forge.card.MagicColor;
import forge.item.PaperCard;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;

/**
 * How a bot drafts: what a card is worth on its own, which card to take from a pack given the ones it has, and the
 * 40-card deck its pool makes. Forge's own drafters rank cards by files of rankings this copy does not carry, so the
 * worth comes from the rarity, a creature's body and what the card says.
 */
final class LimitedCards {

    static final int DECK_SIZE = 40;
    private static final int LANDS = 17;
    private static final int MAX_NONBASIC_LANDS = 3;
    private static final int CREATURES_WANTED = 15;
    /** Spells of six mana or more after these are worth less each. */
    private static final int BIG_SPELLS = 3;
    /** Picks after which a card outside the bot's two best colours costs its full penalty. */
    private static final double PICKS_TO_COMMIT = 12;
    private static final double OFF_COLOR_PENALTY = 5;

    private static final Pattern REMOVAL = Pattern.compile(
            "(destroy|exile) (up to one |another )?target (\\w+ )*(creature|permanent)|damage to (any target|target creature|"
                    + "up to one target creature|target attacking)|target creature (\\w+ )*gets -|fights? |"
                    + "counter target (creature )?spell|enchanted creature can't attack|enchanted creature doesn't untap");
    private static final Pattern DRAWS = Pattern.compile("draw (two|three|four) cards|draw a card|create (a|two|three) ");
    private static final Pattern SWEEPS = Pattern.compile("(destroy|exile) all |each creature |creatures you control get \\+");

    private final Map<String, Double> worths = new HashMap<>();

    /** What a card is worth in a two-colour deck: about 0 for filler, 3 or more for a card worth playing a colour for. */
    double worth(PaperCard card) {
        return worths.computeIfAbsent(card.getName(), name -> weigh(card));
    }

    private double weigh(PaperCard card) {
        CardRules rules = card.getRules();
        if (rules.getType().isBasicLand()) {
            return -10;
        }
        String text = Objects.toString(rules.getOracleText(), "").toLowerCase();
        double worth = switch (card.getRarity()) {
            case MythicRare -> 1.6;
            case Rare -> 1.2;
            case Uncommon -> 0.5;
            default -> 0;
        };
        if (CardAiHints.isRemovedFromAiDecks(rules)) {
            worth -= 3;
        }
        if (rules.getType().isLand()) {
            return worth;
        }
        int cost = rules.getManaCost().getCMC();
        if (rules.getType().isCreature()) {
            worth += body(rules) - cost * 0.75;
        } else if (rules.getType().isPlaneswalker()) {
            worth += 3;
        } else {
            worth -= cost * 0.15;
        }
        if (REMOVAL.matcher(text).find()) {
            worth += 2.2;
        }
        if (SWEEPS.matcher(text).find()) {
            worth += 1;
        }
        if (DRAWS.matcher(text).find()) {
            worth += 0.8;
        }
        return worth;
    }

    /** What a creature's size and keywords are worth: about its cost for a plain one, more for one that evades. */
    private static double body(CardRules rules) {
        int power = Math.max(0, rules.getIntPower());
        int toughness = Math.max(0, rules.getIntToughness());
        double worth = power * 0.6 + toughness * 0.4;
        for (String keyword : rules.getMainPart().getKeywords()) {
            worth += switch (keyword.split(":")[0]) {
                case "Flying" -> 0.3 + power * 0.35;
                case "Menace", "Trample", "Intimidate", "Fear", "Horsemanship", "Shadow", "Skulk" -> 0.2 + power * 0.1;
                case "Deathtouch", "Double Strike", "Hexproof", "Indestructible", "Ward" -> 0.8;
                case "First Strike", "Lifelink", "Haste", "Vigilance", "Flash", "Reach", "Prowess" -> 0.4;
                case "Defender" -> -0.6 - power * 0.6;
                default -> 0;
            };
        }
        return worth;
    }

    /** The place in the pack of the card a bot takes. */
    int pick(List<PaperCard> pack, List<PaperCard> pool) {
        ColorSet mine = bestPair(pool);
        double commitment = Math.min(1, pool.size() / PICKS_TO_COMMIT);
        int best = 0;
        double bestWorth = Double.NEGATIVE_INFINITY;
        for (int i = 0; i < pack.size(); i++) {
            PaperCard card = pack.get(i);
            double worth = worth(card);
            if (!colors(card).hasNoColorsExcept(mine)) {
                worth -= OFF_COLOR_PENALTY * commitment;
            }
            if (worth > bestWorth) {
                bestWorth = worth;
                best = i;
            }
        }
        return best;
    }

    /** The two colours whose cards in the pool are worth the most. */
    private ColorSet bestPair(List<PaperCard> pool) {
        ColorSet best = ColorSet.WUBRG;
        double bestWorth = -1;
        for (ColorSet pair : pairs()) {
            double worth = pool.stream().filter(card -> colors(card).hasNoColorsExcept(pair))
                    .mapToDouble(card -> Math.max(0, worth(card))).sum();
            if (worth > bestWorth) {
                bestWorth = worth;
                best = pair;
            }
        }
        return best;
    }

    /** The 40 cards a pool plays best: the strongest two colours, a curve, and lands by the costs. */
    List<PaperCard> spellsAndLands(List<PaperCard> pool) {
        List<PaperCard> best = List.of();
        double bestWorth = Double.NEGATIVE_INFINITY;
        for (ColorSet pair : pairs()) {
            List<PaperCard> spells = spells(pool, pair);
            double worth = spells.stream().mapToDouble(this::worth).sum() - 4.0 * (DECK_SIZE - LANDS - spells.size());
            if (worth > bestWorth) {
                bestWorth = worth;
                best = spells;
            }
        }
        var chosen = new ArrayList<>(best);
        ColorSet played = chosen.stream().map(LimitedCards::colors).reduce(ColorSet.C, ColorSet::combine);
        // A pool too thin in every pair plays one more land, and then its best other cards.
        rest(pool, chosen).stream().filter(card -> !card.getRules().getType().isLand())
                .sorted(Comparator.comparing(this::worth, Comparator.reverseOrder()))
                .limit(Math.max(0, DECK_SIZE - LANDS - 1 - chosen.size())).forEach(chosen::add);
        rest(pool, chosen).stream()
                .filter(card -> card.getRules().getType().isLand() && !card.getRules().getType().isBasicLand())
                .filter(card -> !card.getRules().getColorIdentity().isColorless()
                        && card.getRules().getColorIdentity().hasNoColorsExcept(played))
                .limit(MAX_NONBASIC_LANDS).forEach(chosen::add);
        return chosen;
    }

    private List<PaperCard> spells(List<PaperCard> pool, ColorSet pair) {
        var ranked = pool.stream()
                .filter(card -> !card.getRules().getType().isLand() && colors(card).hasNoColorsExcept(pair))
                .sorted(Comparator.comparing(this::worth, Comparator.reverseOrder()))
                .collect(toList());
        var chosen = new ArrayList<PaperCard>();
        int others = 0;
        int big = 0;
        for (PaperCard card : ranked) {
            boolean creature = card.getRules().getType().isCreature();
            boolean costly = card.getRules().getManaCost().getCMC() >= 6;
            if (chosen.size() == DECK_SIZE - LANDS || !creature && others == DECK_SIZE - LANDS - CREATURES_WANTED
                    || costly && big == BIG_SPELLS) {
                continue;
            }
            chosen.add(card);
            others += creature ? 0 : 1;
            big += costly ? 1 : 0;
        }
        // Without enough creatures the other spells fill the deck.
        for (PaperCard card : ranked) {
            if (chosen.size() == DECK_SIZE - LANDS) {
                break;
            }
            if (chosen.stream().noneMatch(taken -> taken == card)) {
                chosen.add(card);
            }
        }
        return chosen;
    }

    /** The basic lands that fill the deck, shared out by the coloured symbols its spells cost. */
    static List<CardRef> basics(List<PaperCard> chosen) {
        int missing = DECK_SIZE - chosen.size();
        int[] symbols = new int[MagicColor.WUBRG.length];
        for (PaperCard card : chosen) {
            if (card.getRules().getType().isLand()) {
                continue;
            }
            for (var shard : card.getRules().getManaCost()) {
                for (int i = 0; i < symbols.length; i++) {
                    symbols[i] += (shard.getColorMask() & MagicColor.WUBRG[i]) != 0 ? 1 : 0;
                }
            }
        }
        int total = Arrays.stream(symbols).sum();
        if (total == 0) {
            return List.of(new CardRef(MagicColor.Constant.BASIC_LANDS.get(0), null, null, missing));
        }
        int[] lands = new int[symbols.length];
        int given = 0;
        for (int i = 0; i < symbols.length; i++) {
            lands[i] = missing * symbols[i] / total;
            given += lands[i];
        }
        // What rounding down left goes to the colours it cost the most.
        Integer[] byLoss = {0, 1, 2, 3, 4};
        Arrays.sort(byLoss, Comparator.comparing(i -> missing * symbols[i] % total, Comparator.reverseOrder()));
        for (int i = 0; given < missing; i++, given++) {
            lands[byLoss[i % byLoss.length]]++;
        }
        var refs = new ArrayList<CardRef>();
        for (int i = 0; i < lands.length; i++) {
            if (lands[i] > 0) {
                refs.add(new CardRef(MagicColor.Constant.BASIC_LANDS.get(i), null, null, lands[i]));
            }
        }
        return refs;
    }

    /** The cards of the pool not taken, each copy on its own: two copies of a card can be the same object. */
    static List<PaperCard> rest(List<PaperCard> pool, List<PaperCard> taken) {
        var rest = new ArrayList<>(pool);
        taken.forEach(rest::remove);
        return rest;
    }

    private static ColorSet colors(PaperCard card) {
        return card.getRules().getDeckbuildingColors();
    }

    private static List<ColorSet> pairs() {
        var pairs = new ArrayList<ColorSet>();
        for (int i = 0; i < MagicColor.WUBRG.length; i++) {
            for (int j = i + 1; j < MagicColor.WUBRG.length; j++) {
                pairs.add(ColorSet.fromMask(MagicColor.WUBRG[i] | MagicColor.WUBRG[j]));
            }
        }
        return pairs;
    }
}
