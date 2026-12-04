package com.manaforge.web;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;

class ApiExceptionHandlerTest {

    private final MockMvc mvc = MockMvcBuilders.standaloneSetup(new Probes())
            .setControllerAdvice(new ApiExceptionHandler())
            .build();

    @Test
    void aClientThatLeftMidStreamGetsNoBody() throws Exception {
        mvc.perform(get("/probe/client-gone"))
                .andExpect(status().isNoContent())
                .andExpect(content().string(""));
    }

    @Test
    void otherFailuresStillAnswerWithTheGenericMessage() throws Exception {
        mvc.perform(get("/probe/broken"))
                .andExpect(status().isInternalServerError())
                .andExpect(content().string(Matchers.containsString("Something went wrong on the server.")));
    }

    @RestController
    static class Probes {

        @GetMapping("/probe/client-gone")
        String clientGone() throws AsyncRequestNotUsableException {
            throw new AsyncRequestNotUsableException("ServletOutputStream failed to flush");
        }

        @GetMapping("/probe/broken")
        String broken() {
            throw new IllegalStateException("boom");
        }
    }
}
