package com.manaforge.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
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
    private final MobileSignIn mobileSignIn;

    GoogleOAuthSuccessHandler(UserRepository users, PasswordEncoder passwords, SessionAuth session,
            MobileSignIn mobileSignIn) {
        this.users = users;
        this.passwords = passwords;
        this.session = session;
        this.mobileSignIn = mobileSignIn;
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

        // Begun by ManaForge Mobile in the phone's browser: hand the sign-in back to the app instead.
        HttpSession browserSession = request.getSession(false);
        Object challenge = browserSession == null ? null : browserSession.getAttribute(MobileSignIn.CHALLENGE);
        if (challenge instanceof String mobileChallenge) {
            Object app = browserSession.getAttribute(MobileSignIn.APP);
            browserSession.removeAttribute(MobileSignIn.CHALLENGE);
            browserSession.removeAttribute(MobileSignIn.APP);
            backToApp(response, app instanceof String name ? name : MobileSignIn.FIRST_APP, mobileSignIn.issue(principal, mobileChallenge));
            return;
        }

        Authentication appAuth =
                UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
        session.signIn(appAuth, request, response);
        response.sendRedirect("/");
    }

    /**
     * A page that opens the app with the code. The intent link names the app's package, so Android gives the code to
     * ManaForge Mobile alone; the button is there for a browser that does not follow the link by itself.
     */
    private static void backToApp(HttpServletResponse response, String app, String code) throws IOException {
        String link = "intent://auth?code=" + code + "#Intent;scheme=manaforge;package=" + app + ";end";
        response.setStatus(200);
        response.setContentType("text/html;charset=UTF-8");
        response.setHeader("Cache-Control", "no-store");
        response.getWriter().write("""
                <!doctype html><html lang="en"><head><meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <title>ManaForge</title>
                <style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
                background:#0e0e10;color:#ededef;font:16px/1.5 system-ui,sans-serif;text-align:center}
                a{display:inline-block;margin-top:16px;padding:12px 20px;border-radius:10px;background:#d9b26a;
                color:#17120a;font-weight:700;text-decoration:none}</style></head>
                <body><main><p>Signed in with Google.</p><a href="%1$s">Back to ManaForge</a></main>
                <script>location.replace("%1$s")</script></body></html>
                """.formatted(link));
    }
}
