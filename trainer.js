/* ---------- Puzzles ----------
   Positions come from puzzles-XXXX.json, one file per 200 rating points, taken from the Lichess puzzle database (CC0).
   Only the bands near your level are fetched. puzzles.js holds a small built-in set for when they can't be. */
let pz = null, rush = null, vis = null, ptab = null, theme1 = ''; /* rush and vis stay empty: runs live in `rn` below */
const PZ = PUZZLES.map((p, i) => ({ ...p, i })).sort((a, b) => a.r - b.r);
const TH_GROUPS = [
  ['Winning pieces', ['Fork', 'Pin', 'Skewer', 'Loose piece', 'Trapped piece', 'Remove the guard', 'Discovered attack', 'Double check', 'X-ray', 'Winning tactic']],
  ['Checkmates', ['Mate in 1', 'Mate in 2', 'Mate in 3', 'Mate in 4 or more', 'Back rank mate', 'Smothered mate', 'Named mates']],
  ['Attacking the king', ['Attack on f7', 'Exposed king', 'Kingside attack', 'Queenside attack', 'Sacrifice']],
  ['Clever ideas', ['Deflection', 'Attraction', 'Clearance', 'Interference', 'In-between move', 'Quiet move', 'Defence', 'Zugzwang']],
  ['Pawns', ['Advanced pawn', 'Promotion', 'Underpromotion', 'En passant']],
  ['Endgames', ['Pawn endgame', 'Rook endgame', 'Queen endgame', 'Minor piece endgame', 'Endgame']]];
const TH = TH_GROUPS.flatMap(g => g[1]);

const Bank = (() => {
  const all = [400, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400, 2600], got = {}, have = new Set(), band = r => all[max(0, min(all.length - 1, Math.floor((r - 400) / 200)))];
  const load = b => got[b] ??= fetch(`puzzles-${String(b).padStart(4, '0')}.json`).then(r => { if (!r.ok) throw 0; return r.json(); }).then(L => { PZ.push(...L); PZ.sort((x, y) => x.r - y.r); have.add(b); return true; }).catch(() => { setTimeout(() => delete got[b], 8000); return false; });
  const wait = p => Promise.race([p, new Promise(ok => setTimeout(ok, 5000, false))]);
  const near = (r, pad = 60) => wait(Promise.all([...new Set([band(r - pad), band(r), band(r + pad), ...(r < 640 ? [600] : [])])].map(load)));
  /* Puzzles of one theme around a rating: looks further out until there are enough */
  async function themed(t, r) { const L = () => PZ.filter(p => p.t.includes(t) && abs(p.r - r) < 700 && (typeof p.i === 'string' || !have.size)); for (const b of [...all].sort((a, z) => abs(a + 100 - r) - abs(z + 100 - r)).slice(0, 6)) { await wait(load(b)); if (L().length >= 25) break; } const o = L(); return o.length ? o : PZ.filter(p => p.t.includes(t)); }
  return { load, near, themed, band, have };
})();

/* The closest unseen puzzles to a rating. Ones that share ideas with the last few shown are passed over, so sessions stay mixed.
   The easiest levels are nearly all one-move mates, so down there the search reaches a little higher for variety. */
let lately = [];
function choose(r, pool = PZ, n = 8) {
  const seen = new Set(D.seen), up = r < 640 ? max(160, 680 - r) : 160; let L = pool.filter(p => p.r > r - 160 && p.r < r + up && typeof p.i === 'string' && !seen.has(p.i)); if (L.length < 5) { const f = pool.filter(p => !seen.has(p.i)); L = f.length ? f : pool; }
  const kin = p => p.t.some(t => /^Mate in|mate(s)?$/.test(t)) ? 'mate' : p.t[0], was = lately.at(-1)?.k; if (was) { const o = L.filter(p => kin(p) !== was); if (o.length) L = o; } /* never the same main idea twice running */
  const low = r < 640 && L.length > 60, C = low ? Array.from({ length: 40 }, () => pick(L)) : L.slice().sort((a, b) => abs(a.r - r) - abs(b.r - r)).slice(0, n * 3), size = p => round(p.f.split(' ')[0].replace(/[^a-z]/gi, '').length / 6);
  const cost = (p, i) => sum(lately.map((q, k) => (k + 2) * (p.t.filter(t => q.t.includes(t)).length + (size(p) === q.z ? .5 : 0)))) + random() * 3 + (low ? 0 : i / n), best = C.map((p, i) => [cost(p, i), p]).sort((a, b) => a[0] - b[0])[0]?.[1];
  if (best) lately = [...lately, { t: best.t, z: size(best), k: kin(best) }].slice(-5); return best;
}
/* About four in five should fall. The aim shifts when the last ten say otherwise. */
const aim = () => { if (D.hq.length < 10) return max(400, min(2800, D.puz - 80)); /* finding the level: near even odds tell the most */ const l = D.tr.last, k = avg(l); return max(400, min(2800, D.puz - 220 + (l.length < 6 ? 0 : k < .6 ? -110 : k < .7 ? -50 : k > .95 ? 110 : k > .88 ? 50 : 0))); };
const daily = () => D.tr.day.q[min(2, D.tr.day.res.length)];
const yday = () => { const y = new Date(); y.setDate(y.getDate() - 1); return day(y); };
/* Weakest themes: tried at least twice, lowest share solved first */
const weakest = () => Object.entries(D.themes).filter(([k, v]) => TH.includes(k) && v[1] > 1 && v[0] < v[1]).map(([k, v]) => [k, (v[0] + 1) / (v[1] + 2)]).sort((a, b) => a[1] - b[1]).filter(x => x[1] < .8).slice(0, 4);

