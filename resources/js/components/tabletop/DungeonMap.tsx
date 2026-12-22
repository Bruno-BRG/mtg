import { useEffect, useRef, useState } from 'react';
import { Castle, X } from 'lucide-react';
import type { DungeonRoom, MatchView, OptionView } from '../../types/match';
import type { DungeonScene, SceneRoom } from './dungeon/dungeonScene';
import { t } from '../../lib/i18n';

/**
 * The dungeons being explored, raised over the table as a 3D model (dungeon/dungeonScene): stone chambers stepping down
 * level by level, corridors between the rooms they link, and every player's piece in the room they are in. Drag orbits
 * the camera, the wheel or a pinch zooms. A castle emblem reopens it whenever a dungeon is in play; it rises by itself
 * when a player enters a room, and when the person is asked for the next room, a beam of light marks each room offered
 * and a tap on it answers. The map and the rooms are what the engine sends: the page only lays them out.
 */
export function DungeonMap({
    view,
    mySeat,
    busy,
    onChoose,
}: {
    view: MatchView;
    mySeat: number;
    busy: boolean;
    onChoose: (option: OptionView) => void;
}) {
    const explorers = view.players.filter((player) => player.dungeon !== null && player.dungeon_rooms.length > 0);
    const dungeons = [...new Set(explorers.map((player) => player.dungeon!))];
    const prompt = view.prompt;
    const roomOptions = prompt?.kind === 'room' && prompt.seat === mySeat ? prompt.options : [];
    const asking = roomOptions.length > 0;
    const mine = explorers.find((player) => player.seat === mySeat)?.dungeon ?? null;

    const [open, setOpen] = useState(false);
    const [shown, setShown] = useState<string | null>(null);
    const [hover, setHover] = useState<{ room: SceneRoom; x: number; y: number } | null>(null);
    const [failed, setFailed] = useState(false);
    const hostRef = useRef<HTMLDivElement>(null);
    const sceneRef = useRef<DungeonScene | null>(null);
    const pickRef = useRef<(room: string) => void>(() => {});

    // It rises when someone enters a room, and when the person must choose the next one.
    const rooms = explorers.map((player) => `${player.seat}:${player.dungeon}:${player.dungeon_room}`).join('|');
    const lastRooms = useRef(rooms);
    useEffect(() => {
        if (rooms === lastRooms.current) return;
        const entered = explorers.find(
            (player) => !lastRooms.current.includes(`${player.seat}:${player.dungeon}:${player.dungeon_room}`),
        );
        lastRooms.current = rooms;
        if (entered) {
            setShown(entered.dungeon);
            setOpen(true);
        }
    }, [rooms]);
    useEffect(() => {
        if (!asking) return;
        setShown(mine);
        setOpen(true);
    }, [asking, mine]);

    const current = dungeons.length === 0 ? null : shown && dungeons.includes(shown) ? shown : (mine ?? dungeons[0]);
    const map = current ? explorers.find((player) => player.dungeon === current)!.dungeon_rooms : [];
    const here = explorers.filter((player) => player.dungeon === current);
    const sceneState = {
        rooms: layout(map),
        pawns: here.flatMap((player) =>
            player.dungeon_room ? [{ seat: player.seat, room: player.dungeon_room, me: player.seat === mySeat }] : [],
        ),
        offered: busy ? [] : roomOptions.map((option) => option.label),
    };
    const stateKey = JSON.stringify(sceneState);

    pickRef.current = (room: string) => {
        const option = roomOptions.find((candidate) => candidate.label === room);
        if (option && !busy) onChoose(option);
    };

    // The scene lives while the window is open; three.js is loaded the first time it opens.
    useEffect(() => {
        if (!open || !current) return;
        let cancelled = false;
        let scene: DungeonScene | null = null;
        import('./dungeon/dungeonScene')
            .then(({ createDungeonScene }) => {
                if (cancelled || !hostRef.current) return;
                scene = createDungeonScene(
                    hostRef.current,
                    (room) => pickRef.current(room),
                    (room, x, y) => setHover(room ? { room, x, y } : null),
                );
                sceneRef.current = scene;
                scene.update(JSON.parse(stateKey));
            })
            .catch(() => setFailed(true));
        return () => {
            cancelled = true;
            scene?.dispose();
            sceneRef.current = null;
            setHover(null);
        };
    }, [open, current]);

    useEffect(() => {
        sceneRef.current?.update(JSON.parse(stateKey));
    }, [stateKey]);

    if (!current) return null;

    const emblem = (
        <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className={`dungeon-emblem${asking ? ' dungeon-emblem-asking' : ''}`}
            title={open ? t('Hide the dungeon') : t('Show the dungeon')}
            aria-label={open ? t('Hide the dungeon') : t('Show the dungeon')}
            aria-pressed={open}
        >
            <Castle className="h-5 w-5" aria-hidden="true" />
        </button>
    );

    if (!open) return emblem;

    return (
        <>
            {emblem}
            <div className="dungeon-overlay" role="dialog" aria-label={t('Dungeon: {current}', { current })}>
                <div className="dungeon-head">
                    <div>
                        <h2 className="font-display text-base text-gold-soft sm:text-lg">{current}</h2>
                        <p className="text-xs text-ink-muted">
                            {asking
                                ? t('Tap a glowing room to venture into it.')
                                : t('Drag to look around, scroll or pinch to zoom.')}
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        {dungeons.length > 1 &&
                            dungeons.map((name) => (
                                <button
                                    key={name}
                                    type="button"
                                    onClick={() => setShown(name)}
                                    aria-pressed={name === current}
                                    className={`rounded border px-2 py-1 text-[11px] font-medium ${
                                        name === current
                                            ? 'border-gold bg-gold-dim text-gold-soft'
                                            : 'border-line-strong bg-surface-2 text-ink hover:bg-surface-3'
                                    }`}
                                >
                                    {name}
                                </button>
                            ))}
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="rounded border border-line-strong bg-surface-2 p-1.5 text-ink hover:bg-surface-3"
                            aria-label={t('Close the dungeon')}
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                <div ref={hostRef} className="dungeon-stage">
                    {hover && (
                        <div className="dungeon-tip" style={{ left: hover.x + 14, top: hover.y + 14 }}>
                            <strong>{hover.room.name}</strong>
                            <span>{hover.room.text}</span>
                            {hover.room.next.length > 0 && (
                                <em>{t('Leads to: {value}', { value: hover.room.next.join(', ') })}</em>
                            )}
                        </div>
                    )}
                </div>

                {failed && <p className="dungeon-foot">{t('The 3D view could not start on this device.')}</p>}
                {/* The rooms as text: for screen readers, and the way to choose when 3D cannot run. */}
                <ul className={failed ? 'dungeon-list' : 'sr-only'}>
                    {map.map((room) => {
                        const option = roomOptions.find((candidate) => candidate.label === room.name);
                        const inside = here.filter((player) => player.dungeon_room === room.name);
                        return (
                            <li key={room.name}>
                                <button
                                    type="button"
                                    disabled={!option || busy}
                                    onClick={() => option && onChoose(option)}
                                >
                                    {room.name}: {room.text}
                                    {inside.length > 0 &&
                                        ` (${inside.map((player) => (player.seat === mySeat ? 'you' : player.name)).join(', ')})`}
                                </button>
                            </li>
                        );
                    })}
                </ul>
                {here.length > 0 && (
                    <p className="dungeon-foot">
                        {here
                            .map(
                                (player) =>
                                    `${player.seat === mySeat ? t('You') : player.name}: ${player.dungeon_room ?? t('not yet in')}`,
                            )
                            .join(' · ')}
                    </p>
                )}
            </div>
        </>
    );
}

