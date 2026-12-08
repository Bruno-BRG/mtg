import { catalogImageUrl, fallBackToScryfallImage } from '../../../lib/cardArt';
import type { StackItem } from '../../../types/match';

const VERB = { spell: 'cast', ability: 'activated', trigger: 'triggered' } as const;

/** Forge writes "Bolt (20)": the card ids mean nothing to a player. */
const plain = (text: string) => text.replace(/\s*\(\d+\)/g, '').trim();

interface StageStackProps {
    x: number;
    y: number;
    w: number;
    h: number;
    /** Bottom first, as the engine sends it. */
    stack: StackItem[];
    mySeat: number;
    seatName: (seat: number) => string;
}

/**
 * The stack at the right of the table, as in the prototype: who put the top object there, the object as a whole card
 * ringed in violet (the origin of its target arrows), the line it points along, and what waits under it.
 */
export function StageStack({ x, y, w, h, stack, mySeat, seatName }: StageStackProps) {
    if (stack.length === 0) return null;
    const top = stack[stack.length - 1];
    const below = [...stack].reverse().slice(1);
    const who = top.controller_seat === mySeat ? 'you' : seatName(top.controller_seat);
    const targets = top.targets.map(plain).filter(Boolean);
    return (
        <div className="stage-stack" style={{ left: x, top: y, width: w + 14 }} aria-label="Stack">
            <div className="stage-stack-head">
                <b>Stack</b>
                <span>
                    {stack.length} · {who} {VERB[top.kind]}
                </span>
            </div>
            <div
                className="stage-stack-top"
                data-stack-top="true"
                style={{ width: w, height: h }}
                title={plain(top.description)}
            >
                {top.scryfall_id ? (
                    <img
                        src={catalogImageUrl(top.scryfall_id, 'normal')}
                        alt={`${top.name} on the stack`}
                        draggable={false}
                        onError={(event) => fallBackToScryfallImage(event, top.scryfall_id ?? '', 'normal')}
                    />
                ) : (
                    <div className="stage-art stage-art-missing">
                        <span>{top.name}</span>
                    </div>
                )}
            </div>
            <div className="stage-stack-line">
                {top.name}
                {targets.length > 0 && (
                    <>
                        {' '}
                        <em>→</em> {targets.join(', ')}
                    </>
                )}
            </div>
            {below.length > 0 && (
                <div className="stage-stack-under">
                    {below.map((item, i) => (
                        <span
                            key={`${stack.length - 2 - i}-${item.name}`}
                            className="stage-stack-item"
                            title={plain(item.description)}
                        >
                            {item.name}
                            <small>{item.controller_seat === mySeat ? 'You' : seatName(item.controller_seat)}</small>
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
}
