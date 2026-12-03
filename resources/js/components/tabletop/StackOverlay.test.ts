import { describe, expect, it } from 'vitest';

import { resolveGreatHengeEntryTrigger } from '../../lib/cardRules/battlefield-entries';
import type { Card } from '../../types/mtg';
import { collectGreatHengeTriggerStackItems, isGreatHengeTriggerStackItem, normalizeStackItems } from './StackOverlay';
import type { TabletopCardItem } from './ScryModal';

const CURRENT_ORACLE = 'Whenever a nontoken creature you control enters, put a +1/+1 counter on it and draw a card.';
const YOU = 'you';

function card(overrides: Partial<Card> = {}): Card {
    return {
        id: 1,
        scryfall_id: '00000000-0000-0000-0000-000000000000',
        name: 'Test Card',
        mana_cost: '',
        cmc: 0,
        type_line: 'Creature — Elf',
        oracle_text: '',
        flavor_text: null,
        colors: 'G',
        color_identity: 'G',
        power: '1',
        toughness: '1',
        loyalty: null,
        rarity: 'common',
        set_code: 'TST',
        set_name: 'Test Set',
        collector_number: '1',
        artist: 'Test',
        keywords: '',
        ...overrides,
    };
}

function permanent(uid: string, overrides: Partial<Card> = {}): TabletopCardItem {
    return { uid, card: card(overrides), finish: 'standard', tapped: false, counters: 0 };
}

function henge(uid: string): TabletopCardItem {
    return permanent(uid, {
        name: 'The Great Henge',
        type_line: 'Legendary Artifact',
        oracle_text: CURRENT_ORACLE,
    });
}

function creature(uid: string, name = 'Elf'): TabletopCardItem {
    return permanent(uid, { name, type_line: 'Creature — Elf' });
}

describe('collectGreatHengeTriggerStackItems', () => {
    it('puts one independent trigger per Henge on the same stack', () => {
        const items = collectGreatHengeTriggerStackItems({
            entering: creature('creature-1'),
            board: [henge('henge-a'), henge('henge-b')],
            controllerId: YOU,
            eventId: 'entry-1',
        });

        expect(items).toHaveLength(2);
        expect(items.map((item) => item.trigger.sourceId)).toEqual(['henge-a', 'henge-b']);
        expect(items.map((item) => item.trigger.enteringPermanentId)).toEqual(['creature-1', 'creature-1']);
        expect(new Set(items.map((item) => item.uid)).size).toBe(2);
        expect(items.every((item) => item.kind === 'great_henge_entry')).toBe(true);
        expect(items.every((item) => item.sourceCard.name === 'The Great Henge')).toBe(true);
        expect(items.every((item) => item.enteringCard.name === 'Elf')).toBe(true);
    });

    it('does not trigger for a token or a noncreature permanent', () => {
        const token = permanent('token-1', {
            name: 'Spirit',
            type_line: 'Token Creature — Spirit',
        });
        const artifact = permanent('artifact-1', {
            name: 'Sol Ring',
            type_line: 'Artifact',
        });

        expect(
            collectGreatHengeTriggerStackItems({
                entering: token,
                board: [henge('henge-a')],
                controllerId: YOU,
                eventId: 'entry-token',
            }),
        ).toEqual([]);
        expect(
            collectGreatHengeTriggerStackItems({
                entering: artifact,
                board: [henge('henge-a')],
                controllerId: YOU,
                eventId: 'entry-artifact',
            }),
        ).toEqual([]);
    });

    it('requires a supported Henge, not just a matching name', () => {
        const fakeHenge = permanent('fake', {
            name: 'The Great Henge',
            type_line: 'Legendary Artifact',
            oracle_text: '{T}: Add {G}{G}. You gain 2 life.',
        });

        expect(
            collectGreatHengeTriggerStackItems({
                entering: creature('creature-1'),
                board: [fakeHenge],
                controllerId: YOU,
                eventId: 'entry-1',
            }),
        ).toEqual([]);
    });

    it('keeps the captured creature identity so a creature that left still draws', () => {
        const [item] = collectGreatHengeTriggerStackItems({
            entering: creature('creature-1'),
            board: [henge('henge-a')],
            controllerId: YOU,
            eventId: 'entry-1',
        });

        // Mirror what the table does at resolution: the creature has since left.
        const resolution = resolveGreatHengeEntryTrigger({
            trigger: item.trigger,
            battlefield: [{ permanentId: 'henge-a' }],
        });

        expect(resolution.sourceOnBattlefield).toBe(true);
        expect(resolution.counterAdded).toBe(false);
        expect(resolution.cardsDrawn).toBe(1);
        expect(resolution.effects).toEqual([{ type: 'draw_cards', playerId: YOU, amount: 1 }]);

        // With the creature still there, the counter instruction is present as well.
        const stillThere = resolveGreatHengeEntryTrigger({
            trigger: item.trigger,
            battlefield: [{ permanentId: 'creature-1' }, { permanentId: 'henge-a' }],
        });
        expect(stillThere.counterAdded).toBe(true);
        expect(stillThere.effects[0]).toMatchObject({
            type: 'add_counter',
            permanentId: 'creature-1',
            amount: 1,
        });
    });
});

describe('normalizeStackItems', () => {
    it('treats old saves without a kind as spells and keeps new trigger entries', () => {
        const spellItem = creature('spell-card', 'Lightning Bolt');
        const trigger = {
            kind: 'great_henge_entry' as const,
            triggerId: 'great_henge_entry:entry-1:henge-a',
            sourceId: 'henge-a',
            enteringPermanentId: 'creature-1',
            controllerId: YOU,
        };

        const normalized = normalizeStackItems([
            // Pre-union save shape: no `kind`.
            {
                uid: 'stk-old-1',
                item: spellItem,
                source: 'hand',
                effects: [{ kind: 'draw', count: 1 }],
            },
            {
                kind: 'great_henge_entry',
                uid: trigger.triggerId,
                trigger,
                sourceCard: henge('henge-a').card,
                enteringCard: creature('creature-1').card,
            },
            { not: 'a stack entry' },
        ]);

        expect(normalized).toHaveLength(2);
        expect(normalized[0]).toMatchObject({
            kind: 'spell',
            uid: 'stk-old-1',
            source: 'hand',
        });
        expect(normalized[0].kind === 'spell' && normalized[0].effects).toEqual([{ kind: 'draw', count: 1 }]);

        const triggerEntry = normalized[1];
        expect(isGreatHengeTriggerStackItem(triggerEntry)).toBe(true);
        if (isGreatHengeTriggerStackItem(triggerEntry)) {
            expect(triggerEntry.trigger.triggerId).toBe(trigger.triggerId);
            expect(triggerEntry.sourceCard.name).toBe('The Great Henge');
            expect(triggerEntry.enteringCard.name).toBe('Elf');
        }
    });

    it('returns an empty list for missing or malformed persisted data', () => {
        expect(normalizeStackItems(undefined)).toEqual([]);
        expect(normalizeStackItems('nope')).toEqual([]);
        expect(normalizeStackItems([null, 42, {}])).toEqual([]);
    });
});
