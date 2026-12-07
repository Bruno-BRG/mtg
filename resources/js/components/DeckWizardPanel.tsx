import React, { useEffect, useState } from 'react';
import { Loader2, Wand2 } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import type { analyzeDeck } from '../lib/deckAnalytics';
import type { Card, Deck, DeckCardWithCard } from '../types/mtg';

type DeckAnalytics = ReturnType<typeof analyzeDeck>;

interface RoleConfig {
    key: 'ramp' | 'draw' | 'removal' | 'wipes';
    label: string;
    range: string;
    min: number;
    max: number;
    dot: string;
    query: string;
}

const ROLES: RoleConfig[] = [
    {
        key: 'ramp',
        label: 'Ramp',
        range: '10–16',
        min: 0,
        max: 24,
        dot: 'bg-emerald-400',
        query: '-t:land (o:"add {" or o:"search your library for a basic land") mv<=4',
    },
    {
        key: 'draw',
        label: 'Card draw',
        range: '8–12',
        min: 0,
        max: 20,
        dot: 'bg-sky-400',
        query: '-t:land o:"draw" mv<=5',
    },
    {
        key: 'removal',
        label: 'Removal',
        range: '6–10',
        min: 0,
        max: 18,
        dot: 'bg-orange-400',
        query: '-t:land (o:"destroy target" or o:"exile target" or o:"counter target") mv<=4',
    },
    {
        key: 'wipes',
        label: 'Board wipes',
        range: '1–4',
        min: 0,
        max: 8,
        dot: 'bg-rose-400',
        query: '-t:land (o:"destroy all" or o:"exile all" or o:"return all")',
    },
];

function idClause(colorIdentity: string): string {
    const letters = (colorIdentity || '')
        .toUpperCase()
        .replace(/[^WUBRG]/g, '')
        .split('');
    if (letters.length === 0) return 'id<=c';
    return `id<=${[...new Set(letters)].join('')}`;
}

interface DeckWizardPanelProps {
    deck: Deck;
    cards: DeckCardWithCard[];
    analytics: DeckAnalytics;
    canEdit: boolean;
    onChanged: () => void;
    onToast: (msg: string) => void;
}

/**
 * Interactive Deck Wizard role sliders (inspired by Manafold):
 * Move any role slider above or below your current count and click "Tune deck"
 * to automatically add or trim matching cards in your Commander's color identity.
 */
