package com.manaforge.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.MvcResult;

class AuthApiTest extends ApiTest {

    @Test
    void registerSignsInAndMeReturnsTheUser() throws Exception {
        String email = uniqueEmail();
        MvcResult result = mvc.perform(send(post("/api/auth/register"), Map.of(
                        "name", "Ana",
                        "email", email,
                        "password", PASSWORD,
                        "password_confirmation", PASSWORD)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.email").value(email))
                .andReturn();
        MockHttpSession session = (MockHttpSession) result.getRequest().getSession(false);

        JsonNode me = call(get("/api/auth/me"), session, 200);

        assertThat(me.at("/user/email").asText()).isEqualTo(email);
    }

    @Test
    void loginAcceptsBcryptHashesWrittenByTheLaravelApp() throws Exception {
        String email = uniqueEmail();
        // Laravel writes $2y$ hashes; the same bcrypt body under the $2y$ prefix must verify.
        String hash = new BCryptPasswordEncoder().encode(PASSWORD).replaceFirst("^\\$2a\\$", "\\$2y\\$");
        jdbc.sql("INSERT INTO users (name, email, password, created_at, updated_at) "
                        + "VALUES (:name, :email, :password, :now, :now)")
                .param("name", "Laravel")
                .param("email", email)
                .param("password", hash)
                .param("now", LocalDateTime.now(ZoneOffset.UTC))
                .update();

        mvc.perform(send(post("/api/auth/login"), Map.of("email", email, "password", PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.name").value("Laravel"));
    }

    @Test
    void wrongPasswordIsUnprocessable() throws Exception {
        String email = uniqueEmail();
        mvc.perform(send(post("/api/auth/register"), Map.of(
                        "name", "Ben",
                        "email", email,
                        "password", PASSWORD,
                        "password_confirmation", PASSWORD)))
                .andExpect(status().isCreated());

        mvc.perform(send(post("/api/auth/login"), Map.of("email", email, "password", "wrong-password-value")))
                .andExpect(status().isUnprocessableEntity());
    }

    /** The web shows its presentation on exactly this answer; an error there means the server is unwell instead. */
    @Test
    void meAnswersNoUserToSomeoneWithoutAnAccount() throws Exception {
        JsonNode me = call(get("/api/auth/me"), null, 200);

        assertThat(me.has("user")).isTrue();
        assertThat(me.get("user").isNull()).isTrue();
    }

    @Test
    void protectedRoutesNeedASession() throws Exception {
        JsonNode body = call(get("/api/decks"), null, 401);

        assertThat(body.get("message").asText()).isEqualTo("Not signed in.");
    }

    @Test
    void profileSleeveAndPlaymatMustBeStylesTheAppDraws() throws Exception {
        MockHttpSession session = register("Styled");

        JsonNode refused = call(send(patch("/api/profile"), Map.of("default_sleeve", "rainbow-cat")), session, 422);
        assertThat(refused.at("/errors/default_sleeve").isArray()).isTrue();
        call(send(patch("/api/profile"), Map.of("default_playmat", "")), session, 422);

        JsonNode saved = call(
                send(patch("/api/profile"), Map.of("default_sleeve", "crimson-velvet", "default_playmat", "velvet-void")),
                session,
                200);
        assertThat(saved.at("/user/default_sleeve").asText()).isEqualTo("crimson-velvet");
        assertThat(saved.at("/user/default_playmat").asText()).isEqualTo("velvet-void");
    }

    @Test
    void logoutEndsTheSession() throws Exception {
        MockHttpSession session = register("Cy");

        call(csrfPost("/api/auth/logout"), session, 204);

        call(get("/api/decks"), session, 401);
    }
}
