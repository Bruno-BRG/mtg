package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.tables.ProgressService.MatchProgress;
import com.manaforge.tables.ProgressService.Progress;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** A person's level, and what one match added to it. */
@RestController
class ProgressController {

    private final ProgressService progress;

    ProgressController(ProgressService progress) {
        this.progress = progress;
    }

    @GetMapping("/api/progress")
    Progress progress(@AuthenticationPrincipal AuthPrincipal principal) {
        return progress.of(principal);
    }

    @GetMapping("/api/matches/{matchId}/progress")
    MatchProgress match(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("matchId") String matchId) {
        return progress.of(principal, matchId);
    }
}
