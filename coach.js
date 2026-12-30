/* ---------- Coach: explains moves in words ---------- */
const DV = { 2: [31, 33, 14, 18, -31, -33, -14, -18], 3: [15, 17, -15, -17], 4: [1, -1, 16, -16] }; DV[5] = DV[6] = [...DV[3], ...DV[4]];
function hits(Z, f, t) { const p = Z.b[f], k = p & 7; if (k === 1) { const d = p & 8 ? -16 : 16; return f + d + 1 === t || f + d - 1 === t; } for (const o of DV[k] || []) { let q = f + o; while (!(q & 0x88)) { if (q === t) return true; if (Z.b[q] || k === 2 || k === 6) break; q += o; } } return false; }
const all = (Z, c) => { const o = []; for (let s = 0; s < 120; s++) if (!(s & 0x88) && Z.b[s] && (Z.b[s] & 8) === c) o.push(s); return o; };
function loose(Z, c) { const foe = all(Z, c ^ 8); return all(Z, c).filter(s => { const k = Z.b[s] & 7; if (k === 6) return false; const A = foe.filter(f => hits(Z, f, s)); if (!A.length) return false; return !Z.attacked(s, c) || k > 1 && A.some(f => VAL[Z.b[f] & 7] < VAL[k] && (Z.b[f] & 7) !== 6); }).sort((a, b) => VAL[Z.b[b] & 7] - VAL[Z.b[a] & 7]); }
/* Facts are checked on the board with legal moves only, so the coach never claims what isn't there. */
const W2 = Engine(), AXIS = o => abs(o) === 1 || abs(o) === 16, STEPS8 = [1, -1, 16, -16, 15, 17, -15, -17];
const capOf = (Z, m) => m >> 17 === 1 ? 1 : Z.b[m >> 7 & 127] & 7;
/* Points won by a capture once every sensible recapture on that square is played out */
function gain(Z, m, d = 0) {
  const t = m >> 7 & 127, v = VAL[capOf(Z, m)] + (m >> 14 & 7 ? VAL[m >> 14 & 7] - 1 : 0); Z.make(m); let r = 0;
  if (d < 8) { const L = Z.legal().filter(q => (q >> 7 & 127) === t && (q >> 17) !== 1).sort((x, y) => VAL[Z.b[x & 127] & 7] - VAL[Z.b[y & 127] & 7]); if (L.length) r = max(0, gain(Z, L[0], d + 1)); }
  Z.undo(); return v - r;
}
/* Pieces the side to move can win right now: { square: { m, g } } */
function winnable(Z) { const o = {}; for (const m of Z.legal()) { if (!capOf(Z, m)) continue; const t = m >> 7 & 127, g = gain(Z, m); if (g > 0 && (!o[t] || g > o[t].g)) o[t] = { m, g }; } return o; }
/* The same position with the other side to move, or null if that would be illegal */
function passed(Z) { if (Z.inCheck()) return null; const f = Z.fen().split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; W2.load(f.join(' ')); return W2; }
const matl = (Z, c) => sum(all(Z, c).map(s => VAL[Z.b[s] & 7]));
/* First two enemy pieces a line piece on s looks through */
function rays(Z, s) { const k = Z.b[s] & 7, me = Z.b[s] & 8, out = []; if (k < 3 || k > 5) return out; for (const o of STEPS8) { if (k === 3 && AXIS(o) || k === 4 && !AXIS(o)) continue; let q = s + o; const hit = []; while (!(q & 0x88) && hit.length < 2) { if (Z.b[q]) { if ((Z.b[q] & 8) === me) break; hit.push(q); } q += o; } if (hit.length === 2) out.push(hit); } return out; }
const home0 = c => c ? 7 : 0, castled = (Z, c) => { const k = Z.king(c ? 1 : 0); return k >> 4 === home0(c) && ((k & 7) > 5 || (k & 7) < 3); };
function backRank(Z, c) { /* castled king shut in by its own pawns */ const k = Z.king(c ? 1 : 0); if (!castled(Z, c)) return false; const u = c ? -16 : 16; return [-1, 0, 1].every(d => { const q = k + u + d; return (q & 0x88) || (Z.b[q] === 1 + c); }); }
const room = (Z, s) => { const k = Z.b[s] & 7, me = Z.b[s] & 8; let n = 0; for (const o of DV[k] || []) { let q = s + o; while (!(q & 0x88)) { if (Z.b[q] && (Z.b[q] & 8) === me) break; n++; if (Z.b[q] || k === 2 || k === 6) break; q += o; } } return n; };
const freeCol = (Z, s, both = true) => { for (let r = 0; r < 8; r++) { const p = Z.b[r * 16 + (s & 7)]; if ((p & 7) === 1 && (both || (p & 8) === (Z.b[s] & 8))) return false; } return true; };
function passer(Z, s) { const p = Z.b[s], d = p & 8 ? -16 : 16; if ((p & 7) !== 1) return false; for (let q = s + d; !(q & 0x88); q += d) for (const x of [-1, 0, 1]) if (!(q + x & 0x88) && Z.b[q + x] === 1 + (p & 8 ^ 8)) return false; return true; }
function why(Z, m) { /* Z is the position before the move */
  const f = m & 127, t = m >> 7 & 127, k = Z.b[f] & 7, me = Z.b[f] & 8, foe = me ^ 8, cap = capOf(Z, m), pro = m >> 14 & 7, out = [], say = x => out.push(x), prev = Z.last();
  const early = Z.ply < 24, g = cap ? gain(Z, m) : 0, back = cap && prev && (prev.m >> 7 & 127) === t && prev.cap, lead = matl(Z, me) - matl(Z, foe), big = all(Z, 0).concat(all(Z, 8)).filter(s => (Z.b[s] & 7) > 1 && (Z.b[s] & 7) < 6).length;
  const risk = Z.inCheck() ? {} : winnable(passed(Z)) , was = Z.inCheck(), shut = backRank(Z, me);
  Z.make(m); const st = Z.status(), chk = Z.inCheck(), K = Z.king(foe >> 3), kp = Z.b[t] & 7, direct = chk && hits(Z, t, K), left = winnable(Z), safe = !left[t];
  const attackers = chk ? all(Z, me).filter(s => hits(Z, s, K)).length : 0;
  const hitsNow = all(Z, foe).filter(s => hits(Z, t, s)), worth = s => (Z.b[s] & 7) === 6 || VAL[Z.b[s] & 7] > VAL[kp] || (Z.b[s] & 7) > 1 && !Z.attacked(s, foe), T2 = safe ? hitsNow.filter(worth).sort((a, b) => (Z.b[b] & 7) - (Z.b[a] & 7)) : [];
  const line = safe ? rays(Z, t) : [], nm = s => PN[Z.b[s] & 7], v = s => (Z.b[s] & 7) === 6 ? 99 : VAL[Z.b[s] & 7];
  const pin = line.find(([a, b]) => v(b) > v(a) && v(a) > 1 && (v(b) === 99 || v(b) > VAL[kp])), skew = line.find(([a, b]) => v(a) > v(b) && v(b) > 1 && v(a) > VAL[kp] && (v(b) > VAL[kp] || !Z.attacked(b, foe)));
  const pn = pin && `it pins the ${nm(pin[0])} to the ${nm(pin[1])}`, sk = skew && `it skewers the ${nm(skew[0])} and the ${nm(skew[1])}`, fk = T2.length > 1 && `it forks the ${nm(T2[0])} and ${nm(T2[1])}`, saved = Object.keys(risk).map(Number).filter(s => s !== f && Z.b[s] && (Z.b[s] & 8) === me && !left[s] && VAL[Z.b[s] & 7] > 1)[0], hit1 = T2.find(s => (Z.b[s] & 7) !== 6);
  const hit1t = hit1 !== undefined && `it attacks the ${Z.attacked(hit1, foe) ? '' : 'unguarded '}${nm(hit1)} on ${sq(hit1)}`, savedT = saved !== undefined && `it keeps the ${nm(saved)} on ${sq(saved)} safe`, pas = kp === 1 && !pro && passer(Z, t), luft = k === 1 && shut && !backRank(Z, me) && all(Z, foe).some(s => (Z.b[s] & 7) > 3 && (Z.b[s] & 7) < 6), col = kp === 4 && (freeCol(Z, t) ? 'an open column' : freeCol(Z, t, false) ? 'a half-open column' : '');
  Z.undo(); if (st === 'checkmate') return 'it’s checkmate'; if (st && st !== 'checkmate') return 'it ends the game in a draw';
  if (pro) say(`the pawn becomes a ${PN[pro]}`);
  if (cap) say(back && g >= 0 ? `it takes back on ${sq(t)}` : g >= VAL[cap] && cap > 1 ? `it wins the ${Z.attacked(t, foe) ? '' : 'unguarded '}${PN[cap]}` : g >= VAL[cap] ? 'it wins a pawn' : g > 0 ? `it wins material, giving a ${PN[k]} for a ${PN[cap]}` : g === 0 ? (cap > 1 && VAL[k] === VAL[cap] ? `it trades ${k === cap ? PN[cap] + 's' : 'pieces'}${lead > 2 ? ', which suits the side that’s ahead' : ''}` : k === cap ? 'it trades pawns' : `it takes the ${PN[cap]}`) : `it gives up the ${PN[k]} for a ${PN[cap]}`);
  if (attackers > 1) say('it’s a double check'); else if (chk && !direct) say('it opens a discovered check'); if (fk) say(fk); else if (sk) say(sk); else if (pn) say(pn); if (chk && direct && !fk && !sk) say('it gives check'); if (was && !cap) say('it answers the check');
  if (m >> 17 === 2) say('it gets the king safe and brings a rook into play'); if (risk[f] && safe && !cap && !was) say(`it moves the ${PN[k]} out of danger`); if (savedT && !was) say(savedT); if (hit1t && !fk && !pn && !sk && !cap) say(hit1t);
  if (luft) say('it gives the king an escape square'); if (early && (k === 2 || k === 3) && f >> 4 === home0(me) && !cap) say(`it develops the ${PN[k]}`); if (pas && !cap) say('it pushes a passed pawn'); if (k === 1 && [51, 52, 67, 68].includes(t) && early && !cap) say('it claims space in the centre');
  if (col && !cap && freeColWas(Z, f) !== col) say(`it puts the rook on ${col}`); if (k === 6 && big <= 4 && m >> 17 !== 2 && !was) { const c = s => max(abs((s & 7) - 3.5), abs((s >> 4) - 3.5)); if (c(t) < c(f)) say('it brings the king towards the centre'); }
  return out.slice(0, 2).join(' and '); /* nothing specific: say nothing, and let tell() keep it short */
}
const tell = (s, w, lead = '') => w ? `${lead}${s}: ${w}.` : lead ? `${lead}${s}.` : `${s} is good.`;
const freeColWas = (Z, s) => freeCol(Z, s) ? 'an open column' : freeCol(Z, s, false) ? 'a half-open column' : '';
const CLS = { book: ['Opening move', 'Bk', '#8a6a4a'], best: ['Best', '★', '#1a8f7e'], great: ['Only move', '!', '#2f6fd0'], ok: ['Good', '✓', '#5b8f4c'], slip: ['Inaccuracy', '?!', '#c98a10'], miss: ['Missed win', '✕', '#d2691e'], bad: ['Mistake', '?', '#d9622b'], blunder: ['Blunder', '??', '#c4203f'] };
const book = (moves, n) => { const u = moves.slice(0, n).map(E.uci).join(' ') + ' '; return LINES.some(l => !l[3] && (l[1] + ' ').startsWith(u)); };
function grade(moves, i, a, z, fen) { /* a, z: {score, move} before and after move i */
  const c = (X.replay(moves.slice(0, i), fen), X.side), A = c ? 100 - win(a.score) : win(a.score), Z = c ? 100 - win(z.score) : win(z.score), loss = max(0, A - Z), same = moves[i] === a.move;
  if (!fen && i < 14 && book(moves, i + 1)) return ['book', loss]; if (same) return [X.legal().length > 4 && A > 35 && A < 97 && a.gap > 18 ? 'great' : 'best', 0]; if (loss < 2) return ['best', loss]; if (loss < 5) return ['ok', loss]; if (loss < 10) return ['slip', loss]; if (A > 80 && Z < 65 && Z > 35) return ['miss', loss]; return [loss < 20 ? 'bad' : 'blunder', loss];
}
function comment(moves, i, a, z, fen, you = true) {
  const [g] = grade(moves, i, a, z, fen); X.replay(moves.slice(0, i), fen); const c = X.side, s = X.san(moves[i]), good = why(X, moves[i]); let t = '';
  if (g === 'book') return [g, `${s} is a known opening move${good && ': ' + good}.`];
  if (!good && g !== 'great' && ['best', 'ok'].includes(g)) return [g, `${s} is good.`];
  if (['best', 'great', 'ok'].includes(g)) return [g, `${s} is ${g === 'great' ? 'the only good move here' : g === 'best' ? 'as good as it gets' : 'a good move'}${good && ': '}${good.replace(/it gives up the \w+ for a \w+/, '$&, and there’s enough in return')}.`];
  const alt = a.move && a.move !== moves[i] ? [X.san(a.move), why(X, a.move)] : null, m = moves[i], f = m & 127, guarded = []; for (const q of all(X, c)) if (q !== f && (X.b[q] & 7) > 1 && (X.b[q] & 7) < 6 && hits(X, f, q)) guarded.push(q); X.make(m);
  if (abs(z.score) > 29000 && (z.score > 0) === !!c) t = `${s} allows a forced mate${z.move ? `, starting with ${X.san(z.move)}` : ''}.`;
  else if (z.move) { const r = X.san(z.move), to = z.move >> 7 & 127, cap = X.b[to] & 7, won = cap && gain(X, z.move) > 0 && !(moves.length && X.last().cap && to === (m >> 7 & 127));
    t = won ? to === (m >> 7 & 127) ? `${s} puts the ${PN[cap]} where it can be taken: ${r}.` : guarded.includes(to) ? `${s} stops guarding the ${PN[cap]} on ${sq(to)}, and ${r} takes it.` : `${s} leaves the ${PN[cap]} on ${sq(to)} to be taken: ${r}.` : `${s} ${g === 'slip' ? 'gives a little away' : g === 'miss' ? 'lets a win go' : 'is a problem'}. The best reply is ${tell(r, why(X, z.move), '').replace(/ is good\.$/, '.')}`; } else t = `${s} lets the advantage slip.`;
  return [g, t + (alt ? ` ${alt[0]} was stronger${alt[1] && ': ' + alt[1]}.` : '')];
}
/* What kind of mistake was it? Used to pick what to study. */
function mistake(moves, i, a, z, fen) {
  X.replay(moves.slice(0, i), fen); const c = X.side, A = c ? 100 - win(a.score) : win(a.score), tact = a.move && (capOf(X, a.move) && gain(X, a.move) > 0 || /[+#]/.test(X.san(a.move))), mateFor = abs(a.score) > 29000 && (a.score > 0) === !c, br = backRank(X, c), big = all(X, 0).concat(all(X, 8)).filter(s => (X.b[s] & 7) > 1 && (X.b[s] & 7) < 6).length;
  X.make(moves[i]); if (abs(z.score) > 29000 && (z.score > 0) === !!c) return br ? 'back' : 'mated'; if (z.move && capOf(X, z.move) && gain(X, z.move) > 0) return 'hang'; if (mateFor) return 'mate'; if (tact && A > 55) return 'tactic'; return big <= 6 ? 'end' : i < 20 ? 'open' : 'plan';
}
const FEEL = { book: 'is a book move', best: 'is excellent', great: 'is the only good move', ok: 'is good', slip: 'is an inaccuracy', miss: 'misses a win', bad: 'is a mistake', blunder: 'is a blunder' };
const num = e => abs(e) > 29000 ? (e < 0 ? '-' : '+') + (abs(e) === 30000 ? '#' : 'M' + Math.ceil((30000 - abs(e)) / 2)) : (e > 0 ? '+' : '') + (e / 100).toFixed(2);
const rated = t => t === A || !G.on || G.kind === 'watch' || G.kind === 'bot' && D.opt.coach; /* no engine help while two people play */
/* Numbered moves of a line that starts after move `at` */
function numbered(t, at, ms, skip = 0) { X.replay(t.moves.slice(0, at), t.fen); const off = t.fen && t.fen.split(' ')[1] === 'b' ? 1 : 0, o = []; for (const m of ms || []) { if (!X.legal().includes(m)) break; const p = at + off + o.length; o.push((p & 1 ? (o.length !== skip ? '' : `${(p >> 1) + 1}... `) : `${(p >> 1) + 1}. `) + X.san(m)); X.make(m); } return o.slice(skip).join(' '); }
/* Rating of move number `at`: { g: grade, t: words, l: loss }, or null until both positions are evaluated */
/* A quick look during a game is not enough to praise a move the engine did not choose */
const thin = (t, at) => { if (t !== G || t.rev) return false; const a = t.an[at - 1], z = t.an[at], ok = r => !r || !r.move || abs(r.score) > 29000 || r.depth >= (r.by === 'own' || SF.ok === false ? 5 : 10); return !!a && t.moves[at - 1] !== a.move && !(ok(a) && ok(z)); };
function judge(t, at) {
  if (!at) return null; if (t.rev) return t.rev[at - 1]; const a = t.an[at - 1], z = t.an[at]; if (!a || !z) return null; const key = t.moves.slice(0, at).join(), J = t.jd ??= [], old = J[at - 1]; if (old && old.key === key && old.a === a && old.z === z) return old;
  const [g, w] = comment(t.moves, at - 1, a, z, t.fen, false); return J[at - 1] = { key, a, z, g, t: w, l: grade(t.moves, at - 1, a, z, t.fen)[1], thin: ['best', 'great', 'ok'].includes(g) && thin(t, at) };
}
/* The rated move, then the best one if it was something else */
function verdict(t, at) {
  const el = $('verdict'); if (!el) return; if (!at) { el.innerHTML = `<p><small>${t.moves.length ? 'Press Next to step through the moves.' : 'Play a move to see how good it was.'}</small></p>`; return; }
  const j = judge(t, at), s = t.sans[at - 1]; if (!j) { el.innerHTML = `<p><small>Checking ${s}…</small></p>`; return; }
  if (j.thin) { el.innerHTML = `<p><b class="ev">${num(t.an[at].score)}</b><span><b>${s}</b> <small>Nothing wrong at a glance.</small></span></p>`; return; }
  const a = t.an[at - 1], z = t.an[at], m = t.moves[at - 1], top = m === a.move || !j.l || !a.move, row = (e, c, w, l) => `<b class="ev">${num(e)}</b><em style="background:${c[2]}">${c[1]}</em><span><b>${w}</b> <small>${l}</small></span>`;
  let h = `<p>${row(z.score, CLS[j.g], `${s} ${top && j.g === 'best' ? 'is best' : FEEL[j.g]}`, numbered(t, at, z.pv))}</p>`;
  if (!top) { const l = numbered(t, at - 1, a.pv?.[0] === a.move ? a.pv : [a.move], 1), b = (X.replay(t.moves.slice(0, at - 1), t.fen), X.san(a.move)), r = row(a.score, CLS.best, `${b} ${j.g === 'book' ? 'is the engine’s pick' : 'is best'}`, l); h += t === A ? `<button data-a="better" title="Try ${b} on the board">${r}</button>` : `<p>${r}</p>`; }
  el.innerHTML = h + (t === A && !t.rev ? `<p class="why">${esc(j.t)}</p>` : '');
}
/* Evaluate the positions around move `at` if that has not been done. True if it still applies. */
async function fill(t, at) {
  for (const i of [at, at - 1]) { if (i < 0 || t.an[i]) continue; const mv = t.moves.slice(0, i), key = mv.join(); X.replay(mv, t.fen); const none = !X.legal().length, r = none ? { score: X.inCheck() ? (X.side ? 30000 : -30000) : 0, move: 0 } : await adviser({ moves: mv, fen: t.fen, ms: 300 }); if (t.moves.slice(0, i).join() !== key || t.moves.length < i) return false; t.an[i] ??= r; }
  return true;
}
const coachBox = (t, btn = '') => `<div class="coach" id="coach">${bird(COACH.look)}<div><p aria-live="polite">${esc(t)}</p>${btn}</div></div>`;
const coachSay = (t, btn = '') => { const c = $('coach'); if (c) c.lastElementChild.innerHTML = `<p aria-live="polite">${esc(t)}</p>${btn}`; speak(t); };

