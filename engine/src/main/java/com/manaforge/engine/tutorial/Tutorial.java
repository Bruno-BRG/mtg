package com.manaforge.engine.tutorial;

import com.manaforge.engine.api.EngineTypes.BotLevel;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.SeatSpec;

import java.util.List;

/**
 * The first match of someone who never played: a real game against the easy bot, with two plain one-colour decks and
 * always the same deal, so the opening hand and the first draws have what the lessons on the table talk about. The
 * lessons themselves are the page's; the game knows nothing of them.
 */
public final class Tutorial {

    /** The table format that marks a tutorial. Nobody can create a table with it. */
    public static final String FORMAT = "tutorial";
    public static final String TABLE_NAME = "Learn to play";
    public static final String BOT_NAME = "Sparring partner";
    public static final int STARTING_LIFE = 20;
    /** Deals the player lands, early creatures and Giant Growth. TutorialTest holds what the lessons need of it. */
    public static final long SEED = 2013L;

    private static final DeckSpec PLAYER = new DeckSpec("Forest friends", List.of(
            card("Forest", "M20", "278", 17),
            card("Grizzly Bears", "10E", "268", 4),
            card("Kalonian Tusker", "M14", "182", 4),
            card("Centaur Courser", "M20", "168", 4),
            card("Elvish Visionary", "ORI", "175", 2),
            card("Colossal Dreadmaw", "XLN", "180", 3),
            card("Craw Wurm", "M10", "173", 2),
            card("Giant Growth", "M14", "174", 4)),
            List.of());
    private static final DeckSpec BOT = new DeckSpec("Mountain folk", List.of(
            card("Mountain", "M14", "245", 27),
            card("Raging Goblin", "M10", "153", 5),
            card("Goblin Piker", "M12", "141", 5),
            card("Gray Ogre", "4ED", "200", 2),
            card("Hill Giant", "10E", "212", 1)),
            List.of());

    private Tutorial() {}

    /** The player's seat and the bot's. */
    public static List<SeatSpec> seats(String playerName) {
        return List.of(new SeatSpec(playerName, true, PLAYER), new SeatSpec(BOT_NAME, false, BOT, BotLevel.EASY));
    }

    /** Every card names its printing: the ones easiest to read, never a promo with another frame. */
    private static CardRef card(String name, String set, String number, int quantity) {
        return new CardRef(name, set, number, quantity);
    }
}
