import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bot, UserRound } from 'lucide-react';
import { catalogImageUrl } from '../../../lib/cardArt';
import type { CardView, ClockView, CommanderDamage, EffectView, LogLine } from '../../../types/match';
import { SeatClock } from '../SeatClock';
import { cardFromView } from '../../../lib/matchView';
import { ProxyCard } from '../../ProxyCard';
import { SleeveBack } from '../../SleeveBack';
import { LifeChange } from '../TableCues';
import { PileStack } from './HoloBoard';
import { cardName } from '../../../lib/cardWords';
import { serverText } from '../../../lib/serverText';
import { t } from '../../../lib/i18n';

/** Each seat's colour on the table: the viewer red, the opponents blue, green and teal, as in the prototype. */
export const SEAT_TINTS = ['#4fa3ff', '#3fd08a', '#3fd6e0'];
export const MY_TINT = '#ff5a3d';
const GOLD = '#f2c46d';

interface ZonesProps {
    x: number;
    y: number;
    seat: number;
    library: number;
    graveyard: CardView[];
    exile: number;
    sleeveId: string | null;
    /** The top of the library when an effect shows it. */
    libraryTop?: ReactNode;
    onOpen: (zone: 'graveyard' | 'exile') => void;
    /** Opens the viewer's own decklist; when set, the library pile is a button that opens it. */
    onOpenDeck?: () => void;
    /**
     * Where each pile lies on the field, from x and y. Without it the three stand side by side (the four-player
     * table's opponents).
     */
    places?: Record<'library' | 'graveyard' | 'exile', [number, number]>;
    /** Each pile's card size when it is placed on the field. */
    size?: [number, number];
    /** Whole-card mode: the graveyard's top card is shown whole, as the battlefield shows its cards. */
    real?: boolean;
}

/** Library, graveyard and exile, each a stack of cards on the mat with its count (zones() in the prototype). */
export function Zones({
    x,
    y,
    seat,
    library,
    graveyard,
    exile,
    sleeveId,
    libraryTop,
    onOpen,
    onOpenDeck,
    places,
    size,
    real = false,
}: ZonesProps) {
    const top = graveyard[0];
    const at = (zone: 'library' | 'graveyard' | 'exile') =>
        places ? { position: 'absolute' as const, left: places[zone][0], top: places[zone][1] } : undefined;
    return (
        <div
            className={`stage-hud stage-hud-live stage-zones${places ? ' stage-zones-placed' : ''}`}
            style={{
                left: x,
                top: y,
                ...(size ? { ['--pile-w' as string]: `${size[0]}px`, ['--pile-h' as string]: `${size[1]}px` } : {}),
            }}
        >
            {onOpenDeck ? (
                <button
                    type="button"
                    className="stage-zone"
                    style={at('library')}
                    title={t('Library: {library}. Open your decklist', { library })}
                    data-library-seat={seat}
                    data-empty={library === 0 ? '' : undefined}
                    onClick={onOpenDeck}
                >
                    <PileStack count={library}>
                        {libraryTop ?? (
                            <div className="stage-pile">
                                <SleeveBack sleeveId={sleeveId} compact />
                            </div>
                        )}
                    </PileStack>
                    <span className="stage-zc">{library}</span>
                </button>
            ) : (
                <div
                    className="stage-zone"
                    style={at('library')}
                    title={
                        library === 0
                            ? t('Library: empty. Drawing from it loses the game.')
                            : t('Library: {library}', { library })
                    }
                    data-library-seat={seat}
                    data-empty={library === 0 ? '' : undefined}
                >
                    <PileStack count={library}>
                        {libraryTop ?? (
                            <div className="stage-pile">
                                <SleeveBack sleeveId={sleeveId} compact />
                            </div>
                        )}
                    </PileStack>
                    <span className="stage-zc">{library}</span>
                </div>
            )}
            <button
                type="button"
                className="stage-zone"
                style={at('graveyard')}
                data-graveyard-seat={seat}
                title={t('Graveyard: {count}', { count: graveyard.length })}
                onClick={() => onOpen('graveyard')}
            >
                <PileStack count={graveyard.length}>
                    <div className="stage-gy">
                        {top?.scryfall_id ? (
                            <img
                                src={catalogImageUrl(top.scryfall_id, real ? 'normal' : 'art_crop')}
                                alt={cardName(top.name)}
                                data-whole={real ? '' : undefined}
                            />
                        ) : top ? (
                            // No picture for the top card (a token, say): its name on a dark face, not the pile's paper.
                            <span className="stage-gy-name">{cardName(top.name)}</span>
                        ) : null}
                    </div>
                </PileStack>
                <span className="stage-zc">{graveyard.length}</span>
            </button>
            <button
                type="button"
                className="stage-zone"
                style={at('exile')}
                title={t('Exile: {exile}', { exile })}
                onClick={() => onOpen('exile')}
            >
                <PileStack count={exile}>
                    <div className="stage-ex" />
                </PileStack>
                <span className="stage-zc">{exile}</span>
            </button>
        </div>
    );
}