/**
 * Rooms in rows by how many steps they are from the entrance (the longest path, so every corridor runs down a level),
 * each row centred. Only where the chambers go: the map itself is the engine's.
 */
function layout(rooms: DungeonRoom[]): SceneRoom[] {
    const depth = new Map<string, number>();
    if (rooms.length > 0) depth.set(rooms[0].name, 0);
    // The map is a small acyclic graph listed entrance first; relaxing it once per room settles every depth.
    for (let pass = 0; pass < rooms.length; pass++) {
        for (const room of rooms) {
            const at = depth.get(room.name);
            if (at === undefined) continue;
            for (const name of room.next) depth.set(name, Math.max(depth.get(name) ?? 0, at + 1));
        }
    }
    const rows = new Map<number, DungeonRoom[]>();
    for (const room of rooms) {
        const row = depth.get(room.name) ?? 0;
        rows.set(row, [...(rows.get(row) ?? []), room]);
    }
    // Each row in the order of the rooms that lead into it, so doorways line up and paths do not cross.
    const place = new Map<string, number>();
    const ordered = [...rows].sort(([a], [b]) => a - b);
    for (const [, list] of ordered) {
        const key = (room: DungeonRoom) => {
            const from = rooms.filter((parent) => parent.next.includes(room.name) && place.has(parent.name));
            return from.length === 0 ? 0 : from.reduce((sum, parent) => sum + place.get(parent.name)!, 0) / from.length;
        };
        list.sort((a, b) => key(a) - key(b));
        list.forEach((room, column) => place.set(room.name, (column + 0.5) / list.length));
    }
    return ordered.flatMap(([row, list]) =>
        list.map((room, column) => ({ ...room, row, column, rowSize: list.length })),
    );
}
