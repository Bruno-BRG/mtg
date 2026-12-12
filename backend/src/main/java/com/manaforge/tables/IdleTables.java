package com.manaforge.tables;

import com.manaforge.config.ManaForgeProperties;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.engine.api.MatchJournal;
import com.manaforge.persistence.Times;
import java.time.Duration;
import java.time.LocalDateTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Closes tables nobody has used for a while, so forgotten tables leave the lobby. Activity is any seat or settings
 * change, a match start, a choice or a concession; each moves the table's updated_at. A match still open on an idle
 * table is abandoned, as when the host closes it.
 */
@Component
class IdleTables {

    private static final Logger log = LoggerFactory.getLogger(IdleTables.class);

    private final TableRepository tables;
    private final MatchJournal journal;
    private final MatchEngine engine;
    private final TransactionTemplate transactions;
    private final Duration idleClose;

    private final TableEvents events;

    IdleTables(TableRepository tables, MatchJournal journal, MatchEngine engine, TransactionTemplate transactions,
            ManaForgeProperties properties, TableEvents events) {
        this.events = events;
        this.tables = tables;
        this.journal = journal;
        this.engine = engine;
        this.transactions = transactions;
        this.idleClose = properties.tables().idleClose();
    }

    @Scheduled(initialDelayString = "PT1M", fixedDelayString = "PT5M")
    void sweep() {
        closeIdleBefore(Times.utcNow().minus(idleClose));
    }

    /** Closes every open table whose last activity came before the cutoff (UTC). Returns how many it closed. */
    int closeIdleBefore(LocalDateTime cutoff) {
        int closed = 0;
        for (GameTable table : tables.idleSince(cutoff)) {
            Boolean done = transactions.execute(status -> closeIfStillIdle(table.id(), cutoff));
            if (Boolean.TRUE.equals(done)) {
                closed++;
                log.info("Closed table {} after {} without activity", table.code(), idleClose);
            }
        }
        return closed;
    }

    /** Checks again under the table lock: someone may have acted since the list was read. */
    private boolean closeIfStillIdle(long tableId, LocalDateTime cutoff) {
        tables.lock(tableId);
        GameTable table = tables.findById(tableId).orElse(null);
        if (table == null || "closed".equals(table.status())
                || !Times.toUtc(table.updatedAt()).isBefore(cutoff)) {
            return false;
        }
        journal.findOpenByTable(table.code()).ifPresent(match -> {
            journal.setStatus(match.matchId(), "abandoned");
            // No one will touch the abandoned match again: end its thread and drop its Forge game now.
            engine.release(match.matchId());
        });
        tables.close(tableId);
        events.changed(table.code());
        return true;
    }
}
