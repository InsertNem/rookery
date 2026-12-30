const starAt = b => !b || b.r < 1200 ? 70 : b.r < 1900 ? 75 : 80;
/* Rewards: XP, ranks, quests, streak, album, track and badges.
   Paid for in learning, not in volume: strong opponents, unaided play, reviews and repairs pay most, farmed wins fade.
   State lives in D.rw. Everything else is read from D, BOTS, SETS, BOARDS, SCENES, LESSONS and DRILLS when it is needed. */
const RW_FRESH = { xp: 0, day: null, week: null, st: { n: 0, best: 0, last: '', fr: 1 }, un: [], use: '', rk: -1, birds: {}, got: {}, c: {}, pb: {}, runW: 0, runL: 0 };
const RW = (() => {
  const has = f => { try { return f(); } catch { return undefined; } }, H = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = Math.round, bots = () => (has(() => BOTS) || []), botBy = id => bots().find(b => b.id === id);
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, now = () => iso(new Date());
  const noon = s => { const [y, m, d] = s.split('-'); return new Date(+y, m - 1, +d, 12); }, gap = (a, b) => rnd((noon(b) - noon(a)) / 864e5);
  const monday = () => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); }, hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h ^= h >>> 13; return Math.imul(h, 1540483477) >>> 0; };
  const S = () => { const r = D.rw ??= {}; for (const k in RW_FRESH) if (r[k] === undefined || r[k] === null && RW_FRESH[k] !== null) r[k] = structuredClone(RW_FRESH[k]); return r; };
  const C = (k, n = 1) => { const c = S().c; return c[k] = (c[k] || 0) + n; }, cnt = k => S().c[k] || 0, best = (k, v) => { const p = S().pb; if (!(v > (p[k] || 0))) return false; const was = p[k]; p[k] = v; return was !== undefined; };

  /* ---------- Levels ---------- */
  const TOP = 30, need = l => l > TOP ? 1600 : rnd((50 + 24 * (l - 1) + 1.05 * (l - 1) ** 2) / 5) * 5;
  const START = [0, 0]; for (let l = 1; l < 400; l++) START[l + 1] = START[l] + need(l);
  const lvOf = xp => { let l = 1; while (START[l + 1] <= xp) l++; return l; };
  const level = () => { const x = S().xp, lv = lvOf(x), n = need(lv), g = x - START[lv]; return { lv, xp: g, need: n, pct: rnd(g / n * 100) }; };

  /* ---------- Ranks: in-app titles that follow the player's Rookery rating ---------- */
  const RANKS = [['fledgling', 'Fledgling', 0, 1], ['hopper', 'Hopper', 600, 1], ['forager', 'Forager', 800, 2], ['glider', 'Glider', 1000, 2], ['navigator', 'Navigator', 1200, 3], ['hunter', 'Hunter', 1400, 3], ['tactician', 'Tactician', 1600, 4], ['sentinel', 'Sentinel', 1800, 4], ['expert', 'Club Expert', 2000, 5], ['master', 'Rookery Master', 2200, 6]].map(([id, name, min, piece]) => ({ id, name, min, piece }));
  const rankAt = e => { let i = 0; while (RANKS[i + 1] && e >= RANKS[i + 1].min) i++; return i; };
  const rank = () => { const e = D.elo || 0, i = rankAt(e), r = RANKS[i], n = RANKS[i + 1]; return { ...r, i, next: n ? n.min : null, nextName: n?.name, pct: n ? rnd(clamp((e - r.min) / (n.min - r.min), 0, 1) * 100) : 100 }; };

  /* ---------- The track: 30 levels, no end date ---------- */
  const OPEN = { set: ['club', 'flat'], board: ['plum', 'walnut', 'harbour', 'own'], scene: ['dusk', 'night', 'plain', 'photo'] }, STRONG = 1750;
  const TITLES = [['early', 'Early Bird'], ['fork', 'Fork Finder'], ['patient', 'Patient Heron'], ['repair', 'Mistake Mender'], ['night', 'Night Owl'], ['pawn', 'Pawn Whisperer'], ['end', 'Endgame Navigator'], ['keeper', 'Keeper of the Tower']];
  let memo = null, memoKey = '';
  function track() {
    const sets = has(() => SETS) || {}, boards = has(() => BOARDS) || {}, scenes = has(() => SCENES) || {}, birds = bots().filter(b => b.r >= STRONG).sort((a, b) => a.r - b.r), key = [...Object.keys(sets), ...Object.keys(boards), ...Object.keys(scenes), ...birds.map(b => b.id)].join();
    if (memo && memoKey === key) return memo; const T = Array.from({ length: TOP + 1 }, () => []);
    const Q = [['board', Object.keys(boards)], ['set', Object.keys(sets)], ['scene', Object.keys(scenes)]].map(([k, L]) => L.filter(id => !OPEN[k].includes(id)).map(id => [k, id])); Q.push(TITLES.map(t => ['title', t[0]]));
    const all = Q.flatMap(L => L.map((x, i) => [(i + .5) / L.length, x])).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    all.forEach((x, i) => T[2 + Math.floor(i * (TOP - 1) / all.length)].push(x)); if (all.length) { for (let l = TOP; l > 1; l--) if (!T[l].length) { const f = T.findIndex(x => x.length > 1); if (f > 0) T[l].push(T[f].pop()); } }
    birds.forEach((b, i) => T[Math.min(TOP, 5 + Math.floor(i * 24 / birds.length))].push(['bird', b.id])); memo = T; memoKey = key; return T;
  }
  const NAMES = { set: id => `${has(() => SETS[id]) || id} pieces`, board: id => `${has(() => BOARDS[id][0]) || id} board`, scene: id => `${has(() => SCENES[id][0]) || id} background`, title: id => `“${TITLES.find(t => t[0] === id)?.[1] || id}” title`, bird: id => botBy(id)?.name || id };
  const nm = ([k, id]) => NAMES[k](id), kindOf = k => k === 'bot' ? 'bird' : k, lvFor = (k, id) => track().findIndex(L => L.some(x => x[0] === k && x[1] === id));
  function unlocked(k, id) {
    k = kindOf(k); if (!has(() => D)) return true; if (OPEN[k]?.includes(id)) return true; const l = lvFor(k, id); if (l < 0) return true; if (S().un.includes(k + ':' + id) || level().lv >= l) return true;
    return k === 'bird' && ((D.elo || 0) >= botBy(id).r - 400 || D.record?.[id]?.w > 0);
  }
  const lockText = (k, id) => { k = kindOf(k); return unlocked(k, id) ? '' : `Level ${lvFor(k, id)}` + (k === 'bird' ? ` or rating ${botBy(id).r - 400}` : ''); };

  /* ---------- Quests ---------- */
  const rate = () => { let w = null; for (const [t, v] of Object.entries(D.themes || {})) if (v[1] >= 4) { const p = v[0] / v[1]; if (!w || p < w[1]) w = [t, p]; } return w && w[1] < .8 ? w[0] : null; };
  const recent = () => (D.games || []).filter(g => g.kind === 'bot' && g.an).slice(0, 8), phase = i => { const v = recent().map(g => g.an.ph?.[i]).filter(x => x != null); return v.length > 1 ? v.reduce((a, b) => a + b, 0) / v.length : 100; };
  const slips = () => { const g = recent(); return g.length ? g.reduce((n, x) => n + (x.an.cnt?.blunder || 0) + (x.an.cnt?.bad || 0) + (x.an.cnt?.miss || 0), 0) / g.length : 0; };
  const mark = () => { const L = bots().map(b => b.r).filter(r => r >= (D.elo || 0) - 60).sort((a, b) => a - b); return L[0] ?? Math.max(0, ...bots().map(b => b.r)); };
  /* slot: 0 play, 1 study, 2 weak spot. fit: how much this player needs it, 0 hides it. on: progress from an event. */
  const POOL = {
    win: { slot: 0, goal: () => 2, text: () => 'Win 2 games', xp: 25, fit: () => 1, on: (t, d) => +(t === 'game' && d.mine === 'w' && d.r >= D.elo - 500), go: 'play' },
    up: { slot: 0, goal: () => 1, text: q => `Beat a bird rated ${q.v} or more`, make: () => mark(), xp: 35, fit: () => D.games?.length > 1 ? 2 : .3, on: (t, d, q) => +(t === 'game' && d.mine === 'w' && d.r >= q.v), go: 'play' },
    solo: { slot: 0, goal: () => 1, text: () => 'Finish a full game with no hints or take backs', xp: 25, fit: () => 1.5, on: (t, d) => +(t === 'game' && !d.hints && !d.backs && d.plies >= 30), go: 'play' },
    long: { slot: 0, goal: () => 2, text: () => 'Play 2 games of 20 moves or more', xp: 25, fit: () => 1, on: (t, d) => +(t === 'game' && d.plies >= 40), go: 'play' },
    fresh: { slot: 0, goal: () => 1, text: () => 'Play a bird you haven’t beaten yet', xp: 25, fit: () => bots().some(b => !S().birds[b.id]?.w && unlocked('bot', b.id)) ? 1.2 : 0, on: (t, d) => +(t === 'game' && d.plies >= 20 && (d.mine !== 'w' ? !S().birds[d.bot]?.w : S().birds[d.bot]?.w === 1)), go: 'play' },
    solve: { slot: 1, goal: () => 8, text: () => 'Solve 8 puzzles', xp: 25, fit: () => 1.4, on: (t, d) => +(t === 'puzzle' && !!d.ok), go: 'puzzles' },
    daily: { slot: 1, goal: () => 1, text: () => 'Solve the daily puzzle', xp: 20, fit: () => 1, on: (t, d) => +(t === 'puzzle' && d.mode === 'daily' && !!d.ok), act: 'pday' },
    rush: { slot: 1, goal: () => 10, text: () => 'Solve 10 puzzles in rushes', xp: 25, fit: () => D.solved > 10 ? 1 : 0, on: (t, d) => t === 'rush' ? d.n : 0, act: 'prush' },
    lesson: { slot: 1, goal: () => 1, text: () => 'Finish a new lesson', xp: 30, fit: () => (has(() => LESSONS) || []).some(l => !D.done?.[l.id]) ? 2 : 0, on: (t, d) => +(t === 'lesson' && !!d.first), go: 'learn' },
    opening: { slot: 1, goal: () => 1, text: () => 'Practise an opening', xp: 20, fit: () => phase(0) < 75 ? 2 : .7, on: t => +(t === 'opening'), go: 'learn' },
    review: { slot: 2, goal: () => 1, text: () => 'Review one of your games', xp: 30, fit: () => 1.6, on: t => +(t === 'review'), go: D => D.games?.length ? 'analyse' : 'play' },
    fix: { slot: 2, goal: () => 3, text: () => 'Fix 3 of your own mistakes', xp: 35, fit: () => slips() > 1 ? 2.4 : 0, on: (t, d) => t === 'fixed' ? d.n || 1 : 0, go: 'analyse' },
    theme: { slot: 2, goal: () => 4, text: q => `Solve 4 “${q.v}” puzzles`, make: rate, xp: 35, fit: () => rate() ? 2.6 : 0, on: (t, d, q) => +(t === 'puzzle' && !!d.ok && !!d.themes?.includes(q.v)), go: 'puzzles' },
    srs: { slot: 2, goal: () => 5, text: () => 'Revisit 5 positions you missed', xp: 30, fit: () => (has(() => LR.due()) || 0) >= 5 ? 3 : 0, on: (t, d) => t === 'srs' ? d.n || 1 : +(t === 'puzzle' && d.mode === 'srs'), go: 'learn' },
    drill: { slot: 2, goal: () => 1, text: () => 'Win an endgame drill', xp: 35, fit: () => D.elo < 700 ? 0 : phase(2) < 75 ? 2.4 : .8, on: t => +(t === 'drill'), go: 'learn' },
    care: { slot: 2, goal: () => 1, text: () => 'Review a game with 2 mistakes or fewer', xp: 35, fit: () => slips() > 3 ? 1.4 : .5, on: (t, d) => +(t === 'review' && d.blunders <= 2 && d.plies >= 30), go: 'play' }
  };
  const WEEK = {
    flock: { goal: 3, text: 'Beat 3 different birds near or above your level', on: (t, d, q) => { if (t !== 'game' || d.mine !== 'w' || d.r < D.elo - 250) return 0; q.set ??= []; if (q.set.includes(d.bot)) return 0; q.set.push(d.bot); return 1; } },
    solve: { goal: 40, text: 'Solve 40 puzzles', on: (t, d) => +(t === 'puzzle' && !!d.ok) }, review: { goal: 4, text: 'Review 4 games', on: t => +(t === 'review') },
    sharp: { goal: 4, text: 'Review 4 games at 60% accuracy or better', on: (t, d) => +(t === 'review' && d.acc >= 60 && d.plies >= 30) }, study: { goal: 5, text: 'Finish 5 lessons, openings or drills', on: t => +['lesson', 'opening', 'drill'].includes(t) },
    solo: { goal: 5, text: 'Play 5 full games with no hints or take backs', on: (t, d) => +(t === 'game' && !d.hints && !d.backs && d.plies >= 30) }, mend: { goal: 10, text: 'Fix 10 of your own mistakes', on: (t, d) => t === 'fixed' ? d.n || 1 : 0 }
  };
  function choose(slot, seed, skip) {
    const L = Object.entries(POOL).filter(([id, q]) => q.slot === slot && !skip.includes(id)).map(([id, q]) => [id, Math.max(0, has(() => q.fit()) || 0)]).filter(x => x[1]), tot = L.reduce((a, x) => a + x[1], 0); if (!L.length) return null;
    let k = hash(seed) / 4294967296 * tot, id = L.at(-1)[0]; for (const [i, w] of L) if ((k -= w) < 0) { id = i; break; } const q = POOL[id], v = q.make?.(); return { id, v, at: 0, goal: q.goal(), text: q.text({ v }), xp: q.xp, done: false };
  }
  /* Bring the day, week and streak up to date. Cheap, so every entry point calls it. */
  function roll() {
    const s = S(), d = now(), w = monday(); if (s.rk < 0) s.rk = rankAt(D.elo || 0); s.pb.elo ??= D.elo || 0;
    if (s.day?.d !== d) { const old = s.day?.q?.map(q => q.id) || []; s.day = { d, xp: 0, on: false, swap: 1, n: {}, q: [] }; for (let i = 0; i < 3; i++) { const q = choose(i, d + i, old) || choose(i, d + i, []); if (q) s.day.q.push(q); }
      const t = s.st; if (t.last && t.n) { const miss = gap(t.last, d) - 1; if (miss > 0) { if (miss <= t.fr) { t.fr -= miss; t.saved = miss; t.last = iso(new Date(noon(d) - 864e5)); } else { t.n = 0; t.saved = 0; } } else if (miss < 0) t.last = d; } }
    if (s.week?.w !== w) { const K = Object.keys(WEEK).filter(k => k !== s.week?.id), id = K[hash(w) % K.length]; s.week = { w, id, at: 0, goal: WEEK[id].goal, text: WEEK[id].text, xp: 120, done: false }; }
    return s;
  }
  const questGo = q => { const p = POOL[q.id]; return p.act ? `data-a="${p.act}"` : `data-a="to" data-v="${typeof p.go === 'function' ? p.go(D) : p.go}"`; };
  const quests = () => roll().day.q.map(({ id, text, at, goal, done, xp }) => ({ id, text, at: Math.min(at, goal), goal, done, xp })), streak = () => { const s = roll(); return { n: s.st.n, best: s.st.best, freezes: s.st.fr, doneToday: s.day.on, allDone: s.day.q.every(q => q.done) }; };

  /* ---------- Badges: each has three tiers ---------- */
  const doneN = o => Object.keys(o || {}).length, W = () => Object.values(S().birds).filter(b => b.w).length, stars = b => b ? !!b.w + !!b.s + !!b.a : 0, allStars = () => Object.values(S().birds).reduce((n, b) => n + stars(b), 0);
  const BADGES = [
    ['wins', 'Winner', 'Win games', [1, 25, 100], () => cnt('w')], ['flock', 'Flock leader', 'Beat different birds', [3, 10, 20], W], ['giant', 'Giant toppler', 'Beat a bird this far above your rating', [100, 200, 350], () => S().pb.scalp || 0], ['stars', 'Star keeper', 'Collect album stars', [6, 25, 60], allStars],
    ['solo', 'On your own wings', 'Win with no hints or take backs', [3, 25, 80], () => cnt('solo')], ['combo', 'On a roll', 'Win in a row near your level', [3, 5, 8], () => S().pb.run || 0], ['black', 'Second mover', 'Win as Black', [1, 15, 60], () => cnt('black')],
    ['rating', 'Climber', 'Reach a playing rating', [1000, 1500, 2000], () => cnt('g') ? S().pb.elo || 0 : 0], ['acc', 'Clean game', 'Accuracy in a won game', [70, 82, 92], () => S().pb.acc || 0], ['review', 'Honest mirror', 'Review your games', [3, 25, 100], () => cnt('review')], ['fixed', 'Mender', 'Fix your own mistakes', [5, 50, 250], () => cnt('fixed')],
    ['srs', 'Long memory', 'Get repeat positions right', [10, 100, 500], () => cnt('srs')], ['lesson', 'Scholar', 'Finish lessons', () => { const n = (has(() => LESSONS) || []).length || 12; return [Math.min(3, n), Math.ceil(n / 2), n]; }, () => doneN(D.done)], ['open', 'Well read', 'Practise openings', [3, 10, 20], () => doneN(D.open)],
    ['drill', 'Closer', 'Win endgame drills', () => { const n = (has(() => DRILLS) || []).length || 6; return [1, Math.ceil(n / 2), n]; }, () => cnt('drill')], ['solve', 'Sharp eye', 'Solve puzzles', [25, 250, 1000], () => D.solved || 0], ['hot', 'Hot streak', 'Solve puzzles in a row', [5, 12, 25], () => D.bestRun || 0], ['rush', 'Rush hour', 'Puzzles in one rush', [10, 20, 35], () => D.rush || 0],
    ['prate', 'Tactician', 'Reach a puzzle rating', [1000, 1500, 2000], () => D.tried ? D.puz || 0 : 0], ['map', 'Map maker', 'Squares found in 30 seconds', [12, 20, 30], () => D.vision || 0], ['streak', 'Regular', 'Days in a row', [3, 14, 60], () => S().st.best], ['quest', 'Quest keeper', 'Finish daily quests', [5, 50, 200], () => cnt('quest')], ['week', 'Weekender', 'Finish weekly challenges', [1, 6, 20], () => cnt('week')], ['odd', 'Free spirit', 'Win with unusual rules', [1, 5, 20], () => cnt('variant')]
  ];
  const TIER = ['', 'Bronze', 'Silver', 'Gold'], badge = ([id, name, about, g, v]) => { const goals = typeof g === 'function' ? g() : g, at = has(v) || 0; let t = 0; while (t < 3 && at >= goals[t]) t++; const got = Math.max(t, S().got[id] || 0); return { id, name, about, at, goals, t: got, goal: goals[Math.min(2, got)] }; };

  /* ---------- Earning ---------- */
  const say = (t, o) => has(() => FX.toast(t, o || {})), show = o => { has(() => FX.reward(o)); };
  /* What a finished game is worth, as labelled lines */
  function gameXP(d) {
    const s = S(), L = [], e = (D.elo || 0) - (d.delta || 0), diff = d.r - e, n = s.day.n, add = (t, x) => { x = rnd(x); if (x > 0) L.push([t, x]); }; if (d.drill || !(d.plies >= 4)) return L;
    const full = clamp(d.plies / 30, .15, 1), hard = clamp(1 + diff / 350, .15, 2.2), again = n['b_' + d.bot] || 0, fade = diff < -100 ? .5 ** again : .8 ** again, tired = (n.g || 0) >= 12 ? .5 : 1;
    if (d.mine === 'w') add(diff > 60 ? 'Beat a stronger bird' : 'Win', 30 * hard * fade * tired); else if (d.mine === 'd') add('Draw', 20 * hard * full * fade * tired); else add('Game played to the end', 14 * clamp(hard, .3, 1.8) * full * tired);
    const real = d.plies >= 20 && hard >= .5 && fade > .3; if (real && !d.hints && !d.backs) add('No hints or take backs', 8 * tired); if (d.mine === 'w' && real && s.runW > 1) add(`${s.runW} wins in a row`, Math.min(15, 3 * s.runW)); return L;
  }
  function weigh(t, d) { /* XP for everything except games */
    const n = S().day.n, cap = (k, lim) => { n[k] = (n[k] || 0) + 1; return n[k] <= lim ? 1 : n[k] <= lim * 2 ? .4 : .1; };
    if (t === 'puzzle') { const srs = d.mode === 'srs'; if (!d.ok) return srs ? 2 : 1; return (srs ? 6 : clamp(5 + ((d.r || 0) - (D.puz || 0)) / 100, 1, 10)) * cap('p', 40) + (d.mode === 'daily' && !n.daily++ ? 15 : 0); }
    if (t === 'srs') return ((d.ok === true ? d.n || 1 : +d.ok || 0) * 6 + 2) * cap('srs', 40); if (t === 'rush') return clamp(d.n, 0, 40) * 1.2 * cap('rush', 4) + (d.best && d.n > 4 ? 10 : 0); if (t === 'vision') return clamp(d.n / 2, 0, 15) * cap('vis', 3);
    if (t === 'lesson') return d.first ? 25 + 5 * (d.stars || 1) : 5 * cap('re', 4); if (t === 'opening') return d.first ? 20 : 6 * cap('re', 4); if (t === 'drill') return d.first ? 40 : 10 * cap('re', 4);
    if (t === 'review') return d.plies < 16 ? 3 : (14 + clamp((d.acc - 60) * .5, 0, 18)) * cap('rev', 6); if (t === 'fixed') return 7 * (d.n || 1) * cap('fix', 20); return 0;
  }
  const LABEL = { rush: 'Puzzle rush', vision: 'Square finding', lesson: 'Lesson finished', opening: 'Opening practised', drill: 'Endgame drill won', review: 'Game reviewed', fixed: 'Mistake fixed', srs: 'Position revisited' };
  function on(t, d = {}) { try { return earn(t, d || {}); } catch (e) { has(() => console.warn('rewards', e)); return { xp: 0 }; } }
  function earn(t, d) {
    const s = roll(), n = s.day.n, lv0 = level().lv, lines = [], news = []; n.daily ??= 0; let icon = '', title = '';
    /* 1. counters and records */
    if (t === 'game' && !d.drill && d.plies >= 4) {
      const near = d.r >= (D.elo || 0) - 250, b = s.birds[d.bot] ??= { n: 0, w: 0 }; b.n++; C('g');
      if (d.mine === 'w') { C('w'); if (near) s.runW++; s.runL = 0; if (!b.w++) { const f = `First win over ${botBy(d.bot)?.name || 'this bird'}`; news.push(['bird', f, 1]); lines.push([f, 15, 'bird']); } if (!d.hints && !d.backs) { C('solo'); if (!b.s) { b.s = 1; news.push(['star', 'Album star: won unaided', 1]); lines.push(['Album star: won unaided', 10, 'star']); } } if ((D.games?.[0]?.me ?? 0) === 1) C('black'); if (d.variant && d.variant !== 'standard') C('variant'); const up = d.r - ((D.elo || 0) - (d.delta || 0)); if (up > 0 && best('scalp', up)) news.push(['pb', `Biggest upset yet: ${up} points above you`]); best('run', s.runW); }
      else if (d.mine === 'l') { s.runW = 0; s.runL++; }
      if ((D.elo || 0) > (s.pb.elo || 0)) s.pb.elo = D.elo; lines.unshift(...gameXP(d)); n.g = (n.g || 0) + 1; n['b_' + d.bot] = (n['b_' + d.bot] || 0) + 1;
      const r = rankAt(D.elo || 0); if (r > s.rk) { s.rk = r; news.unshift(['rank', `New rank: ${RANKS[r].name}`]); }
    } else if (t !== 'game') {
      if (t === 'review') C('review'); if (t === 'fixed') C('fixed', d.n || 1); if (t === 'srs') C('srs', d.ok === true ? d.n || 1 : +d.ok || 0); if (t === 'puzzle' && d.mode === 'srs' && d.ok) C('srs'); if (t === 'drill' && d.first) C('drill');
      const x = rnd(weigh(t, d)); if (x > 0) lines.push([t === 'puzzle' ? (d.ok ? 'Puzzle solved' : 'Puzzle tried') : LABEL[t] || 'Practice', x]);
      if (t === 'review') for (const g of D.games || []) { const a = g.an?.acc?.[g.me]; if (g.kind !== 'bot' || g.mine !== 'w' || !(a >= starAt(botBy(g.bot))) || !(g.moves?.length >= 20)) continue; const b = s.birds[g.bot] ??= { n: 1, w: 1 }; if (a > (s.pb.acc || 0)) { if (best('acc', a)) news.push(['pb', `Best accuracy yet: ${a}%`]); } if (!b.a) { b.a = 1; const f = `Album star: ${a}% against ${botBy(g.bot)?.name || 'a bird'}`; lines.push([f, 10, 'star']); news.push(['star', f, 1]); } }
      if (t === 'rush' && d.best && d.n > 4) news.push(['pb', `New rush best: ${d.n}`]);
    }
    /* 2. quests */
    if (t !== 'game' || !d.drill) for (const q of [...s.day.q, s.week]) { if (q.done) continue; const p = q === s.week ? WEEK[q.id] : POOL[q.id]; q.at += +p.on(t, d, q) || 0; if (q.at >= q.goal) { q.done = true; C(q === s.week ? 'week' : 'quest'); const f = q === s.week ? `Weekly challenge: ${q.text}` : q.text; lines.push([f, q.xp, 'quest']); news.push(['quest', f, 1]); } }
    /* 3. add it up: levels, unlocks, badges, streak */
    const xp = lines.reduce((a, l) => a + l[1], 0); s.xp += xp; s.day.xp += xp; const lv = level().lv, un = [];
    for (let l = lv0 + 1; l <= Math.min(lv, TOP); l++) for (const x of track()[l]) { const k = x.join(':'); if (!s.un.includes(k)) { s.un.push(k); un.push(x); } }
    const fresh = BADGES.map(badge).filter(b => b.t > (s.got[b.id] || 0)); fresh.forEach(b => s.got[b.id] = b.t);
    if (!s.day.on && (s.day.xp >= 10 || t === 'game' && d.plies >= 20)) { const T = s.st; s.day.on = true; T.n++; T.last = s.day.d; T.saved = 0; T.best = Math.max(T.best, T.n); if (T.n % 5 === 0 && T.fr < 3) { T.fr++; news.push(['freeze', `${T.n} days in a row. A rest day has been added`]); } }
    const all = s.day.q.every(q => q.done), closed = all && !s.day.all; if (all) s.day.all = true;
    if (typeof save === 'function') save();
    /* 4. tell the player, once */
    const big = lv > lv0 || un.length || news.some(x => x[0] === 'rank'), extra = [...un.map(x => ({ text: `Unlocked: ${nm(x)}`, kind: 'unlock' })), ...news.filter(x => x[0] !== 'rank' || !big).map(x => ({ text: x[1], kind: x[0], dup: x[2] })), ...fresh.map(b => ({ text: `${b.name}, ${TIER[b.t].toLowerCase()} badge`, kind: 'badge' }))];
    if (closed) extra.push({ text: 'All three quests done. That’s a full day of chess.', kind: 'done' });
    const rk = news.find(x => x[0] === 'rank'); title = rk ? rk[1] : lv > lv0 ? `Level ${lv}` : t === 'game' ? (d.mine === 'w' ? 'Well won' : 'Progress made') : news[0]?.[1] || (fresh[0] ? `${fresh[0].name} badge` : ''); icon = rk ? 'rank' : lv > lv0 ? 'level' : un.length ? 'unlock' : news[0]?.[0] || (fresh.length ? 'badge' : 'xp');
    const near = almost(), sub = near ? near.text : '', all0 = [...lines.map(l => ({ text: l[0], xp: l[1], ...(l[2] && { kind: l[2] }) })), ...extra.filter(x => !x.dup)], rows = all0.length > 7 ? [...all0.slice(0, 6), { text: `and ${all0.length - 6} more` }] : all0;
    if (t === 'game' ? big || extra.length : big) { show({ title, sub, icon, xp, lines: rows }); if (big) has(() => FX.confetti(rk ? 'rank' : 'level')); }
    else if (t === 'game') { if (xp) say(`+${xp} XP`, { icon: 'xp' }); } else if (extra.length) say(`${extra[0].text}${extra.length > 1 ? `, and ${extra.length - 1} more` : ''}${xp ? `. +${xp} XP` : ''}`, { icon: extra[0].kind, tone: 'good' }); else if (t !== 'puzzle' && t !== 'srs' && t !== 'fixed' && xp > 4) say(`${lines[0][0]}. +${xp} XP`, { icon: 'xp' });
    if (t === 'game' && s.runL === 3) { s.runL = 0; say('Three tough games. Reviewing one will teach you more than a fourth.', { icon: 'rest' }); }
    return { xp, lines, level: lv, up: lv > lv0, unlocked: un, badges: fresh.map(b => b.id), news };
  }
  /* The goal the player is closest to */
  function almost() {
    const s = roll(), L = [], push = (pct, text, act) => pct < 1 && L.push({ pct, text, act }), lv = level(), nx = lv.lv < TOP && track()[lv.lv + 1][0]; push(lv.pct / 100 + .12 > .99 ? .985 : lv.pct / 100 + .12, `${lv.need - lv.xp} XP to level ${lv.lv + 1}${nx ? ` and the ${nm(nx)}` : ''}`, 'data-a="to" data-v="club"');
    for (const q of s.day.q) if (!q.done && q.at) push(q.at / q.goal, `${q.goal - q.at} more to finish: ${q.text}`, questGo(q)); for (const b of BADGES.map(badge)) if (b.t < 3 && b.at && !['rating', 'prate', 'acc', 'giant'].includes(b.id)) { const from = b.t ? b.goals[b.t - 1] : 0, p = (b.at - from) / (b.goal - from); if (p > .5) push(p, `${b.goal - b.at} to go for the ${TIER[b.t + 1].toLowerCase()} ${b.name} badge`, 'data-a="to" data-v="club"'); }
    const r = rank(); if (r.next && r.pct > 50 && cnt('g')) push(r.pct / 100, `${r.next - D.elo} rating points to ${r.nextName}`, 'data-a="to" data-v="play"'); return L.sort((a, b) => b.pct - a.pct)[0] || null;
  }

  /* ---------- Drawing ---------- */
  const pc = (p, set) => has(() => set ? piece(p, set) : piece(p)) || '', meter = (p, c = '') => `<i class="rw-bar ${c}"><u style="width:${clamp(p, 0, 100)}%"></u></i>`, star = f => `<svg class="rw-star${f ? ' on' : ''}" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L1.500 7.700l5.900-.8z"/></svg>`;
  const FLAME = '<svg class="rw-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 2-4 2.500-6.500C10 9 10.500 10 11 11c1.500-2.500 1.500-6 1-9z"/></svg>', TICK = '<svg class="rw-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>', LOCK = '<svg class="rw-lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0110 0v3h1.500v10h-13V11zm2.500 0h5V8a2.500 2.500 0 00-5 0z"/></svg>';
  const art = ([k, id]) => k === 'set' ? `<i class="rw-art two">${pc(2, id)}${pc(14, id)}</i>` : k === 'board' ? has(() => `<i class="rw-art" style="background:conic-gradient(${BOARDS[id][2]} 25%,${BOARDS[id][1]} 0 50%,${BOARDS[id][2]} 0 75%,${BOARDS[id][1]} 0) 0 0/32px 32px"></i>`) : k === 'scene' ? `<i class="rw-art" style='background-image:${has(() => scene(id))}'></i>` : k === 'bird' ? `<i class="rw-art two">${has(() => bird(botBy(id).look)) || ''}</i>` : `<i class="rw-art tt"><b>${H(TITLES.find(t => t[0] === id)?.[1])}</b></i>`;
  const questRow = (q, go) => `<li class="${q.done ? 'ok' : ''}"><div><b>${H(q.text)}</b>${q.done ? '' : meter(q.at / q.goal * 100)}</div>${q.done ? TICK : `<span>${q.at}/${q.goal}</span>`}${q.done || !go ? '' : `<button ${go}>Go</button>`}</li>`;
  const week = s => questRow({ ...s.week, at: Math.min(s.week.at, s.week.goal) }), restText = f => f ? `${f} rest day${f > 1 ? 's' : ''} in hand` : 'A rest day comes every 5 days';
  function widget() {
    const s = roll(), l = level(), t = streak(), left = s.day.q.filter(q => !q.done), a = almost(); return `<section class="card rw-w"><button class="rw-top" data-a="to" data-v="club" aria-label="Open rewards"><span class="rw-lv">${l.lv}</span><span><b>Level ${l.lv}</b>${meter(l.pct)}<small>${l.xp} of ${l.need} XP</small></span><span class="rw-fl${t.doneToday ? ' on' : ''}">${FLAME}<b>${t.n}</b><small>day${t.n === 1 ? '' : 's'}</small></span></button>
    ${left.length ? `<ul class="rw-q">${s.day.q.map(q => questRow({ ...q, at: Math.min(q.at, q.goal) }, questGo(q))).join('')}</ul>${a && left.length ? `<button class="rw-near" ${a.act}><b>Almost there</b> ${H(a.text)}</button>` : ''}` : `<div class="rw-done">${TICK}<p><b>Done for today</b><br><small>All three quests finished. Play on if you like, nothing is waiting on you.</small></p></div>`}</section>`;
  }
  function page() {
    const s = roll(), r = rank(), l = level(), t = streak(), T = track(), a = almost(), B = BADGES.map(badge), got = B.reduce((n, b) => n + b.t, 0), birds = bots().slice().sort((x, y) => x.r - y.r), title = TITLES.find(x => x[0] === s.use)?.[1], names = TITLES.filter(x => unlocked('title', x[0])), all = s.day.q.every(q => q.done);
    if (typeof document !== 'undefined') setTimeout(() => { const e = document.getElementById('rwtrack'), c = e?.querySelector('.now'); if (c) e.scrollLeft = c.offsetLeft - e.offsetLeft - e.clientWidth / 2 + c.offsetWidth / 2; }, 0);
    const pbs = [['Peak rating', s.pb.elo && cnt('g') ? s.pb.elo : 0], ['Best accuracy', s.pb.acc ? s.pb.acc + '%' : 0], ['Wins in a row', s.pb.run], ['Biggest upset', s.pb.scalp ? '+' + s.pb.scalp : 0], ['Puzzle rush', D.rush], ['Puzzles in a row', D.bestRun], ['Squares found', D.vision], ['Longest streak', t.best]];
    return `<div class="rw"><section class="card rw-rank"><div class="rw-hero"><div class="rw-pc">${pc(r.piece)}</div><div><h1>${H(r.name)}</h1>${title ? `<p class="rw-title">${H(title)}</p>` : ''}<p><b class="rw-elo">${D.elo}</b> rating${r.next ? `, ${r.next - D.elo} to ${H(r.nextName)}` : '. The top of the tower'}</p></div></div>${meter(r.pct, 'lt')}
    <ol class="rw-road">${RANKS.map((x, i) => `<li class="${i < r.i ? 'past' : i === r.i ? 'now' : ''}" title="${H(x.name)}, ${x.min}"><i>${pc(x.piece)}</i><small>${x.min || 'Start'}</small></li>`).join('')}</ol><small>Ranks are Rookery’s own titles and follow your rating here. They aren’t FIDE titles.</small></section>
    <div class="rw-two"><section class="card"><h2>${all ? 'Done for today' : 'Today’s quests'}</h2>${all ? '<p>All three finished. Play on if you like, nothing is waiting on you.</p>' : ''}<ul class="rw-q">${s.day.q.map(q => questRow({ ...q, at: Math.min(q.at, q.goal) }, questGo(q))).join('')}</ul>${!all && s.day.swap ? '<button data-a="rwSwap">Swap one I don’t fancy</button>' : ''}<h3>This week</h3><ul class="rw-q">${week(s)}</ul></section>
    <section class="card"><h2>Streak</h2><div class="rw-st"><span class="rw-fl rw-xl${t.doneToday ? ' on' : ''}">${FLAME}<b>${t.n}</b></span><p><b>${t.n === 1 ? '1 day' : t.n + ' days'}${t.doneToday ? ', today counted' : ''}</b><br><small>${restText(t.freezes)}. They cover missed days by themselves.${t.best > t.n ? ` Your best is ${t.best}.` : ''}</small></p></div><h3>Personal bests</h3><dl class="rw-pb">${pbs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v || 'Not yet'}</dd></div>`).join('')}</dl></section></div>
    <section class="card"><div class="rw-h"><h2>Your track</h2><b>Level ${l.lv}</b></div>${meter(l.pct)}<small>${l.xp} of ${l.need} XP to level ${l.lv + 1}. The track never expires.</small><div class="rw-track" id="rwtrack" tabindex="0" aria-label="Unlocks by level">${T.map((L, i) => i < 2 ? '' : `<div class="${i <= l.lv ? 'have' : ''}${i === Math.min(TOP, l.lv + 1) ? ' now' : ''}"><b>${i}</b>${L.map(x => `<button data-a="rwUse" data-k="${x[0]}" data-v="${H(x[1])}" ${unlocked(x[0], x[1]) ? '' : 'disabled'}>${art(x)}<span>${H(x[0] === 'title' ? 'Title' : nm(x))}</span>${unlocked(x[0], x[1]) ? '<small>Use it</small>'.replace('Use it', x[0] === 'bird' ? 'Play' : has(() => x[0] === 'title' ? s.use === x[1] : D.style[x[0]] === x[1]) ? 'In use' : 'Use it') : LOCK}</button>`).join('')}</div>`).join('')}</div>${a ? `<button class="rw-near" ${a.act.includes('club') ? 'data-a="to" data-v="play"' : a.act}><b>Almost there</b> ${H(a.text)}</button>` : ''}${names.length ? `<h3>Your title</h3><div class="opt">${[['', 'None'], ...names].map(([id, n]) => `<button data-a="rwUse" data-k="title" data-v="${id}" aria-pressed="${s.use === id}">${H(n)}</button>`).join('')}</div>` : ''}</section>
    <section class="card"><div class="rw-h"><h2>Bird album</h2><b>${allStars()} of ${birds.length * 3} stars</b></div><p><small>One star for a win, one for winning with no hints or take backs, one for an accurate win once you review it: 70% against birds under 1200, 75% up to 1900, 80% above.</small></p><div class="rw-album">${birds.map(b => { const x = s.birds[b.id], ok = unlocked('bot', b.id); return `<button data-a="rwBird" data-v="${b.id}" class="${stars(x) === 3 ? 'full' : ''}" ${ok ? '' : 'disabled'}>${has(() => bird(b.look)) || ''}<b>${H(b.name)}</b><small>${ok ? b.r : lockText('bot', b.id)}</small><span role="img" aria-label="${stars(x)} of 3 stars">${star(x?.w)}${star(x?.s)}${star(x?.a)}</span></button>`; }).join('')}</div></section>
    <section class="card"><div class="rw-h"><h2>Badges</h2><b>${got} of ${B.length * 3}</b></div><div class="rw-badges">${B.map(b => `<div class="t${b.t}"><i>${b.t ? star(1) : star(0)}</i><div><b>${H(b.name)}</b><small>${b.t ? TIER[b.t] + '. ' : ''}${H(b.about)}${b.t < 3 ? `: ${Math.min(b.at, b.goal)}/${b.goal}` : ''}</small>${b.t < 3 ? meter(b.at / b.goal * 100) : ''}</div></div>`).join('')}</div></section></div>`;
  }
  const redraw = () => { save(); if (typeof scr !== 'undefined' && scr === 'club') { const p = document.getElementById('page'), y = p?.scrollTop; enter('club', true); if (p) p.scrollTop = y; } };
  const ACT = {
    rwSwap: () => { const s = roll(); if (!s.day.swap) return; const i = s.day.q.map((q, i) => [q.done ? 9 : q.at / q.goal, i]).sort((a, b) => a[0] - b[0])[0][1], q = choose(i, now() + 'swap', s.day.q.map(x => x.id)); s.day.swap = 0; if (q) s.day.q[i] = q; redraw(); },
    rwUse: b => { const { k, v } = b.dataset; if (v && !unlocked(k, v)) return; if (k === 'bird') return ACT.rwBird(b); if (k === 'title') S().use = v; else { D.style[k] = v; has(() => theme()); say(`${nm([k, v])} in use`); } redraw(); },
    rwBird: b => { if (has(() => G.on)) { say('Finish your current game first.'); return enter('play'); } D.set.kind = 'bot'; D.set.bot = b.dataset.v; save(); has(() => { G.end = null; }); enter('play'); }
  };
  const safe = (f, z) => (...a) => { try { return f(...a); } catch (e) { has(() => console.warn('rewards', e)); return z; } };
  return { on, level: safe(level, { lv: 1, xp: 0, need: 50, pct: 0 }), rank: safe(rank, RANKS[0]), quests: safe(quests, []), streak: safe(streak, { n: 0, best: 0, freezes: 0, doneToday: false, allDone: false }), unlocked: safe(unlocked, true), lockText: safe(lockText, ''), almost: safe(almost, null), title: safe(() => TITLES.find(x => x[0] === S().use)?.[1] || '', ''), stars: safe(id => stars(S().birds[id]), 0), week: safe(() => roll().week, null), widget: safe(widget, ''), page: safe(page, ''), ACT, RANKS, TOP, track };
})();
