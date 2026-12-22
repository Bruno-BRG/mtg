/**
 * Lightweight Web Audio API synthesizer for MTG Arena-style tabletop sound cues.
 * Zero external audio assets required; respects user mute preference in localStorage.
 */

const MUTE_KEY = 'manaforge:muted';

let ctx: AudioContext | null = null;

function audioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
        const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
        void ctx.resume();
    }
    return ctx;
}

export function isMuted(): boolean {
    try {
        return localStorage.getItem(MUTE_KEY) === '1';
    } catch {
        return false;
    }
}

export function setMuted(muted: boolean): void {
    try {
        localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
        // Ignore storage errors
    }
}

function playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    endFreq?: number,
    delay = 0,
) {
    if (isMuted()) return;
    const ac = audioContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
}

// Reuse one second of noise. A different slice and filter sweep keep successive blows from sounding identical.
let noise: AudioBuffer | undefined;
function sweep(from: number, to: number, duration: number, peak: number, rise: number, delay = 0) {
    if (isMuted()) return;
    const ac = audioContext();
    if (!ac) return;
    if (!noise) {
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = ac.createBufferSource();
    source.buffer = noise;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.85;
    const gain = ac.createGain();
    const start = ac.currentTime + delay;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + rise);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain).connect(ac.destination);
    // The buffer holds one second, so a longer sweep loops it.
    source.loop = duration > 1;
    source.start(start, Math.random() * Math.max(0, 1 - duration), duration);
}

