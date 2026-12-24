package com.manaforge.decks;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.auth.SystemUsers;
import com.manaforge.cards.CardRepository;
import com.manaforge.decks.DeckRequests.ImportDeckRequest;
import com.manaforge.decks.DeckRequests.UpdateDeckRequest;
import com.manaforge.engine.api.EngineCatalog;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Comparator;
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
            // generated: tools/starter-decks/generate.mjs writes these; do not edit by hand
            new Starter("Commander Star Trek Federation", "commander", "commander-star-trek-federation.txt"),
            new Starter("Commander Star Trek Klingons", "commander", "commander-star-trek-klingons.txt"),
            new Starter("Commander Star Trek Science", "commander", "commander-star-trek-science.txt"),
            new Starter("Commander Hobbit Shire", "commander", "commander-hobbit-shire.txt"),
            new Starter("Commander Hobbit Erebor Dwarves", "commander", "commander-hobbit-erebor-dwarves.txt"),
            new Starter("Commander Hobbit Wizards", "commander", "commander-hobbit-wizards.txt"),
            new Starter("Commander Super Hero Avengers", "commander", "commander-super-hero-avengers.txt"),
            new Starter("Commander Super Hero X-Men", "commander", "commander-super-hero-x-men.txt"),
            new Starter("Commander Spider-Man Web", "commander", "commander-spider-man-web.txt"),
            new Starter("Commander Ninja Turtles", "commander", "commander-ninja-turtles.txt"),
            new Starter("Commander Avatar Benders", "commander", "commander-avatar-benders.txt"),
            new Starter("Standard Boros Aggro", "standard", "standard-boros-aggro.txt"),
            new Starter("Standard Dimir Control", "standard", "standard-dimir-control.txt"),
            new Starter("Standard Selesnya Tokens", "standard", "standard-selesnya-tokens.txt"),
            new Starter("Standard Simic Ramp", "standard", "standard-simic-ramp.txt"),
            new Starter("Standard Rakdos Sacrifice", "standard", "standard-rakdos-sacrifice.txt"),
            new Starter("Standard Naya Midrange", "standard", "standard-naya-midrange.txt"),
            new Starter("Standard Orzhov Lifegain", "standard", "standard-orzhov-lifegain.txt"),
            new Starter("Standard Abzan Auras", "standard", "standard-abzan-auras.txt"),
            new Starter("Standard Mono-White Equipment", "standard", "standard-mono-white-equipment.txt"),
            new Starter("Standard Mono-Blue Tempo", "standard", "standard-mono-blue-tempo.txt"),
            new Starter("Standard Mono-Black Removal", "standard", "standard-mono-black-removal.txt"),
            new Starter("Standard Mono-Green Stompy", "standard", "standard-mono-green-stompy.txt"),
            new Starter("Standard Temur Energy", "standard", "standard-temur-energy.txt"),
            new Starter("Standard Jund Graveyard", "standard", "standard-jund-graveyard.txt"),
            new Starter("Standard Star Trek Federation", "standard", "standard-star-trek-federation.txt"),
            new Starter("Standard Hobbit Company", "standard", "standard-hobbit-company.txt"),
            new Starter("Standard Marvel Heroes", "standard", "standard-marvel-heroes.txt"),
            new Starter("Standard Izzet Prowess", "standard", "standard-izzet-prowess.txt"),
            new Starter("Pioneer Mono-Red Prowess", "pioneer", "pioneer-mono-red-prowess.txt"),
            new Starter("Pioneer Esper Control", "pioneer", "pioneer-esper-control.txt"),
            new Starter("Pioneer Golgari Value", "pioneer", "pioneer-golgari-value.txt"),
            new Starter("Pioneer Simic Flash", "pioneer", "pioneer-simic-flash.txt"),
            new Starter("Pioneer Boros Tokens", "pioneer", "pioneer-boros-tokens.txt"),
            new Starter("Pioneer Rakdos Lifegain", "pioneer", "pioneer-rakdos-lifegain.txt"),
            new Starter("Pioneer Orzhov Auras", "pioneer", "pioneer-orzhov-auras.txt"),
            new Starter("Pioneer Dimir Mill", "pioneer", "pioneer-dimir-mill.txt"),
            new Starter("Pioneer Mono-Green Ramp", "pioneer", "pioneer-mono-green-ramp.txt"),
            new Starter("Pioneer Selesnya Enchantments", "pioneer", "pioneer-selesnya-enchantments.txt"),
            new Starter("Pioneer Mono-Blue Flyers", "pioneer", "pioneer-mono-blue-flyers.txt"),
            new Starter("Pioneer Naya Midrange", "pioneer", "pioneer-naya-midrange.txt"),
            new Starter("Pioneer Jund Sacrifice", "pioneer", "pioneer-jund-sacrifice.txt"),
            new Starter("Pioneer Star Trek Federation", "pioneer", "pioneer-star-trek-federation.txt"),
            new Starter("Pioneer Hobbit Company", "pioneer", "pioneer-hobbit-company.txt"),
            new Starter("Pioneer Marvel Heroes", "pioneer", "pioneer-marvel-heroes.txt"),
            new Starter("Pioneer Azorius Fliers", "pioneer", "pioneer-azorius-fliers.txt"),
            new Starter("Modern Izzet Prowess", "modern", "modern-izzet-prowess.txt"),
            new Starter("Modern Jeskai Control", "modern", "modern-jeskai-control.txt"),
            new Starter("Modern Amulet Titan", "modern", "modern-amulet-titan.txt"),
            new Starter("Modern Infect", "modern", "modern-infect.txt"),
            new Starter("Modern Living End", "modern", "modern-living-end.txt"),
            new Starter("Modern Hardened Scales", "modern", "modern-hardened-scales.txt"),
            new Starter("Modern Dredge", "modern", "modern-dredge.txt"),
            new Starter("Modern Tron", "modern", "modern-tron.txt"),
            new Starter("Modern Boros Heroic", "modern", "modern-boros-heroic.txt"),
            new Starter("Modern Gruul Aggro", "modern", "modern-gruul-aggro.txt"),
            new Starter("Modern Golgari Midrange", "modern", "modern-golgari-midrange.txt"),
            new Starter("Modern Azorius Control", "modern", "modern-azorius-control.txt"),
            new Starter("Modern Rakdos Sacrifice", "modern", "modern-rakdos-sacrifice.txt"),
            new Starter("Modern Lord of the Rings Hobbit", "modern", "modern-lord-of-the-rings-hobbit.txt"),
            new Starter("Modern Mono-White Weenie", "modern", "modern-mono-white-weenie.txt"),
            new Starter("Modern Mono-Blue Delver", "modern", "modern-mono-blue-delver.txt"),
            new Starter("Modern Bant Ramp", "modern", "modern-bant-ramp.txt"),
            new Starter("Pauper Mono-Black Control", "pauper", "pauper-mono-black-control.txt"),
            new Starter("Pauper Azorius Fliers", "pauper", "pauper-azorius-fliers.txt"),
            new Starter("Pauper Izzet Spells", "pauper", "pauper-izzet-spells.txt"),
            new Starter("Pauper Boros Aggro", "pauper", "pauper-boros-aggro.txt"),
            new Starter("Pauper Mono-Green Stompy", "pauper", "pauper-mono-green-stompy.txt"),
            new Starter("Pauper Orzhov Auras", "pauper", "pauper-orzhov-auras.txt"),
            new Starter("Pauper Simic Madness", "pauper", "pauper-simic-madness.txt"),
            new Starter("Pauper Dimir Rogues", "pauper", "pauper-dimir-rogues.txt"),
            new Starter("Pauper Selesnya Tokens", "pauper", "pauper-selesnya-tokens.txt"),
            new Starter("Pauper Gruul Ramp", "pauper", "pauper-gruul-ramp.txt"),
            new Starter("Pauper Elves", "pauper", "pauper-elves.txt"),
            new Starter("Pauper Goblins", "pauper", "pauper-goblins.txt"),
            new Starter("Pauper Zombies", "pauper", "pauper-zombies.txt"),
            new Starter("Pauper Vampires", "pauper", "pauper-vampires.txt"),
            new Starter("Pauper Spirits", "pauper", "pauper-spirits.txt"),
            new Starter("Pauper Wizards", "pauper", "pauper-wizards.txt"),
            new Starter("Pauper Knights", "pauper", "pauper-knights.txt"),
            new Starter("Casual Star Trek Borg", "casual", "casual-star-trek-borg.txt"),
            new Starter("Casual Star Trek Klingons", "casual", "casual-star-trek-klingons.txt"),
            new Starter("Casual Super Hero Avengers", "casual", "casual-super-hero-avengers.txt"),
            new Starter("Casual Super Hero X-Men", "casual", "casual-super-hero-x-men.txt"),
            new Starter("Casual Spider-Man Web", "casual", "casual-spider-man-web.txt"),
            new Starter("Casual Hobbit Shire", "casual", "casual-hobbit-shire.txt"),
            new Starter("Casual Hobbit Erebor", "casual", "casual-hobbit-erebor.txt"),
            new Starter("Casual Hobbit Wizards", "casual", "casual-hobbit-wizards.txt"),
            new Starter("Casual Ninja Turtles", "casual", "casual-ninja-turtles.txt"),
            new Starter("Casual Avatar Benders", "casual", "casual-avatar-benders.txt"),
            new Starter("Casual Mono-Blue Tempo", "casual", "casual-mono-blue-tempo.txt"),
            new Starter("Casual Mono-Red Burn", "casual", "casual-mono-red-burn.txt"),
            new Starter("Casual Mono-Green Ramp", "casual", "casual-mono-green-ramp.txt"),
            new Starter("Casual Mono-Black Sacrifice", "casual", "casual-mono-black-sacrifice.txt"),
            new Starter("Casual White Weenie", "casual", "casual-white-weenie.txt"),
            new Starter("Casual Storm Combo", "casual", "casual-storm-combo.txt"),
            new Starter("Casual Tokens", "casual", "casual-tokens.txt"),
            // end of the generated starters
            // Meta decks copied from published results: magic.gg Metagame Mentor (Standard, Sept 2026) and MTGTop8 (Pioneer, Modern, Pauper, 5 Dec 2026).
            new Starter("Standard Mono-Green Landfall", "standard", "standard-mono-green-landfall.txt"),
            new Starter("Standard Dimir Midrange", "standard", "standard-dimir-midrange.txt"),
            new Starter("Standard Izzet Spellementals", "standard", "standard-izzet-spellementals.txt"),
            new Starter("Standard Selesnya Landfall", "standard", "standard-selesnya-landfall.txt"),
            new Starter("Standard Azorius Momo", "standard", "standard-azorius-momo.txt"),
            new Starter("Standard Four-Color Control", "standard", "standard-four-color-control.txt"),
            new Starter("Standard Mardu Discard", "standard", "standard-mardu-discard.txt"),
            new Starter("Standard Dimir Excruciator", "standard", "standard-dimir-excruciator.txt"),
            new Starter("Standard Azorius Artifacts", "standard", "standard-azorius-artifacts.txt"),
            new Starter("Standard Mono-Black Aggro", "standard", "standard-mono-black-aggro.txt"),
            new Starter("Pioneer Jund Biotech Sacrifice", "pioneer", "pioneer-jund-biotech-sacrifice.txt"),
            new Starter("Pioneer Weenie White", "pioneer", "pioneer-weenie-white.txt"),
            new Starter("Pioneer Izzet Control", "pioneer", "pioneer-izzet-control.txt"),
            new Starter("Pioneer Golgari Control", "pioneer", "pioneer-golgari-control.txt"),
            new Starter("Pioneer UR Aggro", "pioneer", "pioneer-ur-aggro.txt"),
            new Starter("Pioneer Azorius Tempo", "pioneer", "pioneer-azorius-tempo.txt"),
            new Starter("Modern Dimir Control", "modern", "modern-dimir-control.txt"),
            new Starter("Modern 5c Domain Aggro", "modern", "modern-5c-domain-aggro.txt"),
            new Starter("Modern Esper Blink", "modern", "modern-esper-blink.txt"),
            new Starter("Modern Amulet Titan Scapeshift", "modern", "modern-amulet-titan-scapeshift.txt"),
            new Starter("Modern Cascade Crash", "modern", "modern-cascade-crash.txt"),
            new Starter("Modern Rakdos Delirium", "modern", "modern-rakdos-delirium.txt"),
            new Starter("Pauper Red Deck Wins", "pauper", "pauper-red-deck-wins.txt"),
            new Starter("Pauper Orzhov Aggro", "pauper", "pauper-orzhov-aggro.txt"),
            new Starter("Pauper Esper Affinity", "pauper", "pauper-esper-affinity.txt"),
            new Starter("Pauper Urzatron", "pauper", "pauper-urzatron.txt"),
            new Starter("Pauper Weenie White", "pauper", "pauper-weenie-white.txt"),
            new Starter("Pauper Snow Jeskai Ephemerate", "pauper", "pauper-snow-jeskai-ephemerate.txt"),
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
            // BEGIN EDHREC starters (tools/starter-decks/edhrec.mjs)
            new Starter("Commander Y'shtola, Night's Blessed (EDHREC average)", "commander", "commander-edhrec-yshtola-nights-blessed.txt"),
            new Starter("Commander Teval, the Balanced Scale (EDHREC average)", "commander", "commander-edhrec-teval-the-balanced-scale.txt"),
            new Starter("Commander Sauron, the Dark Lord (EDHREC average)", "commander", "commander-edhrec-sauron-the-dark-lord.txt"),
            new Starter("Commander Fire Lord Azula (EDHREC average)", "commander", "commander-edhrec-fire-lord-azula.txt"),
            new Starter("Commander Pantlaza, Sun-Favored (EDHREC average)", "commander", "commander-edhrec-pantlaza-sun-favored.txt"),
            new Starter("Commander Ms. Bumbleflower (EDHREC average)", "commander", "commander-edhrec-ms-bumbleflower.txt"),
            new Starter("Commander Toph, the First Metalbender (EDHREC average)", "commander", "commander-edhrec-toph-the-first-metalbender.txt"),
            new Starter("Commander Hearthhull, the Worldseed (EDHREC average)", "commander", "commander-edhrec-hearthhull-the-worldseed.txt"),
            new Starter("Commander The Wise Mothman (EDHREC average)", "commander", "commander-edhrec-the-wise-mothman.txt"),
            new Starter("Commander Jodah, the Unifier (EDHREC average)", "commander", "commander-edhrec-jodah-the-unifier.txt"),
            new Starter("Commander Kefka, Court Mage (EDHREC average)", "commander", "commander-edhrec-kefka-court-mage.txt"),
            new Starter("Commander Sephiroth, Fabled SOLDIER (EDHREC average)", "commander", "commander-edhrec-sephiroth-fabled-soldier.txt"),
            new Starter("Commander Nekusar, the Mindrazer (EDHREC average)", "commander", "commander-edhrec-nekusar-the-mindrazer.txt"),
            new Starter("Commander Baylen, the Haymaker (EDHREC average)", "commander", "commander-edhrec-baylen-the-haymaker.txt"),
            new Starter("Commander Ashling, the Limitless (EDHREC average)", "commander", "commander-edhrec-ashling-the-limitless.txt"),
            new Starter("Commander Valgavoth, Harrower of Souls (EDHREC average)", "commander", "commander-edhrec-valgavoth-harrower-of-souls.txt"),
            new Starter("Commander Miirym, Sentinel Wyrm (EDHREC average)", "commander", "commander-edhrec-miirym-sentinel-wyrm.txt"),
            new Starter("Commander Chatterfang, Squirrel General (EDHREC average)", "commander", "commander-edhrec-chatterfang-squirrel-general.txt"),
            new Starter("Commander Ulalek, Fused Atrocity (EDHREC average)", "commander", "commander-edhrec-ulalek-fused-atrocity.txt"),
            new Starter("Commander Bello, Bard of the Brambles (EDHREC average)", "commander", "commander-edhrec-bello-bard-of-the-brambles.txt"),
            new Starter("Commander Esika, God of the Tree (EDHREC average)", "commander", "commander-edhrec-esika-god-of-the-tree.txt"),
            new Starter("Commander Hakbal of the Surging Soul (EDHREC average)", "commander", "commander-edhrec-hakbal-of-the-surging-soul.txt"),
            new Starter("Commander Maralen, Fae Ascendant (EDHREC average)", "commander", "commander-edhrec-maralen-fae-ascendant.txt"),
            new Starter("Commander Urza, Lord High Artificer (EDHREC average)", "commander", "commander-edhrec-urza-lord-high-artificer.txt"),
            new Starter("Commander Gishath, Sun's Avatar (EDHREC average)", "commander", "commander-edhrec-gishath-suns-avatar.txt"),
            new Starter("Commander Aragorn, the Uniter (EDHREC average)", "commander", "commander-edhrec-aragorn-the-uniter.txt"),
            new Starter("Commander Queen Marchesa (EDHREC average)", "commander", "commander-edhrec-queen-marchesa.txt"),
            new Starter("Commander Oloro, Ageless Ascetic (EDHREC average)", "commander", "commander-edhrec-oloro-ageless-ascetic.txt"),
            // END EDHREC starters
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
        // Filling a new database takes minutes: what "Play now" gives a newcomer comes first.
        List<Starter> newcomersFirst = STARTERS.stream()
                .sorted(Comparator.comparing(starter -> !FIRST_DECKS.contains(starter.name())))
                .toList();
        for (Starter starter : newcomersFirst) {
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

    /** Straightforward decks for someone who has none yet: creatures and burn, nothing to combine or to count. */
    private static final List<String> FIRST_DECKS = List.of(
            "Casual Mono-Red Burn", "Casual Mono-Green Ramp", "Casual White Weenie", "Casual Tokens");

    /** The ready decks for someone who has none, or any casual starter while those do not exist. */
    public List<DeckRecord> firstDecks() {
        List<DeckRecord> casual = decksFor(DeckFormats.CASUAL);
        List<DeckRecord> first = casual.stream().filter(deck -> FIRST_DECKS.contains(deck.name())).toList();
        return first.isEmpty() ? casual : first;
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
