package com.manaforge.decks;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.auth.SystemUsers;
import com.manaforge.cards.CardRepository;
import com.manaforge.decks.DeckRequests.ImportDeckRequest;
import com.manaforge.decks.DeckRequests.UpdateDeckRequest;
import com.manaforge.engine.api.EngineCatalog;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/**
 * The decks the Forge bot plays. ManaForge owns them and makes them public, so every player can pick them. A bot seat
 * takes one of the decks of its table's format when it is filled. They are created at startup, once the card database
 * has loaded and the catalog holds every card they use. The decklists are in starter-decks/, and the engine tests check
 * that each one is legal.
 */
@Component
public class BotDecks {

    private static final Logger log = LoggerFactory.getLogger(BotDecks.class);
    private static final String OWNER_NAME = "ManaForge Bots";
    private static final String OWNER_EMAIL = "bots@manaforge.invalid";
    private static final long POLL_MILLIS = 5_000;
    private static final int MAX_POLLS = 120;

    /** One starter deck: its name, its format, and the decklist file under starter-decks/. */
    record Starter(String name, String format, String file) {}

    static final List<Starter> STARTERS = List.of(
            new Starter("Zurgo Warband", "commander", "zurgo-warband.txt"),
            new Starter("Ghalta Thicket", "commander", "ghalta-thicket.txt"),
            new Starter("Lyra Skies", "commander", "lyra-skies.txt"));

    private final SystemUsers systemUsers;
    private final DeckService deckService;
    private final DeckRepository decks;
    private final CardRepository cards;
    private final EngineCatalog catalog;

    public BotDecks(
            SystemUsers systemUsers,
            DeckService deckService,
            DeckRepository decks,
            CardRepository cards,
            EngineCatalog catalog) {
        this.systemUsers = systemUsers;
        this.deckService = deckService;
        this.decks = decks;
        this.cards = cards;
        this.catalog = catalog;
    }

    /** Waits on a background thread for the card database, so a slow load does not hold up startup. */
    @EventListener(ApplicationReadyEvent.class)
    public void seedWhenReady() {
        Thread.ofVirtual().name("bot-decks").start(this::waitThenSeed);
    }

    /** Creates each starter deck that does not exist yet. A deck waits while the catalog lacks one of its cards. */
    public synchronized void seed() {
        AuthPrincipal owner = systemUsers.ensure(OWNER_NAME, OWNER_EMAIL);
        for (Starter starter : STARTERS) {
            try {
                seedOne(owner, starter);
            } catch (RuntimeException ex) {
                log.warn("Starter deck {} was not created: {}", starter.name(), ex.getMessage());
            }
        }
    }

    /** The starter deck a bot in this seat plays at a table of this format. Empty until the starter decks exist. */
    public Optional<Long> deckFor(String format, int seat) {
        AuthPrincipal owner = systemUsers.ensure(OWNER_NAME, OWNER_EMAIL);
        List<DeckRecord> owned = decks.forUser(owner.id());
        List<Long> ids = STARTERS.stream()
                .filter(starter -> starter.format().equalsIgnoreCase(format))
                .flatMap(starter -> owned.stream()
                        .filter(deck -> deck.name().equals(starter.name()))
                        .map(DeckRecord::id))
                .toList();
        if (ids.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(ids.get(Math.floorMod(seat, ids.size())));
    }

    private void waitThenSeed() {
        try {
            for (int poll = 0; poll < MAX_POLLS && !catalog.ready(); poll++) {
                Thread.sleep(POLL_MILLIS);
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return;
        }
        if (!catalog.ready()) {
            log.warn("Bot decks were not created: the card database did not load.");
            return;
        }
        seed();
    }

    private void seedOne(AuthPrincipal owner, Starter starter) {
        boolean exists = decks.forUser(owner.id()).stream().anyMatch(deck -> deck.name().equals(starter.name()));
        if (exists) {
            return;
        }
        String text = decklist(starter.file());
        List<String> missing = DeckParser.parse(text).stream()
                .map(DeckParser.Line::name)
                .filter(name -> cards.findByNameOrFrontFace(name.toLowerCase(Locale.ROOT)).isEmpty())
                .distinct()
                .toList();
        if (!missing.isEmpty()) {
            log.warn("Starter deck {} waits for the catalog. It lacks {}.", starter.name(), missing);
            return;
        }
        DeckRecord deck = deckService
                .importDeck(owner, new ImportDeckRequest(starter.name(), starter.format(), text))
                .deck();
        deckService.update(owner, deck.id(), new UpdateDeckRequest(null, null, null, true, null, null));
        log.info("Created starter deck {}.", starter.name());
    }

    private static String decklist(String file) {
        try {
            return new ClassPathResource("starter-decks/" + file).getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException ex) {
            throw new IllegalStateException("The starter decklist " + file + " is missing.", ex);
        }
    }
}
