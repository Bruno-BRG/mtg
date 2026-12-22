package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.tables.TableRequests.BotSeatRequest;
import com.manaforge.tables.TableRequests.CreateTableRequest;
import com.manaforge.tables.TableRequests.JoinTableRequest;
import com.manaforge.tables.TableRequests.SeatDeckRequest;
import com.manaforge.tables.TableRequests.TunePlanRequest;
import com.manaforge.tables.TableRequests.TuneSeatRequest;
import com.manaforge.tables.TableViews.TunedSeat;
import com.manaforge.decks.DeckTuner.TunePlan;
import com.manaforge.tables.TableRequests.UpdateTableRequest;
import com.manaforge.tables.TableViews.MatchEnvelope;
import com.manaforge.tables.TableViews.SeatsResponse;
import com.manaforge.tables.TableViews.TableDetail;
import com.manaforge.tables.TableViews.TableEnvelope;
import com.manaforge.tables.TableViews.TablesEnvelope;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/tables")
class TableController {

    private final TableService tables;
    private final MatchService matches;

    private final TableEvents events;

    TableController(TableService tables, MatchService matches, TableEvents events) {
        this.tables = tables;
        this.matches = matches;
        this.events = events;
    }

    /**
     * Server-sent events for the lobby: one "table" event with the table's code whenever a table is created, changed,
     * started or closed, and a keepalive comment every 15 seconds. The page reloads what it shows when one arrives.
     */
    @GetMapping("/stream")
    SseEmitter stream() {
        return events.subscribe();
    }

    @GetMapping
    TablesEnvelope index() {
        return new TablesEnvelope(tables.list());
    }

    @PostMapping
    ResponseEntity<TableEnvelope> store(
            @AuthenticationPrincipal AuthPrincipal principal, @Valid @RequestBody CreateTableRequest in) {
        return ResponseEntity.status(HttpStatus.CREATED).body(new TableEnvelope(tables.create(principal, in)));
    }

    @GetMapping("/{code}")
    TableDetail show(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("code") String code) {
        return tables.detail(principal, code);
    }

    @PatchMapping("/{code}")
    TableEnvelope update(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @Valid @RequestBody UpdateTableRequest in) {
        return new TableEnvelope(tables.update(principal, code, in));
    }

    /** Takes the first open seat of the table, for the person who opened the invite link. */
    @PostMapping("/{code}/join")
    TableDetail join(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @Valid @RequestBody JoinTableRequest in) {
        return tables.join(principal, code, in.inviteToken());
    }

    /** Lets the person who opened the table's link watch its matches, without a seat. */
    @PostMapping("/{code}/watch")
    TableDetail watch(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @Valid @RequestBody JoinTableRequest in) {
        return tables.watch(principal, code, in.inviteToken());
    }

    /** The host closes the table. It leaves the lobby list. */
    @PostMapping("/{code}/close")
    ResponseEntity<Void> close(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("code") String code) {
        tables.close(principal, code);
        return ResponseEntity.noContent().build();
    }

    /** The host makes a new invite link. */
    @PostMapping("/{code}/invite")
    TableDetail invite(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("code") String code) {
        return tables.rotateInvite(principal, code);
    }

    @PutMapping("/{code}/seats/{seat}/deck")
    SeatsResponse seatDeck(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @PathVariable("seat") int seat,
            @Valid @RequestBody SeatDeckRequest in) {
        return tables.setSeatDeck(principal, code, seat, in.deckId());
    }

    /** The swaps that would make a deck fit this table's limits. Nothing changes. */
    @PostMapping("/{code}/tune")
    TunePlan tunePlan(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @Valid @RequestBody TunePlanRequest in) {
        return tables.tunePlan(principal, code, in.deckId());
    }

    /** Saves the tuned copy of a deck as a new deck and seats it. */
    @PostMapping("/{code}/seats/{seat}/tune")
    ResponseEntity<TunedSeat> tuneSeat(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @PathVariable("seat") int seat,
            @Valid @RequestBody TuneSeatRequest in) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(tables.tuneSeat(principal, code, seat, in.deckId(), in.name()));
    }

    @PostMapping("/{code}/seats/{seat}/bot")
    SeatsResponse bot(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @PathVariable("seat") int seat,
            @Valid @RequestBody(required = false) BotSeatRequest in) {
        return tables.fillWithBot(principal, code, seat, in == null ? null : in.level());
    }

    @DeleteMapping("/{code}/seats/{seat}")
    SeatsResponse clear(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @PathVariable("seat") int seat) {
        return tables.clearSeat(principal, code, seat);
    }

    @PostMapping("/{code}/start")
    ResponseEntity<MatchEnvelope> start(
            @AuthenticationPrincipal AuthPrincipal principal, @PathVariable("code") String code) {
        MatchView view = matches.start(principal, code);
        return ResponseEntity.status(HttpStatus.CREATED).body(new MatchEnvelope(view));
    }
}
