/* Engine workers: one plays, one advises */
function brain() {
  const jobs = {}, asked = {}; let n = 0, w = null;
  const run = (X, d) => { X.replay(d.moves, d.fen); if (d.op === 'play') return { move: X.play(d.bot, d.ms) }; const t = X.think(d.ms); t.pv = X.line(t.move, 6); if (d.op !== 'rank') return t;
    const sg = X.side ? -1 : 1, L = [{ m: t.move, score: t.score, line: t.pv }];
    for (const { m } of X.rank(3, d.ms).filter(r => r.m !== t.move).slice(0, 2)) { X.make(m); const end = !X.legal().length, u = end ? { score: X.inCheck() ? 30000 * sg : 0, move: 0 } : X.think(d.ms / 2); L.push({ m, score: u.score, line: [m, ...X.line(u.move, 5)] }); X.undo(); }
    L.sort((x, y) => (y.score - x.score) * sg); return { ...t, move: L[0].m, score: L[0].score, pv: L[0].line, lines: L }; };
  const local = d => setTimeout(() => { const j = jobs[d.id]; delete jobs[d.id]; j && j(run(Engine(), d)); }, 20);
  const start = () => { try { w = new Worker(URL.createObjectURL(new Blob([`${Engine};const X=Engine(),run=${run};onmessage=e=>postMessage([e.data.id,run(X,e.data)])`], { type: 'text/javascript' }))); w.onmessage = e => { const j = jobs[e.data[0]]; delete jobs[e.data[0]]; j && j(e.data[1]); }; w.onerror = () => { w = null; Object.values(asked).forEach(d => jobs[d.id] && local(d)); }; } catch { w = null; } };
  let up = false; /* the worker starts with its first job, to spare phone memory */
  return d => new Promise(ok => { if (!up) { up = true; start(); } d.id = ++n; jobs[n] = r => { delete asked[d.id]; ok(r); }; asked[n] = d; w ? w.postMessage(d) : local(d); });
}
/* Stockfish 19 Lite rates moves (GPLv3, see stockfish-licence.txt). If it cannot start, Rookery's own engine does the job. */
/* SF.ok: null while it loads (as long as that takes), then true; false only after two real failures.
   SF.ready(ms) resolves to true once Stockfish can be used, or false after ms. */
