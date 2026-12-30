/* Chess rules and search. Squares are 0x88 (rank*16+file); pieces P1 N2 B3 R4 Q5 K6, +8 for black.
   A move is an int: from | to<<7 | promotion<<14 | flag<<17 (1 en passant, 2 castle, 4 double push). */
function Engine() {
  const b = new Int8Array(128), kings = [4, 116];
  let side = 0, castle = 15, ep = -1, half = 0, full = 1, lo = 0, hi = 0, st = [];
  const DIAG = [15, 17, -15, -17], ORTH = [1, -1, 16, -16], ALL = DIAG.concat(ORTH), KN = [31, 33, 14, 18, -31, -33, -14, -18];
  const DIRS = [0, 0, KN, DIAG, ORTH, ALL, ALL];
  const MASK = new Uint8Array(128).fill(15);
  MASK[0] = 13; MASK[7] = 14; MASK[4] = 12; MASK[112] = 7; MASK[119] = 11; MASK[116] = 3;
  let seed = 90210;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const ZL = Int32Array.from({ length: 2048 }, rnd), ZH = Int32Array.from({ length: 2048 }, rnd);
  const cL = Int32Array.from({ length: 16 }, rnd), cH = Int32Array.from({ length: 16 }, rnd);
  const eL = Int32Array.from({ length: 128 }, rnd), eH = Int32Array.from({ length: 128 }, rnd), sL = rnd(), sH = rnd();
  const put = (s, p) => { b[s] = p; lo ^= ZL[p << 7 | s]; hi ^= ZH[p << 7 | s]; if ((p & 7) === 6) kings[p >> 3] = s; };
  const rem = s => { const p = b[s]; b[s] = 0; lo ^= ZL[p << 7 | s]; hi ^= ZH[p << 7 | s]; };

  function load(fen) {
    b.fill(0); lo = hi = 0; st = [];
    const [pos, c, ca, e, h, f] = fen.split(' ');
    pos.split('/').forEach((row, i) => { let x = 0; for (const ch of row) { if (ch > '0' && ch < '9') x += +ch; else { put((7 - i) * 16 + x, ' PNBRQK'.indexOf(ch.toUpperCase()) + (ch > 'Z' ? 8 : 0)); x++; } } });
    side = c === 'b' ? 8 : 0; castle = 0;
    'KQkq'.split('').forEach((k, i) => { if (ca.includes(k)) castle |= 1 << i; });
    ep = e && e !== '-' ? e.charCodeAt(0) - 97 + (e[1] - 1) * 16 : -1;
    half = +h || 0; full = +f || 1;
    if (side) { lo ^= sL; hi ^= sH; }
    lo ^= cL[castle]; hi ^= cH[castle];
    if (ep >= 0) { lo ^= eL[ep]; hi ^= eH[ep]; }
  }
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  function attacked(s, by) {
    const d = by ? -1 : 1;
    let t = s - 15 * d; if (!(t & 0x88) && b[t] === 1 + by) return true;
    t = s - 17 * d; if (!(t & 0x88) && b[t] === 1 + by) return true;
    for (const o of KN) { t = s + o; if (!(t & 0x88) && b[t] === 2 + by) return true; }
    for (let i = 0; i < 8; i++) {
      const o = ALL[i]; t = s + o;
      if (t & 0x88) continue;
      if (b[t] === 6 + by) return true;
      while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === 5 + by || p === (i < 4 ? 3 : 4) + by) return true; break; } t += o; }
    }
    return false;
  }
  const inCheck = () => attacked(kings[side >> 3], side ^ 8);

  function gen(caps) {
    const L = [];
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if (!p || (p & 8) !== side) continue;
      const k = p & 7;
      if (k === 1) {
        const d = side ? -16 : 16, last = side ? 0 : 7, r = s >> 4;
        const add = (t, f) => { if (t >> 4 === last) for (let q = 5; q > 1; q--) { if (!caps || q === 5) L.push(s | t << 7 | q << 14); } else L.push(s | t << 7 | f << 17); };
        const t = s + d;
        if (!b[t]) {
          if (!caps || t >> 4 === last) add(t, 0);
          if (!caps && r === (side ? 6 : 1) && !b[t + d]) add(t + d, 4);
        }
        for (const o of [d - 1, d + 1]) { const u = s + o; if (u & 0x88) continue; if (b[u] ? (b[u] & 8) !== side : u === ep) add(u, b[u] ? 0 : 1); }
      } else {
        for (const o of DIRS[k]) {
          let t = s + o;
          while (!(t & 0x88)) {
            const q = b[t];
            if (q) { if ((q & 8) !== side) L.push(s | t << 7); break; }
            if (!caps) L.push(s | t << 7);
            if (k === 2 || k === 6) break;
            t += o;
          }
        }
        if (k === 6 && !caps) {
          const c = side ? castle >> 2 : castle & 3, e = side ^ 8;
          if (c && !attacked(s, e)) {
            if (c & 1 && !b[s + 1] && !b[s + 2] && !attacked(s + 1, e)) L.push(s | s + 2 << 7 | 2 << 17);
            if (c & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !attacked(s - 1, e)) L.push(s | s - 2 << 7 | 2 << 17);
          }
        }
      }
    }
    return L;
  }

  function make(m) {
    const f = m & 127, t = m >> 7 & 127, pr = m >> 14 & 7, fl = m >> 17, p = b[f];
    const cs = fl === 1 ? t + (side ? 16 : -16) : t, cap = b[cs];
    st.push({ m, cap, castle, ep, half, lo, hi });
    if (cap) rem(cs);
    rem(f); put(t, pr ? pr + side : p);
    if (fl === 2) { const R = 4 + side; if (t > f) { rem(f + 3); put(f + 1, R); } else { rem(f - 4); put(f - 1, R); } }
    lo ^= cL[castle]; hi ^= cH[castle]; castle &= MASK[f] & MASK[t]; lo ^= cL[castle]; hi ^= cH[castle];
    if (ep >= 0) { lo ^= eL[ep]; hi ^= eH[ep]; }
    ep = -1;
    if (fl === 4) { const foe = 1 + (side ^ 8); if ((!(t + 1 & 0x88) && b[t + 1] === foe) || (!(t - 1 & 0x88) && b[t - 1] === foe)) { ep = f + t >> 1; lo ^= eL[ep]; hi ^= eH[ep]; } }
    half = cap || (p & 7) === 1 ? 0 : half + 1;
    if (side) full++;
    side ^= 8; lo ^= sL; hi ^= sH;
    if (attacked(kings[(side ^ 8) >> 3], side)) { undo(); return false; }
    return true;
  }
  function undo() {
    const u = st.pop(), m = u.m, f = m & 127, t = m >> 7 & 127, fl = m >> 17;
    side ^= 8; if (side) full--;
    const p = m >> 14 & 7 ? 1 + side : b[t];
    b[t] = 0; b[f] = p; if ((p & 7) === 6) kings[side >> 3] = f;
    if (u.cap) b[fl === 1 ? t + (side ? 16 : -16) : t] = u.cap;
    if (fl === 2) { if (t > f) { b[f + 3] = b[f + 1]; b[f + 1] = 0; } else { b[f - 4] = b[f - 1]; b[f - 1] = 0; } }
    castle = u.castle; ep = u.ep; half = u.half; lo = u.lo; hi = u.hi;
  }
  const legal = () => gen(false).filter(m => make(m) && (undo(), true));
  function repeats() { let n = 0; for (let i = st.length - 2; i >= 0 && i >= st.length - half; i -= 2) if (st[i].lo === lo && st[i].hi === hi) n++; return n; }
  function bare() { let n = 0; for (let s = 0; s < 120; s++) { if (s & 0x88) continue; const k = b[s] & 7; if (k === 1 || k > 3 && k < 6) return false; if (k === 2 || k === 3) n++; } return n < 2; }
  function status() {
    if (!legal().length) return inCheck() ? 'checkmate' : 'stalemate';
    if (bare()) return 'not enough pieces left to mate';
    if (repeats() >= 2) return 'the same position three times';
    if (half >= 100) return 'fifty moves without progress';
    return '';
  }

  /* Evaluation: tapered piece-square values built from simple rules, plus structure. */
  const VM = [0, 88, 325, 337, 485, 980, 0], VE = [0, 112, 300, 322, 530, 960, 0], PH = [0, 0, 1, 1, 2, 4, 0];
  const TM = new Int16Array(2048), TE = new Int16Array(2048);
  for (let k = 1; k < 7; k++) for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const cf = Math.min(f, 7 - f), cr = Math.min(r, 7 - r), c = cf + cr; let m = 0, e = 0;
    if (k === 1) { m = [0, 0, 3, 9, 18, 32, 60, 0][r] + (cf === 3 ? (r === 1 ? -14 : r < 5 ? 14 : 0) : cf === 2 && r === 3 ? 8 : 0); e = r * r * 3; }
    if (k === 2) { m = c * 8 - 28 - (r ? 0 : 10); e = c * 6 - 18; }
    if (k === 3) { m = c * 4 - 8 - (r ? 0 : 10) + (r === 1 && cf === 1 ? 10 : 0); e = c * 3 - 8; }
    if (k === 4) { m = cf * 3 + (r === 6 ? 18 : 0); e = r === 6 ? 16 : 0; }
    if (k === 5) { m = c - (r > 1 && r < 5 ? 5 : 0); e = c * 5 - 12; }
    if (k === 6) { m = r ? -22 * r - 8 : [22, 32, 2, -4][cf]; e = c * 11 - 32; }
    for (const col of [0, 8]) { const s = (col ? 7 - r : r) * 16 + f; TM[k + col << 7 | s] = m + VM[k]; TE[k + col << 7 | s] = e + VE[k]; }
  }
  const pf = [new Int8Array(10), new Int8Array(10)], back = [new Int8Array(10), new Int8Array(10)], front = [new Int8Array(10), new Int8Array(10)];
  function evaluate() {
    let mg = 0, eg = 0, ph = 0; const bis = [0, 0];
    for (const c of [0, 1]) { pf[c].fill(0); back[c].fill(9); front[c].fill(-1); }
    for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const p = b[s]; if ((p & 7) === 1) { const c = p >> 3, f = (s & 7) + 1, r = c ? 7 - (s >> 4) : s >> 4; pf[c][f]++; if (r < back[c][f]) back[c][f] = r; if (r > front[c][f]) front[c][f] = r; } }
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if (!p) continue;
      const k = p & 7, c = p >> 3, o = c ^ 1, f = (s & 7) + 1, r = c ? 7 - (s >> 4) : s >> 4;
      let m = TM[p << 7 | s], e = TE[p << 7 | s]; ph += PH[k];
      if (k === 1) {
        if (pf[c][f] > 1) { m -= 8; e -= 14; }
        if (!pf[c][f - 1] && !pf[c][f + 1]) { m -= 10; e -= 12; }
        const clear = x => back[o][x] === 9 || 7 - back[o][x] <= r;
        if (clear(f) && clear(f - 1) && clear(f + 1)) { m += r * 5; e += r * r * 4; }
      } else if (k === 3) { bis[c]++; }
      else if (k === 4) { if (!pf[c][f]) { m += pf[o][f] ? 12 : 24; e += 8; } }
      else if (k === 6) { let sh = 0; for (let x = f - 1; x <= f + 1; x++) if (x > 0 && x < 9 && pf[c][x] && back[c][x] - r <= 2) sh++; m += sh * 13; }
      if (k > 2 && k < 5) { let mob = 0; for (const d of DIRS[k]) { let t = s + d; while (!(t & 0x88)) { mob++; if (b[t]) break; t += d; } } m += mob * 3; e += mob * 3; }
      if (c) { mg -= m; eg -= e; } else { mg += m; eg += e; }
    }
    if (bis[0] > 1) { mg += 28; eg += 42; } if (bis[1] > 1) { mg -= 28; eg -= 42; }
    if (ph < 9 && Math.abs(eg) > 280) { /* herd the losing king to the edge */
      const L = kings[eg > 0 ? 1 : 0], W = kings[eg > 0 ? 0 : 1], lf = L & 7, lr = L >> 4;
      const edge = 6 - Math.min(lf, 7 - lf) - Math.min(lr, 7 - lr), d = Math.abs(lf - (W & 7)) + Math.abs(lr - (W >> 4));
      const x = edge * 12 + (14 - d) * 6; eg += eg > 0 ? x : -x;
    }
    if (ph > 24) ph = 24;
    const v = (mg * ph + eg * (24 - ph)) / 24 | 0;
    return (side ? -v : v) + 8;
  }

  const N = 1 << 18, tk = new Int32Array(N), th = new Int32Array(N), tm = new Int32Array(N), ts = new Int16Array(N), td = new Int8Array(N), tf = new Uint8Array(N);
  const hist = new Int32Array(1 << 15), kill = new Int32Array(256), MATE = 30000;
  let nodes = 0, end = 0, stop = false, dim = false;
  const unseen = new Uint8Array(128); /* enemy pieces a weaker bird forgets to look at this turn */
  const tick = () => { if (!(++nodes & 1023) && Date.now() > end) stop = true; };
  function order(L, tt, ply) {
    const S = L.map(m => {
      if (m === tt) return 1e9;
      const v = b[m >> 7 & 127] & 7, a = b[m & 127] & 7, pr = m >> 14 & 7;
      if (v || pr) return 1e8 + VM[v] * 16 - VM[a] + pr * 2000;
      if (m === kill[ply * 2]) return 9e7; if (m === kill[ply * 2 + 1]) return 8e7;
      return hist[m & 0x3fff | side << 11 & 0x4000];
    });
    for (let i = 1; i < L.length; i++) { const x = L[i], y = S[i]; let j = i - 1; while (j >= 0 && S[j] < y) { L[j + 1] = L[j]; S[j + 1] = S[j]; j--; } L[j + 1] = x; S[j + 1] = y; }
    return L;
  }
  function quiet(a, z, ply) {
    tick(); if (stop) return 0;
    const v = evaluate(); if (v >= z || ply > 60) return v; if (v > a) a = v;
    for (const m of order(gen(true), 0, 127)) {
      if (v + VE[b[m >> 7 & 127] & 7] + (m >> 14 & 7 ? 900 : 0) + 200 < a) continue;
      if (dim && ply === 1 && unseen[m & 127]) continue;
      if (!make(m)) continue;
      const s = -quiet(-z, -a, ply + 1); undo();
      if (stop) return 0; if (s >= z) return s; if (s > a) a = s;
    }
    return a;
  }
  function search(d, a, z, ply, nul) {
    tick(); if (stop) return 0;
    if (ply && (repeats() || half >= 100 || bare())) return 0;
    const chk = inCheck(); if (chk) d++;
    if (d <= 0 || ply > 60) return quiet(a, z, ply);
    const i = lo & N - 1, a0 = a, half1 = dim && ply === 1; let tt = 0;
    if (!half1 && tk[i] === lo && th[i] === hi) {
      tt = tm[i];
      if (ply && td[i] >= d) { let s = ts[i]; if (s > 29000) s -= ply; if (s < -29000) s += ply; if (tf[i] === 1 || tf[i] === 2 && s >= z || tf[i] === 3 && s <= a) return s; }
    }
    if (nul && !chk && d > 2 && z - a === 1 && Math.abs(z) < 29000) {
      let big = false; for (let s = 0; s < 120 && !big; s++) if (!(s & 0x88) && b[s] && (b[s] & 8) === side && (b[s] & 7) > 1 && (b[s] & 7) < 6) big = true;
      if (big && evaluate() >= z) {
        const oe = ep, ol = lo, oh = hi; if (ep >= 0) { lo ^= eL[ep]; hi ^= eH[ep]; } ep = -1; side ^= 8; lo ^= sL; hi ^= sH;
        const s = -search(d - 3, -z, -z + 1, ply + 1, false); side ^= 8; ep = oe; lo = ol; hi = oh;
        if (stop) return 0; if (s >= z) return z;
      }
    }
    let best = -MATE * 2, bm = 0, n = 0;
    for (const m of order(gen(false), tt, ply)) {
      const loud = b[m >> 7 & 127] || m >> 14 & 7, key = m & 0x3fff | side << 11 & 0x4000;
      if (!make(m)) continue;
      n++; let s; if (half1 && unseen[m & 127]) { undo(); continue; }
      if (n === 1) s = -search(d - 1, -z, -a, ply + 1, true);
      else {
        const red = d > 2 && n > 4 && !loud && !chk ? (n > 14 ? 2 : 1) : 0;
        s = -search(d - 1 - red, -a - 1, -a, ply + 1, true);
        if (s > a && (red || s < z)) s = -search(d - 1, -z, -a, ply + 1, true);
      }
      undo(); if (stop) return 0;
      if (s > best) { best = s; bm = m; }
      if (s > a) a = s;
      if (a >= z) { if (!loud) { if (kill[ply * 2] !== m) { kill[ply * 2 + 1] = kill[ply * 2]; kill[ply * 2] = m; } hist[key] += d * d; } break; }
    }
    if (!n) return chk ? -MATE + ply : 0;
    if (half1) return best === -MATE * 2 ? evaluate() : best; /* a half-blind look must not reach the table */
    tk[i] = lo; th[i] = hi; tm[i] = bm; td[i] = d; tf[i] = best >= z ? 2 : best > a0 ? 1 : 3;
    ts[i] = best > 29000 ? best + ply : best < -29000 ? best - ply : best;
    return best;
  }
  /* Best move within a time limit. Score is from White's side, in hundredths of a pawn. */
  function think(ms, max = 40) {
    end = Date.now() + ms; stop = false; nodes = 0; hist.fill(0); kill.fill(0);
    const L = legal(); let move = L[0] || 0, score = 0, depth = 0;
    for (let d = 1; d <= max && L.length; d++) {
      const s = search(d, -MATE * 2, MATE * 2, 0, false);
      if (stop) break;
      const i = lo & N - 1; if (tk[i] === lo && th[i] === hi && L.includes(tm[i])) move = tm[i];
      score = s; depth = d; if (Math.abs(s) > 29000 && MATE - Math.abs(s) <= d) break;
    }
    return { move, score: side ? -score : score, depth, nodes };
  }
  /* ---- Personality ----
     taste(m, w, cx) is how much a bird likes a move, in hundredths of a pawn. w holds its weights:
     take any capture, trade equal swaps, qtrade queen swaps, pawn pawn moves, storm pawns towards the enemy king,
     queen early queen moves, knight / bishop its pet pieces, check checks, hunt pieces near the enemy king,
     home stay on your own half, retreat step back, shy keep off attacked squares, offer pawns left to be taken,
     sac pieces left to be taken near the king, threat attack bigger pieces, squeeze fewer replies, king walk the king,
     edge play on the rim, end king and pawns once pieces are off, castle, copy, swindle trouble when losing. */
  const CV = [0, 1, 3, 3, 5, 9, 0];
  const far = (a, z) => Math.max(Math.abs((a & 7) - (z & 7)), Math.abs((a >> 4) - (z >> 4)));
  function context(top) { let ph = 0; for (let s = 0; s < 120; s++) if (!(s & 0x88)) ph += PH[b[s] & 7]; return { ply: (full - 1) * 2 + (side ? 1 : 0), top, last: st.length ? st[st.length - 1] : null, foe: kings[side >> 3 ^ 1], ph }; }
  function reach(f, t) { const k = b[f] & 7; if (k === 1) { const d = b[f] & 8 ? -16 : 16; return t === f + d + 1 || t === f + d - 1; } for (const o of DIRS[k]) { let q = f + o; while (!(q & 0x88)) { if (q === t) return true; if (b[q] || k === 2 || k === 6) break; q += o; } } return false; }
  function taste(m, w, cx) {
    const f = m & 127, t = m >> 7 & 127, k = b[f] & 7, fl = m >> 17, v = fl === 1 ? 1 : b[t] & 7, me = side, foe = me ^ 8, up = me ? -1 : 1, r = me ? 7 - (t >> 4) : t >> 4, r0 = me ? 7 - (f >> 4) : f >> 4, early = cx.ply < 24, late = cx.ph <= 10; let s = 0;
    if (v) { s += w.take || 0; if (w.trade && CV[v] === CV[k] && k > 1) s += w.trade; if (w.qtrade && v === 5 && k === 5) s += w.qtrade; }
    if (k === 1) { s += w.pawn || 0; if (w.storm && Math.abs((t & 7) - (cx.foe & 7)) < 2 && r > 2) s += w.storm * (r > 3 ? 1 : .6); }
    if (k === 5 && early) s += w.queen || 0;
    if (k === 2) { s += (w.knight || 0) * (r > 2 && r < 7 && (t & 7) > 1 && (t & 7) < 6 ? 1 : .4); if (w.knight && v === 3) s -= w.knight; }
    if (k === 3) { s += (w.bishop || 0) * .1; if (w.bishop && v === 2) s -= w.bishop * 1.5; }
    if (w.home) s += r > 3 ? -w.home : r <= 2 && k !== 6 ? w.home * .5 : 0;
    if (w.retreat && r < r0) s += w.retreat;
    if (w.castle && fl === 2) s += w.castle;
    if (w.king && k === 6 && fl !== 2 && !late) s += w.king * (r > r0 || r0 === 0 && r === 1 ? 1 : .4);
    if (w.edge && ((t & 7) === 0 || (t & 7) === 7) && early) s += w.edge;
    if (w.end && late) s += k === 6 ? w.end * (far(t, 51) < far(f, 51) ? 1 : 0) : k === 1 ? w.end * .6 : 0;
    if (w.copy && cx.last && (m >> 7 & 0x77) === (cx.last.m >> 7 & 0x77 ^ 0x70) && (m & 0x77) === (cx.last.m & 0x77 ^ 0x70)) s += w.copy;
    const bad = w.swindle && cx.top < -120 ? w.swindle : 0, hunt = (w.hunt || 0) + bad, chk = (w.check || 0) + bad, thr = (w.threat || 0) + bad;
    if (hunt && k > 1 && k < 6) { const d0 = far(f, cx.foe), d1 = far(t, cx.foe); s += hunt * (d1 < 4 && d1 < d0 ? 1 : d1 < d0 ? .4 : d1 > d0 ? -.4 : 0); }
    if (w.shy || w.offer || w.sac || chk || thr || w.squeeze || hunt || w.trade || w.bishop) {
      make(m); /* m is legal */
      if ((w.trade || w.qtrade) && k > 1 && k < 6) for (let q = 0; q < 120; q++) if (!(q & 0x88) && (b[q] & 8) === foe && (b[q] & 7) > 1 && CV[b[q] & 7] === CV[k] && reach(t, q)) { s += (k === 5 ? w.qtrade || w.trade : w.trade) * .6; break; } /* offering a swap */
      if (w.bishop) for (let q = 0; q < 120; q++) if (!(q & 0x88) && b[q] === 3 + me && attacked(q, foe)) s -= w.bishop * .8; /* a bishop left where it can be swapped */
      if (chk && inCheck()) s += chk;
      if (w.shy || w.offer || w.sac) { const hit = attacked(t, foe), held = attacked(t, me); if (hit) { s -= w.shy || 0; if (k === 1 && !held && early && !v) s += w.offer || 0; if (k > 1 && k < 6 && (!held || CV[k] > 3) && CV[k] > CV[v] && far(t, cx.foe) < 4) s += w.sac || 0; } }
      if (thr) { let n = 0; for (let q = 0; q < 120; q++) if (!(q & 0x88) && b[q] && (b[q] & 8) === foe && (b[q] & 7) > 1 && (b[q] & 7) < 6 && (CV[b[q] & 7] > CV[k] || !attacked(q, foe)) && reach(t, q)) n++; s += thr * Math.min(2, n); }
      if (w.squeeze) s += w.squeeze * (30 - gen(false).length) / 10;
      undo();
    }
    return s;
  }
  const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
  /* Pick from strong candidates [{ m, s }], s for the side to move: never give up more than bot.give, except in a rare lapse. */
  function choose(L, bot) {
    if (!L.length) return 0; const top = Math.max(...L.map(x => x.s)), w = bot.style || {}, cx = context(top), slack = Math.random() < (bot.lapse || 0) ? (bot.give || 0) * 3 + 90 : bot.give || 0;
    if (top > 29000) return L.find(x => x.s === top).m; let best = 0, hi2 = -1e9;
    for (const { m, s } of L) { if (top - s > slack) continue; const like = Math.max(-slack, Math.min(slack, taste(m, w, cx))), v = s + like + bell() * (bot.slip || 0); if (v > hi2) { hi2 = v; best = m; } }
    return best;
  }
  /* A weaker, human sort of move. Every turn the bird forgets to look at some enemy pieces (blind) and overlooks some of
     its own captures (miss); what is left is scored, blurred (slip) and flavoured by its tastes. */
  const HARD = [0, .6, 1.25, 1.3, .9, .8, .4];
  function play(bot, ms) {
    if (!bot.depth) return think(ms).move;
    const L = legal(); if (L.length < 2) return L[0] || 0;
    end = Date.now() + ms; stop = false; nodes = 0; hist.fill(0); kill.fill(0);
    const last = st.length ? st[st.length - 1].m >> 7 & 127 : -1; dim = false;
    for (let s = 0; s < 120; s++) { unseen[s] = 0; const p = s & 0x88 ? 0 : b[s]; if (p && (p & 8) !== side && Math.random() < (bot.blind || 0) * HARD[p & 7] * (s === last ? .35 : 1)) { unseen[s] = 1; dim = true; } }
    let S = L.map(() => 0);
    for (let d = 1; d <= bot.depth; d++) {
      const R = L.map(m => { make(m); const s = -search(d - 1, -MATE * 2, MATE * 2, 1, true); undo(); return s; });
      if (stop && d > 1) break; S = R;
    }
    dim = false;
    const w = bot.style || {}, cx = context(Math.max(...S)); let best = 0, top = -1e9;
    L.forEach((m, i) => {
      let s = Math.max(-2500, Math.min(2500, S[i])); const t = m >> 7 & 127;
      if (S[i] > 29900) s = Math.random() < bot.mates ? 1e6 : Math.random() * 100;
      else if (b[t] && t !== last && Math.random() < (bot.miss || 0) * HARD[b[m & 127] & 7]) s -= 350;
      s += bell() * (bot.slip || 0) + taste(m, w, cx);
      if (s > top) { top = s; best = m; }
    });
    return best;
  }

  const name = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
  const uci = m => name(m & 127) + name(m >> 7 & 127) + (m >> 14 & 7 ? ' pnbrqk'[m >> 14 & 7] : '');
  function san(m) {
    const f = m & 127, t = m >> 7 & 127, k = b[f] & 7; let s;
    if (m >> 17 === 2) s = t > f ? 'O-O' : 'O-O-O';
    else {
      const x = b[t] || m >> 17 === 1;
      if (k === 1) s = (x ? 'abcdefgh'[f & 7] + 'x' : '') + name(t) + (m >> 14 & 7 ? '=' + ' PNBRQK'[m >> 14 & 7] : '');
      else {
        const O = legal().filter(q => (q >> 7 & 127) === t && (q & 127) !== f && (b[q & 127] & 7) === k); let d = '';
        if (O.length) d = O.every(q => (q & 7) !== (f & 7)) ? name(f)[0] : O.every(q => (q >> 4 & 7) !== f >> 4) ? name(f)[1] : name(f);
        s = ' PNBRQK'[k] + d + (x ? 'x' : '') + name(t);
      }
    }
    make(m); if (inCheck()) s += legal().length ? '+' : '#'; undo(); return s;
  }
  function perft(d) { if (!d) return 1; let n = 0; for (const m of gen(false)) if (make(m)) { n += perft(d - 1); undo(); } return n; }
  function replay(moves, fen) { load(fen || START); for (const m of moves) make(m); }
  function fen() {
    const rows = [];
    for (let r = 7; r >= 0; r--) { let t = '', e = 0; for (let f = 0; f < 8; f++) { const p = b[r * 16 + f]; if (!p) e++; else { if (e) t += e; e = 0; const c = ' PNBRQK'[p & 7]; t += p & 8 ? c.toLowerCase() : c; } } rows.push(t + (e || '')); }
    return `${rows.join('/')} ${side ? 'b' : 'w'} ${'KQkq'.split('').filter((_, i) => castle >> i & 1).join('') || '-'} ${ep < 0 ? '-' : name(ep)} ${half} ${full}`;
  }
  /* Every legal move with its score for the side to move, best first. */
  function rank(depth, ms) {
    const L = legal(); let S = L.map(() => 0), done = 0;
    end = Date.now() + ms; stop = false; nodes = 0; hist.fill(0); kill.fill(0);
    for (let d = 1; d <= depth; d++) { const R = L.map(m => { make(m); const s = -search(d - 1, -MATE * 2, MATE * 2, 1, true); undo(); return s; }); if (stop) break; S = R; done = d; }
    return L.map((m, i) => ({ m, s: S[i] })).sort((x, y) => y.s - x.s).map(x => Object.assign(x, { d: done }));
  }
  /* Expected line, read back from the search table. */
  function line(first, n) {
    const out = []; let m = first;
    while (m && out.length < n && legal().includes(m)) { out.push(m); make(m); const i = lo & N - 1; m = tk[i] === lo && th[i] === hi ? tm[i] : 0; }
    out.forEach(undo); return out;
  }
  load(START);
  return { b, load, START, make, undo, legal, inCheck, status, evaluate, think, play, choose, taste, context, rank, line, fen, attacked, san, uci, perft, replay, king: c => kings[c], get side() { return side; }, get ply() { return st.length; }, last: () => st.length ? st[st.length - 1] : null };
}
