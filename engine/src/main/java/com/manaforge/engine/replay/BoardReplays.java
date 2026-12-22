package com.manaforge.engine.replay;

import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.engine.api.ReplayListener;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;

/**
 * Finished matches played again for the table, step by step, as each viewer saw them. A match is played again once, in
 * the background and one match at a time, and the newest results stay in memory; a viewer asks until theirs is ready.
 * Every viewer's steps are kept apart, so what one seat saw never travels with another's.
 */
public final class BoardReplays {

    /** How far a replay is: percent played, and its JSON once ready. failed says it cannot be played again. */
    public record Answer(int percent, byte[] json, boolean failed) {}

    /** The queue is full: too many matches are waiting to be played again. */
    public static final class Busy extends RuntimeException {}

    private static final int WAITING = 8;
    /** How long a match that could not be played again is remembered, so asking again does not run it again at once. */
    private static final long FAILURE_NANOS = TimeUnit.MINUTES.toNanos(5);

    private final MatchEngine engine;
    private final Function<Object, Map<?, ?>> tree;
    private final Function<Object, byte[]> write;
    private final ThreadPoolExecutor worker;
    private final Map<String, Job> jobs;

    /**
     * tree turns a view into plain maps, lists and scalars with the API's key names, and write turns such a tree into
     * JSON. kept is how many matches stay in memory.
     */
    public BoardReplays(MatchEngine engine, Function<Object, Map<?, ?>> tree, Function<Object, byte[]> write,
            int kept) {
        this.engine = engine;
        this.tree = tree;
        this.write = write;
        this.worker = new ThreadPoolExecutor(1, 1, 30, TimeUnit.SECONDS, new ArrayBlockingQueue<>(WAITING), work -> {
            var thread = new Thread(work, "board-replay");
            thread.setDaemon(true);
            return thread;
        });
        worker.allowCoreThreadTimeOut(true);
        this.jobs = new LinkedHashMap<>(16, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, Job> eldest) {
                return size() > Math.max(kept, WAITING + 2);
            }
        };
    }

    /** The match as the viewer (a seat, or the spectator) saw it. The first ask starts the work. */
    public Answer open(String matchId, int viewer) {
        Job job;
        synchronized (jobs) {
            job = jobs.get(matchId);
            if (job == null || job.stale()) {
                job = new Job(matchId);
                try {
                    worker.execute(job);
                } catch (RejectedExecutionException full) {
                    throw new Busy();
                }
                jobs.put(matchId, job);
            }
        }
        return job.answer(viewer);
    }

    private final class Job implements Runnable {

        private final String matchId;
        private volatile int percent;
        private volatile boolean failed;
        private volatile long failedAt;
        private volatile Map<Integer, byte[]> ready;

        Job(String matchId) {
            this.matchId = matchId;
        }

        boolean stale() {
            return failed && System.nanoTime() - failedAt > FAILURE_NANOS;
        }

        Answer answer(int viewer) {
            Map<Integer, byte[]> done = ready;
            byte[] steps = done == null ? null : done.get(viewer);
            return new Answer(percent, steps == null ? null : unzip(steps), failed || (done != null && steps == null));
        }

        @Override
        public void run() {
            var packers = new HashMap<Integer, StepPacker>();
            try {
                engine.replay(matchId, new ReplayListener() {
                    @Override
                    public void step(List<MatchView> views, int played, int total) {
                        for (MatchView view : views) {
                            packers.computeIfAbsent(view.seat(), seat -> new StepPacker()).add(timeless(view));
                        }
                        percent = total == 0 ? 99 : Math.min(99, played * 100 / total);
                    }

                    @Override
                    public void turnEnded(int turn, List<List<Integer>> chances) {
                        for (int seat = 0; seat < chances.size(); seat++) {
                            if (!chances.get(seat).isEmpty() && packers.containsKey(seat)) {
                                packers.get(seat).turnEnded(turn, chances.get(seat));
                            }
                        }
                    }
                });
                var done = new HashMap<Integer, byte[]>();
                packers.forEach((viewer, packer) -> done.put(viewer, zip(write.apply(packer.packed()))));
                percent = 100;
                ready = done;
            } catch (RuntimeException stopped) {
                failedAt = System.nanoTime();
                failed = true;
            }
        }

        /** The view without its counters, which change while the table stays the same. The page numbers the steps. */
        private Map<?, ?> timeless(MatchView view) {
            var step = new LinkedHashMap<Object, Object>(tree.apply(view));
            List.of("revision", "frame", "clock", "prompt", "waiting_seat").forEach(step::remove);
            return step;
        }
    }

    private static byte[] zip(byte[] json) {
        var out = new ByteArrayOutputStream();
        try (var gzip = new GZIPOutputStream(out)) {
            gzip.write(json);
        } catch (IOException impossible) {
            throw new UncheckedIOException(impossible);
        }
        return out.toByteArray();
    }

    private static byte[] unzip(byte[] zipped) {
        try (var gzip = new GZIPInputStream(new ByteArrayInputStream(zipped))) {
            // InputStream.readAllBytes is newer than the oldest Android the app runs on.
            var out = new ByteArrayOutputStream();
            var buffer = new byte[16384];
            for (int read; (read = gzip.read(buffer)) > 0; ) {
                out.write(buffer, 0, read);
            }
            return out.toByteArray();
        } catch (IOException impossible) {
            throw new UncheckedIOException(impossible);
        }
    }
}
