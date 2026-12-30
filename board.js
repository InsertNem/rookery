/* Sounds are named voices in fx.js; these keep the short names the rest of the app uses */
const YES = [520, 660, 880], NO = [260, 200], beep = f => FX.sound(f >= 600 ? 'coin' : 'no'), tune = a => FX.sound(a === YES ? 'yes' : a === NO ? 'no' : 'low');
const thock = s => { FX.sound(/[+#]/.test(s) ? 'check' : s.includes('=') ? 'promote' : s.startsWith('O-O') ? 'castle' : s.includes('x') ? 'capture' : 'move'); FX.buzz(/[+#]/.test(s) ? [12, 30, 18] : s.includes('x') ? 16 : 7); };
const speak = t => { if (D.opt.voice) try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(t)); } catch {} };
const win = e => 100 / (1 + Math.exp(-.0037 * e)), show = e => abs(e) > 29000 ? `mate in ${max(1, Math.ceil((30000 - abs(e)) / 2))}` : (e > 0 ? '+' : '') + (e / 100).toFixed(1);

/* ---------- The board ---------- */
const B = { moves: [], fen: null, can: 0, on: null, flip: false, sel: -1, arr: [], mk: new Set(), cls: {}, badge: null, tint: '', ev: null, hl: null, pre: null, pm: 0, pend: 0 };
const cells = []; for (let i = 0; i < 64; i++) { const c = document.createElement('button'); c.type = 'button'; $('board').append(c); cells.push(c); }
const sqAt = i => { const r = i >> 3, f = i & 7; return B.flip ? r * 16 + 7 - f : (7 - r) * 16 + f; }, cell = s => cells.find((c, i) => sqAt(i) === s), un = u => (u.charCodeAt(0) - 97 + (u[1] - 1) * 16) | (u.charCodeAt(2) - 97 + (u[3] - 1) * 16) << 7;
const mayMove = () => B.can >> (P.side >> 3) & 1 && $('promo').hidden;
let drawn = [0, ''];
const paintCell = (c, cls, label, html) => { if (c._c !== cls) c.className = c._c = cls; if (c._l !== label) c.setAttribute('aria-label', c._l = label); if (c._h !== html) c.innerHTML = c._h = html; };
function draw() {
  P.replay(B.pend ? [...B.moves, B.pend] : B.moves, B.fen); const L = P.last(), lm = L ? L.m : B.hl ? un(B.hl) : null, chk = P.inCheck() ? P.king(P.side >> 3) : -1, mate = chk >= 0 && !P.legal().length, opts = B.sel >= 0 && D.opt.dots && mayMove() ? P.legal().filter(m => (m & 127) === B.sel).map(m => m >> 7 & 127) : [], pmc = B.pm ? G.me * 8 : -1;
  $('board').className = ['walnut', 'slate', 'ink'].includes(D.style.board) ? 'tex' : ''; $('board').style.setProperty('--mv', B.badge && B.tint || '#ffb52e');
  cells.forEach((c, i) => {
    const s = sqAt(i), p = P.b[s], cl = []; if (!((s >> 4) + s & 1)) cl.push('d');
    if (lm !== null && ((lm & 127) === s || (lm >> 7 & 127) === s)) cl.push('mv'); if (s === B.sel) cl.push('sel'); if (s === chk) cl.push(mate ? 'chk fell' : 'chk'); if (B.mk.has(s)) cl.push('mark'); if (B.pre?.includes(s)) cl.push('pre'); if (B.cls[s]) cl.push(B.cls[s]);
    if (opts.includes(s)) cl.push(p ? 'hit' : 'dot'); if (p && (B.can >> (p >> 3) & 1 || (p & 8) === pmc)) cl.push('mine');
    paintCell(c, cl.join(' '), sq(s) + (p ? `, ${p & 8 ? 'black' : 'white'} ${PN[p & 7]}` : ', empty'), (p ? piece(p) : '') + (D.opt.coords ? (i % 8 ? '' : `<span class="co r">${(s >> 4) + 1}</span>`) + (i > 55 ? `<span class="co f">${sq(s)[0]}</span>` : '') : '') + (B.badge && B.badge[0] === s ? `<span class="badge" style="background:${B.badge[2]}">${B.badge[1]}</span>` : ''));
  });
  const key = B.fen + '|' + B.moves.slice(0, -1).join(), n = B.moves.length; if (n && L && !B.pend && n === drawn[0] + 1 && key === drawn[1]) { if (L.cap) FX.puff(cell(L.m >> 7 & 127), L.cap & 8 ? '#8b5a9a' : '#fff6ee'); if (chk >= 0) FX.pop(cell(chk).querySelector('svg')); } drawn = [n, B.fen + '|' + B.moves.join()];
  const xy = s => { const f = s & 7, r = s >> 4; return B.flip ? [75 - f * 10, r * 10 + 5] : [f * 10 + 5, 75 - r * 10]; };
  $('arrow').innerHTML = B.arr.map(([m, col]) => { const [x, y] = xy(m & 127), [u, v] = xy(m >> 7 & 127), l = Math.hypot(u - x, v - y) || 1, i = (u - x) / l, j = (v - y) / l; return `<g opacity=".85"><path d="M${x + i * 2} ${y + j * 2}L${u - i * 4} ${v - j * 4}" stroke="${col || '#1fae8f'}" stroke-width="2"/><path d="M${u} ${v}L${u - i * 5 - j * 2.6} ${v - j * 5 + i * 2.6}L${u - i * 5 + j * 2.6} ${v - j * 5 - i * 2.6}z" fill="${col || '#1fae8f'}"/></g>`; }).join('');
  bar();
}
function bar() { const on = D.opt.bar && B.ev !== null; $('bar').hidden = !on; $('bar').className = B.flip ? 'flip' : ''; if (on) { $('bar').firstChild.style.setProperty('--e', max(3, min(97, win(B.ev))) / 100); $('bar').setAttribute('aria-label', 'Evaluation ' + show(B.ev)); $('bar').title = show(B.ev); } }
function slide(m) {
  const z = cell(m >> 7 & 127), g = z.querySelector('svg'); if (!g || FX.calm()) return; const p = cell(m & 127).getBoundingClientRect(), q = z.getBoundingClientRect(), far = Math.hypot(p.x - q.x, p.y - q.y) / (q.width || 1), T = D.opt.slow ? 460 : 150 + far * 18; z.style.zIndex = 4;
  const a = FX.anim(g, [{ transform: `translate(${p.x - q.x}px,${p.y - q.y}px)` }, { transform: `translate(${(p.x - q.x) * .06}px,${(p.y - q.y) * .06}px) scale(1.07)`, offset: .8 }, { transform: 'none' }], { duration: T, easing: 'cubic-bezier(.3,.7,.3,1)' }); if (a) a.onfinish = a.oncancel = () => z.style.zIndex = '';
  if (m >> 17 === 2) { const r = cell((m >> 7 & 127) + ((m >> 7 & 7) > 4 ? -1 : 1)), w = (r.getBoundingClientRect().x - q.x); FX.anim(r.querySelector('svg'), [{ transform: `translateX(${w}px)` }, { transform: 'none' }], { duration: T + 60, easing: 'ease-out' }); }
}
/* With "confirm each move" on, a move is shown first and only counts once it is confirmed */
function propose(m) { B.pend = m; B.sel = -1; draw(); slide(m); FX.sound('lift'); dockConfirm(true); }
function settle(ok) { const m = B.pend; B.pend = 0; dockConfirm(false); if (ok && m) B.on(m, false); else draw(); }
function attempt(f, t, anim) {
  const L = P.legal().filter(m => (m & 127) === f && (m >> 7 & 127) === t); if (!L.length) return false; const go = m => { B.sel = -1; D.opt.confirm && scr === 'play' && G.on ? propose(m) : B.on(m, anim); };
  if (L.length === 1) { go(L[0]); return true; } if (D.opt.queen) { go(L.find(m => (m >> 14 & 7) === 5)); return true; }
  const Q = $('promo'), k0 = tok, c = P.side; Q.innerHTML = [5, 4, 3, 2].map(k => `<button data-k="${k}" aria-label="${PN[k]}">${piece(k + c)}</button>`).join(''); Q.hidden = false; Q.firstChild.focus();
  Q.onclick = e => { const b = e.target.closest('button'); Q.hidden = true; if (b && tok === k0) go(L.find(m => (m >> 14 & 7) === +b.dataset.k)); else { B.sel = -1; draw(); } }; return true;
}
let drag = null; const hoverSq = s => cells.forEach((c, i) => c.classList.toggle('aim', s >= 0 && sqAt(i) === s)), clearAim = () => { cells.forEach(c => c.classList.remove('aim')); };
const over = e => { const b = $('board').getBoundingClientRect(), x = Math.floor((e.clientX - b.x) / b.width * 8), y = Math.floor((e.clientY - b.y) / b.height * 8); return x >= 0 && y >= 0 && x < 8 && y < 8 ? sqAt(y * 8 + x) : -1; };
const premove = (f, t) => { B.pre = [f, t]; B.sel = -1; FX.sound('tap'); draw(); };
$('board').addEventListener('pointerdown', e => {
  const c = e.target.closest('button'); if (!c || drag) return; const s = sqAt(cells.indexOf(c)); if (B.pend) return settle(false);
  if (e.button === 2) { drag = { rs: s, id: e.pointerId }; return; } if (e.button) return; if (B.tap) return B.tap(s);
  const my = mayMove(), pm = !my && B.pm; if (!my && !pm) { if (T() === G && G.on && G.view !== null) nav(1e4); return; }
  const p = P.b[s], own = p && (p & 8) === (pm ? G.me * 8 : P.side); if (pm && B.pre) { B.pre = null; if (!own) { B.sel = -1; return draw(); } }
  if (B.sel >= 0 && s !== B.sel && (pm ? !own && (premove(B.sel, s), true) : attempt(B.sel, s, true))) return;
  if (own) { const was = B.sel === s; B.sel = s; B.mk.clear(); FX.sound('lift'); draw(); drag = { s, was, pm, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' }; try { $('board').setPointerCapture(e.pointerId); } catch {} } else { B.sel = -1; B.mk.clear(); draw(); }
});
$('board').addEventListener('pointermove', e => {
  if (!drag || drag.rs !== undefined || e.pointerId !== drag.id) return; const src = cell(drag.s).querySelector('svg');
  if (!drag.g) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < (drag.touch ? 7 : 4) || !src) return; const w = src.getBoundingClientRect().width; drag.w = w * (drag.touch ? 1.7 : 1.08); drag.g = src.cloneNode(true); drag.g.classList.add('ghost'); drag.g.style.cssText = `width:${drag.w}px;height:${drag.w}px;left:0;top:0`; document.body.append(drag.g); }
  if (src) src.style.opacity = .25; drag.g.style.transform = `translate3d(${e.clientX - drag.w / 2}px,${e.clientY - drag.w * (drag.touch ? .98 : .5)}px,0)`; const a = over(e); if (a !== drag.aim) hoverSq(drag.aim = a);
});
const drop = e => {
  if (!drag || drag.id !== e.pointerId) return; const d = drag; drag = null; clearAim(); const t = over(e);
  if (d.rs !== undefined) { if (t < 0) return; if (t === d.rs) B.mk.has(t) ? B.mk.delete(t) : B.mk.add(t); else { const m = d.rs | t << 7, i = B.arr.findIndex(a => a[0] === m); i < 0 ? B.arr.push([m, '#e58a1f']) : B.arr.splice(i, 1); } return draw(); }
  if (d.g) { d.g.remove(); const src = cell(d.s).querySelector('svg'); if (src) src.style.opacity = ''; if (e.type === 'pointerup' && t >= 0 && t !== d.s) { if (mayMove() && attempt(d.s, t, false)) return; if (d.pm && B.pm) return premove(d.s, t); } draw(); } else if (d.was) { B.sel = -1; draw(); }
};
$('board').addEventListener('pointerup', drop); $('board').addEventListener('pointercancel', drop); $('board').addEventListener('lostpointercapture', e => drag?.g && drop({ type: 'pointercancel', pointerId: e.pointerId, clientX: -1, clientY: -1 })); $('board').addEventListener('touchstart', e => e.preventDefault(), { passive: false }); $('board').addEventListener('contextmenu', e => e.preventDefault());
$('board').addEventListener('click', e => { if (e.detail) return; const c = e.target.closest('button'); if (!c) return; const s = sqAt(cells.indexOf(c)); if (B.tap) return B.tap(s); if (!mayMove() || B.sel >= 0 && s !== B.sel && attempt(B.sel, s, true)) return; const p = P.b[s]; B.sel = p && (p & 8) === P.side && s !== B.sel ? s : -1; draw(); });
let kb = false; addEventListener('keydown', e => { if (e.key === 'Tab') kb = true; }, true); addEventListener('pointerdown', () => { kb = false; }, true);
$('board').addEventListener('keydown', e => { if (!kb && T() && /^Arrow(Left|Right)$/.test(e.key)) return; const i = cells.indexOf(document.activeElement), d = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (i < 0 || !d) return; e.preventDefault(); e.stopPropagation(); cells[i + d]?.focus(); });
addEventListener('keydown', e => { if (e.target.closest?.('input:not([type=checkbox]),textarea') || e.altKey || e.ctrlKey || e.metaKey || !T() || T().retry || !$('promo').hidden) return; const t = T(), a = t.view ?? t.moves.length, n = { ArrowLeft: a - 1, ArrowRight: a + 1, Home: 0, End: 1e4 }[e.key]; if (n !== undefined) { e.preventDefault(); nav(n); } });