const SF = { ok: null, born: Date.now(), waits: [], ready: ms => SF.ok !== null ? Promise.resolve(SF.ok) : new Promise(done => { SF.waits.push(done); setTimeout(() => done(SF.ok === true), ms); }), settle: v => { SF.ok = v; SF.waits.splice(0).forEach(f => f(v)); } };
function stockfish(own) {
  const Q = [], Z = Engine(), backup = d => own(d).then(r => ({ ...r, by: 'own' })); let w = null, job = null, T0 = 0, seen = {}, tries = 0;
  /* A crash, a missing file or a search that never ends: start again once, then let Rookery's engine take over for good. */
  const fail = () => {
    if (SF.ok === false) return; clearTimeout(T0); try { w?.terminate(); } catch {} w = null; const L = job ? [job, ...Q] : Q.slice(); job = null; Q.length = 0;
    if (++tries < 2) SF.ok = null, setTimeout(boot, 1500); else SF.settle(false); L.forEach(j => backup(j.d).then(j.done));
  };
  /* A bird's move goes to the front of the queue and starts from an empty hash table, so its strength is the same on every device. */
  const next = () => {
    if (job || !SF.ok || !Q.length) return; job = Q.shift(); seen = {}; const { d } = job, fen = d.fen || Z.START, bt = d.op === 'play' ? d.bot : null;
    job.n = bt ? bt.multi || 1 : d.op === 'rank' ? 3 : 1; if (bt) w.postMessage('ucinewgame');
    w.postMessage('setoption name MultiPV value ' + job.n); w.postMessage(`position fen ${fen}${d.moves.length ? ' moves ' + d.moves.map(Z.uci).join(' ') : ''}`);
    w.postMessage('go ' + (bt?.nodes ? `nodes ${bt.nodes} ` : '') + 'movetime ' + d.ms); T0 = setTimeout(fail, d.ms + 10000);
  };
  const ints = (d, L) => { Z.replay(d.moves, d.fen); const o = []; for (const u of L) { const m = Z.legal().find(q => Z.uci(q) === u); if (!m) break; o.push(m); Z.make(m); } return o; };
  function finish() {
    const { d, done, n: many } = job; job = null; clearTimeout(T0); Z.replay(d.moves, d.fen); const sg = Z.side ? -1 : 1, want = min(many, Z.legal().length);
    const passes = Object.keys(seen).map(Number).sort((a, b) => b - a), size = k => Object.keys(seen[k]).length, depth = passes.find(k => size(k) >= want) || (d.op === 'play' && passes.sort((a, b) => size(b) - size(a))[0]) || 0; /* deepest pass that finished */
    const lines = depth && want ? Object.values(seen[depth]).map(l => { const line = ints(d, l.pv); return { m: line[0], score: l.score * sg, line: line.slice(0, 6) }; }).filter(l => l.m) : [];
    if (d.op === 'play') { const L = lines.map(l => ({ m: l.m, s: l.score * sg })); Z.replay(d.moves, d.fen); if (L.length) done({ move: Z.choose(L, d.bot) }); else backup(d).then(done); return next(); }
    done(lines.length ? { move: lines[0].m, score: lines[0].score, pv: lines[0].line, depth, lines, by: 'sf' } : { move: 0, score: 0, pv: [], depth: 0, lines, by: 'sf' }); next();
  }
  function boot() {
    try {
      const me = w = new Worker('stockfish-19-lite-single.js'); me.onerror = e => { e.preventDefault?.(); if (w === me) fail(); };
      fetch('stockfish-19-lite-single.wasm', { method: 'HEAD' }).then(r => { if (r.status === 404 && w === me) fail(); }, () => {});
      /* A download that broke inside the worker is silent. After 45 s fetch the file here: if it arrives and the worker still isn't ready 20 s later, start again. */
      const stuck = () => w === me && SF.ok === null; setTimeout(() => stuck() && fetch('stockfish-19-lite-single.wasm').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(() => setTimeout(() => stuck() && fail(), 20000), () => stuck() && fail()), 45000);
      me.onmessage = e => {
        const t = String(e.data); if (t === 'readyok' && SF.ok === null) { SF.settle(true); return next(); } if (!job) return; if (t.startsWith('bestmove')) return finish();
        const m = t.match(/^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) (?!upperbound|lowerbound).*? pv (.+)$/); if (!m) return; const v = +m[4];
        (seen[m[1]] ??= {})[m[2]] = { score: m[3] === 'cp' ? max(-9999, min(9999, v)) : v > 0 ? 30001 - 2 * v : -30000 - 2 * v, pv: m[5].trim().split(' ') };
      };
      ['uci', 'setoption name Hash value 32', 'isready'].forEach(c => me.postMessage(c));
    } catch { fail(); }
  }
  boot();
  /* Advice comes from Rookery's own engine until Stockfish is ready. d.by = 'own' asks for that engine whatever is loaded. A strong bird
     waits for Stockfish instead, up to d.wait ms (45 s), counted once from the start of the app. */
  const ask = d => new Promise(done => { d.op === 'play' ? Q.unshift({ d, done }) : Q.push({ d, done }); next(); });
  return async d => {
    if (d.by === 'own' || SF.ok === false) return backup(d); if (SF.ok) return ask(d);
    if (d.op === 'play' && await SF.ready(max(0, min(d.wait ?? 45000, SF.born + 45000 - Date.now())))) return ask(d); return backup(d);
  };
}
/* A bird's opening: its own lines first (w as White, b as Black), then any known line it is well read enough to follow. */
function bookMove(d) {
  const bt = d.bot, n = d.moves.length, own = bt.op?.[n & 1 ? 'b' : 'w'] || []; if (d.fen || !own.length && !bt.book || n >= 24) return 0;
  const u = d.moves.map(X.uci), on = l => l.length > n && u.every((x, i) => x === l[i]), real = L => pick(L)?.[n];
  const mine = own.map(o => (LINES.find(l => l[0] === o)?.[1] || o).split(' ')).filter(on), all = !mine.length && n < (bt.book || 0) ? LINES.filter(l => !l[3]).map(l => l[1].split(' ')).filter(l => on(l) && (n > 1 || l.length > 1)) : [];
  const x = n > 1 && !mine.length && !all.length ? 0 : real(mine) || real(all); if (!x) return 0; X.replay(d.moves); return X.legal().find(m => X.uci(m) === x) || 0;
}
const own = brain(), adviser = stockfish(brain()), X = Engine(), P = Engine(), E = Engine();
/* player({ op: 'play', moves, fen, bot, ms }) -> { move }. Birds with `nodes` think with Stockfish, the rest with Rookery's engine. */
const player = async d => { const m = bookMove(d); if (m) return { move: m, book: true }; const slow = { ...d, bot: d.bot.nodes ? { ...d.bot, depth: 0 } : d.bot }; return d.bot.nodes && SF.ok !== false ? adviser(slow) : own(slow); };
