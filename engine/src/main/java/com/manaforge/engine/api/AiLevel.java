package com.manaforge.engine.api;

import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;

/**
 * How hard a bot plays. Each level is one of the AI profiles Forge ships in forge-gui/res/ai, so a level is a choice
 * of tuning, not a separate AI. The key is the lower-case name the API uses.
 */
public enum AiLevel {
    BEGINNER("Reckless"),
    CASUAL("Cautious"),
    STANDARD("Default"),
    ADVANCED("Hard"),
    EXPERT("Hardest");

    private final String profile;

    AiLevel(String profile) {
        this.profile = profile;
    }

    /** The Forge profile file name, without the .ai extension. */
    public String profile() {
        return profile;
    }

    /** The name the API uses, such as "expert". */
    public String key() {
        return name().toLowerCase(Locale.ROOT);
    }

    /** The level with this API key, if there is one. */
    public static Optional<AiLevel> fromKey(String key) {
        return Arrays.stream(values()).filter(level -> level.key().equals(key)).findFirst();
    }
}