/* ----- One puzzle ----- */
let rn = null, sel = -1; /* rn: a timed run, a square hunt, or null */
const alive = (p, r = rn) => pz === p && rn === r && scr === 'puzzles', FX_ = (f, ...a) => { try { FX[f]?.(...a); } catch {} };
function loadPz(p) { ++tok; sel = -1; pz = { p, at: 0, miss: false, soft: false, end: false, mv: [], me: p.f.split(' ')[1] === 'b' ? 1 : 0, t0: Date.now() }; B.flip = !!pz.me; pzDraw(); }
function pzDraw() {
  const hid = ptab === 'calc' && !pz.end && !pz.peek;
  Object.assign(B, { moves: hid ? [] : pz.mv, fen: pz.p.f, hl: pz.p.m, can: pz.end || hid || pz.at % 2 ? 0 : 1 << pz.me, on: pzMove, tap: hid ? calcTap : null, sel: -1, mk: new Set(hid && sel >= 0 ? [sel] : []), cls: {}, badge: null, arr: [], ev: null }); draw();
}
const side = () => pz.me ? 'Black to move' : 'White to move';
const pzNote = (t, b) => { const e = $('pn'); if (e) { e.innerHTML = `<h3>${t}</h3>${b || ''}`; e.scrollTop = 0; } };
function lineSan(p) { let n = 1, o = [], b = p.f.split(' ')[1] === 'b'; X.load(p.f); p.l.forEach((u, i) => { const m = X.legal().find(q => X.uci(q) === u); if (!m) return; const k = i + b; o.push((k % 2 === 0 ? `${(k >> 1) + n}. ` : i ? '' : `${n}... `) + X.san(m)); X.make(m); }); return o.join(' '); }
function pzWhy() {
  const said = m => { const w = why(X, m); return `<b>${esc(X.san(m))}</b>${w ? `: ${esc(w)}` : ''}.`; };
  const p = pz.p; X.load(p.f); let first = '', last = ''; for (const [i, u] of p.l.entries()) { const m = X.legal().find(q => X.uci(q) === u); if (!m) break; if (!i) first = said(m); else if (i === p.l.length - 1 && i % 2 === 0) last = ' Then ' + said(m); X.make(m); }
  return `<p>${first}${last}</p>${p.l.length > 1 ? `<p class="tz-ln">${esc(lineSan(p))}</p>` : ''}<small>${p.t.map(esc).join(', ')}. Level ${p.r}.</small>`;
}
function pzMove(m, anim) {
  if (!pz || pz.end || pz.at % 2) return; const me = pz, r0 = rn; X.replay(pz.mv, pz.p.f); const s = X.san(m), right = E.uci(m) === pz.p.l[pz.at] || s.endsWith('#'); thock(s);
  if (!right) {
    pz.mv = [...pz.mv, m]; pzDraw(); B.can = 0; B.cls = { [m >> 7 & 127]: 'bad' }; draw(); if (anim) slide(m); pz.mv = pz.mv.slice(0, -1); FX_('sound', 'no'); FX_('buzz', 40); missed();
    if (rn) return runDone(false); score(false); pzNote(`${esc(s)} isn’t it`, '<p>Look again. What is loose, and what can be forced?</p>'); setTimeout(() => alive(me, r0) && !pz.end && pzDraw(), 700); return;
  }
  pz.mv = [...pz.mv, m]; pz.at++; pzDraw(); if (anim) slide(m); if (pz.at >= pz.p.l.length || s.endsWith('#')) return pzWin(m); if (!rn) { pzNote('Good', '<p>Keep going.</p>'); ctl(); } answer(rn ? 220 : 430);
}
/* The other side's reply */
function answer(ms) { const me = pz; clearTimeout(me.w); me.w = setTimeout(() => { if (!alive(me) || me.end || !(me.at % 2)) return; X.replay(me.mv, me.p.f); const r = X.legal().find(q => X.uci(q) === me.p.l[me.at]); if (!r) return pzWin(); thock(X.san(r)); me.mv = [...me.mv, r]; me.at++; pzDraw(); slide(r); }, ms); }
function missed() { if (pz.sent) return; pz.sent = true; const fen = (X.replay(pz.mv, pz.p.f), X.fen()), best = pz.p.l[pz.at]; if (best && ptab !== 'queue' && !(ptab === 'wood' && D.tr.wood.c > 1)) try { LR.add(fen, best, 'puzzle'); } catch {} }
const rates = () => ptab === 'rated' || ptab === 'weak';
function score(ok) {
  if (pz.done) return; pz.done = true; pz.miss = !ok; const p = pz.p, was = D.puz; D.tried++; if (ok) D.solved++; if (ptab !== 'calc' && ptab !== 'wood' && ptab !== 'queue') { D.run = ok ? D.run + 1 : 0; D.bestRun = max(D.run, D.bestRun); }
  if (!D.seen.includes(p.i)) D.seen.push(p.i); D.seen = D.seen.slice(-1500); for (const t of p.t) { const x = D.themes[t] ??= [0, 0]; x[1]++; if (ok) x[0]++; }
  if (rates()) { const e = 1 / (1 + 10 ** ((p.r - D.puz) / 400)), n = D.hq.length, d = round((n < 3 ? 300 : n < 6 ? 210 : n < 10 ? 140 : n < 20 ? 48 : n < 40 ? 36 : 24) * ((ok ? 1 : 0) - e)); pz.d = ok && pz.soft ? 0 : d; D.puz = max(100, D.puz + pz.d); D.hq.push([Date.now(), D.puz]); D.hq = D.hq.slice(-200); D.tr.last = [...D.tr.last, ok ? 1 : 0].slice(-10); }
  if (ptab === 'calc') { const c = D.tr.calc; c.n++; if (ok) c.ok++; c.run = ok ? c.run + 1 : 0; c.best = max(c.best, c.run); }
  act(); save(); RW.on('puzzle', { ok, r: p.r, themes: p.t, mode: ptab, delta: pz.d || 0, run: D.run }); pills(was);
}
function pzWin(m) {
  pz.end = true; const last = pz.mv.at(-1); clearTimeout(pz.w); if (rn) { B.can = 0; B.cls = { [last >> 7 & 127]: 'good' }; draw(); FX_('sound', 'yes'); return runDone(true); }
  score(!pz.shown); pzDraw(); B.cls = { [last >> 7 & 127]: 'good' }; draw(); if (!pz.shown) { FX_('sound', 'yes'); FX_('buzz', 15); }
  const t = pz.shown ? 'The solution' : pz.miss ? 'Solved in the end' : 'Solved'; let more = '';
  if (ptab === 'daily') dailyDone(); if (ptab === 'wood') woodDone();
  if (pz.sent && ptab !== 'queue' && LR.due) more = ' <small>Saved for review</small>';
  pzNote(t + more, pzWhy()); ctl();
}
function dailyDone() { const d = D.tr.day; if (d.res.length > 2) return; d.res.push(pz.miss || pz.shown ? 0 : 1); if (d.res.length === 3 && D.daily.d !== day()) { D.daily = { d: day(), n: D.daily.d === yday() ? D.daily.n + 1 : 1 }; FX_('confetti', 'feathers'); RW.on('daily', { n: D.daily.n, clean: sum(d.res) === 3 }); } save(); pills(); }

