import type { Card, CardFinish } from '../types/mtg';

export interface StarterDeckItem {
    card: Card;
    quantity: number;
    zone: 'commander' | 'mainboard';
    finish: CardFinish;
}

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
    flavor_text: string | null = null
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

export const STARTER_COMMANDER_DECK: StarterDeckItem[] = [
    {
        zone: 'commander',
        quantity: 1,
        finish: 'prismatic',
        card: makeCard(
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
            'Assembled from the might of four praetors.'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'gilded',
        card: makeCard(
            1002,
            '46ca0b66-a000-4483-b916-f5b89e710244',
            'Sol Ring',
            '{1}',
            1,
            'Artifact',
            '{T}: Add {C}{C}.',
            '',
            'uncommon',
            null,
            null,
            'Lost to time is the artificer’s art of trapping light from a distant star.'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'foil',
        card: makeCard(
            1003,
            '795df2ee-fbfc-4961-852c-e3ec50cc52da',
            'Arcane Signet',
            '{2}',
            2,
            'Artifact',
            "{T}: Add one mana of any color in your commander's color identity.",
            '',
            'common'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'foil',
        card: makeCard(
            1004,
            '14019383-0327-404b-ab4d-c65c3fa8c50d',
            'Command Tower',
            '',
            0,
            'Land',
            "{T}: Add one mana of any color in your commander's color identity.",
            '',
            'common'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'standard',
        card: makeCard(
            1005,
            '42ecba4b-9624-428f-a8af-dd88139ab13c',
            'Swords to Plowshares',
            '{W}',
            1,
            'Instant',
            'Exile target creature. Its controller gains life equal to its power.',
            'W',
            'uncommon'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'nebula',
        card: makeCard(
            1006,
            '8493131c-0a7b-4be6-a8a2-0b425f4f67fb',
            'Counterspell',
            '{U}{U}',
            2,
            'Instant',
            'Counter target spell.',
            'U',
            'uncommon',
            null,
            null,
            'Your will is not your own.'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'foil',
        card: makeCard(
            1007,
            'd6914dba-0d27-4055-ac34-b3ebf5802221',
            'Rhystic Study',
            '{2}{U}',
            3,
            'Enchantment',
            'Whenever an opponent casts a spell, you may draw a card unless that player pays {1}.',
            'U',
            'rare'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'nebula',
        card: makeCard(
            1008,
            'c77ebe57-ea56-4300-b293-6260c4c01a43',
            'Cyclonic Rift',
            '{1}{U}',
            2,
            'Instant',
            "Return target nonland permanent you don't control to its owner's hand.\nOverload {6}{U}",
            'U',
            'rare'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'standard',
        card: makeCard(
            1009,
            'a78f5d3f-74d6-4ec1-89c4-e24639d3f4ba',
            'Cultivate',
            '{2}{G}',
            3,
            'Sorcery',
            'Search your library for up to two basic land cards, reveal them, put one onto the battlefield tapped and the other into your hand, then shuffle.',
            'G',
            'common'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'foil',
        card: makeCard(
            1010,
            '496ab49a-e5af-49a9-bc9f-51ddaee0e49c',
            'Birds of Paradise',
            '{G}',
            1,
            'Creature — Bird',
            'Flying\n{T}: Add one mana of any color.',
            'G',
            'rare',
            '0',
            '1'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'ghost',
        card: makeCard(
            1011,
            'a24b4cb6-cebb-428b-8654-74347a6a8d63',
            'Demonic Tutor',
            '{1}{B}',
            2,
            'Sorcery',
            'Search your library for a card, put that card into your hand, then shuffle.',
            'B',
            'rare'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'gilded',
        card: makeCard(
            1012,
            '1cdd8e69-5a71-4933-914e-dfede7b1ac93',
            'Doubling Season',
            '{4}{G}',
            5,
            'Enchantment',
            'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead. Same for counters.',
            'G',
            'mythic'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'standard',
        card: makeCard(
            1013,
            '331013f6-976a-4dac-9939-1006e474e108',
            'Lightning Greaves',
            '{2}',
            2,
            'Artifact — Equipment',
            'Equipped creature has haste and shroud.\nEquip {0}',
            '',
            'uncommon'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'standard',
        card: makeCard(
            1014,
            '39704000-65d3-4d39-849e-a3b617376bbc',
            'Eternal Witness',
            '{1}{G}{G}',
            3,
            'Creature — Human Shaman',
            'When Eternal Witness enters the battlefield, you may return target card from your graveyard to your hand.',
            'G',
            'uncommon',
            '2',
            '1'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'foil',
        card: makeCard(
            1015,
            '16de91dc-5d82-43ec-84ad-67bae644795a',
            'Anguished Unmaking',
            '{1}{W}{B}',
            3,
            'Instant',
            'Exile target nonland permanent. You lose 3 life.',
            'W,B',
            'rare'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'borderless',
        card: makeCard(
            1016,
            '9b35c030-029d-4286-ab79-0165c8688c6c',
            'Breeding Pool',
            '',
            0,
            'Land — Forest Island',
            '({T}: Add {G} or {U}.)\nAs Breeding Pool enters, you may pay 2 life. If you don’t, it enters tapped.',
            'G,U',
            'rare'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'borderless',
        card: makeCard(
            1017,
            'b7285986-7e08-4969-86ef-452dc5bfdd9f',
            'Hallowed Fountain',
            '',
            0,
            'Land — Plains Island',
            '({T}: Add {W} or {U}.)\nAs Hallowed Fountain enters, you may pay 2 life. If you don’t, it enters tapped.',
            'W,U',
            'rare'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'borderless',
        card: makeCard(
            1018,
            '6e86eb36-f4cc-4a75-b43a-4dee463a3b33',
            'Watery Grave',
            '',
            0,
            'Land — Island Swamp',
            '({T}: Add {U} or {B}.)\nAs Watery Grave enters, you may pay 2 life. If you don’t, it enters tapped.',
            'U,B',
            'rare'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 1,
        finish: 'borderless',
        card: makeCard(
            1019,
            '4a297ec1-0a7c-4f67-936b-d9227767e989',
            'Overgrown Tomb',
            '',
            0,
            'Land — Swamp Forest',
            '({T}: Add {B} or {G}.)\nAs Overgrown Tomb enters, you may pay 2 life. If you don’t, it enters tapped.',
            'B,G',
            'rare'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 3,
        finish: 'standard',
        card: makeCard(
            1020,
            '2e781bfd-f8cb-4d20-b977-4359f3a21311',
            'Forest',
            '',
            0,
            'Basic Land — Forest',
            '({T}: Add {G}.)',
            'G',
            'common'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 3,
        finish: 'standard',
        card: makeCard(
            1021,
            '17e2b637-72b1-4457-aaba-66d51107be4c',
            'Island',
            '',
            0,
            'Basic Land — Island',
            '({T}: Add {U}.)',
            'U',
            'common'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 3,
        finish: 'standard',
        card: makeCard(
            1022,
            '4ef17ed4-a9b5-4b8e-b4cb-2ecb7e5898c3',
            'Plains',
            '',
            0,
            'Basic Land — Plains',
            '({T}: Add {W}.)',
            'W',
            'common'
        ),
    },
    {
        zone: 'mainboard',
        quantity: 3,
        finish: 'standard',
        card: makeCard(
            1023,
            '319bc1f0-ee42-44e5-b08b-735613ded2ba',
            'Swamp',
            '',
            0,
            'Basic Land — Swamp',
            '({T}: Add {B}.)',
            'B',
            'common'
        ),
    },
];
