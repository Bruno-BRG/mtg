import { useEffect, useState } from 'react';
import { ArrowRight, Loader2, Sparkles, TriangleAlert, Wand2, X } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { catalogImageUrl } from '../../lib/cardArt';
import type { DeckFit, TunePlan, TuneSwap } from '../../types/mtg';
import { serverText } from '../../lib/serverText';
import { cardName } from '../../lib/cardWords';
import { t } from '../../lib/i18n';

interface TuneDeckModalProps {
    tablePath: string;
    seat: number;
    deckId: number;
    deckName: string;
    /** The table's limits in words, such as "Brackets 2–3 · up to $150". */
    rulesLine: string;
    onClose: () => void;
    /** The tuned deck is saved and seated. */
    onTuned: (deckName: string) => void;
}

function dollars(value: number | null | undefined): string {
    if (value === null || value === undefined) return '—';
    return value >= 100 ? `$${Math.round(value)}` : `$${value.toFixed(2)}`;
}

function FitCard({ title, fit, tone }: { title: string; fit: DeckFit; tone: 'before' | 'after' }) {
    const ok = fit.problems.length === 0;
    return (
        <div className={`tune-fit tune-fit-${tone} ${ok ? 'is-ok' : 'is-off'}`}>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">{title}</p>
            <p className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-3xl leading-none">B{fit.bracket}</span>
                <span className="text-xs text-ink-muted">{fit.bracket_label}</span>
            </p>
            <p className="mt-1 text-sm font-semibold tabular-nums">
                {dollars(fit.value.usd)}
                {fit.value.unpriced > 0 && (
                    <span className="ml-1 text-[11px] font-normal text-ink-faint">
                        {t('+{unpriced} unpriced', { unpriced: fit.value.unpriced })}
                    </span>
                )}
            </p>
            {ok ? (
                <p className="mt-2 text-[11px] font-semibold text-emerald-300">{t('Fits this table')}</p>
            ) : (
                <ul className="mt-2 space-y-0.5 text-[11px] text-[#f3a3a3]">
                    {fit.problems.map((problem) => (
                        <li key={problem}>{serverText(problem)}</li>
                    ))}
                </ul>
            )}
        </div>
    );
}

function SwapThumb({ id, name }: { id: string | null; name: string }) {
    if (!id) return <span className="tune-thumb tune-thumb-empty" aria-hidden="true" />;
    return (
        <img
            className="tune-thumb"
            src={catalogImageUrl(id, 'art_crop')}
            alt=""
            loading="lazy"
            title={cardName(name)}
        />
    );
}

function SwapRow({ swap, index }: { swap: TuneSwap; index: number }) {
    return (
        <li className="tune-swap" style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}>
            <div className="tune-card tune-out">
                <SwapThumb id={swap.out_scryfall_id} name={swap.out} />
                <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink line-through decoration-[#f3a3a3]/70">
                        {cardName(swap.out)}
                    </p>
                    <p className="text-[10px] tabular-nums text-ink-faint">{dollars(swap.out_price)}</p>
                </div>
            </div>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-gold" aria-label={t('replaced by')} />
            <div className="tune-card tune-in">
                <SwapThumb id={swap.in_scryfall_id} name={swap.in} />
                <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">{cardName(swap.in)}</p>
                    <p className="text-[10px] tabular-nums text-ink-faint">{dollars(swap.in_price)}</p>
                </div>
            </div>
            <span className="tune-reason">
                {swap.fit && (
                    <span
                        className={`tune-fit-chip ${swap.synergy > 0 ? '' : 'is-off'}`}
                        title={
                            swap.synergy > 0
                                ? t("Fits this deck's plan: {synergy}/100", { synergy: swap.synergy })
                                : undefined
                        }
                    >
                        {swap.synergy > 0 && <Sparkles className="h-2.5 w-2.5" />}
                        {serverText(swap.fit)}
                    </span>
                )}
                <span>{serverText(swap.reason)}</span>
            </span>
        </li>
    );
}

/**
 * Tune deck: the swaps that make a deck fit the table, from a pool of playable cards in its colors. The player reads
 * them, names the new deck and applies them. The original deck stays as it was.
 */
