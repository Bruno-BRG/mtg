import type { MatchView, OptionView } from '../types/match';
import { t } from './i18n';

/** The format of the tutorial's table (docs/API.md, POST /api/tutorial). */
export const TUTORIAL_FORMAT = 'tutorial';

export interface Lesson {
    /** Changes when the lesson does, so the panel can draw attention to a new one. */
    id: string;
    title: string;
    text: string;
}

export type GoalId = 'land' | 'creature' | 'attack' | 'block' | 'trick' | 'win';

export const GOALS: { id: GoalId; label: string }[] = [
    { id: 'land', label: t('Play a land') },
    { id: 'creature', label: t('Cast a creature') },
    { id: 'attack', label: t('Attack') },
    { id: 'block', label: t('Block an attacker') },
    { id: 'trick', label: t('Cast an instant') },
    { id: 'win', label: t('Win the match') },
];

const TRICK = 'Giant Growth';

/** The goals the view shows as done. The page keeps them once reached, as the board moves on. */
export function goalsShown(view: MatchView): GoalId[] {
    const me = view.players.find((player) => player.seat === view.seat);
    if (!me) return [];
    const mine = new Set(me.battlefield.map((card) => card.id));
    const done: GoalId[] = [];
    if (me.battlefield.some((card) => card.type_line.includes('Land'))) done.push('land');
    if (me.battlefield.some((card) => card.type_line.includes('Creature'))) done.push('creature');
    if (view.combat.some((line) => mine.has(line.attacker_id))) done.push('attack');
    if (view.combat.some((line) => line.blocker_ids.some((id) => mine.has(id)))) done.push('block');
    if (me.graveyard.some((card) => card.name === TRICK)) done.push('trick');
    if (view.finished && view.winner_seat === view.seat) done.push('win');
    return done;
}

/** What to say about the decision on the table. It reads only what the prompt offers; the engine decides the rest. */
export function lessonFor(view: MatchView): Lesson {
    const prompt = view.prompt;
    const me = view.players.find((player) => player.seat === view.seat);
    const myTurn = view.active_seat === view.seat;
    if (view.finished) {
        return {
            id: 'end',
            title: t('The match is over'),
            text: t('You lose at 0 life, or when you must draw from an empty library.'),
        };
    }
    if (!prompt || !me) {
        return myTurn
            ? {
                  id: 'wait-mine',
                  title: t('The game is moving'),
                  text: t('What you did is taking effect. Your next decision comes right after.'),
              }
            : {
                  id: 'wait',
                  title: t('Your opponent is playing'),
                  text: t('They also play one land a turn, cast creatures and attack. Watch what enters their side.'),
              };
    }
    const has = (kind: OptionView['kind']) => prompt.options.some((option) => option.kind === kind);
    const casts = prompt.options.filter((option) => option.kind === 'cast');
    const creature = casts.find((option) => option.card?.type_line.includes('Creature'));
    const trick = casts.find((option) => option.card?.name === TRICK);

    switch (prompt.kind) {
        case 'play_or_draw':
            return {
                id: 'roll',
                title: t('Who goes first?'),
                text: t('Whoever plays first acts sooner but skips their first draw. Choose to play first.'),
            };
        case 'mulligan':
            return {
                id: 'hand',
                title: t('Your opening hand'),
                text: t(
                    'You start with 7 cards. Lands (the Forests) pay for everything else, so a good hand has 2 to 5 of them. This one does: keep it.',
                ),
            };
        case 'pay_mana':
            return {
                id: 'pay',
                title: t('Pay for the spell'),
                text: t(
                    'Tapping a land gives one mana. The cost is in the top corner of the card. Let the table pay for you, or tap your lands yourself. They untap when your next turn begins.',
                ),
            };
        case 'attackers': {
            const sick = me.battlefield.some((card) => card.summoning_sick);
            return {
                id: 'attack',
                title: t('Attack'),
                text: sick
                    ? t(
                          'Choose who attacks. A creature that came in this turn cannot attack yet. Creatures that attack are tapped, so they cannot block in the next turn of your opponent.',
                      )
                    : t(
                          'Choose who attacks. What is not blocked takes its power (the first number) from your opponent’s life. Creatures that attack are tapped and will not block.',
                      ),
            };
        }
        case 'blockers':
            return {
                id: 'block',
                title: t('Block or take the damage'),
                text: t(
                    'Choose one of your creatures and the attacker it stops. They hit each other: a creature that takes damage equal to its toughness (the second number) dies. Block when yours survives.',
                ),
            };
        case 'target':
            return {
                id: 'target',
                title: t('Choose a target'),
                text: t(
                    'This spell needs a target. Giant Growth gives +3/+3 until the end of the turn: choose your own creature that is fighting.',
                ),
            };
        case 'choose_card':
            return {
                id: 'choose',
                title: t('Choose a card'),
                text: t(
                    'At the end of your turn you keep at most 7 cards. The ones you discard go to your graveyard, so let go of what you need least.',
                ),
            };
        case 'priority':
            break;
        default:
            return {
                id: 'other',
                title: t('Your decision'),
                text: t('Read the question beside the buttons and choose. Hold or hover a card to read it.'),
            };
    }

    if (view.stack.length > 0) {
        const top = view.stack[view.stack.length - 1];
        return top.controller_seat === view.seat
            ? {
                  id: 'stack-mine',
                  title: t('Your spell is on the stack'),
                  text: t(
                      'Before a spell takes effect, everyone may respond to it. Nobody has anything to add: let it resolve.',
                  ),
              }
            : {
                  id: 'stack-theirs',
                  title: t('Your opponent cast a spell'),
                  text: t(
                      'It waits on the stack before it takes effect, and you could respond with an instant. For now, let it resolve.',
                  ),
              };
    }
    if (view.combat.length > 0) {
        return trick
            ? {
                  id: 'trick',
                  title: t('The moment for a trick'),
                  text: t(
                      'Instants can be cast at any time. If one of your creatures is in a fight, Giant Growth (+3/+3) makes it win. Otherwise keep it and go on.',
                  ),
              }
            : {
                  id: 'combat',
                  title: t('Combat'),
                  text: t('The fight is set. Go on to deal the damage.'),
              };
    }
    if (!myTurn) {
        return {
            id: 'their-turn',
            title: t('Their turn'),
            text: t('You may only cast instants now. If you have nothing to do, pass and see what they play.'),
        };
    }
    if (has('play_land')) {
        return {
            id: 'land',
            title: t('Play a land'),
            text: t(
                'Each turn starts with a draw, and you may play one land. Pick a Forest from your hand and play it.',
            ),
        };
    }
    if (creature) {
        return {
            id: 'creature',
            title: t('Cast a creature'),
            text: t(
                'You have the mana for {name}. The numbers at the bottom are its power and toughness. Pick it from your hand and cast it.',
                { name: creature.card?.name ?? '' },
            ),
        };
    }
    if (trick) {
        return {
            id: 'save-trick',
            title: t('Keep the trick'),
            text: t(
                'You could cast Giant Growth now, but it only lasts until the end of the turn. It is worth much more in the middle of combat: go on.',
            ),
        };
    }
    return {
        id: 'go-on',
        title: t('Nothing more to play'),
        text: t(
            'You have used your land and your mana. Go on: the turn moves to combat, where you may attack, and then to your opponent.',
        ),
    };
}
