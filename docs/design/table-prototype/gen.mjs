// Generates the two table artboards (1v1 and 4-player Commander) as static DC markup.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const B = (id) => `/_blob/${id}`;
export const IMG = {
  thragtusk: B('55d77df0567a3190ffff9c88e72ce950'), raptor: B('912c8da972c15535e4c51c6310e4185b'),
  guide: B('556bf42bb6130d47c4640e95840063d2'), bears: B('6705e146662a7b6239cb3c4a14b77d0b'),
  brontodon: B('075dea7574edec5bb0810b4485e9913b'), bonesplitter: B('f5232968e4ebe5fd1353d7748b87fdb5'),
  mountain: B('759ba2e54737e3a0ebf2e09aa81991bf'), forest: B('4dabfd64940ec4caa7924cb1e2bd8d5e'),
  stomping: B('06f4332054dbe01298183cd83fff8b33'), serra: B('f05ec6c146dcfc648da3af809d4a8f46'),
  hero: B('1bf3b180885013c822eecd527f5e01ce'), mulldrifter: B('6ae8f2a44faae4b1af1630a8dc93462c'),
  warden: B('be3c83f85e2fe52bf66ab105f96898c2'), island: B('a2841e0e61704a34ac86df8147405ef4'),
  plains: B('ed1fa20f550a0f82a1fea7c8d295e4a1'), solring: B('12811abfc0887ae8a09b8f035e7b3990'),
  gishath: B('22ccdc03056203ff39c42be7a8997e2d'), oloro: B('18c5e6db17f9c6e4c93837e0ba015f65'),
  muldrotha: B('828791a43d1db6720b7b8c2d85754d83'), urza: B('1b1fd4335173c419d0307af37f0f82cd'),
  uro: B('c0f6e940d104bb68f5d4cd7b060be9f0'), wurmcoil: B('1d384e1d7e18f2b3558e803cfb5a1f4d'),
  cobra: B('2d9253164a2ad0c3def65ff7f7e04b54'), dryad: B('57bb0c6351818da1863dbc328fcbd5b7'),
  swamp: B('bafcad0b81660deba3875fa1efdf6f58'), breeding: B('7ed44dd8f938b5d038d45e97ebafb12e'),
  rotfarm: B('63887bcdc0edaeccf68683dd9ac18bb7'), signet: B('f6555988ff36e5af2b22e860bcd5b72d'),
  battlesphere: B('bf7ee84ff748d36764e7786d955aeb23'), sculptor: B('47a0ed8b36c584c085e30e3bed8dac27'),
  seat: B('ff1f1dc9b40e230752c08ae9d3da87e4'), vessel: B('fe4d30b075da3c2849941207e5c8028b'),
  tower: B('c2505033a1ff0413ca566e496457b8f5'),
};
export const FULL = {
  serra: ['Serra Angel', B('bf21ce5394abb9d19afb0c961833c1d7')],
  hero: ['Hero of Bladehold', B('c8c3d3259fdfe143f03b9f91d0218a3f')],
  mulldrifter: ['Mulldrifter', B('19f9a5b2f44a1e5b6f43b997dc5bd60a')],
  guide: ['Goblin Guide', B('4c8cdcf31d9b3fad148464fc48a1d922')],
  gishath: ['Gishath, Sun’s Avatar', B('c672ce001f592723d71fee81da77d18b')],
  oloro: ['Oloro, Ageless Ascetic', B('3b039d46a202909f8403cdb673ea0f72')],
  muldrotha: ['Muldrotha, the Gravetide', B('8efa5d495683f0c919f5f4020fcc0bbc')],
  urza: ['Urza, Lord High Artificer', B('7bc40439e67fc2d4eb5dfd76dcf4b8ee')],
  bears: ['Grizzly Bears', B('84406878476aaa0502d6bc13a2513704')],
  bolt: ['Lightning Bolt', B('26e94e3931cad2a251fe8b6a82f3a604')],
  inferno: ['Inferno Titan', B('621ae9ec0b5509f5fce7dda4809d36fe')],
  chain: ['Chain Lightning', B('5cdc9e52e1bec5afc41987b2b65439b3')],
  confluence: ['Fiery Confluence', B('48cf8bc2faa7f1da21a763d749ee65a0')],
  mountainFull: ['Mountain', B('48f2094919c7df359ce32884f764e304')],
};

export const SLEEVE = {
  me: '--s1:#ff7a4d;--s2:#a3192f;--s3:#3b0712;--rim:#f2c46d',
  oloro: '--s1:#7cc4ff;--s2:#1f5fc0;--s3:#0a1d47;--rim:#dfe9ff',
  muldrotha: '--s1:#6ff0a8;--s2:#13804f;--s3:#06301f;--rim:#c9f5dc',
  urza: '--s1:#7af0ff;--s2:#1386a8;--s3:#062c3d;--rim:#bff6ff',
};
export const TINT = { me: '#ff5a3d', oloro: '#4fa3ff', muldrotha: '#3fd08a', urza: '#3fd6e0' };

const ICON = {
  fly: '<path d="M3 15c5-1 8-5 9-11 1 6 4 10 9 11-4 0-7 2-9 5-2-3-5-5-9-5z"></path>',
  vig: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"></path><circle cx="12" cy="12" r="2.6"></circle>',
  haste: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"></path>',
  life: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"></path>',
  death: '<path d="M12 3a7 7 0 0 0-4 12.7V20h8v-4.3A7 7 0 0 0 12 3z"></path><circle cx="9.5" cy="11" r="1.4"></circle><circle cx="14.5" cy="11" r="1.4"></circle>',
};
const KWNAME = { fly: 'Flying', vig: 'Vigilance', haste: 'Haste', life: 'Lifelink', death: 'Deathtouch' };
const svgIcon = (k, size = 14, color = '#ffffff') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" role="img" aria-label="${KWNAME[k] ?? k}" style="stroke: ${color}; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round">${ICON[k]}</svg>`;
const TAP_SVG = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="stroke: #5ee1ff; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round"><path d="M20 12a8 8 0 1 1-2.6-5.9"></path><path d="M20 4v5h-5"></path></svg>`;
const SWORD_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="stroke: #ffffff; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"></path><path d="M13 19l6-6M16 16l4 4M19 21l2-2"></path></svg>`;
const AIM_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="stroke: #ffffff; stroke-width: 2.4; stroke-linecap: round"><circle cx="12" cy="12" r="7"></circle><path d="M12 2v5M12 17v5M2 12h5M17 12h5"></path></svg>`;

export const MANA = { W: '#f6ecc4', U: '#4fa3ff', B: '#a98bc4', R: '#ff5a3d', G: '#3fd08a', C: '#c4cad6' };
export const COLORS = {
  Island: 'U', Plains: 'W', Swamp: 'B', Mountain: 'R', Forest: 'G', 'Stomping Ground': 'RG', 'Breeding Pool': 'GU',
  'Golgari Rot Farm': 'BG', 'Seat of the Synod': 'U', 'Command Tower': 'C', 'Sol Ring': 'C', 'Arcane Signet': 'C', 'Thought Vessel': 'C',
  'Serra Angel': 'W', 'Hero of Bladehold': 'W', Mulldrifter: 'U', 'Soul Warden': 'W', Thragtusk: 'G', 'Hulking Raptor': 'G',
  'Goblin Guide': 'R', 'Grizzly Bears': 'G', 'Thrashing Brontodon': 'G', Bonesplitter: 'C',
  'Uro, Titan of Nature’s Wrath': 'GU', 'Lotus Cobra': 'G', 'Dryad of the Ilysian Grove': 'G',
  'Myr Battlesphere': 'C', 'Wurmcoil Engine': 'C', 'Etherium Sculptor': 'U',
  Gishath: 'RGW', Oloro: 'WUB', Muldrotha: 'BGU', Urza: 'U',
};
const COLNAME = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green', C: 'colorless' };
export function colorVars(name) {
  const c = (COLORS[name] ?? 'C').split('').map((k) => MANA[k]);
  const [a, b = a, d = b] = c;
  return `--b1: ${a}; --b2: ${b}; --b3: ${d}`;
}
function pips(name) {
  const c = (COLORS[name] ?? 'C').split('');
  return `<div class="pips" title="Produces ${c.map((k) => COLNAME[k]).join(' or ')}">${c.map((k) => `<span style="background: ${MANA[k]}"></span>`).join('')}</div>`;
}

let REALMODE = false;
const RB = {
  Island: '24c40b46bf3f0b6c61678e655ca447a1', Plains: '9b838828bbd58a1a6e6d526e3bdc488f', 'Sol Ring': 'c41f86a45b559f9f1acf9badd3c84357',
  'Serra Angel': 'bf21ce5394abb9d19afb0c961833c1d7', 'Hero of Bladehold': 'c8c3d3259fdfe143f03b9f91d0218a3f', Mulldrifter: '19f9a5b2f44a1e5b6f43b997dc5bd60a',
  'Starfield Shepherd': 'e1e0af352121754328c43be04837e71d', 'Thrun, the Last Troll': '11c3299807213296ee6ff3cdd9bcbe88', 'Traveling Chocobo': '99bd40d0cafc4c1d291078d96bb68ca6',
  'Goblin Guide': '4c8cdcf31d9b3fad148464fc48a1d922', 'Grizzly Bears': '84406878476aaa0502d6bc13a2513704', 'Dune Chanter': '239611f26b178f1923a567512da34f21',
  Bonesplitter: 'dc7d11833768a4805fc7722a2f95dde1', Mountain: '48f2094919c7df359ce32884f764e304', Forest: 'd095b59e5433b4eadde1e6b8b2ffe592',
  'Stomping Ground': 'a1ed1e7a72db35a4c81fa0e6b403a5ca', 'Uro, Titan of Nature’s Wrath': 'c4d4c49a59c682ad6399b3b97fb127bc', 'Lotus Cobra': '030a40ed3649659e0dc6ea6fdb8fa345',
  'Dryad of the Ilysian Grove': '8a01adf58cda188a311c55f7ea7fdc6f', Swamp: 'a0428d4cf5e2788d47e5ec148b3a48ec', 'Breeding Pool': '95d3aca65e300d43f79469c32ece04c6',
  'Golgari Rot Farm': '0e8cdf256ef48f8e0e131759a577b120', 'Arcane Signet': '789e04bfe7141bbe46fb77e3fca287e2', 'Myr Battlesphere': '826cff751080bbfb4b1a3fcbe7a2b673',
  'Wurmcoil Engine': '0ddeee26e69a2b4958250639edfddb1a', 'Etherium Sculptor': '8104da1b2a4a1346087db52b215dc45c', 'Seat of the Synod': '6c1bba4743cb939ab05658d2a3b8efb1',
  'Thought Vessel': 'debcab02454f0df1cc71c7856dc16190', 'Command Tower': '65282a305bd595d33eb8eecd8e778d35',
};
const keyOf = (n) => 'r' + n.replace(/[^a-z]/gi, '').toLowerCase();
for (const [n, id] of Object.entries(RB)) FULL[keyOf(n)] = [n, B(id)];
Object.assign(COLORS, { 'Thrun, the Last Troll': 'G', 'Traveling Chocobo': 'G', 'Dune Chanter': 'G', 'Starfield Shepherd': 'W' });
const SWAP = {
  Thragtusk: { name: 'Thrun, the Last Troll', pt: '<span class="up">6</span>/4' },
  'Hulking Raptor': { name: 'Traveling Chocobo', pt: '3/2' },
  'Thrashing Brontodon': { name: 'Dune Chanter', pt: '2/3' },
  'Soul Warden': { name: 'Starfield Shepherd', pt: '3/2', kws: ['fly'] },
};
// Realistic mode: whole cards, using the cached full images.
function adapt(items) {
  if (!REALMODE) return items;
  return items.map((it) => {
    const o = { ...it, ...(SWAP[it.name] ?? {}) };
    o.img = B(RB[o.name]);
    o.peek = keyOf(o.name);
    if (o.equip) o.equip = B(RB.Bonesplitter);
    return o;
  });
}

// One permanent. Landscape art; name on top, P/T plate bottom-right.
function card(o) {
  const cls = ['c', o.opp ? 'opp' : 'mine', o.land ? 'land' : '', o.tapped ? 'tap' : '', o.atk ? 'atk' : '', o.tgt ? 'tgt' : '']
    .filter(Boolean).join(' ');
  const peek = o.peek ? ` onMouseEnter="{{ peek.${o.peek} }}"` : '';
  let s = '';
  if (o.equip) s += `<div class="c mine equip" style="left: ${o.x - EQUIP_PEEK}px; top: ${o.y + 6}px; width: ${o.w}px; height: ${o.h - 12}px; ${colorVars('Bonesplitter')}" title="Bonesplitter, attached"><img class="art" src="${o.equip}" alt="Bonesplitter, attached"><div class="eqb">${SWORD_SVG}</div></div>\n`;
  if (o.pile) {
    for (let i = o.pile - 1; i >= 1; i--)
      s += `<div class="c mine ghost" style="left: ${o.x - PILE_PEEK * i}px; top: ${o.y}px; width: ${o.w}px; height: ${o.h}px; ${colorVars(o.name)}"><img class="art" src="${o.img}" alt="Another ${o.name}"></div>\n`;
  }
  s += `<div class="${cls}" style="left: ${o.x}px; top: ${o.y}px; width: ${o.w}px; height: ${o.h}px; ${colorVars(o.name)}"${peek}>`;
  s += `<img class="art" src="${o.img}" alt="${o.name}${o.tapped ? ', tapped' : ''}${o.atk ? ', attacking' : ''}">`;
  if (o.tapped && !REALMODE) s += `<div class="sheen"></div>`;
  if (!o.land && !REALMODE) s += `<div class="nm">${o.name}</div>`;
  if (o.kws?.length) s += `<div class="kws">${o.kws.map((k) => `<span class="kw" title="${KWNAME[k]}">${svgIcon(k, o.small ? 12 : 14)}</span>`).join('')}</div>`;
  if (o.tapped && !REALMODE) s += `<div class="tapb${o.land ? ' mid' : ''}">${TAP_SVG(o.land ? 14 : 16)}</div>`;
  if (o.atk) s += `<div class="flag red">${SWORD_SVG}</div>`;
  if (o.tgt) s += `<div class="flag violet">${AIM_SVG}</div>`;
  if (o.pt) s += `<div class="pt${o.small ? ' sm' : ''}">${o.pt}</div>`;

  s += `</div>\n`;
  return s;
}

const EQUIP_PEEK = 36, PILE_PEEK = 14;
const lead = (it) => (it.equip ? EQUIP_PEEK : 0) + (it.pile ? (it.pile - 1) * PILE_PEEK : 0);
function row(items, y, w, h, gap, cx, extra = {}) {
  const side = (it) => (REALMODE && it.tapped ? Math.round((h - w) / 2) : 0);
  const total = items.reduce((t, it) => t + lead(it) + 2 * side(it), 0) + items.length * w + (items.length - 1) * gap;
  let x = Math.round(cx - total / 2);
  return items.map((it) => {
    x += lead(it) + side(it);
    const c = card({ ...extra, ...it, x, y: y + (it.atk ? -36 : 0), w, h });
    it._x = x; it._y = y + (it.atk ? -36 : 0); it._w = w; it._h = h;
    x += w + gap + side(it);
    return c;
  }).join('');
}

// Tapered, glowing arrow along a cubic Bézier, with a big head and a running core.
let arrowN = 0;
function arrow(p0, c1, c2, p3, color, opts = {}) {
  const id = `ar${arrowN++}`;
  const N = 80, pts = [];
  const bz = (t) => {
    const u = 1 - t;
    return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * p3[k]);
  };
  for (let i = 0; i <= N; i++) pts.push(bz(i / N));
  const len = [0];
  for (let i = 1; i <= N; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = len[N], H = opts.head ?? 36, HW = opts.headW ?? 22, cut = L - H + 6;
  const w0 = opts.w0 ?? 3, w1 = opts.w1 ?? 13;
  const body = [];
  for (let i = 0; i <= N && len[i] <= cut; i++) body.push(i);
  const left = [], right = [];
  for (const i of body) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    const w = (w0 + (w1 - w0) * (len[i] / cut)) / 2;
    left.push([pts[i][0] - dy * w, pts[i][1] + dx * w]);
    right.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  const bodyD = `M${left.map(f).join(' L')} L${right.reverse().map(f).join(' L')} Z`;
  const last = body[body.length - 1];
  const a = pts[last - 1], b = pts[last];
  let dx = b[0] - a[0], dy = b[1] - a[1];
  const m = Math.hypot(dx, dy); dx /= m; dy /= m;
  const base = pts[last];
  const tip = [base[0] + dx * H, base[1] + dy * H];
  const back = [base[0] - dx * 6, base[1] - dy * 6];
  const headD = `M${f(tip)} L${f([back[0] - dy * HW, back[1] + dx * HW])} L${f([base[0] + dx * 4, base[1] + dy * 4])} L${f([back[0] + dy * HW, back[1] - dx * HW])} Z`;
  const core = `M${body.map((i) => f(pts[i])).join(' L')}`;
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${p0[0]}" y1="${p0[1]}" x2="${p3[0]}" y2="${p3[1]}"><stop offset="0" style="stop-color: ${color}; stop-opacity: .15"></stop><stop offset=".55" style="stop-color: ${color}; stop-opacity: .85"></stop><stop offset="1" style="stop-color: ${color}; stop-opacity: 1"></stop></linearGradient>
<path d="${bodyD}" style="fill: url(#${id}); filter: drop-shadow(0 0 7px ${color})"></path>
<path d="${headD}" style="fill: ${color}; stroke: #ffffff; stroke-width: 2; stroke-linejoin: round; filter: drop-shadow(0 0 9px ${color})"></path>
<circle cx="${p0[0]}" cy="${p0[1]}" r="6" style="fill: #ffffff; stroke: ${color}; stroke-width: 3; filter: drop-shadow(0 0 6px ${color})"></circle>\n`;
}

