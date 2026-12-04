package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineExceptions.UnsupportedDeck;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import forge.StaticData;
import forge.card.CardDb;
import forge.deck.Deck;
import forge.deck.DeckSection;
import forge.item.PaperCard;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;

/** Resolves saved deck lines to Forge printings and applies the rules the engine supports. */
@Service
final class DeckResolver implements EngineCatalog {

    private static final int MIN_MAINBOARD = 7;
    private static final int MAX_MAINBOARD = 250;

    private final ForgeRuntime runtime;

    DeckResolver(ForgeRuntime runtime) {
        this.runtime = runtime;
    }

    @Override
    public boolean ready() {
        return runtime.ready();
    }

    @Override
    public List<String> unresolved(DeckSpec deck) {
        requireReady();
        var names = new LinkedHashSet<String>();
        for (CardRef card : lines(deck)) {
            if (card.quantity() > 0 && find(card).isEmpty()) {
                names.add(card.name());
            }
        }
        return List.copyOf(names);
    }

    @Override
    public void check(DeckSpec first, DeckSpec second) {
        requireReady();
        var missing = new LinkedHashSet<String>(unresolved(first));
        missing.addAll(unresolved(second));
        if (!missing.isEmpty()) {
            throw new UnsupportedDeck("Forge does not know some cards in these decks.", List.copyOf(missing));
        }
        checkSize(first);
        checkSize(second);
        if (isCommanderDeck(first) != isCommanderDeck(second)) {
            throw new UnsupportedDeck("Choose two Commander decks or two decks without commanders.", List.of());
        }
    }

    /** Builds the Forge deck for one seat. Every line must already resolve; check runs first. */
    Deck build(DeckSpec spec) {
        var deck = new Deck(spec.name());
        for (CardRef line : spec.mainboard()) {
            if (line.quantity() > 0) {
                deck.getOrCreate(DeckSection.Main).add(resolve(line), line.quantity());
            }
        }
        for (CardRef line : spec.commanders()) {
            if (line.quantity() > 0) {
                deck.getOrCreate(DeckSection.Commander).add(resolve(line), line.quantity());
            }
        }
        return deck;
    }

    /** The printing Forge uses for a deck line: set and collector number first, then the card name. */
    Optional<PaperCard> find(CardRef line) {
        CardDb db = StaticData.instance().getCommonCards();
        if (notBlank(line.setCode()) && notBlank(line.collectorNumber())) {
            PaperCard printing = db.getCard(line.name(), line.setCode(), line.collectorNumber());
            if (printing != null) {
                return Optional.of(printing);
            }
        }
        PaperCard card = db.getCard(line.name());
        if (card == null && line.name().contains(" // ")) {
            card = frontFace(db, line.name());
        }
        return Optional.ofNullable(card);
    }

    /** "Front // Back" resolves to the front face only when the back face is that card's other part. */
    private static PaperCard frontFace(CardDb db, String name) {
        String[] faces = name.split(" // ", -1);
        if (faces.length != 2) {
            return null;
        }
        PaperCard front = db.getCard(faces[0]);
        if (front == null || front.getRules().getOtherPart() == null) {
            return null;
        }
        return faces[1].equalsIgnoreCase(front.getRules().getOtherPart().getName()) ? front : null;
    }

    private PaperCard resolve(CardRef line) {
        return find(line).orElseThrow(() -> new UnsupportedDeck(
                "A card is not in the Forge card database.", List.of(line.name())));
    }

    private void requireReady() {
        if (!runtime.ready()) {
            throw new EngineUnavailable(runtime.failure().isPresent()
                    ? "The Forge card database is not available."
                    : "The Forge card database is still loading.");
        }
    }

    private static void checkSize(DeckSpec deck) {
        int mainboard = quantity(deck.mainboard());
        if (mainboard < MIN_MAINBOARD || mainboard > MAX_MAINBOARD) {
            throw new UnsupportedDeck("Each deck needs 7 to 250 mainboard cards.", List.of());
        }
        if (quantity(deck.commanders()) > 2) {
            throw new UnsupportedDeck("A Commander deck has one or two commanders.", List.of());
        }
    }

    private static boolean isCommanderDeck(DeckSpec deck) {
        return quantity(deck.commanders()) > 0;
    }

    private static int quantity(List<CardRef> lines) {
        int total = 0;
        for (CardRef line : lines) {
            if (line.quantity() > 0) {
                total += line.quantity();
            }
        }
        return total;
    }

    private static List<CardRef> lines(DeckSpec deck) {
        var lines = new ArrayList<CardRef>(deck.mainboard());
        lines.addAll(deck.commanders());
        return lines;
    }

    private static boolean notBlank(String value) {
        return value != null && !value.isBlank();
    }
}
