package com.manaforge.web;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.tables.MatchEmotes;
import com.manaforge.tables.MatchRequests.ChoiceRequest;
import com.manaforge.tables.MatchRequests.EmoteRequest;
import com.manaforge.tables.MatchService;
import com.manaforge.tables.TableViews.MatchEnvelope;
import com.manaforge.tables.TableViews.OptionsEnvelope;
import jakarta.validation.Valid;
import java.io.IOException;
import java.time.Duration;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/tables/{code}/match")
class MatchController {

    private static final Duration KEEPALIVE = Duration.ofSeconds(15);

    private final MatchService matches;
    private final MatchEngine engine;
    private final MatchEmotes emotes;

    MatchController(MatchService matches, MatchEngine engine, MatchEmotes emotes) {
        this.matches = matches;
        this.engine = engine;
        this.emotes = emotes;
    }

    @GetMapping
    MatchEnvelope current(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("code") String code) {
        return new MatchEnvelope(matches.current(principal, code));
    }

    @PostMapping("/choices")
    MatchEnvelope choose(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @Valid @RequestBody ChoiceRequest in) {
        return new MatchEnvelope(matches.choose(principal, code, in));
    }

    @PostMapping("/concede")
    MatchEnvelope concede(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("code") String code) {
        return new MatchEnvelope(matches.concede(principal, code));
    }

    /** A quick emote from the caller's seat to the other players. It reaches them on the match stream. */
    @PostMapping("/emotes")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void emote(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @Valid @RequestBody EmoteRequest in) {
        emotes.send(principal, code, in.emote());
    }

    /**
     * The pending prompt's options matching a card-name search. Only the seated caller may search, and the prompt id
     * must be the current one. An empty query returns the first options of the prompt.
     */
    @GetMapping("/options")
    OptionsEnvelope options(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @RequestParam(name = "prompt_id") long promptId,
            @RequestParam(name = "q", defaultValue = "") String query,
            @RequestParam(name = "limit", defaultValue = "50") int limit) {
        return new OptionsEnvelope(matches.options(principal, code, promptId, query, limit));
    }

    /**
     * Server-sent events: one "match" event per change in the host's view, an "emote" event for each emote a player
     * sends, and a keepalive comment every 15 seconds. The request never blocks the servlet thread; a virtual thread
     * does the waiting.
     */
    @GetMapping("/stream")
    SseEmitter stream(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @RequestParam(name = "since", defaultValue = "0") long since) {
        SseEmitter emitter = new SseEmitter(-1L);
        Optional<MatchService.SeatedMatch> match = matches.seatedMatch(principal, code);
        if (match.isEmpty()) {
            emitter.complete();
        } else {
            emotes.listen(match.get().matchId(), emitter);
            Thread.ofVirtual().start(() -> push(emitter, match.get(), since));
        }
        return emitter;
    }

    private void push(SseEmitter emitter, MatchService.SeatedMatch match, long since) {
        try {
            // The first write sends the response headers, so the client sees the stream open now, not after a keepalive.
            emitter.send(SseEmitter.event().comment("connected"));
            MatchView view = engine.view(match.matchId(), match.seat());
            long seen = view.frame();
            if (view.revision() > since) {
                emitter.send(matchEvent(view));
            }
            while (!ended(view)) {
                Optional<MatchView> next = engine.awaitChange(match.matchId(), match.seat(), seen, KEEPALIVE);
                if (next.isPresent()) {
                    view = next.get();
                    seen = view.frame();
                    emitter.send(matchEvent(view));
                } else {
                    emitter.send(SseEmitter.event().comment(" keepalive"));
                }
            }
            emitter.complete();
        } catch (IOException | RuntimeException ex) {
            emitter.completeWithError(ex);
        } finally {
            emotes.forget(match.matchId(), emitter);
        }
    }

    private static SseEmitter.SseEventBuilder matchEvent(MatchView view) {
        return SseEmitter.event().name("match").data(view, MediaType.APPLICATION_JSON);
    }

    private static boolean ended(MatchView view) {
        return view.finished() || "error".equals(view.status());
    }
}
