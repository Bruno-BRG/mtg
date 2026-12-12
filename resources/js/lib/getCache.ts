/**
 * GET results shared between components: one in-flight request per path, kept for 30 seconds. Any mutation clears
 * the whole cache, because the server has changed underneath the reads.
 */
const TTL_MS = 30_000;

interface Entry {
    at: number;
    promise: Promise<unknown>;
}

const entries = new Map<string, Entry>();

/** The cached promise for `path`, or null when it is missing or older than the TTL. */
export function readGet<T>(path: string): Promise<T> | null {
    const entry = entries.get(path);
    if (!entry) return null;
    if (Date.now() - entry.at > TTL_MS) {
        entries.delete(path);
        return null;
    }
    return entry.promise as Promise<T>;
}

/** Stores a request in flight; a rejection drops it so the next read asks again. */
export function writeGet<T>(path: string, promise: Promise<T>): void {
    entries.set(path, { at: Date.now(), promise });
    promise.catch(() => {
        if (entries.get(path)?.promise === promise) entries.delete(path);
    });
}

export function clearGetCache(): void {
    entries.clear();
}
