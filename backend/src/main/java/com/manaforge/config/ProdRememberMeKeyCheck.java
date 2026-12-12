package com.manaforge.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * A remember-me cookie is signed with a key. The local default is public, so in production an unchanged key lets
 * anyone forge a cookie for any player. Says so loudly at startup; it does not refuse to start, so a deployment that
 * never set the key keeps running until someone sets it.
 */
@Component
@Profile("prod")
class ProdRememberMeKeyCheck {

    static final String LOCAL_DEFAULT = "manaforge-local-remember-me-key";
    private static final Logger log = LoggerFactory.getLogger(ProdRememberMeKeyCheck.class);

    ProdRememberMeKeyCheck(@Value("${manaforge.auth.remember-me-key:}") String key) {
        if (key == null || key.isBlank() || key.equals(LOCAL_DEFAULT)) {
            log.warn("manaforge.auth.remember-me-key is blank or the public local default: remember-me cookies can be "
                    + "forged. Set MANAFORGE_AUTH_REMEMBER_ME_KEY to a long random secret.");
        }
    }
}
