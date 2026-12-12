package com.manaforge.prices;

import static org.assertj.core.api.Assertions.assertThat;

import com.manaforge.support.ApiTest;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

class CardPricesTest extends ApiTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private TransactionTemplate transactions;

    @Test
    void theRequestPathAnswersFromTheCacheAndRefreshesInTheBackground() {
        String card = "Cache Probe " + UUID.randomUUID();
        String key = card.toLowerCase(Locale.ROOT);
        AtomicInteger calls = new AtomicInteger();
        PriceSource source = names -> {
            calls.incrementAndGet();
            return names.stream().collect(Collectors.toMap(name -> name, name -> 2.5));
        };
        CardPrices prices = new CardPrices(jdbc, jdbcTemplate, transactions, source, true);

        Map<String, Double> cold = prices.usd(List.of(card));

        // The request got no price, so it did not wait for the source; the name was only queued.
        assertThat(cold).containsEntry(key, null);
        assertThat(prices.usd(List.of("Forest"))).containsEntry("forest", 0.0);

        prices.awaitRefresh();

        assertThat(calls).hasValue(1);
        assertThat(prices.usd(List.of(card))).containsEntry(key, 2.5);
        assertThat(prices.usd(List.of("Forest"))).containsEntry("forest", 0.0);
        assertThat(calls).hasValue(1);
    }
}
