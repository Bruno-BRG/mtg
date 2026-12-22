package com.manaforge.web;

import jakarta.servlet.AsyncEvent;
import jakarta.servlet.AsyncListener;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletOutputStream;
import jakarta.servlet.WriteListener;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpServletResponseWrapper;
import java.io.IOException;
import java.util.zip.GZIPOutputStream;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Compresses a match stream for a client that asks with {@code gzip=1}. Tomcat's own compression would hold events back
 * until its buffer fills; this one flushes the compressor after every event. The events share one compressor, so a view
 * that repeats most of the one before it costs a few hundred bytes instead of tens of kilobytes. The parameter keeps
 * installed phone apps, whose proxy was only tested with a plain stream, on the plain stream.
 */
@Component
class StreamGzipFilter extends OncePerRequestFilter {

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String accepted = request.getHeader(HttpHeaders.ACCEPT_ENCODING);
        return !request.getRequestURI().endsWith("/match/stream")
                || !"1".equals(request.getParameter("gzip"))
                || accepted == null
                || !accepted.contains("gzip");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var compressed = new GzipResponse(response);
        try {
            chain.doFilter(request, compressed);
        } finally {
            if (request.isAsyncStarted()) {
                request.getAsyncContext().addListener(new CloseWhenDone(compressed));
            } else {
                compressed.finish();
            }
        }
    }

    private static final class GzipResponse extends HttpServletResponseWrapper {
        private GzipBody body;

        GzipResponse(HttpServletResponse response) {
            super(response);
        }

        @Override
        public synchronized ServletOutputStream getOutputStream() throws IOException {
            if (body == null) {
                setHeader(HttpHeaders.CONTENT_ENCODING, "gzip");
                addHeader(HttpHeaders.VARY, HttpHeaders.ACCEPT_ENCODING);
                body = new GzipBody(super.getOutputStream());
            }
            return body;
        }

        @Override
        public void flushBuffer() throws IOException {
            GzipBody open;
            synchronized (this) {
                open = body;
            }
            if (open != null) {
                open.flush();
            }
            super.flushBuffer();
        }

        /** Ends the compressed body and frees the compressor. The client may already be gone. */
        synchronized void finish() {
            if (body != null) {
                try {
                    body.close();
                } catch (IOException | IllegalStateException gone) {
                    // Nothing is left to tell a client that has disconnected.
                }
            }
        }
    }

    private static final class GzipBody extends ServletOutputStream {
        private final ServletOutputStream target;
        private final GZIPOutputStream gzip;
        private boolean closed;

        GzipBody(ServletOutputStream target) throws IOException {
            this.target = target;
            this.gzip = new GZIPOutputStream(target, 8192, true);
        }

        @Override
        public synchronized void write(int b) throws IOException {
            requireOpen();
            gzip.write(b);
        }

        @Override
        public synchronized void write(byte[] bytes, int offset, int length) throws IOException {
            requireOpen();
            gzip.write(bytes, offset, length);
        }

        @Override
        public synchronized void flush() throws IOException {
            if (!closed) {
                gzip.flush();
            }
        }

        @Override
        public synchronized void close() throws IOException {
            if (!closed) {
                closed = true;
                gzip.close();
            }
        }

        private void requireOpen() throws IOException {
            if (closed) {
                throw new IOException("The stream is closed.");
            }
        }

        @Override
        public boolean isReady() {
            return target.isReady();
        }

        @Override
        public void setWriteListener(WriteListener listener) {
            target.setWriteListener(listener);
        }
    }

    private record CloseWhenDone(GzipResponse response) implements AsyncListener {
        @Override
        public void onComplete(AsyncEvent event) {
            response.finish();
        }

        @Override
        public void onTimeout(AsyncEvent event) {
            // Spring completes a timed-out emitter, which ends in onComplete.
        }

        @Override
        public void onError(AsyncEvent event) {
            response.finish();
        }

        @Override
        public void onStartAsync(AsyncEvent event) {
            event.getAsyncContext().addListener(this);
        }
    }
}
