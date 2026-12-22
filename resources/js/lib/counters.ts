import { t } from './i18n';

/** One kind of counter on a permanent, with how many of it there are. */
export interface CounterTally {
    name: string;
    count: number;
}

const PLUS = /^(\+1\/\+1|p1p1)$/i;
const MINUS = /^(-1\/-1|m1m1)$/i;
const LOYALTY = /^loyal(ty)?$/i;

/** The engine sends each kind of counter as "<name> x<count>", for example "+1/+1 x2" or "LOYAL x3". */
export function parseCounters(labels: string[]): CounterTally[] {
    const tallies: CounterTally[] = [];
    for (const label of labels) {
        const match = /^(.*?)\s*x(\d+)$/i.exec(label.trim());
        const count = match ? Number(match[2]) : 1;
        const name = (match ? match[1] : label).trim();
        if (name !== '' && count > 0) tallies.push({ name, count });
    }
    return tallies;
}

/** What +1/+1 counters add to power and toughness, less what -1/-1 counters take: +2 means +2/+2, -1 means -1/-1. */
export function plusCounters(labels: string[]): number {
    let net = 0;
    for (const { name, count } of parseCounters(labels)) {
        if (PLUS.test(name)) net += count;
        else if (MINUS.test(name)) net -= count;
    }
    return net;
}

/** The loyalty of a planeswalker, as its loyalty counters say, or null when it has none. */
export function loyaltyCounters(labels: string[]): number | null {
    const tally = parseCounters(labels).find(({ name }) => LOYALTY.test(name));
    return tally ? tally.count : null;
}

/** Every counter that is neither a power/toughness counter nor loyalty, for example charge or time counters. */
export function otherCounters(labels: string[]): CounterTally[] {
    return parseCounters(labels).filter(({ name }) => !PLUS.test(name) && !MINUS.test(name) && !LOYALTY.test(name));
}

/** "+2/+2", or "-1/-1" for a net of minus one. Empty when the counters cancel out. */
export function plusLabel(net: number): string {
    if (net === 0) return '';
    return net > 0 ? `+${net}/+${net}` : `${net}/${net}`;
}

/** Counter names come from the engine in capitals; show them as words. */
export function counterName(name: string): string {
    if (LOYALTY.test(name)) return t('Loyalty');
    return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}
