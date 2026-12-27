package com.manaforge.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Google sign-in for ManaForge Mobile. Google refuses sign-in inside an app's web view, so the app opens the phone's
 * browser, and the browser hands the result back to the app as a one-time code. The code only works with the secret
 * the app kept for itself (its SHA-256 went along when sign-in began, as in OAuth's PKCE), so another app that catches
 * the code cannot use it. Codes are single use and expire after two minutes.
 */
@Component
public class MobileSignIn {

    /** The session attribute that marks a Google sign-in begun by the app: the challenge it sent. */
    static final String CHALLENGE = "manaforge.mobile_sign_in_challenge";
    /** The session attribute with the Android package that began it: the only app the code is handed to. */
    static final String APP = "manaforge.mobile_sign_in_app";
    static final String FIRST_APP = "com.manaforge.mobile";
    static final Set<String> APPS = Set.of(FIRST_APP, "com.manaforge.app");
    private static final Duration LIFETIME = Duration.ofMinutes(2);

    private record Pending(AuthPrincipal principal, String challenge, Instant expires) {}

    private final SecureRandom random = new SecureRandom();
    private final Map<String, Pending> pending = new ConcurrentHashMap<>();

    /** A new one-time code for this user, redeemable with the verifier whose SHA-256 is challenge. */
    String issue(AuthPrincipal principal, String challenge) {
        Instant now = Instant.now();
        pending.values().removeIf(p -> p.expires().isBefore(now));
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String code = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        pending.put(code, new Pending(principal, challenge, now.plus(LIFETIME)));
        return code;
    }

    /** The user the code was issued for, once: empty for an unknown, used or expired code, or the wrong verifier. */
    Optional<AuthPrincipal> redeem(String code, String verifier) {
        Instant now = Instant.now();
        pending.values().removeIf(p -> p.expires().isBefore(now));
        Pending found = code == null ? null : pending.remove(code);
        if (found == null || found.expires().isBefore(now) || verifier == null
                || !MessageDigest.isEqual(challengeOf(verifier).getBytes(StandardCharsets.US_ASCII),
                        found.challenge().getBytes(StandardCharsets.US_ASCII))) {
            return Optional.empty();
        }
        return Optional.of(found.principal());
    }

    /** A challenge is the verifier's SHA-256 in URL-safe base64 without padding (PKCE's S256). */
    static String challengeOf(String verifier) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
