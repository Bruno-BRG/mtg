package com.manaforge.engine.internal;

import forge.game.Game;

/**
 * Test seam for the prototype's non-deck path: arranges zones and the phase of a freshly created game, and the engine
 * then runs its main loop. Production matches never set one, so decks always start with Forge's own rules.
 */
@FunctionalInterface
interface GameFixture {

    void arrange(Game game);
}