/**
 * The command zone: a label over the commander card, which the caller draws so it keeps its actions. Without the label
 * where the card fills a cell of the seat's piles.
 */
export function CommandZone({
    x,
    y,
    label = true,
    children,
}: {
    x: number;
    y: number;
    label?: boolean;
    children: ReactNode;
}) {
    return (
        <div className="stage-cmdz" style={{ left: x, top: y }} title={label ? undefined : t('Commander')}>
            {label && <div className="stage-cmdl">{t('Commander')}</div>}
            {children}
        </div>
    );
}

/**
 * An opponent's nameplate on the far edge of its playmat: a small portrait, the name, the life and the cards in hand
 * in one quiet line. It is the seat's target and where a card it draws flies to. On the tilted board it stands up off
 * the mat to face the player.
 */
export function SeatPlate({
    cx,
    top,
    height,
    seat,
    name,
    life,
    hand,
    tint,
    active,
    art,
    bot,
    sleeveId,
    targetable,
    onTarget,
    emote,
    compact = false,
    width,
    piles,
    clock,
    icon,
    shaking = false,
    commanderDamage,
}: {
    /** What each commander has dealt this seat, after its life (CommanderDamageBadges). */
    commanderDamage?: ReactNode;
    /** The seat's piles and commander as small cards in the strip, between the name and the life (PlatePiles). */
    piles?: ReactNode;
    /** The avatar when no commander art stands for the seat. */
    icon?: ReactNode;
    /** The life shakes as damage lands. */
    shaking?: boolean;
    /** The emote the seat just sent, if it is still showing, keyed so the same one twice plays again. */
    emote?: { text: string; key: number };
    /** Compact plate for a shared multiplayer panel: smaller avatar and type, name clipped to its panel's width. */
    compact?: boolean;
    /**
     * A header strip of this width along the top of a shared panel, its left edge at `cx`: name on the left, life and
     * hand on the right. Without it the plate is centred on `cx`.
     */
    width?: number;
    /** The frame's clock snapshot; the bank shows beside the life when the table has a clock. */
    clock?: ClockView | null;
    cx: number;
    top: number;
    height: number;
    seat: number;
    name: string;
    life: number;
    hand: number;
    tint: string;
    active: boolean;
    art: CardView | null;
    bot: boolean;
    sleeveId: string | null;
    targetable: boolean;
    onTarget: () => void;
}) {
    const ring = active ? GOLD : tint;
    return (
        <div
            className={`stage-plate${compact ? ' stage-plate-sm' : ''}${width ? ' stage-plate-strip' : ''}${active ? ' stage-plate-active' : ''}${targetable ? ' stage-plate-target' : ''}`}
            data-seat-target={seat}
            role={targetable ? 'button' : 'group'}
            tabIndex={targetable ? 0 : undefined}
            aria-label={
                targetable
                    ? t('Target {name}', { name })
                    : t('{name}, {life} life, {hand} cards in hand', { name, life, hand })
            }
            onClick={targetable ? onTarget : undefined}
            onKeyDown={(e) => {
                if (targetable && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onTarget();
                }
            }}
            style={{
                top,
                height,
                left: cx,
                width,
                ['--ring' as string]: ring,
                ['--tint' as string]: tint,
            }}
        >
            <span className="stage-plate-avatar" data-avatar-seat={seat}>
                {art?.scryfall_id ? (
                    <img src={catalogImageUrl(art.scryfall_id, 'art_crop')} alt="" draggable={false} />
                ) : (
                    (icon ?? (bot ? <Bot className="h-1/2 w-1/2" /> : <UserRound className="h-1/2 w-1/2" />))
                )}
            </span>
            <b className="stage-plate-name" title={bot ? t('{name} (bot)', { name }) : name}>
                {name}
            </b>
            {piles}
            <span className={`stage-plate-life${shaking ? ' life-hit-shake' : ''}`} title={t('Life')}>
                {life}
                <LifeChange life={life} />
            </span>
            {commanderDamage}
            <SeatClock clock={clock} seat={seat} className="stage-plate-bank" />
            <span className="stage-plate-hand" data-hand-seat={seat} title={t('Hand: {hand} cards', { hand })}>
                <span className="stage-plate-sleeve">
                    <SleeveBack sleeveId={sleeveId} compact />
                </span>
                {hand}
            </span>
            {emote && (
                <span key={emote.key} className="stage-plate-emote" role="status">
                    {emote.text}
                </span>
            )}
        </div>
    );
}

