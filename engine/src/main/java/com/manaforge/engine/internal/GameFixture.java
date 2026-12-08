package com.manaforge.engine.internal;

import forge.game.Game;

/**
 * Test seam for the prototype's non-deck path: arranges zones and the phase of a freshly created game, and the engine
 * then runs its main loop. Production matches never set one, so decks always start with Forge's own rules.
 */
@FunctionalInterface
interface GameFixture {

    void arrange(Game game);

    /**
     * Whether the seat is asked its own decisions (attacks, mana, targets) in this arranged game. A fixture that tests a
     * prompt the person owes sets this; the others leave Forge's own choices in place, as before.
     */
    default boolean asksPerson() {
        return false;
    }
}
