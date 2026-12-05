package com.manaforge.auth;

import java.util.UUID;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Accounts ManaForge owns, such as the one that owns the bots' decks. Nobody signs in to them: each gets a random
 * password that is never shown.
 */
@Service
public class SystemUsers {

    private static final String AVATAR_ICON = "dragon";
    private static final String AVATAR_COLOR = "#d9b26a";

    private final UserRepository users;
    private final PasswordEncoder passwords;

    SystemUsers(UserRepository users, PasswordEncoder passwords) {
        this.users = users;
        this.passwords = passwords;
    }

    /** The account with this email, created on first use. */
    public AuthPrincipal ensure(String name, String email) {
        return users.principalByEmail(email).orElseGet(() -> {
            String hash = passwords.encode(UUID.randomUUID().toString() + UUID.randomUUID());
            long id = users.create(name, email, hash, AVATAR_ICON, AVATAR_COLOR);
            return new AuthPrincipal(id, email, hash);
        });
    }
}