export const DeckWizardPanel: React.FC<DeckWizardPanelProps> = ({
    deck,
    cards,
    analytics,
    canEdit,
    onChanged,
    onToast,
}) => {
    const currentCounts = {
        ramp: analytics.roleGauges.find((g) => g.role === 'ramp')?.count ?? 0,
        draw: analytics.roleGauges.find((g) => g.role === 'draw')?.count ?? 0,
        removal: analytics.roleGauges.find((g) => g.role === 'removal')?.count ?? 0,
        wipes: analytics.roleGauges.find((g) => g.role === 'wipes')?.count ?? 0,
    };

    const [targets, setTargets] = useState(currentCounts);
    const [tuning, setTuning] = useState(false);

    // Sync sliders when deck cards change externally
    useEffect(() => {
        setTargets({
            ramp: analytics.roleGauges.find((g) => g.role === 'ramp')?.count ?? 0,
            draw: analytics.roleGauges.find((g) => g.role === 'draw')?.count ?? 0,
            removal: analytics.roleGauges.find((g) => g.role === 'removal')?.count ?? 0,
            wipes: analytics.roleGauges.find((g) => g.role === 'wipes')?.count ?? 0,
        });
    }, [cards.length, analytics]);

    const dirty = ROLES.some((r) => targets[r.key] !== currentCounts[r.key]);

    async function tuneDeck() {
        if (!canEdit || tuning || !dirty) return;
        setTuning(true);
        let added = 0;
        let removed = 0;
        try {
            const id = idClause(deck.color_identity);
            const existingNames = new Set(cards.map((c) => c.card.name.toLowerCase()));

            for (const role of ROLES) {
                const delta = targets[role.key] - currentCounts[role.key];
                if (delta > 0) {
                    const res = await api.get<{ data: Card[] }>(
                        `/api/cards/search?q=${encodeURIComponent(`${id} ${role.query}`)}&per_page=${delta + 15}`,
                    );
                    let need = delta;
                    for (const candidate of res.data ?? []) {
                        if (need <= 0) break;
                        const key = candidate.name.toLowerCase();
                        if (existingNames.has(key)) continue;
                        existingNames.add(key);
                        try {
                            await api.post(`/api/decks/${deck.id}/cards`, {
                                card_id: candidate.id,
                                quantity: 1,
                                zone: 'mainboard',
                            });
                            added++;
                            need--;
                        } catch {
                            // Skip illegal or duplicate cards
                        }
                    }
                } else if (delta < 0) {
                    const toTrim = -delta;
                    const roleItems = cards
                        .filter(
                            (item) =>
                                item.zone === 'mainboard' &&
                                !item.card.type_line.toLowerCase().includes('land') &&
                                (analytics.cardRoles[item.id]?.includes(role.key) ?? false),
                        )
                        .slice(0, toTrim);
                    for (const item of roleItems) {
                        try {
                            await api.del(`/api/decks/${deck.id}/cards/${item.id}`);
                            removed++;
                        } catch {
                            // Ignore
                        }
                    }
                }
            }

            onChanged();
            onToast(
                added || removed
                    ? `Deck tuned: ${added > 0 ? `+${added} added` : ''}${added && removed ? ', ' : ''}${removed > 0 ? `-${removed} removed` : ''}.`
                    : 'No matching swaps found for those sliders.',
            );
        } catch (err) {
            onToast(errorMessage(err, 'Could not tune deck.'));
        } finally {
            setTuning(false);
        }
    }

    return (
        <section className="rounded-lg border border-line bg-surface-1/85 p-4">
            <div className="mb-3 flex items-center justify-between">
                <div>
                    <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold text-ink">
                        <Wand2 className="h-3.5 w-3.5 text-gold" />
                        Deck Wizard
                    </h3>
                    <p className="text-[11px] text-ink-faint">Move a slider to auto-add or trim cards</p>
                </div>
            </div>

            <div className="space-y-3">
                {ROLES.map((role) => {
                    const current = currentCounts[role.key];
                    const target = targets[role.key];
                    const changed = target !== current;
                    return (
                        <div key={role.key}>
                            <div className="mb-1 flex items-center justify-between text-xs">
                                <span className="flex items-center gap-1.5 font-medium text-ink">
                                    <span className={`h-2 w-2 rounded-full ${role.dot}`} />
                                    {role.label}
                                </span>
                                <span className="flex items-center gap-1.5 tabular-nums">
                                    <span className={changed ? 'font-bold text-gold-soft' : 'font-semibold text-ink'}>
                                        {target}
                                    </span>
                                    <span className="text-[10px] text-ink-faint">{role.range}</span>
                                </span>
                            </div>
                            <input
                                type="range"
                                min={role.min}
                                max={role.max}
                                disabled={!canEdit || tuning}
                                value={target}
                                onChange={(e) =>
                                    setTargets((prev) => ({ ...prev, [role.key]: Number(e.target.value) }))
                                }
                                className="w-full accent-gold disabled:opacity-50"
                            />
                        </div>
                    );
                })}
            </div>

            {canEdit && (
                <button
                    type="button"
                    disabled={!dirty || tuning}
                    onClick={() => void tuneDeck()}
                    className="btn-primary mt-4 flex w-full items-center justify-center gap-2 rounded-md py-2 text-xs font-bold disabled:opacity-40"
                >
                    {tuning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                    {tuning ? 'Tuning deck…' : dirty ? 'Tune deck to sliders' : 'Sliders match deck'}
                </button>
            )}
        </section>
    );
};
