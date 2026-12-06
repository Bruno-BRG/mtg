package com.manaforge.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Locale;
import java.util.UUID;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

/**
 * Signs in or auto-registers a user after Google OAuth2 succeeds, then issues the standard
 * ManaForge HTTP session + 30-day remember-me cookie and redirects to the app home.
 */
@Component
public class GoogleOAuthSuccessHandler implements AuthenticationSuccessHandler {

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final SessionAuth session;

    GoogleOAuthSuccessHandler(UserRepository users, PasswordEncoder passwords, SessionAuth session) {
        this.users = users;
        this.passwords = passwords;
        this.session = session;
    }

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request, HttpServletResponse response, Authentication authentication)
            throws IOException {
        OAuth2User oauthUser = (OAuth2User) authentication.getPrincipal();
        String rawEmail = oauthUser.getAttribute("email");
        if (rawEmail == null || rawEmail.isBlank()) {
            response.sendRedirect("/login?error=google_email");
            return;
        }
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        String rawName = oauthUser.getAttribute("name");
        String trimmedName = (rawName == null || rawName.isBlank()) ? email.split("@")[0] : rawName.trim();
        final String displayName = trimmedName.length() > 60 ? trimmedName.substring(0, 60) : trimmedName;

        AuthPrincipal principal = users.principalByEmail(email).orElseGet(() -> {
            String randomHash = passwords.encode(UUID.randomUUID().toString() + UUID.randomUUID());
            long id = users.create(displayName, email, randomHash, "lotus", "#d9b26a");
            return new AuthPrincipal(id, email, randomHash);
        });

        Authentication appAuth =
                UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
        session.signIn(appAuth, request, response);
        response.sendRedirect("/");
    }
}
