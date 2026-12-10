import type { MatchHistoryEntry } from '../../types/match';
import type { DeckSummary } from '../../types/mtg';

export interface ColorStat {
    code: 'W' | 'U' | 'B' | 'R' | 'G';
    name: string;
    color: string;
    count: number;
    pct: number;
}

export interface BracketStat {
    bracket: number;
    label: string;
    count: number;
    pct: number;
}

export interface PlayerStats {
    gamesPlayed: number;
    wins: number;
    losses: number;
    draws: number;
    inProgress: number;
    winRate: number;
    streakLabel: string;
    streakTone: 'win' | 'loss' | 'neutral';
    decksCount: number;
    formatsCount: number;
    level: number;
    xp: number;
    xpInLevel: number;
    xpForNext: number;
    xpPct: number;
    colors: ColorStat[];
    brackets: BracketStat[];
}

const COLOR_META: { code: 'W' | 'U' | 'B' | 'R' | 'G'; name: string; color: string }[] = [
    { code: 'W', name: 'White', color: '#f5e6c8' },
    { code: 'U', name: 'Blue', color: '#4fa3d1' },
    { code: 'B', name: 'Black', color: '#9c8db8' },
    { code: 'R', name: 'Red', color: '#e06348' },
    { code: 'G', name: 'Green', color: '#52b788' },
];

const BRACKET_LABELS: Record<number, string> = {
    1: 'Bracket 1 · Exhibition',
    2: 'Bracket 2 · Core',
    3: 'Bracket 3 · Upgraded',
    4: 'Bracket 4 · Optimized',
    5: 'Bracket 5 · cEDH',
};

export function computePlayerStats(matches: MatchHistoryEntry[], decks: DeckSummary[]): PlayerStats {
    const finished = matches.filter((m) => m.result === 'won' || m.result === 'lost' || m.result === 'draw');
    const wins = finished.filter((m) => m.result === 'won').length;
    const losses = finished.filter((m) => m.result === 'lost').length;
    const draws = finished.filter((m) => m.result === 'draw').length;
    const inProgress = matches.filter((m) => m.result === 'in_progress').length;
    const gamesPlayed = finished.length;
    const winRate = gamesPlayed > 0 ? Math.round((wins / gamesPlayed) * 100) : 0;

    // Streak from newest finished match
    let streakLabel = '—';
    let streakTone: 'win' | 'loss' | 'neutral' = 'neutral';
    if (finished.length > 0) {
        const first = finished[0].result;
        let count = 0;
        for (const m of finished) {
            if (m.result === first) count++;
            else break;
        }
        if (first === 'won') {
            streakLabel = `W${count}`;
            streakTone = 'win';
        } else if (first === 'lost') {
            streakLabel = `L${count}`;
            streakTone = 'loss';
        } else {
            streakLabel = `D${count}`;
        }
    }

    const formats = new Set(decks.map((d) => d.deck.format.toLowerCase()));

    // Deterministic XP from real activity
    const xp = wins * 120 + losses * 50 + draws * 70 + decks.length * 25;
    const xpPerLevel = 500;
    const level = Math.floor(xp / xpPerLevel) + 1;
    const xpInLevel = xp % xpPerLevel;
    const xpPct = Math.round((xpInLevel / xpPerLevel) * 100);

    // Color identity breakdown across user's decks
    const colorCounts: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0 };
    let totalColorPips = 0;
    for (const d of decks) {
        const id = (d.deck.color_identity || '').toUpperCase();
        for (const c of COLOR_META) {
            if (id.includes(c.code)) {
                colorCounts[c.code]++;
                totalColorPips++;
            }
        }
    }
    const colors: ColorStat[] = COLOR_META.map((c) => ({
        ...c,
        count: colorCounts[c.code],
        pct: totalColorPips > 0 ? Math.round((colorCounts[c.code] / totalColorPips) * 100) : 0,
    })).sort((a, b) => b.count - a.count);

    // Bracket breakdown across user's decks
    const bracketCounts = new Map<number, number>();
    for (const d of decks) {
        const b = d.power?.bracket;
        if (b >= 1 && b <= 5) {
            bracketCounts.set(b, (bracketCounts.get(b) ?? 0) + 1);
        }
    }
    const brackets: BracketStat[] = [1, 2, 3, 4, 5]
        .filter((b) => (bracketCounts.get(b) ?? 0) > 0)
        .map((b) => {
            const count = bracketCounts.get(b) ?? 0;
            return {
                bracket: b,
                label: BRACKET_LABELS[b] ?? `Bracket ${b}`,
                count,
                pct: decks.length > 0 ? Math.round((count / decks.length) * 100) : 0,
            };
        })
        .sort((a, b) => b.count - a.count);

    return {
        gamesPlayed,
        wins,
        losses,
        draws,
        inProgress,
        winRate,
        streakLabel,
        streakTone,
        decksCount: decks.length,
        formatsCount: formats.size,
        level,
        xp,
        xpInLevel,
        xpForNext: xpPerLevel,
        xpPct,
        colors,
        brackets,
    };
}