/* ----- Calculation: the board stays put, you hold the line in your head ----- */
function calcTap(s) {
  if (!pz || pz.end || pz.at % 2) return; X.replay(pz.mv, pz.p.f); const p = X.b[s]; if (p && (p & 8) === X.side) { sel = sel === s ? -1 : s; return pzDraw(); } if (sel < 0) return calcSay('Pick one of your pieces, by where it stands now.');
  const want = pz.p.l[pz.at], L = X.legal().filter(m => (m & 127) === sel && (m >> 7 & 127) === s), m = L.find(q => X.uci(q) === want) || L.find(q => (q >> 14 & 7) === 5) || L[0]; if (!m) { sel = -1; pzDraw(); return calcSay('That piece can’t get there in your line.'); }
  const t = X.san(m); sel = -1; if (X.uci(m) !== want && !t.endsWith('#')) { FX_('sound', 'no'); FX_('buzz', 40); missed(); score(false); pzDraw(); B.cls = { [s]: 'bad' }; draw(); return calcSay(`${t} isn’t it. Think again, or peek at the real position.`); }
  thock(t); pz.mv = [...pz.mv, m]; pz.at++; if (pz.at >= pz.p.l.length || t.endsWith('#')) return replayLine(true);
  X.make(m); const r = X.legal().find(q => X.uci(q) === pz.p.l[pz.at]); if (!r) return replayLine(true); pz.mv = [...pz.mv, r]; pz.at++; pzDraw(); calcSay('Hold it in your head. What now?');
}
function calcSay(t) { const o = []; X.load(pz.p.f); const b = pz.me; pz.mv.forEach((m, i) => { const k = i + b; o.push((k % 2 ? (i ? '' : `${(k >> 1) + 1}... `) : `${(k >> 1) + 1}. `) + X.san(m)); X.make(m); }); pzNote(o.length ? esc(o.join(' ')) : side(), `<p>${esc(t)}</p>`); }
/* Plays the line out on the board: all of it after you've solved it blind, the rest of it when you ask for the solution */
function replayLine(won) { const me = pz; me.end = me.play = true; sel = -1; if (won) { FX_('sound', 'yes'); if (!me.done) score(true); me.mv = []; me.at = 0; } else me.shown = true; ctl(); pzDraw(); playOn(me); }
function playOn(me) {
  clearTimeout(me.w); const step = () => { if (!alive(me)) return; X.replay(me.mv, me.p.f); const m = me.at < me.p.l.length && X.legal().find(q => X.uci(q) === me.p.l[me.at]); if (!m) { me.play = false; return pzWin(); } thock(X.san(m)); me.mv = [...me.mv, m]; me.at++; pzDraw(); slide(m); me.w = setTimeout(step, 620); }; me.w = setTimeout(step, 250);
}

