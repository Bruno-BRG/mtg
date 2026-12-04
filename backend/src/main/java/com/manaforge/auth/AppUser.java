package com.manaforge.auth;

import java.time.Instant;

/** A user account as the API shows it. The password hash never leaves the persistence layer. */
public record AppUser(
        long id,
        String name,
        String email,
        String title,
        String avatarIcon,
        String avatarColor,
        String defaultSleeve,
        String defaultPlaymat,
        String cardArtMode,
        Instant createdAt,
        Instant updatedAt) {}