export const tableSounds = {
    /** Soft paper whoosh when drawing or playing a card. */
    cardPlay() {
        sweep(900, 4700, 0.21, 0.095, 0.042);
        sweep(3200, 640, 0.24, 0.08, 0.01, 0.09);
    },
    discard() {
        sweep(3700, 340, 0.36, 0.14, 0.06);
        playTone(175, 0.22, 'sine', 0.085, 62, 0.34);
    },
    /** Subtle low thud when a land hits the table. */
    landDrop() {
        playTone(130, 0.14, 'sine', 0.11, 65);
    },
    /** Shimmering two-note chime when a spell goes on the stack. */
    spellCast() {
        playTone(523.25, 0.14, 'sine', 0.06, 659.25, 0);
        playTone(783.99, 0.18, 'triangle', 0.05, 1046.5, 0.06);
    },
    /** A rush of air, a low draw and two short, inharmonic overtones. */
    attack() {
        sweep(280, 4400, 0.38, 0.22, 0.15);
        sweep(3200, 210, 0.48, 0.16, 0.018, 0.14);
        playTone(72, 0.36, 'sine', 0.11, 165);
        playTone(1020, 0.48, 'sine', 0.024, 940, 0.15);
        playTone(1480, 0.32, 'sine', 0.013, 1390, 0.16);
    },
    /** A short crack over a pitch-dropping body, with a longer tail for a clash. */
    damage(blocked = false) {
        sweep(5200, 680, 0.14, 0.24, 0.003);
        sweep(700, 85, 0.58, 0.26, 0.012);
        playTone(172, 0.21, 'sine', 0.16, 42);
        playTone(80, 0.58, 'sine', 0.14, 36, 0.025);
        playTone(290, 0.17, 'triangle', 0.065, 92);
        if (blocked) {
            playTone(1130, 0.55, 'sine', 0.04, 1070);
            playTone(1710, 0.39, 'sine', 0.022, 1670, 0.012);
        }
    },
    /** Gentle warm chime on life gain. */
    lifeGain() {
        playTone(587.33, 0.12, 'sine', 0.05, 880);
    },
    /** Distinct chord when your turn begins. */
    yourTurn() {
        playTone(440, 0.18, 'triangle', 0.06, undefined, 0);
        playTone(554.37, 0.18, 'triangle', 0.06, undefined, 0.07);
        playTone(659.25, 0.28, 'sine', 0.07, undefined, 0.14);
    },
    /** Soft low tone when an opponent's turn begins. */
    opponentTurn() {
        playTone(293.66, 0.18, 'sine', 0.045, 246.94);
    },
    /** Triumphant arpeggio on victory. */
    victory() {
        playTone(523.25, 0.2, 'triangle', 0.07, undefined, 0);
        playTone(659.25, 0.2, 'triangle', 0.07, undefined, 0.1);
        playTone(783.99, 0.2, 'triangle', 0.07, undefined, 0.2);
        playTone(1046.5, 0.4, 'sine', 0.08, undefined, 0.3);
    },
    /** A small bell for mana leaving a land, pitched by its colour. */
    mana(color: string, delay = 0) {
        const pitch = { W: 1046.5, U: 880, B: 466.2, R: 698.5, G: 784, C: 1174.7 }[color] ?? 988;
        playTone(pitch, 0.32, 'sine', 0.028, pitch * 1.01, delay);
        playTone(pitch * 2.01, 0.18, 'sine', 0.01, undefined, delay + 0.01);
    },
    /** A cast in the voice of its colour. */
    cast(color: string, delay = 0) {
        switch (color) {
            case 'W':
                [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
                    playTone(f, 0.5, 'sine', 0.04, undefined, delay + i * 0.05),
                );
                break;
            case 'U':
                sweep(1800, 6200, 0.5, 0.05, 0.2, delay);
                playTone(1318.5, 0.6, 'sine', 0.03, 1396.9, delay);
                playTone(987.8, 0.5, 'triangle', 0.025, undefined, delay + 0.08);
                break;
            case 'B':
                playTone(98, 0.8, 'sawtooth', 0.03, 73.4, delay);
                sweep(500, 140, 0.7, 0.09, 0.2, delay);
                playTone(233, 0.6, 'sine', 0.03, 220, delay + 0.1);
                break;
            case 'R':
                sweep(300, 3200, 0.35, 0.16, 0.03, delay);
                sweep(2400, 400, 0.5, 0.1, 0.02, delay + 0.12);
                playTone(110, 0.4, 'sine', 0.09, 55, delay);
                break;
            case 'G':
                playTone(196, 0.5, 'triangle', 0.06, 246.9, delay);
                playTone(392, 0.45, 'sine', 0.03, 440, delay + 0.08);
                sweep(700, 1800, 0.45, 0.05, 0.18, delay);
                break;
            default:
                playTone(1270, 0.5, 'sine', 0.025, 1240, delay);
                playTone(1810, 0.4, 'sine', 0.018, 1790, delay + 0.02);
                playTone(330, 0.3, 'triangle', 0.04, 300, delay);
        }
    },
    /** A short, lighter chime for an ability or a trigger. */
    ability() {
        playTone(1046.5, 0.16, 'sine', 0.03, 1318.5);
        playTone(1568, 0.12, 'sine', 0.015, undefined, 0.05);
    },
    /** A creature landing: heavier for a bigger one. */
    summon(power: number) {
        const weight = Math.min(1, Math.max(0, power) / 7);
        sweep(3000, 500, 0.3, 0.07, 0.15);
        playTone(140 - weight * 70, 0.35 + weight * 0.4, 'sine', 0.1 + weight * 0.08, 40, 0.28);
        sweep(900, 120, 0.4 + weight * 0.3, 0.08 + weight * 0.1, 0.01, 0.28);
    },
    /** A commander taking the table: a low drum and rush under a chord in the voice of its colour. */
    commander(color: string) {
        playTone(65, 0.9, 'sine', 0.16, 38);
        sweep(200, 3400, 0.5, 0.14, 0.3);
        sweep(1400, 160, 0.8, 0.12, 0.01, 0.3);
        this.cast(color, 0.22);
        [196, 293.66, 392].forEach((f) => playTone(f, 1.1, 'triangle', 0.035, undefined, 0.26));
    },
    /** A permanent cracking apart. */
    destroy() {
        sweep(6000, 1500, 0.12, 0.18, 0.002);
        sweep(1800, 200, 0.6, 0.12, 0.02, 0.08);
        playTone(90, 0.4, 'sine', 0.08, 45, 0.05);
    },
    /** A rising rush into a closing portal. */
    exile() {
        sweep(400, 5200, 0.7, 0.09, 0.5);
        playTone(523.25, 0.8, 'sine', 0.03, 1046.5);
        playTone(784, 0.3, 'sine', 0.02, undefined, 0.65);
    },
    /** A spell shattering like glass. */
    shatter() {
        sweep(7000, 2500, 0.25, 0.16, 0.003);
        [2637, 3136, 3951, 2349].forEach((f, i) => playTone(f, 0.3, 'sine', 0.015, f * 0.98, 0.02 + i * 0.04));
    },
    /** A long, low sweep for a board wipe. */
    wipe() {
        sweep(200, 3000, 1.1, 0.12, 0.5);
        playTone(65, 1.2, 'sine', 0.1, 40);
    },
    /** Descending tone on defeat. */
    defeat() {
        playTone(392, 0.22, 'sine', 0.06, undefined, 0);
        playTone(349.23, 0.22, 'sine', 0.06, undefined, 0.14);
        playTone(293.66, 0.38, 'sine', 0.06, 220, 0.28);
    },
};
