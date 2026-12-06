package com.manaforge.tables;

import com.manaforge.cosmetics.CosmeticStyles;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Random;

/**
 * A bot that sits down takes a name and a sleeve of its own, so the bots at a table read as different players. Names
 * already used at the table are skipped while others remain.
 */
final class BotPersonas {

    static final List<String> NAMES = List.of(
            "Vex Ashwarden", "Mira Stormwhisper", "Old Thorne", "Korrin Ironvale", "Sable Nightbloom", "Tamsin Gale",
            "Brakka Cinderjaw", "Ilyra Moonwell", "Dovran Quill", "Grizz Mossback", "Nyssa Duskmantle", "Orrin Blackfen",
            "Pell the Wanderer", "Quenna Brightforge", "Rook Hollowmere", "Sefa Tidecaller", "Ulric Stonevein",
            "Wren Ashgrove", "Yara Emberveil", "Zeph Thornwick", "Halvard Frostmark", "Isolde Varn", "Jory Kettlewhistle",
            "Lune Starweaver", "Maelis Corvane", "Bram Oakenshade", "Cass Riftborn", "Delphine Saltmarsh", "Eskar Vale",
            "Fenna Coalbright");

    private static final Random RANDOM = new SecureRandom();

    record Persona(String name, String sleeve) {}

    private BotPersonas() {}

    /** A random persona whose name is not among those taken. */
    static Persona pick(Collection<String> taken) {
        List<String> free = new ArrayList<>(NAMES);
        free.removeAll(taken);
        List<String> from = free.isEmpty() ? NAMES : free;
        String name = from.get(RANDOM.nextInt(from.size()));
        List<String> sleeves = CosmeticStyles.sleeves();
        return new Persona(name, sleeves.get(RANDOM.nextInt(sleeves.size())));
    }
}
