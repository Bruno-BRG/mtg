// The app's own screens in the table's visual language, as design-canvas boards.
// Each board follows the live page it stands for (Lobby, Decks, Decks/Show, Decks/Wizard, Profile/Edit,
// Cards, Brawl, TableReadyRoom): the same sections, labels and order. Only the look changes: type, gold,
// graphite panels, colour-identity card frames, sleeves and playmats as defined in lib/cosmetics.ts.
// Opponents, decks, prices, percentages, deck counts and card counts are sample data; every board says so in its top bar.
// Run: node screens.mjs <dir>   (writes the boards and places them on canvas.json)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FULL, IMG, MANA, page } from './gen.mjs';

const W = 1440;
let H = 900;
// Full height of the Deck board: the page is one column of panels beside the card list, measured in the browser.
const DECK_H = 3660;
const READY_H = 1120;

const full = (key) => {
  const entry = FULL[key];
  if (!entry) throw new Error(`no card image for ${key}`);
  return entry[1];
};
const CARD = {
  gishath: full('gishath'), oloro: full('oloro'), muldrotha: full('muldrotha'), urza: full('urza'),
  serra: full('serra'), hero: full('hero'), mull: full('mulldrifter'), guide: full('guide'),
  bears: full('bears'), bolt: full('bolt'), chain: full('chain'), inferno: full('inferno'),
  confluence: full('confluence'), mountain: full('mountainFull'), forest: full('rforest'),
  stomping: full('rstompingground'), solring: full('rsolring'), bonesplitter: full('rbonesplitter'),
  thrun: full('rthrunthelasttroll'),
};

// Colour identity of the cards on these boards: drives the coloured frame, as the table does.
const ID = {
  Gishath: 'RGW', Oloro: 'WUB', Muldrotha: 'BGU', Urza: 'U',
  'Serra Angel': 'W', 'Hero of Bladehold': 'W', Mulldrifter: 'U', 'Goblin Guide': 'R',
  'Grizzly Bears': 'G', 'Lightning Bolt': 'R', 'Chain Lightning': 'R', 'Inferno Titan': 'R',
  'Fiery Confluence': 'R', 'Thrun, the Last Troll': 'G',
};
const identOf = (name) => ID[name] ?? ID[name.split(',')[0]] ?? '';

// Real data from resources/js/lib/cosmetics.ts (names, subtitles and cloth colours).
const SLEEVES = [
  { name: 'Mana Halo', sub: 'Five mana orbs under a gold ring', bg: 'linear-gradient(145deg, #101624 0%, #172034 50%, #0b0f19 100%)', border: '#4f9c7f', accent: '#ecd19c' },
  { name: 'Dragonscale', sub: 'Wings spread over ember light', bg: 'linear-gradient(155deg, #1b0f13 0%, #2a141a 55%, #0e080a 100%)', border: '#a84432', accent: '#e08979' },
  { name: 'Gilded Ebony', sub: 'Gold sun ornament on ebony', bg: 'linear-gradient(150deg, #19150d 0%, #282012 50%, #0e0b06 100%)', border: '#bfa054', accent: '#e4cf93' },
  { name: 'Astral Slate', sub: 'Crescent moon and a ringed planet', bg: 'linear-gradient(145deg, #151726 0%, #1c2238 48%, #0d1220 100%)', border: '#5a7fa3', accent: '#9cc1df' },
  { name: 'Onyx Kintsugi', sub: 'Cracked ring mended with gold seams', bg: 'linear-gradient(145deg, #121316 0%, #1c1e23 50%, #0a0b0d 100%)', border: '#b59348', accent: '#dfd09f' },
  { name: 'Sylvan Runes', sub: 'Pine tree inside a ring of runes', bg: 'linear-gradient(145deg, #0b1913 0%, #132a20 50%, #07110d 100%)', border: '#3d7d59', accent: '#96c9a8' },
  { name: 'Pewter Facet', sub: 'A cut gem in pewter light', bg: 'linear-gradient(135deg, #1c2028 0%, #272d38 45%, #161c26 100%)', border: '#7c868e', accent: '#c4cdd4' },
  { name: 'Crimson Velvet', sub: 'Heraldic rose on burgundy velvet', bg: 'linear-gradient(145deg, #230d14 0%, #38131f 50%, #14070b 100%)', border: '#9f3b4d', accent: '#d89aa5' },
  { name: 'Izzet Foundry', sub: 'Cobalt steel & burnished copper filigree', bg: 'linear-gradient(145deg, #0d1a2e 0%, #182c47 52%, #1c1216 100%)', border: '#4fa3d1', accent: '#e08963' },
  { name: 'Phyrexian Lacquer', sub: 'Pitch-black oil with bone-silver trim', bg: 'linear-gradient(155deg, #09090b 0%, #16161c 50%, #050507 100%)', border: '#8f96a3', accent: '#e2e6ed' },
  { name: 'Blood Moon', sub: 'Charcoal obsidian & crimson eclipse', bg: 'linear-gradient(150deg, #170b0d 0%, #2b1116 48%, #0b0607 100%)', border: '#c84b3e', accent: '#f0b8a8' },
];
const PLAYMATS = [
  { name: 'Black Weave', sub: 'Woven black cloth with an eight-point seal', base: '#16181b', ink: '#d9d3c1' },
  { name: 'Navy Felt', sub: 'Night felt with a star chart', base: '#162a41', ink: '#c5d6e8' },
  { name: 'Baize Green', sub: 'Card-room baize with a rosette', base: '#1d3a2c', ink: '#e0d9bd' },
  { name: 'Graphite', sub: 'Blueprint grid with a cog', base: '#2d3238', ink: '#d5dae0' },
  { name: 'Oxblood', sub: 'Damask cloth with a heraldic seal', base: '#3c1c21', ink: '#e4c995' },
  { name: 'Teal Felt', sub: 'Moonlit sea with rolling waves', base: '#174444', ink: '#c9e3da' },
];
const AVATARS = ['Dragon wing', 'Lotus', 'Crown', 'Flame', 'Gem', 'Skull', 'Leaf', 'Bolt', 'Moon', 'Blade'];
const AVATAR_COLORS = ['#d9b26a', '#10b981', '#0ea5e9', '#3b82f6', '#14b8a6', '#f59e0b', '#ef4444', '#94a3b8'];

// Trending commanders (EDHREC list on the Wizard page). Names are real; deck counts are sample.
const TREND = [
  ['Gishath, Sun’s Avatar', 'RGW', IMG.gishath, '8.1K decks'],
  ['Oloro, Ageless Ascetic', 'WUB', IMG.oloro, '6.4K decks'],
  ['Muldrotha, the Gravetide', 'BGU', IMG.muldrotha, '5.9K decks'],
  ['Urza, Lord High Artificer', 'U', IMG.urza, '4.2K decks'],
  ['Uro, Titan of Nature’s Wrath', 'GUR', IMG.uro, '3.7K decks'],
  ['Serra Angel', 'W', IMG.serra, '3.1K decks'],
  ['Hero of Bladehold', 'W', IMG.hero, '2.8K decks'],
  ['Mulldrifter', 'U', IMG.mulldrifter, '2.4K decks'],
  ['Goblin Guide', 'R', IMG.guide, '2.0K decks'],
  ['Thragtusk', 'G', IMG.thragtusk, '1.6K decks'],
];

const ic = (d, s = 14, fill = false) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const P = {
  play: 'M7 5l12 7-12 7z',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4.3-4.3',
  back: 'M15 6l-6 6 6 6',
  chevDown: 'M6 9l6 6 6-6',
  chevRight: 'M9 6l6 6-6 6',
  archive: 'M3 4h18v4H3zM5 8v12h14V8M10 12h4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  bot: 'M5 9h14v10H5zM12 5v4M9 14h.01M15 14h.01',
  scale: 'M12 4v16M6 7h12M6 7l-3 6h6zM18 7l-3 6h6z',
  out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  wand: 'M15 4l5 5L9 20l-5-5zM14 6l4 4',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12l5 5 9-10',
};

const SEAL = `<svg viewBox="0 0 120 120" aria-hidden="true" class="sx-seal"><circle cx="60" cy="60" r="48" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="6 6"/><circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" stroke-width="1"/><polygon points="60,14 68,52 106,60 68,68 60,106 52,68 14,60 52,52" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.1"/><circle cx="60" cy="60" r="5" fill="currentColor"/></svg>`;

const MANA_OF = (k) => MANA[k] ?? MANA.C;
const pips = (ident) =>
  `<span class="sx-pips">${[...ident].map((k) => `<i style="background:${MANA_OF(k)}"></i>`).join('')}</span>`;
const ringVars = (ident) => {
  const [a, b = a, d = b] = [...ident].map(MANA_OF);
  return `--b1:${a};--b2:${b};--b3:${d}`;
};
// A whole card, never a crop, in its real proportions (63 x 88). `ident` adds the colour frame.
function whole(src, w, { ident = '', qty = 0, alt = '' } = {}) {
  const h = Math.round((w * 88) / 63);
  return `<div class="sx-whole${ident ? ' ring' : ''}" style="width:${w}px;height:${h}px;${ident ? ringVars(ident) : ''}">${qty > 1 ? `<span class="sx-qty">×${qty}</span>` : ''}<img src="${src}" alt="${alt}"></div>`;
}
const sleeveFace = (s, w, h) =>
  `<div class="sx-sleeve-face" style="width:${w}px;height:${h}px;background:${s.bg};box-shadow:inset 0 0 0 2px ${s.border},inset 0 0 0 4px rgba(0,0,0,.35)"><span class="sx-emb" style="background:${s.accent};box-shadow:0 0 0 2px ${s.border}"></span></div>`;

const seg = (items, on = 0) =>
  `<span class="sx-seg">${items.map((t, i) => `<span class="${i === on ? 'on' : ''}">${t}</span>`).join('')}</span>`;
const search = (text, w = 0) =>
  `<span class="sx-search"${w ? ` style="width:${w}px"` : ''}>${ic(P.search, 13)}<span>${text}</span></span>`;
const searchBig = (text) => `<span class="sx-search big sx-grow">${ic(P.search, 16)}<span>${text}</span></span>`;
const sel = (text, w = 0) =>
  `<span class="sx-select"${w ? ` style="width:${w}px"` : ''}><span>${text}</span>${ic(P.chevDown, 13)}</span>`;
const btnP = (label, w = 0, icon = '') =>
  `<span class="sx-btn-p"${w ? ` style="width:${w}px"` : ''}>${icon}${label}</span>`;
const btnS = (label, w = 0, icon = '') =>
  `<span class="sx-btn-s"${w ? ` style="width:${w}px"` : ''}>${icon}${label}</span>`;
const chip = (label, cls = '') => `<span class="sx-chip ${cls}">${label}</span>`;
const pill = (label, cls = '') => `<span class="sx-pill ${cls}">${label}</span>`;
const toggle = (label, on) =>
  `<span class="sx-row sx-toggle-row">${label}<span class="sx-switch${on ? ' on' : ''}"><i></i></span></span>`;
const steps = (on) =>
  `<span class="sx-steps">${['Create a deck', 'Commander', 'Wizard'].map((t, i) => `<span class="${i === on ? 'on' : ''}"><i>${i + 1}</i>${t}</span>`).join('')}</span>`;
const kv = (k, v) => `<div class="sx-kv"><span>${k}</span><b>${v}</b></div>`;
const pipRow = (label, k, n, total) => {
  const pct = Math.round((n / total) * 100);
  return `<div class="sx-piprow"><span class="sx-pdot" style="background:${MANA[k]}"></span><span>${label}</span><span class="sx-track"><i style="width:${pct}%;background:${MANA[k]}"></i></span><b>${n} (${pct}%)</b></div>`;
};

function topBar(active) {
  const nav = [['Play', 'play'], ['Decks', 'decks'], ['Brawl', 'brawl'], ['Cards', 'cards']];
  const dots = ['#f5e6c8', '#4fa3d1', '#7c6f8a', '#d45d48', '#4fa36b'].map((c) => `<i style="background:${c}"></i>`).join('');
  return `<header class="sx-top"><span class="sx-logo" aria-hidden="true">${dots}</span><span class="sx-brand">ManaForge</span>
<nav class="sx-nav">${nav.map(([label, key]) => `<span class="${key === active ? 'on' : ''}">${label}</span>`).join('')}</nav>
<span class="sx-right"><span class="sx-sample">Sample data</span><span class="sx-user"><span class="sx-av ring">M</span><span><b>Mara</b><small>Planeswalker</small></span></span><span class="sx-iconbtn" title="Sign out">${ic(P.out, 16)}</span></span></header>`;
}
const root = (active, body, extra = '') =>
  `<div class="sx-root" style="height:${H}px">${topBar(active)}<main class="sx-main">${body}</main>${extra}</div>`;

// Trending commanders block, the same on the Wizard landing and the commander step.
// Each tile: the commander's art, a dark fade at the bottom, the name and deck count on the fade, the EDHREC rank
// in the corner. The live page's 4:3 art tile, with the fade the earlier board had.
function trendingBlock(count, tiles) {
  const tile = ([name, ident, art, decks], i) => `<div class="sx-tile"><img src="${art}" alt=""><span class="sx-tfade"></span><span class="sx-rank">#${i + 1}</span><span class="sx-tinfo"><b class="sx-tname">${name}</b><small>${decks}</small></span></div>`;
  return `<section class="sx-trend">
<div class="sx-row sx-between"><div class="sx-row"><h3 class="sx-h3">Trending commanders</h3><span class="sx-small sx-muted">on EDHREC</span></div>${seg(['Top trending', 'This month', 'Classic'], 0)}</div>
<div class="sx-tiles">${tiles.map(tile).join('')}</div>
${count ? `<div class="sx-more-wrap"><span class="sx-more-btn">+ See more · ${count}</span></div>` : ''}
</section>`;
}


