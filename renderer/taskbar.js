/* Notcher — taskbar replacement (animated notch or full bar) */
const api = window.island;
const $ = (s) => document.querySelector(s);
const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON = {
  start: '<rect x="3" y="3" width="8" height="8" rx="1.5" fill="currentColor" stroke="none"/><rect x="13" y="3" width="8" height="8" rx="1.5" fill="currentColor" stroke="none"/><rect x="3" y="13" width="8" height="8" rx="1.5" fill="currentColor" stroke="none"/><rect x="13" y="13" width="8" height="8" rx="1.5" fill="currentColor" stroke="none"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  taskview: '<rect x="3" y="5" width="8" height="14" rx="1.5"/><rect x="13" y="5" width="8" height="14" rx="1.5"/>',
  island: '<rect x="3" y="8" width="18" height="8" rx="4"/>',
  chevron: '<path d="M18 15l-6-6-6 6"/>',
  wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/>',
  wifioff: '<path d="M2 2l20 20M8.5 16a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 4-2.5M19 12.5a10 10 0 0 0-2.3-1.7M2 9a15 15 0 0 1 4.2-2.7M22 9a15 15 0 0 0-9.5-3.9"/>',
  vol: '<path d="M11 5L6 9H2v6h4l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>',
  volx: '<path d="M11 5L6 9H2v6h4l5 4z" fill="currentColor"/><path d="M22 9l-6 6M16 9l6 6"/>',
};
// Dock tiles drawn in SVG (Launchpad, Downloads stack, Recycle Bin empty/full)
const TILE = {
  launchpad: `<svg class="sym" viewBox="0 0 48 48"><defs><linearGradient id="lp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b5bd6"/><stop offset="1" stop-color="#2f2f8f"/></linearGradient></defs><rect x="2" y="2" width="44" height="44" rx="11" fill="url(#lp)"/>${[0, 1, 2].map((r) => [0, 1, 2].map((c) => `<rect x="${10 + c * 11}" y="${10 + r * 11}" width="7" height="7" rx="2" fill="${['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#a78bfa', '#f472b6', '#fb923c', '#2dd4bf', '#e5e7eb'][r * 3 + c]}"/>`).join('')).join('')}</svg>`,
  stack: `<svg class="sym" viewBox="0 0 48 48"><defs><linearGradient id="dl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#0284c7"/></linearGradient></defs><path d="M4 12a4 4 0 0 1 4-4h11l4 4h17a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="url(#dl)"/><path d="M24 17v13M18 25l6 6 6-6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  trash: (full) => `<svg class="sym" viewBox="0 0 48 48"><defs><linearGradient id="tr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d4d4d8"/><stop offset="0.5" stop-color="#fafafa"/><stop offset="1" stop-color="#a1a1aa"/></linearGradient></defs>${full ? '<path d="M14 12l4-5 6 3 5-4 5 6z" fill="#e5e7eb"/><rect x="17" y="6" width="9" height="7" rx="1" fill="#fde68a" transform="rotate(-12 21 9)"/>' : ''}<path d="M11 13h26l-2.5 29a3 3 0 0 1-3 2.7H16.5a3 3 0 0 1-3-2.7z" fill="url(#tr)" opacity="0.92"/><path d="M18 18l1 21M24 18v21M30 18l-1 21" stroke="#71717a" stroke-width="1.5"/><rect x="9" y="11" width="30" height="4" rx="2" fill="#e4e4e7"/></svg>`,
};
$('#launchpad').innerHTML = TILE.launchpad + '<span class="dot"></span>';
$('#stackBtn').innerHTML = TILE.stack;
$('#trash').innerHTML = TILE.trash(false);
for (const id of ['start', 'search', 'taskview', 'island']) $('#' + id).innerHTML = svg(ICON[id]);
$('#peek').innerHTML = svg(ICON.chevron);

$('#start').addEventListener('click', () => api.emit('tb-key', 'start'));
$('#search').addEventListener('click', () => api.emit('tb-key', 'search'));
$('#taskview').addEventListener('click', () => api.emit('tb-key', 'taskview'));
$('#island').addEventListener('click', () => api.emit('tb-open-island'));
$('#peek').addEventListener('click', () => api.emit('tb-peek'));
$('#quick').addEventListener('click', () => api.emit('tb-key', 'quick'));
$('#clock').addEventListener('click', () => api.emit('tb-key', 'notifications'));
$('#desktop').addEventListener('click', () => api.emit('tb-key', 'desktop'));
$('#launchpad').addEventListener('click', () => api.emit('tb-key', 'start'));
$('#trash').addEventListener('click', () => api.emit('tb-open', 'trash'));
$('#trash').addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); api.emit('tb-trash-menu'); });
$('#stackBtn').addEventListener('click', toggleStack);
$('#stackOpen').addEventListener('click', () => { api.emit('tb-open', 'downloads'); closeStack(); });
for (const id of ['launchpad', 'stackBtn', 'trash']) {
  const el = $('#' + id);
  el.addEventListener('mouseenter', () => showLabel(el));
  el.addEventListener('mouseleave', hideLabel);
}
let stackOpen = false;
async function toggleStack() {
  if (stackOpen) return closeStack();
  stackOpen = true;
  api.emit('tb-size', 'tall');
  const files = await api.call('tb-downloads').catch(() => []);
  const grid = $('#stackGrid');
  grid.innerHTML = files.length ? '' : '<div class="stack-empty">Your Downloads folder is empty.</div>';
  files.forEach((f, i) => {
    const b = document.createElement('button');
    b.className = 'stack-item';
    b.style.animationDelay = `${i * 18}ms`;
    b.title = f.name;
    b.innerHTML = (f.icon ? `<img src="${f.icon}" alt="">` : '') + '<span></span>';
    b.querySelector('span').textContent = f.name;
    b.addEventListener('click', () => { api.emit('tb-open-path', f.path); closeStack(); });
    b.draggable = true;
    b.addEventListener('dragstart', (e) => { e.preventDefault(); api.emit('tb-drag', f.path); });
    grid.appendChild(b);
  });
  const r = $('#stackBtn').getBoundingClientRect();
  const st = $('#stack');
  st.style.left = `${Math.max(220, Math.min(window.innerWidth - 220, r.left + r.width / 2))}px`;
  st.classList.remove('hidden');
}
function closeStack() { stackOpen = false; $('#stack').classList.add('hidden'); api.emit('tb-size', 'normal'); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeStack(); });
window.addEventListener('blur', () => { if (stackOpen) closeStack(); });
api.on('tb-bin', (n) => { $('#trash').innerHTML = TILE.trash(n > 0); $('#trash').dataset.label = n > 0 ? `Recycle Bin · ${n} item${n === 1 ? '' : 's'}` : 'Recycle Bin'; });

$('#bar').addEventListener('contextmenu', (e) => { if (!e.target.closest('.app')) { e.preventDefault(); api.emit('tb-settings-menu'); } });

// ---------------------------------------------------------------- click-through outside the bar
// The window is taller than the bar (room for magnified icons + labels); everywhere else passes clicks through.
let overBar = false;
document.addEventListener('mousemove', (e) => {
  const r = $('#bar').getBoundingClientRect();
  let inside = e.clientX >= r.left - 4 && e.clientX <= r.right + 4 && e.clientY >= r.top - 4 && e.clientY <= r.bottom + 4;
  if (!inside && stackOpen) { const s2 = $('#stack').getBoundingClientRect(); inside = e.clientX >= s2.left && e.clientX <= s2.right && e.clientY >= s2.top && e.clientY <= s2.bottom; }
  if (inside !== overBar) { overBar = inside; api.emit('tb-mouse', inside); if (!inside) unmagnify(); }
});
document.addEventListener('mouseleave', () => { if (overBar) { overBar = false; api.emit('tb-mouse', false); } unmagnify(); });

// ---------------------------------------------------------------- data
let pinned = [], windows = [], audio = {}, battery = null;
const iconCache = new Map();
const cycle = {};
const launching = new Map(); // group id -> timeout
const key = (p) => String(p || '').toLowerCase();

async function iconFor(p) {
  if (!p) return null;
  if (iconCache.has(p)) return iconCache.get(p);
  const url = await api.call('tb-icon', p).catch(() => null);
  iconCache.set(p, url);
  return url;
}

// big, crisp icons from the Windows shell (also for Store apps); falls back to the small file icon
const hiCache = new Map();
async function hiIcon(target) {
  if (!target) return null;
  if (hiCache.has(target)) return hiCache.get(target);
  const url = await api.call('tb-wicon', target).catch(() => null);
  hiCache.set(target, url);
  return url;
}

function groups() {
  const out = [];
  const byPath = new Map();
  for (const w of windows) {
    const packaged = /\\(applicationframehost|systemsettings)\.exe$|\\windowsapps\\/i.test(w.path || '');
    const k = (packaged && w.aumid ? 'aumid:' + w.aumid.toLowerCase() : key(w.path)) || 'hwnd:' + w.hwnd;
    if (!byPath.has(k)) byPath.set(k, []);
    byPath.get(k).push(w);
  }
  for (const p of pinned) {
    const k = key(p.path);
    let wins = byPath.get(k);
    if (!wins) {
      const nm = p.name.toLowerCase();
      for (const [kk, ws] of byPath) if (kk.endsWith('\\' + nm + '.exe')) { wins = ws; byPath.delete(kk); break; }
    } else byPath.delete(k);
    out.push({ id: 'p:' + p.id, pid: p.id, path: p.path, name: p.name, icon: p.icon, pinned: true, wins: wins || [] });
  }
  for (const [k, ws] of byPath) out.push({ id: 'r:' + k, path: ws[0].path, aumid: ws[0].aumid, iconKey: k.startsWith('aumid:') ? 'aumid:' + ws[0].aumid : ws[0].path, name: ws[0].title, pinned: false, wins: ws });
  return out;
}

// ---------------------------------------------------------------- render (keyed, so animations survive updates)
const els = new Map(); // id -> element
let current = [];

function onAppClick(g) {
  if (!g.wins.length) {
    if (!g.pid) return;
    api.emit('tb-launch', g.pid);
    const el = els.get(g.id);
    if (el) {
      el.classList.add('launching');
      clearTimeout(launching.get(g.id));
      launching.set(g.id, setTimeout(() => { el.classList.remove('launching'); launching.delete(g.id); }, 4000));
    }
    return;
  }
  if (g.wins.length === 1) {
    const w = g.wins[0];
    if (w.active && !w.min) api.emit('tb-minimize', w.hwnd); else api.emit('tb-activate', w.hwnd);
    return;
  }
  const i = ((cycle[g.id] ?? -1) + 1) % g.wins.length;
  cycle[g.id] = i;
  api.emit('tb-activate', g.wins[i].hwnd);
}

async function render() {
  const gs = groups();
  current = gs;
  const seen = new Set();
  const prevIn = new Map();
  for (const g of gs) {
    const box = g.pinned ? $('#apps') : $('#running');
    const prev = prevIn.get(box) || null;
    seen.add(g.id);
    let el = els.get(g.id);
    if (!el) {
      el = document.createElement('button');
      el.className = 'app';
      el.dataset.id = g.id;
      el.addEventListener('click', () => onAppClick(current.find((x) => x.id === el.dataset.id)));
      el.addEventListener('auxclick', (e) => { const cg = current.find((x) => x.id === el.dataset.id); if (e.button === 1 && cg && cg.pid) api.emit('tb-launch', cg.pid); });
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); const cg = current.find((x) => x.id === el.dataset.id); api.emit('tb-context', { path: cg.path, hwnds: cg.wins.map((w) => w.hwnd) }); });
      el.addEventListener('mouseenter', () => showLabel(el));
      el.addEventListener('mouseleave', hideLabel);
      // register first, then load icons: a second update arriving meanwhile must not make a duplicate
      els.set(g.id, el);
      el.innerHTML = (g.icon ? `<img src="${g.icon}" alt="">` : `<span class="ph">${(g.name || '?').charAt(0).toUpperCase()}</span>`) + '<span class="dot"></span><span class="count"></span>';
      if (!g.icon) iconFor(g.path).then((src) => { if (!src || el.querySelector('img')) return; const ph = el.querySelector('.ph'); if (ph) { const im = document.createElement('img'); im.src = src; im.alt = ''; ph.replaceWith(im); } });
      // then swap in the big, sharp shell icon when it arrives (also fixes Store apps like Settings and Terminal)
      hiIcon(g.iconKey || g.path).then((hi) => {
        if (!hi) return;
        const old = el.querySelector('img, .ph'); if (!old) return;
        const img = document.createElement('img'); img.src = hi; img.alt = ''; old.replaceWith(img);
      });
      els.set(g.id, el);
    }
    el.classList.toggle('running', g.wins.length > 0);
    el.dataset.label = g.wins.length ? g.wins.map((w) => w.title).join('  ·  ') : g.name;
    el.querySelector('.count').textContent = g.wins.length > 1 ? g.wins.length : '';
    if (g.wins.length && launching.has(g.id)) { clearTimeout(launching.get(g.id)); launching.delete(g.id); el.classList.remove('launching'); }
    // keep DOM order = group order (pinned in #apps, other running apps in #running)
    const want = prev ? prev.nextSibling : box.firstChild;
    if (el !== want) box.insertBefore(el, want || null);
    prevIn.set(box, el);
  }
  $('#sepRunning').classList.toggle('hidden', !gs.some((g) => g.pinned) || !gs.some((g) => !g.pinned));
  for (const [id, el] of els) {
    if (seen.has(id)) continue;
    els.delete(id);
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 260);
  }
  requestAnimationFrame(moveIndicator);
}

function moveIndicator() {
  const ind = $('#indicator');
  const g = current.find((x) => x.wins.some((w) => w.active));
  const el = g && els.get(g.id);
  if (!el) { ind.style.opacity = '0'; return; }
  const box = $('#bar').getBoundingClientRect(), r = el.getBoundingClientRect();
  ind.style.opacity = '1';
  ind.style.width = '18px';
  ind.style.left = `${r.left - box.left + r.width / 2 - 9}px`;
}

// ---------------------------------------------------------------- dock magnification
let MAX_SCALE = 1.38, RANGE = 120;
let magnifyOn = true, vertical = false;
const magnifiable = () => [...els.values(), ...document.querySelectorAll('.app.fixed')].filter((el) => !el.classList.contains('leaving') && el.offsetParent);
function magnify(x, y) {
  if (!magnifyOn) return;
  for (const el of magnifiable()) {
    const r = el.getBoundingClientRect();
    const d = vertical ? Math.abs(y - (r.top + r.height / 2)) : Math.abs(x - (r.left + r.width / 2));
    const s = d > RANGE ? 1 : 1 + (MAX_SCALE - 1) * Math.cos((d / RANGE) * (Math.PI / 2)) ** 2;
    el.style.transform = `scale(${s.toFixed(3)})`;
    const m = ((s - 1) * (document.body.classList.contains('dock') ? 22 : 12)).toFixed(1);
    el.style.margin = vertical ? `${m}px 0` : `0 ${m}px`;
  }
}
function unmagnify() { for (const el of magnifiable()) { el.style.transform = ''; el.style.margin = ''; } requestAnimationFrame(moveIndicator); }
// magnify once per frame, not on every mouse event (each pass measures every icon)
let magPending = null;
$('#bar').addEventListener('mousemove', (e) => {
  const over = e.target.closest('.app') || e.target.closest('#apps') || e.target.closest('#running');
  if (!over) { magPending = null; unmagnify(); return; }
  const first = !magPending; magPending = [e.clientX, e.clientY];
  if (first) requestAnimationFrame(() => { if (magPending) magnify(magPending[0], magPending[1]); magPending = null; });
});
$('#bar').addEventListener('mouseleave', unmagnify);
$('#bar').addEventListener('transitionend', (e) => { if (e.propertyName === 'margin-left' || e.propertyName === 'transform') moveIndicator(); });

// ---------------------------------------------------------------- label
function showLabel(el) {
  const l = $('#label');
  l.textContent = el.dataset.label || '';
  const r = el.getBoundingClientRect();
  if (vertical) {
    const left = document.body.classList.contains('left');
    l.style.top = `${r.top + r.height / 2 - 14}px`;
    l.style.left = left ? `${r.right + 24 + l.offsetWidth / 2}px` : `${r.left - 24 - l.offsetWidth / 2}px`;
  } else {
    l.style.top = '';
    l.style.left = `${Math.max(120, Math.min(window.innerWidth - 120, r.left + r.width / 2))}px`;
  }
  l.classList.add('on');
}
function hideLabel() { $('#label').classList.remove('on'); }

// ---------------------------------------------------------------- tray + clock
function renderSys() {
  const online = navigator.onLine;
  let html = svg(online ? ICON.wifi : ICON.wifioff) + svg(audio.muted ? ICON.volx : ICON.vol);
  if (battery) html += `<span>${Math.round(battery.level * 100)}%${battery.charging ? '⚡' : ''}</span>`;
  $('#sys').innerHTML = html;
  const vol = audio.volume != null ? Math.round(audio.volume * 100) : null;
  $('#quick').title = `Wi-Fi ${online ? 'connected' : 'off'} · Volume ${vol ?? '–'}%${battery ? ` · Battery ${Math.round(battery.level * 100)}%` : ''}`;
}
function tick() {
  const d = new Date();
  $('#time').textContent = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  $('#date').textContent = d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

function applyStyle(s) {
  const style = ['notch', 'full', 'dock'].includes(s.style) ? s.style : 'notch';
  for (const c of ['notch', 'full', 'dock']) document.body.classList.toggle(c, style === c);
  vertical = style === 'dock' && (s.position === 'left' || s.position === 'right');
  document.body.classList.toggle('vertical', vertical);
  document.body.classList.toggle('left', vertical && s.position === 'left');
  document.body.classList.toggle('right', vertical && s.position === 'right');
  document.body.classList.toggle('autohide', style === 'dock' && !!s.autohide);
  document.body.classList.toggle('menubar', !!s.menubar);
  MAX_SCALE = style === 'dock' ? 1.75 : 1.38;
  RANGE = style === 'dock' ? 150 : 120;
  magnifyOn = s.magnify !== false;
  if (s.accent) document.documentElement.style.setProperty('--accent', s.accent);
  if (!magnifyOn) unmagnify();
  requestAnimationFrame(moveIndicator);
}

// ---------------------------------------------------------------- wiring
let renderQueued = false;
let lastSig = '';
const queue = () => { if (renderQueued) return; renderQueued = true; requestAnimationFrame(() => { renderQueued = false; render(); }); };
api.on('tb-windows', (w) => { const sig = JSON.stringify(w); if (sig !== lastSig) { lastSig = sig; windows = w; queue(); } });
api.on('tb-pinned', (p) => { pinned = p; queue(); });
api.on('pinned', (p) => { pinned = p; queue(); });
api.on('audio', (a) => { audio = a; renderSys(); });
api.on('tb-style', applyStyle);
api.on('tb-hide', (h) => document.body.classList.toggle('hide-down', !!h));
api.on('tb-reveal', (r) => document.body.classList.toggle('reveal', !!r));
window.addEventListener('online', renderSys);
window.addEventListener('offline', renderSys);
window.addEventListener('resize', () => requestAnimationFrame(moveIndicator));

NIGlass.attach(document.getElementById('wall'));
(async () => {
  pinned = await api.call('tb-pinned').catch(() => []);
  try {
    const b = await navigator.getBattery();
    const upd = () => { battery = (b.level === 1 && b.charging && b.chargingTime === 0 && b.dischargingTime === Infinity) ? null : { level: b.level, charging: b.charging }; renderSys(); };
    upd(); b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd);
  } catch { }
  tick(); setInterval(tick, 10000);
  renderSys(); render();
})();


// ================================================================ liquid dock
// A glass "drop" flows under the cursor between icons (spring physics, stretches with speed),
// the active app gets a liquid pill that pours over to the next app, the glass shines where the cursor is,
// and icons wobble like jelly when clicked.
(function liquid() {
  const bar = $('#bar');
  const lq = document.createElement('div'); lq.id = 'liquid';
  lq.innerHTML = '<div class="drop" id="drop"></div><div class="drop act" id="actDrop"></div>';
  (bar.querySelector('.barbg') || bar.firstElementChild).after(lq);
  const drop = $('#drop'), act = $('#actDrop');
  const isDock = () => document.body.classList.contains('dock');
  const axisV = () => document.body.classList.contains('vertical');
  const sp = (k, d) => ({ x: 0, v: 0, t: 0, k, d });
  // stiff, well-damped springs: the drop stays under the cursor and only stretches a little as it flows
const hov = sp(0.42, 0.52), hovW = sp(0.45, 0.5), actS = sp(0.3, 0.55), actW = sp(0.4, 0.5);
  let hovOn = false, running = false, actInit = false, hovEl = null;
  const step = (s) => { s.v = (s.v + (s.t - s.x) * s.k) * s.d; s.x += s.v; return Math.abs(s.v) > 0.05 || Math.abs(s.t - s.x) > 0.3; };
  function frame() {
    // aim at where the hovered icon is right now (the magnify keeps moving it)
    if (hovOn && hovEl && hovEl.isConnected) { const r = hovEl.getBoundingClientRect(); hov.t = center(hovEl); hovW.t = (axisV() ? r.height : r.width) + 6; }
    let moving = step(hov) | step(hovW) | step(actS) | step(actW);
    const v = axisV();
    // stretch along the direction of travel, squash across it
    const st = Math.min(0.35, Math.abs(hov.v) / 40), sa = Math.min(0.6, Math.abs(actS.v) / 30);
    const place = (el, pos, w, stretch, base) => {
      const len = w * (1 + stretch), thick = base * (1 - stretch * 0.35);
      if (v) { el.style.height = len + 'px'; el.style.width = thick + 'px'; el.style.transform = `translate(-50%, ${pos - len / 2}px)`; }
      else { el.style.width = len + 'px'; el.style.height = thick + 'px'; el.style.transform = `translate(${pos - len / 2}px, -50%)`; }
    };
    place(drop, hov.x, hovW.x, st, 56);
    place(act, actS.x, actW.x, sa, 6);
    running = !!moving || hovOn;
    if (running) requestAnimationFrame(frame);
  }
  const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
  const center = (el) => { const b = bar.getBoundingClientRect(), r = el.getBoundingClientRect(); return axisV() ? r.top - b.top + r.height / 2 : r.left - b.left + r.width / 2; };
  bar.addEventListener('mousemove', (e) => {
    if (!isDock()) return;
    const b = bar.getBoundingClientRect();
    bar.style.setProperty('--mx', `${e.clientX - b.left}px`); bar.style.setProperty('--my', `${e.clientY - b.top}px`);
    const app = e.target.closest('.app');
    if (app && !app.classList.contains('leaving')) {
      const r = app.getBoundingClientRect();
      hovEl = app; hov.t = center(app); hovW.t = (axisV() ? r.height : r.width) + 6;
      if (!hovOn) { hovOn = true; hov.x = hov.t; hovW.x = hovW.t * 0.6; drop.classList.add('on'); }
      kick();
    } else if (hovOn) { hovOn = false; hovEl = null; drop.classList.remove('on'); }
  });
  bar.addEventListener('mouseleave', () => { hovOn = false; hovEl = null; drop.classList.remove('on'); bar.style.removeProperty('--mx'); });
  // active app: the pill pours from the old app to the new one
  const _move = moveIndicator;
  moveIndicator = function () {
    _move();
    if (!isDock()) { act.classList.remove('on'); return; }
    const g = current.find((x) => x.wins.some((w) => w.active));
    const el = g && els.get(g.id);
    if (!el || !el.offsetParent) { act.classList.remove('on'); return; }
    const c = center(el);
    if (!actInit) { actS.x = c; actInit = true; }
    actS.t = c; actW.t = 18; act.classList.add('on'); kick();
  };
  // jelly wobble on click
  bar.addEventListener('pointerdown', (e) => {
    const app = e.target.closest('.app'); if (!app || !isDock()) return;
    const img = app.querySelector('img, .ph'); if (!img) return;
    img.classList.remove('jelly'); void img.offsetWidth; img.classList.add('jelly');
  });
})();
