package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.tables.MatchHistoryService.MatchReplay;
import com.manaforge.tables.TableViews.MatchHistoryEnvelope;
import com.manaforge.web.ApiException;
import java.nio.charset.StandardCharsets;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** A person's finished matches: the list, one match's log for replay, and that log as a file. */
@RestController
@RequestMapping("/api/matches")
class MatchHistoryController {

    private static final MediaType TEXT = new MediaType("text", "plain", StandardCharsets.UTF_8);

    private final MatchHistoryService history;

    MatchHistoryController(MatchHistoryService history) {
        this.history = history;
    }

    @GetMapping
    MatchHistoryEnvelope matches(@AuthenticationPrincipal AuthPrincipal principal) {
        return new MatchHistoryEnvelope(history.matches(principal));
    }

    @GetMapping("/{matchId}")
    MatchReplay replay(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("matchId") String matchId) {
        return history.replay(principal, matchId);
    }

    /** The log as a download: format txt is plain text, json is the same body as the replay. */
    @GetMapping("/{matchId}/export")
    ResponseEntity<?> export(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("matchId") String matchId,
            @RequestParam("format") String format) {
        if (!"txt".equals(format) && !"json".equals(format)) {
            throw ApiException.invalid("format", "Export the log as txt or json.");
        }
        MatchReplay replay = history.replay(principal, matchId);
        String disposition = "attachment; filename=\"manaforge-" + matchId + "." + format + "\"";
        if ("txt".equals(format)) {
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                    .contentType(TEXT)
                    .body(MatchHistoryService.text(replay));
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                .contentType(MediaType.APPLICATION_JSON)
                .body(replay);
    }
}
