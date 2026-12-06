import { useEffect, useId, useRef, type RefObject } from 'react';
import { ArrowRight, ChevronDown, Crosshair, Shield, Swords } from 'lucide-react';
import { zoneOf } from '../../lib/tableMotion';
import type { MatchView, TableAnchor, TableLink } from '../../types/match';

const appearance = {
    attack: { label: 'Attack', icon: Swords },
    block: { label: 'Block', icon: Shield },
    target: { label: 'Target', icon: Crosshair },
};

export function anchorKey(anchor: TableAnchor) {
    return `${anchor.kind}:${anchor.id}`;
}

export function cardAnchor(cardId: number): TableAnchor {
    return { kind: 'card', id: cardId };
}

function anchorName(view: MatchView, anchor: TableAnchor): string {
    if (anchor.kind === 'player') return view.players.find((player) => player.seat === anchor.id)?.name ?? 'Player';
    if (anchor.kind === 'stack') return view.stack.find((item) => item.id === anchor.id)?.name ?? 'Stack item';
    for (const player of view.players) {
        for (const zone of [player.battlefield, player.hand, player.command, player.graveyard, player.exile]) {
            const card = zone.find((item) => item.id === anchor.id);
            if (card) return card.name;
        }
    }
    return 'Card';
}

export function LinkSummary({
    view,
    links,
    onHighlight,
}: {
    view: MatchView;
    links: TableLink[];
    onHighlight: (link: TableLink | null) => void;
}) {
    if (!links.length) return null;
    const groups = Object.entries(appearance).filter(([kind]) => links.some((link) => link.kind === kind));

    return (
        <details
            className="arena-link-summary"
            onKeyDown={(event) => {
                if (event.key !== 'Escape' || !event.currentTarget.open) return;
                event.preventDefault();
                event.currentTarget.open = false;
                event.currentTarget.querySelector('summary')?.focus();
                onHighlight(null);
            }}
        >
            <summary aria-label="Combat and targets">
                {groups.map(([kind, { label, icon: Icon }]) => (
                    <span key={kind} className={`arena-link-label arena-link-${kind}`}>
                        <Icon size={14} aria-hidden="true" />
                        {label} {links.filter((link) => link.kind === kind).length}
                    </span>
                ))}
                <ChevronDown size={14} aria-hidden="true" />
            </summary>
            <ul>
                {links.map((link) => {
                    const { label, icon: Icon } = appearance[link.kind];
                    return (
                        <li key={`${link.kind}-${anchorKey(link.from)}-${anchorKey(link.to)}`}>
                            <button
                                type="button"
                                onPointerEnter={() => onHighlight(link)}
                                onPointerLeave={() => onHighlight(null)}
                                onFocus={() => onHighlight(link)}
                                onBlur={() => onHighlight(null)}
                                onClick={() => onHighlight(link)}
                                className={`arena-link-${link.kind}`}
                            >
                                <Icon size={14} aria-hidden="true" />
                                <span className="sr-only">{label} from </span>
                                <span>{anchorName(view, link.from)}</span>
                                <ArrowRight size={13} aria-hidden="true" />
                                <span className="sr-only"> to </span>
                                <span>{anchorName(view, link.to)}</span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </details>
    );
}

function anchorRect(element: Element | null, hudBottom: number, dock: Element | null): DOMRect | null {
    if (!element || !element.getClientRects().length) return null;
    const box = element.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    if (x <= 0 || x >= window.innerWidth || y <= hudBottom || y >= window.innerHeight) return null;
    if (dock && !dock.contains(element) && y >= dock.getBoundingClientRect().top) return null;
    for (
        let clip = element.closest('[data-link-clip]');
        clip;
        clip = clip.parentElement?.closest('[data-link-clip]') ?? null
    ) {
        const bounds = clip.getBoundingClientRect();
        if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) return null;
    }
    return box;
}

function arrowPath(from: DOMRect, to: DOMRect): string {
    const fx = from.x + from.width / 2;
    const fy = from.y + from.height / 2;
    const tx = to.x + to.width / 2;
    const ty = to.y + to.height / 2;
    const dx = tx - fx;
    const dy = ty - fy;
    if (Math.hypot(dx, dy) < 12) return '';

    const startScale = Math.min((from.width / 2 + 4) / Math.abs(dx), (from.height / 2 + 4) / Math.abs(dy), 0.25);
    const endScale = Math.min((to.width / 2 + 5) / Math.abs(dx), (to.height / 2 + 5) / Math.abs(dy), 0.25);
    const x1 = fx + dx * startScale;
    const y1 = fy + dy * startScale;
    const x2 = tx - dx * endScale;
    const y2 = ty - dy * endScale;

    // Keep the curves shallow and give arrows going in opposite directions separate paths.
    const swing = Math.min(Math.hypot(dx, dy) / 6, 36);
    const angle = Math.atan2(dy, dx);
    const bendX = Math.sin(angle) * swing;
    const bendY = -Math.cos(angle) * swing;
    const c1x = x1 + (x2 - x1) * 0.28 + bendX;
    const c1y = y1 + (y2 - y1) * 0.28 + bendY;
    const c2x = x1 + (x2 - x1) * 0.72 + bendX;
    const c2y = y1 + (y2 - y1) * 0.72 + bendY;
    return `M ${x1} ${y1} C ${c1x} ${c1y} ${c2x} ${c2y} ${x2} ${y2}`;
}

export function TableLinks({
    rootRef,
    view,
    links,
    preview,
}: {
    rootRef: RefObject<HTMLDivElement | null>;
    view: MatchView;
    links: TableLink[];
    preview: { kind: TableLink['kind']; from: TableAnchor | null; to: TableAnchor } | null;
}) {
    const layerRef = useRef<SVGSVGElement>(null);
    const id = useId();
    const drawnLinks = preview ? [preview] : links;

    useEffect(() => {
        const root = rootRef.current;
        const layer = layerRef.current;
        if (!root || !layer || !drawnLinks.length) return;

        const paths = Array.from(layer.querySelectorAll<SVGPathElement>('path[data-connection]'));
        const hud = root.querySelector('.arena-hud');
        const dock = root.querySelector('.arena-dock');
        const prompt = root.querySelector('[data-prompt-source]');
        const cards = new Map(
            Array.from(root.querySelectorAll('[data-card-id]'), (card) => [
                Number(card.getAttribute('data-card-id')),
                card.querySelector('.table-card-body') ?? card,
            ]),
        );
        const anchors = new Map(
            Array.from(root.querySelectorAll('[data-table-anchor]'), (element) => [
                element.getAttribute('data-table-anchor'),
                element,
            ]),
        );
        for (const player of view.players) {
            for (const zone of ['graveyard', 'exile'] as const) {
                const pile = root.querySelector(`[data-table-zone="${zoneOf(player.seat, zone)}"]`);
                for (const card of player[zone]) {
                    if (pile && !cards.has(card.id)) cards.set(card.id, pile);
                }
            }
        }
        const resolve = (anchor: TableAnchor | null) => {
            if (!anchor) return null;
            return anchor.kind === 'card' ? (cards.get(anchor.id) ?? null) : (anchors.get(anchorKey(anchor)) ?? null);
        };
        const connections = drawnLinks.map(({ from, to }) => ({ from: resolve(from), to: resolve(to) }));

        let frame: number;
        const draw = () => {
            const hudBottom = hud?.getBoundingClientRect().bottom ?? 0;
            const rects = new Map<Element | null, DOMRect | null>();
            const rect = (element: Element | null) => {
                if (!rects.has(element)) rects.set(element, anchorRect(element, hudBottom, dock));
                return rects.get(element);
            };
            connections.forEach(({ from, to }, index) => {
                const start = rect(from) ?? (preview ? rect(prompt) : null);
                const end = rect(to);
                const path = start && end ? arrowPath(start, end) : '';
                if (paths[index].getAttribute('d') !== path) paths[index].setAttribute('d', path);
            });
            frame = requestAnimationFrame(draw);
        };
        frame = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(frame);
    }, [drawnLinks, preview, rootRef, view]);

    if (!drawnLinks.length) return null;
    return (
        <svg className="arena-links" ref={layerRef} aria-hidden="true">
            <defs>
                {Object.keys(appearance).map((kind) => (
                    <marker
                        key={kind}
                        id={`${id}-${kind}`}
                        markerWidth="12"
                        markerHeight="12"
                        refX="10"
                        refY="6"
                        orient="auto"
                        markerUnits="userSpaceOnUse"
                        className={`arena-link-${kind}`}
                    >
                        <path d="M 1 1 L 10 6 L 1 11 L 3 6 Z" fill="currentColor" />
                    </marker>
                ))}
            </defs>
            {drawnLinks.map((link, index) => (
                <path
                    key={`${index}-${link.from ? anchorKey(link.from) : 'prompt'}-${anchorKey(link.to)}`}
                    data-connection={link.kind}
                    className={`arena-link-${link.kind}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={preview ? 3 : 2.5}
                    strokeDasharray={preview ? '4 5' : link.kind === 'block' ? '8 5' : undefined}
                    markerEnd={`url(#${id}-${link.kind})`}
                />
            ))}
        </svg>
    );
}