// ---------- Home: find a table (pages/Lobby/Index.tsx) ----------
function home() {
  const tables = [
    { fmt: 'Commander', life: 40, name: 'Sunday Commander', status: 'Waiting', code: 'LOTU-7678', seats: [{ n: 'Mara' }, { n: 'Oloro', bot: true }], open: 2, limits: 'Max deck value $300', mine: true },
    { fmt: 'Brawl', life: 40, name: 'Brawl night', status: 'In match', code: 'URZA-4397', seats: [{ n: 'Kel' }, { n: 'Ivy' }], open: 0, mine: false },
    { fmt: 'Modern', life: 20, name: 'Modern gauntlet', status: 'Waiting', code: 'MANA-9507', seats: [{ n: 'Teo' }, { n: 'Rhun' }, { n: 'Ivy' }], open: 1, limits: 'Max deck value $300', mine: false },
    { fmt: 'Pauper', life: 20, name: 'Pauper queue', status: 'Waiting', code: 'SOLR-4254', seats: [{ n: 'Ivy' }], open: 1, mine: false },
    { fmt: 'Standard', life: 20, name: 'Standard practice', status: 'Waiting', code: 'KRU-1203', seats: [{ n: 'Rhun' }], open: 1, mine: false },
    { fmt: 'Casual', life: 20, name: 'Casual brew', status: 'Waiting', code: 'CAS-3381', seats: [{ n: 'Mara' }, { n: 'Oloro', bot: true }], open: 0, mine: true },
  ];
  const tableTile = (t) => {
    const seats = t.seats
      .map((s) => `<span class="sx-seatchip">${s.bot ? ic(P.bot, 13) : `<span class="sx-av sm">${s.n[0]}</span>`}${s.n}</span>`)
      .join('');
    const bots = t.seats.filter((s) => s.bot).length;
    return `<div class="sx-panel sx-tcard">
<div class="sx-row sx-between"><span class="sx-kick">${t.fmt} · ${t.life} life</span><span class="sx-status"><i class="sx-dot"></i>${t.status}</span></div>
<h3 class="sx-h3 clip">${t.name}</h3>
<div class="sx-row wrap">${seats}${t.open ? `<span class="sx-muted sx-small">+${t.open} open ${t.open === 1 ? 'seat' : 'seats'}</span>` : ''}</div>
${t.limits ? `<p class="sx-muted sx-small sx-row">${ic(P.scale, 13)}${t.limits}</p>` : ''}
<div class="sx-tfoot"><span class="sx-mono">${t.code}${bots ? ` · ${bots} ${bots === 1 ? 'bot' : 'bots'}` : ''}</span><span class="sx-row">${t.mine ? btnS('Close', 0, ic(P.archive, 13)) : ''}${btnS('Open table')}</span></div>
</div>`;
  };
  const featured = `<div class="sx-panel sx-feature">
<img class="sx-feature-art" src="${IMG.gishath}" alt="">
<div class="sx-feature-fade"></div>
<div class="sx-feature-body">
<span class="sx-kick">Continue with</span>
<div><h2 class="sx-h2">Gishath Ramp</h2>
<div class="sx-row">${pips('RGW')}<span class="sx-muted">Gishath, Sun’s Avatar</span></div></div>
<div class="sx-row">${btnP('Playtest', 128, ic(P.play, 13, true))}<span class="sx-link">Edit deck</span></div>
</div></div>`;
  const solo = `<div class="sx-panel sx-solo"><div class="sx-col"><h2 class="sx-h2">Solo Playtest</h2><div>${btnS('Start solo', 140)}</div></div>${SEAL}</div>`;
  return root('play', `
<div class="sx-row sx-between">
  <div class="sx-row"><h1 class="sx-h1">Find a table</h1><span class="sx-muted">6 open</span></div>
  <div class="sx-row">${btnS('Host a table', 150, ic(P.plus, 14))}${btnP('Play', 110, ic(P.play, 14, true))}</div>
</div>
<div class="sx-row">${seg(['Any', 'Commander', 'Brawl', 'Standard', 'Modern', 'Pauper', 'Casual'], 0)}${search('Name or code', 220)}<span class="sx-grow"></span>${toggle('Only my tables', false)}</div>
<div class="sx-banners">${featured}${solo}</div>
<span class="sx-section">Open tables</span>
<div class="sx-tables">${tables.map(tableTile).join('')}</div>`);
}

// ---------- Table waiting room (components/tabletop/TableReadyRoom.tsx) ----------
// A page of its own: no app bar. Header with the Lobby link, title, deck limits, invite, seats, the deck analysis
// (cover beside the stats, profile and four charts), then the footer with the host's actions.
function ready() {
  const icon = {
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
    open: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6',
    swords: 'M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2',
  };
  const seats = [
    { title: 'You', line: 'Bracket 3 · $142', deck: 'Gishath Ramp', kind: 'you' },
    { title: 'Oloro', line: 'Bracket 2 · $48', deck: 'Oloro Lifegain', kind: 'bot', sleeve: SLEEVES[2] },
    { title: 'Muldrotha', line: 'Bracket 4 · $260', deck: 'Muldrotha Value', kind: 'bot', sleeve: SLEEVES[5] },
    { title: 'Open seat', line: 'Waiting for a player', kind: 'open' },
  ];
  const deckSelect = (text) => `<span class="sx-select sx-block">${text}${ic(P.chevDown, 12)}</span>`;
  const seatRow = (s, i) => {
    const lead = s.kind === 'bot'
      ? `<span class="sx-seatsleeve">${sleeveFace(s.sleeve, 26, 36)}</span>`
      : `<span class="sx-seatico">${ic(s.kind === 'open' ? icon.open : icon.user, 18)}</span>`;
    const controls = s.kind === 'bot'
      ? `${sel('Medium', 96)}${deckSelect(s.deck)}<span class="sx-btn-s">Remove</span>`
      : s.kind === 'you'
        ? deckSelect(s.deck)
        : '<span class="sx-btn-s">Fill with bot</span>';
    return `<div class="sx-seatli${i === 0 ? ' first' : ''}">${lead}<div class="sx-col" style="flex:1;min-width:0;gap:2px"><b class="sx-seatname">${s.title}</b><small class="sx-muted sx-small">${s.line}</small></div><div class="sx-seatctl">${controls}</div></div>`;
  };

  const curve = [0, 5, 10, 15, 13, 10, 7, 4];
  const max = Math.max(...curve);
  const bars = curve
    .map((n, i) => `<span class="sx-bar"><em>${n}</em><i style="height:${Math.max(4, Math.round((n / max) * 100))}px"></i><small>${i === 7 ? '7+' : i}</small></span>`)
    .join('');
  const roleRows = [['Ramp', 10], ['Card Draw', 9], ['Targeted Removal', 6], ['Board Wipes', 2], ['Tutors', 1]]
    .map(([k, v]) => `<div class="sx-rrole"><span>${k}</span><b>${v}</b></div>`).join('');
  const pipRows = [['White', 'W', 9], ['Red', 'R', 12], ['Green', 'G', 21]]
    .map(([k, c, v]) => `<div class="sx-rrole"><span class="sx-row"><i class="sx-pdot" style="background:${MANA[c]}"></i>${k}</span><b>${v}</b></div>`).join('');
  const handRows = [['Lands in library', '36 / 100'], ['At least two lands', '91%'], ['At least three lands', '72%']]
    .map(([k, v]) => `<div class="sx-rrole"><span>${k}</span><b>${v}</b></div>`).join('');

  const cover = `<div class="sx-rcover">${whole(CARD.gishath, 154, { ident: 'RGW', alt: 'Gishath, Sun’s Avatar' })}
<div class="sx-col" style="gap:6px;margin-top:8px"><h2 class="sx-h2">Gishath Ramp</h2><span class="sx-muted">Gishath, Sun’s Avatar</span>${pips('RGW')}<span class="sx-muted sx-small">100 cards</span><span class="sx-link">Open deck settings</span></div></div>`;

  const analysis = `<div class="sx-ranalysis">
<dl class="sx-rstats"><div><span>Avg. mana value</span><b>3.8</b></div><div><span>Game Changers</span><b>2</b></div><div><span>Estimated bracket</span><b>III <small class="sx-muted sx-small">Upgraded</small></b></div></dl>
<div class="sx-rprofile"><span class="sx-kick">${ic('M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5', 12)} Deck profile</span><h3 class="sx-h4">Ramp into big threats</h3><p class="sx-muted sx-small">A green-red deck that spends its extra mana on large creatures.</p><div class="sx-row wrap">${chip('Fast · 6')}${chip('Good interaction')}${chip('MV 3.80')}</div></div>
<div class="sx-rcharts">
  <section class="sx-rsec"><h3 class="sx-h4">Mana curve</h3><p class="sx-muted sx-small">Nonland cards by mana value</p><div class="sx-bars sx-rcurve">${bars}</div></section>
  <section class="sx-rsec"><h3 class="sx-h4">Engine &amp; interaction</h3>${roleRows}</section>
  <section class="sx-rsec"><h3 class="sx-h4">Mana demand</h3><p class="sx-muted sx-small">Symbols in spell costs, not mana sources.</p>${pipRows}</section>
  <section class="sx-rsec"><h3 class="sx-h4">Opening hand</h3><p class="sx-muted sx-small">Seven random cards, before mulligans.</p>${handRows}</section>
</div></div>`;

  return `<div class="sx-root sx-rr" style="height:${H}px">
<header class="sx-rhead"><span class="sx-back">${ic(P.back, 14)} Lobby</span><span class="sx-muted">Commander</span></header>
<main class="sx-rmain">
  <div class="sx-col" style="gap:6px"><h1 class="sx-h1 sx-rtitle">Sunday Commander</h1><p class="sx-muted">Fill every seat with a friend or a bot, pick the decks, then ready up.</p><span class="sx-mono">Code: LOTU-7678</span></div>
  <section class="sx-bar2">${ic(P.scale, 16)}<div class="sx-col" style="flex:1;min-width:0;gap:2px"><b class="sx-h4">Brackets 2 to 4 · max $300</b><span class="sx-muted sx-small">Seats take decks within these limits. A deck outside them can be tuned to fit.</span></div><span class="sx-btn-s">Change</span></section>
  <section class="sx-bar2"><div class="sx-col" style="flex:1;min-width:14rem;gap:2px"><b class="sx-h4">Invite a friend</b><span class="sx-muted sx-small">Whoever opens this link takes the first open seat.</span></div><span class="sx-linkbox" style="flex:2;min-width:0">https://manaforge.app/join/LOTU-7678</span><span class="sx-btn-s">Copy link</span><span class="sx-btn-s">New link</span></section>
  <div class="sx-seatgrid">${seats.map(seatRow).join('')}</div>
  <section class="sx-rdeck">${cover}${analysis}</section>
</main>
<footer class="sx-rfoot"><span class="sx-muted">3 of 4 seats filled · every seat needs a player or a bot, and a deck</span><span class="sx-row"><span class="sx-btn-s">${ic(P.archive, 14)}Close table</span><span class="sx-btn-p">${ic(icon.swords, 14)}Ready up</span></span></footer>
</div>`;
}

