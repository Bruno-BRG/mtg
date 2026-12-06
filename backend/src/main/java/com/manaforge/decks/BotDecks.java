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
            new Starter("Zurgo Warband", "commander", "commander-zurgo-warband.txt"),
            new Starter("Ghalta Thicket", "commander", "commander-ghalta-thicket.txt"),
            new Starter("Lyra Skies", "commander", "commander-lyra-skies.txt"),
            new Starter("Niv-Mizzet Spellstorm", "commander", "commander-niv-mizzet.txt"),
            new Starter("Meren Reanimator", "commander", "commander-meren.txt"),
            new Starter("Edgar Vampires", "commander", "commander-edgar-markov.txt"),
            new Starter("Atraxa Superfriends", "commander", "commander-atraxa-superfriends.txt"),
            new Starter("The Ur-Dragon Hoard", "commander", "commander-ur-dragon.txt"),
            new Starter("Krenko Goblin Horde", "commander", "commander-krenko-goblins.txt"),
            new Starter("Yuriko Ninjas", "commander", "commander-yuriko-ninjas.txt"),
            new Starter("Kaalia Angels & Demons", "commander", "commander-kaalia.txt"),
            new Starter("Muldrotha Graveyard", "commander", "commander-muldrotha.txt"),
            new Starter("Korvold Sacrifice", "commander", "commander-korvold.txt"),
            new Starter("Prossh Tokens", "commander", "commander-prossh-tokens.txt"),
            new Starter("Lathril Elves", "commander", "commander-lathril-elves.txt"),
            new Starter("Wilhelt Zombies", "commander", "commander-wilhelt-zombies.txt"),
            new Starter("Giada Angels", "commander", "commander-giada-angels.txt"),
            new Starter("Isshin Attack Triggers", "commander", "commander-isshin.txt"),
            new Starter("Sythis Enchantress", "commander", "commander-sythis-enchantress.txt"),
            new Starter("Teysa Aristocrats", "commander", "commander-teysa-aristocrats.txt"),
            new Starter("Chulane Bounce", "commander", "commander-chulane-bounce.txt"),
            new Starter("Kenrith Group Hug", "commander", "commander-kenrith.txt"),
            new Starter("Animar Creatures", "commander", "commander-animar.txt"),
            new Starter("Talrand Spellslinger", "commander", "commander-talrand.txt"),
            new Starter("Light-Paws Auras", "commander", "commander-light-paws.txt"),
            new Starter("Kinnan cEDH", "commander", "commander-kinnan-cedh.txt"),
            new Starter("Standard Mono-Red Aggro", "standard", "standard-mono-red-aggro.txt"),
            new Starter("Standard Azorius Fliers", "standard", "standard-azorius-fliers.txt"),
            new Starter("Standard Golgari Midrange", "standard", "standard-golgari-midrange.txt"),
            new Starter("Standard Izzet Spells", "standard", "standard-izzet-spells.txt"),
            new Starter("Pioneer Black Midrange", "pioneer", "pioneer-black-midrange.txt"),
            new Starter("Pioneer Gruul Aggro", "pioneer", "pioneer-gruul-aggro.txt"),
            new Starter("Pioneer Azorius Control", "pioneer", "pioneer-azorius-control.txt"),
            new Starter("Modern Burn", "modern", "modern-burn.txt"),
            new Starter("Modern Elves", "modern", "modern-elves.txt"),
            new Starter("Modern Murktide Tempo", "modern", "modern-murktide.txt"),
            new Starter("Pauper Red Burn", "pauper", "pauper-red-burn.txt"),
            new Starter("Pauper Blue Control", "pauper", "pauper-blue-control.txt"),
            new Starter("Pauper Golgari Rats", "pauper", "pauper-golgari-rats.txt"),
            new Starter("Casual Gruul Stompy", "casual", "casual-gruul-stompy.txt"),
            new Starter("Casual Azorius Spells", "casual", "casual-azorius-spells.txt"));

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

    /** The starter decks a bot may play at a table of this format, in list order. Empty until they exist. */
    public List<DeckRecord> decksFor(String format) {
        AuthPrincipal owner = systemUsers.ensure(OWNER_NAME, OWNER_EMAIL);
        List<DeckRecord> owned = decks.forUser(owner.id());
        return STARTERS.stream()
                .filter(starter -> starter.format().equalsIgnoreCase(format))
                .flatMap(starter -> owned.stream().filter(deck -> deck.name().equals(starter.name())))
                .toList();
    }

    /** The bots' own account, which owns their starter decks and the copies tuned for a table. */
    public AuthPrincipal owner() {
        return systemUsers.ensure(OWNER_NAME, OWNER_EMAIL);
    }

    /** A deck the bots already own by this name, such as a starter tuned to the same limits before. */
    public Optional<DeckRecord> ownedNamed(String name) {
        return decks.forUser(owner().id()).stream().filter(deck -> deck.name().equals(name)).findFirst();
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
