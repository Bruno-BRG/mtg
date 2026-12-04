package com.manaforge.engine;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/**
 * Forge calls commons-lang3 classes that the Spring Boot BOM does not pin. A missing one only fails when a
 * card reaches that code, so this checks the backend classpath at build time.
 */
class ForgeClasspathTest {

    @Test
    void forgeCommonsLang3ClassesResolveOnTheBackendClasspath() throws ClassNotFoundException {
        assertThat(Class.forName("org.apache.commons.lang3.Strings")).isNotNull();
    }
}
