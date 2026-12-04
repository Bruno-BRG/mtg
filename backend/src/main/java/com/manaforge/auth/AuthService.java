package com.manaforge.auth;

import com.manaforge.auth.AuthRequests.ProfileRequest;
import com.manaforge.auth.AuthRequests.RegisterRequest;
import com.manaforge.cosmetics.CosmeticStyles;
import com.manaforge.web.ApiException;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private static final String DEFAULT_AVATAR_ICON = "dragon";
    private static final String DEFAULT_AVATAR_COLOR = "#d9b26a";

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final AuthenticationManager authenticationManager;

    AuthService(UserRepository users, PasswordEncoder passwords, AuthenticationManager authenticationManager) {
        this.users = users;
        this.passwords = passwords;
        this.authenticationManager = authenticationManager;
    }

    public Authentication register(RegisterRequest in) {
        String email = normalizeEmail(in.email());
        if (!in.password().equals(in.passwordConfirmation())) {
            throw ApiException.invalid("password", "The password confirmation does not match.");
        }
        if (users.emailTaken(email)) {
            throw ApiException.invalid("email", "The email has already been taken.");
        }
        String hash = passwords.encode(in.password());
        long id = users.create(in.name().strip(), email, hash, DEFAULT_AVATAR_ICON, DEFAULT_AVATAR_COLOR);
        AuthPrincipal principal = new AuthPrincipal(id, email, hash);
        return UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
    }

    /** Checks the password with Spring Security's password encoder (BCrypt, including Laravel's $2y$ hashes). */
    public Authentication attempt(String email, String password) {
        try {
            return authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(normalizeEmail(email), password));
        } catch (AuthenticationException ex) {
            throw ApiException.invalid("email", "These credentials do not match our records.");
        }
    }

    public AppUser updateProfile(AuthPrincipal principal, ProfileRequest in) {
        AppUser current = users.findById(principal.id())
                .orElseThrow(() -> ApiException.of(HttpStatus.UNAUTHORIZED, "Not signed in."));
        AppUser next = new AppUser(
                current.id(),
                text("name", in.name(), current.name()),
                current.email(),
                text("title", in.title(), current.title()),
                text("avatar_icon", in.avatarIcon(), current.avatarIcon()),
                text("avatar_color", in.avatarColor(), current.avatarColor()),
                in.defaultSleeve() == null ? current.defaultSleeve() : CosmeticStyles.sleeve("default_sleeve", in.defaultSleeve()),
                in.defaultPlaymat() == null ? current.defaultPlaymat() : CosmeticStyles.playmat("default_playmat", in.defaultPlaymat()),
                in.cardArtMode() == null ? current.cardArtMode() : in.cardArtMode(),
                current.createdAt(),
                current.updatedAt());
        users.updateProfile(principal.id(), next);
        return users.findById(principal.id()).orElse(next);
    }

    static String normalizeEmail(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    private static String text(String field, String value, String fallback) {
        if (value == null) {
            return fallback;
        }
        if (value.isBlank()) {
            throw ApiException.invalid(field, "This field cannot be empty.");
        }
        return value.strip();
    }
}
