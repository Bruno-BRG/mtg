package com.manaforge.auth;

import com.manaforge.auth.AuthRequests.LoginRequest;
import com.manaforge.auth.AuthRequests.ProfileRequest;
import com.manaforge.auth.AuthRequests.RegisterRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class AuthController {

    private final AuthService auth;
    private final UserRepository users;
    private final SessionAuth session;

    AuthController(AuthService auth, UserRepository users, SessionAuth session) {
        this.auth = auth;
        this.users = users;
        this.session = session;
    }

    @GetMapping("/auth/me")
    UserEnvelope me(@AuthenticationPrincipal AuthPrincipal principal) {
        AppUser user = principal == null ? null : users.findById(principal.id()).orElse(null);
        return new UserEnvelope(user);
    }

    @PostMapping("/auth/register")
    ResponseEntity<UserEnvelope> register(
            @Valid @RequestBody RegisterRequest in, HttpServletRequest request, HttpServletResponse response) {
        Authentication authentication = auth.register(in);
        session.signIn(authentication, request, response);
        return ResponseEntity.status(HttpStatus.CREATED).body(userEnvelope(authentication));
    }

    @PostMapping("/auth/login")
    UserEnvelope login(@Valid @RequestBody LoginRequest in, HttpServletRequest request, HttpServletResponse response) {
        Authentication authentication = auth.attempt(in.email(), in.password());
        session.signIn(authentication, request, response);
        return userEnvelope(authentication);
    }

    @PatchMapping("/profile")
    UserEnvelope updateProfile(
            @AuthenticationPrincipal AuthPrincipal principal, @Valid @RequestBody ProfileRequest in) {
        return new UserEnvelope(auth.updateProfile(principal, in));
    }

    private UserEnvelope userEnvelope(Authentication authentication) {
        AuthPrincipal principal = (AuthPrincipal) authentication.getPrincipal();
        return new UserEnvelope(users.findById(principal.id()).orElseThrow());
    }

    record UserEnvelope(AppUser user) {}
}