// ---------- My decks (pages/Decks/Index.tsx) ----------
const DECKS = [
  { name: 'Gishath Ramp', cmd: 'Gishath, Sun’s Avatar', ident: 'RGW', cards: 100, legal: true, edited: '2h ago', bracket: 3, label: 'Upgraded', gc: 2, combos: 1, format: 'Commander', img: CARD.gishath, art: IMG.gishath },
  { name: 'Oloro Lifegain', cmd: 'Oloro, Ageless Ascetic', ident: 'WUB', cards: 100, legal: true, edited: '1d ago', bracket: 2, label: 'Core', gc: 0, combos: 0, format: 'Commander', img: CARD.oloro, art: IMG.oloro },
  { name: 'Muldrotha Value', cmd: 'Muldrotha, the Gravetide', ident: 'BGU', cards: 99, legal: false, edited: '3d ago', bracket: 4, label: 'Optimized', gc: 1, combos: 2, format: 'Commander', img: CARD.muldrotha, art: IMG.muldrotha },
  { name: 'Urza Artifacts', cmd: 'Urza, Lord High Artificer', ident: 'U', cards: 100, legal: true, edited: '5d ago', bracket: 2, label: 'Core', gc: 0, combos: 0, format: 'Commander', img: CARD.urza, art: IMG.urza },
  { name: 'Modern burn', cmd: 'Inferno Titan', ident: 'R', cards: 60, legal: true, edited: '1w ago', bracket: 2, label: 'Core', gc: 0, combos: 0, format: 'Modern', img: CARD.inferno, art: IMG.stomping },
  { name: 'Red pauper', cmd: 'Chain Lightning', ident: 'R', cards: 60, legal: true, edited: '2w ago', bracket: 1, label: 'Exhibition', gc: 0, combos: 0, format: 'Pauper', img: CARD.chain, art: IMG.mountain },
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const powerLine = (d) => `<span class="sx-power"><span class="sx-bars2">${ROMAN.map((_, i) => `<i class="${i < d.bracket ? (d.bracket >= 4 ? 'hot' : 'on') : ''}"></i>`).join('')}</span><span class="${d.bracket >= 4 ? 'sx-danger' : 'sx-gold'}">${ROMAN[d.bracket - 1]} · ${d.label}</span>${d.gc ? chip(`GC ${d.gc}`, 'gold') : ''}${d.combos ? chip(`${d.combos} combo${d.combos > 1 ? 's' : ''}`) : ''}</span>`;
const deckCard = (d) => `<div class="sx-panel sx-deck">
<img class="sx-deck-bg" src="${d.art}" alt="">
<div class="sx-deck-scrim"></div>
<div class="sx-deck-main">${whole(d.img, 76, { ident: d.ident, alt: d.cmd })}
<div class="sx-col sx-grow"><h3 class="sx-h3 clip">${d.name}</h3><span class="sx-muted sx-small clip">${d.cmd}</span>
<div class="sx-row">${pips(d.ident)}${chip(d.legal ? `${ic(P.check, 10)} ${d.cards}` : String(d.cards), d.legal ? 'ok' : '')}</div>
<span class="sx-small sx-muted">Edited ${d.edited}</span></div></div>
<div class="sx-deck-foot">${powerLine(d)}${chip(d.format)}<span class="sx-playbtn" title="Playtest" aria-label="Playtest">${ic(P.play, 12, true)}</span></div>
</div>`;

// Same order as Decks/Index.tsx: the tabs and search, the format pills with the count and sort, then the grid.
function decks() {
  const formats = ['all', ...new Set(DECKS.map((d) => d.format.toLowerCase()))];
  return root('decks', `
<div class="sx-row sx-between"><div class="sx-col"><h1 class="sx-h1">My decks</h1><span class="sx-muted">6 decks</span></div>
<div class="sx-row">${btnP('+ New deck', 120)}${btnS('Import list', 120)}</div></div>
<div class="sx-tabs"><span class="sx-tab on">My decks<i>6</i></span><span class="sx-tab">Community<i>12</i></span><span class="sx-grow"></span>${search('Search decks or commanders', 260)}</div>
<div class="sx-row sx-fmtrow">${formats.map((f, i) => `<span class="sx-fpill${i === 0 ? ' on' : ''}">${f === 'all' ? 'All' : f}</span>`).join('')}<span class="sx-grow"></span><span class="sx-small sx-faint">6 decks</span><span class="sx-sortsel"><b>Recently edited</b>${ic(P.chevDown, 12)}</span></div>
<div class="sx-decks">${DECKS.map(deckCard).join('')}</div>`);
}


// ---------- Deck editor (pages/Decks/Show.tsx, DeckAnalyticsPanel, DeckProfilePanel, DeckWizardPanel) ----------
// Same order as the page: the header, then a left column of stacked panels (commander, bracket, count, Deck Wizard,
// mana curve, roles, opening hand, deck profile, notes) and a right column (add a card, filters, card groups).
function deck() {
  const curve = [0, 5, 10, 15, 13, 10, 7, 4];
  const max = Math.max(...curve);
  const bars = curve
    .map((n, i) => `<span class="sx-bar"><em>${n}</em><i style="height:${Math.max(4, Math.round((n / max) * 100))}px"></i><small>${i === 7 ? '7+' : i}</small></span>`)
    .join('');

  // Role gauges: [label, count, band min, band max, status, colour]. Labels as DeckAnalyticsPanel names them.
  const ROLES = [
    ['Lands', 36, 36, 40, 'ok', '#8a8a92'],
    ['Ramp', 10, 8, 12, 'ok', '#6cc08f'],
    ['Card Draw', 5, 8, 12, 'warn', '#6ea8ff'],
    ['Targeted Removal', 3, 6, 10, 'danger', '#ef9a5b'],
    ['Board Wipes', 2, 1, 3, 'ok', '#ef7b86'],
    ['Tutors', 1, 0, 2, 'ok', '#9a86ff'],
  ];
  const roleRow = ([name, n, lo, hi, tone, colour]) => {
    const scale = Math.max(hi * 1.6, n, 1);
    const at = (v) => `${Math.min(100, (v / scale) * 100)}%`;
    return `<div class="sx-gauge2"><div class="sx-row sx-between"><span class="sx-row sx-ink"><i class="sx-gdot" style="background:${colour}"></i>${name}</span><span class="sx-row"><b class="${tone}">${n}</b><small class="sx-faint">${lo}–${hi}</small></span></div><span class="sx-gauge-track"><i class="band" style="left:${at(lo)};width:calc(${at(hi)} - ${at(lo)})"></i><i class="fill ${tone}" style="width:${at(n)}"></i></span></div>`;
  };

  const TYPE_ROWS = [['Creatures', 34], ['Planeswalkers', 0], ['Instants', 12], ['Sorceries', 8], ['Artifacts', 10], ['Enchantments', 0], ['Lands', 36]];
  const typeRow = ([name, n]) => `<div class="sx-trow${n ? '' : ' faint'}"><span>${name}</span><b>${n}</b></div>`;

  const header = `<header class="sx-dhead">
<div class="sx-col" style="gap:8px">
  <h1 class="sx-h1 sx-dtitle">Gishath Ramp</h1>
  <div class="sx-row sx-meta">${pips('RGW')}<span>by Mara</span><span class="sx-faint">·</span><span>commander</span><span class="sx-faint">·</span><span>100 cards</span></div>
  <div class="sx-row">${chip('<i class="sx-dot gold"></i>Bracket III · Upgraded')}${chip('GC 2', 'gold')}${chip('Legal commander', 'ok')}</div>
</div>
<div class="sx-row"><span class="sx-btn-s">${ic('M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2s-.5-2 1-2h2a4 4 0 0 0 4-4 9 9 0 0 0-9-10z', 14)}Sleeves &amp; playmat</span><span class="sx-btn-s sx-btn-danger">${ic(P.trash, 13)}Delete deck</span><span class="sx-btn-s">${ic(P.play, 13, true)}Playtest</span><span class="sx-btn-p">${ic('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 14)}Tune deck</span></div>
</header>`;

  // Commander: the whole card with its art glow, then name, colour identity, the strategy chips and the swap button.
  const showcase = `<section class="sx-showcase">
<div class="sx-showcard"><img class="sx-glow" src="${IMG.gishath}" alt="">${whole(CARD.gishath, 280, { ident: 'RGW', alt: 'Gishath, Sun’s Avatar' })}</div>
<div class="sx-row sx-between sx-showname"><h2 class="sx-showtitle">Gishath, Sun’s Avatar</h2>${pips('RGW')}</div>
<div class="sx-row wrap sx-mt">${chip('<b class="sx-kpk">Primary</b>Ramp', 'gold')}${chip('<b class="sx-kpk">Secondary</b>Big creatures')}</div>
<span class="sx-btn-s sx-block sx-mt">${ic('M7 7h13l-3-3M17 17H4l3 3', 13)}Change commander</span>
</section>`;

  const dl = [['Power score', '62 / 100'], ['Game Changers', '2'], ['Fast mana', '4'], ['Tutors', '1'], ['Two-card combos', '1'], ['Extra-turn cards', '0'], ['Mass land denial', '0']];
  const bracket = `<section class="sx-panel sx-col">
<div class="sx-row"><span class="sx-dot gold"></span><b class="sx-h4">Bracket III</b><span class="sx-muted">· Upgraded</span></div>
<p class="sx-muted sx-small sx-wrap">Two Game Changers and four fast mana sources.</p>
<div class="sx-tiers">${ROMAN.map((r, i) => `<div><i class="${i < 3 ? 'on' : ''}${i === 2 ? ' cur' : ''}"></i><span class="${i === 2 ? 'cur' : ''}">${r}</span></div>`).join('')}</div>
<p class="sx-muted sx-small sx-wrap"><span class="sx-ink">Plays like</span> a focused ramp deck with a few strong threats.</p>
<dl class="sx-dl">${dl.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
<p class="sx-faint sx-small">Measured against 100-card Commander</p>
</section>`;

  const countPanel = `<section class="sx-panel sx-col">
<div class="sx-row sx-between"><b class="sx-count-n">100 <small>/ 100</small></b><span class="sx-pill ok">Complete</span></div>
<div class="sx-progress"><i></i></div>
<div class="sx-tlist">${TYPE_ROWS.map(typeRow).join('')}</div>
</section>`;

  // Deck Wizard (commander decks): synergy, the five role goals, then bracket, lean and strategies.
  const goal = ([label, colour, v, lo, hi, pos]) => `<div class="sx-goal"><div class="sx-row sx-between"><span class="sx-row sx-ink"><i class="sx-gdot" style="background:${colour}"></i>${label}</span><span class="sx-row"><b class="sx-goalv">${v}</b><small class="sx-faint">${lo}–${hi}</small>${ic('M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z', 12)}</span></div><span class="sx-slide"><i style="width:${pos}%;background:${colour}"></i><em style="left:${pos}%"></em></span></div>`;
  const slider = (label, value, detail, pos, gradient) => `<div class="sx-goal"><div class="sx-row sx-between"><span class="sx-ink">${label}</span><span class="sx-small sx-ink">${value}${detail ? ` <span class="sx-faint">${detail}</span>` : ''}</span></div><span class="sx-slide"><i style="width:${pos}%;background:${gradient}"></i><em style="left:${pos}%"></em></span></div>`;
  const wizPanel = `<section class="sx-panel sx-col">
<div class="sx-row sx-between"><div class="sx-col" style="gap:2px"><h2 class="sx-h4 sx-row" style="gap:8px"><span style="color:#c4b5fd">${ic(P.wand, 14)}</span>Deck Wizard</h2><span class="sx-small sx-faint">Move a goal to preview swaps</span></div><span class="sx-switch"><i></i></span></div>
<div class="sx-goal"><div class="sx-row sx-between"><span class="sx-row sx-ink"><i class="sx-gdot" style="background:#a78bfa"></i>Synergy</span><span class="sx-row"><b class="sx-goalv">29</b><small class="sx-faint">· 74% from EDHREC</small></span></div><span class="sx-slide"><i style="width:58%;background:linear-gradient(90deg,#8b5cf6,#f0abfc)"></i></span></div>
${goal(['Lands', '#8a8a92', 36, 36, 40, 48])}
${goal(['Ramp', '#6cc08f', 10, 8, 12, 42])}
${goal(['Card draw', '#6ea8ff', 5, 8, 12, 35])}
${goal(['Removal', '#ef9a5b', 3, 6, 10, 30])}
${goal(['Board wipes', '#ef7b86', 2, 1, 3, 22])}
<div class="sx-col" style="gap:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.08)">
${slider('Bracket', 'Bracket 3', 'Upgraded', 60, 'linear-gradient(90deg,#2dd4bf,#60a5fa,#a855f7,#f97316)')}
<p class="sx-small sx-faint sx-wrap">2 Game Changers in deck · bracket 3 allows 3</p>
${slider('Wizard lean', 'Balanced', '', 50, 'linear-gradient(90deg,#94a3b8,#c4b5fd)')}
<div class="sx-col" style="gap:8px"><span class="sx-ink">Strategies</span><div class="sx-row wrap">${['Ramp', 'Big creatures', 'Counters', 'Card advantage'].map((t, i) => `<span class="sx-stratchip${i < 2 ? ' on' : ''}">${t}</span>`).join('')}</div></div>
</div>
</section>`;

  const curvePanel = `<section class="sx-panel sx-col"><div class="sx-row sx-between"><h3 class="sx-sectitle">Mana curve</h3><span class="sx-small sx-faint">avg 3.80</span></div><div class="sx-bars">${bars}</div></section>`;

  const rolesPanel = `<section class="sx-panel sx-col"><div><h3 class="sx-sectitle">Deck roles</h3><p class="sx-small sx-faint">Shaded band is the usual range. Click to filter.</p></div>${ROLES.map(roleRow).join('')}</section>`;

  const handPanel = `<section class="sx-panel sx-col">
<div class="sx-row sx-between"><h3 class="sx-sectitle">Opening hand</h3><span class="sx-small sx-faint">100 cards</span></div>
<div class="sx-hand3"><div class="sx-htile gold"><span>2+ Lands</span><b>92.3%</b></div><div class="sx-htile purple"><span>3+ Lands</span><b>66.8%</b></div><div class="sx-htile gold"><span>Turn 1–2 Play</span><b>74.1%</b></div></div>
<div class="sx-col" style="gap:8px;padding-top:12px;border-top:1px solid rgba(255,255,255,.08)"><div class="sx-row sx-between"><h3 class="sx-sectitle">Mana pips</h3><span class="sx-small sx-faint">42 total</span></div>${pipRow('White', 'W', 9, 42)}${pipRow('Red', 'R', 12, 42)}${pipRow('Green', 'G', 21, 42)}</div>
</section>`;

  const themeRow = ([label, pct, detail]) => `<div class="sx-theme"><div class="sx-row sx-between"><span class="sx-ink">${label}</span><small class="sx-faint">${detail}</small></div><span class="sx-slide"><i style="width:${pct}%;background:#f2c46d"></i></span></div>`;
  const profilePanel = `<section class="sx-panel sx-col">
<span class="sx-kick">${ic('M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5', 12)} Deck profile</span>
<h3 class="sx-h3">Ramp into big threats</h3>
<p class="sx-muted sx-small sx-wrap">A green-red deck that spends its extra mana on large creatures.</p>
<div class="sx-row wrap">${chip('Fast · 6')}${chip('Good interaction')}${chip('MV 3.80')}</div>
<h3 class="sx-sectitle">Plan</h3>
${themeRow(['Ramp', 80, '7 payoffs · 3 enablers'])}
${themeRow(['Big creatures', 55, '5 payoffs · 2 enablers'])}
<h3 class="sx-sectitle">Worth a look</h3>
<div class="sx-tip warn">Only two ways to draw cards</div>
<div class="sx-tip danger">Two colours need more sources</div>
</section>`;

  const notesPanel = `<section class="sx-panel sx-col">
<div class="sx-row sx-between"><h3 class="sx-sectitle">Notes &amp; combos</h3><span class="sx-small sx-faint">1 combos · 2 notes</span></div>
<div class="sx-col" style="gap:12px;padding-top:12px;border-top:1px solid rgba(255,255,255,.08)">
  <div class="sx-col" style="gap:6px"><div class="sx-row sx-between"><span class="sx-label2">Game Changers (2)</span><span class="sx-purple">Fast Mana: 4</span></div><div class="sx-row wrap"><span class="sx-gcchip">Sample card A</span><span class="sx-gcchip">Sample card B</span></div></div>
  <div class="sx-col" style="gap:6px"><span class="sx-label2">Combos (1 complete · 1 near)</span>
    <div class="sx-combo"><div class="sx-row sx-between"><b>Sample combo</b><span class="sx-danger">Complete</span></div><span class="sx-small sx-muted">Card A + Card B</span></div>
    <div class="sx-combo near"><div class="sx-row sx-between"><b>Sample near combo</b><span class="sx-amber">1 away</span></div><span class="sx-small sx-muted">Have: Card C · Missing: Card D</span></div>
  </div>
  <div class="sx-col" style="gap:6px"><span class="sx-label2">Tuning Tips</span><div class="sx-tip warn">Light on card draw</div><div class="sx-tip danger">Only three removal spells</div></div>
</div>
</section>`;

  // Right column: add a card, the filter bar, then the cards grouped by type. Six cards fit a row at 154px.
  const addBar = `<div class="sx-row"><span class="sx-search sx-grow sx-addfield">${ic(P.plus, 14)}<span>Add a card by name, e.g. Sol Ring</span></span>${sel('To mainboard', 170)}${btnP('Find', 90)}</div>`;
  const toolbar = `<div class="sx-row">
<span class="sx-labelsel"><span class="sx-kicker-mini">Type</span><b>All</b>${ic(P.chevDown, 12)}</span>
<span class="sx-search sx-grow">${ic(P.search, 14)}<span>Search this deck, e.g. draw a card</span></span>
<span class="sx-labelsel"><span class="sx-kicker-mini">Sort</span><b>Mana value</b>${ic(P.chevDown, 12)}</span>
${seg(['Cards', 'Curve', 'List'], 0)}</div>`;

  const GROUPS = [
    { name: 'Commander', total: 1, avg: '7.0', cards: [[CARD.gishath, 1, 'Gishath, Sun’s Avatar', 'RGW', 'Mana value 7']] },
    { name: 'Creatures', total: 34, avg: '3.4', cards: [[CARD.serra, 1, 'Serra Angel', 'W', 'Mana value 5'], [CARD.hero, 1, 'Hero of Bladehold', 'W', 'Mana value 4'], [CARD.mull, 1, 'Mulldrifter', 'U', 'Mana value 5'], [CARD.guide, 1, 'Goblin Guide', 'R', 'Mana value 1'], [CARD.bears, 1, 'Grizzly Bears', 'G', 'Mana value 2'], [CARD.thrun, 1, 'Thrun, the Last Troll', 'G', 'Mana value 4']] },
    { name: 'Instants', total: 12, avg: '1.5', cards: [[CARD.bolt, 4, 'Lightning Bolt', 'R', 'Mana value 1']] },
    { name: 'Sorceries', total: 8, avg: '2.5', cards: [[CARD.chain, 4, 'Chain Lightning', 'R', 'Mana value 1'], [CARD.confluence, 4, 'Fiery Confluence', 'R', 'Mana value 4']] },
    { name: 'Artifacts', total: 10, avg: '1.2', cards: [[CARD.solring, 1, 'Sol Ring', '', 'Mana value 1'], [CARD.bonesplitter, 2, 'Bonesplitter', '', 'Mana value 1']] },
    { name: 'Lands', total: 36, avg: '0.0', cards: [[CARD.mountain, 14, 'Mountain', '', 'Land'], [CARD.forest, 12, 'Forest', '', 'Land'], [CARD.stomping, 1, 'Stomping Ground', '', 'Land']] },
  ];
  const groupBlock = (g) => `<div class="sx-gblock"><div class="sx-ghead"><span class="sx-chev">${ic(P.chevDown, 16)}</span><b>${g.name}</b><span class="sx-small sx-faint">${g.total} · avg MV ${g.avg}</span></div><div class="sx-dgrid">${g.cards.map(([src, q, alt, id, mv]) => `<div class="sx-dcard">${whole(src, 154, { qty: q, alt, ident: id })}<b class="sx-dname">${alt}</b><small class="sx-dmv">${mv}</small></div>`).join('')}</div></div>`;

  return root('decks', `${header}
<div class="sx-dcols">
<aside class="sx-aside">${showcase}${bracket}${countPanel}${wizPanel}${curvePanel}${rolesPanel}${handPanel}${profilePanel}${notesPanel}</aside>
<section class="sx-dright">${addBar}${toolbar}<div class="sx-glist">${GROUPS.map(groupBlock).join('')}</div></section>
</div>`);
}

// ---------- Create a deck, step 0 (pages/Decks/Wizard.tsx) ----------
// Same order as the live page: the back link, the format tabs, the title, the two choices, then trending commanders.
const WIZ_FORMATS = [['Commander', '100'], ['Standard', '60'], ['Pioneer', '60'], ['Modern', '60'], ['Pauper', '60'], ['Casual', '60']];
const formatRow = () => `<div class="sx-row sx-wfmt-row"><span class="sx-caps">Format</span>${WIZ_FORMATS.map(([label, size], i) => `<span class="sx-wfmt${i === 0 ? ' on' : ''}">${label}<small>${size}</small></span>`).join('')}</div>`;
const backPill = (label) => `<span class="sx-backpill">${ic(P.back, 13)}${label}</span>`;

function wizard() {
  const blank = [[P.wand, 'Choose a commander', 'Pick a legendary creature and let the Wizard fill the 99'], [null, 'Paste a list', 'Moxfield, Archidekt or MTGGoldfish text'], [null, 'Browse the card catalog', 'Search every card']];
  const fan = [CARD.gishath, CARD.oloro, CARD.muldrotha];
  return root('decks', `
<div class="sx-wtop">${backPill('My Decks')}</div>
${formatRow()}
<div class="sx-col sx-head"><h1 class="sx-h1">Create a deck</h1><span class="sx-muted">Let the Wizard build a full 100 around a commander, or start from a blank list.</span></div>
<div class="sx-split">
  <div class="sx-panel sx-recommend">
    ${fan.map((src, i) => `<div class="sx-fan-card" style="left:calc(50% - 84px + ${(i - 1) * 96}px);transform:rotate(${(i - 1) * 4}deg) translateY(${i === 1 ? -6 : 6}px)"><img src="${src}" alt=""></div>`).join('')}
    <div class="sx-fade"></div>
    <div class="sx-rec-body"><span class="sx-kick">Recommended</span><h2 class="sx-h2">Build with the Wizard</h2>
    <p class="sx-muted sx-wide">Pick a commander and set a short brief. You get all 100 cards with the reason each one is in, a bracket check and a mana base, from what thousands of real decks run.</p>
    <div>${btnP('Start the Wizard', 170, ic(P.wand, 14))}</div></div>
  </div>
  <div class="sx-panel sx-col">
    <h2 class="sx-h2">Start blank</h2><p class="sx-muted sx-small">Build it yourself, with the Wizard alongside to suggest cards.</p>
    ${blank.map(([d, t, s]) => `<div class="sx-listrow"><span class="sx-ring-i">${d ? ic(d, 16) : ic(P.chevRight, 16)}</span><span class="sx-col sx-grow"><b>${t}</b><small class="sx-muted sx-small">${s}</small></span>${ic(P.chevRight, 14)}</div>`).join('')}
  </div>
</div>
${trendingBlock(5, TREND.slice(0, 5))}`);
}

// ---------- Who leads the deck, step 1 (pages/Decks/Wizard.tsx, step 1) ----------
// The top row holds the back link and the three-step indicator. Trending commanders show until text is typed;
// then a divided result list replaces them (wizardCmdSearch).
const wizSteps = (on, enabled) => `<span class="sx-wpills">${[['Commander', 1], ['Wizard', 2], ['Your deck', 3]].map(([label, n]) => `<span class="${n === on ? 'on' : ''}${enabled(n) ? '' : ' off'}"><i>${n}</i>${label}</span>`).join('')}</span>`;

function wizardCmd() {
  return root('decks', `
<div class="sx-wtop">${backPill('Create a deck')}${wizSteps(1, (n) => n === 1)}</div>
<div class="sx-col sx-head"><h1 class="sx-h1">Who leads the deck?</h1><span class="sx-muted">Search any legendary creature in the catalog.</span></div>
<div class="sx-bigsearch">${ic(P.search, 16)}<span>Commander name…</span></div>
${trendingBlock(30, TREND.slice(0, 10))}`);
}

// The same step with a search typed: the results replace the trending commanders.
function wizardCmdSearch() {
  const resultRow = ([name, idents, src]) => `<div class="sx-result"><img src="${src}" alt=""><span class="sx-col sx-grow" style="gap:2px"><b>${name}</b><small>Legendary Creature</small></span>${pips(idents)}${ic(P.chevRight, 14)}</div>`;
  const rows = [['Oloro, Ageless Ascetic', 'WUB', IMG.oloro], ['Urza, Lord High Artificer', 'U', IMG.urza]];
  return root('decks', `
<div class="sx-wtop">${backPill('Create a deck')}${wizSteps(1, (n) => n === 1)}</div>
<div class="sx-col sx-head"><h1 class="sx-h1">Who leads the deck?</h1><span class="sx-muted">Search any legendary creature in the catalog.</span></div>
<div class="sx-bigsearch"><span style="display:inline-flex">${ic(P.search, 16)}</span><span style="color:#fff">lo</span></div>
<div class="sx-results">${rows.map(resultRow).join('')}</div>`);
}

// ---------- Profile (pages/Profile/Edit.tsx) ----------
// Same order as the live page: a preview on the left; on the right, stacked full width, Account, Card art,
// Sleeves and Playmats.
function profile() {
  const mat = PLAYMATS[5];
  const field = (label, value) => `<div class="sx-field"><span>${label}</span><b>${value}</b></div>`;
  const avatarOpt = (n, i) => `<span class="sx-avopt${i === 0 ? ' on' : ''}"><i>${n[0]}</i><small>${n}</small></span>`;
  const swatch = (c, i) => `<span class="sx-swatch${i === 0 ? ' on' : ''}" style="background:${c}"></span>`;
  const sleeveTile = (s, i) => `<div class="sx-sleeve${i === 0 ? ' on' : ''}">${sleeveFace(s, 96, 134)}<b>${s.name}</b><small>${s.sub}</small>${i === 0 ? `<span class="sx-check">${ic(P.check, 12)}</span>` : ''}</div>`;
  const matTile = (m, i) => `<div class="sx-mat${i === 5 ? ' on' : ''}" style="background:${m.base};color:${m.ink}"><b>${m.name}</b><small>${m.sub}</small>${i === 5 ? `<span class="sx-check">${ic(P.check, 12)}</span>` : ''}</div>`;

  const preview = `<section class="sx-panel sx-col">
  <span class="sx-label">Preview</span>
  <div class="sx-matshow" style="background:${mat.base};color:${mat.ink}"><span class="sx-matring"></span>
    <div class="sx-matrow"><span class="sx-bigav">M</span><div class="sx-col" style="gap:6px"><b class="sx-h4">Mara</b>${pill('Planeswalker')}</div></div>
    <div class="sx-matfoot"><div class="sx-col" style="gap:2px"><span class="sx-small" style="opacity:.8">Playmat</span><b>${mat.name}</b></div><div class="sx-slvsmall">${sleeveFace(SLEEVES[0], 96, 134)}</div></div>
  </div>
  <span class="sx-btn-p sx-block">Save changes</span>
</section>`;

  const account = `<section class="sx-panel sx-col"><h2 class="sx-h4">Account</h2>
  <div class="sx-fields">${field('Name', 'Mara')}${field('Title', 'Planeswalker')}</div>
  <div class="sx-col" style="gap:8px"><span class="sx-small sx-muted">Avatar</span><div class="sx-avgrid">${AVATARS.map(avatarOpt).join('')}</div></div>
  <div class="sx-col" style="gap:8px"><span class="sx-small sx-muted">Avatar colour</span><div class="sx-swatches">${AVATAR_COLORS.map(swatch).join('')}</div></div>
</section>`;

  const artPanel = `<section class="sx-panel sx-col"><h2 class="sx-h4">Card art</h2><span class="sx-small sx-muted">How cards look in the catalogue, in decks and on the table.</span>
  <div class="sx-optgrid">
    <div class="sx-optrow on"><span class="sx-thumb">${whole(CARD.serra, 58, { ident: 'W' })}</span><div><b>Full Art Original</b><small>The official card image, whole, as printed.</small></div><span class="sx-check">${ic(P.check, 12)}</span></div>
    <div class="sx-optrow"><span class="sx-thumb art"><img src="${IMG.serra}" alt=""></span><div><b>Borderless proxy</b><small>Edge-to-edge art with the text over a dark gradient.</small></div></div>
  </div>
  <div class="sx-motion"><span class="sx-label2">Card motion</span><span class="sx-small sx-muted">Saved on this browser. Off keeps drag and tap controls without tilt.</span>${sel('Full', 120)}</div>
</section>`;

  const sleeves = `<section class="sx-panel sx-col"><h2 class="sx-h4">Sleeves</h2><div class="sx-sleeves">${SLEEVES.map(sleeveTile).join('')}</div></section>`;
  const playmats = `<section class="sx-panel sx-col"><h2 class="sx-h4">Playmats</h2><div class="sx-matgrid">${PLAYMATS.map(matTile).join('')}</div></section>`;

  return root('', `<div class="sx-row sx-between"><div class="sx-col"><h1 class="sx-h1">Profile</h1><span class="sx-muted">Your name, avatar, and the sleeves and playmat you play with.</span></div></div>
<div class="sx-prof">
${preview}
<div class="sx-col sx-pcol">${account}${artPanel}${sleeves}${playmats}</div>
</div>`);
}

// ---------- Cards (pages/Cards/Index.tsx): the grid, with the card inspector open over it ----------
function cards() {
  const results = [
    ['Serra Angel', CARD.serra], ['Hero of Bladehold', CARD.hero], ['Mulldrifter', CARD.mull], ['Goblin Guide', CARD.guide], ['Gishath, Sun’s Avatar', CARD.gishath], ['Oloro, Ageless Ascetic', CARD.oloro],
    ['Muldrotha, the Gravetide', CARD.muldrotha], ['Urza, Lord High Artificer', CARD.urza], ['Grizzly Bears', CARD.bears], ['Lightning Bolt', CARD.bolt], ['Chain Lightning', CARD.chain], ['Inferno Titan', CARD.inferno],
  ];
  const quick = ['Commanders', 'Mythic dragons', 'Cheap instants', 'Mana rocks', 'Dual lands', 'Planeswalkers'];
  const modal = `<div class="sx-scrim"></div>
<div class="sx-modal">
  <span class="sx-close">${ic(P.close, 14)}</span>
  <div class="sx-modal-art">${whole(CARD.inferno, 310, { ident: 'R', alt: 'Inferno Titan' })}</div>
  <div class="sx-col sx-modal-info">
    <div class="sx-col" style="gap:8px">
      <span class="sx-small sx-gold caps">Sample Set (SMP) · #140 · Mythic</span>
      <div class="sx-row sx-between"><h2 class="sx-h2">Inferno Titan</h2>${chip('{4}{R}{R}')}</div>
      <div class="sx-row sx-between"><span class="sx-muted">Creature — Giant</span>${pill('6 / 6')}</div>
    </div>
    <p class="sx-oracle">Whenever Inferno Titan enters the battlefield or attacks, it deals 1 damage divided as you choose among one, two, or three targets.<br><br>{R}: Inferno Titan gets +1/+0 until end of turn.</p>
    <span class="sx-small sx-muted">Illustrated by Sample Artist</span>
    <div class="sx-row sx-between sx-finish"><span class="sx-small sx-muted">Finish:</span>${sel('Standard', 170)}</div>
  </div>
</div>`;
  return root('cards', `
<div class="sx-row sx-between"><div class="sx-col"><h1 class="sx-h1">Cards</h1><span class="sx-muted">Every Magic card, searchable by name, type, color, rarity and cost.</span></div>
<div class="sx-row">${seg(['Proxy frame', 'Full card'], 1)}${sel('Finish: Standard', 190)}</div></div>
<div class="sx-row">${searchBig('Sol Ring, Atraxa, c:ur t:instant…')}${btnP('Search', 110)}</div>
<div class="sx-row wrap">${quick.map((q, i) => chip(q, i === 0 ? 'on' : '')).join('')}</div>
<div class="sx-cardgrid">${results.map(([n, src]) => whole(src, 184, { ident: identOf(n), alt: n })).join('')}</div>`, modal);
}

// ---------- Brawl (pages/Brawl/Index.tsx) ----------
// Same order as the live page, every section full width: the stats, Open packs, the Pool, then Build a deck.
function brawl() {
  const packs = [
    ['Pack 2', [CARD.gishath, CARD.oloro, CARD.muldrotha, CARD.urza, CARD.solring, CARD.bonesplitter, CARD.thrun, CARD.forest]],
    ['Pack 1', [CARD.serra, CARD.hero, CARD.mull, CARD.guide, CARD.bears, CARD.bolt, CARD.chain, CARD.stomping]],
  ];
  const pool = [
    ['Serra Angel', CARD.serra, 2], ['Hero of Bladehold', CARD.hero, 1], ['Mulldrifter', CARD.mull, 1], ['Goblin Guide', CARD.guide, 1],
    ['Grizzly Bears', CARD.bears, 3], ['Lightning Bolt', CARD.bolt, 2], ['Chain Lightning', CARD.chain, 1], ['Inferno Titan', CARD.inferno, 1],
    ['Fiery Confluence', CARD.confluence, 1], ['Sol Ring', CARD.solring, 1], ['Bonesplitter', CARD.bonesplitter, 2], ['Thrun, the Last Troll', CARD.thrun, 1],
    ['Gishath, Sun’s Avatar', CARD.gishath, 1], ['Oloro, Ageless Ascetic', CARD.oloro, 1],
  ];
  const field = (label, value) => `<div class="sx-field"><span>${label}</span><b>${value}</b></div>`;
  const packBlock = ([label, cards]) => `<div class="sx-col" style="gap:6px"><span class="sx-small sx-muted">${label}</span><div class="sx-packrow">${cards.map((src) => whole(src, 72)).join('')}</div></div>`;
  return root('brawl', `
<div class="sx-col"><h1 class="sx-h1">Brawl</h1>
<p class="sx-muted sx-wide">Open booster packs from Standard sets, then build a 99-card deck and a legendary commander from what you pulled. Basic lands are free, so they fill whatever the packs did not give you.</p></div>
<div class="sx-stats3 wide"><div><span>Packs opened</span><b>6</b></div><div><span>Cards in pool</span><b>19</b></div><div><span>Possible commanders</span><b>3</b></div></div>
<section class="sx-panel sx-col"><h2 class="sx-h4">Open packs</h2>
  <div class="sx-row">${btnP('Open a pack', 150)}${btnS('Open 6 packs', 150)}</div>
  ${packs.map(packBlock).join('')}
</section>
<section class="sx-panel sx-col sx-pool-panel"><h2 class="sx-h4">Pool</h2>
  <div class="sx-poolgrid">${pool.map(([n, src, c]) => whole(src, 104, { qty: c, alt: n, ident: identOf(n) })).join('')}</div>
</section>
<section class="sx-panel sx-col"><h2 class="sx-h4">Build a deck</h2>
  <span class="sx-muted sx-small">3 legendary creatures in your pool can command a deck.</span>
  <div class="sx-fields">${field('Deck name', 'Brawl deck')}${field('Commander', 'Choose for me')}</div>
  <div class="sx-row">${btnP('Build deck', 150)}${btnS('Play against a bot', 180)}</div>
</section>`);
}

const BOARDS = [
  // file, title, screen, height
  ['Home.dc.html', 'Home — find a table', home, 900],
  ['Ready.dc.html', 'Table waiting room', ready, READY_H],
  ['Decks.dc.html', 'My decks', decks, 900],
  ['Deck.dc.html', 'Deck editor', deck, DECK_H],
  ['Wizard.dc.html', 'New deck — create a deck', wizard, 940],
  ['WizardCmd.dc.html', 'New deck — who leads the deck?', wizardCmd, 940],
  ['Profile.dc.html', 'Profile', profile, 1900],
  ['Cards.dc.html', 'Card catalogue', cards, 900],
  ['Brawl.dc.html', 'Brawl', brawl, 1240],
  ['WizardCmdSearch.dc.html', 'New deck — searching a commander', wizardCmdSearch, 560],
];

// Canvas placement: two columns, each row as tall as its tallest board, 100px between rows.
const ROW_HOME = 4080;
const ROW_DECKS = ROW_HOME + Math.max(900, READY_H) + 100;
const ROW_WIZARD = ROW_DECKS + Math.max(900, DECK_H) + 100;
const ROW_PROFILE = ROW_WIZARD + 940 + 100;
const ROW_BRAWL = ROW_PROFILE + 1900 + 100;
const LAYOUT = {
  'Home.dc.html': [0, ROW_HOME], 'Ready.dc.html': [1520, ROW_HOME],
  'Decks.dc.html': [0, ROW_DECKS], 'Deck.dc.html': [1520, ROW_DECKS],
  'Wizard.dc.html': [0, ROW_WIZARD], 'WizardCmd.dc.html': [1520, ROW_WIZARD],
  'Profile.dc.html': [0, ROW_PROFILE], 'Cards.dc.html': [1520, ROW_PROFILE],
  'Brawl.dc.html': [0, ROW_BRAWL], 'WizardCmdSearch.dc.html': [1520, ROW_BRAWL],
};


export function renderScreens() {
  return BOARDS.map(([file, title, screen, h]) => {
    H = h;
    const body = screen();
    return [file, page(title, body, 'serra', W, h, { style: SCREEN_CSS, state: '', method: '', vals: '' })];
  });
}

export const SCREEN_CSS = `
.sx-root{position:relative;width:${W}px;overflow:hidden;color:#fff;font-family:Inter,system-ui,sans-serif;background:radial-gradient(110% 62% at 50% -4%,rgba(79,163,255,.2),rgba(79,163,255,0) 62%),radial-gradient(110% 62% at 50% 104%,rgba(255,90,61,.2),rgba(255,90,61,0) 62%),radial-gradient(ellipse at 50% 50%,#1b1f33 0%,#0d0f1a 70%,#07080d 100%)}
.sx-top{position:absolute;left:0;right:0;top:0;height:64px;display:flex;align-items:center;gap:28px;padding:0 32px;background:rgba(7,8,13,.9);box-shadow:inset 0 -1px 0 rgba(255,255,255,.08);z-index:5}
.sx-logo{display:flex;gap:3px}.sx-logo i{width:8px;height:8px;border-radius:4px;box-shadow:0 0 0 1px rgba(0,0,0,.5)}
.sx-brand{font:600 16px/1 Spectral,Georgia,serif;letter-spacing:.18em;text-transform:uppercase}
.sx-nav{display:flex;height:64px;align-items:stretch;gap:6px}
.sx-nav span{display:flex;align-items:center;padding:0 12px;font:500 15px/1 Inter;color:#b9bccb;position:relative}
.sx-nav span.on{color:#fff}
.sx-nav span.on::after{content:'';position:absolute;left:12px;right:12px;bottom:0;height:2px;border-radius:2px;background:#f2c46d}
.sx-right{margin-left:auto;display:flex;align-items:center;gap:12px}
.sx-sample{font:600 11px/22px Inter;letter-spacing:.08em;text-transform:uppercase;color:#8f93a6;padding:0 10px;border-radius:11px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}
.sx-user{display:flex;align-items:center;gap:10px;padding:4px 14px 4px 4px;border-radius:999px;background:rgba(9,10,16,.8);box-shadow:0 0 0 1px rgba(255,255,255,.1)}
.sx-user b{display:block;font:500 13px/16px Inter}.sx-user small{display:block;font:400 11px/14px Inter;color:#8f93a6}
.sx-iconbtn{width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#8f93a6}
.sx-main{position:absolute;left:0;right:0;top:64px;bottom:0;padding:24px 48px;display:flex;flex-direction:column;gap:16px;overflow:hidden}
.sx-row{display:flex;align-items:center;gap:12px;white-space:nowrap}
.sx-row.wrap{white-space:normal;flex-wrap:wrap}
.sx-col{display:flex;flex-direction:column;gap:10px;min-width:0}
.sx-between{justify-content:space-between}
.sx-end{justify-content:flex-end}
.sx-grow{flex:1;min-width:0}
.sx-block{width:100%;box-sizing:border-box;display:flex}
.clip{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.caps{text-transform:uppercase;letter-spacing:.06em}
.sx-h1{margin:0;font:600 36px/40px Spectral,Georgia,serif;white-space:nowrap}
.sx-h1.lg{font-size:44px;line-height:48px}
.sx-deckname{font-size:40px;line-height:44px}
.sx-h2{margin:0;font:600 30px/34px Spectral,Georgia,serif}
.sx-h3{margin:0;font:600 21px/25px Spectral,Georgia,serif}
.sx-h4{margin:0;font:600 17px/21px Spectral,Georgia,serif}
.sx-muted{color:#b9bccb;font:400 13px/18px Inter}
.sx-small{font-size:12px;line-height:16px}
.sx-wide{max-width:900px;white-space:normal;line-height:19px}
.sx-label{font:600 11px/14px Inter;letter-spacing:.12em;text-transform:uppercase;color:#8f93a6}
.sx-label2{font:600 12px/16px Inter;color:#d6d8e3}
.sx-section{font:600 11px/14px Inter;letter-spacing:.12em;text-transform:uppercase;color:#8f93a6}
.sx-kick{font:600 11px/14px Inter;letter-spacing:.12em;text-transform:uppercase;color:#f2c46d}
.sx-gold{color:#f2c46d;font:600 12px/16px Inter}
.sx-danger{color:#ff8a9b;font:600 12px/16px Inter}
.sx-mono{font-family:'JetBrains Mono',ui-monospace,Consolas,monospace;font-size:12px;color:#8f93a6}
.sx-back{display:inline-flex;align-items:center;gap:6px;color:#b9bccb;font:500 14px/1 Inter;white-space:nowrap}
.sx-chip{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 11px;border-radius:13px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);font:500 12.5px/26px Inter;color:#d6d8e3;white-space:nowrap}
.sx-chip.on,.sx-chip.gold{background:rgba(242,196,109,.12);box-shadow:inset 0 0 0 1px #f2c46d;color:#ffe2a3}
.sx-chip.ok{background:rgba(108,192,143,.12);box-shadow:inset 0 0 0 1px rgba(108,192,143,.6);color:#9be3bd}
.sx-chip.mono{font-family:'JetBrains Mono',ui-monospace,Consolas,monospace;font-size:12px}
.sx-pill{display:inline-flex;align-items:center;height:24px;padding:0 10px;border-radius:12px;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);font:600 12px/24px Inter;color:#d6d8e3;white-space:nowrap}
.sx-pill.ok{background:rgba(108,192,143,.12);box-shadow:inset 0 0 0 1px rgba(108,192,143,.6);color:#9be3bd}
.sx-pill.warn{background:rgba(242,196,109,.12);box-shadow:inset 0 0 0 1px rgba(242,196,109,.6);color:#ffe2a3}
.sx-pill.danger{background:rgba(255,77,106,.12);box-shadow:inset 0 0 0 1px rgba(255,77,106,.6);color:#ffb3bf}
.sx-btn-p{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;padding:0 18px;box-sizing:border-box;border-radius:11px;background:#f2c46d;color:#1f1505;font:700 14px/1 Inter;box-shadow:inset 0 0 0 1px rgba(255,255,255,.35),0 0 0 1px #7a5a1c,0 10px 22px rgba(0,0,0,.55);white-space:nowrap}
.sx-btn-s{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;padding:0 16px;box-sizing:border-box;border-radius:11px;background:rgba(20,22,32,.9);color:#fff;font:600 14px/1 Inter;box-shadow:inset 0 0 0 1px rgba(255,255,255,.18);white-space:nowrap}
.sx-link{color:#ffe2a3;font:600 14px/40px Inter;white-space:nowrap}
.sx-seg{display:inline-flex;padding:3px;border-radius:999px;background:rgba(9,10,16,.8);box-shadow:0 0 0 1px rgba(255,255,255,.1);gap:2px;white-space:nowrap}
.sx-seg span{display:inline-flex;align-items:center;height:28px;padding:0 13px;border-radius:999px;font:500 13px/28px Inter;color:#b9bccb}
.sx-seg span.on{background:#232a3d;color:#fff}
.sx-search{display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 14px;box-sizing:border-box;border-radius:999px;background:rgba(9,10,16,.8);box-shadow:0 0 0 1px rgba(255,255,255,.1);color:#8f93a6;font:400 13px/1 Inter;white-space:nowrap;overflow:hidden}
.sx-search.big{height:48px;border-radius:12px;font-size:15px;padding:0 16px}
.sx-search.big.sx-gold-edge{box-shadow:0 0 0 2px rgba(201,185,138,.7);color:#8f93a6;background:#0d0f17}
.sx-select{display:inline-flex;align-items:center;justify-content:space-between;gap:10px;height:34px;padding:0 12px;box-sizing:border-box;border-radius:10px;background:rgba(9,10,16,.8);box-shadow:0 0 0 1px rgba(255,255,255,.14);font:500 13px/1 Inter;color:#fff;white-space:nowrap;overflow:hidden}
.sx-toggle-row{font:500 13px/16px Inter;color:#b9bccb;gap:10px}
.sx-switch{position:relative;display:inline-block;width:36px;height:20px;border-radius:10px;background:#262836;box-shadow:inset 0 0 0 1px rgba(255,255,255,.2);flex:none}
.sx-switch i{position:absolute;left:3px;top:3px;width:14px;height:14px;border-radius:7px;background:#b9bccb}
.sx-switch.on{background:#f2c46d}.sx-switch.on i{left:19px;background:#1f1505}
.sx-av{width:30px;height:30px;border-radius:50%;background:#232a3d;display:inline-flex;align-items:center;justify-content:center;font:600 13px/1 Inter;color:#fff;flex:none}
.sx-av.sm{width:20px;height:20px;font-size:10px}
.sx-av.ring{box-shadow:0 0 0 2px #f2c46d}
.sx-panel{position:relative;background:rgba(9,10,16,.82);border-radius:16px;box-shadow:0 0 0 1px rgba(255,255,255,.1),0 16px 36px rgba(0,0,0,.5);padding:16px 18px;box-sizing:border-box;min-width:0;overflow:hidden}
.sx-status{display:inline-flex;align-items:center;gap:6px;font:500 12px/16px Inter;color:#d6d8e3}
.sx-dot{display:inline-block;width:8px;height:8px;border-radius:4px;background:#4ade80;box-shadow:0 0 8px #4ade80;flex:none}
.sx-dot.gold{background:#f2c46d;box-shadow:0 0 8px #f2c46d}
.sx-whole{position:relative;border-radius:12px;overflow:hidden;box-shadow:0 10px 22px rgba(0,0,0,.6);flex:none}
.sx-whole img{display:block;width:100%;height:100%;object-fit:cover}
.sx-whole.ring::before{content:'';position:absolute;inset:0;border-radius:12px;padding:3px;background:linear-gradient(135deg,var(--b1) 0%,var(--b1) 30%,var(--b2) 36%,var(--b2) 64%,var(--b3) 70%,var(--b3) 100%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;z-index:3;pointer-events:none}
.sx-qty{position:absolute;right:5px;top:5px;z-index:4;min-width:24px;height:20px;padding:0 6px;border-radius:10px;background:linear-gradient(#ffe2a3,#f2c46d);color:#2a1d05;font:800 11px/20px Inter;text-align:center;box-shadow:0 0 0 2px #07080d}
.sx-pips{display:inline-flex;gap:3px;vertical-align:middle}
.sx-pips i{width:11px;height:11px;border-radius:6px;box-shadow:0 0 0 1.5px #07080d;display:inline-block}
.sx-pdot{width:10px;height:10px;border-radius:5px;display:block}
.sx-track{position:relative;height:6px;border-radius:3px;background:#262836;overflow:hidden}
.sx-track i{position:absolute;left:0;top:0;bottom:0;border-radius:3px}
.sx-piprow{display:grid;grid-template-columns:10px 52px minmax(0,1fr) 84px;align-items:center;gap:8px;font:500 12px/16px Inter;color:#d6d8e3}
.sx-piprow b{text-align:right;font-weight:600;color:#fff;white-space:nowrap}
.sx-kv{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:28px;border-bottom:1px solid rgba(255,255,255,.08);font:500 13px/18px Inter;color:#b9bccb}
.sx-kv b{color:#fff;font-weight:600;white-space:nowrap}
.sx-bars{display:flex;align-items:flex-end;gap:8px;height:120px}
.sx-bar{flex:1;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;min-width:0}
.sx-bar i{display:block;width:100%;border-radius:7px 7px 3px 3px;background:linear-gradient(#ffe2a3,#f2c46d 60%,#a98543)}
.sx-bar em{font:700 11px/13px Inter;font-style:normal;color:#fff}
.sx-bar small{font:500 10.5px/12px Inter;color:#b9bccb}
.sx-stats3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.sx-stats3>div{padding:10px 12px;border-radius:12px;background:rgba(9,10,16,.82);box-shadow:0 0 0 1px rgba(255,255,255,.1)}
.sx-stats3 span{display:block;font:600 10.5px/14px Inter;letter-spacing:.1em;text-transform:uppercase;color:#8f93a6}
.sx-stats3 b{display:block;margin-top:4px;font:600 24px/28px Spectral,Georgia,serif}
.sx-stats3.wide>div{padding:12px 16px}
.sx-split-2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.sx-hand{display:flex;flex-wrap:wrap;gap:8px}
/* Home */
.sx-banners{display:grid;grid-template-columns:3fr 2fr;gap:16px;height:176px;flex:none}
.sx-feature{padding:0;display:flex}
.sx-feature-art{position:absolute;right:0;top:0;width:60%;height:100%;object-fit:cover}
.sx-feature-fade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(9,10,16,.96) 40%,rgba(9,10,16,0))}
.sx-feature-body{position:relative;display:flex;flex-direction:column;justify-content:center;gap:10px;padding:22px 28px;height:100%;box-sizing:border-box}
.sx-solo{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:22px 26px}
.sx-seal{width:100px;height:100px;color:#f2c46d;opacity:.5;flex:none}
.sx-tables{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.sx-tcard{display:flex;flex-direction:column;gap:10px;height:196px}
.sx-seatchip{display:inline-flex;align-items:center;gap:6px;font:500 13px/16px Inter;color:#fff;background:rgba(255,255,255,.04);border-radius:14px;padding:3px 9px 3px 4px}
.sx-tfoot{margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:8px;border-top:1px solid rgba(255,255,255,.08);padding-top:12px}
/* Ready room */
.sx-seats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;height:150px;flex:none}
.sx-seat{display:flex;flex-direction:column;justify-content:space-between;gap:10px;padding:16px}
.sx-seat.empty{background:rgba(9,10,16,.45);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.2)}
.sx-portrait{width:56px;height:56px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#10131f;color:#8f93a6;flex:none}
.sx-portrait img{width:100%;height:100%;object-fit:cover}
.sx-readybody{display:grid;grid-template-columns:360px minmax(0,1fr) 340px;gap:16px;flex:1;min-height:0}
.sx-readybody>.sx-col{min-height:0}
.sx-readybody>.sx-panel{display:flex;flex-direction:column;gap:12px}
.sx-linkbox{padding:12px 14px;border-radius:12px;background:rgba(0,0,0,.4);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);font:500 12.5px/18px 'JetBrains Mono',ui-monospace,Consolas,monospace;color:#ffe2a3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* My decks */
.sx-tabs{display:flex;align-items:center;gap:22px;border-bottom:1px solid rgba(255,255,255,.1);height:44px;flex:none}
.sx-tab{position:relative;height:44px;display:flex;align-items:center;gap:8px;font:600 13px/1 Inter;letter-spacing:.1em;text-transform:uppercase;color:#8f93a6}
.sx-tab i{font-style:normal;background:#232a3d;border-radius:10px;padding:2px 7px;color:#b9bccb;font-size:11px;letter-spacing:0;text-transform:none}
.sx-tab.on{color:#fff}
.sx-tab.on::after{content:'';position:absolute;left:0;right:0;bottom:-1px;height:2px;background:#f2c46d}
.sx-decks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-content:start}
.sx-deck{display:flex;flex-direction:column;gap:12px;height:250px;padding:16px}
.sx-deck-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.3;pointer-events:none}
.sx-deck-scrim{position:absolute;inset:0;background:linear-gradient(90deg,rgba(9,10,16,.96),rgba(9,10,16,.6) 55%,rgba(9,10,16,.25))}
.sx-deck-main{position:relative;z-index:1;display:flex;gap:16px;align-items:flex-start}
.sx-deck-main h3{white-space:nowrap}
.sx-deck-foot{position:relative;z-index:1;margin-top:auto;display:flex;flex-direction:column;gap:8px}
.sx-deck-line{display:flex;justify-content:space-between;align-items:center;gap:8px}
.sx-power{display:flex;align-items:center;gap:8px;font:500 12px/16px Inter;flex-wrap:wrap}
.sx-bars2{display:inline-flex;gap:3px}
.sx-bars2 i{display:block;width:12px;height:5px;border-radius:3px;background:#262836}
.sx-bars2 i.on{background:#f2c46d}
.sx-bars2 i.hot{background:#ff4d6a}
/* Deck editor */
.sx-hero{display:grid;grid-template-columns:234px minmax(0,1fr) 300px;gap:22px;height:340px;flex:none}
.sx-hero-card{position:relative;display:flex;align-items:center;justify-content:center}
.sx-halo{position:absolute;inset:30px 0;border-radius:50%;background:radial-gradient(circle,rgba(255,90,61,.35),rgba(255,90,61,0) 70%);filter:blur(16px)}
.sx-hero-card .sx-whole{position:relative}
.sx-hero-mid{gap:12px;padding-top:4px;min-width:0}
.sx-count{display:flex;flex-direction:column;gap:10px;padding:14px 16px}
.sx-count-n{font:600 26px/30px Spectral,Georgia,serif}
.sx-count-n small{font:500 13px/18px Inter;color:#8f93a6}
.sx-progress{height:6px;border-radius:3px;background:#262836;overflow:hidden}
.sx-progress i{display:block;width:100%;height:100%;background:#4ade80}
.sx-typegrid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.sx-typecell{display:flex;flex-direction:column;gap:2px;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,.03);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
.sx-typecell span{font:500 11px/14px Inter;color:#b9bccb;white-space:nowrap}
.sx-typecell b{font:600 16px/18px Spectral,Georgia,serif;color:#fff}
.sx-typecell b.faint{color:#5b5f72}
.sx-bracket{display:flex;flex-direction:column;gap:10px;padding:18px}
.sx-tiers{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
.sx-tiers>div{display:flex;flex-direction:column;gap:6px}
.sx-tiers i{display:block;height:6px;border-radius:3px;background:#262836}
.sx-tiers i.on{background:#f2c46d}
.sx-tiers i.cur{background:#ffe2a3;box-shadow:0 0 10px #f2c46d}
.sx-tiers span{text-align:center;font:500 11px/14px Inter;color:#8f93a6}
.sx-tiers span.cur{color:#fff;font-weight:700}
.sx-dl{margin:0;display:grid;grid-template-columns:1fr 1fr;gap:6px}
.sx-dl>div{padding:6px 9px;border-radius:8px;background:rgba(255,255,255,.04);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
.sx-dl dt{font:500 11px/14px Inter;color:#b9bccb}
.sx-dl dd{margin:2px 0 0;font:600 15px/18px Spectral,Georgia,serif;color:#fff}
.sx-band{display:grid;grid-template-columns:1fr 1.1fr 1fr 1fr;gap:14px;height:250px;flex:none}
.sx-band>.sx-panel{display:flex;flex-direction:column;gap:8px;padding:14px 16px}
.sx-band .sx-bars{height:130px}
.sx-gauge{display:grid;grid-template-columns:116px minmax(0,1fr) 22px 40px;align-items:center;gap:8px;font:500 12px/16px Inter;color:#d6d8e3}
.sx-gauge small{color:#8f93a6;font-size:11px}
.sx-gauge b{font:600 13px/16px Inter;color:#fff}
.sx-gauge b.ok{color:#ffe2a3}.sx-gauge b.warn{color:#fbbf24}.sx-gauge b.danger{color:#fb7185}
.sx-gauge-track{position:relative;height:6px;border-radius:3px;background:#262836}
.sx-gauge-track .band{position:absolute;top:-3px;height:12px;border-radius:4px;background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22)}
.sx-gauge-track .fill{position:absolute;left:0;top:0;bottom:0;border-radius:3px;opacity:.9}
.sx-gauge-track .fill.ok{background:#f2c46d}
.sx-gauge-track .fill.warn{background:#f59e0b}
.sx-gauge-track .fill.danger{background:#f43f5e}
.sx-combo{padding:8px 10px;border-radius:10px;background:rgba(244,63,94,.1);box-shadow:inset 0 0 0 1px rgba(244,63,94,.4);display:flex;flex-direction:column;gap:2px}
.sx-combo b{font:600 13px/17px Inter}
.sx-tip{padding:6px 10px;border-radius:10px;font:500 12px/16px Inter}
.sx-tip.warn{background:rgba(245,158,11,.1);box-shadow:inset 0 0 0 1px rgba(245,158,11,.4);color:#fbbf24}
.sx-tip.danger{background:rgba(244,63,94,.1);box-shadow:inset 0 0 0 1px rgba(244,63,94,.4);color:#fb7185}
.sx-groups{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-content:start;flex:none}
.sx-group{display:flex;flex-direction:column;gap:10px;padding:14px 16px}
.sx-strip{display:flex;align-items:flex-start;gap:10px;overflow:hidden;white-space:nowrap}
.sx-strip .sx-whole{flex:none}
.sx-more{align-self:center;flex:none;font:600 12px/16px Inter;color:#b9bccb;padding:6px 10px;border-radius:10px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}
.sx-chev{color:#8f93a6;display:flex}
/* Create a deck and commander step */
.sx-head{gap:4px}
.sx-steps{display:flex;align-items:center;gap:18px;font:500 14px/1 Inter;color:#8f93a6;white-space:nowrap}
.sx-steps span{display:flex;align-items:center;gap:8px}
.sx-steps span.on{color:#fff}
.sx-steps i{width:24px;height:24px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;font:700 12px/1 Inter;font-style:normal;background:rgba(255,255,255,.08);color:#b9bccb}
.sx-steps span.on i{background:#f2c46d;color:#1f1505}
.sx-split{display:grid;grid-template-columns:1.25fr 1fr;gap:16px;height:300px;flex:none}
.sx-recommend{padding:0;display:flex;flex-direction:column;justify-content:flex-end}
.sx-fan-card{position:absolute;top:18px;width:168px;height:198px;border-radius:14px;overflow:hidden;box-shadow:0 14px 30px rgba(0,0,0,.6)}
.sx-fan-card img{width:100%;height:100%;object-fit:cover}
.sx-fade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(9,10,16,0) 20%,rgba(9,10,16,.94) 56%,rgba(9,10,16,.98))}
.sx-rec-body{position:relative;padding:20px 24px;display:flex;flex-direction:column;gap:8px}
.sx-listrow{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid rgba(255,255,255,.08)}
.sx-listrow b{font:600 14px/18px Inter;color:#fff}
.sx-ring-i{width:36px;height:36px;border-radius:18px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;color:#b9bccb;flex:none}
.sx-trend{display:flex;flex-direction:column;gap:12px;flex:1;min-height:0}
.sx-tiles{display:grid;grid-template-columns:repeat(5,152px);gap:16px 16px;align-content:start}
.sx-tile{position:relative;display:flex;flex-direction:column;gap:2px}
.sx-tile .sx-whole{margin-bottom:6px}
.sx-rank{position:absolute;right:6px;top:6px;z-index:4;font:700 11px/1 Inter;padding:4px 7px;border-radius:10px;background:rgba(7,8,13,.85);color:#6ee7b7}
.sx-tname{font:600 14px/18px Spectral,Georgia,serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sx-more-wrap{display:flex;justify-content:center}
.sx-more-btn{font:500 12px/1 Inter;color:#b9bccb;padding:8px 14px;border-radius:999px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}
/* Profile */
.sx-prof{display:grid;grid-template-columns:340px minmax(0,1fr);gap:16px;flex:1;min-height:0}
.sx-prof>.sx-panel{display:flex;flex-direction:column;gap:12px}
.sx-right{gap:16px;min-width:0}
.sx-pair2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.sx-pair2>.sx-panel{display:flex;flex-direction:column;gap:10px}
.sx-matshow{position:relative;height:360px;border-radius:14px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);display:flex;flex-direction:column;justify-content:space-between;padding:20px;box-sizing:border-box}
.sx-matring{position:absolute;inset:12px;border-radius:12px;box-shadow:inset 0 0 0 1.5px currentColor;opacity:.3}
.sx-matrow{position:relative;display:flex;align-items:center;gap:12px}
.sx-bigav{width:52px;height:52px;border-radius:26px;background:#0e0e10;display:flex;align-items:center;justify-content:center;color:#f2c46d;font:600 22px/1 Spectral,Georgia,serif;box-shadow:inset 0 0 0 2px #f2c46d;flex:none}
.sx-matfoot{position:relative;display:flex;align-items:flex-end;justify-content:space-between;gap:10px}
.sx-matfoot b{font:600 13px/16px Inter}
.sx-slvsmall{transform:rotate(3deg);flex:none}
.sx-fields{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.sx-field{display:flex;flex-direction:column;gap:4px;padding:9px 12px;border-radius:10px;background:rgba(255,255,255,.04);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1)}
.sx-field span{font:500 12px/14px Inter;color:#8f93a6}
.sx-field b{font:500 15px/18px Inter;color:#fff}
.sx-thumb{width:58px;height:82px;border-radius:8px;overflow:hidden;flex:none;display:block}
.sx-thumb.art img{width:100%;height:100%;object-fit:cover;border-radius:8px}
.sx-optrow{display:flex;align-items:center;gap:12px;padding:10px;border-radius:12px;background:rgba(255,255,255,.03);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1)}
.sx-optrow.on{box-shadow:0 0 0 2px #f2c46d}
.sx-optrow b{display:block;font:600 14px/18px Inter}
.sx-optrow small{font:400 12px/16px Inter;color:#b9bccb}
.sx-avgrid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}
.sx-avopt{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 2px;border-radius:10px}
.sx-avopt i{width:38px;height:38px;border-radius:19px;display:flex;align-items:center;justify-content:center;background:#10131f;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.2);font:600 15px/1 Spectral,Georgia,serif;font-style:normal;color:#f2c46d}
.sx-avopt small{font:500 10.5px/13px Inter;color:#b9bccb;text-align:center}
.sx-avopt.on{box-shadow:0 0 0 2px #f2c46d}
.sx-swatches{display:flex;gap:10px;flex-wrap:wrap}
.sx-swatch{width:22px;height:22px;border-radius:11px;box-shadow:0 0 0 2px #07080d;display:inline-block}
.sx-swatch.on{box-shadow:0 0 0 2px #07080d,0 0 0 4px #f2c46d}
.sx-sleeves{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px 10px;align-content:start}
.sx-sleeve{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 6px 12px;border-radius:14px;text-align:center}
.sx-sleeve.on{box-shadow:0 0 0 2px #f2c46d}
.sx-sleeve b{font:600 12.5px/16px Inter}
.sx-sleeve small{font:400 11px/14px Inter;color:#b9bccb;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:28px}
.sx-sleeve-face{position:relative;border-radius:10px;overflow:hidden}
.sx-emb{position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;transform:rotate(45deg)}
.sx-matgrid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
.sx-mat{position:relative;height:96px;border-radius:12px;padding:12px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
.sx-mat::before{content:'';position:absolute;inset:10px;border-radius:9px;box-shadow:inset 0 0 0 1px currentColor;opacity:.25}
.sx-mat b{position:relative;font:600 13px/16px Inter}
.sx-mat small{position:relative;font:400 11px/14px Inter;opacity:.85}
.sx-mat.on{box-shadow:0 0 0 2px #f2c46d}
/* Cards */
.sx-cardgrid{display:grid;grid-template-columns:repeat(6,184px);gap:20px 16px;align-content:start;justify-content:start;overflow:hidden;flex:1;min-height:0}
.sx-scrim{position:absolute;left:0;right:0;top:0;bottom:0;background:rgba(0,0,0,.7);z-index:6}
.sx-modal{position:absolute;left:272px;top:120px;width:896px;z-index:7;display:grid;grid-template-columns:310px minmax(0,1fr);gap:32px;padding:32px;box-sizing:border-box;border-radius:12px;background:rgba(15,17,26,.98);box-shadow:0 0 0 1px rgba(255,255,255,.12),0 30px 70px rgba(0,0,0,.7)}
.sx-modal-info{min-height:440px}
.sx-modal .sx-whole{box-shadow:0 18px 40px rgba(0,0,0,.6)}
.sx-close{position:absolute;right:14px;top:14px;color:#8f93a6;display:flex}
.sx-oracle{margin:2px 0 4px;padding:14px 16px;border-radius:10px;background:#07080d;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);font:400 15px/21px Inter;color:#d6d8e3;width:100%;box-sizing:border-box}
.sx-finish{width:100%}
/* Brawl */
.sx-packrow{display:flex;gap:6px;margin-top:4px}
.sx-brawl-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;flex:none}
.sx-brawl-row>.sx-panel{display:flex;flex-direction:column;gap:12px}
.sx-pool-panel{display:flex;flex-direction:column;gap:12px;flex:1;min-height:0}
.sx-poolgrid{display:grid;grid-template-columns:repeat(auto-fill,104px);gap:12px 10px;align-content:start}
/* Deck editor, in the order of pages/Decks/Show.tsx */
.sx-dhead{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:24px;margin-bottom:8px}
.sx-dtitle{font-size:36px;line-height:40px;text-transform:uppercase;letter-spacing:.06em}
.sx-meta{font:400 14px/20px Inter;color:#b9bccb;white-space:normal;flex-wrap:wrap}
.sx-faint{color:#8f93a6}
.sx-ink{font:500 12px/16px Inter;color:#d6d8e3}
.sx-wrap{white-space:normal;line-height:18px}
.sx-mt{margin-top:12px}
.sx-dcols{display:grid;grid-template-columns:320px minmax(0,1fr);gap:24px;align-items:start}
.sx-aside{display:flex;flex-direction:column;gap:16px;min-width:0}
.sx-dright{display:flex;flex-direction:column;gap:20px;min-width:0}
.sx-showcase{display:flex;flex-direction:column}
.sx-showcard{position:relative;width:280px;margin:0 auto}
.sx-showcard .sx-whole{position:relative}
.sx-glow{position:absolute;left:24px;top:24px;width:232px;height:232px;border-radius:50%;object-fit:cover;opacity:.55;filter:blur(28px);transform:scale(1.1)}
.sx-showname{margin-top:24px;align-items:flex-start}
.sx-showtitle{margin:0;font:600 19px/24px Spectral,Georgia,serif;text-transform:uppercase;letter-spacing:.06em;white-space:normal}
.sx-kpk{font:600 10px/14px Inter;letter-spacing:.12em;text-transform:uppercase;color:#f2c46d;margin-right:7px}
.sx-sectitle{margin:0;font:600 12px/16px Inter;letter-spacing:.14em;text-transform:uppercase;color:#d6d8e3}
.sx-kicker-mini{font:600 10.5px/14px Inter;letter-spacing:.12em;text-transform:uppercase;color:#8f93a6}
.sx-tlist{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.sx-trow{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border-radius:8px;background:rgba(255,255,255,.04);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);font:500 12px/16px Inter;color:#d6d8e3;min-width:0}
.sx-trow b{font:600 16px/18px Spectral,Georgia,serif;color:#fff}
.sx-trow.faint b{color:#5b5f72}
.sx-goal{display:flex;flex-direction:column;gap:6px}
.sx-goalv{font:600 16px/18px Spectral,Georgia,serif;color:#fff}
.sx-slide{position:relative;display:block;height:6px;border-radius:3px;background:#262836}
.sx-slide i{position:absolute;left:0;top:0;bottom:0;border-radius:3px}
.sx-slide em{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:7px;background:#fff;box-shadow:0 0 0 2px #07080d}
.sx-stratchip{display:inline-flex;align-items:center;height:24px;padding:0 10px;border-radius:12px;font:500 11px/24px Inter;color:#b9bccb;box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}
.sx-stratchip.on{background:rgba(232,220,181,.15);box-shadow:inset 0 0 0 1px #e8dcb5;color:#fff}
.sx-gauge2{display:flex;flex-direction:column;gap:6px}
.sx-gauge2 b.ok{color:#ffe2a3}.sx-gauge2 b.warn{color:#fbbf24}.sx-gauge2 b.danger{color:#fb7185}
.sx-gdot{display:inline-block;width:6px;height:6px;border-radius:3px;margin-right:4px;flex:none}
.sx-hand3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.sx-htile{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 6px;border-radius:8px;background:#11141f;box-shadow:inset 0 0 0 1px rgba(242,196,109,.3)}
.sx-htile span{font:400 12px/16px Inter;color:#b9bccb}
.sx-htile b{font:600 14px/18px Inter;color:#ffe2a3}
.sx-htile.purple{box-shadow:inset 0 0 0 1px rgba(168,85,247,.35)}
.sx-htile.purple b{color:#c084fc}
.sx-theme{display:flex;flex-direction:column;gap:5px}
.sx-purple{font:500 12px/16px Inter;color:#c084fc}
.sx-amber{font:500 12px/16px Inter;color:#fbbf24}
.sx-gcchip{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:6px;font:400 12px/20px Inter;color:#e9d5ff;background:rgba(168,85,247,.1);box-shadow:inset 0 0 0 1px rgba(168,85,247,.35)}
.sx-combo.near{background:rgba(245,158,11,.1);box-shadow:inset 0 0 0 1px rgba(245,158,11,.4)}
.sx-tip.ok{background:rgba(242,196,109,.1);box-shadow:inset 0 0 0 1px rgba(242,196,109,.4);color:#ffe2a3}
.sx-btn-danger{background:rgba(239,68,68,.1);box-shadow:inset 0 0 0 1px rgba(239,68,68,.45);color:#f87171}
.sx-labelsel{display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 12px 0 14px;box-sizing:border-box;border-radius:999px;background:rgba(9,10,16,.8);box-shadow:0 0 0 1px rgba(255,255,255,.1);font:500 13px/1 Inter;color:#fff;white-space:nowrap}
.sx-addfield{height:40px}
.sx-addfield svg{color:#f2c46d}
.sx-glist{display:flex;flex-direction:column;gap:28px}
.sx-gblock{display:flex;flex-direction:column;gap:12px}
.sx-ghead{display:flex;align-items:center;gap:10px;font:400 14px/18px Inter;color:#b9bccb}
.sx-ghead b{font:600 16px/20px Inter;color:#fff}
.sx-dgrid{display:flex;flex-wrap:wrap;gap:20px 12px;align-items:flex-start}
.sx-dcard{display:flex;flex-direction:column;width:154px}
.sx-dname{display:block;margin-top:8px;font:500 13px/18px Inter;color:#fff}
.sx-dmv{font:400 12px/16px Inter;color:#8f93a6}
/* Table waiting room, in the order of TableReadyRoom.tsx (a page of its own: no app bar) */
.sx-rr{display:flex;flex-direction:column}
.sx-rhead{display:flex;align-items:center;justify-content:space-between;height:52px;padding:0 48px;box-sizing:border-box;background:#151311;box-shadow:inset 0 -1px 0 #373029;flex:none}
.sx-rfoot{display:flex;align-items:center;justify-content:space-between;height:64px;padding:0 48px;box-sizing:border-box;background:#151311;box-shadow:inset 0 1px 0 #594632;flex:none}
.sx-rmain{flex:1;min-height:0;width:1216px;margin:0 auto;padding:40px 48px;box-sizing:border-box;display:flex;flex-direction:column;gap:18px}
.sx-rtitle{font-size:40px;line-height:44px}
.sx-bar2{display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:12px 16px;box-sizing:border-box;border-radius:10px;background:rgba(9,10,16,.82);box-shadow:0 0 0 1px rgba(255,255,255,.1)}
.sx-seatgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.sx-seatli{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 12px;box-sizing:border-box;min-width:0;border-radius:6px;box-shadow:inset 0 0 0 1px #3d342b}
.sx-seatli.first{box-shadow:inset 0 0 0 1px #80663e}
.sx-seatname{font:600 14px/18px Inter;color:#fff}
.sx-seatico{width:26px;display:flex;justify-content:center;color:#8f93a6;flex:none}
.sx-seatli.first .sx-seatico{color:#f2c46d}
.sx-seatsleeve{flex:none;display:flex}
.sx-seatctl{display:flex;flex-wrap:wrap;gap:6px;width:100%;justify-content:flex-end}
.sx-seatctl .sx-select{flex:1;min-width:0}
.sx-rdeck{display:grid;grid-template-columns:230px minmax(0,1fr);border-radius:10px;overflow:hidden;background:#171413;box-shadow:inset 0 0 0 1px #5f4b34}
.sx-rcover{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:24px;background:radial-gradient(ellipse at 0 0,#52402c 0%,#211911 77%)}
.sx-ranalysis{display:flex;flex-direction:column;gap:16px;padding:20px;min-width:0}
.sx-rstats{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px 24px;margin:0;padding-bottom:14px;box-shadow:inset 0 -1px 0 #3d342b}
.sx-rstats span{display:block;font:400 12px/16px Inter;color:#8f93a6}
.sx-rstats b{display:block;font:600 24px/28px Spectral,Georgia,serif;color:#fff}
.sx-rprofile{display:flex;flex-direction:column;gap:6px}
.sx-rcharts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px}
.sx-rsec{display:flex;flex-direction:column;gap:6px;min-width:0}
.sx-rcurve{height:96px;margin-top:18px}
.sx-rrole{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 0;box-shadow:inset 0 -1px 0 #393129;font:400 13px/18px Inter;color:#d6d8e3}
.sx-rrole b{font:500 13px/18px Inter;color:#fff;font-variant-numeric:tabular-nums}
.sx-rrole .sx-row{gap:8px;white-space:nowrap}
.sx-deck{position:relative;display:flex;flex-direction:column;height:auto;min-height:176px;padding:0;overflow:hidden;border-radius:14px}
.sx-deck-main{position:relative;z-index:1;display:flex;gap:16px;align-items:flex-start;padding:16px}
.sx-deck-foot{position:relative;z-index:1;margin-top:auto;display:flex;flex-direction:row;align-items:center;flex-wrap:wrap;gap:8px;padding:0 16px 16px}
.sx-playbtn{margin-left:auto;width:32px;height:32px;border-radius:16px;display:inline-flex;align-items:center;justify-content:center;background:rgba(35,42,61,.9);box-shadow:0 0 0 1px rgba(255,255,255,.18);color:#b9bccb;flex:none}
.sx-decks{grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.sx-fmtrow{flex:none;gap:8px}
.sx-fpill{display:inline-flex;align-items:center;height:30px;padding:0 12px;border-radius:999px;box-sizing:border-box;font:400 13px/1 Inter;color:#b9bccb;text-transform:capitalize;white-space:nowrap;box-shadow:0 0 0 1px rgba(255,255,255,.14)}
.sx-fpill.on{background:#232a3d;color:#fff;box-shadow:0 0 0 1px rgba(255,255,255,.28)}
.sx-sortsel{display:inline-flex;align-items:center;gap:6px;font:500 13px/1 Inter;color:#fff;white-space:nowrap}
.sx-sortsel svg{color:#8f93a6}
.sx-wtop{display:flex;align-items:center;justify-content:space-between;gap:16px;flex:none}
.sx-backpill{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:999px;box-sizing:border-box;background:rgba(9,10,16,.8);box-shadow:0 0 0 1px rgba(255,255,255,.1);font:500 12px/1 Inter;color:#b9bccb;white-space:nowrap}
.sx-backpill svg{flex:none}
.sx-caps{font:600 12px/14px Inter;letter-spacing:.14em;text-transform:uppercase;color:#8f93a6;margin-right:4px}
.sx-wfmt-row{flex:none;flex-wrap:wrap;gap:8px}
.sx-wfmt{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 16px;border-radius:999px;box-sizing:border-box;font:400 14px/1 Inter;color:#b9bccb;white-space:nowrap;box-shadow:0 0 0 1px rgba(255,255,255,.14)}
.sx-wfmt small{font:400 10px/1 Inter;color:#8f93a6}
.sx-wfmt.on{background:rgba(232,220,181,.1);color:#fff;font-weight:600;box-shadow:0 0 0 1px #e8dcb5,0 0 20px -6px #e8dcb5}
.sx-wpills{display:inline-flex;align-items:center;gap:2px;padding:4px;border-radius:999px;background:rgba(9,10,16,.8);box-shadow:0 0 0 1px rgba(255,255,255,.1);font:500 12px/1 Inter;color:#b9bccb;white-space:nowrap}
.sx-wpills>span{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 12px;border-radius:999px}
.sx-wpills>span.on{background:#232a3d;color:#fff}
.sx-wpills>span.off{opacity:.4}
.sx-wpills i{width:16px;height:16px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;font:600 10px/1 Inter;font-style:normal;box-shadow:0 0 0 1px rgba(255,255,255,.3)}
.sx-wpills>span.on i{background:#e8dcb5;color:#1a1408;box-shadow:none}
.sx-bigsearch{display:flex;align-items:center;gap:12px;height:56px;padding:0 16px;box-sizing:border-box;border-radius:12px;border:2px solid rgba(201,185,138,.7);background:rgba(9,10,16,.82);font:400 16px/1 Inter;color:#8f93a6;flex:none}
.sx-bigsearch svg{flex:none;color:#8f93a6}
.sx-results{display:flex;flex-direction:column;border-radius:12px;overflow:hidden;background:rgba(9,10,16,.82);box-shadow:0 0 0 1px rgba(255,255,255,.1);flex:none}
.sx-result{display:flex;align-items:center;gap:16px;padding:10px 16px;box-shadow:inset 0 -1px 0 rgba(255,255,255,.08)}
.sx-result:last-child{box-shadow:none}
.sx-result img{width:64px;height:48px;border-radius:6px;object-fit:cover;flex:none}
.sx-result b{display:block;font:600 14px/18px Inter;color:#fff}
.sx-result small{display:block;font:400 12px/16px Inter;color:#8f93a6}
.sx-result>svg{color:#8f93a6;flex:none}
.sx-prof{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,8fr);gap:24px;flex:none;align-items:start}
.sx-pcol{gap:24px;min-width:0}
.sx-matshow{height:auto;min-height:220px;gap:24px}
.sx-optgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.sx-optrow{position:relative}
.sx-motion{display:flex;flex-direction:column;gap:6px;padding-top:14px;border-top:1px solid rgba(255,255,255,.08)}
.sx-avgrid{grid-template-columns:repeat(10,minmax(0,1fr));gap:6px}
.sx-sleeve{position:relative}
.sx-sleeves{grid-template-columns:repeat(4,minmax(0,1fr));gap:16px 12px}
.sx-matgrid{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.sx-mat{height:128px}
.sx-check{position:absolute;top:8px;right:8px;width:20px;height:20px;border-radius:4px;background:#f2c46d;color:#1f1505;display:flex;align-items:center;justify-content:center}
.sx-poolgrid{grid-template-columns:repeat(8,minmax(0,1fr));gap:14px 12px;justify-items:center}
.sx-pool-panel{flex:none;min-height:0}
.sx-tiles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px 12px;align-content:start}
.sx-tile{position:relative;aspect-ratio:4/3;border-radius:12px;overflow:hidden;background:#07080d;box-shadow:0 0 0 1px rgba(255,255,255,.1)}
.sx-tile>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.sx-tfade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,8,13,0) 34%,rgba(7,8,13,.9) 74%,#07080d 100%)}
.sx-tinfo{position:absolute;left:0;right:0;bottom:0;z-index:2;padding:12px 14px;display:flex;flex-direction:column;gap:2px}
.sx-tile small{font:400 12px/16px Inter;color:#b9bccb}
.sx-tname{display:block;position:static;height:auto;padding:0;background:none;font:600 16px/20px Spectral,Georgia,serif;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;z-index:auto}
.sx-rank{position:absolute;right:8px;top:8px;z-index:2;font:700 11px/1 Inter;padding:4px 7px;border-radius:10px;background:rgba(7,8,13,.85);color:#6ee7b7}
.sx-modal-info{min-height:0;gap:20px;justify-content:center}
`;

const SIZE_TABLE = Object.fromEntries(BOARDS.map(([file, , , h]) => [file, h]));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];
  for (const [file, html] of renderScreens()) writeFileSync(`${out}/${file}`, html);

  // Place the boards on the canvas: keep the table boards, replace the app screens.
  const canvasPath = `${out}/canvas.json`;
  const canvas = JSON.parse(readFileSync(canvasPath, 'utf8'));
  for (const [file, title] of BOARDS.map(([f, t]) => [f, t])) {
    const [x, y] = LAYOUT[file];
    canvas.boards[file] = { x, y, w: W, h: SIZE_TABLE[file], title, is_interactive: true };
  }
  const tableOrder = canvas.order.filter((file) => !(file in SIZE_TABLE));
  canvas.order = [...tableOrder, ...BOARDS.map(([file]) => file)];
  writeFileSync(canvasPath, JSON.stringify(canvas));
  console.log('ok', BOARDS.length, 'boards');
}
