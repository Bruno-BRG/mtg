package com.manaforge.engine.internal;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Forge settings. resDir is the absolute path of the forge-gui folder (the one that contains res/cardsfolder).
 * revision is the pinned Forge commit reported in every MatchView.
 */
@ConfigurationProperties(prefix = "manaforge.forge")
public record ForgeProperties(String resDir, @DefaultValue("b1eebd8c") String revision) {}
