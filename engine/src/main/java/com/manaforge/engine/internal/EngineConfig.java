package com.manaforge.engine.internal;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;

/** Starts the Forge card database load once the application is up, so startup never waits for it. */
@Configuration
@EnableConfigurationProperties(ForgeProperties.class)
public class EngineConfig {

    private final ForgeRuntime runtime;

    EngineConfig(ForgeRuntime runtime) {
        this.runtime = runtime;
    }

    @EventListener(ApplicationReadyEvent.class)
    void loadCardDatabase() {
        runtime.start();
    }
}