/** This much damage or less from losing to one commander, its badge turns red. */
const COMMANDER_DAMAGE_WARNING = 7;

/** The combat damage each commander has dealt a seat: its art, ringed in its owner's colour, and the running count. */
export function CommanderDamageBadges({
    dealt,
    tintOf,
}: {
    dealt: CommanderDamage[] | undefined;
    tintOf: (seat: number) => string;
}) {
    if (!dealt?.length) return null;
    return (
        <span className="stage-plate-cmdrs">
            {dealt.map((entry) => {
                const text = t('Commander damage from {name}: {damage} of {lethal}', {
                    name: cardName(entry.name),
                    damage: entry.damage,
                    lethal: entry.lethal,
                });
                return (
                    <span
                        key={entry.card_id}
                        className="stage-plate-cmdr"
                        role="img"
                        aria-label={text}
                        title={text}
                        data-urgent={entry.lethal - entry.damage <= COMMANDER_DAMAGE_WARNING ? '' : undefined}
                        style={{ ['--from' as string]: tintOf(entry.owner_seat) }}
                    >
                        <span className="stage-plate-cmdr-art">
                            {entry.scryfall_id && (
                                <img src={catalogImageUrl(entry.scryfall_id, 'art_crop')} alt="" draggable={false} />
                            )}
                        </span>
                        {entry.damage}
                        <small>/{entry.lethal}</small>
                    </span>
                );
            })}
        </span>
    );
}

/**
 * An opponent's library, graveyard, exile and commander as small cards in its header strip on the four-player table,
 * so they stand off the mat and never break the rows of cards in play. Graveyard and exile open their lists.
 */
export function PlatePiles({
    seat,
    library,
    graveyard,
    exile,
    sleeveId,
    commander,
    onOpen,
}: {
    seat: number;
    library: number;
    graveyard: CardView[];
    exile: number;
    sleeveId: string | null;
    /** The commander card, drawn by the caller so it keeps its actions; null when it is not in the command zone. */
    commander: ReactNode;
    onOpen: (zone: 'graveyard' | 'exile') => void;
}) {
    const top = graveyard[0];
    // The strip is the seat's target: a click on a pile opens the pile and does not target the seat.
    const open = (zone: 'graveyard' | 'exile') => (e: React.MouseEvent) => {
        e.stopPropagation();
        onOpen(zone);
    };
    return (
        <span className="stage-plate-piles">
            <span
                className="stage-plate-pile"
                title={
                    library === 0
                        ? t('Library: empty. Drawing from it loses the game.')
                        : t('Library: {library}', { library })
                }
                data-library-seat={seat}
                data-empty={library === 0 ? '' : undefined}
            >
                <span className="stage-plate-mini">
                    <SleeveBack sleeveId={sleeveId} compact />
                </span>
                {library}
            </span>
            <button
                type="button"
                className="stage-plate-pile"
                title={t('Graveyard: {count}', { count: graveyard.length })}
                onClick={open('graveyard')}
                data-graveyard-seat={seat}
            >
                <span className="stage-plate-mini stage-plate-mini-gy">
                    {top?.scryfall_id && (
                        <img src={catalogImageUrl(top.scryfall_id, 'art_crop')} alt="" draggable={false} />
                    )}
                </span>
                {graveyard.length}
            </button>
            <button
                type="button"
                className="stage-plate-pile"
                title={t('Exile: {exile}', { exile })}
                onClick={open('exile')}
            >
                <span className="stage-plate-mini stage-plate-mini-ex" />
                {exile}
            </button>
            {commander && (
                <span className="stage-plate-cmd" onClick={(e) => e.stopPropagation()}>
                    {commander}
                </span>
            )}
        </span>
    );
}

/**
 * The game log, opened from the table settings menu: a panel under the settings button with every line, newest at the
 * bottom. A line about a card still on the table shows that card on hover and opens it on click.
 */
