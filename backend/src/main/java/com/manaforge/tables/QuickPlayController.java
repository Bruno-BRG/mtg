package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.decks.DeckViews;
import com.manaforge.tables.TableRequests.QuickPlayRequest;
import com.manaforge.tables.TableViews.TableEnvelope;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** "Play now": one request from the home page to the first hand against a bot. */
@RestController
@RequestMapping("/api/play")
class QuickPlayController {

    private final QuickPlay quickPlay;

    QuickPlayController(QuickPlay quickPlay) {
        this.quickPlay = quickPlay;
    }

    /** The deck the next "Play now" takes. Null while no deck is ready yet. */
    @GetMapping
    QuickPlayView show(@AuthenticationPrincipal AuthPrincipal principal) {
        return new QuickPlayView(quickPlay.next(principal));
    }

    /** Opens a table against a bot with its match already running. */
    @PostMapping
    ResponseEntity<TableEnvelope> start(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody(required = false) QuickPlayRequest in) {
        Long deckId = in == null ? null : in.deckId();
        return ResponseEntity.status(HttpStatus.CREATED).body(new TableEnvelope(quickPlay.start(principal, deckId)));
    }

    record QuickPlayView(DeckViews.Summary deck) {}
}
