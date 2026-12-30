const $ = i => document.getElementById(i), { min, max, round, random, abs } = Math, day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const PN = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'], VAL = [0, 1, 3, 3, 5, 9, 0], botOf = id => BOTS.find(b => b.id === id), sum = a => a.reduce((x, y) => x + y, 0), avg = a => a.length ? sum(a) / a.length : 0, sq = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
const pick = a => a[random() * a.length | 0], esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* Saved data. Everything the player owns lives in D: on this device at once, and in their private cloud document a moment later. */
const FRESH = { v: 3, at: 0, games: [], elo: 400, puz: 600, hp: [], hq: [], solved: 0, tried: 0, seen: [], themes: {}, run: 0, bestRun: 0, rush: 0, vision: 0, daily: { d: '', n: 0 }, done: {}, days: {}, drills: {}, open: {}, record: {}, style: { set: 'club', board: 'plum', scene: 'dusk' }, opt: { bar: true, dots: true, sound: true, haptic: true, coords: true, coach: true, voice: false, queen: false, slow: false, confirm: false, premove: true, ambient: true }, set: { bot: 'pip', kind: 'bot', col: 'w', tc: '0', variant: 'standard', bot2: 'coo', picked: 0 }, G: null };
const EXTRA = () => ({ rw: typeof RW_FRESH === 'undefined' ? {} : structuredClone(RW_FRESH), lr: typeof LR_FRESH === 'undefined' ? {} : structuredClone(LR_FRESH), tr: typeof TR_FRESH === 'undefined' ? {} : structuredClone(TR_FRESH) });
const norm = (o, x = EXTRA(), F = structuredClone(FRESH)) => ({ ...F, ...o, rw: { ...x.rw, ...o?.rw }, lr: { ...x.lr, ...o?.lr }, tr: { ...x.tr, ...o?.tr }, style: { ...F.style, ...o?.style }, opt: { ...F.opt, ...o?.opt }, set: { ...F.set, ...o?.set } });
let D = norm(read('rookery.v3', null) || {});
const act = () => { D.days[day()] = (D.days[day()] || 0) + 1; };

/* Cloud: one private document per person. Nothing is written until the server has answered once, so an empty
   device can never wipe a full save. Whichever side changed last leads; games and medals from both are kept. */
