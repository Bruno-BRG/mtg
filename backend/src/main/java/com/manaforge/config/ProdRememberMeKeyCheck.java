package com.manaforge.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * A remember-me cookie is signed with a key. The local default is public, so in production an unchanged key lets
 * anyone forge a cookie for any player. Refuse to start rather than run with that hole.
 */
@Component
@Profile("prod")
class ProdRememberMeKeyCheck {

    static final String LOCAL_DEFAULT = "manaforge-local-remember-me-key";

    ProdRememberMeKeyCheck(@Value("${manaforge.auth.remember-me-key:}") String key) {
        if (key == null || key.isBlank() || key.equals(LOCAL_DEFAULT)) {
            throw new IllegalStateException(
                    "manaforge.auth.remember-me-key must be set to a secret value in the prod profile "
                            + "(set MANAFORGE_AUTH_REMEMBER_ME_KEY); the local default is not allowed.");
        }
    }
}
