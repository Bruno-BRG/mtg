import { useState } from 'react';
import { Cog, Crosshair, Layers, Sparkles, Zap } from 'lucide-react';
import { catalogImageUrl } from '../../lib/cardArt';
import { stackCard } from '../../lib/matchView';
import type { OptionView, StackItem } from '../../types/match';
import { Modal } from '../Modal';
import { ProxyCard, renderOracleWithSymbols } from '../ProxyCard';

const KIND = { spell: 'Spell', ability: 'Ability', trigger: 'Trigger' };
const ICON = { spell: Zap, ability: Cog, trigger: Sparkles };

function readable(name: string, text: string): string {
    const plain = text.replace(/\s*\(\d+\)/g, '');
    return plain.startsWith(`${name} - `) ? plain.slice(name.length + 3) : plain;
}

/** The stack stays on the table while priority and responses stay in the decision bar. */
export function StackOverlay({
    stack,
    revision,
    sleeveId,
    seatName,
    waitingSeat,
    targetFor,
    onChoose,
    busy,
}: {
    stack: StackItem[];
    revision: number;
    sleeveId?: string | null;
    seatName: (seat: number) => string;
    waitingSeat: number | null;
    targetFor: (id: number) => OptionView | undefined;
    onChoose: (option: OptionView) => void;
    busy: boolean;
}) {
    const [selection, setSelection] = useState<{ id: number; revision: number } | null>(null);
    const inspected = selection?.revision === revision ? stack.find((item) => item.id === selection.id) : undefined;

    if (!stack.length) return null;
    // The API lists items in insertion order, with the next to resolve at the end.
    const items = stack.slice().reverse();

    return (
        <section className="arena-stack" aria-label="Spell stack">
            <div className="arena-stack-heading">
                <Layers size={16} aria-hidden="true" />
                <h2>Stack</h2>
                <span>{stack.length}</span>
            </div>
            <div className="arena-stack-list" data-link-clip>
                {items.map((item, index) => {
                    const option = targetFor(item.id);
                    const Icon = ICON[item.kind];
                    return (
                        <button
                            key={item.id}
                            type="button"
                            className="arena-stack-item"
                            data-next={index === 0 || undefined}
                            data-target={Boolean(option) || undefined}
                            data-table-anchor={`stack:${item.id}`}
                            aria-label={
                                option ? `Target ${item.name} on the stack` : `Inspect ${item.name} on the stack`
                            }
                            disabled={Boolean(option) && busy}
                            onClick={() => (option ? onChoose(option) : setSelection({ id: item.id, revision }))}
                        >
                            {item.scryfall_id ? (
                                <img
                                    src={catalogImageUrl(item.scryfall_id, 'art_crop')}
                                    alt=""
                                    loading="lazy"
                                    className="arena-stack-art"
                                />
                            ) : (
                                <Icon size={16} aria-hidden="true" />
                            )}
                            <span className="min-w-0">
                                <span className="block text-xs text-gold-soft">
                                    {index === 0 ? 'Up next' : KIND[item.kind]}
                                </span>
                                <strong className="block truncate text-sm">{item.name}</strong>
                            </span>
                        </button>
                    );
                })}
            </div>
            {waitingSeat !== null && <p className="text-xs text-ink-muted">Waiting for {seatName(waitingSeat)}</p>}
            {inspected && (
                <Modal
                    title={inspected.name}
                    description={`${KIND[inspected.kind]} · ${seatName(inspected.controller_seat)}`}
                    onClose={() => setSelection(null)}
                >
                    <div className="arena-inspector-grid">
                        <ProxyCard
                            card={stackCard(inspected)}
                            sleeveId={sleeveId}
                            size="sm"
                            className="max-w-full"
                            interactive={false}
                        />
                        <div className="space-y-3">
                            {inspected.description && inspected.description !== inspected.name && (
                                <p className="arena-card-text">
                                    {renderOracleWithSymbols(readable(inspected.name, inspected.description))}
                                </p>
                            )}
                            {inspected.targets.length > 0 && (
                                <ul aria-label="Targets" className="flex flex-wrap gap-1.5">
                                    {inspected.targets.map((target, index) => (
                                        <li
                                            key={`${index}-${target}`}
                                            className="flex items-center gap-1 rounded-md border border-line-strong bg-void px-2 py-1 text-xs text-ink"
                                        >
                                            <Crosshair size={13} aria-hidden="true" />
                                            {target}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                </Modal>
            )}
        </section>
    );
}
