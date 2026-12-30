/* ---------- Learning: lessons, openings, endgames, spaced repetition and the road to master ---------- */
let les = null, opn = null, fix = null, ltab = 'road';
const dayN = () => { const d = new Date(); return round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const moveOf = u => X.legal().find(m => E.uci(m) === u), hush = () => Object.assign(B, { hl: null, tap: null, arr: [], cls: {}, badge: null, ev: null, pm: 0 });
const starRow = n => `<span class="lstars" role="img" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => `<svg viewBox="0 0 20 20" class="${i <= n ? 'on' : ''}"><path d="M10 1.500l2.600 5.500 6 .8-4.400 4.200 1.100 6L10 15.100 4.700 18l1.100-6L1.400 7.800l6-.8z"/></svg>`).join('')}</span>`;

/* Lessons. A step without a position carries on from the one before it. */
function lessonStep() { const s = les.l.s[les.i]; tok++; if (s.f) les.f = s.f; B.flip = les.f.split(' ')[1] === 'b'; hush(); Object.assign(B, { moves: [], fen: les.f, hl: s.hl || null, can: B.flip ? 2 : 1, on: lessonMove }); draw(); }
function lessonMove(m, anim) {
  const L = les, s = L.l.s[L.i], ex = L.exam; X.load(L.f); const u = E.uci(m), t = X.san(m), ok = !!(s.a?.includes(u) || s.m && t.endsWith('#'));
  hush(); B.moves = [m]; B.can = 0; B.cls = { [m >> 7 & 127]: ok ? 'good' : 'bad' }; thock(t); draw(); if (anim) slide(m); tune(ok ? YES : NO);
  if (ex) { ok ? ex.ok++ : ex.no++; ex.log.push(ok); const k = ++tok; if (!ok) { X.load(L.f); const b = s.a ? un(s.a[0]) : X.legal().find(q => X.san(q).endsWith('#')); if (b) B.arr = [[b]]; } coachSay(ok ? 'Correct.' : 'Not this time. The arrow shows the answer.'); const d = $('exd'); if (d) d.innerHTML = examDots(ex); setTimeout(() => k === tok && examNext(), ok ? 700 : 1900); if (!ok) draw(); return; }
  if (!ok) { if (!s.i) L.miss++; const k = ++tok; coachSay((s.i || s.b ? 'That isn’t the idea here. ' : 'Not quite. ') + s.t); setTimeout(() => { if (k === tok) lessonStep(); }, 850); return; }
  let n = L.i + 1; const on = s.r && s.a[0] === u && L.l.s[n] && !L.l.s[n].f; if (!on) while (L.l.s[n] && !L.l.s[n].f) n++;
  if (!L.l.s[n]) return lessonDone(s.ok);
  if (!on) { L.to = n; return coachSay(s.ok, '<button class="go" data-a="lnext">Continue</button>'); }
  const k = ++tok; coachSay(s.ok); setTimeout(() => {
    if (k !== tok || les !== L) return; X.load(L.f); X.make(m); const r = moveOf(s.r); thock(X.san(r)); X.make(r); L.f = X.fen(); L.i = n; hush(); Object.assign(B, { moves: [], fen: L.f, hl: s.r, can: 0 }); draw(); slide(r);
    Object.assign(B, { can: B.flip ? 2 : 1, on: lessonMove }); const c = $('lstep'); if (c) c.textContent = `Step ${n + 1} of ${L.l.s.length}`; coachSay(`${s.ok} ${L.l.s[n].t}`); draw();
  }, 650);
}
function lessonDone(praise) {
  const id = les.l.id, st = les.miss > 2 ? 1 : les.miss ? 2 : 3, first = !D.done[id], was = D.lr.stars[id] || 0; D.done[id] = 1; D.lr.stars[id] = max(was, st); les.end = st; act(); save(); RW.on('lesson', { id, stars: st, first });
  const i = LESSONS.indexOf(les.l), n = LESSONS.slice(i + 1).concat(LESSONS).find(l => !D.done[l.id]); les.nx = n; if ($('lctl')) $('lctl').hidden = true;
  coachSay(praise + (st === 3 ? ' Three stars, no mistakes.' : ''), `<div class="ldone">${starRow(st)}</div><div class="row">${n ? `<button class="go" data-a="lesson" data-n="${LESSONS.indexOf(n)}">Next: ${esc(n.n)}</button>` : ''}<button data-a="lstop">To the road</button></div>`);
}

/* Spaced repetition. Each card is a position and its best move; right answers push it further away. */
const GAPS = [0, 1, 3, 7, 16, 35, 80], keyOf = f => f.split(' ').slice(0, 3).join(' '), dueCards = () => { const t = dayN(); return D.lr.cards.filter(c => c.due <= t).sort((a, b) => a.due - b.due || a.box - b.box); };
const dueReps = () => { const t = dayN(); return Object.entries(D.lr.rep).filter(([n, r]) => r.due <= t && LINES.some(l => l[0] === n)).sort((a, b) => a[1].due - b[1].due).map(x => x[0]); };
const SRC = { game: 'From one of your games', puzzle: 'A puzzle that got away', opening: 'From your openings', lesson: 'From a lesson' };
function addCard(fen, best, src = 'puzzle', o = {}) {
  const b = String(best || '').trim().split(/\s+/)[0]; if (!fen || !b) return false; let good = false; try { W2.load(fen); good = W2.legal().some(m => E.uci(m) === b); } catch {} if (!good) return false;
  const k = keyOf(fen), C = D.lr.cards, old = C.find(c => keyOf(c.f) === k), t = dayN();
  if (old) Object.assign(old, { b, box: 0, due: t + 1 }); else C.push({ f: fen, b, s: src, w: o.was || '', box: 0, due: src === 'game' ? t : t + 1, at: t });
  if (C.length > 250) { C.sort((x, y) => y.box - x.box || x.at - y.at); C.shift(); } save(); return true;
}
function grown(c, ok) { const t = dayN(); if (!ok) { c.box = 0; c.due = t + 1; } else if (++c.box >= GAPS.length) D.lr.cards = D.lr.cards.filter(x => x !== c); else c.due = t + GAPS[c.box]; }
function fixStart() { const q = dueCards(); fix = { q: (q.length ? q : D.lr.cards.slice().sort((a, b) => a.due - b.due)).slice(0, 10), i: 0, ok: 0, extra: !q.length }; if (!fix.q.length) fix = null; les = opn = null; ltab = 'fix'; enter('learn'); }
function fixStep() { const c = fix.q[fix.i]; tok++; fix.miss = fix.miss && fix.hold; fix.hold = false; B.flip = c.f.split(' ')[1] === 'b'; hush(); Object.assign(B, { moves: [], fen: c.f, can: B.flip ? 2 : 1, on: fixMove }); draw(); }
async function fixMove(m, anim) {
  const F = fix, c = F.q[F.i]; X.load(c.f); const t = X.san(m), w = why(X, m); hush(); B.moves = [m]; B.can = 0; thock(t); draw(); if (anim) slide(m); let ok = E.uci(m) === c.b || t.endsWith('#'); const k = ++tok;
  if (!ok && c.s !== 'opening') { /* something else may be just as good, so ask the engine before saying no */
    coachSay('Let me check that one.'); X.load(c.f); const s = X.side, a = await adviser({ moves: [], fen: c.f, ms: 350 }), z = await adviser({ moves: [m], fen: c.f, ms: 350 }); if (k !== tok || fix !== F) return; const d = (win(a.score) - win(z.score)) * (s ? -1 : 1); ok = d < 4;
  }
  B.cls = { [m >> 7 & 127]: ok ? 'good' : 'bad' }; draw(); tune(ok ? YES : NO);
  if (!ok) { F.miss = true; coachSay(c.s === 'opening' ? `${t} is playable, but not your line. Try again.` : `${t} isn’t strong enough. Look again.`); F.hold = true; setTimeout(() => { if (k === tok && fix === F) fixStep(); }, 900); return; }
  if (!F.extra || F.miss) grown(c, !F.miss); if (!F.miss) F.ok++; save(); F.solved = true; coachSay(`${F.miss ? 'That’s the one' : 'Yes'}. ${tell(t, w)}${F.miss ? ' I’ll bring it back tomorrow.' : c.box && D.lr.cards.includes(c) ? ` You’ll see it again in ${GAPS[c.box]} day${GAPS[c.box] > 1 ? 's' : ''}.` : ''}`, `<button class="go" data-a="fnext">${F.i + 1 < F.q.length ? 'Next position' : 'Finish'}</button>`);
}
function fixEnd() { const F = fix, n = F.q.length; F.end = true; D.lr.fixes++; D.lr.fixDay = day(); act(); save(); RW.on('srs', { n, ok: F.ok }); }

/* Openings, with a personal repertoire that comes back on a schedule */
const sideOf = l => l[4]?.me ?? l[3]?.me ?? +/Defence|Declined|Accepted|Sveshnikov|Najdorf|Dragon|Marshall/.test(l[0]);
function openLine(name, rep) { const l = LINES.find(x => x[0] === name); if (!l) return; const r = D.lr.rep[name]; les = fix = null; opn = { l, i: 0, mv: [], me: r?.me ?? sideOf(l), show: !rep, rep: !!rep, slips: 0, hinted: !rep }; B.flip = !!opn.me; enter('learn'); }
function opStep() {
  const o = opn, L = o.l[1].split(' '), my = o.me; hush();
  if (o.i >= L.length) return opDone();
  Object.assign(B, { moves: o.mv, fen: null, arr: o.show && o.i % 2 === my ? [[un(L[o.i])]] : [], can: o.i % 2 === my ? 1 << my : 0, on: opMove }); draw(); const c = $('lstep'); if (c) c.textContent = `Move ${min(L.length, o.i + 1)} of ${L.length}`;
  if (o.i % 2 !== my) { const k = ++tok; setTimeout(() => { if (k !== tok || opn !== o) return; X.replay(o.mv); const m = moveOf(L[o.i]); thock(X.san(m)); o.mv = [...o.mv, m]; o.i++; opStep(); slide(m); }, 450); }
}
function opDone() {
  const o = opn, n = o.l[0], first = !D.open[n], clean = !o.hinted && !o.slips; B.moves = o.mv; B.can = 0; draw(); if (o.end) return; o.end = true; D.open[n] = 1; act(); tune(YES);
  const r = D.lr.rep[n]; if (r && !o.hinted) { r.box = clean ? min(GAPS.length - 1, r.box + 1) : 0; r.due = dayN() + max(1, GAPS[r.box]); } save(); if (first || o.rep) RW.on('opening', { name: n, first });
  const nx = o.rep && dueReps()[0]; coachSay(o.hinted ? `That’s the ${n}. Now try it from memory.` : clean ? `The ${n}, from memory and without a slip.${r ? ` Back in ${GAPS[r.box] || 1} day${GAPS[r.box] > 1 ? 's' : ''}.` : ''}` : `Done, with ${o.slips} slip${o.slips > 1 ? 's' : ''}.${r ? ' It comes back tomorrow.' : ''}`,
    `<div class="row">${nx ? `<button class="go" data-a="rnextline">Next: ${esc(nx)}</button>` : `<button class="${o.hinted || o.slips ? 'go' : ''}" data-a="oagain">${o.hinted ? 'From memory' : 'Again'}</button>`}${r || o.l[3] ? '' : '<button data-a="oadd">Add to my openings</button>'}</div>`);
}
function opMove(m, anim) {
  const o = opn, L = o.l[1].split(' '); if (E.uci(m) !== L[o.i]) { tune(NO); o.slips++; if (o.rep) { X.replay(o.mv); addCard(X.fen(), L[o.i], 'opening'); } o.show = true; opStep(); return coachSay('That isn’t in this line. Follow the arrow.'); }
  X.replay(o.mv); const t = X.san(m); thock(t); if (!o.hinted) o.show = false; coachSay(tell(t, why(X, m))); o.mv = [...o.mv, m]; o.i++; opStep(); if (anim) slide(m);
}

/* The road: six stages, each with things to learn and a test to pass */
const STAGES = [
  { name: 'Beginner', band: 'Under 800', max: 800, goal: 850, piece: 1, about: 'Learn how everything moves, stop giving pieces away, and spot mate in one.', mix: 'Mostly tactics and playing', op: ['Four Knights Game', 'Italian Game', 'London System'] },
  { name: 'Improver', band: '800 to 1200', max: 1200, goal: 1200, piece: 2, about: 'Forks, pins and loose pieces decide nearly every game here. Learn to look for them on both sides.', mix: 'Half tactics, a quarter games, a quarter endgames', op: ['Scotch Game', 'Vienna Game', 'Scandinavian Defence', 'Caro-Kann Defence', 'Queen’s Gambit Declined'] },
  { name: 'Club player', band: '1200 to 1500', max: 1500, goal: 1500, piece: 3, about: 'Longer combinations, your first plans, and the rook endings everyone should know.', mix: 'Tactics, then your own games, then endgames', op: ['Ruy Lopez', 'French Defence', 'Sicilian Defence', 'Slav Defence', 'King’s Indian Defence', 'Catalan Opening'] },
  { name: 'Strong club', band: '1500 to 1800', max: 1800, goal: 1800, piece: 4, about: 'Calculate forcing lines to the end, attack with a reason, and defend bad positions.', mix: 'Calculation and slow games, with careful review', op: ['Sicilian Najdorf', 'Nimzo-Indian Defence', 'Grünfeld Defence', 'Queen’s Gambit Accepted', 'French Winawer', 'Caro-Kann Advance'] },
  { name: 'Expert', band: '1800 to 2000', max: 2000, goal: 2000, piece: 5, about: 'Quiet moves, long plans and endings played like a machine.', mix: 'Deep calculation, endgames and a real repertoire', op: ['Ruy Lopez Closed', 'Berlin Defence', 'Sicilian Dragon', 'Italian Giuoco Pianissimo', 'Queen’s Gambit Exchange'] },
  { name: 'Master', band: '2000 and up', max: 2200, goal: 2200, piece: 6, about: 'Few new ideas, much more precision. Your own mistakes are now the best textbook.', mix: 'Your own games, hard calculation, theoretical endings', op: ['Marshall Attack', 'Sicilian Sveshnikov', 'King’s Indian Mar del Plata', 'Najdorf English Attack', 'Semi-Slav Meran'] }];
const drillsOf = s => DRILLS.map((d, i) => [d, i]).filter(([d]) => (d[3]?.st ?? 1) === s), linesOf = s => LINES.filter(l => STAGES[s].op.includes(l[0]));
const bossOf = s => { const g = STAGES[s].max; return BOTS.slice().sort((a, b) => abs(a.r - g) - abs(b.r - g))[0]; }, targets = s => { const lo = s ? STAGES[s - 1].max : 0, L = BOTS.filter(b => b.r > lo && b.r <= STAGES[s].max), z = bossOf(s); return [...L.filter(b => b !== z).slice(-3), z]; };
const testOf = s => { const b = bossOf(s); return [{ t: 'Pass the stage test, 8 out of 10', ok: !!D.lr.exam[s], act: 'exam', n: s }, { t: `Beat ${b.name} (${b.r})`, ok: D.record[b.id]?.w > 0, act: 'target', v: b.id }, { t: `Reach a rating of ${STAGES[s].goal}`, ok: max(D.elo, ...D.hp.map(h => h[1])) >= STAGES[s].goal, act: 'to', v: 'play' }]; };
const passedStage = s => testOf(s).every(x => x.ok), stageNow = () => { const i = STAGES.findIndex((x, s) => !passedStage(s)); return i < 0 ? 5 : i; };
const stageCount = s => { const L = LESSONS.filter(l => l.st === s), d = drillsOf(s), o = linesOf(s), t = testOf(s); return [L.filter(l => D.done[l.id]).length + d.filter(x => D.drills[x[1]]).length + o.filter(l => D.open[l[0]]).length + t.filter(x => x.ok).length, L.length + d.length + o.length + t.length]; };

/* Stage test: positions from this stage's lessons, topped up with puzzles of the right strength */
function examStart(s) {
  const mix = L => L.map(x => [random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), own = mix(LESSONS.filter(l => l.st === s).flatMap(l => l.s.filter(x => x.f && !x.i && !x.b))).slice(0, 5), lo = [500, 700, 1000, 1350, 1600, 1800][s], hi = [800, 1100, 1450, 1750, 2050, 2500][s];
  const pool = typeof PZ !== 'undefined' ? PZ : [], near = pool.filter(p => p.r >= lo && p.r <= hi), more = mix(near.length > 9 ? near : pool.slice().sort((a, b) => abs(a.r - (lo + hi) / 2) - abs(b.r - (lo + hi) / 2)).slice(0, 25)).slice(0, 10 - own.length).map(p => ({ f: p.f, a: [p.l[0]], hl: p.m }));
  let q = mix([...own, ...more]); while (q.length < 10 && q.length) q = q.concat(q).slice(0, 10); les = { l: { n: `${STAGES[s].name} test`, s: q }, i: 0, miss: 0, exam: { st: s, ok: 0, no: 0, log: [] } }; opn = fix = null; enter('learn');
}
const examDots = e => Array.from({ length: 10 }, (x, i) => `<i class="${e.log[i] === undefined ? '' : e.log[i] ? 'ok' : 'no'}"></i>`).join('');
function examNext() {
  const e = les.exam; if (les.i + 1 < les.l.s.length && e.no < 3) { les.i++; return enter('learn', true); } const pass = e.ok > 7; e.end = true; if (pass && !D.lr.exam[e.st]) D.lr.exam[e.st] = day(); act(); save(); B.can = 0; RW.on('exam', { st: e.st, ok: e.ok, pass }); if (pass) { FX.confetti(); tune(YES); }
  coachSay(pass ? `Passed, with ${e.ok} right. ${passedStage(e.st) ? `That completes the ${STAGES[e.st].name.toLowerCase()} stage!` : 'One big step along the road.'}` : `${e.ok} right this time, and three misses end the test. The positions change every try, so come back whenever you like.`, `<div class="row"><button class="go" data-a="lstop">Back to the road</button>${pass ? '' : `<button data-a="exam" data-n="${e.st}">Try again</button>`}</div>`);
}

/* The single best next step, chosen from what the player is getting wrong */
const TYPE = { hang: ['pieces left where they could be taken', 'free', 'Loose piece'], mate: ['checkmates you could have played', 'cct', 'Mate in 2'], mated: ['checkmates you walked into', 'patterns', 'Defence'], back: ['trouble on your back row', 'luft', 'Back rank'], tactic: ['tactics you could have used', 'dbl', 'Fork'], end: ['endgame moves', 'opp', 'Endgame'], open: ['opening moves', 'centre', 'Defence'], plan: ['middlegame plans', 'outpost', 'Winning tactic'] };
const lessonAct = (l, why0) => ({ title: l.n, why: why0, act: 'lesson', n: LESSONS.indexOf(l) }), topWeak = () => Object.entries(D.lr.weak).filter(x => TYPE[x[0]] && x[1] >= 2).sort((a, b) => b[1] - a[1]);
const phaseWeak = () => { const R = D.games.filter(g => g.kind === 'bot' && g.an?.ph).slice(0, 12), v = [0, 1, 2].map(i => { const a = R.map(g => g.an.ph[i]).filter(x => x != null); return a.length > 1 ? avg(a) : 101; }), lo = min(...v); return lo < 80 ? v.indexOf(lo) : -1; };
const freshFix = () => { const q = dueCards(); return q.length > 0 && q.every(c => c.at === dayN()); };
function nextStep() {
  const s = stageNow(), S = STAGES[s], todo = LESSONS.filter(l => !D.done[l.id] && l.st <= s + 1), here = LESSONS.filter(l => !D.done[l.id] && l.st <= s), due = LR.due(), ix = [];
  if (Object.keys(D.done).length > 2 && (due > 4 || due && D.lr.fixDay !== day() && D.lr.cards.length)) return { title: `Fix-up: ${min(10, dueCards().length) || dueReps().length} ${dueCards().length ? 'position' : 'opening'}${(min(10, dueCards().length) || dueReps().length) === 1 ? '' : 's'}`, why: freshFix() ? 'Fresh from today’s games. Find the better move while you still remember the position.' : 'These are ones you missed. Meeting them again just as you’re about to forget is what makes them stick.', act: dueCards().length ? 'fixup' : 'repgo', n: 0 };
  const g0 = D.games[0]; if (g0 && g0.kind === 'bot' && !g0.an && g0.mine !== 'w' && g0.moves.length > 19) return { title: 'Review your last game', why: `${botOf(g0.bot)?.name || 'Your opponent'} found something. See where it turned, while you still remember what you were thinking.`, act: 'game', n: 0 };
  if (D.games.length + Object.keys(D.done).length > 2) {
    for (const [k] of topWeak()) { const l = todo.find(l => l.id === TYPE[k][1]) || todo.find(l => l.th?.includes(TYPE[k][2])); if (l) return lessonAct(l, `Your reviewed games show ${TYPE[k][0]} more than anything else. This is the cure.`); }
    const th = Object.entries(D.themes).filter(([t, v]) => v[1] > 3 && v[0] / v[1] < .6).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]); for (const [t, v] of th) { const l = todo.find(l => l.th?.includes(t)); if (l) return lessonAct(l, `You solve ${round(v[0] / v[1] * 100)}% of puzzles with the theme “${t.toLowerCase()}”. This lesson is about that.`); ix.push(t); }
    const p = phaseWeak(); if (p >= 0) { const l = todo.find(l => l.ph === p); if (l) return lessonAct(l, `The ${PH[p].toLowerCase()} is your least accurate part of the game right now.`); }
  }
  if (here.length) return lessonAct(here[0], here[0].st < s ? 'A gap from an earlier stage, quickly filled.' : `Next on the ${S.name.toLowerCase()} stage of your road.`);
  if (ix.length) return { title: `${ix[0]} puzzles`, why: 'Your weakest puzzle theme at the moment.', act: 'theme', n: 0, v: ix[0] };
  const d = drillsOf(s).find(x => !D.drills[x[1]]); if (d) return { title: d[0][0], why: `An endgame worth knowing at this stage. ${d[0][2]}`, act: 'drill', n: d[1] };
  const o = linesOf(s).find(l => !D.open[l[0]]); if (o) return { title: o[0], why: 'An opening that suits this stage. Learn it once, then it comes back on a schedule.', act: 'open', n: LINES.indexOf(o) };
  const t = testOf(s).find(x => !x.ok); if (t) return { title: t.t, why: 'You’ve learned what this stage teaches. Time to prove it.', act: t.act, n: t.n ?? 0, v: t.v };
  return { title: 'Play a slow game, then review it', why: 'At this level your own games are the best teacher.', act: 'slow', n: 0 };
}
const nextCard = () => { const n = LR.next(); return n ? `<section class="nextup"><small>Best next step</small><h3>${esc(n.title)}</h3><p>${esc(n.why)}</p><button class="go" data-a="${n.act}" data-n="${n.n ?? 0}" data-v="${esc(n.v ?? '')}">Start</button></section>` : ''; };
const tick = ok => `<i class="tk ${ok ? 'on' : ''}" aria-label="${ok ? 'Done' : 'To do'}"></i>`;
function road() {
  const now = stageNow(); return `<div class="road">${STAGES.map((S, s) => {
    const [a, n] = stageCount(s), done = passedStage(s), L = LESSONS.filter(l => l.st === s), dr = drillsOf(s), op = linesOf(s), state = done ? 'done' : s === now ? 'now' : '';
    let c = ''; return `<details class="stg ${state}" ${s === (les0 ?? now) ? 'open' : ''} data-st="${s}"><summary><span class="node">${piece(S.piece, 'club')}</span><span class="sh"><b>${S.name}</b><small>${S.band}${done ? ', complete' : ''}</small><i class="pb"><u style="width:${a / n * 100}%"></u></i></span><small class="ct">${a}/${n}</small></summary>
    <div class="sb"><p>${S.about}</p><p class="mix"><b>How to spend your time</b> ${S.mix}.</p>${L.map(l => { const h = l.ch !== c ? `<h4>${c = l.ch}</h4>` : ''; return `${h}<button data-a="lesson" data-n="${LESSONS.indexOf(l)}"><span>${l.n}</span>${D.done[l.id] ? starRow(D.lr.stars[l.id] || 1) : `<small>${l.s.length} step${l.s.length > 1 ? 's' : ''}</small>`}</button>`; }).join('')}
    ${dr.length ? `<h4>Endgames to win or hold</h4>${dr.map(([d, i]) => `<button data-a="drill" data-n="${i}"><span>${d[0]}</span>${D.drills[i] ? tick(1) : `<small>${d[3]?.goal === 'draw' ? 'Hold the draw' : 'Win it'}</small>`}</button>`).join('')}` : ''}${op.length ? `<h4>Openings that fit</h4>${op.map(l => `<button data-a="open" data-n="${LINES.indexOf(l)}"><span>${l[0]}</span>${D.open[l[0]] ? tick(1) : '<small>Learn</small>'}</button>`).join('')}` : ''}
    <h4>Birds to beat</h4><div class="tg">${targets(s).map(b => `<button data-a="target" data-v="${b.id}" aria-label="Play ${esc(b.name)}, ${b.r}">${bird(b.look)}<b>${esc(b.name)}</b><small>${D.record[b.id]?.w ? 'Beaten' : b.r}</small></button>`).join('')}</div>
    <div class="grad"><h4>To finish this stage</h4>${testOf(s).map(x => `<button data-a="${x.act}" data-n="${x.n ?? 0}" data-v="${x.v ?? ''}">${tick(x.ok)}<span>${esc(x.t)}</span></button>`).join('')}</div></div></details>`; }).join('')}<p class="end">Real masters needed years, and so will you. The road is long, but every stage makes you hard to beat.</p></div>`;
}
let les0 = null; document.addEventListener('toggle', e => { const s = e.target.dataset?.st; if (s !== undefined && e.target.open) { les0 = +s; e.target.parentElement.querySelectorAll('details[open]').forEach(d => { if (d !== e.target) d.open = false; }); } }, true);

