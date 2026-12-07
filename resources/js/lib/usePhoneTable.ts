import { useSyncExternalStore } from 'react';

/** Below Tailwind's `sm` breakpoint: a phone held upright. */
const PHONE_TABLE = '(max-width: 639px)';

/** Whether the table is drawn for a phone: smaller hand cards, and the action dock in its own column. */
export function usePhoneTable(): boolean {
    return useSyncExternalStore(
        (notify) => {
            const query = window.matchMedia(PHONE_TABLE);
            query.addEventListener('change', notify);
            return () => query.removeEventListener('change', notify);
        },
        () => window.matchMedia(PHONE_TABLE).matches,
        () => false,
    );
}
