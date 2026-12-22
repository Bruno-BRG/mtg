import React from 'react';
import { Check } from 'lucide-react';
import { ProxyCard } from '../../components/ProxyCard';
import type { BoardView } from '../../components/tabletop/stage/geometry';
import { CARD_ART_MODES } from '../../lib/cardArt';
import {
    readAnimationSpeed,
    readBigAnimationsOnce,
    readCardMotion,
    readCommanderEntrance,
    setAnimationSpeed,
    setBigAnimationsOnce,
    setCardMotion,
    setCommanderEntrance,
    type AnimationSpeed,
    type CardMotion,
} from '../../lib/cardMotion';
import { readTableCardStyle, setTableCardStyle, type TableCardStyle } from '../../lib/cardStyle';
import { DEVICE_OPTIONS, setDeviceSetting, useDevice } from '../../lib/device';
import {
    levelOf,
    PERFORMANCE_MODES,
    setPerformanceMode,
    setShowFps,
    usePerformanceMode,
    useShowFps,
    type PerformanceMode,
} from '../../lib/performance';
import { STARTER_PREVIEW_CARD } from '../../lib/starterDeck';
import {
    HAND_SIZES,
    HOVER_CARD_MAX,
    HOVER_CARD_MIN,
    HOVER_CARD_PRESETS,
    readBoardView,
    readHandSize,
    setBoardView,
    setHandSize,
    setHoverCardWidth,
    useHoverCardWidth,
    type HandSize,
} from '../../lib/tablePrefs';
import { applyTheme, COMMANDER_THEMES, getSavedThemeId } from '../../lib/themes';
import type { CardArtMode } from '../../types/mtg';
import { currentLanguage, LANGUAGES, setLanguage, t } from '../../lib/i18n';
import { codeName } from '../../lib/labels';

const MOTION_OPTIONS: { id: CardMotion; name: string; description: string }[] = [
    { id: 'full', name: t('Full'), description: t('Cards tilt and respond the moment you point at them.') },
    { id: 'subtle', name: t('Subtle'), description: t('Gentle motion that stays calm while you browse.') },
    { id: 'off', name: t('Still'), description: t('No tilt, keeps drag and tap controls crisp and steady.') },
];

const CARD_LOOKS: { id: TableCardStyle; name: string; description: string }[] = [
    { id: 'full', name: t('Whole cards'), description: t('The full card, with its frame and rules text.') },
    { id: 'art', name: t('Art only'), description: t('The picture alone: smaller, and lighter on a slow device.') },
];

const BOARD_VIEWS: { id: BoardView; name: string; description: string }[] = [
    { id: 'tilted', name: t('Tilted'), description: t('The battlefield leans back, like a real table.') },
    {
        id: 'flat',
        name: t('Top-down'),
        description: t('Seen straight from above, so the whole table fits the screen.'),
    },
];

const PERF_PIPS: Record<PerformanceMode, number> = {
    auto: 4,
    high: 4,
    balanced: 3,
    light: 1,
};

interface DisplaySettingsTabProps {
    cardArtMode: CardArtMode;
    savingArtMode: boolean;
    onChangeCardArtMode: (mode: CardArtMode) => void;
}