function learnPanel() {
  const top = (t, sub, stop) => `<div class="ph"><h2>${esc(t)}</h2><button class="lx" data-a="lstop">${stop}</button></div><p class="lsub" id="lstep">${sub}</p>`;
  if (les?.exam?.end || les?.end) les = null; /* finished, then left and came back */
  if (les?.exam) return `<div class="ph"><h2>${les.l.n}</h2><button class="lx" data-a="lstop">Stop</button></div><div class="exd" id="exd">${examDots(les.exam)}</div>${coachBox(`${les.l.s[les.i].f.split(' ')[1] === 'b' ? 'Black' : 'White'} to move. Find the best move. One try each, and I’ll keep quiet.`)}`;
  if (les) return `${top(les.l.n, `Step ${les.i + 1} of ${les.l.s.length}`, 'Close')}${coachBox(les.l.s[les.i].t)}<div class="row" id="lctl"><button data-a="lhint">Show me</button><button data-a="lback" ${les.i ? '' : 'disabled'}>Start over</button></div>`;
  if (opn) return `${top(opn.l[0], 'Move 1', 'Close')}${coachBox(opn.show ? opn.l[2] + ' Follow the arrows.' : 'From memory now. Play your side’s moves.')}<div class="row"><button data-a="oshow">${opn.show ? 'Hide arrows' : 'Show arrows'}</button><button data-a="oside">Play ${opn.me ? 'White' : 'Black'}</button></div>`;
  if (fix && !fix.end) { const c = fix.q[fix.i]; return `${top('Fix-up', `Position ${fix.i + 1} of ${fix.q.length}`, 'Stop')}${coachBox(`${c.s === 'game' && c.at === dayN() ? 'Fresh from today’s games' : SRC[c.s] || SRC.puzzle}. ${c.f.split(' ')[1] === 'b' ? 'Black' : 'White'} to move.${c.w ? ` Last time you played ${c.w}.` : ''} What’s best?`)}<div class="row"><button data-a="fhint">Hint</button><button data-a="fshow">Show me</button></div>`; }
  const due = LR.due(), tabs = `<div class="tabs">${[['road', 'Road'], ['fix', due ? `Fix-up ${due}` : 'Fix-up'], ['openings', 'Openings'], ['drills', 'Endgames']].map(([a, t]) => `<button data-a="ltab" data-v="${a}" aria-pressed="${ltab === a}">${t}</button>`).join('')}</div>`, head = `<div class="ph"><h2>Learn</h2>${typeof moreBtn === 'function' ? moreBtn() : ''}</div>${tabs}`;
  if (ltab === 'fix') {
    const C = D.lr.cards, q = dueCards().length, r = dueReps(), end = fix?.end ? `<div class="fend"><b>${min(fix.ok, fix.q.length)} of ${fix.q.length}</b><span>${fix.ok === fix.q.length ? 'Every one right first time.' : 'The rest come back tomorrow.'}</span></div>` : ''; if (fix?.end) fix = null; const nx = C.length ? min(...C.map(c => c.due)) - dayN() : 0;
    return `${head}${end}${coachBox(C.length ? q ? `${q} position${q > 1 ? 's are' : ' is'} ready to see again.` : `Nothing due right now. The next one comes back ${nx < 2 ? 'tomorrow' : `in ${nx} days`}.` : 'Mistakes from your reviewed games and puzzles you missed collect here. I’ll bring each one back until you know it by heart.')}
    ${C.length ? `<button class="${q ? 'go' : ''} big" data-a="fixup">${q ? `Fix ${min(10, q)} position${q > 1 ? 's' : ''}` : 'Practise anyway'}</button><div class="boxes" role="img" aria-label="Cards by how well you know them">${['New', '1 day', '3 days', '1 week', '2 weeks', '5 weeks', '11 weeks'].map((t, i) => { const n = C.filter(c => c.box === i).length; return `<span><i style="height:${n ? 8 + n / C.length * 62 : 3}px"></i><b>${n}</b><small>${t}</small></span>`; }).join('')}</div>` : '<button class="big" data-a="to" data-v="play">Play a game</button>'}
    ${r.length ? `<button data-a="repgo">Practise ${r.length} opening${r.length > 1 ? 's' : ''} due today</button>` : ''}`;
  }
  if (ltab === 'openings') {
    const R = D.lr.rep, t = dayN(), my = Object.entries(R).filter(([n]) => LINES.some(l => l[0] === n)), row = fun => LINES.map((l, i) => !l[2] || !l[3] === fun ? '' : `<button data-a="open" data-n="${i}"><span><b>${l[0]}</b><br><small>${l[2]}</small></span>${D.open[l[0]] ? tick(1) : ''}</button>`).join('');
    return `${head}<h3>My openings</h3>${my.length ? `${dueReps().length ? `<button class="go" data-a="repgo">Practise ${dueReps().length} due today</button>` : '<p>All up to date. They come back just before you’d forget them.</p>'}<div class="items rep">${my.map(([n, r]) => `<div><button data-a="replay" data-v="${esc(n)}"><span><b>${esc(n)}</b><br><small>As ${r.me ? 'Black' : 'White'}, ${r.due <= t ? 'due today' : r.due - t === 1 ? 'due tomorrow' : `due in ${r.due - t} days`}</small></span></button><button class="rm" data-a="odrop" data-v="${esc(n)}" aria-label="Remove ${esc(n)}">Remove</button></div>`).join('')}</div>` : '<p>Learn a line below, then add it here. A small repertoire you know well beats a big one you half know.</p>'}
    <div class="items"><h3>Main lines</h3>${row(false)}<h3>Meme openings</h3><small>Silly, risky or one big trap. Great for laughs, bad for your rating.</small>${row(true)}</div>`;
  }
  if (ltab === 'drills') { const bt = BOTS.slice().sort((a, b) => b.r - a.r)[0]; return `${head}<p>Play these out against ${esc(bt.name)}, who won’t help you. Some are wins, and some are draws to hold.</p><div class="items">${DRILLS.map((l, i) => `<button data-a="drill" data-n="${i}"><span><b>${l[0]}</b> <small>${l[3]?.goal === 'draw' ? 'Hold the draw' : 'Win'}</small><br><small>${l[2]}</small></span>${D.drills[i] ? tick(1) : ''}</button>`).join('')}</div>`; }
  return `${head}${nextCard()}${road()}`;
}
const idle = t => { Object.assign(B, { moves: t || [], fen: null, can: 0, tap: null, arr: [], cls: {}, badge: null, hl: null, ev: null, flip: false, pm: 0 }); draw(); if (scr === 'learn' && fix && !fix.end) fixStep(); };
const playLearn = o => { const c = BOTS.some(b => b.id === o.bot); if (c) startGame({ kind: 'bot', variant: 'standard', ...o }); };
const LR = {
  next: () => { try { return nextStep(); } catch { return { title: LESSONS[0].n, why: 'Start at the beginning.', act: 'lesson', n: 0 }; } }, path: () => nextCard() + road(), add: addCard, due: () => dueCards().length + dueReps().length, browsing: () => !les && !opn && !(fix && !fix.end), stage: stageNow, stages: STAGES,
  /* play.js calls this when a drill ends. True if it now counts as done for the first time. */
  drill: (id, mine) => { const d = DRILLS[id]; if (!d || !(mine === 'w' || mine === 'd' && d[3]?.goal === 'draw')) return false; const first = !D.drills[id]; D.drills[id] = 1; save(); return first; },
  ACT: {
    ltab: e => { ltab = e.dataset.v; enter('learn'); }, lesson: e => { opn = fix = null; les = { l: LESSONS[+e.dataset.n] || LESSONS[0], i: 0, miss: 0 }; enter('learn'); }, lnext: () => { les.i = les.to; enter('learn', true); }, lback: () => { les.i = 0; les.miss++; enter('learn', true); },
    lstop: () => { les = opn = fix = null; tok++; enter('learn'); }, lhint: () => { const s = les.l.s[les.i]; if (!les || les.end) return; les.miss++; X.load(les.f); const m = s.a ? un(s.a[0]) : X.legal().find(q => X.san(q).endsWith('#')); B.arr = [[m]]; draw(); },
    open: e => openLine(LINES[+e.dataset.n][0]), oagain: () => { Object.assign(opn, { i: 0, mv: [], show: false, hinted: false, slips: 0, end: false }); enter('learn', true); }, oshow: () => { opn.show = !opn.show; if (opn.show) opn.hinted = true; if (opn.end) Object.assign(opn, { i: 0, mv: [], end: false }); enter('learn', true); }, oside: () => { Object.assign(opn, { i: 0, mv: [], me: opn.me ^ 1, end: false }); B.flip = !!opn.me; enter('learn', true); },
    oadd: e => { D.lr.rep[opn.l[0]] = { box: 0, due: dayN() + 1, me: opn.me }; save(); FX.toast('Added. It comes back tomorrow.'); e.remove(); }, odrop: e => { delete D.lr.rep[e.dataset.v]; save(); enter('learn', true); }, replay: e => openLine(e.dataset.v, true), repgo: () => { const n = dueReps()[0]; n ? openLine(n, true) : (ltab = 'openings', enter('learn')); }, rnextline: () => { const n = dueReps()[0]; if (n) openLine(n, true); },
    drill: e => { const i = +e.dataset.n, d = DRILLS[i], b = BOTS.slice().sort((x, y) => y.r - x.r)[0]; les = opn = fix = null; playLearn({ bot: b.id, me: d[3]?.me ?? 0, tc: '0', fen: d[1], drill: String(i) }); }, target: e => { D.set.kind = 'bot'; D.set.bot = e.dataset.v; D.set.picked = 1; save(); if (G.end) ACT.setup(); else enter('play'); },
    slow: () => { D.set.kind = 'bot'; D.set.tc = '900+10'; save(); if (G.end) ACT.setup(); else enter('play'); }, exam: e => examStart(+e.dataset.n), theme: e => { theme1 = e.dataset.v; ptab = 'theme'; enter('puzzles'); },
    fixup: () => fixStart(), fnext: () => { fix.miss = fix.solved = false; if (++fix.i >= fix.q.length) fixEnd(); enter('learn', fix.i < fix.q.length); }, fhint: () => { if (fix.solved) return; fix.miss = true; B.mk = new Set([un(fix.q[fix.i].b) & 127]); draw(); }, fshow: () => { if (fix.solved) return; fix.miss = true; fix.hold = true; B.arr = [[un(fix.q[fix.i].b)]]; draw(); }
  }
};
