package com.manaforge.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthRequests {

    private AuthRequests() {}

    public record RegisterRequest(
            @NotBlank @Size(max = 80) String name,
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(min = 8, max = 255) String password,
            String passwordConfirmation) {}

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}

    /** Every field is optional; a missing field keeps its current value. */
    public record ProfileRequest(
            @Size(max = 80) String name,
            @Size(max = 60) String title,
            @Size(max = 40) String avatarIcon,
            @Size(max = 24) String avatarColor,
            @Size(max = 40) String defaultSleeve,
            @Size(max = 40) String defaultPlaymat,
            @Pattern(regexp = "full|framed") String cardArtMode) {}
}
