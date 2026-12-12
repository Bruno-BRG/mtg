package com.manaforge.engine.internal;

import forge.gui.GuiBase;
import forge.localinstance.properties.ForgePreferences.FPref;
import forge.model.FModel;
import forge.util.AITimeoutTracker;
import org.springframework.stereotype.Component;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * One-time Forge bootstrap for this JVM: the headless GUI, the preferences the engine needs, and the card database.
 * Forge keeps its state in statics, so the first start wins and later instances share its result.
 */
@Component
final class ForgeRuntime {

    private static final System.Logger LOG = System.getLogger(ForgeRuntime.class.getName());
    private static final AtomicBoolean STARTED = new AtomicBoolean();
    private static final CompletableFuture<Void> LOADED = new CompletableFuture<>();
    private static volatile String failureReason;
    private static volatile long loadNanos = -1;

    private final ForgeProperties properties;

    ForgeRuntime(ForgeProperties properties) {
        this.properties = properties;
    }

    /** Loads the card database on a background thread. Returns at once; later calls do nothing. */
    void start() {
        if (STARTED.compareAndSet(false, true)) {
            Thread.ofPlatform().name("forge-catalog").daemon(true).start(this::load);
        }
    }

    boolean ready() {
        return LOADED.isDone() && !LOADED.isCompletedExceptionally();
    }

    /** Why the card database could not load. Logged in full; never shown to players. */
    Optional<String> failure() {
        return Optional.ofNullable(failureReason);
    }

    OptionalLong loadMillis() {
        return loadNanos < 0 ? OptionalLong.empty() : OptionalLong.of(TimeUnit.NANOSECONDS.toMillis(loadNanos));
    }

    /** Waits for the load to finish, successfully or not. For tests and tools; never call it from Spring startup. */
    boolean awaitLoaded(Duration timeout) {
        try {
            LOADED.get(timeout.toMillis(), TimeUnit.MILLISECONDS);
            return true;
        } catch (java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException e) {
            return false;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    private void load() {
        long began = System.nanoTime();
        try {
            Path assets = assetDirectory();
            EngineLock.runExclusive(() -> {
                // Journal replay needs the bot to choose the same way every time, whatever the machine's speed.
                AITimeoutTracker.setFixedWork(true);
                GuiBase.setInterface(new HeadlessGui(assets + File.separator));
                FModel.initialize(null, preferences -> {
                    preferences.setPref(FPref.UI_LANGUAGE, "en-US");
                    // The Android app sets this: the phone boots faster and with a smaller heap. The server stays eager.
                    preferences.setPref(FPref.LOAD_CARD_SCRIPTS_LAZILY,
                            Boolean.getBoolean("manaforge.forge.lazyCards"));
                    preferences.setPref(FPref.DECKGEN_CARDBASED, false);
                    return null;
                });
            });
            loadNanos = System.nanoTime() - began;
            LOG.log(System.Logger.Level.INFO, "Forge card database loaded in {0} ms", TimeUnit.NANOSECONDS.toMillis(loadNanos));
            LOADED.complete(null);
        } catch (Throwable failure) {
            failureReason = failure.toString();
            LOG.log(System.Logger.Level.ERROR, "Forge card database failed to load", failure);
            LOADED.completeExceptionally(failure);
        }
    }

    private Path assetDirectory() {
        String dir = properties.resDir();
        if (dir == null || dir.isBlank()) {
            throw new IllegalStateException("manaforge.forge.res-dir is not set");
        }
        Path assets = Path.of(dir).toAbsolutePath().normalize();
        if (!Files.isDirectory(assets.resolve("res").resolve("cardsfolder"))) {
            throw new IllegalStateException("No Forge card scripts under " + assets.resolve("res"));
        }
        return assets;
    }
}
