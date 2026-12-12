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

export const tableSounds = {
    /** Soft paper whoosh when drawing or playing a card. */
    cardPlay() {
        playTone(320, 0.09, 'triangle', 0.07, 520);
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
    /** Sharp metallic clang when attackers are declared. */
    attack() {
        playTone(220, 0.16, 'sawtooth', 0.06, 110, 0);
        playTone(440, 0.12, 'triangle', 0.05, 293.66, 0.03);
    },
    /** Impact thump when a player loses life. */
    damage() {
        playTone(110, 0.18, 'sawtooth', 0.09, 48);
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
    /** Descending tone on defeat. */
    defeat() {
        playTone(392, 0.22, 'sine', 0.06, undefined, 0);
        playTone(349.23, 0.22, 'sine', 0.06, undefined, 0.14);
        playTone(293.66, 0.38, 'sine', 0.06, 220, 0.28);
    },
};
