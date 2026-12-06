import { useSyncExternalStore } from 'react';

/** A tablet held sideways, or any screen this short: the table is drawn smaller so all of it fits without scrolling. */
const SHORT_TABLE = '(min-width: 768px) and (max-height: 860px)';

/** Whether the table should be drawn in its compact form. It follows the window as it is resized or rotated. */
export function useShortTable(): boolean {
    return useSyncExternalStore(
        (notify) => {
            const query = window.matchMedia(SHORT_TABLE);
            query.addEventListener('change', notify);
            return () => query.removeEventListener('change', notify);
        },
        () => window.matchMedia(SHORT_TABLE).matches,
        () => false,
    );
}
