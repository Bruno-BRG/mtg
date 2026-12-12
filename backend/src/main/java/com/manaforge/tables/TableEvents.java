package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import java.io.IOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArraySet;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Tells every open lobby page that a table changed, so the list and the ready room reload without a refresh. An event
 * carries only the table code: the page reloads through the normal endpoints, which decide what each person may see.
 * Nothing is replayed; a page that reconnects reloads once to catch up.
 */
@Component
class TableEvents {

    /** EventSource reconnects by itself, so a stream does not need to live forever, and a leaked one is dropped. */
    private static final long TIMEOUT_MILLIS = Duration.ofMinutes(30).toMillis();
    /** Extra tabs of one player are closed oldest first, so a person cannot hold the server's streams open. */
    private static final int MAX_STREAMS_PER_USER = 4;

    private final Map<String, CopyOnWriteArraySet<SseEmitter>> subscribers = new ConcurrentHashMap<>();
    private final Map<SseEmitter, String> owners = new ConcurrentHashMap<>();

    /** A new stream, for the signed-in player who opened it. */
    SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(TIMEOUT_MILLIS);
        Runnable drop = () -> drop(emitter);
        emitter.onCompletion(drop);
        emitter.onTimeout(drop);
        emitter.onError(failure -> drop.run());
        add(emitter);
        send(emitter, SseEmitter.event().comment("connected"));
        return emitter;
    }

    /** The table changed. Inside a transaction the event waits for the commit, so a reload sees the new state. */
    void changed(String code) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    publish(code);
                }
            });
        } else {
            publish(code);
        }
    }

    private void publish(String code) {
        SseEmitter.SseEventBuilder event =
                SseEmitter.event().name("table").data(Map.of("code", code), MediaType.APPLICATION_JSON);
        subscribers.values().forEach(open -> open.forEach(emitter -> send(emitter, event)));
    }

    /** A comment now and then keeps proxies from closing an idle stream, and drops streams whose client is gone. */
    @Scheduled(fixedDelayString = "PT15S")
    void keepalive() {
        subscribers.values().forEach(open -> open.forEach(emitter -> send(emitter, SseEmitter.event().comment(" keepalive"))));
    }

    private void add(SseEmitter emitter) {
        String key = userKey();
        owners.put(emitter, key);
        List<SseEmitter> overflow = new ArrayList<>();
        subscribers.compute(key, (k, open) -> {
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

    private void drop(SseEmitter emitter) {
        String key = owners.remove(emitter);
        if (key == null) {
            return;
        }
        subscribers.computeIfPresent(key, (k, open) -> {
            open.remove(emitter);
            return open.isEmpty() ? null : open;
        });
    }

    private static String userKey() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthPrincipal principal) {
            return Long.toString(principal.id());
        }
        return "anonymous";
    }

    private void send(SseEmitter emitter, SseEmitter.SseEventBuilder event) {
        try {
            emitter.send(event);
        } catch (IOException | RuntimeException ex) {
            drop(emitter);
            emitter.completeWithError(ex);
        }
    }
}
