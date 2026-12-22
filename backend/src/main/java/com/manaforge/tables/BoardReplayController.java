package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.engine.replay.BoardReplays;
import com.manaforge.tables.BoardReplayService.ReplayInfo;
import com.manaforge.tables.BoardReplayService.ShareLink;
import com.manaforge.tables.BoardReplayService.SharedReplay;
import java.util.Map;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** A finished match watched again on the table: a player's own, and one shared by link, which needs no account. */
@RestController
class BoardReplayController {

    private final BoardReplayService replays;

    BoardReplayController(BoardReplayService replays) {
        this.replays = replays;
    }

    @GetMapping("/api/matches/{matchId}/replay")
    ReplayInfo info(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("matchId") String matchId) {
        return replays.info(principal, matchId);
    }

    /** 202 with how far it is while the match is being played again, then the steps. */
    @GetMapping("/api/matches/{matchId}/replay/steps")
    ResponseEntity<?> steps(
            @AuthenticationPrincipal AuthPrincipal principal, @PathVariable("matchId") String matchId) {
        return answer(replays.board(principal, matchId));
    }

    @PostMapping("/api/matches/{matchId}/share")
    ShareLink share(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("matchId") String matchId) {
        return replays.share(principal, matchId);
    }

    @DeleteMapping("/api/matches/{matchId}/share")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unshare(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable("matchId") String matchId) {
        replays.unshare(principal, matchId);
    }

    @GetMapping("/api/replays/{token}")
    SharedReplay shared(@PathVariable("token") String token) {
        return replays.shared(token);
    }

    @GetMapping("/api/replays/{token}/steps")
    ResponseEntity<?> sharedSteps(@PathVariable("token") String token) {
        return answer(replays.sharedBoard(token));
    }

    private static ResponseEntity<?> answer(BoardReplays.Answer answer) {
        if (answer.json() == null) {
            return ResponseEntity.accepted()
                    .cacheControl(CacheControl.noStore())
                    .body(Map.of("percent", answer.percent()));
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_JSON)
                .body(answer.json());
    }
}
