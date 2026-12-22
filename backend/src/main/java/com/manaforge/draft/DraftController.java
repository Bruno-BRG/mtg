package com.manaforge.draft;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.draft.DraftViews.Build;
import com.manaforge.draft.DraftViews.BuildEnvelope;
import com.manaforge.draft.DraftViews.DraftEnvelope;
import com.manaforge.draft.DraftViews.DraftsEnvelope;
import com.manaforge.draft.DraftViews.SetsEnvelope;
import com.manaforge.draft.DraftViews.TableCreated;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Booster draft and sealed deck: a pod of people and bots, the packs, the decks, and the tables to play them at. */
@RestController
@RequestMapping("/api/drafts")
class DraftController {

    private final DraftService drafts;

    DraftController(DraftService drafts) {
        this.drafts = drafts;
    }

    @GetMapping("/sets")
    SetsEnvelope sets() {
        return new SetsEnvelope(drafts.sets());
    }

    @GetMapping
    DraftsEnvelope mine(@AuthenticationPrincipal AuthPrincipal principal) {
        return new DraftsEnvelope(drafts.mine(principal));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    DraftEnvelope create(@AuthenticationPrincipal AuthPrincipal principal, @RequestBody CreateRequest in) {
        return new DraftEnvelope(drafts.create(principal, in.kind(), in.set(), in.seats()));
    }

    @GetMapping("/{code}")
    DraftEnvelope show(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable String code) {
        return new DraftEnvelope(drafts.show(principal, code));
    }

    @PostMapping("/{code}/join")
    DraftEnvelope join(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable String code) {
        return new DraftEnvelope(drafts.join(principal, code));
    }

    @PostMapping("/{code}/leave")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void leave(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable String code) {
        drafts.leave(principal, code);
    }

    @PostMapping("/{code}/start")
    DraftEnvelope start(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable String code) {
        return new DraftEnvelope(drafts.start(principal, code));
    }

    @PostMapping("/{code}/picks")
    DraftEnvelope pick(
            @AuthenticationPrincipal AuthPrincipal principal, @PathVariable String code, @RequestBody PickRequest in) {
        return new DraftEnvelope(drafts.pick(principal, code, in.card(), in.taken()));
    }

    /** The deck a bot would build from the caller's pool. Nothing is saved. */
    @GetMapping("/{code}/build")
    BuildEnvelope suggest(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable String code) {
        return new BuildEnvelope(drafts.suggest(principal, code));
    }

    @PutMapping("/{code}/deck")
    DraftEnvelope saveDeck(
            @AuthenticationPrincipal AuthPrincipal principal, @PathVariable String code, @RequestBody DeckRequest in) {
        return new DraftEnvelope(drafts.saveDeck(principal, code, in.name(), new Build(in.main(), in.lands())));
    }

    @PostMapping("/{code}/tables")
    @ResponseStatus(HttpStatus.CREATED)
    TableCreated openTable(
            @AuthenticationPrincipal AuthPrincipal principal, @PathVariable String code, @RequestBody TableRequest in) {
        return new TableCreated(drafts.openTable(principal, code, in.seats(), in.level()));
    }

    /** kind is draft or sealed. seats counts the whole pod; the ones nobody joins go to bots. */
    record CreateRequest(String kind, String set, Integer seats) {}

    /** The place of the card in the pack, and how many cards the caller had, so a repeated request takes no second card. */
    record PickRequest(Integer card, Integer taken) {}

    /** The places in the pool of the cards in the deck, and how many of each basic land. */
    record DeckRequest(String name, List<Integer> main, Map<String, Integer> lands) {}

    /** The seats of the pod to play against, one to three. level is how its bots play. */
    record TableRequest(List<Integer> seats, String level) {}
}
