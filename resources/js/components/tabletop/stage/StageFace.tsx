import { memo, useState } from 'react';
import { catalogImageUrl, fallBackToScryfallImage } from '../../../lib/cardArt';
import { counterName, loyaltyCounters, otherCounters, plusCounters, plusLabel } from '../../../lib/counters';
import { hiddenFace } from '../../../lib/matchView';
import type { CardView } from '../../../types/match';
import { SleeveBack } from '../../SleeveBack';
import { TokenArt } from '../TokenArt';
import type { StageMode } from './geometry';
import { cardName } from '../../../lib/cardWords';
import { t } from '../../../lib/i18n';

/** Keyword icons in the prototype's line style, in the order a card shows them. */
const KEYWORD_ICONS: { names: string[]; label: string; d: string }[] = [
    { names: ['flying'], label: t('Flying'), d: 'M3 15c5-1 8-5 9-11 1 6 4 10 9 11-4 0-7 2-9 5-2-3-5-5-9-5z' },
    { names: ['reach'], label: t('Reach'), d: 'M12 21V5M6 11l6-6 6 6M5 3h14' },
    {
        names: ['vigilance'],
        label: t('Vigilance'),
        d: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z',
    },
    { names: ['haste'], label: t('Haste'), d: 'M13 2L4 14h7l-1 8 9-12h-7z' },
    { names: ['trample'], label: t('Trample'), d: 'M4 18l5-5 4 3 7-9M15 7h5v5' },
    {
        names: ['first_strike', 'double_strike'],
        label: t('First strike'),
        d: 'M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4',
    },
    {
        names: ['deathtouch'],
        label: t('Deathtouch'),
        d: 'M12 3a7 7 0 0 0-4 12.7V20h8v-4.3A7 7 0 0 0 12 3zM9.5 9.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM14.5 9.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z',
    },
    {
        names: ['lifelink'],
        label: t('Lifelink'),
        d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
    },
    { names: ['menace'], label: t('Menace'), d: 'M4 4l4 6-4 10 8-5 8 5-4-10 4-6-8 4z' },
    { names: ['hexproof', 'shroud'], label: t('Hexproof'), d: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4' },
    { names: ['indestructible'], label: t('Indestructible'), d: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z' },
];

const KEYWORD_LABEL: Record<string, string> = { double_strike: t('Double strike'), shroud: t('Shroud') };

export function KeywordIcon({ d, label, size }: { d: string; label: string; size: number }) {
    return (
        <span className="stage-kw" title={label}>
            <svg width={size} height={size} viewBox="0 0 24 24" fill="none" role="img" aria-label={label}>
                <path d={d} />
            </svg>
        </span>
    );
}

/** The One Ring, for the Ring-bearer: a band seen at an angle. */
const RING_PATH =
    'M12 5c-5 0-8.5 3.1-8.5 7s3.5 7 8.5 7 8.5-3.1 8.5-7-3.5-7-8.5-7zM12 8.6c-3.2 0-5.3 1.6-5.3 3.4s2.1 3.4 5.3 3.4 5.3-1.6 5.3-3.4-2.1-3.4-5.3-3.4z';
/** Goaded: a target with an arrow, it must attack someone else. */
const GOAD_PATH = 'M12 4a8 8 0 1 0 8 8M12 8a4 4 0 1 0 4 4M12 12l9-9M16 3h5v5';

/** How many keyword icons fit down the side of a card; the rest are named in the last icon's place. */
const MAX_KEYWORDS = 3;

export const SWORD_PATH = 'M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2';
export const SHIELD_PATH = 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z';
const AIM_PATH = 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 2v5M12 17v5M2 12h5M17 12h5';

export function FlagIcon({ d, size = 15 }: { d: string; size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d={d} />
        </svg>
    );
}

interface StageFaceProps {
    card: CardView;
    mode: StageMode;
    /** A land: no name strip, the tap badge sits in the middle. */
    land?: boolean;
    /** The opponents' smaller rows use the smaller power/toughness plate. */
    small?: boolean;
    combat?: 'attacking' | 'blocking';
    /** A legal target now, or one already picked. */
    aim?: 'targetable' | 'targeted';
    /** The damage its blockers will deal this attacker, as the engine predicts it. */
    hit?: number;
    sleeveId?: string | null;
    /** The picture alone, for a card drawn thumbnail-small (a commander in a nameplate): no stats, icons or counters. */
    bare?: boolean;
}

/**
 * A permanent as the prototype draws it (card() in gen.mjs): the art crop in Compact, with its name on top, or the whole
 * card in Realistic, keyword icons and the power/toughness plate. Only the picture differs between the two. The frame, the tilt and the glow come from
 * the CSS of .table-card[data-look='stage'].
 */
function StageFaceBase({
    card,
    mode,
    land = false,
    small = false,
    combat,
    aim,
    hit,
    sleeveId,
    bare = false,
}: StageFaceProps) {
    const [failed, setFailed] = useState(false);
    if (hiddenFace(card)) return <SleeveBack sleeveId={sleeveId} compact className="stage-sleeve" />;
    const real = mode === 'realistic';
    const size = real ? 'normal' : 'art_crop';
    const held = card.keywords ?? [];
    const allIcons = KEYWORD_ICONS.filter((kw) => kw.names.some((name) => held.includes(name)));
    const overflow = allIcons.length > MAX_KEYWORDS ? allIcons.slice(MAX_KEYWORDS - 1) : [];
    const icons = overflow.length > 0 ? allIcons.slice(0, MAX_KEYWORDS - 1) : allIcons;
    const labelOf = (kw: (typeof KEYWORD_ICONS)[number]) => {
        const name = kw.names.find((n) => held.includes(n)) ?? kw.names[0];
        return KEYWORD_LABEL[name] ?? kw.label;
    };
    return (
        <>
            {card.scryfall_id && !failed ? (
                <img
                    className="stage-art"
                    src={catalogImageUrl(card.scryfall_id, size)}
                    alt=""
                    draggable={false}
                    decoding="async"
                    onError={(event) => {
                        if (event.currentTarget.dataset.fallback === 'scryfall') {
                            setFailed(true);
                            return;
                        }
                        fallBackToScryfallImage(event, card.scryfall_id ?? '', size);
                    }}
                />
            ) : (
                <TokenArt card={card} className="stage-art" />
            )}
            {bare ? null : (
                <StageMarks
                    card={card}
                    real={real}
                    land={land}
                    small={small}
                    combat={combat}
                    aim={aim}
                    hit={hit}
                    icons={icons}
                    overflow={overflow}
                    labelOf={labelOf}
                />
            )}
        </>
    );
}

/** The face keeps its picture and badges while its card and marks stay the same, between table renders. */
export const StageFace = memo(StageFaceBase);

/** What StageFace draws over the picture: the name, keyword and status icons, combat flags, stats and counters. */
function StageMarks({
    card,
    real,
    land,
    small,
    combat,
    aim,
    hit,
    icons,
    overflow,
    labelOf,
}: {
    card: CardView;
    real: boolean;
    land: boolean;
    small: boolean;
    combat?: 'attacking' | 'blocking';
    aim?: 'targetable' | 'targeted';
    hit?: number;
    icons: (typeof KEYWORD_ICONS)[number][];
    overflow: (typeof KEYWORD_ICONS)[number][];
    labelOf: (kw: (typeof KEYWORD_ICONS)[number]) => string;
}) {
    const net = plusCounters(card.counters);
    const loyalty = loyaltyCounters(card.counters);
    const others = otherCounters(card.counters);
    const stats = card.stats;
    const raised = net > 0;
    return (
        <>
            {!real && !land && <span className="stage-name">{cardName(card.name)}</span>}
            {/* Keywords run down the left edge, under the name, so a card with many never covers its stats. */}
            {icons.length > 0 && (
                <span className="stage-kws">
                    {icons.map((kw) => (
                        <KeywordIcon key={kw.label} d={kw.d} label={labelOf(kw)} size={small ? 11 : 13} />
                    ))}
                    {overflow.length > 0 && (
                        <span className="stage-kw stage-kw-more" title={overflow.map(labelOf).join(', ')}>
                            +{overflow.length}
                        </span>
                    )}
                </span>
            )}
            {(card.ring_bearer || card.goaded) && (
                <span className="stage-status">
                    {card.ring_bearer && (
                        <span
                            className="stage-status-ring"
                            role="img"
                            aria-label={t('Ring-bearer')}
                            title={t('Ring-bearer')}
                        >
                            <FlagIcon d={RING_PATH} size={small ? 15 : 18} />
                        </span>
                    )}
                    {card.goaded && (
                        <span className="stage-status-goad" role="img" aria-label={t('Goaded')} title={t('Goaded')}>
                            <FlagIcon d={GOAD_PATH} size={small ? 12 : 14} />
                        </span>
                    )}
                </span>
            )}
            {combat && (
                <span
                    className={`stage-flag stage-flag-${combat}`}
                    role="img"
                    aria-label={combat === 'attacking' ? t('Attacking') : t('Blocking')}
                >
                    <FlagIcon d={combat === 'attacking' ? SWORD_PATH : SHIELD_PATH} />
                </span>
            )}
            {hit !== undefined && hit > 0 && (
                <span className="stage-hit" role="img" aria-label={t('Takes {hit} from its blockers', { hit })}>
                    −{hit}
                </span>
            )}
            {aim && !combat && (
                <span
                    className="stage-flag stage-flag-aim"
                    role="img"
                    aria-label={aim === 'targeted' ? t('Targeted') : t('Can be targeted')}
                >
                    <FlagIcon d={AIM_PATH} />
                </span>
            )}
            {stats && (
                <span className={`stage-pt${small ? ' stage-pt-sm' : ''}`}>
                    {raised ? <span className="stage-pt-up">{stats}</span> : stats}
                </span>
            )}
            {(net !== 0 || loyalty !== null || others.length > 0) && (
                <span className="stage-counters">
                    {net !== 0 && (
                        <span className={`stage-counter ${net > 0 ? 'stage-counter-plus' : 'stage-counter-minus'}`}>
                            {plusLabel(net)}
                        </span>
                    )}
                    {loyalty !== null && (
                        <span className="stage-counter stage-counter-loyalty" title={t('Loyalty')}>
                            {loyalty}
                        </span>
                    )}
                    {others.map(({ name, count }) => (
                        <span
                            key={name}
                            className="stage-counter"
                            title={t('{counterName} counters', { counterName: counterName(name) })}
                        >
                            {count} {counterName(name)}
                        </span>
                    ))}
                </span>
            )}
        </>
    );
}