export const sleeve = (who, w, h, extra = '') =>
  `<div class="slv" style="width: ${w}px; height: ${h}px; ${SLEEVE[who]}${extra}"><span class="emb"></span></div>`;

function zones(x, y, who, lib, gy, gyImg, ex, scale = 1) {
  const w = Math.round(52 * scale), h = Math.round(72 * scale);
  return `<div class="hud" style="position: absolute; left: ${x}px; top: ${y}px; display: flex; gap: 8px">
<div class="zone" title="Library: ${lib}"><div class="pile">${sleeve(who, w, h)}</div><span class="zc">${lib}</span></div>
<div class="zone" title="Graveyard: ${gy}"><div class="gy" style="width: ${w}px; height: ${h}px"><img src="${gyImg}" alt="Top of graveyard"></div><span class="zc">${gy}</span></div>
<div class="zone" title="Exile: ${ex}"><div class="ex" style="width: ${w}px; height: ${h}px"></div><span class="zc">${ex}</span></div>
</div>\n`;
}

function portrait(cx, top, d, img, name, life, who, active, extraRing = '') {
  const ring = active ? '#f2c46d' : TINT[who];
  return `<div class="por${active ? ' active' : ''}" style="left: ${cx - d / 2}px; top: ${top}px; width: ${d}px; height: ${d}px; box-shadow: 0 0 0 3px ${ring}, 0 0 0 6px #07080d, 0 0 26px ${ring}${extraRing}"><img src="${img}" alt="Portrait: ${name}"></div>
<div class="life" style="left: ${cx - 36}px; top: ${top + d - 16}px; box-shadow: 0 0 0 2px ${ring}, 0 6px 14px rgba(0,0,0,.6)">${life}</div>\n`;
}

function commander(x, y, w, h, img, name, tax, peek) {
  return `<div class="cmdz" style="left: ${x}px; top: ${y}px">
<div class="cmdl">Commander · tax ${tax}</div>
<div class="c cmd" style="position: relative; width: ${w}px; height: ${h}px; ${colorVars(name)}" onMouseEnter="{{ peek.${peek} }}"><img class="art" src="${img}" alt="Commander: ${name}"><div class="foil"></div>${REALMODE ? '' : `<div class="nm">${name}</div>`}</div>
</div>\n`;
}

function hand(cards, cx, top, w, h, step) {
  const n = cards.length, total = w + (n - 1) * step;
  let x = Math.round(cx - total / 2);
  return cards.map((c, i) => {
    const mid = (n - 1) / 2, r = (i - mid) * 4, dy = Math.abs(i - mid) * Math.abs(i - mid) * 4;
    const s = `<div class="hand${c.play ? ' play' : ''}" style="left: ${x}px; top: ${top + dy}px; width: ${w}px; height: ${h}px; transform: rotate(${r}deg); ${SLEEVE.me}" onMouseEnter="{{ peek.${c.peek} }}"><img src="${FULL[c.peek][1]}" alt="${FULL[c.peek][0]}${c.play ? ', playable' : ''}"></div>\n`;
    x += step;
    return s;
  }).join('');
}

function oppHandFan(cx, top, n, who) {
  let s = `<div class="hud" style="position: absolute; left: ${cx - 70}px; top: ${top}px; width: 140px; height: 70px" title="Opponent hand: ${n} cards">`;
  for (let i = 0; i < n; i++) {
    const r = (i - (n - 1) / 2) * 7;
    s += `<div style="position: absolute; left: ${50 + (i - (n - 1) / 2) * 14}px; top: 0; transform: rotate(${r}deg); transform-origin: 50% 0">${sleeve(who, 40, 56)}</div>`;
  }
  s += `<span class="zc" style="position: absolute; left: 58px; top: 44px">${n}</span></div>\n`;
  return s;
}

const PHASES = ['Início', 'Principal', 'Combate', 'Principal 2', 'Final'];
function phasePill(x, y, turn, phaseIdx, step, order) {
  return `<div class="hud pill" style="left: ${x}px; top: ${y}px">
<span class="turn">T${turn}</span>
<div style="display: flex; flex-direction: column; gap: 5px">
<div style="display: flex; gap: 6px; align-items: baseline"><span style="font: 600 13px/16px Inter, sans-serif; color: #ffffff">${PHASES[phaseIdx]}</span><span style="font: 500 12px/16px Inter, sans-serif; color: #ff8a9b">${step}</span></div>
<div style="display: flex; gap: 4px">${PHASES.map((p, i) => `<span title="${p}" style="width: 30px; height: 5px; border-radius: 3px; background: ${i === phaseIdx ? 'linear-gradient(90deg,#ff4d6a,#f2c46d)' : i < phaseIdx ? '#5a5d70' : '#262836'}"></span>`).join('')}</div>
${order ? `<div style="font: 500 11px/14px Inter, sans-serif; color: #b9bccb">${order}</div>` : ''}
</div>
</div>\n`;
}

function logChip(x, y, entries) {
  return `<div class="hud${''}" style="position: absolute; left: ${x}px; top: ${y}px; width: 320px">
<button type="button" class="logbtn" onClick="{{ toggleLog }}" aria-expanded="{{ logOpen }}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="stroke: #f2c46d; stroke-width: 2; stroke-linecap: round"><path d="M4 6h16M4 12h16M4 18h10"></path></svg><span style="flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left">${entries[entries.length - 1]}</span><span style="color: #8f93a6">{{ logLabel }}</span></button>
<sc-if value="{{ logOpen }}" hint-placeholder-val="{{ false }}"><div class="logpanel">${entries.map((e) => `<p class="log">${e}</p>`).join('')}</div></sc-if>
</div>\n`;
}

function preview(x, y, w, h) {
  return `<div class="preview" style="left: ${x}px; top: ${y}px; width: ${w}px">
<div style="width: ${w}px; height: ${h}px; border-radius: 14px; overflow: hidden; box-shadow: 0 0 0 1px rgba(255,255,255,.14), 0 24px 60px rgba(0,0,0,.75)"><img src="{{ previewSrc }}" alt="{{ previewName }}" style="display: block; width: 100%; height: 100%"></div>
<div style="font: 500 12px/16px Inter, sans-serif; color: #b9bccb; margin-top: 8px">Hover a card to inspect it</div>
</div>\n`;
}

const STEPS = [
  ['Untap', '<path d="M20 12a8 8 0 1 1-2.6-5.9"></path><path d="M20 4v5h-5"></path>'],
  ['Upkeep', '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9"></path>'],
  ['Draw', '<rect x="6" y="3" width="12" height="18" rx="2"></rect><path d="M10 8h4"></path>'],
  ['Main 1', '<path d="M12 3l8 9-8 9-8-9z"></path>'],
  ['Attackers', '<path d="M14.5 17.5L3 6V3h3l11.5 11.5"></path><path d="M13 19l6-6M16 16l4 4"></path>'],
  ['Blockers', '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"></path>'],
  ['Damage', '<path d="M12 2l2.2 6.2L20 6l-3.2 5.4L22 14l-6 .6L17 21l-5-4-5 4 1-6.4-6-.6 5.2-2.6L4 6l5.8 2.2z"></path>'],
  ['Main 2', '<path d="M12 3l8 9-8 9-8-9z"></path><path d="M12 9v6"></path>'],
  ['End', '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"></path>'],
];
function dock(x, y, primary, secondary, status, turn, now, order) {
  const icons = STEPS.map(([n, d], i) => {
    const cls = i === now ? 'ph now' : i < now ? 'ph done' : 'ph';
    const col = i === now ? '#1f1505' : '#d6d8e3';
    return `<span class="${cls}" title="${n}"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" role="img" aria-label="${n}" style="stroke: ${col}; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round">${d}</svg></span>`;
  }).join('');
  return `<div class="hud live" style="position: absolute; left: ${x}px; top: ${y}px; width: 220px; display: flex; flex-direction: column; gap: 10px; z-index: 25">
<div style="display: flex; align-items: center; gap: 8px; font: 600 13px/16px Inter, sans-serif; color: #ffffff"><span class="dot"></span>${status}</div>
<div style="display: flex; flex-direction: column; gap: 6px"${order ? ` title="${order}"` : ''}>
<div style="display: flex; justify-content: space-between; font: 600 12px/16px Inter, sans-serif"><span style="color: #f2c46d">Turn ${turn}</span><span style="color: #ffffff">${STEPS[now][0]}</span></div>
<div class="phases">${icons}</div>
</div>
<button type="button" class="primary">${primary}</button>
<button type="button" class="secondary">${secondary}</button>
<label class="auto">Auto-pass<input type="checkbox" aria-label="Auto-pass" style="position: absolute; opacity: 0; width: 1px; height: 1px"><span class="sw"><span></span></span></label>
</div>
`;
}

