package com.manaforge.auth;

import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

/** Feeds Spring Security's DaoAuthenticationProvider, which verifies the password hash. */
@Service
class AuthUserDetailsService implements UserDetailsService {

    private final UserRepository users;

    AuthUserDetailsService(UserRepository users) {
        this.users = users;
    }

    @Override
    public UserDetails loadUserByUsername(String username) {
        return users.principalByEmail(AuthService.normalizeEmail(username))
                .orElseThrow(() -> new UsernameNotFoundException("No account for that email."));
    }
}
