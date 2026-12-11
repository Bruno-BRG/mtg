package com.manaforge.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.manaforge.auth.GoogleOAuthSuccessHandler;
import com.manaforge.web.ApiError;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.RememberMeServices;
import org.springframework.security.web.authentication.logout.LogoutSuccessHandler;
import org.springframework.security.web.authentication.rememberme.TokenBasedRememberMeServices;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    SecurityFilterChain filterChain(
            HttpSecurity http,
            SecurityContextRepository contexts,
            RememberMeServices rememberMe,
            ObjectProvider<ClientRegistrationRepository> oauthClients,
            GoogleOAuthSuccessHandler googleSuccess,
            ObjectMapper json)
            throws Exception {
        http.csrf(csrf -> csrf.csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
                .addFilterAfter(new CsrfCookieFilter(), BasicAuthenticationFilter.class)
                .securityContext(security -> security.securityContextRepository(contexts))
                .rememberMe(rm -> rm.rememberMeServices(rememberMe))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/health", "/api/auth/me", "/api/auth/login", "/api/auth/register",
                                "/api/cards/**", "/api/mobile/manifest", "/api/mobile/catalog",
                                "/api/auth/mobile/google", "/api/auth/mobile/finish", "/oauth2/**", "/login/oauth2/**")
                        .permitAll()
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().permitAll())
                .logout(logout -> logout.logoutUrl("/api/auth/logout")
                        .logoutSuccessHandler(noContent())
                        .invalidateHttpSession(true)
                        .deleteCookies("JSESSIONID", "MANAFORGE_REMEMBER"))
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, ex) ->
                                writeError(json, response, 401, "Not signed in."))
                        .accessDeniedHandler((request, response, ex) ->
                                writeError(json, response, 403, forbiddenMessage(ex))));
        if (oauthClients.getIfAvailable() != null) {
            http.oauth2Login(oauth -> oauth
                    .successHandler(googleSuccess)
                    .failureHandler((request, response, exception) -> {
                        org.slf4j.LoggerFactory.getLogger(SecurityConfig.class)
                                .warn("Google OAuth2 login failed: {}", exception.getMessage(), exception);
                        response.sendRedirect("/login?error=google_failed");
                    }));
        }
        return http.build();
    }

    @Bean
    @ConditionalOnExpression("!'${manaforge.auth.google-client-id:}'.isBlank()")
    ClientRegistrationRepository clientRegistrationRepository(
            @Value("${manaforge.auth.google-client-id}") String clientId,
            @Value("${manaforge.auth.google-client-secret:}") String clientSecret) {
        ClientRegistration google = CommonOAuth2Provider.GOOGLE.getBuilder("google")
                .clientId(clientId)
                .clientSecret(clientSecret)
                .scope("openid", "profile", "email")
                .build();
        return new InMemoryClientRegistrationRepository(google);
    }

    @Bean
    RememberMeServices rememberMeServices(
            UserDetailsService users,
            @Value("${manaforge.auth.remember-me-key:manaforge-local-remember-me-key}") String key) {
        var services = new TokenBasedRememberMeServices(key, users) {
            @Override
            public void onLoginSuccess(
                    HttpServletRequest request,
                    HttpServletResponse response,
                    org.springframework.security.core.Authentication auth) {
                if (!(auth.getPrincipal() instanceof com.manaforge.auth.AuthPrincipal)) {
                    return;
                }
                super.onLoginSuccess(request, response, auth);
            }
        };
        services.setCookieName("MANAFORGE_REMEMBER");
        services.setAlwaysRemember(true);
        services.setTokenValiditySeconds(30 * 24 * 60 * 60);
        return services;
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    private static LogoutSuccessHandler noContent() {
        return (request, response, authentication) -> response.setStatus(204);
    }

    private static String forbiddenMessage(Exception ex) {
        return ex instanceof CsrfException
                ? "The security token is missing or expired. Reload the page and try again."
                : "This action is not allowed.";
    }

    private static void writeError(ObjectMapper json, HttpServletResponse response, int status, String message)
            throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        json.writeValue(response.getWriter(), new ApiError(message, null, null));
    }
}