const settings = (x, y) => `<button type="button" class="hud icon" aria-label="Table settings" style="position: absolute; left: ${x}px; top: ${y}px"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="stroke: #d6d8e3; stroke-width: 2; stroke-linecap: round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"></path><circle cx="16" cy="7" r="2"></circle><circle cx="10" cy="17" r="2"></circle></svg></button>\n`;

export const STYLE = `
body{margin:0}
a{color:#f2c46d}a:hover{color:#ffe2a3}
@keyframes atkPulse{0%,100%{box-shadow:0 0 0 2px #ff4d6a,0 0 18px 3px rgba(255,77,106,.55),0 12px 24px rgba(0,0,0,.6)}50%{box-shadow:0 0 0 2px #ff8094,0 0 34px 9px rgba(255,77,106,.85),0 12px 24px rgba(0,0,0,.6)}}
@keyframes tgtPulse{0%,100%{box-shadow:0 0 0 3px #a78bff,0 0 18px 4px rgba(167,139,255,.55)}50%{box-shadow:0 0 0 3px #d3c6ff,0 0 34px 10px rgba(167,139,255,.9)}}
@keyframes sheen{0%{background-position:150% 0}100%{background-position:-60% 0}}
@keyframes foil{0%{background-position:0% 50%}100%{background-position:300% 50%}}
@keyframes flow{to{stroke-dashoffset:-32}}
@keyframes glowGold{0%,100%{box-shadow:0 0 0 3px #f2c46d,0 0 16px rgba(242,196,109,.5),0 14px 28px rgba(0,0,0,.6)}50%{box-shadow:0 0 0 3px #ffe2a3,0 0 30px rgba(242,196,109,.9),0 14px 28px rgba(0,0,0,.6)}}
@keyframes activeRing{0%,100%{filter:brightness(1)}50%{filter:brightness(1.25)}}
.c{position:absolute;isolation:isolate;border-radius:10px;background:#07080d;box-shadow:-6px 0 12px rgba(0,0,0,.7),0 10px 22px rgba(0,0,0,.6);transition:transform .18s ease;cursor:pointer}
.c::before{content:'';position:absolute;inset:0;border-radius:10px;padding:3px;background:linear-gradient(135deg,var(--b1,#c4cad6) 0%,var(--b1,#c4cad6) 30%,var(--b2,#c4cad6) 36%,var(--b2,#c4cad6) 64%,var(--b3,#c4cad6) 70%,var(--b3,#c4cad6) 100%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;z-index:3;pointer-events:none}
.c::after{content:'';position:absolute;inset:0;border-radius:10px;background:linear-gradient(160deg,rgba(255,255,255,.22) 0%,rgba(255,255,255,0) 34%);z-index:2;pointer-events:none}
.c:hover{transform:translateY(-5px) scale(1.05);z-index:30}
.c.tap:hover{transform:rotate(20deg) scale(1.06)}
.art{display:block;width:100%;height:100%;object-fit:cover;border-radius:10px}
.nm{position:absolute;left:0;right:0;top:0;height:22px;padding:0 8px;box-sizing:border-box;border-radius:10px 10px 0 0;background:linear-gradient(rgba(7,8,13,.94),rgba(7,8,13,.6));font:600 11.5px/22px Inter,sans-serif;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;z-index:4}
.pt{position:absolute;right:-8px;bottom:-10px;min-width:46px;height:30px;padding:0 7px;box-sizing:border-box;border-radius:8px;background:linear-gradient(#ffffff,#d9dce6);color:#07080d;font:800 17px/30px Inter,sans-serif;text-align:center;font-variant-numeric:tabular-nums;box-shadow:0 0 0 2px #07080d,0 5px 12px rgba(0,0,0,.55);z-index:5}
.pt.sm{min-width:38px;height:24px;font-size:14px;line-height:24px;right:-6px;bottom:-8px}
.pt .up{color:#0f8a45}
.realmode .kws{top:auto;bottom:10px}
.realmode .tap{transform:rotate(90deg)}
.realmode .tap:hover{transform:rotate(90deg) scale(1.06)}
.realmode .tap .art{filter:grayscale(.85) brightness(.42) contrast(1.15)}
.realmode .tap .pt{transform:rotate(-90deg)}
.realmode .c,.realmode .art,.realmode .c::before,.realmode .c::after,.realmode .sheen{border-radius:7px}
.kws{position:absolute;left:6px;top:27px;display:flex;gap:4px;z-index:4}
.kw{width:24px;height:24px;border-radius:12px;background:rgba(7,8,13,.85);box-shadow:0 0 0 1px rgba(255,255,255,.25);display:flex;align-items:center;justify-content:center}
.tap{transform:rotate(20deg)}
.tap .art{filter:grayscale(.85) brightness(.5) contrast(1.15)}
.sheen{position:absolute;inset:0;border-radius:10px;background:linear-gradient(105deg,transparent 35%,rgba(94,225,255,.4) 50%,transparent 65%);background-size:250% 100%;animation:sheen 2.6s ease-in-out infinite;z-index:2;pointer-events:none}
.tapb{position:absolute;right:7px;top:28px;width:30px;height:30px;border-radius:15px;background:#07080d;box-shadow:0 0 0 2px #5ee1ff,0 0 14px #5ee1ff;display:flex;align-items:center;justify-content:center;z-index:5}
.tapb.mid{right:auto;top:50%;left:50%;width:26px;height:26px;margin:-13px 0 0 -13px}
.atk{animation:atkPulse 1.3s ease-in-out infinite}
.tgt{animation:tgtPulse 1.3s ease-in-out infinite}
.flag{position:absolute;right:-9px;top:-11px;width:28px;height:28px;border-radius:14px;display:flex;align-items:center;justify-content:center;z-index:6;box-shadow:0 0 0 2px #07080d}
.flag.red{background:#ff4d6a;box-shadow:0 0 0 2px #07080d,0 0 14px #ff4d6a}
.flag.violet{background:#8b6cff;box-shadow:0 0 0 2px #07080d,0 0 14px #a78bff}
.count{position:absolute;right:-10px;top:-12px;height:24px;padding:0 8px;border-radius:12px;background:linear-gradient(#ffe2a3,#f2c46d);color:#2a1d05;font:800 13px/24px Inter,sans-serif;box-shadow:0 0 0 2px #07080d,0 0 12px rgba(242,196,109,.6);z-index:6}
.equip .art{filter:brightness(.85)}
.eqb{position:absolute;left:5px;top:50%;width:26px;height:26px;margin-top:-13px;border-radius:13px;background:#07080d;box-shadow:0 0 0 2px var(--b1);display:flex;align-items:center;justify-content:center;z-index:4}
.ghost{pointer-events:none}
.ghost .art{filter:brightness(.72)}
.ghost{box-shadow:4px 0 10px rgba(0,0,0,.7)}
.pips{position:absolute;left:5px;bottom:5px;display:flex;gap:3px;z-index:5}
.pips span{width:13px;height:13px;border-radius:7px;box-shadow:0 0 0 2px #07080d,0 0 8px rgba(0,0,0,.6)}
.tap .pips{opacity:.6}
.cmdz{position:absolute;display:flex;flex-direction:column;gap:5px}
.cmdl{font:600 11px/14px Inter,sans-serif;color:#f2c46d}
.foil{position:absolute;inset:0;border-radius:10px;background:linear-gradient(115deg,transparent 20%,rgba(255,110,200,.3) 35%,rgba(110,220,255,.3) 50%,rgba(255,236,130,.3) 65%,transparent 80%);background-size:300% 100%;mix-blend-mode:color-dodge;animation:foil 5s linear infinite;z-index:2;pointer-events:none}
.slv{position:relative;border-radius:7px;background:radial-gradient(circle at 50% 38%,var(--s1) 0,var(--s2) 58%,var(--s3) 100%);box-shadow:inset 0 0 0 2px var(--rim),inset 0 0 0 4px rgba(0,0,0,.35),0 4px 10px rgba(0,0,0,.5);overflow:hidden}
.slv::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(45deg,rgba(255,255,255,.07) 0 2px,transparent 2px 9px);pointer-events:none}
.emb{position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;transform:rotate(45deg);box-shadow:0 0 0 2px var(--rim),0 0 12px var(--s1);background:var(--s3)}
.pile{border-radius:7px;box-shadow:3px -3px 0 #1a1c26,6px -6px 0 #11121a}
.zone{position:relative;display:flex;flex-direction:column;align-items:center}
.zc{position:absolute;bottom:-9px;left:50%;transform:translateX(-50%);min-width:26px;height:20px;padding:0 6px;box-sizing:border-box;border-radius:10px;background:#07080d;box-shadow:0 0 0 1px rgba(255,255,255,.22);font:700 12px/20px Inter,sans-serif;color:#ffffff;text-align:center;font-variant-numeric:tabular-nums}
.gy{border-radius:7px;overflow:hidden;box-shadow:0 0 0 1px rgba(255,255,255,.2)}
.gy img{width:100%;height:100%;object-fit:cover;filter:saturate(.8) brightness(.75)}
.ex{border-radius:7px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.25);background:repeating-linear-gradient(-45deg,rgba(255,255,255,.04) 0 4px,transparent 4px 8px)}
.por{position:absolute;border-radius:50%;overflow:hidden;z-index:8}
.por img{width:100%;height:100%;object-fit:cover}
.por.active{animation:activeRing 2s ease-in-out infinite}
.life{position:absolute;width:72px;height:32px;border-radius:16px;background:#07080d;font:600 22px/32px Spectral,serif;color:#ffffff;text-align:center;font-variant-numeric:tabular-nums;z-index:9}
.who{position:absolute;display:flex;flex-direction:column;gap:2px}
.who b{font:500 17px/22px Spectral,serif;color:#ffffff}
.who span{font:500 12px/16px Inter,sans-serif;color:#b9bccb}
.hand{position:absolute;padding:3px;box-sizing:border-box;border-radius:12px;background:linear-gradient(135deg,var(--s1),var(--s2) 50%,var(--s3));box-shadow:0 12px 26px rgba(0,0,0,.65);transform-origin:50% 100%;transition:transform .18s ease,top .18s ease;cursor:pointer}
.hand img{display:block;width:100%;height:100%;border-radius:9px}
.hand.play{animation:glowGold 1.6s ease-in-out infinite}
.hand:hover{top:690px !important;transform:none !important;z-index:40}
.hud{opacity:.45;transition:opacity .25s ease}
.hud:hover,.hud.live{opacity:1}
.pill{position:absolute;display:flex;align-items:center;gap:12px;padding:10px 16px 10px 10px;border-radius:999px;background:rgba(9,10,16,.8);box-shadow:0 0 0 1px rgba(255,255,255,.1),0 10px 24px rgba(0,0,0,.5);z-index:20}
.turn{width:40px;height:40px;border-radius:20px;background:linear-gradient(135deg,#ffe2a3,#f2c46d 50%,#b4842d);color:#2a1d05;font:700 15px/40px Inter,sans-serif;text-align:center}
.logbtn{width:100%;min-height:44px;display:flex;align-items:center;gap:10px;padding:0 14px;border:0;border-radius:22px;background:rgba(9,10,16,.82);box-shadow:0 0 0 1px rgba(255,255,255,.1);color:#d6d8e3;font:500 13px/18px Inter,sans-serif;cursor:pointer}
.logpanel{margin-top:8px;padding:12px 14px;border-radius:14px;background:rgba(9,10,16,.92);box-shadow:0 0 0 1px rgba(255,255,255,.1),0 16px 36px rgba(0,0,0,.6);display:flex;flex-direction:column;gap:8px}
.log{margin:0;font:400 12.5px/17px Inter,sans-serif;color:#b9bccb}
.log b{font-weight:600;color:#ffffff}
.preview{position:absolute;z-index:35}
.dot{width:9px;height:9px;border-radius:5px;background:#4ade80;box-shadow:0 0 10px #4ade80}
.primary{height:56px;border:0;border-radius:12px;background:#f2c46d;color:#1f1505;font:700 18px/1 Inter,sans-serif;letter-spacing:.01em;display:flex;align-items:center;justify-content:center;gap:10px;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(255,255,255,.35),0 0 0 1px #7a5a1c,0 10px 22px rgba(0,0,0,.55)}
.primary:hover{filter:brightness(1.08)}
.kbd{font:700 12px/1 Inter,sans-serif;padding:4px 6px;border-radius:5px;background:rgba(42,29,5,.16)}
.secondary{height:46px;border:0;border-radius:12px;background:rgba(20,22,32,.9);color:#ffffff;font:600 16px/1 Inter,sans-serif;box-shadow:inset 0 0 0 1px rgba(255,255,255,.18);cursor:pointer}
.phases{display:flex;gap:3px}
.ph{width:22px;height:22px;border-radius:6px;display:flex;align-items:center;justify-content:center;background:rgba(9,10,16,.85);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}
.ph.done{opacity:.55}
.ph.now{background:#f2c46d;box-shadow:0 0 12px rgba(242,196,109,.7)}
.secondary:hover{box-shadow:inset 0 0 0 1px #f2c46d}
.auto{position:relative;display:flex;align-items:center;justify-content:space-between;min-height:44px;font:500 13px/16px Inter,sans-serif;color:#d6d8e3;cursor:pointer}
.sw{position:relative;width:38px;height:22px;border-radius:11px;background:#262836;box-shadow:inset 0 0 0 1px rgba(255,255,255,.2)}
.sw span{position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:8px;background:#b9bccb}
.icon{width:44px;height:44px;border:0;border-radius:12px;background:rgba(9,10,16,.8);box-shadow:0 0 0 1px rgba(255,255,255,.1);display:flex;align-items:center;justify-content:center;cursor:pointer}
.flow{stroke-dasharray:3 13;animation:flow .7s linear infinite}
.panel{position:absolute;border-radius:22px}
.cdmg{display:flex;gap:6px}
.cdmg span{height:22px;padding:0 8px;border-radius:11px;background:rgba(9,10,16,.85);box-shadow:0 0 0 1px rgba(255,255,255,.14);font:600 11px/22px Inter,sans-serif;color:#d6d8e3;white-space:nowrap}
`;

