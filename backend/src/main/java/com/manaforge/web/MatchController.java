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
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArraySet;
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
    /** EventSource reconnects by itself; a stream does not need to outlive a match plus a long pause. */
    private static final long STREAM_TIMEOUT_MILLIS = Duration.ofMinutes(30).toMillis();
    /** A player's extra tabs on one table are closed oldest first, so one person cannot hold the server open. */
    private static final int MAX_STREAMS_PER_USER = 4;

    private final MatchService matches;
    private final MatchEngine engine;
    private final MatchEmotes emotes;
    /** Open match streams per caller per table, oldest first. */
    private final Map<String, CopyOnWriteArraySet<SseEmitter>> streams = new ConcurrentHashMap<>();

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
     * does the waiting. A spectator's stream ends when the host takes the watch link back.
     */
    @GetMapping("/stream")
    SseEmitter stream(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("code") String code,
            @RequestParam(name = "since", defaultValue = "0") long since) {
        SseEmitter emitter = new SseEmitter(STREAM_TIMEOUT_MILLIS);
        String key = code + ":" + principal.id();
        Runnable drop = () -> dropStream(key, emitter);
        emitter.onCompletion(drop);
        emitter.onTimeout(drop);
        emitter.onError(failure -> drop.run());
        openStream(key, emitter);
        Optional<MatchService.SeatedMatch> match = matches.followedMatch(principal, code);
        if (match.isEmpty()) {
            emitter.complete();
        } else {
            emotes.listen(match.get().matchId(), emitter);
            Thread.ofVirtual().start(() -> push(emitter, principal, code, match.get(), since));
        }
        return emitter;
    }

    /** Keeps at most four streams per caller per table, completing the oldest one when a fifth arrives. */
    private void openStream(String key, SseEmitter emitter) {
        List<SseEmitter> overflow = new ArrayList<>();
        streams.compute(key, (k, open) -> {
            CopyOnWriteArraySet<SseEmitter> set = open == null ? new CopyOnWriteArraySet<>() : open;
            set.add(emitter);
            while (set.size() > MAX_STREAMS_PER_USER) {
                SseEmitter oldest = set.iterator().next();
                set.remove(oldest);
                overflow.add(oldest);
            }
            return set;
        });
        // Completing outside the map's compute: the completion callback removes the emitter from this same entry.
        overflow.forEach(SseEmitter::complete);
    }

    private void dropStream(String key, SseEmitter emitter) {
        streams.computeIfPresent(key, (k, open) -> {
            open.remove(emitter);
            return open.isEmpty() ? null : open;
        });
    }

    private void push(
            SseEmitter emitter, AuthPrincipal principal, String code, MatchService.SeatedMatch match, long since) {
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
                if (match.seat() == MatchEngine.SPECTATOR) {
                    // Refuses, and so ends the stream, once the person may not watch any more.
                    matches.followedMatch(principal, code);
                }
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
