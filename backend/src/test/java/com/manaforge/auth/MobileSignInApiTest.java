package com.manaforge.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Google sign-in for the phone app: the browser hands a one-time code back to the app, and only the app, holding the
 * secret behind the challenge, can trade it for a session.
 */
class MobileSignInApiTest extends ApiTest {

    private static final String VERIFIER = "app-kept-secret-0123456789-abcdefghijklmnopqrstuvwxyz";

    @Autowired
    private MobileSignIn signIns;

    @Autowired
    private GoogleOAuthSuccessHandler google;

    @Autowired
    private UserRepository users;

    @Test
    void aGoogleSignInBegunByTheAppHandsACodeBackThatOnlyTheAppCanUse() throws Exception {
        String email = uniqueEmail();
        MockHttpServletRequest browser = new MockHttpServletRequest();
        browser.getSession(true).setAttribute(MobileSignIn.CHALLENGE, MobileSignIn.challengeOf(VERIFIER));
        MockHttpServletResponse page = new MockHttpServletResponse();

        google.onAuthenticationSuccess(browser, page, googleUser(email));

        // The browser is not signed in: it gets a page that opens the app, and the code goes to that package alone.
        assertThat(page.getStatus()).isEqualTo(200);
        assertThat(page.getCookie("MANAFORGE_REMEMBER")).isNull();
        String body = page.getContentAsString();
        assertThat(body).contains("#Intent;scheme=manaforge;package=com.manaforge.mobile;end");
        String code = body.replaceAll("(?s).*intent://auth\\?code=([A-Za-z0-9_-]+)#.*", "$1");

        // Another secret does not open it, and a failed try uses it up.
        assertThat(finish(code, "someone-elses-secret")).isEqualTo("/login?error=google_failed");
        String second = signIns.issue(users.principalByEmail(email).orElseThrow(), MobileSignIn.challengeOf(VERIFIER));

        MvcResult result = mvc.perform(get("/api/auth/mobile/finish").param("code", second).param("verifier", VERIFIER))
                .andReturn();
        assertThat(result.getResponse().getStatus()).isEqualTo(302);
        assertThat(result.getResponse().getHeader("Location")).isEqualTo("/");
        assertThat(result.getResponse().getCookie("MANAFORGE_REMEMBER")).isNotNull();
        MockHttpSession session = (MockHttpSession) result.getRequest().getSession(false);
        JsonNode me = call(get("/api/auth/me"), session, 200);
        assertThat(me.at("/user/email").asText()).isEqualTo(email);

        assertThat(finish(second, VERIFIER)).as("a code works once").isEqualTo("/login?error=google_failed");
    }

    /** Two ManaForge apps can be on one phone while the images move over: the code goes to the one that asked. */
    @Test
    void theCodeGoesToTheAppThatBeganTheSignIn() throws Exception {
        MockHttpServletRequest browser = new MockHttpServletRequest();
        browser.getSession(true).setAttribute(MobileSignIn.CHALLENGE, MobileSignIn.challengeOf(VERIFIER));
        browser.getSession(true).setAttribute(MobileSignIn.APP, "com.manaforge.app");
        MockHttpServletResponse page = new MockHttpServletResponse();

        google.onAuthenticationSuccess(browser, page, googleUser(uniqueEmail()));

        assertThat(page.getContentAsString()).contains("#Intent;scheme=manaforge;package=com.manaforge.app;end")
                .doesNotContain("com.manaforge.mobile");
    }

    @Test
    void aSignInTheAppDidNotBeginStillSignsTheBrowserIn() throws Exception {
        MockHttpServletRequest browser = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();

        google.onAuthenticationSuccess(browser, response, googleUser(uniqueEmail()));

        assertThat(response.getRedirectedUrl()).isEqualTo("/");
        assertThat(response.getCookie("MANAFORGE_REMEMBER")).isNotNull();
    }

    @Test
    void theAppsGoogleSignInNeedsGoogleSetUpOnTheServer() throws Exception {
        call(get("/api/auth/mobile/google").param("challenge", MobileSignIn.challengeOf(VERIFIER)), null, 404);
    }

    private String finish(String code, String verifier) throws Exception {
        return mvc.perform(get("/api/auth/mobile/finish").param("code", code).param("verifier", verifier))
                .andReturn().getResponse().getHeader("Location");
    }

    private static OAuth2AuthenticationToken googleUser(String email) {
        var user = new DefaultOAuth2User(List.of(new SimpleGrantedAuthority("OAUTH2_USER")),
                Map.of("sub", "1", "email", email, "name", "Phone Player"), "sub");
        return new OAuth2AuthenticationToken(user, user.getAuthorities(), "google");
    }
}