export function page(title, body, defaultPeek, w, h, choice = false) {
  const ext = choice === true ? { style: CHOICE_STYLE, state: ", demo: 'search', pickId: null, modes: [0, 0, 0], ability: null", method: CHOICE_METHOD, vals: 'choiceVals' } : choice || { style: '', state: '', method: '', vals: '' };
  const props = JSON.stringify({ $preview: { width: w, height: h } });
  const P = JSON.stringify(Object.fromEntries(Object.entries(FULL).map(([k, [n, s]]) => [k, { n, s }])));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&amp;family=Spectral:wght@500;600&amp;display=swap" rel="stylesheet">
<style>${STYLE}${ext.style}${ext.vals && !ext.style.includes(".seg{") ? CHOICE_STYLE.match(/\.seg[^}]*}/g).join("") : ""}</style>
</helmet>
${body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${props}'>
const PREVIEWS = ${P};
class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { peek: '${defaultPeek}', logOpen: false${ext.state} };
  }
${ext.method}  renderVals() {
    const peek = {};
    Object.keys(PREVIEWS).forEach((k) => { peek[k] = () => this.setState({ peek: k }); });
    const cur = PREVIEWS[this.state.peek] || PREVIEWS['${defaultPeek}'];
    return {
      peek,
      previewSrc: cur.s,
      previewName: cur.n,
      logOpen: this.state.logOpen,
      logLabel: this.state.logOpen ? 'Close' : 'Log',
      toggleLog: () => this.setState({ logOpen: !this.state.logOpen }),${ext.vals ? `\n      ...this.${ext.vals}(),` : ''}
    };
  }
}
</script>
</body>
</html>
`;
}

// ---------------- 1v1 ----------------
function oneVsOne(real, overlay) {
  arrowN = 0; REALMODE = real;
  const W = 1440, H = 900, cx = 720;
  const L = real
    ? { land: [70, 98, 12], cre: [104, 145, 22], oppLandY: 104, oppCreY: 214, myCreY: 410, myLandY: 572, seam: 366 }
    : { land: [92, 66, 16], cre: [148, 108, 26], oppLandY: 110, oppCreY: 196, myCreY: 466, myLandY: 590, seam: 384 };
  let s = `<div class="${real ? 'realmode' : ''}" style="position: relative; width: ${W}px; height: ${H}px; overflow: hidden; font-family: Inter, sans-serif; color: #ffffff; background: radial-gradient(110% 62% at 50% -4%, rgba(79,163,255,.42), rgba(79,163,255,0) 62%), radial-gradient(110% 62% at 50% 104%, rgba(255,90,61,.42), rgba(255,90,61,0) 62%), radial-gradient(ellipse at 50% 50%, #1b1f33 0%, #0d0f1a 70%, #07080d 100%)">\n`;
  s += `<div style="position: absolute; left: 0; right: 0; top: ${L.seam}px; height: 2px; background: linear-gradient(90deg, rgba(242,196,109,0), rgba(242,196,109,.75) 30%, rgba(242,196,109,.75) 70%, rgba(242,196,109,0)); box-shadow: 0 0 18px rgba(242,196,109,.5)"></div>\n`;
  s += `<div style="position: absolute; left: 0; right: 0; top: ${L.seam - 80}px; height: 162px; background: radial-gradient(60% 100% at 50% 50%, rgba(255,77,106,.12), rgba(255,77,106,0) 70%)"></div>\n`;

  const oppLands = adapt([
    { name: 'Island', img: IMG.island, land: true }, { name: 'Island', img: IMG.island, land: true, tapped: true },
    { name: 'Plains', img: IMG.plains, land: true }, { name: 'Plains', img: IMG.plains, land: true },
    { name: 'Sol Ring', img: IMG.solring, land: true },
  ]);
  s += row(oppLands, L.oppLandY, ...L.land.slice(0, 2), L.land[2], cx, { opp: true });
  const oppCre = adapt([
    { name: 'Serra Angel', img: IMG.serra, pt: '4/4', kws: ['fly', 'vig'], tgt: true, peek: 'serra' },
    { name: 'Hero of Bladehold', img: IMG.hero, pt: '3/4', tapped: true, peek: 'hero' },
    { name: 'Mulldrifter', img: IMG.mulldrifter, pt: '2/2', kws: ['fly'], peek: 'mulldrifter' },
    { name: 'Soul Warden', img: IMG.warden, pt: '1/1' },
  ]);
  s += row(oppCre, L.oppCreY, L.cre[0], L.cre[1], L.cre[2] + 2, cx, { opp: true });
  const myCre = adapt([
    { name: 'Thragtusk', img: IMG.thragtusk, pt: '<span class="up">7</span>/3', atk: true, equip: IMG.bonesplitter },
    { name: 'Hulking Raptor', img: IMG.raptor, pt: '5/3' },
    { name: 'Goblin Guide', img: IMG.guide, pt: '2/2', kws: ['haste'], atk: true, peek: 'guide' },
    { name: 'Grizzly Bears', img: IMG.bears, pt: '2/2', pile: 3, peek: 'bears' },
    { name: 'Thrashing Brontodon', img: IMG.brontodon, pt: '3/4' },
  ]);
  s += row(myCre, L.myCreY, ...L.cre, cx);
  const myLands = adapt([
    { name: 'Mountain', img: IMG.mountain, land: true }, { name: 'Mountain', img: IMG.mountain, land: true, tapped: true },
    { name: 'Forest', img: IMG.forest, land: true, tapped: true }, { name: 'Forest', img: IMG.forest, land: true },
    { name: 'Stomping Ground', img: IMG.stomping, land: true },
  ]);
  s += row(myLands, L.myLandY, ...L.land, cx);

  s += `<div style="position: absolute; left: 1206px; top: 96px; display: flex; align-items: baseline; gap: 8px; z-index: 22"><span style="font: 500 16px/20px Spectral, serif; color: #ffffff">Stack</span><span style="font: 600 12px/20px Inter, sans-serif; color: #b9bccb">1 · you cast</span></div>
<div class="c tgtsrc" style="left: 1206px; top: 124px; width: 196px; height: 273px; border-radius: 12px; box-shadow: 0 0 0 3px #a78bff, 0 0 30px rgba(167,139,255,.6), 0 18px 40px rgba(0,0,0,.7); z-index: 22" onMouseEnter="{{ peek.bolt }}"><img src="${FULL.bolt[1]}" alt="Lightning Bolt on the stack" style="display: block; width: 100%; height: 100%; border-radius: 12px"></div>
<div style="position: absolute; left: 1206px; top: 406px; width: 210px; font: 500 12.5px/17px Inter, sans-serif; color: #d6d8e3; z-index: 22">Lightning Bolt <span style="color: #a78bff">→</span> Serra Angel</div>\n`;

  const T = myCre[0], G = myCre[2], S = oppCre[0];
  s += `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position: absolute; left: 0; top: 0; pointer-events: none; z-index: 21">
