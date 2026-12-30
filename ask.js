/* ---------- Ask Hattie: Claude answers questions about the position, grounded in Stockfish's lines ---------- */
const ASK = (() => {
  let api = null, chat = [], key = '', ctl = null, facts = '', off = false;
  if (window.claude?.use) claude.use('sample').then(s => { api = s; if (s) document.querySelectorAll('.askbtn').forEach(b => b.hidden = false); }).catch(() => {});
  /* What is on the board right now, whichever screen it's on */
  function spot() {
    if (scr === 'analyse') { const at = A.view ?? A.moves.length; return { moves: A.moves.slice(0, at), sans: A.sans.slice(0, at), fen: A.fen, at, an: A.an, me: A.me }; }
    if (scr === 'play' && !G.on && G.moves.length) { const at = G.view ?? G.moves.length; return { moves: G.moves.slice(0, at), sans: G.sans.slice(0, at), fen: G.fen, at, an: G.an, me: G.me }; }
    return { moves: B.moves.slice(), sans: sansOf(B.moves, B.fen), fen: B.fen, at: B.moves.length, an: [], me: B.flip ? 1 : 0 };
  }
  const can = () => !!api && !off && !(scr === 'play' && G.on), side = s => s ? 'Black' : 'White';
  async function ground(p) {
    X.replay(p.moves, p.fen); const fen = X.fen(), stm = side(X.side), st = X.status(); if (st) return `Position (FEN): ${fen}\nThe game is over: ${st}.\nMoves so far: ${numbered({ moves: p.moves, fen: p.fen }, 0, p.moves) || 'none'}`;
    const r = await adviser({ op: 'rank', moves: p.moves, fen: p.fen, ms: 900 }), t = { moves: p.moves, fen: p.fen }, L = (r.lines || []).map((l, i) => `${i + 1}. ${numbered(t, p.at, l.line)}  (evaluation ${num(l.score)})`).join('\n');
    let last = ''; if (p.at) { const mv = p.moves.slice(0, -1), a = p.an[p.at - 1]?.move ? p.an[p.at - 1] : await adviser({ moves: mv, fen: p.fen, ms: 400 }), [g] = comment(p.moves, p.at - 1, a, { score: r.score, move: r.move }, p.fen); X.replay(mv, p.fen); last = `\nThe last move was ${p.sans[p.at - 1]}, rated “${CLS[g][0]}”. The engine’s choice instead of it was ${a.move ? X.san(a.move) : 'the same'}.`; }
    X.replay(p.moves, p.fen); const pcs = c => all(X, c).map(s => ' PNBRQK'[X.b[s] & 7].trim() + sq(s)).join(' ');
    return `Position (FEN): ${fen}\nWhite pieces: ${pcs(0)}\nBlack pieces: ${pcs(8)}\nSide to move: ${stm}\nThe student plays ${side(p.me)}, rating about ${D.elo}.\nMoves so far: ${numbered(t, 0, p.moves) || 'none'}${last}\nStockfish evaluation, in pawns from White’s side: ${num(r.score)}\nStockfish’s best lines from here:\n${L}`;
  }
  const RULES = `You are Hattie, a warm, plain-spoken chess coach in an app called Rookery. Answer the student's question about one chess position.
Rules: The facts below come from the board and from Stockfish. Treat them as correct. Never recommend a move that contradicts Stockfish's lines, and never name a move, threat or piece that you can't confirm from the piece list and lines given. If they ask about a move that isn't in the lines, say what the engine prefers and be open that you are less sure about theirs. Explain ideas, not engine numbers. Match the student's rating. Use at most 110 words, short sentences, plain text without markdown, headings or lists.`;
  const QS = ['What’s the plan here?', 'Why is that the best move?', 'What am I missing?', 'What is the other side threatening?'];
  const view = () => `<section class="ask" id="ask"><div class="ph"><h3>Ask Hattie</h3><button class="lx" data-a="askx">Close</button></div><div id="asklog" aria-live="polite"></div><div class="opt" id="askqs">${QS.map(q => `<button data-a="askq">${q}</button>`).join('')}</div><div class="askrow"><label class="vh" for="askin">Your question</label><input type="text" id="askin" placeholder="Ask about this position" maxlength="300" autocomplete="off" enterkeyhint="send"><button class="go" id="asksend" data-a="askgo">Ask</button></div><small>Answered by Claude with Stockfish’s lines. It uses your Claude usage.</small></section>`;
  const bubble = (who, text) => { const p = document.createElement('p'); p.className = who; p.textContent = text; $('asklog').append(p); p.scrollIntoView({ block: 'nearest' }); return p; };
  const WHY = { not_granted: 'No problem. Allow it when you’re asked, if you’d like answers here.', rate_limited: 'That’s a lot of questions for now. Give it a few minutes and ask again.' };
  async function ask(q) {
    q = q.trim(); if (!q || !api || ctl || !$('ask')) return; const p = spot(), k = (p.fen || '') + p.moves.join(); if (k !== key) { chat = []; key = k; facts = ''; if ($('asklog').childElementCount) $('asklog').innerHTML = ''; }
    const c = ctl = new AbortController(), said = bubble('q', q), out = bubble('a', 'Looking at the board…'); $('askin').value = ''; const send = $('asksend'); send.textContent = 'Stop'; setTimeout(() => { const p = $('panel'); if (said.isConnected) p.scrollTop += said.getBoundingClientRect().top - p.getBoundingClientRect().top - 12; }, 0); $('askqs').hidden = true; let got = '';
    try {
      facts ||= await ground(p); if (c.signal.aborted) throw { code: 'aborted' };
      const past = chat.slice(-6), first = past.length ? past[0] : null, msgs = [...past, { role: 'user', content: q }]; msgs[0] = { role: 'user', content: `${RULES}\n\n${facts}\n\nQuestion: ${first ? first.content : q}` };
      const r = await api(msgs, { modelTier: 'default', signal: c.signal, onText: ({ text }) => { got = text; if (out.isConnected) out.textContent = text; } }); got = r.text; out.textContent = got + (r.truncated ? '…' : ''); chat.push({ role: 'user', content: q }, { role: 'assistant', content: got }); D.lr.asked = (D.lr.asked || 0) + 1; save();
    } catch (e) {
      const code = e?.code; if (c.signal.aborted || code === 'aborted') out.textContent = got ? got + ' (stopped)' : 'Stopped.'; else { out.textContent = WHY[code] || 'I couldn’t get an answer just now. Try once more in a moment.'; if (code === 'not_granted') { off = true; const f = $('askin')?.closest('.askrow'); if (f) f.hidden = true; } }
    }
    if (ctl === c) ctl = null; if (send.isConnected) send.textContent = 'Ask';
  }
  const close = () => { ctl?.abort(); ctl = null; $('ask')?.remove(); document.querySelectorAll('.askbtn').forEach(b => b.hidden = !can()); };
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'askin') { e.preventDefault(); ask(e.target.value); } });
  return {
    ready: () => !!api, button: () => `<button class="askbtn" data-a="ask" ${can() ? '' : 'hidden'}>Ask Hattie about this position</button>`,
    ACT: { ask: e => { if (!can()) return; chat = []; key = facts = ''; e.insertAdjacentHTML('afterend', view()); e.hidden = true; $('ask').scrollIntoView({ block: 'nearest' }); }, askx: close, askq: e => ask(e.textContent), askgo: () => ctl ? ctl.abort() : ask($('askin').value) }
  };
})();
