// Pulls every Commander Spellbook variant and keeps the two-card ones, for tools/bracket/build-two-card-wins.mjs.
//
//   node tools/bracket/spellbook-dump.mjs    (writes spellbook-2card.json into the current folder)
//
// The API rate-limits (HTTP 429), so each page backs off and retries. A full pull takes a long time.
import fs from 'node:fs';
const out = [];
let url = 'https://backend.commanderspellbook.com/variants/?limit=100';
let pages = 0,
    seen = 0;
const started = Date.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
while (url) {
    let res;
    for (let attempt = 0; attempt < 8; attempt++) {
        res = await fetch(url, { headers: { 'User-Agent': 'ManaForgeTuning/1.0', Accept: 'application/json' } });
        if (res.status !== 429) break;
        await sleep(20000 * (attempt + 1));
    }
    if (!res.ok) {
        console.error('HTTP', res.status, 'at page', pages);
        break;
    }
    const j = await res.json();
    for (const v of j.results) {
        seen++;
        if (v.uses.length === 2) {
            out.push({
                id: v.id,
                cards: v.uses.map((u) => u.card.name),
                produces: v.produces.map((p) => p.feature.name),
                status: v.status,
                identity: v.identity,
            });
        }
    }
    url = j.next;
    pages++;
    await sleep(350);
    if (pages % 50 === 0)
        console.error(
            'pages',
            pages,
            'seen',
            seen,
            'two-card',
            out.length,
            'secs',
            Math.round((Date.now() - started) / 1000),
        );
}
fs.writeFileSync('spellbook-2card.json', JSON.stringify(out));
console.log('pages', pages, 'seen', seen, 'two-card', out.length, 'secs', Math.round((Date.now() - started) / 1000));