${arrow([T._x + T._w / 2, T._y], [T._x + 60, 300], [560, 150], [688, 100], '#ff4d6a')}
${arrow([G._x + G._w / 2, G._y], [G._x + G._w / 2 + 6, 330], [738, 210], [728, 108], '#ff4d6a')}
${arrow([1206, 250], [1040, 140], [700, 100], [S._x + S._w - 30, S._y - 4], '#a78bff', { w1: 12 })}
</svg>\n`;

  s += portrait(cx, 8, 80, IMG.oloro, 'Oloro', 38, 'oloro', false);
  s += zones(486, 12, 'oloro', 61, 4, IMG.warden, 0);
  if (real) {
    s += commander(930, 4, 60, 84, FULL.oloro[1], 'Oloro', 0, 'oloro');
    s += oppHandFan(1060, -26, 6, 'oloro');
    s += `<div class="who hud" style="left: 1130px; top: 18px"><b>Oloro</b><span>Bot · Esper · 6 in hand</span></div>\n`;
  } else {
    s += commander(784, 4, 112, 82, IMG.oloro, 'Oloro', 0, 'oloro');
    s += oppHandFan(990, -26, 6, 'oloro');
    s += `<div class="who hud" style="left: 1056px; top: 18px"><b>Oloro</b><span>Bot · Esper · 6 in hand</span></div>\n`;
  }
  s += portrait(cx, 676, 80, IMG.gishath, 'You', 40, 'me', true);
  s += zones(486, 680, 'me', 58, 7, IMG.raptor, 1);
  s += real ? commander(784, 676, 66, 92, FULL.gishath[1], 'Gishath', 2, 'gishath') : commander(784, 672, 112, 82, IMG.gishath, 'Gishath', 2, 'gishath');
  s += hand([{ peek: 'inferno' }, { peek: 'chain', play: true }, { peek: 'confluence' }, { peek: 'mountainFull', play: true }, { peek: 'bears' }], cx, 796, 168, 234, 116);

  s += logChip(20, 18, ['<b>Oloro</b> gained 1 life (Soul Warden).', '<b>You</b> attacked with Thragtusk and Goblin Guide.', '<b>Goblin Guide</b> revealed Island: it goes to Oloro’s hand.', '<b>You</b> cast Lightning Bolt targeting Serra Angel.']);
  s += settings(1376, 16);
  s += preview(20, 440, 228, 318);
  s += dock(1204, 636, 'Resolve', 'End turn', 'Your priority', 7, 4, '');
  if (overlay) s += overlay({ myLands, real });
  s += `</div>`;
  if (real) s = s.replace('<b>Oloro</b> gained 1 life (Soul Warden).', '<b>Oloro</b> cast Starfield Shepherd.').replace('with Thragtusk and', 'with Thrun and');
  if (overlay) return page(real ? 'Choices — Realistic' : 'Choices — Compact', s, 'serra', W, H, true);
  return page(real ? 'Table 1v1 — Realistic' : 'Table 1v1 — combat', s, 'serra', W, H);
}

// ---------------- 4 players ----------------
function fourPlayers(real) {
  arrowN = 0; REALMODE = real;
  const W = 1440, H = 900, cx = 720;
  const L = real
    ? { oLand: [52, 73, 8], oCre: [84, 117, 18], oLandY: 106, oCreY: 186, cdmgY: 310, land: [70, 98, 12], cre: [104, 145, 22], myCreY: 384, myLandY: 542, por: 648 }
    : { oLand: [70, 50, 12], oCre: [124, 90, 22], oLandY: 112, oCreY: 188, cdmgY: 300, land: [92, 66, 16], cre: [148, 108, 26], myCreY: 420, myLandY: 548, por: 640 };
  let s = `<div class="${real ? 'realmode' : ''}" style="position: relative; width: ${W}px; height: ${H}px; overflow: hidden; font-family: Inter, sans-serif; color: #ffffff; background: radial-gradient(40% 50% at 16% -6%, rgba(79,163,255,.4), rgba(79,163,255,0) 70%), radial-gradient(40% 50% at 50% -6%, rgba(63,208,138,.36), rgba(63,208,138,0) 70%), radial-gradient(40% 50% at 84% -6%, rgba(63,214,224,.4), rgba(63,214,224,0) 70%), radial-gradient(110% 60% at 50% 106%, rgba(255,90,61,.42), rgba(255,90,61,0) 62%), radial-gradient(ellipse at 50% 50%, #1b1f33 0%, #0d0f1a 70%, #07080d 100%)">\n`;
  s += `<div style="position: absolute; left: 0; right: 0; top: 344px; height: 2px; background: linear-gradient(90deg, rgba(242,196,109,0), rgba(242,196,109,.75) 30%, rgba(242,196,109,.75) 70%, rgba(242,196,109,0)); box-shadow: 0 0 18px rgba(242,196,109,.5)"></div>\n`;

  const opps = [
    { who: 'oloro', name: 'Oloro', sub: 'Bot · Esper', life: 38, img: IMG.oloro, peek: 'oloro', lib: 61, gy: 4, gyImg: IMG.warden, hand: 6, cmd: 'from you 0 · from Urza 0', tax: 0,
      lands: [{ name: 'Island', img: IMG.island }, { name: 'Island', img: IMG.island, tapped: true }, { name: 'Plains', img: IMG.plains }, { name: 'Sol Ring', img: IMG.solring }],
      cre: [{ name: 'Serra Angel', img: IMG.serra, pt: '4/4', kws: ['fly', 'vig'], peek: 'serra' }, { name: 'Hero of Bladehold', img: IMG.hero, pt: '3/4', tapped: true, peek: 'hero' }, { name: 'Soul Warden', img: IMG.warden, pt: '1/1' }] },
    { who: 'muldrotha', name: 'Muldrotha', sub: 'Bot · Sultai', life: 27, img: IMG.muldrotha, peek: 'muldrotha', lib: 54, gy: 12, gyImg: IMG.cobra, hand: 3, cmd: 'from you 6 · from Urza 0', tax: 2,
      lands: [{ name: 'Swamp', img: IMG.swamp }, { name: 'Breeding Pool', img: IMG.breeding, tapped: true }, { name: 'Golgari Rot Farm', img: IMG.rotfarm }, { name: 'Arcane Signet', img: IMG.signet, tapped: true }],
      cre: [{ name: 'Uro, Titan of Nature’s Wrath', img: IMG.uro, pt: '6/6' }, { name: 'Lotus Cobra', img: IMG.cobra, pt: '2/1', tapped: true }, { name: 'Dryad of the Ilysian Grove', img: IMG.dryad, pt: '2/4' }] },
    { who: 'urza', name: 'Urza', sub: 'Bot · Mono blue', life: 31, img: IMG.urza, peek: 'urza', lib: 57, gy: 5, gyImg: IMG.sculptor, hand: 4, cmd: 'from you 0 · from Muldrotha 0', tax: 0, attacked: true,
      lands: [{ name: 'Seat of the Synod', img: IMG.seat }, { name: 'Island', img: IMG.island }, { name: 'Thought Vessel', img: IMG.vessel }, { name: 'Command Tower', img: IMG.tower, tapped: true }],
      cre: [{ name: 'Myr Battlesphere', img: IMG.battlesphere, pt: '4/7' }, { name: 'Wurmcoil Engine', img: IMG.wurmcoil, pt: '6/6', kws: ['death', 'life'] }, { name: 'Etherium Sculptor', img: IMG.sculptor, pt: '1/2' }] },
  ];
  const PW = 464, PX = [8, 488, 968];
  const portraits = [];
  opps.forEach((o, i) => {
    const x0 = PX[i], pcx = x0 + PW / 2;
    const ring = o.attacked ? `box-shadow: 0 0 0 2px rgba(255,77,106,.85), 0 0 40px rgba(255,77,106,.35), inset 0 0 60px rgba(255,77,106,.12);` : `box-shadow: 0 0 0 1px rgba(255,255,255,.08);`;
    s += `<div class="panel" style="left: ${x0}px; top: 8px; width: ${PW}px; height: 326px; background: linear-gradient(180deg, ${TINT[o.who]}26, rgba(9,10,16,0) 70%); ${ring}"></div>\n`;
    s += portrait(pcx, 16, 66, o.img, o.name, o.life, o.who, false);
    portraits.push([pcx, 16 + 66]);
    s += `<div class="who hud" style="left: ${x0 + 16}px; top: 16px"><b>${o.name}</b><span>${o.sub}</span><span>${o.hand} in hand</span></div>\n`;
    s += `<div class="hud" style="position: absolute; left: ${pcx - 96}px; top: 14px" title="Library: ${o.lib}"><div class="pile">${sleeve(o.who, 40, 56)}</div><span class="zc" style="bottom: -9px">${o.lib}</span></div>\n`;
    s += real ? commander(pcx + 50, 4, 52, 73, FULL[o.peek][1], o.name, o.tax, o.peek) : commander(pcx + 50, 6, 92, 66, o.img, o.name, o.tax, o.peek);
    s += row(adapt(o.lands.map((l) => ({ ...l, land: true }))), L.oLandY, ...L.oLand, pcx, { opp: true });
    s += row(adapt(o.cre), L.oCreY, ...L.oCre, pcx, { opp: true, small: true });
    s += `<div class="hud cdmg" style="position: absolute; left: ${x0 + 16}px; top: ${L.cdmgY}px"><span>Commander damage: ${o.cmd}</span></div>\n`;
    if (o.attacked) s += `<div style="position: absolute; left: ${x0 + PW - 150}px; top: ${L.cdmgY}px; height: 22px; padding: 0 10px; border-radius: 11px; background: #ff4d6a; font: 700 11px/22px Inter, sans-serif; color: #ffffff; box-shadow: 0 0 14px rgba(255,77,106,.7)">Under attack</div>\n`;
  });

  const myCre = adapt([
    { name: 'Thragtusk', img: IMG.thragtusk, pt: '<span class="up">7</span>/3', atk: true, equip: IMG.bonesplitter },
    { name: 'Hulking Raptor', img: IMG.raptor, pt: '5/3' },
    { name: 'Goblin Guide', img: IMG.guide, pt: '2/2', kws: ['haste'], atk: true, peek: 'guide' },
    { name: 'Grizzly Bears', img: IMG.bears, pt: '2/2', pile: 3, peek: 'bears' },
    { name: 'Thrashing Brontodon', img: IMG.brontodon, pt: '3/4' },
  ]);
  s += row(myCre, L.myCreY, ...L.cre, cx);
  const myLands = adapt([
    { name: 'Mountain', img: IMG.mountain, land: true }, { name: 'Mountain', img: IMG.mountain, land: true, tapped: true },
    { name: 'Forest', img: IMG.forest, land: true, tapped: true }, { name: 'Forest', img: IMG.forest, land: true },
    { name: 'Stomping Ground', img: IMG.stomping, land: true },
  ]);
  s += row(myLands, L.myLandY, ...L.land, cx);

  const T = myCre[0], G = myCre[2], U = portraits[2];
  s += `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position: absolute; left: 0; top: 0; pointer-events: none; z-index: 21">
