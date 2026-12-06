package com.manaforge.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.RememberMeServices;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Component;

/** Stores a freshly authenticated user in the HTTP session, rotates the session id, and issues a remember-me cookie. */
@Component
class SessionAuth {

    private final SecurityContextRepository contexts;
    private final RememberMeServices rememberMe;

    SessionAuth(SecurityContextRepository contexts, RememberMeServices rememberMe) {
        this.contexts = contexts;
        this.rememberMe = rememberMe;
    }

    void signIn(Authentication authentication, HttpServletRequest request, HttpServletResponse response) {
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
        rememberMe.loginSuccess(request, response, authentication);
    }
}
