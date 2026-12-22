package forge.card;

import forge.StaticData;
import forge.deck.CardPool;
import forge.item.PaperCard;
import forge.util.FileUtil;
import forge.util.ItemPool;
import forge.util.MyRandom;
import forge.util.storage.IStorage;
import forge.util.storage.StorageExtendable;
import org.apache.commons.lang3.StringUtils;

import java.io.File;
import java.util.*;
import java.util.Map.Entry;
import java.util.function.Predicate;

/**
 * TODO: Write javadoc for this type.
 *
 */
public class PrintSheet {

    public static final IStorage<PrintSheet> initializePrintSheets(File sheetsFile, CardEdition.Collection editions) {
        return new OnDemand(sheetsFile, editions);
    }

    /**
     * The print sheets, each made when it is first asked for by name: a sheet reads all of its cards, and with lazy
     * card loading making every sheet of every edition at once would read the whole card database.
     */
    private static final class OnDemand extends StorageExtendable<PrintSheet> {
        private final Map<String, List<String>> fileSections;
        private final CardEdition.Collection editions;
        private final Set<String> madeEditions = new HashSet<>();

        private OnDemand(File sheetsFile, CardEdition.Collection editions) {
            super("Special print runs", sheetsFile.getPath(), new TreeMap<>());
            this.fileSections = new SectionReader(sheetsFile).readAll();
            this.editions = editions;
        }

        @Override
        public synchronized PrintSheet get(String name) {
            // An edition's own sections come before a sheet of the file with the same name.
            CardEdition edition = editions.get(name.split(" ")[0]);
            if (edition != null && madeEditions.add(edition.getCode())) {
                for (PrintSheet sheet : edition.getPrintSheetsBySection()) {
                    add(sheet.name, sheet);
                }
            }
            PrintSheet sheet = super.get(name);
            if (sheet == null && fileSections.containsKey(name)) {
                sheet = new PrintSheet(name, CardPool.fromCardList(fileSections.get(name)));
                add(name, sheet);
            }
            return sheet;
        }

        @Override
        public boolean contains(String name) {
            return name != null && get(name) != null;
        }
    }

    private final ItemPool<PaperCard> cardsWithWeights;

    private final String name;
    public PrintSheet(String name0) {
        this(name0, null);
    }

    public PrintSheet(String name0, ItemPool<PaperCard> pool) {
        name = name0;
        cardsWithWeights = new ItemPool<>(PaperCard.class);
        if (pool != null) {
            for (Entry<PaperCard, Integer> entry : pool) {
                add(entry.getKey(), entry.getValue());
            }
        }
    }

    public void add(PaperCard card) {
        add(card,1);
    }

    public void add(PaperCard card, int weight) {
        // Skip missing/unsupported scripts so boosters never deal placeholder cards.
        if (card == null || card.getRules() == null || card.getRules().isUnsupported()) {
            return;
        }
        if (StaticData.instance().isHidden(card)) {
            return;
        }
        cardsWithWeights.add(card, weight);
    }

    public void addAll(Iterable<PaperCard> cards) {
        addAll(cards, 1);
    }

    public void addAll(Iterable<PaperCard> cards, int weight) {
        for (PaperCard card : cards)
            add(card, weight);
    }

    /**
     * Returns a new sheet with the same weights for every card whose name is not
     * in {@code excludedNames}. Does not mutate this sheet. If {@code excludedNames}
     * is null or empty, returns this sheet.
     */
    public PrintSheet copyWithoutNames(Collection<String> excludedNames) {
        if (excludedNames == null || excludedNames.isEmpty()) {
            return this;
        }
        PrintSheet copy = new PrintSheet(name);
        for (Entry<PaperCard, Integer> entry : cardsWithWeights) {
            if (!excludedNames.contains(entry.getKey().getName())) {
                copy.add(entry.getKey(), entry.getValue());
            }
        }
        return copy;
    }

    /** Cuts cards out of a sheet - they won't be printed again.
    * Please use mutable sheets for cubes only.*/
    public void removeAll(Iterable<PaperCard> cards) {
        for(PaperCard card : cards)
            cardsWithWeights.remove(card);
    }

    public boolean contains(PaperCard pc) {
        return cardsWithWeights.contains(pc);
    }
    public PaperCard find(Predicate<PaperCard> filter) {
        return cardsWithWeights.find(filter);
    }

    private PaperCard fetchRoulette(int start, int roulette, Collection<PaperCard> toSkip) {
        int sum = start;
        boolean isSecondRun = start > 0;
        for (Entry<PaperCard, Integer> cc : cardsWithWeights ) {
            sum += cc.getValue();
            if (sum > roulette) {
                if (toSkip != null && toSkip.contains(cc.getKey()))
                    continue;
                return cc.getKey();
            }
        }
        if (isSecondRun)
            throw new IllegalStateException("Print sheet does not have enough unique cards");

        return fetchRoulette(sum + 1, roulette, toSkip); // start over from beginning, in case last cards were to skip
    }

    public String getName() {
        return name;
    }

    public List<PaperCard> random(int number, boolean wantUnique) {
        List<PaperCard> result = new ArrayList<>();

        int totalWeight = cardsWithWeights.countAll();
        if (totalWeight == 0) {
            System.err.println("No cards were found on sheet " + name);
            return result;
        }

        // If they ask for 40 unique basic lands (to make a fatpack) out of 20 distinct possible, add the whole print run N times.
        int uniqueCards = cardsWithWeights.countDistinct();
        while (number >= uniqueCards) {
            for (Entry<PaperCard, Integer> kv : cardsWithWeights) {
                result.add(kv.getKey());
            }
            number -= uniqueCards;
        }

        List<PaperCard> uniques = wantUnique ? new ArrayList<>() : null;
        for (int iC = 0; iC < number; iC++) {
            int index = MyRandom.getRandom().nextInt(totalWeight);
            PaperCard toAdd = fetchRoulette(0, index, wantUnique ? uniques : null);
            result.add(toAdd);
            if (wantUnique)
                uniques.add(toAdd);
        }
        return result;
    }

    public boolean isEmpty() {
        return cardsWithWeights.isEmpty();
    }

    public List<PaperCard> toFlatList() {
        return cardsWithWeights.toFlatList();
    }

    public Map<String, Integer> toNameLookup() {
        return cardsWithWeights.toNameLookup();
    }

    /** The sections of the sheets' file, their card lines not read yet. */
    private static final class SectionReader {
        private final File file;

        private SectionReader(File file) {
            this.file = file;
        }

        private Map<String, List<String>> readAll() {
            Map<String, List<String>> sections = new TreeMap<>();
            List<String> body = null;
            for (String line : FileUtil.readFile(file)) {
                if (line.isBlank() || line.trim().startsWith("#")) {
                    continue;
                }
                if (line.charAt(0) == '[') {
                    body = new ArrayList<>();
                    sections.put(StringUtils.strip(line, "[] "), body);
                } else if (body != null) {
                    body.add(line);
                }
            }
            return sections;
        }
    }
}
