import { useCallback, useState } from 'react';
import { api, ApiError, errorMessage } from './api';
import { serverText } from './serverText';

/** First message per field. `_form` holds a message that is not tied to one field. */
export type FormErrors = Record<string, string>;

interface SubmitOptions<R> {
    /** Sends this instead of the form data, when the API takes only some of the fields. */
    body?: unknown;
    onSuccess?: (response: R) => void;
}

/** Form state for JSON API calls. */
export function useForm<T extends object>(initial: T) {
    const [data, setState] = useState<T>(initial);
    const [errors, setErrors] = useState<FormErrors>({});
    const [processing, setProcessing] = useState(false);

    const setData = useCallback((keyOrValues: keyof T | Partial<T>, value?: unknown) => {
        setState((prev) =>
            typeof keyOrValues === 'object' ? { ...prev, ...keyOrValues } : ({ ...prev, [keyOrValues]: value } as T),
        );
    }, []);

    const send = useCallback(
        async <R = unknown>(method: 'POST' | 'PATCH', path: string, options: SubmitOptions<R> = {}) => {
            setProcessing(true);
            setErrors({});
            try {
                const payload = options.body ?? data;
                const response =
                    method === 'POST' ? await api.post<R>(path, payload) : await api.patch<R>(path, payload);
                options.onSuccess?.(response);
                return response;
            } catch (failure) {
                setErrors(fieldErrors(failure));
                return undefined;
            } finally {
                setProcessing(false);
            }
        },
        [data],
    );

    return {
        data,
        setData,
        errors,
        processing,
        post: <R = unknown>(path: string, options?: SubmitOptions<R>) => send<R>('POST', path, options),
        patch: <R = unknown>(path: string, options?: SubmitOptions<R>) => send<R>('PATCH', path, options),
    };
}

function fieldErrors(failure: unknown): FormErrors {
    if (failure instanceof ApiError) {
        const fields = Object.entries(failure.errors)
            .filter(([, messages]) => messages.length > 0)
            .map(([field, messages]) => [field, serverText(messages[0])] as const);
        if (fields.length > 0) return Object.fromEntries(fields);
    }
    return { _form: errorMessage(failure) };
}