export function TuneDeckModal({ tablePath, seat, deckId, deckName, rulesLine, onClose, onTuned }: TuneDeckModalProps) {
    const [plan, setPlan] = useState<TunePlan | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [name, setName] = useState(`${deckName} (tuned)`.slice(0, 120));
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let live = true;
        setPlan(null);
        setError(null);
        api.post<TunePlan>(`${tablePath}/tune`, { deck_id: deckId })
            .then((body) => live && setPlan(body))
            .catch((failure) => live && setError(errorMessage(failure, t('The swaps could not be worked out.'))));
        return () => {
            live = false;
        };
    }, [tablePath, deckId]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => event.key === 'Escape' && !saving && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose, saving]);

    async function apply() {
        setSaving(true);
        setError(null);
        try {
            const body = await api.post<{ deck_name: string }>(`${tablePath}/seats/${seat}/tune`, {
                deck_id: deckId,
                name: name.trim(),
            });
            onTuned(body.deck_name);
        } catch (failure) {
            setError(errorMessage(failure, t('The tuned deck could not be saved.')));
            setSaving(false);
        }
    }

    const saved = plan ? plan.before.value.usd - plan.after.value.usd : 0;

    return (
        <div
            className="tune-backdrop fixed inset-0 z-50 flex items-center justify-center p-3"
            onClick={() => !saving && onClose()}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={t('Tune {deckName}', { deckName })}
                className="tune-dialog flex max-h-[min(720px,calc(100vh-1.5rem))] w-[min(680px,100%)] flex-col overflow-hidden rounded-lg border border-gold/50 bg-surface-1 shadow-2xl"
                onClick={(event) => event.stopPropagation()}
            >
                <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                    <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-gold">
                            <Wand2 className="h-3.5 w-3.5" />
                            {` ${t('Tune deck')}`}
                        </p>
                        <h2 className="mt-1 truncate font-display text-2xl leading-tight text-ink">{deckName}</h2>
                        <p className="text-xs text-ink-muted">{t('This table: {rulesLine}', { rulesLine })}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        aria-label={t('Close')}
                        className="rounded p-1 text-ink-muted hover:bg-surface-3 hover:text-ink"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </header>

                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                    {!plan && !error && (
                        <p className="flex items-center gap-2 py-10 text-sm text-ink-muted">
                            <Loader2 className="h-4 w-4 animate-spin text-gold" />
                            {` ${t('Looking for swaps that fit this table…')}`}
                        </p>
                    )}
                    {plan && (
                        <>
                            <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-3">
                                <FitCard title={t('Now')} fit={plan.before} tone="before" />
                                <ArrowRight className="h-5 w-5 self-center text-gold" aria-hidden="true" />
                                <FitCard title={t('After the swaps')} fit={plan.after} tone="after" />
                            </div>
                            {!plan.reached && (
                                <p className="mt-3 flex items-start gap-2 rounded border border-danger-deep/60 bg-[#1f1014] px-3 py-2 text-xs text-ink">
                                    <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f3a3a3]" />
                                    {t(
                                        "The card pool has no swaps that bring this deck within the table's limits. Choose another deck, or edit this one by hand.",
                                    )}
                                </p>
                            )}
                            {plan.archetype && (
                                <p className="mt-3 rounded border border-gold/25 bg-gold/5 px-3 py-2 text-xs text-ink-muted">
                                    {`${t("Keeps to the deck's plan:")} `}
                                    <span className="font-semibold text-ink">{serverText(plan.archetype)}</span>
                                    {plan.themes.length > 0 && <> · {plan.themes.join(', ')}</>}
                                    {t(
                                        '. Each card that goes out is replaced by one that does its job and serves the same themes.',
                                    )}
                                </p>
                            )}
                            <div className="mt-4 flex items-center justify-between">
                                <h3 className="font-display text-lg text-ink">
                                    {plan.swaps.length === 1
                                        ? t('{count} swap', { count: plan.swaps.length })
                                        : t('{count} swaps', { count: plan.swaps.length })}
                                </h3>
                                {saved > 0.5 && (
                                    <span className="text-xs font-semibold text-emerald-300">
                                        {t('Saves {dollars}', { dollars: dollars(saved) })}
                                    </span>
                                )}
                            </div>
                            <ol className="mt-2 flex flex-col gap-1.5">
                                {plan.swaps.map((swap, index) => (
                                    <SwapRow key={`${index}-${swap.out}-${swap.in}`} swap={swap} index={index} />
                                ))}
                            </ol>
                        </>
                    )}
                    {error && (
                        <p
                            role="alert"
                            className="mt-3 rounded border border-danger-deep/60 bg-[#1f1014] px-3 py-2 text-xs text-ink"
                        >
                            {error}
                        </p>
                    )}
                </div>

                <footer className="flex flex-wrap items-end gap-3 border-t border-line bg-surface-2/40 px-5 py-3">
                    <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-[11px] text-ink-muted">
                        {t('Save as a new deck')}
                        <input
                            value={name}
                            maxLength={120}
                            onChange={(event) => setName(event.target.value)}
                            className="rounded border border-line bg-void px-2.5 py-1.5 text-sm text-ink focus:border-gold focus:outline-none"
                        />
                    </label>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="rounded px-4 py-2 text-sm text-ink-muted hover:text-ink disabled:opacity-40"
                    >
                        {t('Cancel')}
                    </button>
                    <button
                        type="button"
                        onClick={() => void apply()}
                        disabled={!plan || !plan.reached || saving || name.trim() === ''}
                        className="btn-primary inline-flex items-center gap-2 rounded px-5 py-2 text-sm font-semibold disabled:opacity-40"
                    >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                        {plan && plan.swaps.length === 0 ? t('Use this deck') : t('Apply swaps & save')}
                    </button>
                </footer>
            </div>
        </div>
    );
}
