package com.manaforge.brawl;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.brawl.BrawlService.OpenedPacks;
import com.manaforge.brawl.BrawlService.PoolView;
import com.manaforge.decks.DeckViews.ImportResult;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Brawl mode: open packs, read the pool, and build a deck from it. */
@RestController
@RequestMapping("/api/brawl")
class BrawlController {

    private final BrawlService brawl;

    BrawlController(BrawlService brawl) {
        this.brawl = brawl;
    }

    @PostMapping("/packs")
    OpenedPacks openPacks(
            @AuthenticationPrincipal AuthPrincipal principal, @RequestBody(required = false) OpenRequest in) {
        return brawl.openPacks(principal, in == null ? null : in.count());
    }

    @GetMapping("/pool")
    PoolView pool(@AuthenticationPrincipal AuthPrincipal principal) {
        return brawl.pool(principal);
    }

    @PostMapping("/decks")
    ImportResult buildDeck(@AuthenticationPrincipal AuthPrincipal principal, @RequestBody BuildRequest in) {
        return brawl.buildDeck(principal, in.name(), in.commander());
    }

    /** How many packs to open; one when omitted. */
    record OpenRequest(Integer count) {}

    /** The name of the deck, and the legendary creature to command it (chosen from the pool when omitted). */
    record BuildRequest(String name, String commander) {}
}
