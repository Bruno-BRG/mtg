package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.tables.TableRequests.CreateTableRequest;
import com.manaforge.tables.TableRequests.JoinTableRequest;
import com.manaforge.tables.TableRequests.SeatDeckRequest;
import com.manaforge.tables.TableRequests.SetBotLevelRequest;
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

@RestController
@RequestMapping("/api/tables")
class TableController {

    private final TableService tables;
    private final MatchService matches;

    TableController(TableService tables, MatchService matches) {
        this.tables = tables;
        this.matches = matches;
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

    @PostMapping("/{code}/seats/{seat}/bot")
    SeatsResponse bot(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @PathVariable("seat") int seat) {
        return tables.fillWithBot(principal, code, seat);
    }

    @DeleteMapping("/{code}/seats/{seat}")
    SeatsResponse clear(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @PathVariable("seat") int seat) {
        return tables.clearSeat(principal, code, seat);
    }

    /** The host sets how hard the Forge bot in a seat plays. */
    @PutMapping("/{code}/seats/{seat}/ai-level")
    SeatsResponse aiLevel(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @PathVariable("seat") int seat,
            @Valid @RequestBody SetBotLevelRequest in) {
        return tables.setBotLevel(principal, code, seat, in.aiLevel());
    }

    @PostMapping("/{code}/start")
    ResponseEntity<MatchEnvelope> start(
            @AuthenticationPrincipal AuthPrincipal principal, @PathVariable("code") String code) {
        MatchView view = matches.start(principal, code);
        return ResponseEntity.status(HttpStatus.CREATED).body(new MatchEnvelope(view));
    }
}
