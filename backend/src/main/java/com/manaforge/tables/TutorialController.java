package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.tables.TableViews.TableEnvelope;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** A first match for someone who never played: a fixed deal against the easy bot, with the lessons on the page. */
@RestController
@RequestMapping("/api/tutorial")
class TutorialController {

    private final MatchService matches;

    TutorialController(MatchService matches) {
        this.matches = matches;
    }

    /** Opens a new tutorial table with its match already running. One the person left open closes. */
    @PostMapping
    ResponseEntity<TableEnvelope> start(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED).body(new TableEnvelope(matches.startTutorial(principal)));
    }
}
