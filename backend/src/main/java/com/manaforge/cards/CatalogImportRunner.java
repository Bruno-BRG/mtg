package com.manaforge.cards;

import com.manaforge.config.ManaForgeProperties;
import java.nio.file.Path;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ApplicationContext;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/** Runs the SQLite import at startup when manaforge.catalog.import-sqlite is set. */
@Component
@Order(0)
class CatalogImportRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CatalogImportRunner.class);

    private final ManaForgeProperties properties;
    private final SqliteCatalogImporter importer;
    private final CardPrintingIndex index;
    private final ApplicationContext context;

    CatalogImportRunner(
            ManaForgeProperties properties,
            SqliteCatalogImporter importer,
            CardPrintingIndex index,
            ApplicationContext context) {
        this.properties = properties;
        this.importer = importer;
        this.index = index;
        this.context = context;
    }

    @Override
    public void run(ApplicationArguments args) {
        String source = properties.catalog().importSqlite();
        if (source == null || source.isBlank()) {
            return;
        }
        importer.importFile(Path.of(source));
        index.rebuild();
        if (properties.catalog().importOnly()) {
            log.info("Import-only run complete; exiting.");
            System.exit(SpringApplication.exit(context, () -> 0));
        }
    }
}
