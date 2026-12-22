import { clearGetCache } from './getCache';
import { t } from './i18n';
import { serverText } from './serverText';

/** Thrown for every non-2xx response. `message` is the server's text when it sent one. */
export class ApiError extends Error {
    readonly status: number;
    readonly errors: Record<string, string[]>;
    readonly unresolved: string[];

    constructor(status: number, message: string, errors: Record<string, string[]> = {}, unresolved: string[] = []) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.errors = errors;
        this.unresolved = unresolved;
    }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const UNSAFE_METHODS: ReadonlySet<Method> = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * The CSRF token the backend expects back in the X-XSRF-TOKEN header. Sent exactly as stored: Spring compares
 * it with the cookie string, and a cookie left by the old Laravel app is percent-encoded.
 */
export function xsrfToken(): string | null {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? match[1] : null;
}

interface ErrorBody {
    message?: string;
    errors?: Record<string, string[]>;
    unresolved?: string[];
}

const REQUEST_TIMEOUT_MS = 15_000;

/** AbortSignal.any when the WebView has it, otherwise a controller that follows each source signal. */
function anySignal(signals: AbortSignal[]): AbortSignal {
    if (signals.length === 1) return signals[0];
    const anyOf = (AbortSignal as unknown as { any?: (list: AbortSignal[]) => AbortSignal }).any;
    if (typeof anyOf === 'function') return anyOf.call(AbortSignal, signals);
    const controller = new AbortController();
    const forward = (event: Event) => controller.abort((event.target as AbortSignal).reason);
    for (const signal of signals) {
        if (signal.aborted) {
            controller.abort(signal.reason);
            break;
        }
        signal.addEventListener('abort', forward, { once: true });
    }
    return controller.signal;
}

/** A 15 s timeout combined with the caller's own signal. `cleanup` clears the manual fallback timer. */
function requestSignal(caller?: AbortSignal): { signal: AbortSignal; cleanup: () => void } {
    const makeTimeout = (AbortSignal as unknown as { timeout?: (ms: number) => AbortSignal }).timeout;
    if (typeof makeTimeout === 'function') {
        const timeout = makeTimeout.call(AbortSignal, REQUEST_TIMEOUT_MS);
        return { signal: caller ? anySignal([timeout, caller]) : timeout, cleanup: () => {} };
    }
    const controller = new AbortController();
    const timer = setTimeout(
        () => controller.abort(new DOMException('The request timed out.', 'TimeoutError')),
        REQUEST_TIMEOUT_MS,
    );
    return {
        signal: caller ? anySignal([controller.signal, caller]) : controller.signal,
        cleanup: () => clearTimeout(timer),
    };
}

async function request<T>(method: Method, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (UNSAFE_METHODS.has(method)) {
        const token = xsrfToken();
        if (token) headers['X-XSRF-TOKEN'] = token;
    }

    const { signal: combined, cleanup } = requestSignal(signal);
    try {
        const response = await fetch(path, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
            credentials: 'same-origin',
            cache: method === 'GET' ? 'no-store' : 'no-cache',
            signal: combined,
        });

        const text = response.status === 204 ? '' : await response.text();
        const payload: unknown = text ? safeJson(text) : undefined;

        if (!response.ok) {
            const failure = (payload ?? {}) as ErrorBody;
            throw new ApiError(
                response.status,
                failure.message || response.statusText || `Request failed (${response.status}).`,
                failure.errors ?? {},
                failure.unresolved ?? [],
            );
        }

        return payload as T;
    } finally {
        cleanup();
    }
}

function safeJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return undefined;
    }
}

/** A write, after which any cached GET may be stale. The cache is dropped even when the write fails. */
async function mutation<T>(method: Method, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
    try {
        return await request<T>(method, path, body, signal);
    } finally {
        clearGetCache();
    }
}

/** Typed JSON client for the ManaForge API. Every call resolves to the parsed body, or rejects with ApiError. */
export const api = {
    get: <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, undefined, signal),
    post: <T>(path: string, body?: unknown, signal?: AbortSignal) => mutation<T>('POST', path, body, signal),
    put: <T>(path: string, body?: unknown) => mutation<T>('PUT', path, body),
    patch: <T>(path: string, body?: unknown) => mutation<T>('PATCH', path, body),
    del: (path: string) => mutation<void>('DELETE', path),
};

/** Human text for an error, using the first field message when the server gives field errors. */
export function errorMessage(error: unknown, fallback = t('Something went wrong.')): string {
    if (error instanceof ApiError) {
        const first = Object.values(error.errors)[0]?.[0];
        return serverText(first || error.message) || fallback;
    }
    return error instanceof Error ? serverText(error.message) : fallback;
}
