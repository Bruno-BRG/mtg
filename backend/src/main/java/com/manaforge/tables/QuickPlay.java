package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.decks.BotDecks;
import com.manaforge.decks.DeckRecord;
import com.manaforge.decks.DeckRepository;
import com.manaforge.decks.DeckService;
import com.manaforge.decks.DeckViews;
import com.manaforge.web.ApiException;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * A match against a bot in one step. The person plays the deck they sat down with last; else their own deck, the one
 * they changed last first; else, with no deck of their own, a ready one. A deck that could not start a match today
 * (deleted, made private, no longer legal, too few cards) is passed over.
 */
@Service
public class QuickPlay {

    /** How many decks of each kind are tried: checking one is Forge work, and the first nearly always fits. */
    private static final int TRIED = 10;

    private final TableRepository tables;
    private final TableService tableService;
    private final MatchService matches;
    private final DeckRepository decks;
    private final DeckService deckService;
    private final BotDecks botDecks;
    private final TableDecks tableDecks;

    QuickPlay(TableRepository tables, TableService tableService, MatchService matches, DeckRepository decks,
            DeckService deckService, BotDecks botDecks, TableDecks tableDecks) {
        this.tables = tables;
        this.tableService = tableService;
        this.matches = matches;
        this.decks = decks;
        this.deckService = deckService;
        this.botDecks = botDecks;
        this.tableDecks = tableDecks;
    }

    /** The deck the next start takes, or null while the ready decks do not exist. */
    DeckViews.Summary next(AuthPrincipal principal) {
        return pick(principal).map(deckService::summary).orElse(null);
    }

    /** Opens the table, seats the person and a bot, and starts the match. deckId is null for the deck next() names. */
    GameTable start(AuthPrincipal principal, Long deckId) {
        matches.requireReady();
        DeckRecord deck = deckId != null
                ? tableService.usableDeck(principal, deckId)
                : pick(principal).orElseThrow(() -> ApiException.of(HttpStatus.SERVICE_UNAVAILABLE,
                        "The ready decks are still being prepared. Try again in a minute."));
        GameTable table = tableService.createQuick(principal, deck);
        try {
            matches.start(principal, table.code());
        } catch (RuntimeException ex) {
            // Nobody asked for a table: one whose match did not start must not stay in the lobby.
            tableService.close(principal, table.code());
            throw ex;
        }
        return table;
    }

    private Optional<DeckRecord> pick(AuthPrincipal principal) {
        Stream<DeckRecord> last = tables.lastDecks(principal.id(), TRIED).stream()
                .flatMap(id -> decks.find(id).stream())
                .filter(deck -> deck.userId() == principal.id() || deck.isPublic());
        Stream<DeckRecord> own = decks.forUser(principal.id()).stream().limit(TRIED);
        return Stream.concat(last, own)
                .filter(deck -> tableDecks.botPlays(deck.format()) && matches.canStart(deck))
                .findFirst()
                .or(() -> ready(principal));
    }

    /** The same ready deck for the same person every time, so the page names the one the button takes. */
    private Optional<DeckRecord> ready(AuthPrincipal principal) {
        List<DeckRecord> first = botDecks.firstDecks();
        return first.isEmpty() ? Optional.empty()
                : Optional.of(first.get((int) Math.floorMod(principal.id(), (long) first.size())));
    }
}
