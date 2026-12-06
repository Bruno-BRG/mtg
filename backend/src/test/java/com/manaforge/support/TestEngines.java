package com.manaforge.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/**
 * Fake engine beans for HTTP tests. The real Forge host is on the classpath, so these are primary:
 * they take the MatchEngine and EngineCatalog injection points and the real Forge beans stay inert.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestEngines {

    @Bean
    @Primary
    FakeMatchEngine fakeMatchEngine() {
        return new FakeMatchEngine();
    }

    @Bean
    @Primary
    FakeEngineCatalog fakeEngineCatalog() {
        return new FakeEngineCatalog();
    }

    @Bean
    @Primary
    FakePriceSource fakePriceSource() {
        return new FakePriceSource();
    }
}