/* ----- Timed runs: 3 minutes, 5 minutes, survival ----- */
const RUSH = { m3: ['3 minutes', 180000], m5: ['5 minutes', 300000], sv: ['Survival', 0] };
async function rushGo(kind) { const r = rn = { kind, t: RUSH[kind][1], n: 0, x: 0, combo: 0, top: 0, used: new Set(), miss: [], wait: true, base: max(400, min(1500, D.puz - 350)) }; ptab = 'rush'; pz = null; enter('puzzles'); await Bank.near(r.base + 100, 100); if (rn !== r || scr !== 'puzzles') return; r.wait = false; r.at = Date.now(); nextRush(); enter('puzzles', true); }
function nextRush() { const r = rn.base + rn.n * 42; Bank.load(Bank.band(r + 200)); const L = PZ.filter(p => !rn.used.has(p.i) && p.l.length < 6); const p = choose(r, L, 12); rn.used.add(p.i); loadPz(p); runNote(); }
function runNote() { const e = $('pn'); if (!e || !rn) return; e.innerHTML = `<div class="tz-run"><b class="tz-n" id="tzN">${rn.n}</b><div><h3>${side()}</h3><p>${rn.combo > 1 ? `<span class="tz-combo" style="--k:${min(1, rn.combo / 12)}">${rn.combo} in a row</span>` : 'Find the best move.'}</p></div></div>`; if (rn.pop && $('tzN')) { rn.pop = false; $('tzN').animate?.([{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 260, easing: 'ease-out' }); } pills(); }
function runDone(ok) {
  const r = rn, me = pz; pz.end = true; if (!D.seen.includes(pz.p.i)) D.seen.push(pz.p.i); for (const t of pz.p.t) { const x = D.themes[t] ??= [0, 0]; x[1]++; if (ok) x[0]++; }
  if (ok) { r.n++; r.combo++; r.pop = true; r.top = max(r.top, r.combo); D.solved++; if (r.combo % 5 === 0) { if (r.t || r.kind !== 'sv') { r.t += 5000; r.plus = Date.now(); } FX_('sound', 'coin'); } } else { r.x++; r.combo = 0; r.miss.push(pz.p); } D.tried++; runNote(); if (r.x > 2) { setTimeout(() => rn === r && rushEnd(), 650); return; }
  setTimeout(() => alive(me, r) && nextRush(), ok ? 220 : 650);
}
function rushEnd(quiet) {
  const r = rn; if (!r || r.hunt) return; rn = null; pz = null; tok++; if (r.wait) { if (!quiet) { ptab = 'rush'; enter('puzzles'); } return; } const b = D.tr.best, old = b[r.kind] || 0, best = r.n > old; b[r.kind] = max(old, r.n); if (r.kind === 'm3') D.rush = max(D.rush, r.n); D.tr.combo = max(D.tr.combo, r.top); D.tr.end = { kind: r.kind, n: r.n, top: r.top, old, best, miss: r.miss.slice(0, 3) };
  if (r.n || r.x) { act(); RW.on('rush', { n: r.n, best }); } save(); if (quiet || scr !== 'puzzles') return; if (best && r.n > 4) FX_('confetti', 'feathers'); FX_('sound', best && r.n > 4 ? 'win' : 'draw'); enter('puzzles');
}

/* ----- Squares: learn the coordinates ----- */
function huntGo() { rn = { hunt: true, t: 30000, n: 0, at: Date.now(), s: 0, me: D.tr.vside === 'b' ? 1 : D.tr.vside === 'r' ? random() * 2 | 0 : 0 }; pz = null; enter('puzzles'); huntNext(); }
function huntNext() { let s; do s = (random() * 8 | 0) * 16 + (random() * 8 | 0); while (s === rn.s); rn.s = s; const e = $('vt'); if (e) e.textContent = sq(s); }
function huntTap(s) { if (!rn?.hunt) return; const ok = s === rn.s; FX_('sound', ok ? 'coin' : 'no'); B.cls = { [s]: ok ? 'good' : 'bad' }; draw(); if (ok) { rn.n++; $('tzN').textContent = rn.n; huntNext(); } const r = rn; clearTimeout(r.c); r.c = setTimeout(() => { if (rn === r && scr === 'puzzles') { B.cls = {}; draw(); } }, 160); }
function huntEnd(quiet) { const r = rn; rn = null; $('wrap').classList.remove('nolab'); tok++; const best = r.n > D.vision, old = D.vision; D.vision = max(D.vision, r.n); D.tr.hunt = { n: r.n, best, old }; if (r.n) { act(); RW.on('vision', { n: r.n, best }); } save(); if (quiet || scr !== 'puzzles') return; FX_('sound', best ? 'win' : 'draw'); enter('puzzles'); }

/* ----- Repeat sets: the same 30, faster every round ----- */
async function woodNew() { ptab = 'wood'; pz = null; busyNote('Picking 30 puzzles for you'); const r = max(450, D.puz - 200); await Bank.near(r, 150); if (scr !== 'puzzles' || ptab !== 'wood') return; const q = [], used = new Set(); for (let i = 0; i < 30; i++) { const p = choose(r - 150 + i * 10, PZ.filter(p => !used.has(p.i)), 16); used.add(p.i); q.push(p); } D.tr.wood = { q, i: 0, c: 1, ms: 0, ok: 0, hist: [] }; save(); woodGo(); }
function woodGo() { ptab = 'wood'; const w = D.tr.wood; loadPz(w.q[w.i]); enter('puzzles'); }
function woodDone() { const w = D.tr.wood; w.ms += min(180000, Date.now() - pz.t0); if (!pz.miss && !pz.shown) w.ok++; w.i++; if (w.i >= w.q.length) { w.hist = [...w.hist, { ms: w.ms, ok: w.ok }].slice(-8); w.i = 0; w.c++; w.ms = w.ok = 0; w.rest = true; act(); FX_('confetti', 'feathers'); RW.on('wood', { round: w.hist.length }); } save(); pills(); }
const clock = ms => { const q = Math.ceil(max(0, ms) / 1000); return `${q / 60 | 0}:${String(q % 60).padStart(2, '0')}`; };
setInterval(() => {
  if (rn) { if (scr !== 'puzzles') return rn.hunt ? huntEnd(true) : rushEnd(true); if (rn.wait) return; const n = Date.now(), d = n - rn.at; rn.at = n; if (rn.kind === 'sv') return; rn.t -= d; const e = $('tzT'); if (e) { e.textContent = rn.hunt ? Math.ceil(max(0, rn.t) / 1000) : clock(rn.t); e.classList.toggle('low', rn.t < 11000); e.classList.toggle('plus', n - (rn.plus || 0) < 900); } if (rn.t <= 0) rn.hunt ? huntEnd() : rushEnd(); }
  else if (ptab === 'wood' && pz && !pz.end && scr === 'puzzles') { const e = $('tzT'); if (e) e.textContent = clock(D.tr.wood.ms + min(180000, Date.now() - pz.t0)); }
}, 100);

/* ----- Starting and choosing ----- */
let job = 0, busyT = '';
function blank() { Object.assign(B, { moves: [], fen: null, can: 0, on: null, tap: null, sel: -1, arr: [], mk: new Set(), cls: {}, badge: null, hl: null, ev: null, flip: rn?.hunt ? !!rn.me : false }); if (rn?.hunt) B.tap = huntTap; draw(); $('wrap').classList.toggle('nolab', !!rn?.hunt); }
function busyNote(t) { busyT = t; enter('puzzles', true); busyT = ''; }
/* Called by enter() each time this screen opens. Keeps whatever is under way. */
function pzStart() { if (pz) { pzDraw(); if (pz.play) playOn(pz); else if (!pz.end && pz.at % 2) answer(430); } else blank(); }
async function fresh(mode) {
  const k = ++job; ptab = mode; pz = null; rn = null; const ready = mode !== 'weak' && Bank.have.has(Bank.band(aim())); if (!ready) busyNote('Setting up the board'); const go = p => { if (k !== job || scr !== 'puzzles' || ptab !== mode || !p) return; loadPz(p); enter('puzzles'); };
  if (mode === 'rated') { await Bank.near(aim()); return go(choose(aim())); }
  if (mode === 'calc') { const r = max(450, D.puz - 380); await Bank.near(r, 140); return go(choose(r, PZ.filter(p => p.l.length > 2 && p.l.length < (D.tr.calc.run > 4 ? 8 : 4)))); }
  if (mode === 'weak') { const W = weakest(), t = W.length ? pick(W.flatMap((w, i) => Array(4 - i).fill(w[0]))) : null; if (!t) { await Bank.near(aim()); return go(choose(aim())); } const L = await Bank.themed(t, aim()); return go(choose(aim() - 40, L)); }
  if (mode === 'theme') { const L = await Bank.themed(theme1, aim()); return go(choose(aim(), L)); }
  if (mode === 'daily') { let d = D.tr.day; if (d.d !== day()) { const q = []; for (const o of [-300, -100, 120]) { const r = max(420, min(2750, D.puz + o)); await Bank.near(r); q.push(choose(r, PZ.filter(p => !q.includes(p)))); } if (k !== job) return; d = D.tr.day = { d: day(), q, res: [] }; save(); } if (d.res.length > 2) { enter('puzzles'); return; } return go(d.q[d.res.length]); }
}
let queue = [];

/* ----- Panel ----- */
const TI = { rated: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8zM12 12v.01', daily: 'M12 7a5 5 0 100 10 5 5 0 000-10zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5', rush: 'M13 3L5 14h6l-1 7 8-11h-6z', weak: 'M4 20V9M10 20v-6M16 20V5M21 20H3M8 9l2 2 3-4', theme: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', wood: 'M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5', calc: 'M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6zM4 4l16 16', vision: 'M4 4h16v16H4zM4 12h16M12 4v16', back: 'M15 5l-7 7 7 7' };
const ti = n => `<svg class="tz-i" viewBox="0 0 24 24" aria-hidden="true"><path d="${TI[n]}"/></svg>`;
const flame = n => `<svg class="tz-f ${n > 2 ? 'lit' : ''}" viewBox="0 0 24 24" aria-hidden="true" style="--k:${min(1, n / 10)}"><path d="M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9z"/><path d="M12 21a3.200 3.200 0 01-3.200-3.200c0-2 2-2.800 3.200-5 1.200 2.200 3.200 3 3.200 5A3.200 3.200 0 0112 21z"/></svg>`;
const NAMES = { rated: 'Rated', daily: 'Daily three', rush: 'Puzzle rush', weak: 'Weak spots', theme: 'Themes', wood: 'Repeat set', calc: 'In your head', vision: 'Square hunt', queue: 'Your misses' };
const dots = d => `<span class="tz-dots" role="img" aria-label="${d.res.length} of 3 done">${[0, 1, 2].map(i => `<i class="${d.res[i] === 1 ? 'y' : d.res[i] === 0 ? 'n' : i === d.res.length ? 'at' : ''}"></i>`).join('')}</span>`;
function pillsHtml() {
  if (rn?.hunt) return '<b class="tz-t" id="tzT">30</b>'; if (rn) return `<span class="tz-x" role="img" aria-label="${rn.x} of 3 strikes">${[0, 1, 2].map(i => `<i class="${i < rn.x ? 'on' : ''}"></i>`).join('')}</span>${rn.kind === 'sv' ? '' : `<b class="tz-t" id="tzT">${clock(rn.t)}</b>`}`;
  if (!pz) return ''; if (ptab === 'daily') return dots(D.tr.day); if (ptab === 'wood') { const w = D.tr.wood, i = pz?.end ? w.i || w.q.length : w.i + 1; return `<span class="tz-p">${i} of ${w.q.length}</span><b class="tz-t" id="tzT">${clock(w.rest && pz?.end ? w.hist.at(-1).ms : w.ms)}</b>`; } if (ptab === 'queue') return `<span class="tz-p">${queue.length ? `${queue.length} more` : 'Last one'}</span>`;
  if (ptab === 'calc') return `<span class="tz-p">${flame(D.tr.calc.run)}${D.tr.calc.run}</span>`;
  const d = pz?.d; return `<span class="tz-p" title="Solved in a row">${flame(D.run)}${D.run}</span>${rates() ? `<span class="tz-p"><b id="pr">${D.puz}</b>${d !== undefined ? `<em class="${d < 0 ? 'dn' : 'up'}">${d < 0 ? '−' : '+'}${abs(d)}</em>` : ''}</span>` : ''}`;
}
function pills(was) { const e = $('tzP'); if (!e) return; e.innerHTML = pillsHtml(); if (was !== undefined && was !== D.puz && $('pr')) FX_('count', $('pr'), was, D.puz); }
function ctlHtml() {
  if (rn) return '<button data-a="tzStop">Stop</button>'; if (!pz) return ''; const an = '<button data-a="pan">Analyse</button>';
  if (pz.end) { const over = ptab === 'daily' && D.tr.day.res.length > 2 || ptab === 'wood' && D.tr.wood.rest || ptab === 'queue' && !queue.length; return an + `<button class="go wide" data-a="pnext" ${pz.play ? 'disabled' : ''}>${over ? 'Finish' : 'Next puzzle'}</button>`; }
  if (ptab === 'calc') return '<button data-a="tzPeek">Peek</button><button data-a="psol">Solution</button>'; return `<button data-a="phint" ${pz.shownAt === pz.at && pz.done ? 'disabled' : ''}>${pz.soft ? 'Show piece' : 'Hint'}</button><button data-a="psol">Solution</button>` + an;
}
const ctl = () => { const e = $('tzC'); if (e) e.innerHTML = ctlHtml(); };
const head = t => `<div class="tz-top"><button class="tz-b" data-a="tzMenu" aria-label="All puzzle modes">${ti('back')}</button><h2>${t}</h2><div id="tzP">${pillsHtml()}</div></div>`;
function pzPanel() {
  if (busyT) return `<div class="tz">${head(NAMES[ptab] || 'Puzzles')}<div id="pn" class="tz-note"><h3>${busyT}…</h3></div></div>`; if (!ptab) return menu();
  if (rn?.hunt) return `<div class="tz">${head(NAMES.vision)}<div id="pn" class="tz-note"><div class="tz-run"><b class="tz-n tz-sq" id="vt">${sq(rn.s)}</b><div><h3>Tap this square</h3><p>Found <b id="tzN">${rn.n}</b></p></div></div></div><div class="tz-c" id="tzC">${ctlHtml()}</div></div>`;
  if (rn) return `<div class="tz">${head(RUSH[rn.kind][0])}<div id="pn" class="tz-note">${rn.wait || !pz ? '<h3>Setting up…</h3>' : `<div class="tz-run"><b class="tz-n" id="tzN">${rn.n}</b><div><h3>${side()}</h3><p>Find the best move.</p></div></div>`}</div><div class="tz-c" id="tzC">${ctlHtml()}</div></div>`;
  if (pz) { const say = { rated: 'Find the best move.', daily: ['A warm-up.', 'A proper one.', 'A stretch. Take your time.'][min(2, D.tr.day.res?.length || 0)], weak: 'Picked from the ideas that slip past you.', theme: `Theme: ${esc(theme1)}.`, wood: `Round ${D.tr.wood?.c}. Go with what you see first.`, calc: 'The pieces won’t move. Work out the whole line, then tap it in move by move.', queue: 'One you missed. Another go.' }[ptab]; return `<div class="tz">${head(NAMES[ptab])}<div id="pn" class="tz-note" aria-live="polite">${pz.end ? `<h3>${pz.shown ? 'The solution' : 'Solved'}</h3>${pzWhy()}` : `<h3>${side()}</h3><p>${say}</p>`}</div><div class="tz-c" id="tzC">${ctlHtml()}</div></div>`; }
  return { rush: rushSetup, vision: huntSetup, theme: themeSetup, wood: woodSetup, daily: dailySetup }[ptab]?.() || menu();
}
function menu() {
  const W = weakest(), d = D.tr.day.d === day() ? D.tr.day : { res: [] }, w = D.tr.wood, card = (k, sub, extra = '') => `<button class="tz-m" data-a="tzMode" data-v="${k}">${ti(k)}<span><b>${NAMES[k]}</b><small>${sub}</small></span>${extra}</button>`;
  return `<div class="tz tz-menu"><div class="ph lead"><h2>Puzzles</h2>${typeof moreBtn === 'function' ? moreBtn() : ''}</div>
  <button class="tz-hero" data-a="tzMode" data-v="rated"><span><small>Your puzzle rating</small><b class="tz-big">${D.puz}</b><small>${D.hq.length > 1 ? `${D.solved} solved so far` : 'A few puzzles will find your level'}</small></span><span class="tz-hr">${flame(D.run)}<b>${D.run}</b><small>in a row</small></span><span class="go tz-play">${D.tried ? 'Keep solving' : 'Start solving'}</span></button>
  ${card('daily', d.res.length > 2 ? 'Done for today' : 'Three puzzles, each a bit harder', dots(d))}${card('rush', D.rush ? `Quick fire. Your best is ${D.rush}` : 'Quick fire, three strikes')}${card('weak', W.length ? `Next: ${W.slice(0, 2).map(x => esc(x[0].toLowerCase())).join(' and ')}` : 'Finds what slips past you as you solve')}${card('theme', 'Choose one idea and drill it')}${card('wood', w?.q ? `Round ${w.c}, puzzle ${w.i + 1} of ${w.q.length}` : 'The same 30 until they’re instant')}${card('calc', 'See the whole line without moving a piece')}${card('vision', D.vision ? `30 seconds. Your best is ${D.vision}` : 'Learn the board by name')}
  <small class="tz-src">Puzzles from the <a href="https://database.lichess.org/">Lichess database</a>, free for everyone.</small></div>`;
}
function rushSetup() {
  const e = D.tr.end, b = D.tr.best; return `<div class="tz tz-menu">${head(NAMES.rush)}${e ? `<div class="tz-res"><b class="tz-big">${e.n}</b><div><h3>${e.best && e.n ? 'Your new best' : 'Nice run'}</h3><p>${RUSH[e.kind][0]}. Longest combo ${e.top}.${!e.best && e.old ? ` Best is ${e.old}.` : ''}</p></div></div>${e.miss.length ? `<button class="big" data-a="tzMiss">Look at the ${e.miss.length > 1 ? e.miss.length + ' you missed' : 'one you missed'}</button>` : ''}` : '<p>Solve as many as you can. They get harder as you go, and three misses end it. Every five in a row adds 5 seconds.</p>'}
  <div class="tz-3">${Object.entries(RUSH).map(([k, v]) => `<button data-a="tzRush" data-v="${k}" class="${(e?.kind || 'm3') === k ? 'go' : ''}"><b>${v[0]}</b><small>${b[k] ? `Best ${b[k]}` : k === 'sv' ? 'No clock' : 'Not tried yet'}</small></button>`).join('')}</div></div>`;
}
function huntSetup() { const h = D.tr.hunt; return `<div class="tz tz-menu">${head(NAMES.vision)}${h ? `<div class="tz-res"><b class="tz-big">${h.n}</b><div><h3>${h.best && h.n ? 'Your new best' : 'Squares found'}</h3><p>Your best is ${D.vision}.</p></div></div>` : '<p>A square is named, you tap it. The labels are hidden. Knowing the board by name makes lines easier to read and to picture.</p>'}<fieldset><legend>Your side</legend><div class="tz-3">${[['w', 'White'], ['b', 'Black'], ['r', 'Either']].map(([k, t]) => `<button data-a="tzSide" data-v="${k}" aria-pressed="${D.tr.vside === k}">${t}</button>`).join('')}</div></fieldset><button class="go big" data-a="vision">${h ? 'Go again' : 'Start'}</button></div>`; }
function themeSetup() { return `<div class="tz tz-menu">${head(NAMES.theme)}${TH_GROUPS.map(([g, L]) => `<h3>${g}</h3><div class="tz-th">${L.map(t => { const v = D.themes[t]; return `<button data-a="theme" data-v="${esc(t)}"><span>${esc(t)}</span>${v ? `<small>${round(v[0] / v[1] * 100)}%</small>` : ''}</button>`; }).join('')}</div>`).join('')}</div>`; }
function dailySetup() { const d = D.tr.day, n = sum(d.res || []); return `<div class="tz tz-menu">${head(NAMES.daily)}<div class="tz-res"><b class="tz-big">${n}/3</b><div><h3>That’s today’s three</h3><p>${n === 3 ? 'All at the first try.' : n ? 'The ones you missed will come back in your reviews.' : 'Tough set. They’ll come back in your reviews, and they’ll feel different.'} ${D.daily.n > 1 ? `${D.daily.n} days in a row.` : ''}</p></div></div><p>New ones arrive at midnight.</p><button class="go big" data-a="tzMode" data-v="rated">Rated puzzles</button></div>`; }
function woodSetup() {
  const w = D.tr.wood; if (!w?.q) return `<div class="tz tz-menu">${head(NAMES.wood)}<p>You get 30 puzzles a little below your level. Solve them all, then do the same 30 again, and again. Each round should take about half the time.</p><p>By the end you’re recognising patterns instead of working them out, which is how strong players see the board.</p><button class="go big" data-a="tzWood">Pick my 30</button></div>`; const H = w.hist, m = max(1, ...H.map(h => h.ms));
  return `<div class="tz tz-menu">${head(NAMES.wood)}${H.length ? `<div class="bars">${H.map((h, i) => `<span>Round ${i + w.c - H.length}</span><i><u style="width:${h.ms / m * 100}%"></u></i><b>${clock(h.ms)}, ${h.ok}/30</b>`).join('')}</div><p>${H.length > 1 ? H.at(-1).ms < H.at(-2).ms ? `${round((1 - H.at(-1).ms / H.at(-2).ms) * 100)}% faster than the round before.` : 'Slower this time, which happens. Rest a day and go again.' : `Next time, try for ${clock(H[0].ms / 2)}.`}</p>` : '<p>Round one is about getting them right. Speed comes later.</p>'}<button class="go big" data-a="tzWoodGo">${w.i ? 'Carry on' : `Start round ${w.c}`}</button>${H.length ? '<button data-a="tzWood">Pick a new 30</button>' : ''}</div>`;
}

const TR = {
  browsing: () => !pz && !rn && !busyT, load: Bank.near, themed: Bank.themed, aim, weakest, count: 10067,
  ACT: {
    tzMenu: () => { if (rn) return rn.hunt ? huntEnd() : rushEnd(); job++; ptab = null; pz = null; enter('puzzles'); }, tzStop: () => rn?.hunt ? huntEnd() : rushEnd(),
    tzMode: e => { const v = e.dataset.v; job++; pz = null; rn = null; if (['rated', 'weak', 'calc', 'daily'].includes(v)) return fresh(v); if (v === 'rush') D.tr.end = null; if (v === 'vision') D.tr.hunt = null; if (v === 'wood' && D.tr.wood) D.tr.wood.rest = false; ptab = v; enter('puzzles'); },
    ptab: e => TR.ACT.tzMode(e), pday: () => { scr === 'puzzles' || enter('puzzles'); fresh('daily'); }, prush: () => { job++; pz = null; rn = null; ptab = 'rush'; D.tr.end = null; enter('puzzles'); }, tzRush: e => rushGo(e.dataset.v), rush: () => rushGo('m3'), rend: () => rushEnd(), vision: () => huntGo(), tzSide: e => { D.tr.vside = e.dataset.v; save(); enter('puzzles', true); },
    theme: e => { theme1 = e.dataset.v; fresh('theme'); }, tzWood: () => woodNew(), tzWoodGo: () => { D.tr.wood.rest = false; woodGo(); }, tzMiss: () => { queue = D.tr.end.miss.slice(); ptab = 'queue'; TR.ACT.pnext(); },
    pnext: () => { if (ptab === 'queue') { const p = queue.shift(); if (!p) { ptab = 'rush'; pz = null; return enter('puzzles'); } loadPz(p); return enter('puzzles'); } if (ptab === 'wood') { if (D.tr.wood.rest) { D.tr.wood.rest = false; pz = null; return enter('puzzles'); } return woodGo(); } if (ptab) fresh(ptab); },
    phint: () => { if (!pz || pz.end || pz.at % 2) return; if (!pz.soft) { pz.soft = true; ctl(); const t = pz.p.t.find(t => t !== 'Winning tactic' && !/endgame/i.test(t)); return pzNote('A nudge', `<p>${t ? `Look for this: ${esc(t.toLowerCase())}.` : 'Check every capture and every check first.'} ${rates() ? 'Still counts as solved, with no rating change.' : 'Still counts as solved.'}</p>`); } missed(); score(false); const m = un(pz.p.l[pz.at]); B.mk = new Set([m & 127]); draw(); pz.shownAt = pz.at; ctl(); pzNote('Use this piece', '<p>Where does it do the most damage?</p>'); },
    psol: () => { if (!pz || pz.end) return; clearTimeout(pz.w); missed(); score(false); replayLine(false); }, tzPeek: () => { if (!pz || pz.end) return; missed(); score(false); pz.peek = true; sel = -1; pzDraw(); pzNote(side(), '<p>Here’s where your line has got to. Finish it from here.</p>'); },
    pan: () => { if (!pz) return; if (!pz.end) { missed(); score(false); } A = { moves: [], sans: [], fen: pz.p.f, view: null, an: [], rev: null, me: pz.me }; B.flip = !!pz.me; if (!pz.end) { pz.end = pz.shown = true; pz.mv = []; pz.at = 0; pz.done = true; if (ptab === 'daily') dailyDone(); if (ptab === 'wood') woodDone(); } clearTimeout(pz.w); pz.play = false; A.from = 'puzzles'; enter('analyse'); }, tzBack: () => enter('puzzles')
  }
};
/* The analysis board offers the way back when it was opened from a puzzle */
anPanel = (f => () => A.from === 'puzzles' && pz && !A.busy ? `<button class="tz-back" data-a="tzBack">${ti('back')}Back to the puzzle</button>${f()}` : f())(anPanel);
setTimeout(() => Bank.near(aim()), 2500);
