package com.manaforge.auth;

import com.manaforge.web.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The two ends of Google sign-in for ManaForge Mobile (see MobileSignIn). The phone's browser opens google, which
 * starts the usual Google sign-in; the app's web view opens finish with the code the browser handed back.
 */
@RestController
@RequestMapping("/api/auth/mobile")
class MobileAuthController {

    private final MobileSignIn signIns;
    private final SessionAuth session;
    private final ObjectProvider<ClientRegistrationRepository> oauthClients;

    MobileAuthController(MobileSignIn signIns, SessionAuth session,
            ObjectProvider<ClientRegistrationRepository> oauthClients) {
        this.signIns = signIns;
        this.session = session;
        this.oauthClients = oauthClients;
    }

    /**
     * Opened in the phone's browser: remembers that this sign-in is the app's, and which app's (com.manaforge.mobile up
     * to version 1.0.11, com.manaforge.app since), then signs in with Google.
     */
    @GetMapping("/google")
    void google(@RequestParam("challenge") String challenge,
            @RequestParam(name = "app", defaultValue = MobileSignIn.FIRST_APP) String app,
            HttpServletRequest request, HttpServletResponse response) {
        if (oauthClients.getIfAvailable() == null) {
            throw ApiException.notFound("Google sign-in is not set up on this server.");
        }
        if (!challenge.matches("[A-Za-z0-9_-]{43}")) {
            throw ApiException.of(org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                    "The challenge must be a SHA-256 in URL-safe base64.");
        }
        if (!MobileSignIn.APPS.contains(app)) {
            throw ApiException.of(org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Unknown app.");
        }
        request.getSession(true).setAttribute(MobileSignIn.CHALLENGE, challenge);
        request.getSession(true).setAttribute(MobileSignIn.APP, app);
        redirect(response, "/oauth2/authorization/google");
    }

    /**
     * Opened in the app's web view, through the phone's own server: signs the app in with the code and the secret
     * behind the challenge, then shows the app's home. A bad or expired code lands on the sign-in page.
     */
    @GetMapping("/finish")
    void finish(@RequestParam("code") String code, @RequestParam("verifier") String verifier,
            HttpServletRequest request, HttpServletResponse response) {
        signIns.redeem(code, verifier).ifPresentOrElse(principal -> {
            session.signIn(UsernamePasswordAuthenticationToken.authenticated(principal, null,
                    principal.getAuthorities()), request, response);
            redirect(response, "/");
        }, () -> redirect(response, "/login?error=google_failed"));
    }

    /** A relative redirect: the app reaches this through its own server, and must stay on that origin. */
    private static void redirect(HttpServletResponse response, String path) {
        response.setStatus(302);
        response.setHeader("Location", path);
    }
}
