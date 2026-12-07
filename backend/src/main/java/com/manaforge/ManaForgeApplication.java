package com.manaforge;

import com.manaforge.config.ManaForgeProperties;
import java.util.Arrays;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootConfiguration
@EnableAutoConfiguration
@ComponentScan
@EnableConfigurationProperties(ManaForgeProperties.class)
@EnableScheduling
public class ManaForgeApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(ManaForgeApplication.class);
        if (importOnly(args)) {
            app.setWebApplicationType(WebApplicationType.NONE);
        }
        app.run(args);
    }

    private static boolean importOnly(String[] args) {
        return "true".equalsIgnoreCase(System.getenv("MANAFORGE_CATALOG_IMPORT_ONLY"))
                || Arrays.asList(args).contains("--manaforge.catalog.import-only=true");
    }
}
