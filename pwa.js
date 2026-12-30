/* Installing Rookery as an app, and moving progress between copies of it.
   The app parts switch themselves off inside Claude, where progress already syncs. */
const PWA = (() => {
  const inClaude = !!window.claude || (() => { try { return self !== top; } catch { return true; } })(), ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1, android = /Android/.test(ua), safari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua), firefox = /Firefox/.test(ua) && !android;
  const installed = () => matchMedia('(display-mode:standalone),(display-mode:fullscreen),(display-mode:minimal-ui)').matches || navigator.standalone === true;
  let ask = null, reg = null, wants = false, timer = 0;
  const css = document.createElement('style'); css.textContent = `#pwa-new{position:fixed;z-index:40;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:12px;background:var(--panel);color:var(--ink);border-radius:16px;padding:8px 8px 8px 16px;box-shadow:0 10px 34px #1a0a2070;white-space:nowrap}
.pwa ol{margin:0;padding-left:22px;display:grid;gap:6px}.pwa dialog,dialog.pwa{border:0;border-radius:22px;padding:20px;width:min(480px,calc(100vw - 24px));max-height:calc(100dvh - 40px);overflow:auto;background:var(--panel);color:var(--ink);font:inherit}dialog.pwa::backdrop{background:#1c0d22b0}dialog.pwa>div{display:grid;gap:12px}dialog.pwa textarea{overflow-wrap:anywhere;resize:none}dialog.pwa input[type=file]{font:inherit;max-width:100%;min-height:44px}`; document.head.append(css);

  /* ---- progress codes: ROOK3.<z|j>.<check>.<base64url of the save> ---- */
  const crc = b => { let c = -1; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } return ((c ^ -1) >>> 0).toString(36); };
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); }, un64 = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
  async function pipe(u, T, cap) { const r = new Blob([u]).stream().pipeThrough(new T('deflate-raw')).getReader(), L = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > cap) { r.cancel(); throw Error('big'); } L.push(value); } const o = new Uint8Array(n); let i = 0; for (const p of L) { o.set(p, i); i += p.length; } return o; }
  /* Move-by-move review notes can be worked out again, so a code leaves them out. A file keeps everything. */
  const trim = d => ({ ...d, games: d.games.map(g => g.an ? { ...g, an: { ...g.an, rev: undefined, pts: undefined } } : g) });
  async function encode(d = trim(D)) { const raw = new TextEncoder().encode(JSON.stringify(d)); let k = 'j', u = raw; if (typeof CompressionStream !== 'undefined') try { u = await pipe(raw, CompressionStream, 1e8); k = 'z'; } catch { u = raw; k = 'j'; } return `ROOK3.${k}.${crc(raw)}.${b64(u)}`; }
  /* Names and words are drawn as HTML in places, so anything that could be markup is swapped for look-alikes */
  const clean = (v, n = 0) => { if (n > 14) throw Error('deep'); if (typeof v === 'string') return v.replaceAll('<', '‹').replaceAll('>', '›').replaceAll('"', '”').replaceAll('`', '’'); if (Array.isArray(v)) return v.map(x => clean(x, n + 1)); if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => k !== '__proto__' && k !== 'constructor').map(([k, x]) => [clean(k), clean(x, n + 1)])); return v; };
  const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  function check(d) {
    if (!obj(d) || d.v !== 3) throw Error('kind'); d = clean(d);
    for (const k of ['elo', 'puz', 'solved', 'tried', 'at']) if (!Number.isFinite(d[k])) throw Error('kind');
    for (const k of ['games', 'hp', 'hq', 'seen']) if (!Array.isArray(d[k])) throw Error('kind'); for (const k of ['done', 'days', 'record', 'themes', 'style', 'opt', 'set']) if (!obj(d[k])) throw Error('kind');
    if (!d.games.every(g => obj(g) && Array.isArray(g.moves) && g.moves.every(Number.isInteger) && Number.isFinite(g.id))) throw Error('kind'); if (d.G && !(obj(d.G) && Array.isArray(d.G.moves))) d.G = null;
    const Z = Engine(), plays = (mv, fen) => { try { Z.load(fen || Z.START); for (const m of mv) { if (!Z.legal().includes(m)) return false; Z.make(m); } return true; } catch { return false; } };
    d.games = d.games.slice(0, 120).filter(g => plays(g.moves, g.fen)); if (d.G && !plays(d.G.moves, d.G.fen)) d.G = null; if (!botOf(d.set.bot)) delete d.set.bot; if (!botOf(d.set.bot2)) delete d.set.bot2; return d;
  }
  async function decode(t) {
    t = String(t).trim(); if (t.length > 6e6) throw Error('big'); if (t[0] === '{') return check(JSON.parse(t)); t = t.replace(/\s+/g, '');
    const m = t.match(/^ROOK3\.([zj])\.([0-9a-z]+)\.([\w-]+)$/); if (!m) throw Error('kind'); if (m[1] === 'z' && typeof DecompressionStream === 'undefined') throw Error('old');
    let u; try { u = un64(m[3]); if (m[1] === 'z') u = await pipe(u, DecompressionStream, 2e7); } catch { throw Error('cut'); } if (crc(u) !== m[2]) throw Error('cut'); return check(JSON.parse(new TextDecoder().decode(u)));
  }
  const WHY = { kind: 'That doesn’t look like a Rookery progress code.', cut: 'Part of that code is missing. Copy the whole thing and try again.', old: 'This browser is too old to read that code. Use a progress file instead.', big: 'That’s too big to be Rookery progress.' };
  const sums = d => `rating ${round(d.elo)}, puzzle rating ${round(d.puz)}, ${d.games.length} game${d.games.length === 1 ? '' : 's'}, ${d.solved} puzzle${d.solved === 1 ? '' : 's'} solved`;
  function restore(d) { tok++; if (rush) rush = null; if (vis) vis = null; G = { moves: [], sans: [], on: false, end: null, an: [], view: null, evals: [], clk: [0, 0] }; D = norm(d); save(); theme(); scr = ''; enter('home'); }

  /* ---- windows ---- */
  function box(h) { document.querySelector('dialog.pwa')?.remove(); const d = document.createElement('dialog'); d.className = 'pwa'; d.innerHTML = `<div>${h}</div>`; document.body.append(d); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.showModal(); return d.firstElementChild; }
  const shut = () => document.querySelector('dialog.pwa')?.close(), say = (t, bad) => { const e = document.getElementById('pwa-msg'); if (e) { e.textContent = t; e.style.fontWeight = bad ? 700 : ''; } };
  async function give() {
    const el = box(`<h2>Take my progress</h2><p>Paste this code into Rookery on your other device, under Move my progress. It replaces what’s there.</p><textarea id="pwa-out" rows="4" readonly aria-label="Progress code">Working…</textarea><p id="pwa-msg" role="status"></p><div class="row"><button class="go" data-a="pwaCopy">Copy code</button>${inClaude ? '' : '<button data-a="pwaFile">Save as a file</button>'}<button data-a="pwaShut">Close</button></div>`);
    const c = await encode(), t = el.querySelector('#pwa-out'); if (t) t.value = c;
  }
  async function copy() { const t = document.getElementById('pwa-out'); if (!t || !t.value.startsWith('ROOK3')) return; try { await navigator.clipboard.writeText(t.value); say('Copied.'); } catch { t.focus(); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} say(ok ? 'Copied.' : 'The code is selected. Copy it from your device’s menu.'); } }
  async function file() {
    const n = `rookery-progress-${day()}.json`, f = new File([JSON.stringify(D)], n, { type: 'application/json' });
    if ((ios || android) && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return say('Done.'); } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say('Saved to your downloads.');
  }
  let held = null;
  const take = () => { held = null; const el = box(`<h2>Bring progress in</h2><p>Paste a code from another copy of Rookery${inClaude ? '' : ', or pick a progress file'}.</p><textarea id="pwa-in" rows="4" placeholder="ROOK3…" aria-label="Progress code" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><input type="file" id="pwa-pick" accept=".json,.txt,application/json,text/plain" aria-label="Progress file"><p id="pwa-msg" role="status"></p><div class="row"><button class="go" data-a="pwaRead">Check it</button><button data-a="pwaShut">Cancel</button></div>`); el.querySelector('#pwa-pick').onchange = async e => { const f = e.target.files[0]; if (!f) return; if (f.size > 6e6) return say(WHY.big, true); try { look1(await decode(await f.text())); } catch (x) { say(WHY[x.message] || WHY.kind, true); } }; };
  const look1 = d => { held = d; box(`<h2>Replace your progress?</h2><p><b>Coming in:</b> ${esc(sums(d))}.</p><p><b>On this device now:</b> ${esc(sums(D))}. This will be replaced.</p><div class="row"><button class="go" data-a="pwaYes">Replace it</button><button data-a="pwaShut">Keep what I have</button></div>`); };
  const readIn = async () => { const t = document.getElementById('pwa-in'); if (!t?.value.trim()) return say('Paste a code first.', true); try { look1(await decode(t.value)); } catch (x) { say(WHY[x.message] || WHY.kind, true); } };

  /* ---- installing ---- */
  const steps = () => ios ? [`${safari ? '' : 'Open this page in Safari if you don’t see the option below. '}Tap the Share button`, 'Choose Add to Home Screen, then Add', 'Open Rookery from its new icon'] : android ? ['Open your browser’s menu', 'Tap Install app, or Add to Home screen', 'Open Rookery from its new icon'] : safari ? ['In the menu bar, choose File', 'Choose Add to Dock', 'Open Rookery from the Dock'] : firefox ? ['Open this page in Chrome or Edge', 'Click the install icon in the address bar', 'Or keep playing here, and bookmark the page'] : ['Click the install icon in the address bar', 'Or open the browser menu and look for Install', 'Open Rookery like any other app'];
  const howTo = () => box(`<h2>Install Rookery</h2><div class="pwa"><ol>${steps().map(s => `<li>${s}.</li>`).join('')}</ol></div>${ios && !installed() ? '<p>The app on your Home Screen keeps its own progress. If you’ve already played here, copy your progress first and bring it in there.</p>' : ''}<div class="row"><button class="go" data-a="pwaShut">Got it</button></div>`);
  async function install() { if (!ask) return howTo(); const a = ask; ask = null; a.prompt(); try { await a.userChoice; } catch {} fresh(); }
  function card() {
    const move = '<div class="row"><button data-a="pwaGive">Copy my progress</button><button data-a="pwaTake">Bring progress in</button></div>';
    if (inClaude) return `<section class="card pwa" id="pwa-card"><h2>Move my progress</h2><p>${typeof Cloud !== 'undefined' && Cloud.ready ? 'Your progress already follows you wherever you open Rookery in Claude. ' : ''}Use a code to carry your progress to another copy of Rookery, or back.</p>${move}</section>`;
    return `<section class="card pwa" id="pwa-card">${installed() ? '<h2>Move my progress</h2><p>Rookery works offline and saves on this device. Use a code to carry on somewhere else.</p>' : `<h2>Get the app</h2><p>Put Rookery on this device. It opens full screen and works offline.</p><button class="go" data-a="pwaInstall">Install Rookery</button><h3>Move my progress</h3><p>Progress stays on each device. Use a code to carry on somewhere else.</p>`}${move}</section>`;
  }
  const fresh = () => { const c = document.getElementById('pwa-card'); if (c) c.outerHTML = card(); };

  /* ---- updates: offered between games, never forced ---- */
  const free = () => !(typeof G !== 'undefined' && G.on && scr === 'play') && !(typeof rush !== 'undefined' && rush) && !(typeof vis !== 'undefined' && vis);
  function offer() { clearInterval(timer); const tick = () => { const w = reg?.waiting, e = document.getElementById('pwa-new'); if (!w) { e?.remove(); return; } if (!free()) { e?.remove(); return; } if (!e) { const n = document.createElement('div'); n.id = 'pwa-new'; n.setAttribute('role', 'status'); n.innerHTML = '<span>New version ready</span><button class="go" data-a="pwaUpdate">Update</button>'; document.body.append(n); } }; tick(); timer = setInterval(tick, 1500); }
  async function start() {
    if (inClaude || !('serviceWorker' in navigator) || !isSecureContext || !document.querySelector('link[rel=manifest]')) return;
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; fresh(); }); addEventListener('appinstalled', () => { ask = null; fresh(); FX.toast('Rookery is installed. Find it with your other apps.'); });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (wants) location.reload(); });
    try { reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); } catch { return; }
    if (reg.waiting && navigator.serviceWorker.controller) offer();
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    const keepIt = () => { removeEventListener('pointerup', keepIt); navigator.storage?.persist?.().catch(() => {}); }; addEventListener('pointerup', keepIt);
  }
  const ACTS = { pwaInstall: install, pwaGive: give, pwaCopy: copy, pwaFile: file, pwaTake: take, pwaRead: readIn, pwaYes: () => { const d = held; held = null; shut(); if (d) { restore(d); FX.toast('Your progress is here.'); } }, pwaShut: shut, pwaUpdate: () => { if (!free()) return; put('rookery.v3', D); wants = true; reg?.waiting?.postMessage('update'); } };
  setTimeout(() => { if (typeof ACT !== 'undefined') Object.assign(ACT, ACTS); start(); }); /* once main.js has run */
  return { card, ACT: ACTS, encode, decode, inClaude, installed };
})();
