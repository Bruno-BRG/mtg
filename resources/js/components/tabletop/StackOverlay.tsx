import React from 'react';
import { isTokenCard, type ParsedCardEffect } from '../../lib/mtgRules';
import {
    collectGreatHengeEntryTriggers,
    isSupportedTheGreatHenge,
    type GreatHengeEntrySource,
    type GreatHengeEntryTrigger,
} from '../../lib/cardRules/battlefield-entries';
import type { Card } from '../../types/mtg';
import { ProxyCard } from '../ProxyCard';
import type { TabletopCardItem } from './ScryModal';

/** A spell cast from hand or the command zone, as stored by older saves too. */
export interface SpellStackItem {
    kind: 'spell';
    uid: string;
    item: TabletopCardItem;
    source: 'hand' | 'command';
    effects: ParsedCardEffect[];
}

/**
 * A The Great Henge entry trigger on the same stack. It is a triggered ability,
 * not a spell: resolving it never moves a card to the graveyard, and it still
 * resolves if its source has left the battlefield.
 */
export interface GreatHengeTriggerStackItem {
    kind: 'great_henge_entry';
    uid: string;
    trigger: GreatHengeEntryTrigger<string>;
    /** Snapshot of the Henge that produced the trigger, for display only. */
    sourceCard: Card;
    /** Snapshot of the creature that entered, for display and the counter instruction. */
    enteringCard: Card;
}

export type StackItem = SpellStackItem | GreatHengeTriggerStackItem;

export function isGreatHengeTriggerStackItem(entry: StackItem): entry is GreatHengeTriggerStackItem {
    return entry.kind === 'great_henge_entry';
}

function isCreatureFront(card: Card): boolean {
    const front = ((card.type_line || '').split('//')[0] ?? '').toLowerCase();
    return front.includes('creature');
}

export interface CollectGreatHengeStackOptions {
    /** The permanent that just entered the battlefield. */
    readonly entering: TabletopCardItem;
    /** Battlefield before the entry, or a board snapshot that excludes `entering`. */
    readonly board: readonly TabletopCardItem[];
    /** Controller of the entering permanent and of every battlefield Henge passed in. */
    readonly controllerId: string;
    /** Identity of this entry event. Defaults to a time-scoped id. */
    readonly eventId?: string;
}

/**
 * Collects one stack item per supported The Great Henge on `board`, using the
 * engine-neutral primitive. A token, a noncreature, or a board without a
 * supported Henge produces no items.
 */
export function collectGreatHengeTriggerStackItems({
    entering,
    board,
    controllerId,
    eventId,
}: CollectGreatHengeStackOptions): GreatHengeTriggerStackItem[] {
    const sources: GreatHengeEntrySource<string>[] = [];
    for (const permanent of board) {
        if (!isSupportedTheGreatHenge(permanent.card)) continue;
        sources.push({ sourceId: permanent.uid, controllerId, card: permanent.card });
    }
    if (sources.length === 0) return [];

    const triggers = collectGreatHengeEntryTriggers<string>({
        eventId: eventId ?? `entry-${entering.uid}-${Date.now()}`,
        entering: {
            permanentId: entering.uid,
            controllerId,
            isCreature: isCreatureFront(entering.card),
            isToken: isTokenCard(entering.card),
            card: entering.card,
        },
        sources,
    });

    const cardsByUid = new Map(board.map((permanent) => [permanent.uid, permanent.card]));
    return triggers.map((trigger) => ({
        kind: 'great_henge_entry',
        uid: trigger.triggerId,
        trigger,
        sourceCard: cardsByUid.get(String(trigger.sourceId)) ?? entering.card,
        enteringCard: entering.card,
    }));
}

