package com.manaforge.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.zip.GZIPInputStream;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class StreamGzipFilterTest {

    private static final String FIRST = "event:match\ndata:{\"revision\":1}\n\n";
    private static final String SECOND = "event:match\ndata:{\"revision\":2}\n\n";

    @Test
    void compressesTheStreamAndSendsEachEventAtOnce() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();

        new StreamGzipFilter().doFilter(request("/api/tables/A/match/stream", "1", "gzip, br"), response, (in, out) -> {
            out.getOutputStream().write(FIRST.getBytes(StandardCharsets.UTF_8));
            out.flushBuffer();
            // Everything flushed so far can be read before the stream ends.
            assertThat(unzip(response, FIRST.length())).isEqualTo(FIRST);
            out.getOutputStream().write(SECOND.getBytes(StandardCharsets.UTF_8));
            out.flushBuffer();
        });

        assertThat(response.getHeader("Content-Encoding")).isEqualTo("gzip");
        assertThat(new String(open(response).readAllBytes(), StandardCharsets.UTF_8)).isEqualTo(FIRST + SECOND);
    }

    @Test
    void leavesEveryOtherAnswerPlain() throws Exception {
        assertPlain(request("/api/tables/A/match/stream", null, "gzip"));
        assertPlain(request("/api/tables/A/match/stream", "1", null));
        assertPlain(request("/api/tables/A/match", "1", "gzip"));
    }

    private static void assertPlain(MockHttpServletRequest request) throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        new StreamGzipFilter().doFilter(request, response,
                (in, out) -> out.getOutputStream().write(FIRST.getBytes(StandardCharsets.UTF_8)));
        assertThat(response.getHeader("Content-Encoding")).isNull();
        assertThat(response.getContentAsString()).isEqualTo(FIRST);
    }

    private static MockHttpServletRequest request(String uri, String gzip, String accepted) {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", uri);
        if (gzip != null) {
            request.setParameter("gzip", gzip);
        }
        if (accepted != null) {
            request.addHeader("Accept-Encoding", accepted);
        }
        return request;
    }

    private static String unzip(MockHttpServletResponse response, int length) throws IOException {
        return new String(open(response).readNBytes(length), StandardCharsets.UTF_8);
    }

    private static GZIPInputStream open(MockHttpServletResponse response) throws IOException {
        return new GZIPInputStream(new ByteArrayInputStream(response.getContentAsByteArray()));
    }
}