const Cloud = { ref: null, ready: false, busy: false, dirty: false, t: 0, wait: 0, state: 'local' };
/* If the browser's storage is full, keep a lighter copy (review notes can be worked out again) rather than nothing */
function keepLocal() { if (put('rookery.v3', D)) return true; try { localStorage.setItem('rookery.v3', slim(D)); return true; } catch { return false; } }
function save() { D.at = Date.now(); keepLocal(); Cloud.dirty = true; clearTimeout(Cloud.t); Cloud.t = setTimeout(push, 1500); }
const played = d => d.games.length + d.solved + Object.keys(d.done).length + (d.G?.moves?.length ? 1 : 0);
function slim(d) { /* keeps the document well under 200 KB */
  const o = { ...d, games: d.games.map((g, i) => i < 4 || !g.an ? g : { ...g, an: { ...g.an, rev: undefined, pts: undefined } }) }; let j = JSON.stringify(o);
  if (j.length > 180000) { o.games = o.games.map(g => g.an ? { ...g, an: { ...g.an, rev: undefined, pts: undefined } } : g); j = JSON.stringify(o); }
  while (j.length > 180000 && o.games.length > 5) { o.games = o.games.slice(0, Math.floor(o.games.length * .8)); j = JSON.stringify(o); }
  return j;
}
async function push() {
  if (!Cloud.ref || !Cloud.ready || !Cloud.dirty) return; if (Cloud.busy) { clearTimeout(Cloud.t); Cloud.t = setTimeout(push, 700); return; }
  Cloud.busy = true; Cloud.dirty = false; const at = D.at;
  try { await Cloud.ref.set({ json: slim(D), at }); Cloud.state = 'synced'; Cloud.wait = 0; } catch { Cloud.dirty = true; Cloud.state = 'retry'; Cloud.wait = min(60000, (Cloud.wait || 2000) * 2); clearTimeout(Cloud.t); Cloud.t = setTimeout(push, Cloud.wait); }
  Cloud.busy = false; syncNote();
}
function blend(a, b) { /* a leads, b fills the gaps */
  const seen = new Set(a.games.map(g => g.id)), bestOf = (x = {}, y = {}) => { const o = { ...y, ...x }; for (const k in y) if (typeof y[k] === 'number' && typeof x[k] === 'number') o[k] = max(x[k], y[k]); return o; };
  const rec = { ...b.record }; for (const k in a.record) rec[k] = bestOf(a.record[k], b.record?.[k]);
  return { ...a, games: [...a.games, ...b.games.filter(g => !seen.has(g.id))].sort((x, y) => y.id - x.id).slice(0, 120), record: rec, days: bestOf(a.days, b.days), done: bestOf(a.done, b.done), drills: { ...b.drills, ...a.drills }, open: { ...b.open, ...a.open }, solved: max(a.solved, b.solved), tried: max(a.tried, b.tried), bestRun: max(a.bestRun, b.bestRun), rush: max(a.rush, b.rush), vision: max(a.vision, b.vision) };
}
function take(x) {
  let o; try { o = norm(JSON.parse(x.json)); } catch { Cloud.ready = true; return; }
  const first = !Cloud.ready; Cloud.ready = true; if (x.at === D.at) { Cloud.state = 'synced'; return syncNote(); }
  const mine = D, theirs = x.at > mine.at || first && !played(mine); if (!theirs && !first) return; /* an echo of something older than what is here */
  const N = theirs ? blend(o, mine) : blend(mine, o), live = typeof G !== 'undefined' && G.on && G.kind !== 'watch' ? G : null; let jump = false;
  if (theirs) { N.at = x.at; if (live) { const r = o.G; if (r && r.id === live.id) { if (r.moves.length > live.moves.length) { jump = true; N.G = r; } else N.G = mine.G; } else if (live.moves.length && !o.games.some(g => g.id === live.id)) N.G = mine.G; else jump = true; } }
  D = N; keepLocal(); if (!theirs) { Cloud.dirty = true; push(); } else if (played(mine) && first) { Cloud.dirty = true; D.at = Date.now(); keepLocal(); push(); }
  Cloud.state = 'synced';
  if (typeof scr === 'undefined' || !scr) return; theme(); if (jump) { G = { moves: [], sans: [], on: false, end: null, an: [], view: null }; if (D.G && scr === 'play') ACT.resume(); else enter(scr); }
  else if (['home', 'stats', 'club', 'style'].includes(scr) || scr === 'play' && !G.on && !G.end) enter(scr, true); syncNote();
}
async function pull() { if (!Cloud.ref) return; try { const s = await Cloud.ref.get(); if (s.metadata?.fromCache) return; if (s.exists) take(s.data()); else if (!Cloud.ready) { Cloud.ready = true; if (played(D)) { Cloud.dirty = true; push(); } } } catch {} }
async function link() {
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user && await user.id(); if (!id) return; Cloud.ref = db.doc(`data/users/${id}/save`); await pull(); const again = setInterval(() => Cloud.ready ? clearInterval(again) : pull(), 5000);
    try { Cloud.ref.onSnapshot?.(s => { if (!s.metadata?.fromCache && s.exists) take(s.data()); }, () => {}); } catch {}
    syncNote();
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { keepLocal(); clearTimeout(Cloud.t); push(); } else pull(); });
addEventListener('pagehide', () => { keepLocal(); push(); }); addEventListener('online', () => { push(); pull(); });
const syncNote = () => { const e = $('syncd'); if (e) e.textContent = Cloud.ready ? 'Saved to your Claude account. Pick up on any device.' : 'Saved on this device.'; };