export function GameLog({
    right,
    y,
    lines,
    cardIndex,
    onShowCard,
    onClose,
}: {
    /** The panel's right edge and top, in stage pixels. */
    right: number;
    y: number;
    lines: LogLine[];
    /** Every card on the table by engine id: a log line about one still there can show it on hover. */
    cardIndex?: Map<number, CardView>;
    /** Opens a card, when a log line's card is clicked. */
    onShowCard?: (card: CardView) => void;
    onClose: () => void;
}) {
    const [hovered, setHovered] = useState<CardView | null>(null);
    const end = useRef<HTMLLIElement | null>(null);
    useEffect(() => {
        end.current?.scrollIntoView({ block: 'end' });
    }, [lines.length]);
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);
    return (
        <div className="stage-hud stage-hud-live stage-logbox" style={{ left: right - LOG_WIDTH, top: y }}>
            <div className="stage-logbox-head">
                <span>{t('Game log')}</span>
                <button
                    type="button"
                    className="stage-logbox-close"
                    onClick={onClose}
                    aria-label={t('Close the game log')}
                >
                    {t('Close')}
                </button>
            </div>
            <ol className="stage-logpanel" aria-label={t('Game log')}>
                {lines.length === 0 && <li className="stage-log">{t('Nothing has happened yet.')}</li>}
                {lines.map((line, i) => {
                    const card = line.card_id != null && cardIndex ? (cardIndex.get(line.card_id) ?? null) : null;
                    const count = line.count ?? 1;
                    // The view keeps only the newest groups, so the list is not append-only: the position counted from
                    // the end and the line itself identify it, and a line keeps its element as older ones fall away.
                    return (
                        <li
                            key={`${lines.length - i}:${line.type}:${line.text}:${count}`}
                            className={`stage-log stage-log-${line.type}`}
                            ref={i === lines.length - 1 ? end : undefined}
                        >
                            {card ? (
                                <button
                                    type="button"
                                    className="stage-log-card"
                                    aria-label={t('Show {name}', { name: cardName(card.name) })}
                                    onMouseEnter={() => setHovered(card)}
                                    onMouseLeave={() => setHovered(null)}
                                    onFocus={() => setHovered(card)}
                                    onBlur={() => setHovered(null)}
                                    onClick={() => onShowCard?.(card)}
                                >
                                    {serverText(line.text)}
                                </button>
                            ) : (
                                serverText(line.text)
                            )}
                            {count > 1 && <span className="stage-log-count"> (×{count})</span>}
                        </li>
                    );
                })}
            </ol>
            {hovered && (
                <div className="stage-log-hover" role="img" aria-label={hovered.name}>
                    <ProxyCard card={cardFromView(hovered)} size="lg" interactive={false} />
                </div>
            )}
        </div>
    );
}

const LOG_WIDTH = 380;
const EFFECTS_WIDTH = 300;

/**
 * What changes the game right now (Master Duel's "!" list): each card whose abilities are in force, by whom, and what
 * they do. Shown only while there is something to list. A card on the table opens in the inspector when clicked.
 */
export function EffectsChip({
    right,
    y,
    up = false,
    effects,
    mySeat,
    seatName,
    onShow,
}: {
    /** The chip's right edge and top, in stage pixels: it stands in the right column, under the settings button. */
    right: number;
    y: number;
    up?: boolean;
    effects: EffectView[];
    mySeat: number;
    seatName: (seat: number) => string;
    /** Opens the card, when it is one the table draws; null otherwise. */
    onShow: ((effect: EffectView) => void) | null;
}) {
    const [open, setOpen] = useState(false);
    if (effects.length === 0) return null;
    const panel = open && (
        <ul className="stage-logpanel stage-effects" aria-label={t('Effects in force')}>
            {effects.map((effect) => (
                <li key={effect.card_id} className="stage-effect">
                    <div className="stage-effect-head">
                        {onShow ? (
                            <button type="button" onClick={() => onShow(effect)}>
                                {cardName(effect.name)}
                            </button>
                        ) : (
                            <b>{cardName(effect.name)}</b>
                        )}
                        <small>
                            {effect.controller_seat === mySeat ? t('You') : seatName(effect.controller_seat)}
                            {effect.zone !== 'battlefield' ? ' · ' + serverText(effect.zone) : ''}
                        </small>
                    </div>
                    {effect.texts.map((text) => (
                        <p key={text}>{serverText(text)}</p>
                    ))}
                </li>
            ))}
        </ul>
    );
    return (
        <div
            className={'stage-hud stage-effectschip' + (open ? ' stage-hud-live' : '')}
            style={{ left: right - EFFECTS_WIDTH, top: y }}
        >
            {up && panel}
            <button
                type="button"
                className="stage-logbtn stage-effectsbtn"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                aria-label={
                    effects.length === 1
                        ? t('{count} effect in force', { count: effects.length })
                        : t('{count} effects in force', { count: effects.length })
                }
                title={t('Cards whose abilities change the game right now')}
            >
                <span className="stage-effects-mark" aria-hidden="true">
                    !
                </span>
                <span aria-hidden="true">{effects.length}</span>
            </button>
            {!up && panel}
        </div>
    );
}
