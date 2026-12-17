package com.manaforge.decks;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.decks.DeckRequests.AddCardRequest;
import com.manaforge.decks.DeckRequests.CreateDeckRequest;
import com.manaforge.decks.DeckRequests.ImportDeckRequest;
import com.manaforge.decks.DeckRequests.UpdateCardRequest;
import com.manaforge.decks.DeckRequests.UpdateDeckRequest;
import com.manaforge.decks.DeckViews.CardEnvelope;
import com.manaforge.decks.DeckViews.Detail;
import com.manaforge.decks.DeckViews.DeckEnvelope;
import com.manaforge.decks.DeckViews.DecksEnvelope;
import com.manaforge.decks.DeckViews.ImportResult;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/decks")
class DeckController {

    private final DeckService decks;

    DeckController(DeckService decks) {
        this.decks = decks;
    }

    @GetMapping
    DecksEnvelope index(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestParam(name = "scope", required = false) String scope) {
        return new DecksEnvelope(decks.list(principal, scope));
    }

    @PostMapping
    ResponseEntity<DeckEnvelope> store(
            @AuthenticationPrincipal AuthPrincipal principal, @Valid @RequestBody CreateDeckRequest in) {
        return ResponseEntity.status(HttpStatus.CREATED).body(new DeckEnvelope(decks.create(principal, in)));
    }

    @PostMapping("/import")
    @ResponseStatus(HttpStatus.CREATED)
    ImportResult importDeck(
            @AuthenticationPrincipal AuthPrincipal principal, @Valid @RequestBody ImportDeckRequest in) {
        return decks.importDeck(principal, in);
    }

    @GetMapping("/{id}")
    Detail show(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("id") long id) {
        return decks.show(principal, id);
    }

    @GetMapping("/{id}/profile")
    DeckProfile profile(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("id") long id) {
        return decks.profile(principal, id);
    }

    /** A private copy of a deck the caller can see: their own or a public one. */
    @PostMapping("/{id}/copy")
    @ResponseStatus(HttpStatus.CREATED)
    DeckEnvelope copy(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("id") long id) {
        return new DeckEnvelope(decks.copy(principal, id));
    }

    @PatchMapping("/{id}")
    DeckEnvelope update(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("id") long id,
            @Valid @RequestBody UpdateDeckRequest in) {
        return new DeckEnvelope(decks.update(principal, id, in));
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> destroy(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("id") long id) {
        decks.delete(principal, id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/cards")
    ResponseEntity<CardEnvelope> addCard(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("id") long id,
            @Valid @RequestBody AddCardRequest in) {
        return ResponseEntity.status(HttpStatus.CREATED).body(new CardEnvelope(decks.addCard(principal, id, in)));
    }

    @PatchMapping("/{id}/cards/{deckCardId}")
    CardEnvelope updateCard(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("id") long id,
            @PathVariable("deckCardId") long deckCardId,
            @Valid @RequestBody UpdateCardRequest in) {
        return new CardEnvelope(decks.updateCard(principal, id, deckCardId, in));
    }

    @DeleteMapping("/{id}/cards/{deckCardId}")
    ResponseEntity<Void> deleteCard(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("id") long id,
            @PathVariable("deckCardId") long deckCardId) {
        decks.deleteCard(principal, id, deckCardId);
        return ResponseEntity.noContent().build();
    }
}
