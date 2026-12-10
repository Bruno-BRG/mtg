package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.web.ApiException;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Quick emotes between the players of a match. A seated player sends one of a fixed set, never free text, and every
 * open match stream of that match gets it as an "emote" event with the sender's seat. Nothing is stored: an emote that
 * finds no open stream is gone. The engine never sees them.
 */
@Component
public class MatchEmotes {

    public static final List<String> EMOTES = List.of("hello", "nice", "thinking", "oops", "good_game");
    /** The least time between two emotes from one seat, so a player cannot flood the table. */
    static final long GAP_NANOS = 1_500_000_000L;

    private final MatchService matches;
    private final Map<String, Set<SseEmitter>> streams = new ConcurrentHashMap<>();
    private final Map<String, Long> lastSent = new ConcurrentHashMap<>();

    MatchEmotes(MatchService matches) {
        this.matches = matches;
    }

    /** A match stream that should hear the emotes of its match until it closes. */
    public void listen(String matchId, SseEmitter emitter) {
        streams.computeIfAbsent(matchId, id -> ConcurrentHashMap.newKeySet()).add(emitter);
        Runnable drop = () -> forget(matchId, emitter);
        emitter.onCompletion(drop);
        emitter.onTimeout(drop);
        emitter.onError(failure -> drop.run());
    }

    public void forget(String matchId, SseEmitter emitter) {
        streams.computeIfPresent(matchId, (id, open) -> {
            open.remove(emitter);
            if (!open.isEmpty()) {
                return open;
            }
            lastSent.keySet().removeIf(key -> key.startsWith(matchId + ":"));
            return null;
        });
    }

    /** Sends the caller's emote from their own seat to everyone watching the table's open match. */
    public void send(AuthPrincipal principal, String code, String emote) {
        if (!EMOTES.contains(emote)) {
            throw ApiException.invalid("emote", "Choose one of the table's emotes.");
        }
        MatchService.SeatedMatch match = matches.seatedMatch(principal, code)
                .orElseThrow(() -> ApiException.notFound("No match is open on this table."));
        long now = System.nanoTime();
        String key = match.matchId() + ":" + match.seat();
        boolean allowed = lastSent.compute(key, (k, last) -> last == null || now - last >= GAP_NANOS ? now : last) == now;
        if (!allowed) {
            throw ApiException.of(HttpStatus.TOO_MANY_REQUESTS, "Wait a moment before the next emote.");
        }
        SseEmitter.SseEventBuilder event = SseEmitter.event()
                .name("emote")
                .data(Map.of("seat", match.seat(), "emote", emote), MediaType.APPLICATION_JSON);
        for (SseEmitter emitter : streams.getOrDefault(match.matchId(), Set.of())) {
            try {
                emitter.send(event);
            } catch (IOException | RuntimeException ex) {
                forget(match.matchId(), emitter);
                emitter.completeWithError(ex);
            }
        }
    }
}