function asRecord(value: unknown): Record<string, unknown> | null {
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

/**
 * Normalizes one persisted stack entry. Saves written before this union existed
 * stored spells without a `kind`; those are treated as spells. Unknown or
 * malformed entries are dropped instead of crashing the table.
 */
export function normalizeStackItem(raw: unknown): StackItem | null {
    const record = asRecord(raw);
    if (!record) return null;

    if (record.kind === 'great_henge_entry') {
        const trigger = asRecord(record.trigger);
        if (!trigger || typeof trigger.triggerId !== 'string') return null;
        const sourceCard = asRecord(record.sourceCard);
        if (!sourceCard) return null;
        const enteringCard = asRecord(record.enteringCard) ?? sourceCard;
        return {
            kind: 'great_henge_entry',
            uid: typeof record.uid === 'string' ? record.uid : trigger.triggerId,
            trigger: trigger as unknown as GreatHengeEntryTrigger<string>,
            sourceCard: sourceCard as unknown as Card,
            enteringCard: enteringCard as unknown as Card,
        };
    }

    const spellItem = asRecord(record.item);
    if (!spellItem || typeof record.uid !== 'string') return null;
    return {
        kind: 'spell',
        uid: record.uid,
        item: spellItem as unknown as TabletopCardItem,
        source: record.source === 'command' ? 'command' : 'hand',
        effects: Array.isArray(record.effects) ? (record.effects as ParsedCardEffect[]) : [],
    };
}

/** Normalizes a persisted stack array, keeping only entries the table can use. */
export function normalizeStackItems(raw: unknown): StackItem[] {
    if (!Array.isArray(raw)) return [];
    const normalized: StackItem[] = [];
    for (const candidate of raw) {
        const item = normalizeStackItem(candidate);
        if (item) normalized.push(item);
    }
    return normalized;
}

interface StackOverlayProps {
    stack: StackItem[];
    sleeveId: string;
    onResolveTop: () => void;
    onResolveAll: () => void;
    onCounterItem: (uid: string) => void;
    onInspectCard?: (item: TabletopCardItem) => void;
}

export function formatParsedEffect(effect: ParsedCardEffect): string {
    switch (effect.kind) {
        case 'draw':
            return `Draw ${effect.count} card${effect.count > 1 ? 's' : ''}`;
        case 'gain_life':
            return `Gain ${effect.amount} life`;
        case 'lose_life':
            return `Lose ${effect.amount} life`;
        case 'scry':
            return `Scry ${effect.count}`;
        case 'surveil':
            return `Surveil ${effect.count}`;
        case 'tutor':
            return effect.landOnly ? 'Search library for a land' : 'Search library for a card';
        case 'create_token':
            return `Create ${effect.count}x ${effect.name} token`;
        case 'proliferate':
            return 'Proliferate';
        case 'destroy_or_exile_target':
            return effect.action === 'destroy'
                ? 'Destroy target'
                : effect.action === 'exile'
                  ? 'Exile target'
                  : 'Return to hand';
        case 'counter_spell':
            return 'Counter target spell';
        case 'damage':
            return `Deal ${effect.amount} damage`;
    }
}

export const StackOverlay: React.FC<StackOverlayProps> = ({
    stack,
    sleeveId,
    onResolveTop,
    onResolveAll,
    onCounterItem,
    onInspectCard,
}) => {
    if (stack.length === 0) return null;

    // LIFO order: top of stack (last pushed) renders first
    const lifoItems = [...stack].reverse();
    const triggerCount = stack.filter(isGreatHengeTriggerStackItem).length;

    return (
        <aside
            aria-label="Stack"
            className="fixed top-20 right-4 z-40 flex w-[356px] max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-md border border-line bg-surface-1 p-4 shadow-2xl"
        >
            <div className="flex items-center justify-between gap-2">
                <div>
                    <div className="text-xs font-bold text-gold">The Stack</div>
                    <p className="mt-0.5 text-[10px] text-ink-muted">LIFO • Top resolves first</p>
                    <p className="text-[10px] text-ink-faint">Manual priority • opponent triggers are not automated</p>
                </div>
                <span className="rounded border border-line bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-gold">
                    {stack.length} {stack.length === 1 ? 'item' : 'items'}
                </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
                <button
                    type="button"
                    onClick={onResolveTop}
                    className="rounded-md bg-gold px-3 py-1.5 text-xs font-semibold text-gold-ink transition hover:bg-gold-soft"
                >
                    Resolve Top
                </button>
                <button
                    type="button"
                    onClick={onResolveAll}
                    className="rounded-md border border-line-strong bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-surface-3"
                >
                    Resolve All
                </button>
            </div>

            {triggerCount > 0 && (
                <p className="rounded border border-line bg-void px-2 py-1 text-[10px] text-ink-muted">
                    {triggerCount} triggered {triggerCount === 1 ? 'ability' : 'abilities'} on the stack; resolving them
                    does not move cards to the graveyard.
                </p>
            )}

            <div className="flex max-h-[48vh] flex-col gap-2.5 overflow-y-auto pr-0.5">
                {lifoItems.map((entry, idx) => {
                    const isTop = idx === 0;
                    const isTrigger = isGreatHengeTriggerStackItem(entry);
                    const card = isTrigger ? entry.sourceCard : entry.item.card;
                    const inspectItem: TabletopCardItem = isTrigger
                        ? {
                              uid: entry.uid,
                              card: entry.sourceCard,
                              finish: 'standard',
                              tapped: false,
                              counters: 0,
                          }
                        : entry.item;

                    return (
                        <div
                            key={entry.uid}
                            className={`flex gap-3 rounded-md border p-2.5 transition ${
                                isTop ? 'border-gold/60 bg-surface-2' : 'border-line bg-void'
                            }`}
                        >
                            <div className="shrink-0">
                                <ProxyCard
                                    card={card}
                                    finish={isTrigger ? 'standard' : entry.item.finish}
                                    sleeveId={sleeveId}
                                    size="xs"
                                    interactive={false}
                                    onClick={() => onInspectCard?.(inspectItem)}
                                />
                            </div>

                            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                                <div>
                                    <div className="flex items-center justify-between gap-1">
                                        <span
                                            className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] ${
                                                isTrigger
                                                    ? 'border-gold/50 bg-gold-dim text-gold'
                                                    : isTop
                                                      ? 'border-gold/50 bg-gold text-gold-ink'
                                                      : 'border-line bg-surface-2 text-ink-muted'
                                            }`}
                                        >
                                            {isTrigger
                                                ? isTop
                                                    ? 'Top • Trigger'
                                                    : 'Trigger'
                                                : isTop
                                                  ? 'Top • Next'
                                                  : `#${idx + 1} on stack`}
                                        </span>
                                        {!isTrigger && entry.item.card.mana_cost && (
                                            <span className="truncate font-mono text-[10px] text-gold">
                                                {entry.item.card.mana_cost}
                                            </span>
                                        )}
                                        {isTrigger && (
                                            <span className="truncate font-mono text-[10px] text-gold">triggered</span>
                                        )}
                                    </div>

                                    <h3 className="mt-1 truncate text-xs font-bold text-ink">{card.name}</h3>
                                    <p className="truncate text-[10px] text-ink-muted">
                                        {isTrigger ? 'Triggered ability' : entry.item.card.type_line}
                                    </p>

                                    {isTrigger ? (
                                        <p className="mt-1.5 text-[10px] leading-snug text-ink-muted">
                                            Whenever a nontoken creature you control enters: put a +1/+1 counter on{' '}
                                            <span className="font-semibold text-ink">{entry.enteringCard.name}</span>{' '}
                                            and draw a card.
                                        </p>
                                    ) : entry.effects.length > 0 ? (
                                        <div className="mt-1.5 flex flex-wrap gap-1">
                                            {entry.effects.map((eff, eIdx) => (
                                                <span
                                                    key={eIdx}
                                                    className="inline-flex items-center rounded border border-line bg-void px-1.5 py-0.5 text-[9px] font-semibold text-gold"
                                                >
                                                    {formatParsedEffect(eff)}
                                                </span>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="mt-1.5 line-clamp-2 text-[10px] text-ink-muted">
                                            {entry.item.card.oracle_text || 'Spell on the stack.'}
                                        </p>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => onCounterItem(entry.uid)}
                                    className="rounded border border-[#7f1d1d] bg-[#2a1215] px-2 py-1 text-[10px] font-semibold text-[#fda4af] transition hover:bg-[#3f161b]"
                                >
                                    {isTrigger ? 'Counter Ability' : 'Counter Spell'}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </aside>
    );
};
