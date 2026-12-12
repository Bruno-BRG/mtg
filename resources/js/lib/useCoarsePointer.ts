import { useSyncExternalStore } from 'react';

const COARSE_POINTER = '(pointer: coarse)';

/** Whether the main pointer is a finger or a pen. A tap there is not a click, so the table asks twice before it plays a card. */
export function useCoarsePointer(): boolean {
    return useSyncExternalStore(
        (notify) => {
            const query = window.matchMedia(COARSE_POINTER);
            query.addEventListener('change', notify);
            return () => query.removeEventListener('change', notify);
        },
        () => window.matchMedia(COARSE_POINTER).matches,
        () => false,
    );
}

/**
 * Whether a context menu event comes from a finger held on the screen rather than a right click. Android sends one
 * when a finger rests on an element; there the hold already opens the card's zoom, so the details must not open too.
 */
export function heldByFinger(event: { nativeEvent: Event }): boolean {
    const native = event.nativeEvent as PointerEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } };
    if (native.pointerType === 'touch' || native.pointerType === 'pen') return true;
    if (native.sourceCapabilities?.firesTouchEvents) return true;
    return native.pointerType !== 'mouse' && window.matchMedia(COARSE_POINTER).matches;
}
