import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { catalogImageUrl, fallBackToScryfallImage } from '../lib/cardArt';
import { useSession } from '../lib/session';
import { buildAdjustment, type Adjustment, type AdjustInput, type Change } from '../lib/adjustDeck';

interface Props {
    deckId: number;
    input: AdjustInput;
    canEdit: boolean;
    /** Called after the changes are saved, so the sliders can reset to the new deck. */
    onApplied: () => void;
    /** Called after the changes are saved, so the deck can be reloaded. */
    onChanged?: () => void;
}

/**
 * The proposal the sliders produce. It recalculates a moment after a slider moves, lists each card that would be
 * added or cut with the reason, and saves the whole set when the owner applies it.
 */
export function DeckAdjustments({ deckId, input, canEdit, onApplied, onChanged }: Props) {
    const { showToast } = useSession();
    const [plan, setPlan] = useState<Adjustment | null>(null);
    const [planning, setPlanning] = useState(false);
    const [applying, setApplying] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const latest = useRef(0);
    const inputRef = useRef(input);
    inputRef.current = input;

    const settings = JSON.stringify({
        identity: input.identity,
        landTarget: input.landTarget,
        themes: input.themes,
        themeGoals: input.themeGoals,
        quality: input.quality,
        preferences: input.preferences,
    });
    const deckState = input.cards.map((row) => `${row.id}:${row.quantity}:${row.zone}`).join('|');

    useEffect(() => {
        const run = ++latest.current;
        const timer = window.setTimeout(() => {
            setPlanning(true);
            setError(null);
            buildAdjustment(inputRef.current, deckId)
                .then((result) => {
                    if (run === latest.current) {
                        setPlan(result);
                    }
                })
                .catch((failure: unknown) => {
                    if (run === latest.current) {
                        setPlan(null);
                        setError(errorMessage(failure, 'Could not work out the changes. Try again.'));
                    }
                })
                .finally(() => {
                    if (run === latest.current) {
                        setPlanning(false);
                    }
                });
        }, 450);
        return () => window.clearTimeout(timer);
    }, [settings, deckState, deckId]);

    const apply = async () => {
        if (!plan || plan.changes.length === 0) {
            return;
        }
        setApplying(true);
        setError(null);
        const failures: string[] = [];
        // Cuts first, tracking each entry's quantity as it goes, so a basic cut twice is counted correctly.
        const quantities = new Map<number, number>();
        for (const change of plan.changes.filter((c) => c.kind === 'cut' && c.item)) {
            const item = change.item!;
            const current = quantities.get(item.id) ?? item.quantity;
            try {
                if (current - change.count > 0) {
                    await api.patch(`/api/decks/${deckId}/cards/${item.id}`, {
                        quantity: current - change.count,
                        zone: item.zone,
                        finish: item.finish,
                    });
                    quantities.set(item.id, current - change.count);
                } else {
                    await api.del(`/api/decks/${deckId}/cards/${item.id}`);
                    quantities.set(item.id, 0);
                }
            } catch (failure) {
                failures.push(`${change.card.name} not taken out: ${errorMessage(failure, 'save failed')}`);
            }
        }
        for (const change of plan.changes.filter((c) => c.kind === 'add')) {
            try {
                await api.post(`/api/decks/${deckId}/cards`, {
                    scryfall_id: change.card.scryfall_id,
                    quantity: change.count,
                    zone: 'mainboard',
                    finish: 'standard',
                });
            } catch (failure) {
                failures.push(`${change.card.name} not added: ${errorMessage(failure, 'save failed')}`);
            }
        }
        setApplying(false);
        if (failures.length > 0) {
            setError(failures.join(' '));
            showToast(`${failures.length} change(s) did not save.`);
        } else {
            showToast('Deck updated.');
        }
        setPlan(null);
        onApplied();
        onChanged?.();
    };

    const adds = plan?.changes.filter((c) => c.kind === 'add') ?? [];
    const cuts = plan?.changes.filter((c) => c.kind === 'cut') ?? [];
    const total = (list: Change[]) => list.reduce((sum, change) => sum + change.count, 0);

    return (
        <section className="space-y-3 py-4" aria-label="Changes from these settings">
            <h3 className="font-display font-semibold text-ink">Changes from these settings</h3>
            {planning && (
                <p className="flex items-center gap-2 text-xs text-ink-muted" aria-live="polite">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Finding cards that fit your colours…
                </p>
            )}
            {error && <p className="text-xs text-danger">{error}</p>}
            {!planning && plan && plan.changes.length === 0 && (
                <p className="text-xs text-ink-muted">
                    Nothing to change. Move a slider to see the cards that would fit.
                </p>
            )}
            {plan && plan.changes.length > 0 && (
                <>
                    <p className="text-xs text-ink-muted" aria-live="polite">
                        Lands {plan.lands.from} → {plan.lands.to} · {total(adds)} in · {total(cuts)} out
                    </p>
                    <ul className="space-y-1.5">
                        {plan.changes.map((change) => (
                            <ChangeRow key={`${change.kind}:${change.item?.id ?? change.card.id}`} change={change} />
                        ))}
                    </ul>
                    {plan.notes.map((note) => (
                        <p key={note} className="text-xs text-gold-soft">
                            {note}
                        </p>
                    ))}
                    {canEdit ? (
                        <button
                            type="button"
                            onClick={apply}
                            disabled={applying || planning}
                            className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            {applying && <Loader2 className="h-4 w-4 animate-spin" />}
                            {applying ? 'Applying…' : `Apply ${total(adds)} in, ${total(cuts)} out`}
                        </button>
                    ) : (
                        <p className="text-xs text-ink-faint">Only the owner can change this deck.</p>
                    )}
                </>
            )}
        </section>
    );
}

function ChangeRow({ change }: { change: Change }) {
    const adding = change.kind === 'add';
    return (
        <li className="flex items-center gap-2.5 rounded-md bg-surface-2/70 px-2 py-1.5">
            <img
                src={catalogImageUrl(change.card.scryfall_id, 'art_crop')}
                onError={(event) => fallBackToScryfallImage(event, change.card.scryfall_id, 'art_crop')}
                alt=""
                loading="lazy"
                className="h-7 w-9 shrink-0 rounded-[3px] object-cover"
            />
            <span className="min-w-0 flex-1 text-[13px] leading-snug text-ink">
                <span className={adding ? 'text-ready' : 'text-danger'} aria-hidden="true">
                    {adding ? '+' : '−'}
                </span>{' '}
                {change.count > 1 ? `${change.count}× ` : ''}
                {change.card.name}
                <span className="block text-[11px] text-ink-faint">{change.reason}</span>
            </span>
            <span className="sr-only">{adding ? 'Add' : 'Take out'}</span>
        </li>
    );
}
