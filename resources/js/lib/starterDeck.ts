import type { Card } from '../types/mtg';

function makeCard(
    id: number,
    scryfall_id: string,
    name: string,
    mana_cost: string,
    cmc: number,
    type_line: string,
    oracle_text: string,
    colors: string,
    rarity: string,
    power: string | null = null,
    toughness: string | null = null,
    flavor_text: string | null = null,
): Card {
    return {
        id,
        scryfall_id,
        name,
        mana_cost,
        cmc,
        type_line,
        oracle_text,
        flavor_text,
        colors,
        color_identity: colors,
        power,
        toughness,
        loyalty: null,
        rarity,
        set_code: 'MNF',
        set_name: 'ManaForge Starter Proxy',
        collector_number: String(id),
        artist: 'ManaForge Arcane Studio',
        keywords: '',
    };
}

/** The single card the settings tab shows in its live preview; the starter deck's commander. */
export const STARTER_PREVIEW_CARD: Card = makeCard(
    1001,
    'd0d33d52-3d28-4635-b985-51e126289259',
    "Atraxa, Praetors' Voice",
    '{G}{W}{U}{B}',
    4,
    'Legendary Creature — Phyrexian Angel Horror',
    'Flying, vigilance, deathtouch, lifelink\nAt the beginning of your end step, proliferate.',
    'W,U,B,G',
    'mythic',
    '4',
    '4',
    'Assembled from the might of four praetors.',
);

