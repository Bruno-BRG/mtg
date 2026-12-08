package com.manaforge.tables;

import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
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

    private final Set<SseEmitter> subscribers = ConcurrentHashMap.newKeySet();

    /** A new stream. It stays open until the client leaves. */
    SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(-1L);
        Runnable drop = () -> subscribers.remove(emitter);
        emitter.onCompletion(drop);
        emitter.onTimeout(drop);
        emitter.onError(failure -> drop.run());
        subscribers.add(emitter);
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
        subscribers.forEach(emitter -> send(emitter, event));
    }

    /** A comment now and then keeps proxies from closing an idle stream, and drops streams whose client is gone. */
    @Scheduled(fixedDelayString = "PT15S")
    void keepalive() {
        subscribers.forEach(emitter -> send(emitter, SseEmitter.event().comment(" keepalive")));
    }

    private void send(SseEmitter emitter, SseEmitter.SseEventBuilder event) {
        try {
            emitter.send(event);
        } catch (IOException | RuntimeException ex) {
            subscribers.remove(emitter);
            emitter.completeWithError(ex);
        }
    }
}