export const DisplaySettingsTab: React.FC<DisplaySettingsTabProps> = ({
    cardArtMode,
    savingArtMode,
    onChangeCardArtMode,
}) => {
    const [motion, setMotion] = React.useState<CardMotion>(() => readCardMotion());
    const [speed, setSpeed] = React.useState<AnimationSpeed>(() => readAnimationSpeed());
    const [bigOnce, setBigOnce] = React.useState<boolean>(() => readBigAnimationsOnce());
    const [entrance, setEntrance] = React.useState<boolean>(() => readCommanderEntrance());
    const [themeId, setThemeId] = React.useState<string>(() => getSavedThemeId());
    const performanceMode = usePerformanceMode();
    const showFps = useShowFps();
    const device = useDevice();
    const [cardStyle, setCardStyleState] = React.useState<TableCardStyle>(() => readTableCardStyle());
    const [boardView, setBoardViewState] = React.useState<BoardView>(() => readBoardView());
    const [handSize, setHandSizeState] = React.useState<HandSize>(() => readHandSize());
    const hoverCardWidth = useHoverCardWidth();

    const chooseMotion = (value: CardMotion) => {
        setMotion(value);
        setCardMotion(value);
    };

    const chooseTheme = (id: string) => {
        setThemeId(id);
        applyTheme(id);
        window.dispatchEvent(new CustomEvent('manaforge:theme-change', { detail: id }));
    };

    const chooseCardStyle = (value: TableCardStyle) => {
        setTableCardStyle(value);
        setCardStyleState(value);
    };

    const chooseBoardView = (value: BoardView) => {
        setBoardView(value);
        setBoardViewState(value);
    };

    const chooseHandSize = (value: HandSize) => {
        setHandSize(value);
        setHandSizeState(value);
    };

    return (
        <div className="flex flex-col gap-5">
            {/* LANGUAGE */}
            <section className="sx-panel flex flex-col gap-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                    {t('Language')}
                </span>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {LANGUAGES.map((entry) => (
                        <button
                            key={entry.id}
                            type="button"
                            lang={entry.id}
                            onClick={() => setLanguage(entry.id)}
                            className={`rounded-xl border p-3.5 text-left transition ${
                                currentLanguage() === entry.id
                                    ? 'border-gold/70 bg-gold-dim/60 text-white'
                                    : 'border-line bg-surface-2/50 text-ink hover:border-line-strong hover:bg-surface-2'
                            }`}
                        >
                            <b className="text-sm font-semibold">{entry.label}</b>
                        </button>
                    ))}
                </div>
                <small className="text-xs text-ink-faint">
                    {t(
                        'Pages, questions and the game log. Cards keep English words where they were never printed in the language.',
                    )}
                </small>
            </section>

            {/* MOTION */}
            <section className="sx-panel flex flex-col gap-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">{t('Motion')}</span>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {MOTION_OPTIONS.map((opt) => {
                        const active = motion === opt.id;
                        return (
                            <button
                                key={opt.id}
                                type="button"
                                onClick={() => chooseMotion(opt.id)}
                                className={`flex flex-col gap-1 rounded-xl border p-3.5 text-left transition ${
                                    active
                                        ? 'border-gold/70 bg-gold-dim/60 text-white'
                                        : 'border-line bg-surface-2/50 text-ink hover:border-line-strong hover:bg-surface-2'
                                }`}
                            >
                                <b className="text-sm font-semibold">{opt.name}</b>
                                <small className="text-xs text-ink-faint">{opt.description}</small>
                            </button>
                        );
                    })}
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-line pt-3.5">
                    <div>
                        <b className="block text-xs font-semibold text-ink">{t('Fast table animations')}</b>
                        <span className="text-[11px] text-ink-faint">
                            {t('Draws, plays, combat and spells move in half the time.')}
                        </span>
                    </div>
                    <button
                        type="button"
                        role="switch"
                        aria-checked={speed === 'fast'}
                        aria-label={t('Fast table animations')}
                        onClick={() => {
                            const next = speed === 'fast' ? 'normal' : 'fast';
                            setAnimationSpeed(next);
                            setSpeed(next);
                        }}
                        className={'sx-switch shrink-0' + (speed === 'fast' ? ' on' : '')}
                    >
                        <i />
                    </button>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-line pt-3.5">
                    <div>
                        <b className="block text-xs font-semibold text-ink">{t('Commander entrance')}</b>
                        <span className="text-[11px] text-ink-faint">
                            {t(
                                "A commander's art crosses the table as it enters the battlefield. A tap or a key skips it.",
                            )}
                        </span>
                    </div>
                    <button
                        type="button"
                        role="switch"
                        aria-checked={entrance}
                        aria-label={t('Commander entrance')}
                        onClick={() => {
                            setCommanderEntrance(!entrance);
                            setEntrance(!entrance);
                        }}
                        className={'sx-switch shrink-0' + (entrance ? ' on' : '')}
                    >
                        <i />
                    </button>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-line pt-3.5">
                    <div>
                        <b className="block text-xs font-semibold text-ink">
                            {t('Big animations only the first time')}
                        </b>
                        <span className="text-[11px] text-ink-faint">
                            {t(
                                "A drawn card held up, a played card's arc and an opponent's spell shown large and a commander's entrance play once per card name in a match; after that the card just moves.",
                            )}
                        </span>
                    </div>
                    <button
                        type="button"
                        role="switch"
                        aria-checked={bigOnce}
                        aria-label={t('Big animations only the first time')}
                        onClick={() => {
                            setBigAnimationsOnce(!bigOnce);
                            setBigOnce(!bigOnce);
                        }}
                        className={'sx-switch shrink-0' + (bigOnce ? ' on' : '')}
                    >
                        <i />
                    </button>
                </div>
            </section>

            {/* GRAPHICS & PERFORMANCE */}
            <section className="sx-panel flex flex-col gap-4" id="performance" style={{ scrollMarginTop: 72 }}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                        {t('Graphics & Performance')}
                    </span>
                    <span className="text-xs text-ink-faint">
                        {`${t('This device draws at')} `}
                        <b className="capitalize text-gold-soft">{codeName(levelOf(performanceMode))}</b>
                    </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {PERFORMANCE_MODES.map((entry) => {
                        const active = performanceMode === entry.id;
                        const pips = PERF_PIPS[entry.id];
                        return (
                            <button
                                key={entry.id}
                                type="button"
                                onClick={() => setPerformanceMode(entry.id)}
                                className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                                    active
                                        ? 'border-gold/70 bg-gold-dim/60 text-white'
                                        : 'border-line bg-surface-2/50 text-ink hover:border-line-strong hover:bg-surface-2'
                                }`}
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <b className="text-sm font-semibold">{entry.name}</b>
                                        {entry.id === 'auto' && (
                                            <span className="rounded bg-surface-3 px-1.5 py-0.5 text-[10px] capitalize text-ink-faint">
                                                {codeName(levelOf('auto'))}
                                            </span>
                                        )}
                                    </div>
                                    <small className="mt-1 block text-[11px] leading-relaxed text-ink-faint">
                                        {entry.description}
                                    </small>
                                </div>
                                <div className="flex items-center gap-1" aria-hidden="true">
                                    {[1, 2, 3, 4].map((n) => (
                                        <span
                                            key={n}
                                            className={`h-1 flex-1 rounded-full ${
                                                n <= pips ? (active ? 'bg-gold' : 'bg-ink/50') : 'bg-surface-3'
                                            }`}
                                        />
                                    ))}
                                </div>
                            </button>
                        );
                    })}
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-line pt-3.5">
                    <div>
                        <b className="block text-xs font-semibold text-ink">{t('Show frame rate on the table')}</b>
                        <span className="text-[11px] text-ink-faint">
                            {t('A small counter in the corner of the table to compare performance modes.')}
                        </span>
                    </div>
                    <button
                        type="button"
                        role="switch"
                        aria-checked={showFps}
                        aria-label={t('Show frame rate on the table')}
                        onClick={() => setShowFps(!showFps)}
                        className={`sx-switch shrink-0${showFps ? ' on' : ''}`}
                    >
                        <i />
                    </button>
                </div>
            </section>

            {/* LOOK / THEME */}
            <section className="sx-panel flex flex-col gap-3.5">
                <div>
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                        {t('Look')}
                    </span>
                    <p className="mt-0.5 text-xs text-ink-faint">
                        {t('Accent palette across the lobby, your decks, your profile, and the table.')}
                    </p>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {COMMANDER_THEMES.map((t) => {
                        const active = themeId === t.id;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => chooseTheme(t.id)}
                                className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                                    active
                                        ? 'border-gold/70 bg-gold-dim/60 text-white'
                                        : 'border-line bg-surface-2/50 text-ink hover:border-line-strong hover:bg-surface-2'
                                }`}
                            >
                                <span
                                    className="h-7 w-7 shrink-0 rounded-full border border-white/20 shadow-inner"
                                    style={{
                                        background: `linear-gradient(135deg, ${t.swatch[0]}, ${t.swatch[1]})`,
                                    }}
                                />
                                <span className="min-w-0 flex-1">
                                    <b className="block truncate text-xs font-semibold">{t.name}</b>
                                    <small className="block truncate text-[11px] text-ink-faint">{t.subtitle}</small>
                                </span>
                                {active && (
                                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold text-gold-ink">
                                        <Check className="h-3 w-3" />
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </section>

            {/* CARDS (2-column with live preview) */}
            <section className="sx-panel flex flex-col gap-4">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">{t('Cards')}</span>
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(240px,auto)_minmax(0,1fr)] lg:items-start">
                    {/* Live Card Preview */}
                    <div className="flex flex-col items-center gap-2.5 rounded-xl border border-line bg-surface-2/40 p-5">
                        <div
                            style={{ width: Math.min(hoverCardWidth, 340) }}
                            className="transition-[width] duration-150"
                        >
                            <ProxyCard
                                card={STARTER_PREVIEW_CARD}
                                artMode={cardArtMode}
                                size="xl"
                                interactive={motion !== 'off'}
                                className="!w-full"
                            />
                        </div>
                        <span className="text-center text-[11px] text-ink-faint">
                            {savingArtMode
                                ? t('Live preview · {hoverCardWidth}px · Saving…', { hoverCardWidth })
                                : t('Live preview · {hoverCardWidth}px · Hover to test motion', { hoverCardWidth })}
                        </span>
                    </div>

                    {/* Card Controls */}
                    <div className="flex flex-col gap-5">
                        <div className="flex flex-col gap-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-medium text-ink-faint">
                                    {t('Hover zoom & Stack card size')}
                                </span>
                                <span className="rounded-md border border-line-strong bg-surface-2 px-2 py-0.5 font-mono text-xs font-semibold text-gold-soft">
                                    {t('{hoverCardWidth}px', { hoverCardWidth })}
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                {HOVER_CARD_PRESETS.map((preset) => {
                                    const active = Math.abs(hoverCardWidth - preset.width) <= 6;
                                    return (
                                        <button
                                            key={preset.id}
                                            type="button"
                                            onClick={() => setHoverCardWidth(preset.width)}
                                            className={`flex flex-col gap-0.5 rounded-xl border p-2.5 text-left transition ${
                                                active
                                                    ? 'border-gold/70 bg-gold-dim/60 text-white'
                                                    : 'border-line bg-surface-2/50 text-ink hover:border-line-strong hover:bg-surface-2'
                                            }`}
                                        >
                                            <b className="text-xs font-semibold">{preset.name}</b>
                                            <small className="text-[10px] text-ink-faint">{preset.description}</small>
                                        </button>
                                    );
                                })}
                            </div>
                            <div className="flex items-center gap-3 pt-1">
                                <span className="text-[11px] text-ink-faint">
                                    {t('{hOVER_CARD_MIN}px', { hOVER_CARD_MIN: HOVER_CARD_MIN })}
                                </span>
                                <input
                                    type="range"
                                    min={HOVER_CARD_MIN}
                                    max={HOVER_CARD_MAX}
                                    step={4}
                                    value={hoverCardWidth}
                                    aria-label={t('Hover zoom card size in pixels')}
                                    onChange={(e) => setHoverCardWidth(Number(e.target.value))}
                                    className="h-1.5 flex-1 cursor-pointer accent-gold"
                                />
                                <span className="text-[11px] text-ink-faint">
                                    {t('{hOVER_CARD_MAX}px', { hOVER_CARD_MAX: HOVER_CARD_MAX })}
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <span className="text-xs font-medium text-ink-faint">{t('Card art frame')}</span>
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                {CARD_ART_MODES.map((mode) => {
                                    const active = cardArtMode === mode.id;
                                    return (
                                        <button
                                            key={mode.id}
                                            type="button"
                                            disabled={savingArtMode}
                                            onClick={() => onChangeCardArtMode(mode.id)}
                                            className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition ${
                                                active
                                                    ? 'border-gold/70 bg-gold-dim/60 text-white'
                                                    : 'border-line bg-surface-2/50 text-ink hover:border-line-strong hover:bg-surface-2'
                                            }`}
                                        >
                                            <b className="text-xs font-semibold">{mode.name}</b>
                                            <small className="text-[11px] text-ink-faint">{mode.description}</small>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <span className="text-xs font-medium text-ink-faint">{t('Hand size')}</span>
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                                {HAND_SIZES.map((entry) => {
                                    const active = handSize === entry.id;
                                    return (
                                        <button
                                            key={entry.id}
                                            type="button"
                                            onClick={() => chooseHandSize(entry.id)}
                                            className={`flex flex-col gap-0.5 rounded-xl border p-3 text-left transition ${
                                                active
                                                    ? 'border-gold/70 bg-gold-dim/60 text-white'
                                                    : 'border-line bg-surface-2/50 text-ink hover:border-line-strong hover:bg-surface-2'
                                            }`}
                                        >
                                            <b className="text-xs font-semibold">{entry.name}</b>
                                            <small className="text-[11px] text-ink-faint">
                                                {Math.round(entry.scale * 100)}% · {entry.description}
                                            </small>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <span className="text-xs font-medium text-ink-faint">{t('Cards on the battlefield')}</span>
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                {CARD_LOOKS.map((entry) => {
                                    const active = cardStyle === entry.id;
                                    return (
                                        <button
                                            key={entry.id}
                                            type="button"
                                            onClick={() => chooseCardStyle(entry.id)}
                                            className={`flex flex-col gap-0.5 rounded-xl border p-3 text-left transition ${
                                                active
                                                    ? 'border-gold/70 bg-gold-dim/60 text-white'
                                                    : 'border-line bg-surface-2/50 text-ink hover:border-line-strong hover:bg-surface-2'
                                            }`}
                                        >
                                            <b className="text-xs font-semibold">{entry.name}</b>
                                            <small className="text-[11px] text-ink-faint">{entry.description}</small>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* TABLE & INTERFACE */}
            <section className="sx-panel flex flex-col gap-5" id="table" style={{ scrollMarginTop: 72 }}>
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                    {t('Table & Interface')}
                </span>

                <div className="flex flex-col gap-2">
                    <span className="text-xs font-medium text-ink-faint">{t('Camera')}</span>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {BOARD_VIEWS.map((view) => {
                            const active = boardView === view.id;
                            return (
                                <button
                                    key={view.id}
                                    type="button"
                                    onClick={() => chooseBoardView(view.id)}
                                    className={`flex flex-col justify-between gap-4 rounded-xl border p-4 text-left transition ${
                                        active
                                            ? 'border-gold/70 bg-gold-dim/50 text-white'
                                            : 'border-line bg-surface-2/50 text-ink hover:border-line-strong hover:bg-surface-2'
                                    }`}
                                >
                                    <div
                                        className="flex h-20 items-center justify-center rounded-lg border border-line/70 bg-void/70"
                                        aria-hidden="true"
                                    >
                                        <div
                                            className="h-10 w-24 rounded border border-gold/40 bg-gold-dim/40"
                                            style={
                                                view.id === 'tilted'
                                                    ? { transform: 'perspective(120px) rotateX(34deg)' }
                                                    : undefined
                                            }
                                        />
                                    </div>
                                    <div>
                                        <b className="block text-sm font-semibold">{view.name}</b>
                                        <small className="text-xs text-ink-faint">{view.description}</small>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <span className="text-xs font-medium text-ink-faint">
                        {t('Interface layout · Auto picks from screen size and touch input')}
                    </span>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {DEVICE_OPTIONS.map((entry) => {
                            const active = device.setting === entry.id;
                            return (
                                <button
                                    key={entry.id}
                                    type="button"
                                    onClick={() => setDeviceSetting(entry.id)}
                                    className={`flex flex-col gap-0.5 rounded-xl border p-3 text-left transition ${
                                        active
                                            ? 'border-gold/70 bg-gold-dim/60 text-white'
                                            : 'border-line bg-surface-2/50 text-ink hover:border-line-strong hover:bg-surface-2'
                                    }`}
                                >
                                    <b className="text-xs font-semibold">{entry.name}</b>
                                    <small className="text-[11px] text-ink-faint">{entry.description}</small>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </section>
        </div>
    );
};