${arrow([T._x + T._w / 2, T._y], [T._x + 120, 250], [980, 210], [U[0] - 30, U[1] + 22], '#ff4d6a')}
${arrow([G._x + G._w / 2, G._y], [G._x + 140, 280], [1080, 230], [U[0] + 6, U[1] + 26], '#ff4d6a')}
</svg>\n`;

  s += portrait(cx, L.por, 80, IMG.gishath, 'You', 34, 'me', true);
  s += zones(486, L.por + 4, 'me', 58, 7, IMG.raptor, 1);
  s += real ? commander(784, L.por, 66, 92, FULL.gishath[1], 'Gishath', 2, 'gishath') : commander(784, 636, 112, 82, IMG.gishath, 'Gishath', 2, 'gishath');
  s += `<div class="hud cdmg" style="position: absolute; left: 486px; top: ${real ? 760 : 744}px"><span>Commander damage taken: Oloro 0 · Muldrotha 9 · Urza 0</span></div>\n`;
  s += hand([{ peek: 'inferno' }, { peek: 'chain', play: true }, { peek: 'confluence' }, { peek: 'mountainFull', play: true }, { peek: 'bears' }], cx, 796, 168, 234, 116);

  s += logChip(20, 846, ['<b>Muldrotha</b> played Breeding Pool from the graveyard.', '<b>Urza</b> created a Construct.', '<b>You</b> cast Gishath from the command zone (tax 2).', '<b>You</b> attacked Urza with Thragtusk and Goblin Guide.']);
  s += settings(1384, 352);
  s += preview(20, 452, 200, 279);
  s += dock(1204, 636, 'Confirm attack', 'Cancel', 'Choose attackers', 7, 4, 'Turn order: you → Oloro → Muldrotha → Urza');
  s += `</div>`;
  if (real) s = s.replace('with Thragtusk and', 'with Thrun and');
  return page(real ? 'Commander table — 4 players, Realistic' : 'Commander table — 4 players', s, 'urza', W, H);
}


// ---------------- choice screens (search, modes, abilities) ----------------
const CH = {
  foothillsArt: B('bccf3151b6ba1f3121804fc695266a0d'), foothillsFull: B('d60c5f0395d71f3f2c477e3ee307c618'),
  confluenceArt: B('0c3fdf166859855dab7f4e3375fe03f8'),
};
const CHOICE_STYLE = `
.scrim{position:absolute;inset:0;background:rgba(5,6,10,.62);z-index:50}
.modal{position:absolute;z-index:51;box-sizing:border-box;padding:28px;border-radius:20px;background:rgba(14,15,24,.97);box-shadow:0 0 0 1px rgba(255,255,255,.1),0 30px 80px rgba(0,0,0,.75);display:flex;flex-direction:column;gap:20px}
.eyebrow{font:600 12px/16px Inter,sans-serif;color:#f2c46d}
.mtitle{margin:0;font:700 26px/32px Inter,sans-serif;color:#ffffff}
.mtext{margin:0;font:400 14px/20px Inter,sans-serif;color:#c9ccd8}
.counter{height:34px;padding:0 14px;border-radius:17px;background:#07080d;box-shadow:0 0 0 1px rgba(255,255,255,.18);font:700 15px/34px Inter,sans-serif;color:#ffffff;white-space:nowrap}
.chip{height:34px;padding:0 14px;border:0;border-radius:17px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);font:600 13px/34px Inter,sans-serif;color:#c9ccd8;cursor:pointer}
.chip.on{background:rgba(242,196,109,.16);box-shadow:inset 0 0 0 1px #f2c46d;color:#ffe2a3}
.opt{position:relative;border:0;padding:0;background:none;display:flex;flex-direction:column;align-items:center;gap:12px;cursor:pointer;color:#ffffff}
.ocard{position:relative;padding:3px;border-radius:12px;background:linear-gradient(135deg,var(--b1) 0%,var(--b1) 46%,var(--b2) 54%,var(--b2) 100%);box-shadow:-6px 0 12px rgba(0,0,0,.7),0 12px 26px rgba(0,0,0,.6);transition:transform .18s ease,box-shadow .18s ease}
.ocard img{display:block;width:100%;height:100%;object-fit:cover;border-radius:9px}
.ocard .nm{border-radius:9px 9px 0 0;left:3px;right:3px;top:3px}
.oghost{position:absolute;top:0;padding:3px;border-radius:12px;background:linear-gradient(135deg,var(--b1) 0%,var(--b1) 46%,var(--b2) 54%,var(--b2) 100%);box-shadow:-6px 0 12px rgba(0,0,0,.7)}
.oghost img{display:block;width:100%;height:100%;object-fit:cover;border-radius:9px;filter:brightness(.6)}
.opt:hover .ocard{transform:translateY(-6px)}
.opt.on .ocard{transform:translateY(-12px);box-shadow:0 0 0 3px #f2c46d,0 0 34px rgba(242,196,109,.75),0 16px 30px rgba(0,0,0,.6)}
.check{display:none;position:absolute;right:-10px;top:-12px;width:32px;height:32px;border-radius:16px;background:#f2c46d;box-shadow:0 0 0 3px #07080d,0 0 14px rgba(242,196,109,.8);align-items:center;justify-content:center;z-index:6}
.opt.on .check{display:flex}
.ocap{display:flex;flex-direction:column;align-items:center;gap:2px}
.ocap b{font:600 14px/18px Inter,sans-serif;color:#ffffff}
.ocap span{font:500 12px/16px Inter,sans-serif;color:#9da1b4}
.primary.off{opacity:.38;box-shadow:none;cursor:default}
.mode{display:flex;align-items:center;gap:16px;padding:14px 16px;border-radius:14px;background:rgba(255,255,255,.04);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1)}
.mode.on{background:rgba(242,196,109,.1);box-shadow:inset 0 0 0 1px #f2c46d}
.mode p{flex:1;margin:0;font:500 15px/21px Inter,sans-serif;color:#ffffff}
.step{width:44px;height:44px;border:0;border-radius:12px;background:rgba(20,22,32,.95);box-shadow:inset 0 0 0 1px rgba(255,255,255,.2);color:#ffffff;font:700 20px/1 Inter,sans-serif;cursor:pointer}
.step:hover{box-shadow:inset 0 0 0 1px #f2c46d}
.n{width:28px;text-align:center;font:800 20px/1 Inter,sans-serif;color:#ffffff;font-variant-numeric:tabular-nums}
.seg{height:36px;padding:0 14px;border:0;border-radius:10px;background:transparent;color:#c9ccd8;font:600 13px/36px Inter,sans-serif;cursor:pointer}
.seg.on{background:#f2c46d;color:#1f1505}
.pop{position:absolute;z-index:52;width:280px;box-sizing:border-box;padding:16px;border-radius:16px;background:rgba(14,15,24,.97);box-shadow:0 0 0 1px rgba(255,255,255,.14),0 20px 50px rgba(0,0,0,.7);display:flex;flex-direction:column;gap:10px}
.pop::after{content:'';position:absolute;left:50%;bottom:-8px;width:16px;height:16px;margin-left:-8px;transform:rotate(45deg);background:rgba(14,15,24,.97);box-shadow:1px 1px 0 rgba(255,255,255,.14)}
.ab{display:flex;align-items:center;gap:12px;min-height:48px;padding:0 14px;border:0;border-radius:12px;background:rgba(255,255,255,.05);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);color:#ffffff;font:600 15px/1 Inter,sans-serif;text-align:left;cursor:pointer}
.ab:hover,.ab.on{background:rgba(242,196,109,.14);box-shadow:inset 0 0 0 1px #f2c46d}
.mana{width:24px;height:24px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;font:800 12px/1 Inter,sans-serif;color:#07080d;box-shadow:0 0 0 2px #07080d}
@keyframes ringPulse{0%,100%{box-shadow:0 0 0 3px #f2c46d,0 0 16px rgba(242,196,109,.6)}50%{box-shadow:0 0 0 3px #ffe2a3,0 0 30px rgba(242,196,109,.95)}}
.focusring{position:absolute;border-radius:10px;z-index:49;pointer-events:none;animation:ringPulse 1.4s ease-in-out infinite}
`;
const CHECK_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="stroke: #1f1505; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round"><path d="M5 12l5 5 9-10"></path></svg>`;

const CHOICE_METHOD = `
  choiceVals() {
    const st = this.state;
    const set = (o) => () => this.setState(o);
    const pick = {}, pickCls = {};
    ['mountain', 'forest', 'stomping'].forEach((k) => {
      pick[k] = () => this.setState({ pickId: st.pickId === k ? null : k });
      pickCls[k] = st.pickId === k ? 'opt on' : 'opt';
    });
    const total = st.modes.reduce((a, b) => a + b, 0);
    const inc = {}, dec = {}, mode = {}, modeCls = {};
    ['a', 'b', 'c'].forEach((k, i) => {
      inc[k] = () => { if (total < 3) { const m = st.modes.slice(); m[i] += 1; this.setState({ modes: m }); } };
      dec[k] = () => { if (st.modes[i] > 0) { const m = st.modes.slice(); m[i] -= 1; this.setState({ modes: m }); } };
      mode[k] = st.modes[i];
      modeCls[k] = st.modes[i] > 0 ? 'mode on' : 'mode';
    });
    const segCls = {};
    ['search', 'modes', 'ability'].forEach((k) => { segCls[k] = st.demo === k ? 'seg on' : 'seg'; });
    return {
      demoSearch: st.demo === 'search', demoModes: st.demo === 'modes', demoAbility: st.demo === 'ability',
      showSearch: set({ demo: 'search' }), showModes: set({ demo: 'modes' }), showAbility: set({ demo: 'ability' }),
      segCls, pick, pickCls, pickCount: st.pickId ? 1 : 0,
      confirmCls: st.pickId ? 'primary' : 'primary off',
      inc, dec, mode, modeCls, modeTotal: total,
      castCls: total === 3 ? 'primary' : 'primary off',
      chooseAbility: { r: set({ ability: 'r' }), g: set({ ability: 'g' }) },
      abilityCls: { r: st.ability === 'r' ? 'ab on' : 'ab', g: st.ability === 'g' ? 'ab on' : 'ab' },
    };
  }
`;

function option(key, name, type, count, real) {
  const art = { mountain: [IMG.mountain, FULL.mountainFull[1]], forest: [IMG.forest, B(RB.Forest)], stomping: [IMG.stomping, B(RB['Stomping Ground'])] }[key];
  const [w, h] = [176, 245];
  const img = art[1];
  const ghosts = Math.min(count - 1, 2);
  let g = '';
  for (let i = ghosts; i >= 1; i--) g += `<div class="oghost" style="left: ${-14 * i}px; width: ${w}px; height: ${h}px; ${colorVars(name)}"><img src="${img}" alt=""></div>`;
  return `<button type="button" class="{{ pickCls.${key} }}" onClick="{{ pick.${key} }}" aria-label="Choose ${name}">
<div style="position: relative; width: ${w + 6}px; height: ${h + 6}px; margin-left: ${ghosts * 14}px">${g}<div class="ocard" style="width: ${w}px; height: ${h}px; ${colorVars(name)}"><img src="${img}" alt="${name}"><span class="check">${CHECK_SVG}</span></div></div>
<div class="ocap"><b>${type}</b><span>${count} in library</span></div>
</button>`;
}

function choiceOverlay({ myLands, real }) {
  let s = '';
  // demo switcher (prototype only)
  s += `<div style="position: absolute; left: 20px; top: 846px; z-index: 60; display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 14px; background: rgba(9,10,16,.92); box-shadow: 0 0 0 1px rgba(255,255,255,.14)"><span style="padding: 0 10px; font: 600 12px/16px Inter, sans-serif; color: #9da1b4">Demo</span><button type="button" class="{{ segCls.search }}" onClick="{{ showSearch }}">Search library</button><button type="button" class="{{ segCls.modes }}" onClick="{{ showModes }}">Choose modes</button><button type="button" class="{{ segCls.ability }}" onClick="{{ showAbility }}">Activate ability</button></div>\n`;

  // A. search the library
  const thumb = true
    ? `<div class="ocard" style="width: 66px; height: 92px; flex: none; --b1: #c4cad6; --b2: #c4cad6"><img src="${CH.foothillsFull}" alt="Wooded Foothills"></div>`
    : `<div class="ocard" style="width: 104px; height: 76px; flex: none; --b1: #c4cad6; --b2: #c4cad6"><img src="${CH.foothillsArt}" alt="Wooded Foothills"></div>`;
  s += `<sc-if value="{{ demoSearch }}" hint-placeholder-val="{{ true }}"><div class="scrim"></div>
<div class="modal" role="dialog" aria-label="Search your library" style="left: 200px; top: 96px; width: 1040px">
<div style="display: flex; align-items: center; gap: 18px">${thumb}
<div style="flex: 1; display: flex; flex-direction: column; gap: 6px"><span class="eyebrow">Wooded Foothills · ability resolving</span><h2 class="mtitle">Search your library</h2><p class="mtext">Choose a Mountain or Forest card. It goes onto the battlefield, then your library is shuffled.</p></div>
<span class="counter">{{ pickCount }} / 1 chosen</span></div>
<div style="display: flex; gap: 8px"><button type="button" class="chip on">Can be chosen · 3</button><button type="button" class="chip">Whole library · 58</button></div>
<div style="display: flex; justify-content: center; align-items: flex-end; gap: 44px; padding: 16px 0 4px">
${option('mountain', 'Mountain', 'Basic Land — Mountain', 8, real)}
${option('forest', 'Forest', 'Basic Land — Forest', 7, real)}
${option('stomping', 'Stomping Ground', 'Land — Mountain Forest', 1, real)}
</div>
<div style="display: flex; justify-content: space-between; align-items: center; padding-top: 4px; box-shadow: 0 -1px 0 rgba(255,255,255,.08)">
<button type="button" class="secondary" style="width: 170px; margin-top: 16px">Find nothing</button>
<button type="button" class="{{ confirmCls }}" style="width: 260px; margin-top: 16px">Put onto battlefield</button>
</div>
</div></sc-if>\n`;

  // B. choose modes
  const cardArt = true
    ? `<div class="ocard" style="width: 230px; height: 321px; flex: none; --b1: #ff5a3d; --b2: #ff5a3d"><img src="${FULL.confluence[1]}" alt="Fiery Confluence"></div>`
    : `<div class="ocard" style="width: 230px; height: 168px; flex: none; --b1: #ff5a3d; --b2: #ff5a3d"><img src="${CH.confluenceArt}" alt="Fiery Confluence"><div class="nm">Fiery Confluence</div></div>`;
  const modeRow = (k, text) => `<div class="{{ modeCls.${k} }}"><p>${text}</p><button type="button" class="step" onClick="{{ dec.${k} }}" aria-label="Choose this mode one time less">−</button><span class="n">{{ mode.${k} }}</span><button type="button" class="step" onClick="{{ inc.${k} }}" aria-label="Choose this mode one more time">+</button></div>`;
  s += `<sc-if value="{{ demoModes }}" hint-placeholder-val="{{ false }}"><div class="scrim"></div>
<div class="modal" role="dialog" aria-label="Choose modes" style="left: 220px; top: 150px; width: 1000px">
<div style="display: flex; gap: 28px; align-items: flex-start">${cardArt}
<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 14px">
<div style="display: flex; align-items: flex-start; gap: 16px"><div style="flex: 1; display: flex; flex-direction: column; gap: 6px"><span class="eyebrow">Casting Fiery Confluence</span><h2 class="mtitle">Choose three</h2><p class="mtext">You can choose the same mode more than once.</p></div><span class="counter">{{ modeTotal }} / 3</span></div>
${modeRow('a', 'Fiery Confluence deals 1 damage to each creature.')}
${modeRow('b', 'Fiery Confluence deals 2 damage to each opponent.')}
${modeRow('c', 'Destroy target artifact.')}
</div></div>
<div style="display: flex; justify-content: space-between; align-items: center; box-shadow: 0 -1px 0 rgba(255,255,255,.08)">
<button type="button" class="secondary" style="width: 170px; margin-top: 16px">Cancel</button>
<button type="button" class="{{ castCls }}" style="width: 260px; margin-top: 16px">Cast</button>
</div>
</div></sc-if>\n`;

  // C. activate an ability: a menu on the permanent you clicked
  const land = myLands[myLands.length - 1];
  const px = Math.round(land._x + land._w / 2 - 140);
  s += `<sc-if value="{{ demoAbility }}" hint-placeholder-val="{{ false }}"><div class="focusring" style="left: ${land._x - 2}px; top: ${land._y - 2}px; width: ${land._w + 4}px; height: ${land._h + 4}px"></div>
<div class="pop" role="menu" aria-label="Stomping Ground abilities" style="left: ${px}px; top: ${land._y - 226}px">
<div style="display: flex; flex-direction: column; gap: 2px"><b style="font: 700 16px/20px Inter, sans-serif; color: #ffffff">Stomping Ground</b><span style="font: 500 12px/16px Inter, sans-serif; color: #9da1b4">Choose an ability</span></div>
<button type="button" class="{{ abilityCls.r }}" onClick="{{ chooseAbility.r }}" role="menuitem"><span class="mana" style="background: #ff5a3d">R</span>Tap: add red mana</button>
<button type="button" class="{{ abilityCls.g }}" onClick="{{ chooseAbility.g }}" role="menuitem"><span class="mana" style="background: #3fd08a">G</span>Tap: add green mana</button>
<span style="font: 400 12px/16px Inter, sans-serif; color: #9da1b4">A card with only one ability uses it straight away.</span>
</div></sc-if>\n`;
  return s;
}


// ---------------- combat: attackers, blockers, damage ----------------
const COMBAT_STYLE = `
.sv{opacity:0;transition:opacity .35s ease;pointer-events:none}
.st-attack .s-a,.st-block .s-b,.st-damage .s-d{opacity:1}
.mv{position:absolute;left:0;top:0;width:0;height:0;transition:transform .6s cubic-bezier(.2,.85,.25,1),opacity .3s ease}
.pair{transition:opacity .3s ease}
[class*="focus-"] .pair{opacity:.25}
.focus-a .pair.pa,.focus-b .pair.pb,.focus-u .pair.pu{opacity:1}
.st-block .paired .c.atk,.st-damage .paired .c.atk{animation:none}
.st-block .paired .c:not(.equip):not(.ghost),.st-damage .paired .c:not(.equip):not(.ghost){box-shadow:0 0 0 3px var(--pc),0 0 26px var(--pc),0 12px 24px rgba(0,0,0,.6)}
@keyframes blkPulse{0%,100%{box-shadow:0 0 0 3px var(--pc),0 0 14px var(--pc),0 12px 24px rgba(0,0,0,.6)}50%{box-shadow:0 0 0 4px #ffffff,0 0 40px 6px var(--pc),0 12px 24px rgba(0,0,0,.6)}}
.st-block .blk .c:not(.equip):not(.ghost),.st-damage .blk .c:not(.equip):not(.ghost){animation:blkPulse 1.1s ease-in-out infinite}
.shk{transition:transform .4s ease}
.st-block .blk .shk{transform:translateY(8px) scale(1.04)}
.st-block .arw,.st-damage .arw{transition-delay:.5s}
.impact{position:absolute;width:0;height:0;z-index:23}
.impact::before,.impact::after{content:'';position:absolute;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;border:3px solid var(--pc);box-shadow:0 0 16px var(--pc);opacity:0}
@keyframes ripple{0%{transform:scale(.3);opacity:1}100%{transform:scale(2.2);opacity:0}}
.st-block .impact::before,.st-damage .impact::before{animation:ripple 1.1s ease-out .6s infinite}
.st-block .impact::after,.st-damage .impact::after{animation:ripple 1.1s ease-out 1.15s infinite}
.st-attack .canblock .c{box-shadow:0 0 0 2px rgba(255,255,255,.35),0 10px 22px rgba(0,0,0,.6)}
.bflag{position:absolute;width:30px;height:30px;border-radius:15px;display:flex;align-items:center;justify-content:center;background:var(--pc);box-shadow:0 0 0 2px #07080d,0 0 14px var(--pc);z-index:7}
.ord{position:absolute;height:22px;padding:0 8px;border-radius:11px;background:#07080d;box-shadow:0 0 0 2px var(--pc);font:700 11px/22px Inter,sans-serif;color:#ffffff;white-space:nowrap;z-index:7}
.medal{position:absolute;width:36px;height:36px;margin:-18px 0 0 -18px;border-radius:18px;background:var(--pc);box-shadow:0 0 0 3px #07080d,0 0 22px var(--pc);display:flex;align-items:center;justify-content:center;z-index:24}
.medal::after{content:'';position:absolute;inset:-10px;border-radius:50%;border:3px solid var(--pc);opacity:0}
@keyframes clash{0%{transform:scale(.6);opacity:1}100%{transform:scale(2.4);opacity:0}}
.st-damage .medal::after{animation:clash .9s ease-out infinite}
@keyframes medalIn{0%{transform:scale(0)}70%{transform:scale(1.25)}100%{transform:scale(1)}}
.st-block .medal,.st-damage .medal{animation:medalIn .45s .5s both}
.lk{fill:none;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset .45s ease .45s}
.st-block .lk,.st-damage .lk{stroke-dashoffset:0}
@keyframes pop{0%{transform:scale(.2);opacity:0}55%{transform:scale(1.25);opacity:1}100%{transform:scale(1);opacity:1}}
.dmgn{position:absolute;width:80px;margin-left:-40px;text-align:center;font:800 40px/1 Inter,sans-serif;color:#ffffff;text-shadow:0 0 3px #07080d,0 0 14px #ff4d6a,0 3px 0 #07080d;z-index:26}
.st-damage .dmgn{animation:pop .5s cubic-bezier(.2,.9,.3,1.4) both}
.skull{position:absolute;height:24px;padding:0 8px 0 4px;border-radius:12px;display:flex;align-items:center;gap:4px;background:#07080d;box-shadow:0 0 0 2px #ff4d6a;font:700 11px/24px Inter,sans-serif;color:#ffffff;z-index:7}
.st-damage .dies .c:not(.equip) .art{filter:grayscale(1) brightness(.4) contrast(1.2);transition:filter .5s ease .35s}
.crack{position:absolute;z-index:6}
@keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}
.st-damage .dies .shk{animation:shake .45s ease .3s}
.hurt{position:absolute;height:24px;padding:0 9px;border-radius:12px;background:#07080d;box-shadow:0 0 0 2px #ffb547;font:700 11px/24px Inter,sans-serif;color:#ffe2a3;white-space:nowrap;z-index:7}
.lifehit{position:absolute;width:72px;height:32px;border-radius:16px;background:#3a0b14;font:600 22px/32px Spectral,serif;color:#ffffff;text-align:center;box-shadow:0 0 0 2px #ff4d6a,0 0 22px #ff4d6a;z-index:10}
@keyframes hitFlash{0%{box-shadow:0 0 0 3px #ff4d6a,0 0 0 6px #07080d,0 0 70px #ff4d6a}100%{box-shadow:0 0 0 3px #ff4d6a,0 0 0 6px #07080d,0 0 26px #ff4d6a}}
.porhit{position:absolute;border-radius:50%;z-index:9;pointer-events:none}
.st-damage .porhit{animation:hitFlash .8s ease-out both}
.cpanel{position:absolute;width:320px;box-sizing:border-box;padding:14px;border-radius:16px;background:rgba(9,10,16,.9);box-shadow:0 0 0 1px rgba(255,255,255,.12),0 16px 36px rgba(0,0,0,.55);display:flex;flex-direction:column;gap:8px;z-index:30}
.crow{display:flex;gap:10px;align-items:flex-start;width:100%;padding:9px 10px;border:0;border-radius:12px;background:rgba(255,255,255,.04);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);text-align:left;color:#ffffff;cursor:pointer}
.crow:hover,.crow.on{box-shadow:inset 0 0 0 2px var(--pc);background:rgba(255,255,255,.07)}
.crow i{flex:none;width:12px;height:12px;margin-top:3px;border-radius:6px;background:var(--pc);box-shadow:0 0 10px var(--pc)}
.crow b{display:block;font:600 13px/18px Inter,sans-serif}
.crow span{display:block;font:400 12px/16px Inter,sans-serif;color:#b9bccb}
`;
const SHIELD = (c = '#07080d', s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="stroke: ${c}; stroke-width: 2.6; stroke-linejoin: round"><path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"></path></svg>`;
const SWORDS = (c = '#07080d', s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="stroke: ${c}; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"></path><path d="M13 19l6-6M16 16l4 4"></path><path d="M9.5 17.5L21 6V3h-3L6.5 14.5"></path><path d="M11 19l-6-6M8 16l-4 4"></path></svg>`;
const SKULL = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="stroke: #ff4d6a; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round"><path d="M12 3a8 8 0 0 0-8 8c0 3 1.5 4.5 3 5.5V20h10v-3.5c1.5-1 3-2.5 3-5.5a8 8 0 0 0-8-8z"></path><circle cx="9" cy="11" r="1.6"></circle><circle cx="15" cy="11" r="1.6"></circle><path d="M10 20v-2M14 20v-2"></path></svg>`;
const PC = { a: '#5ee1ff', b: '#ffb547', u: '#ff4d6a' };

const COMBAT_METHOD = `
  combatVals() {
    const st = this.state;
    const order = ['attack', 'block', 'damage'];
    const setStage = {}, segCls = {};
    order.forEach((k) => { setStage[k] = () => this.setState({ stage: k, focus: null }); segCls[k] = st.stage === k ? 'seg on' : 'seg'; });
    const focusOn = {}, rowCls = {};
    ['a', 'b', 'u'].forEach((k) => { focusOn[k] = () => this.setState({ focus: st.focus === k ? null : k }); rowCls[k] = st.focus === k ? 'crow on' : 'crow'; });
    return {
      rootCls: 'st-' + st.stage + (st.focus ? ' focus-' + st.focus : ''),
      setStage, segCls, focusOn, rowCls,
      nextStage: () => this.setState({ stage: order[(order.indexOf(st.stage) + 1) % 3], focus: null }),
      isAttack: st.stage === 'attack', isBlock: st.stage === 'block', isDamage: st.stage === 'damage',
    };
  }
`;

function combat(real) {
  arrowN = 0; REALMODE = real;
  const W = 1440, H = 900, cx = 720;
  const L = real
    ? { land: [70, 98, 12], cre: [104, 145, 22], oppLandY: 104, oppCreY: 214, myCreY: 410, myLandY: 572, seam: 366, gap: 16 }
    : { land: [92, 66, 16], cre: [148, 108, 26], oppLandY: 110, oppCreY: 186, myCreY: 466, myLandY: 590, seam: 384, gap: 22 };
  const [cw, ch, cg] = L.cre;
  let css = COMBAT_STYLE;
  let s = `<div class="${real ? 'realmode' : ''}" style="position: relative; width: ${W}px; height: ${H}px; overflow: hidden; font-family: Inter, sans-serif; color: #ffffff; background: radial-gradient(110% 62% at 50% -4%, rgba(79,163,255,.42), rgba(79,163,255,0) 62%), radial-gradient(110% 62% at 50% 104%, rgba(255,90,61,.42), rgba(255,90,61,0) 62%), radial-gradient(ellipse at 50% 50%, #1b1f33 0%, #0d0f1a 70%, #07080d 100%)">
<div class="{{ rootCls }}" style="position: absolute; inset: 0">\n`;

  const oppLands = adapt([
    { name: 'Island', img: IMG.island, land: true }, { name: 'Island', img: IMG.island, land: true, tapped: true },
    { name: 'Plains', img: IMG.plains, land: true }, { name: 'Plains', img: IMG.plains, land: true },
    { name: 'Sol Ring', img: IMG.solring, land: true },
  ]);
  s += row(oppLands, L.oppLandY, ...L.land.slice(0, 2), L.land[2], cx, { opp: true });
  const myLands = adapt([
    { name: 'Mountain', img: IMG.mountain, land: true }, { name: 'Mountain', img: IMG.mountain, land: true, tapped: true },
    { name: 'Forest', img: IMG.forest, land: true, tapped: true }, { name: 'Forest', img: IMG.forest, land: true, tapped: true },
    { name: 'Stomping Ground', img: IMG.stomping, land: true },
  ]);
  s += row(myLands, L.myLandY, ...L.land, cx);

  // My creatures: three attack. Positions come from row(); each card is then wrapped so it can move per stage.
  const myCre = adapt([
    { name: 'Thragtusk', img: IMG.thragtusk, pt: '<span class="up">7</span>/3', atk: true, equip: IMG.bonesplitter, k: 'T', pair: 'a' },
    { name: 'Goblin Guide', img: IMG.guide, pt: '2/2', kws: ['haste'], atk: true, peek: 'guide', k: 'G', pair: 'b' },
    { name: 'Hulking Raptor', img: IMG.raptor, pt: '5/3', atk: true, k: 'R', pair: 'u' },
    { name: 'Grizzly Bears', img: IMG.bears, pt: '2/2', pile: 3, peek: 'bears' },
    { name: 'Thrashing Brontodon', img: IMG.brontodon, pt: '3/4' },
  ]);
  row(myCre, L.myCreY, cw, ch, cg, cx);
  const oppCre = adapt([
    { name: 'Serra Angel', img: IMG.serra, pt: '4/4', kws: ['fly', 'vig'], peek: 'serra', k: 'S', pair: 'b' },
    { name: 'Hero of Bladehold', img: IMG.hero, pt: '3/4', tapped: true, peek: 'hero', k: 'H' },
    { name: 'Mulldrifter', img: IMG.mulldrifter, pt: '2/2', kws: ['fly'], peek: 'mulldrifter', k: 'M', pair: 'a' },
    { name: 'Soul Warden', img: IMG.warden, pt: '1/1', k: 'W', pair: 'a' },
  ]);
  row(oppCre, L.oppCreY, cw, ch, cg + 2, cx);
  const by = Object.fromEntries([...myCre, ...oppCre].filter((c) => c.k).map((c) => [c.k, c]));
  const n = (k) => by[k].name;
  const ctr = (c) => c._x + c._w / 2;

  // Blockers stay in their row, slide opposite the creature they block, and take its arrow.
  const T = by.T, G = by.G, R = by.R;
  const bTop = by.S._y + (real ? -30 : 16);
  const back = real ? 26 : 0; // realistic attackers step back a little to make room for the arrows
  const dblC = ctr(T) - (real ? 50 : 60);
  const target = { M: [dblC - cw - 5, bTop], W: [dblC + 5, bTop], S: [ctr(G) + 20 - cw / 2, bTop] };
  // A creature that does not block steps aside if a blocker lands on its spot.
  const right = Math.max(...Object.values(target).map(([x]) => x + cw));
  const hero = by.H, side = real ? Math.round((ch - cw) / 2) : 0;
  if (hero._x - side < right + 30 && Math.abs(hero._y - bTop) < ch) target.H = [Math.max(hero._x, right + 40 + side, ctr(R) + (real ? 90 : 110)), hero._y];

  // Outcomes differ by mode because the realistic board uses other cards.
  const out = real
    ? { T: { dmg: 5, dies: true }, M: { dmg: 2, dies: true }, W: { dmg: 4, dies: true }, G: { dmg: 4, dies: true }, S: { dmg: 2, hurt: true }, life: [38, 35], R: 3, power: 11 }
    : { T: { dmg: 3, dies: true }, M: { dmg: 2, dies: true }, W: { dmg: 5, dies: true }, G: { dmg: 4, dies: true }, S: { dmg: 2, hurt: true }, life: [38, 33], R: 5, power: 14 };

  let mvN = 0;
  const wrap = (c, opp) => {
    const id = `mv${mvN++}`;
    const t = target[c.k];
    if (t) css += `.st-block .${id},.st-damage .${id}{transform:translate(${Math.round(t[0] - c._x)}px,${Math.round(t[1] - c._y)}px)}\n`;
    if (!opp && c.atk && back) css += `.st-block .${id},.st-damage .${id}{transform:translateY(${back}px)}\n`;
    const cls = ['mv', id, c.pair ? `pair p${c.pair}` : '', c.pair && c.pair !== 'u' ? 'paired' : '', opp && c.pair ? 'canblock blk' : '', out[c.k]?.dies ? 'dies' : ''].filter(Boolean).join(' ');
    const pc = c.pair ? ` --pc: ${PC[c.pair]};` : '';
    let inner = card({ ...c, opp, x: c._x, y: c._y, w: c._w, h: c._h });
    let extra = '';
    const o = out[c.k];
    if (c.pair && c.pair !== 'u') {
      extra += `<div class="bflag sv s-b s-d" style="left: ${c._x + c._w - 22}px; top: ${c._y - 14}px" title="${opp ? 'Blocking' : 'Blocked'}">${opp ? SHIELD() : SWORDS()}</div>`;
    }
    if (c.k === 'M') extra += `<div class="ord sv s-b s-d" style="left: ${c._x + 6}px; top: ${c._y + c._h - 30}px">Damage 1st</div>`;
    if (c.k === 'W') extra += `<div class="ord sv s-b s-d" style="left: ${c._x + 6}px; top: ${c._y + c._h - 30}px">Damage 2nd</div>`;
    if (o) {
      extra += `<div class="dmgn sv s-d" style="left: ${c._x + c._w / 2}px; top: ${c._y + c._h / 2 - 20}px">−${o.dmg}</div>`;
      if (o.dies) {
        extra += `<div class="skull sv s-b" style="left: ${c._x + c._w / 2 - 34}px; top: ${opp ? c._y - 12 : c._y + c._h - 12}px">${SKULL}Lethal</div>`;
        extra += `<div class="skull sv s-d" style="left: ${c._x + c._w / 2 - 30}px; top: ${opp ? c._y - 12 : c._y + c._h - 12}px">${SKULL}Dies</div>`;
        extra += `<svg class="crack sv s-d" width="${c._w}" height="${c._h}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style="left: ${c._x}px; top: ${c._y}px"><path d="M8 20 L38 46 L30 62 L56 70 L70 92 M38 46 L62 34 L90 40 M56 70 L84 64" style="fill: none; stroke: #ff4d6a; stroke-width: 2.2; vector-effect: non-scaling-stroke; filter: drop-shadow(0 0 4px #ff4d6a)"></path></svg>`;
      }
      if (o.hurt) extra += `<div class="hurt sv s-d" style="left: ${c._x + 6}px; top: ${c._y + c._h - 30}px">${o.dmg} damage · survives</div>`;
    }
    const click = c.pair ? ` onClick="{{ focusOn.${c.pair} }}"` : '';
    return `<div class="${cls}" style="${pc}"${click}><div class="shk">${inner}</div>${extra}</div>\n`;
  };
  s += oppCre.map((c) => wrap(c, true)).join('');
  s += myCre.map((c) => wrap(c, false)).join('');

  // Arrows and links.
  const por = [cx, 88];
  s += `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position: absolute; left: 0; top: 0; pointer-events: none; z-index: 21">
<g class="sv s-a">
${arrow([ctr(T), T._y], [ctr(T) + 40, 260], [600, 170], [por[0] - 34, por[1] + 18], '#ff4d6a')}
${arrow([ctr(G), G._y], [ctr(G) + 10, 280], [680, 190], [por[0], por[1] + 22], '#ff4d6a')}
${arrow([ctr(R), R._y], [ctr(R) - 10, 280], [780, 190], [por[0] + 34, por[1] + 18], '#ff4d6a')}
</g>
<g class="sv s-b s-d pair pu">
${arrow([ctr(R), R._y + back], [ctr(R) - 20, 260], [800, 170], [por[0] + 30, por[1] + 18], PC.u)}
</g>\n`;
  // Attacker -> blocker arrows, in the colour of that fight.
  const hit = (a, b, pair, dx = 0) => {
    const [bx, byy] = target[b.k];
    const p0 = [ctr(a) + dx, a._y + back], p3 = [bx + cw / 2, byy + ch + 2];
    const my = (p0[1] + p3[1]) / 2;
    return `<g class="sv s-b s-d arw pair p${pair}">${arrow(p0, [p0[0], my], [p3[0], my + 10], p3, PC[pair], real ? { head: 24, headW: 15, w1: 10 } : { head: 30, headW: 18, w1: 12 })}</g>
`;
  };
  s += hit(T, by.M, 'a', -16) + hit(T, by.W, 'a', 16) + hit(G, by.S, 'b');
  s += `</svg>
`;
  // Where each arrow lands, the blocker takes a hit.
  for (const k of ['M', 'W', 'S']) {
    const [bx, byy] = target[k];
    s += `<div class="impact sv s-b s-d pair p${by[k].pair}" style="left: ${bx + cw / 2}px; top: ${byy + ch}px; --pc: ${PC[by[k].pair]}"></div>
`;
  }

  // Players.
  s += portrait(cx, 8, 80, IMG.oloro, 'Oloro', out.life[0], 'oloro', false);
  s += `<div class="porhit sv s-d" style="left: ${cx - 40}px; top: 8px; width: 80px; height: 80px"></div>
<div class="lifehit sv s-d" style="left: ${cx - 36}px; top: 72px">${out.life[1]}</div>
<div class="dmgn sv s-d" style="left: ${cx + 86}px; top: 34px">−${out.R}</div>\n`;
  s += zones(486, 12, 'oloro', 61, 4, IMG.warden, 0);
  if (real) {
    s += commander(930, 4, 60, 84, FULL.oloro[1], 'Oloro', 0, 'oloro');
    s += oppHandFan(1060, -26, 6, 'oloro');
    s += `<div class="who hud" style="left: 1130px; top: 18px"><b>Oloro</b><span>Bot · Esper · 6 in hand</span></div>\n`;
  } else {
    s += commander(784, 4, 112, 82, IMG.oloro, 'Oloro', 0, 'oloro');
    s += oppHandFan(990, -26, 6, 'oloro');
    s += `<div class="who hud" style="left: 1056px; top: 18px"><b>Oloro</b><span>Bot · Esper · 6 in hand</span></div>\n`;
  }
  s += portrait(cx, 676, 80, IMG.gishath, 'You', 40, 'me', true);
  s += zones(486, 680, 'me', 58, 7, IMG.raptor, 1);
  s += real ? commander(784, 676, 66, 92, FULL.gishath[1], 'Gishath', 2, 'gishath') : commander(784, 672, 112, 82, IMG.gishath, 'Gishath', 2, 'gishath');
  s += hand([{ peek: 'inferno' }, { peek: 'chain', play: true }, { peek: 'confluence' }, { peek: 'mountainFull', play: true }, { peek: 'bears' }], cx, 796, 168, 234, 116);

  // Who fights whom, in words. Click a line (or a card) to light up that fight.
  const row3 = (k, title, sub) => `<button type="button" class="{{ rowCls.${k} }}" style="--pc: ${PC[k]}" onClick="{{ focusOn.${k} }}"><i></i><div><b>${title}</b><span>${sub}</span></div></button>`;
  s += `<div class="cpanel" style="left: 1100px; top: 110px">
<div style="display: flex; justify-content: space-between; align-items: baseline"><b style="font: 600 15px/20px Inter, sans-serif">Combat</b><span style="font: 500 12px/16px Inter, sans-serif; color: #9da1b4">You → Oloro</span></div>
<sc-if value="{{ isAttack }}" hint-placeholder-val="{{ false }}"><p style="margin: 0; font: 400 13px/18px Inter, sans-serif; color: #d6d8e3">Attacking with ${n('T')}, ${n('G')} and ${n('R')}: ${out.power} power. Oloro chooses blockers next.</p></sc-if>
<sc-if value="{{ isBlock }}" hint-placeholder-val="{{ true }}">${row3('a', `${n('T')} ← ${n('M')} + ${n('W')}`, `Double block. Your damage goes to ${n('M')} first.`)}${row3('b', `${n('G')} ← ${n('S')}`, `Blocked. ${n('S')} survives.`)}${row3('u', `${n('R')} → Oloro`, `Unblocked: ${out.R} damage to Oloro.`)}</sc-if>
<sc-if value="{{ isDamage }}" hint-placeholder-val="{{ false }}">${row3('a', `${n('T')}, ${n('M')} and ${n('W')} die`, `${n('T')} took ${out.T.dmg}. It dealt 2 to ${n('M')}, ${out.W.dmg} to ${n('W')}.`)}${row3('b', `${n('G')} dies`, `${n('S')} keeps 2 damage until end of turn.`)}${row3('u', `Oloro: ${out.life[0]} → ${out.life[1]}`, `${n('R')} dealt ${out.R} damage.`)}</sc-if>
</div>\n`;

  s += logChip(20, 18, real
    ? ['<b>Oloro</b> cast Starfield Shepherd.', '<b>You</b> attacked with Thrun, Goblin Guide and Traveling Chocobo.', '<b>Oloro</b> blocked Thrun with Mulldrifter and Starfield Shepherd.', '<b>Oloro</b> blocked Goblin Guide with Serra Angel.']
    : ['<b>Oloro</b> gained 1 life (Soul Warden).', '<b>You</b> attacked with Thragtusk, Goblin Guide and Hulking Raptor.', '<b>Oloro</b> blocked Thragtusk with Mulldrifter and Soul Warden.', '<b>Oloro</b> blocked Goblin Guide with Serra Angel.']);
  s += settings(1376, 16);
  s += preview(20, 440, 228, 318);
  const dk = (p, st, now, sec) => dock(1204, 636, p, sec, st, 7, now, '').replace('<button type="button" class="primary">', '<button type="button" class="primary" onClick="{{ nextStage }}">');
  s += `<sc-if value="{{ isAttack }}" hint-placeholder-val="{{ false }}">${dk('Confirm attack', 'Choose attackers', 4, 'Cancel')}</sc-if>\n`;
  s += `<sc-if value="{{ isBlock }}" hint-placeholder-val="{{ true }}">${dk('Deal damage', 'Oloro blocked', 5, 'Hold priority')}</sc-if>\n`;
  s += `<sc-if value="{{ isDamage }}" hint-placeholder-val="{{ false }}">${dk('Replay', 'Combat damage dealt', 6, 'Go to Main 2')}</sc-if>\n`;
  s += `<div style="position: absolute; left: 20px; top: 846px; z-index: 60; display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 14px; background: rgba(9,10,16,.92); box-shadow: 0 0 0 1px rgba(255,255,255,.14)"><span style="padding: 0 10px; font: 600 12px/16px Inter, sans-serif; color: #9da1b4">Demo</span><button type="button" class="{{ segCls.attack }}" onClick="{{ setStage.attack }}">1 · Attack</button><button type="button" class="{{ segCls.block }}" onClick="{{ setStage.block }}">2 · Blocks</button><button type="button" class="{{ segCls.damage }}" onClick="{{ setStage.damage }}">3 · Damage</button></div>\n`;
  s += `</div></div>`;
  return page(real ? 'Combat — Realistic' : 'Combat — Compact', s, real ? 'rmulldrifter' : 'mulldrifter', W, H, { style: css, state: ", stage: 'block', focus: null", method: COMBAT_METHOD, vals: 'combatVals' });
}

// Only when run directly: `node gen.mjs <dir>`. screens.mjs imports the helpers above.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
const out = process.argv[2];
writeFileSync(`${out}/Main.dc.html`, oneVsOne(false));
writeFileSync(`${out}/Mesa4.dc.html`, fourPlayers(false));
writeFileSync(`${out}/Real1v1.dc.html`, oneVsOne(true));
writeFileSync(`${out}/Real4.dc.html`, fourPlayers(true));
writeFileSync(`${out}/Choice.dc.html`, oneVsOne(false, choiceOverlay));
writeFileSync(`${out}/ChoiceReal.dc.html`, oneVsOne(true, choiceOverlay));
writeFileSync(`${out}/Combat.dc.html`, combat(false));
writeFileSync(`${out}/CombatReal.dc.html`, combat(true));
console.log('ok');
}
